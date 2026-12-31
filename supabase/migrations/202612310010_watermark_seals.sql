-- =====================================================================
-- ECONOMIA — Scellés de marque (watermark verifiable)
-- Chaque vidéo publiée porte dans chaque frame un code unique (ECO-XXXXXX).
-- verify_watermark_seal(code) est PUBLIC (anon ok) : quiconque voit la marque
-- peut vérifier l'origine — l'équivalent d'un certificat collé sur la vidéo.
-- Les scellés ne modifient ni wallet, ni Trust Score, ni commandes.
-- =====================================================================

create table if not exists public.watermark_seals (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('educational_video', 'business_post', 'story')),
  title text,
  media_url text,
  created_at timestamptz not null default now()
);

alter table public.watermark_seals enable row level security;

-- Insertion : uniquement pour soi (le créateur de la vidéo)
drop policy if exists "seals_insert_own" on public.watermark_seals;
create policy "seals_insert_own" on public.watermark_seals
  for insert to authenticated with check (owner_id = auth.uid());

-- Aucune policy SELECT/UPDATE/DELETE directe :
-- la lecture publique passe UNIQUEMENT par verify_watermark_seal (champs non sensibles).

create index if not exists watermark_seals_owner_idx on public.watermark_seals(owner_id);
create index if not exists watermark_seals_created_idx on public.watermark_seals(created_at desc);

-- =====================================================================
-- Verification publique d'un scellé (anon + authenticated)
-- =====================================================================
create or replace function public.verify_watermark_seal(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
  v_row record;
begin
  if v_code !~ '^ECO-[A-Z2-9]{6}$' then
    return jsonb_build_object('found', false, 'code', v_code, 'reason', 'invalid_format');
  end if;

  select s.code, s.kind, s.title, s.media_url, s.created_at, p.display_name, p.is_verified
    into v_row
    from public.watermark_seals s
    join public.profiles p on p.id = s.owner_id
   where s.code = v_code
   limit 1;

  if not found then
    return jsonb_build_object('found', false, 'code', v_code, 'reason', 'unknown');
  end if;

  return jsonb_build_object(
    'found', true,
    'code', v_row.code,
    'kind', v_row.kind,
    'title', coalesce(v_row.title, 'Vidéo Économia'),
    'mediaUrl', v_row.media_url,
    'publishedAt', v_row.created_at,
    'creator', v_row.display_name,
    'certified', coalesce(v_row.is_verified, false)
  );
end $$;

revoke all on function public.verify_watermark_seal(text) from public;
grant execute on function public.verify_watermark_seal(text) to anon, authenticated;

-- Trace d'installation
insert into public.admin_audit_log (actor_id, actor_role, action, target_type, target_id, detail)
values (null, 'system', 'watermark_seals_installed', 'migration', '202612310010',
        '{"verify": "public_rpc", "format": "ECO-XXXXXX"}'::jsonb);
