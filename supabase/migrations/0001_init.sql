-- ============================================================================
-- 0001_init.sql
-- Secure Board & Executive Portal — core schema
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Extensions
-- ----------------------------------------------------------------------------
create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
create type task_status as enum (
  'not_started',
  'received',
  'in_progress',
  'review',
  'completed'
);

create type task_priority as enum (
  'low',
  'normal',
  'high',
  'urgent'
);

create type document_visibility as enum (
  'org',
  'restricted'
);

create type notification_type as enum (
  'file_uploaded',
  'task_assigned',
  'task_status_changed',
  'task_completed',
  'new_comment',
  'document_viewed',
  'deadline_approaching'
);

-- ----------------------------------------------------------------------------
-- updated_at trigger helper
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- organizations
-- ----------------------------------------------------------------------------
create table public.organizations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        citext not null unique,
  created_at  timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- profiles (1:1 with auth.users)
-- ----------------------------------------------------------------------------
create table public.profiles (
  id                        uuid primary key references auth.users(id) on delete cascade,
  email                     citext not null unique,
  full_name                 text,
  avatar_url                text,
  default_organization_id   uuid references public.organizations(id) on delete set null,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- roles (global catalog)
-- ----------------------------------------------------------------------------
create table public.roles (
  id           uuid primary key default gen_random_uuid(),
  key          text not null unique,        -- 'admin' | 'rvc' | 'directie' | 'ca'
  name         text not null,
  description  text,
  created_at   timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- organization_members (user ↔ org ↔ role)
-- ----------------------------------------------------------------------------
create table public.organization_members (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations(id) on delete cascade,
  user_id           uuid not null references public.profiles(id) on delete cascade,
  role_id           uuid not null references public.roles(id) on delete restrict,
  created_at        timestamptz not null default now(),
  unique (organization_id, user_id)
);

create index organization_members_user_idx on public.organization_members (user_id);
create index organization_members_org_idx  on public.organization_members (organization_id);
create index organization_members_role_idx on public.organization_members (role_id);

-- ----------------------------------------------------------------------------
-- documents (metadata; binary lives in Storage)
-- ----------------------------------------------------------------------------
create table public.documents (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations(id) on delete cascade,
  uploaded_by       uuid not null references public.profiles(id) on delete restrict,
  storage_path      text not null unique,
  filename          text not null,
  title             text not null,
  description       text,
  mime_type         text not null,
  size_bytes        bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  visibility        document_visibility not null default 'org',
  archived_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index documents_org_created_idx on public.documents (organization_id, created_at desc);
create index documents_uploaded_by_idx  on public.documents (uploaded_by);

create trigger documents_set_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- document_access (only used when visibility = 'restricted')
-- ----------------------------------------------------------------------------
create table public.document_access (
  id            uuid primary key default gen_random_uuid(),
  document_id   uuid not null references public.documents(id) on delete cascade,
  user_id       uuid references public.profiles(id) on delete cascade,
  role_id       uuid references public.roles(id) on delete cascade,
  created_at    timestamptz not null default now(),
  check (
    (user_id is not null and role_id is null) or
    (user_id is null and role_id is not null)
  )
);

create index document_access_doc_idx  on public.document_access (document_id);
create index document_access_user_idx on public.document_access (user_id);
create index document_access_role_idx on public.document_access (role_id);

-- ----------------------------------------------------------------------------
-- document_views (read receipts, deduped to 30-minute buckets)
-- ----------------------------------------------------------------------------
create table public.document_views (
  id            uuid primary key default gen_random_uuid(),
  document_id   uuid not null references public.documents(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  viewed_at     timestamptz not null default now(),
  view_bucket   timestamptz not null default date_trunc('hour', now())
    -- app upserts on (document_id, user_id, view_bucket); see note below
);

create unique index document_views_dedupe_idx
  on public.document_views (document_id, user_id, view_bucket);

create index document_views_doc_user_idx on public.document_views (document_id, user_id);
create index document_views_user_time_idx on public.document_views (user_id, viewed_at desc);

-- ----------------------------------------------------------------------------
-- tasks
-- ----------------------------------------------------------------------------
create table public.tasks (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations(id) on delete cascade,
  created_by        uuid not null references public.profiles(id) on delete restrict,
  title             text not null,
  description       text,
  priority          task_priority not null default 'normal',
  status            task_status not null default 'not_started',
  progress          smallint not null default 0 check (progress >= 0 and progress <= 100),
  deadline          timestamptz,
  completed_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index tasks_org_status_idx on public.tasks (organization_id, status);
create index tasks_deadline_idx   on public.tasks (deadline);
create index tasks_created_by_idx on public.tasks (created_by);

create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- task_assignees
-- ----------------------------------------------------------------------------
create table public.task_assignees (
  task_id       uuid not null references public.tasks(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  assigned_by   uuid not null references public.profiles(id) on delete restrict,
  assigned_at   timestamptz not null default now(),
  primary key (task_id, user_id)
);

create index task_assignees_user_idx on public.task_assignees (user_id);

-- ----------------------------------------------------------------------------
-- task_events (append-only lifecycle timeline)
-- ----------------------------------------------------------------------------
create table public.task_events (
  id           uuid primary key default gen_random_uuid(),
  task_id      uuid not null references public.tasks(id) on delete cascade,
  actor_id     uuid references public.profiles(id) on delete set null,
  event_type   text not null,       -- 'assigned' | 'received' | 'opened' | 'status_changed' | 'completed'
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

create index task_events_task_time_idx on public.task_events (task_id, created_at);

-- ----------------------------------------------------------------------------
-- comments (task-scoped discussion)
-- ----------------------------------------------------------------------------
create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks(id) on delete cascade,
  author_id   uuid not null references public.profiles(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 5000),
  created_at  timestamptz not null default now(),
  edited_at   timestamptz
);

create index comments_task_time_idx on public.comments (task_id, created_at);

-- ----------------------------------------------------------------------------
-- notifications
-- ----------------------------------------------------------------------------
create table public.notifications (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations(id) on delete cascade,
  recipient_id      uuid not null references public.profiles(id) on delete cascade,
  type              notification_type not null,
  title             text not null,
  message           text not null,
  entity_type       text,           -- 'task' | 'document' | 'comment'
  entity_id         uuid,
  read_at           timestamptz,
  created_at        timestamptz not null default now()
);

create index notifications_recipient_read_idx on public.notifications (recipient_id, read_at);
create index notifications_recipient_time_idx on public.notifications (recipient_id, created_at desc);

-- ----------------------------------------------------------------------------
-- audit_logs (append-only; writes only via service role)
-- ----------------------------------------------------------------------------
create table public.audit_logs (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid references public.organizations(id) on delete set null,
  actor_id          uuid references public.profiles(id) on delete set null,
  action            text not null,   -- 'auth.login' | 'document.viewed' | 'task.created' | ...
  entity_type       text,
  entity_id         uuid,
  metadata          jsonb not null default '{}'::jsonb,
  ip                inet,
  user_agent        text,
  created_at        timestamptz not null default now()
);

create index audit_logs_org_time_idx   on public.audit_logs (organization_id, created_at desc);
create index audit_logs_actor_idx      on public.audit_logs (actor_id);
create index audit_logs_entity_idx     on public.audit_logs (entity_type, entity_id);

-- ----------------------------------------------------------------------------
-- Trigger: create profile row when auth.users gets a new row
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- Trigger: prevent removing the last admin of an organization
-- ----------------------------------------------------------------------------
create or replace function public.enforce_last_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_role_id uuid;
  remaining     int;
  target_org    uuid;
begin
  select id into admin_role_id from public.roles where key = 'admin';
  if admin_role_id is null then
    return coalesce(new, old);
  end if;

  -- Only care if the row being removed/changed actually held the admin role
  if tg_op = 'DELETE' then
    if old.role_id <> admin_role_id then
      return old;
    end if;
    target_org := old.organization_id;
  else
    if old.role_id <> admin_role_id or new.role_id = admin_role_id then
      return new;
    end if;
    target_org := old.organization_id;
  end if;

  select count(*) into remaining
  from public.organization_members
  where organization_id = target_org
    and role_id = admin_role_id
    and not (user_id = old.user_id);

  if remaining = 0 then
    raise exception 'Cannot remove the last admin from organization %', target_org
      using errcode = 'check_violation';
  end if;

  return coalesce(new, old);
end;
$$;

create trigger organization_members_enforce_last_admin
  before update or delete on public.organization_members
  for each row execute function public.enforce_last_admin();

-- ----------------------------------------------------------------------------
-- Realtime
-- ----------------------------------------------------------------------------
-- Enable Realtime on tables the client subscribes to.
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.comments;
alter publication supabase_realtime add table public.task_events;