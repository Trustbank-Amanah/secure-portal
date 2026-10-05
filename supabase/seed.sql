-- ============================================================================
-- seed.sql
-- Idempotent seed for local + initial cloud setup
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Roles
-- ----------------------------------------------------------------------------
insert into public.roles (key, name, description) values
  ('admin',    'Admin',    'Full management of users, roles, documents, tasks, audit'),
  ('rvc',      'RvC',      'Raad van Commissarissen — view docs, work assigned tasks'),
  ('directie', 'Directie', 'Board — create/assign tasks, upload docs'),
  ('ca',       'CA',       'Corporate Affairs — view docs, work assigned tasks')
on conflict (key) do update
  set name = excluded.name,
      description = excluded.description;

-- ----------------------------------------------------------------------------
-- Organization (single org in MVP)
-- ----------------------------------------------------------------------------
insert into public.organizations (id, name, slug)
values (
  '00000000-0000-0000-0000-000000000001',
  'Default Organization',
  'default'
)
on conflict (slug) do nothing;

-- ----------------------------------------------------------------------------
-- Bootstrap admin
--
-- IMPORTANT: replace the email below with a real user you will create via
-- Supabase Auth (dashboard or sign-up flow). The trigger on auth.users will
-- create the matching profiles row; we then link that profile to the admin
-- role in the default org.
--
-- This block is a no-op if the user doesn't exist yet, so it is safe to run
-- before the auth user is created. Re-run seed after creating the user.
-- ----------------------------------------------------------------------------
do $$
declare
  v_admin_email citext := 'Gianni.Aloea@trustbankamanah.com';
  v_org_id      uuid    := '00000000-0000-0000-0000-000000000001';
  v_admin_role  uuid;
  v_profile_id  uuid;
begin
  select id into v_admin_role from public.roles where key = 'admin';

  select id into v_profile_id
  from public.profiles
  where email = v_admin_email;

  if v_profile_id is null then
    raise notice 'Admin profile % not found yet. Create the auth user and re-run seed.', v_admin_email;
    return;
  end if;

  insert into public.organization_members (organization_id, user_id, role_id)
  values (v_org_id, v_profile_id, v_admin_role)
  on conflict (organization_id, user_id) do update
    set role_id = excluded.role_id;

  -- Set default org on profile
  update public.profiles
     set default_organization_id = v_org_id
   where id = v_profile_id;
end $$;