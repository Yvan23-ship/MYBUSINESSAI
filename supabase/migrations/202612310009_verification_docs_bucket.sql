-- =====================================================================
-- ECONOMIA — Double Scan : bucket privé pour les pièces justificatives
-- Owner-only write (dossier auth.uid()), lecture : propriétaire OU Modération.
-- Aucun lien public. 8 Mo max, images et PDF uniquement.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verification-docs', 'verification-docs', false, 8388608,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 8388608,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];

-- Corps de chemin autorisé : <uid>/<fichier>
-- Upload : uniquement dans son propre dossier
drop policy if exists "verification_docs_insert_own" on storage.objects;
create policy "verification_docs_insert_own"
on storage.objects for insert to authenticated
with check (bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text);

-- Lecture : le propriétaire de la pièce, ou un membre Modération (AAL2 vérifié par has_admin_role)
drop policy if exists "verification_docs_select_own_or_moderation" on storage.objects;
create policy "verification_docs_select_own_or_moderation"
on storage.objects for select to authenticated
using (bucket_id = 'verification-docs'
       and ((storage.foldername(name))[1] = auth.uid()::text or public.has_admin_role('moderation')));

-- Aucune mise à jour / suppression côté client
drop policy if exists "verification_docs_update_own" on storage.objects;
drop policy if exists "verification_docs_delete_own" on storage.objects;

-- Trace
insert into public.admin_audit_log (actor_id, actor_role, action, target_type, target_id, detail)
values (null, 'system', 'double_scan_docs_bucket_installed', 'storage_bucket', 'verification-docs',
        '{"public": false, "max_bytes": 8388608}'::jsonb);
