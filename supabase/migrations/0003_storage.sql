-- ============================================================================
-- 0003_storage.sql
-- Private 'documents' bucket and storage.objects RLS
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Bucket
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents',
  'documents',
  false,
  52428800, -- 50 MiB
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ----------------------------------------------------------------------------
-- storage.objects policies for the 'documents' bucket
--
-- Object key convention: {organization_id}/{document_id}/{filename}
-- ----------------------------------------------------------------------------

-- Helper: does the current user have a documents row for this object path?
create or replace function public.can_view_storage_object(p_name text)
returns boolean
language sql
stable
security definer
set search_path = public, storage
as $$
  select exists (
    select 1
    from public.documents d
    where d.storage_path = p_name
      and public.can_view_document(d.id)
  );
$$;

-- SELECT: only if a matching documents row exists and user can view it
create policy storage_documents_select on storage.objects
  for select using (
    bucket_id = 'documents'
    and public.can_view_storage_object(name)
  );

-- INSERT: user uploads to a path that matches an existing document row
-- they created. The app first inserts the documents row via Server Action,
-- then requests a signed upload URL scoped to the exact path.
create policy storage_documents_insert on storage.objects
  for insert with check (
    bucket_id = 'documents'
    and exists (
      select 1
      from public.documents d
      where d.storage_path = name
        and d.uploaded_by = auth.uid()
        and public.has_capability(d.organization_id, 'document.upload')
    )
  );

-- UPDATE/DELETE: denied to clients. Archival/purge happens via service role.