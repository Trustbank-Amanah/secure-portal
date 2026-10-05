-- ============================================================================
-- 0002_rls.sql
-- Row Level Security for the Secure Board & Executive Portal
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helper functions (security definer, stable, search_path pinned)
-- ----------------------------------------------------------------------------

-- Current user's organization ids (single-org MVP, but returns a set for safety)
create or replace function public.current_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id
  from public.organization_members
  where user_id = auth.uid();
$$;

-- Does the current user hold the given capability in the given org?
-- Capabilities are derived from role key via a static map.
create or replace function public.has_capability(p_org uuid, p_capability text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with my_role as (
    select r.key
    from public.organization_members m
    join public.roles r on r.id = m.role_id
    where m.organization_id = p_org
      and m.user_id = auth.uid()
    limit 1
  ),
  cap_map as (
    select * from (values
      -- Admin
      ('admin',    'document.upload'),
      ('admin',    'document.view'),
      ('admin',    'document.archive'),
      ('admin',    'task.create'),
      ('admin',    'task.assign'),
      ('admin',    'task.update_status'),
      ('admin',    'comment.create'),
      ('admin',    'user.manage'),
      ('admin',    'audit.view'),
      ('admin',    'settings.manage'),
      -- RvC
      ('rvc',      'document.upload'),
      ('rvc',      'document.view'),
      ('rvc',      'task.update_status'),
      ('rvc',      'comment.create'),
      -- Directie
      ('directie', 'document.upload'),
      ('directie', 'document.view'),
      ('directie', 'task.create'),
      ('directie', 'task.assign'),
      ('directie', 'task.update_status'),
      ('directie', 'comment.create'),
      -- CA
      ('ca',       'document.upload'),
      ('ca',       'document.view'),
      ('ca',       'task.update_status'),
      ('ca',       'comment.create')
    ) as t(role_key, capability)
  )
  select exists (
    select 1
    from my_role mr
    join cap_map cm on cm.role_key = mr.key
    where cm.capability = p_capability
  );
$$;

-- Can the current user see the given document?
create or replace function public.can_view_document(p_document_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with doc as (
    select d.id, d.organization_id, d.visibility
    from public.documents d
    where d.id = p_document_id
  )
  select exists (
    select 1
    from doc
    where doc.organization_id in (select public.current_org_ids())
      and (
        doc.visibility = 'org'
        or exists (
          select 1
          from public.document_access da
          join public.organization_members m
            on m.user_id = auth.uid()
           and m.organization_id = doc.organization_id
          where da.document_id = doc.id
            and (da.user_id = auth.uid() or da.role_id = m.role_id)
        )
      )
  );
$$;

-- Can the current user see the given task?
create or replace function public.can_view_task(p_task_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.tasks t
    where t.id = p_task_id
      and t.organization_id in (select public.current_org_ids())
      and (
        t.created_by = auth.uid()
        or exists (
          select 1 from public.task_assignees ta
          where ta.task_id = t.id and ta.user_id = auth.uid()
        )
        or public.has_capability(t.organization_id, 'task.create')
      )
  );
$$;

-- Is the current user an admin of the given org?
create or replace function public.is_admin(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_capability(p_org, 'user.manage');
$$;

-- ----------------------------------------------------------------------------
-- Enable RLS on every table
-- ----------------------------------------------------------------------------
alter table public.organizations         enable row level security;
alter table public.profiles              enable row level security;
alter table public.roles                 enable row level security;
alter table public.organization_members  enable row level security;
alter table public.documents             enable row level security;
alter table public.document_access       enable row level security;
alter table public.document_views        enable row level security;
alter table public.tasks                 enable row level security;
alter table public.task_assignees        enable row level security;
alter table public.task_events           enable row level security;
alter table public.comments              enable row level security;
alter table public.notifications         enable row level security;
alter table public.audit_logs            enable row level security;

-- ----------------------------------------------------------------------------
-- organizations
-- ----------------------------------------------------------------------------
create policy org_select_member on public.organizations
  for select using (id in (select public.current_org_ids()));

-- ----------------------------------------------------------------------------
-- profiles
-- Self, or anyone sharing an org (needed for assignee pickers, comment authors)
-- ----------------------------------------------------------------------------
create policy profiles_select on public.profiles
  for select using (
    id = auth.uid()
    or exists (
      select 1
      from public.organization_members m1
      join public.organization_members m2
        on m1.organization_id = m2.organization_id
      where m1.user_id = auth.uid()
        and m2.user_id = public.profiles.id
    )
  );

create policy profiles_update_self on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- ----------------------------------------------------------------------------
-- roles — readable by any authenticated user
-- ----------------------------------------------------------------------------
create policy roles_select on public.roles
  for select using (auth.uid() is not null);

-- ----------------------------------------------------------------------------
-- organization_members
-- ----------------------------------------------------------------------------
create policy om_select on public.organization_members
  for select using (organization_id in (select public.current_org_ids()));

create policy om_insert_admin on public.organization_members
  for insert with check (public.is_admin(organization_id));

create policy om_update_admin on public.organization_members
  for update using (public.is_admin(organization_id))
  with check (public.is_admin(organization_id));

create policy om_delete_admin on public.organization_members
  for delete using (public.is_admin(organization_id));

-- ----------------------------------------------------------------------------
-- documents
-- ----------------------------------------------------------------------------
create policy documents_select on public.documents
  for select using (public.can_view_document(id));

create policy documents_insert on public.documents
  for insert with check (
    organization_id in (select public.current_org_ids())
    and uploaded_by = auth.uid()
    and public.has_capability(organization_id, 'document.upload')
  );

create policy documents_update_archive on public.documents
  for update using (public.has_capability(organization_id, 'document.archive'))
  with check (public.has_capability(organization_id, 'document.archive'));

-- No DELETE policy: soft-delete only.

-- ----------------------------------------------------------------------------
-- document_access — visible to those who can view the document; writable by admins
-- ----------------------------------------------------------------------------
create policy doc_access_select on public.document_access
  for select using (public.can_view_document(document_id));

create policy doc_access_write on public.document_access
  for all using (
    exists (
      select 1 from public.documents d
      where d.id = document_id
        and public.has_capability(d.organization_id, 'document.archive')
    )
  )
  with check (
    exists (
      select 1 from public.documents d
      where d.id = document_id
        and public.has_capability(d.organization_id, 'document.archive')
    )
  );

-- ----------------------------------------------------------------------------
-- document_views
-- Insert only for self, only if can view doc. Select if can view doc or admin.
-- ----------------------------------------------------------------------------
create policy doc_views_insert on public.document_views
  for insert with check (
    user_id = auth.uid()
    and public.can_view_document(document_id)
  );

create policy doc_views_update_own on public.document_views
  for update using (
    user_id = auth.uid() and public.can_view_document(document_id)
  ) with check (
    user_id = auth.uid() and public.can_view_document(document_id)
  );

create policy doc_views_select on public.document_views
  for select using (
    public.can_view_document(document_id)
    or exists (
      select 1 from public.documents d
      where d.id = document_id
        and public.has_capability(d.organization_id, 'audit.view')
    )
  );

-- ----------------------------------------------------------------------------
-- tasks
-- ----------------------------------------------------------------------------
create policy tasks_select on public.tasks
  for select using (public.can_view_task(id));

create policy tasks_insert on public.tasks
  for insert with check (
    organization_id in (select public.current_org_ids())
    and created_by = auth.uid()
    and public.has_capability(organization_id, 'task.create')
  );

-- UPDATE: creator, admin, or assignee (assignees can only change status/progress
-- in the app layer; RLS allows the row-level update for simplicity).
create policy tasks_update on public.tasks
  for update using (
    created_by = auth.uid()
    or public.has_capability(organization_id, 'task.create')
    or exists (
      select 1 from public.task_assignees ta
      where ta.task_id = id and ta.user_id = auth.uid()
    )
  )
  with check (
    organization_id in (select public.current_org_ids())
  );

-- ----------------------------------------------------------------------------
-- task_assignees
-- Reassignment: creator or admin only (per decision).
-- ----------------------------------------------------------------------------
create policy task_assignees_select on public.task_assignees
  for select using (public.can_view_task(task_id));

create policy task_assignees_write on public.task_assignees
  for all using (
    exists (
      select 1 from public.tasks t
      where t.id = task_id
        and (
          t.created_by = auth.uid()
          or public.has_capability(t.organization_id, 'task.assign')
        )
    )
  )
  with check (
    exists (
      select 1 from public.tasks t
      where t.id = task_id
        and (
          t.created_by = auth.uid()
          or public.has_capability(t.organization_id, 'task.assign')
        )
    )
  );

-- ----------------------------------------------------------------------------
-- task_events — read if can view task; INSERT/UPDATE/DELETE denied to clients.
-- The service-role client (server-side only) writes these.
-- ----------------------------------------------------------------------------
create policy task_events_select on public.task_events
  for select using (public.can_view_task(task_id));

-- ----------------------------------------------------------------------------
-- comments
-- ----------------------------------------------------------------------------
create policy comments_select on public.comments
  for select using (public.can_view_task(task_id));

create policy comments_insert on public.comments
  for insert with check (
    author_id = auth.uid()
    and public.can_view_task(task_id)
    and exists (
      select 1 from public.tasks t
      where t.id = task_id
        and public.has_capability(t.organization_id, 'comment.create')
    )
  );

-- No UPDATE/DELETE in MVP.

-- ----------------------------------------------------------------------------
-- notifications — own only
-- ----------------------------------------------------------------------------
create policy notifications_select on public.notifications
  for select using (recipient_id = auth.uid());

create policy notifications_update_own on public.notifications
  for update using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

-- ----------------------------------------------------------------------------
-- audit_logs — read for admins; no writes from clients
-- ----------------------------------------------------------------------------
create policy audit_logs_select on public.audit_logs
  for select using (
    organization_id is not null
    and public.has_capability(organization_id, 'audit.view')
  );

-- No INSERT/UPDATE/DELETE policies: only the service-role client can write.