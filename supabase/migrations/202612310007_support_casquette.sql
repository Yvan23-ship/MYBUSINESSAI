-- =====================================================================
-- ECONOMIA — Casquette Support (Phase 2)
-- Rôle 'support' : assistance utilisateurs + traitement des signalements.
-- INTERDIT : toute écriture Wallet / Trust Score / commandes / comptes.
-- Seules écritures autorisées : statut du signalement (workflow borné),
-- journalisées dans admin_audit_log (chaîné) via admin_log().
-- =====================================================================

-- ---------- 1. Vue d'ensemble signalements ----------
create or replace function public.admin_support_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not public.has_admin_role('support') then
    raise exception 'not_authorized';
  end if;

  select jsonb_build_object(
    'open', (select count(*) from public.reports where status = 'open'),
    'reviewing', (select count(*) from public.reports where status = 'reviewing'),
    'resolved_30d', (select count(*) from public.reports where status = 'resolved' and reviewed_at >= now() - interval '30 days'),
    'dismissed_30d', (select count(*) from public.reports where status = 'dismissed' and reviewed_at >= now() - interval '30 days'),
    'total', (select count(*) from public.reports),
    'avg_resolution_hours', coalesce((
      select round(avg(extract(epoch from reviewed_at - created_at) / 3600)::numeric, 1)
      from public.reports
      where status in ('resolved', 'dismissed') and reviewed_at is not null
    ), 0)
  ) into v;

  return v;
end $$;

revoke all on function public.admin_support_overview() from public, anon;
grant execute on function public.admin_support_overview() to authenticated;

-- ---------- 2. File des signalements (filtrée) ----------
create or replace function public.admin_support_reports(p_status text default null, p_limit integer default 40)
returns table (
  id uuid,
  reason text,
  details text,
  status text,
  reporter_name text,
  target_label text,
  created_at timestamptz,
  reviewed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_admin_role('support') then
    raise exception 'not_authorized';
  end if;

  return query
  select r.id,
         r.reason,
         r.details,
         r.status::text,
         coalesce(rep.display_name, 'Inconnu') as reporter_name,
         coalesce(l.title, tgt.display_name, 'Story') as target_label,
         r.created_at,
         r.reviewed_at
  from public.reports r
  left join public.profiles rep on rep.id = r.reporter_id
  left join public.profiles tgt on tgt.id = r.reported_user_id
  left join public.listings l on l.id = r.listing_id
  where p_status is null or r.status::text = p_status
  order by case r.status::text when 'open' then 0 when 'reviewing' then 1 else 2 end, r.created_at desc
  limit greatest(1, least(coalesce(p_limit, 40), 200));
end $$;

revoke all on function public.admin_support_reports(text, integer) from public, anon;
grant execute on function public.admin_support_reports(text, integer) to authenticated;

-- ---------- 3. Workflow borné d'un signalement ----------
-- Transitions : open → reviewing → resolved|dismissed ; reviewing → resolved|dismissed.
-- Motif obligatoire (≥ 10 caractères) pour resolved/dismissed. Aucune autre écriture.
create or replace function public.admin_support_report_update(
  p_report_id uuid,
  p_status text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report public.reports%rowtype;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_action text;
begin
  if not public.has_admin_role('support') then
    raise exception 'not_authorized';
  end if;

  if p_status not in ('reviewing', 'resolved', 'dismissed') then
    raise exception 'Statut invalide.';
  end if;

  select * into v_report from public.reports where id = p_report_id for update;
  if not found then
    raise exception 'Signalement introuvable.';
  end if;

  -- Transitions autorisées uniquement
  if v_report.status::text = 'open' and p_status not in ('reviewing', 'resolved', 'dismissed') then
    raise exception 'Transition interdite depuis open.';
  elsif v_report.status::text = 'reviewing' and p_status = 'reviewing' then
    raise exception 'Déjà en cours d''examen.';
  elsif v_report.status::text in ('resolved', 'dismissed') then
    raise exception 'Signalement déjà clôturé.';
  end if;

  if p_status in ('resolved', 'dismissed') and (v_note is null or char_length(v_note) < 10) then
    raise exception 'Motif de clôture obligatoire (10 caractères minimum).';
  end if;

  update public.reports
     set status = p_status::public.report_status,
         reviewed_by = auth.uid(),
         reviewed_at = now()
   where id = p_report_id;

  v_action := 'support_report_' || p_status;
  perform public.admin_log(v_action, 'report', p_report_id::text,
    jsonb_build_object('reason', v_report.reason, 'new_status', p_status, 'note', v_note),
    'support');

  return jsonb_build_object('status', p_status, 'id', p_report_id);
end $$;

revoke all on function public.admin_support_report_update(uuid, text, text) from public, anon;
grant execute on function public.admin_support_report_update(uuid, text, text) to authenticated;

-- Trace d'installation
insert into public.admin_audit_log (actor_id, actor_role, action, target_type, target_id, detail)
values (null, 'system', 'support_casquette_installed', 'migration', '202612310007',
        '{"phase": "phase2", "mode": "reports_workflow_only"}'::jsonb);
