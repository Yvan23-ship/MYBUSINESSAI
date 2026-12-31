-- =====================================================================
-- ECONOMIA — Double Scan (DVS) : double vérification des vendeurs
-- Porte 1 — Scan IA déterministe & explicable (score 0-100, motifs listés,
--           aucun appel externe, auditable en base).
-- Porte 2 — Revue HUMAINE (rôle moderation, AAL2/MFA) : seul un humain
--           peut accorder le badge. Refus motivé ≥ 10 caractères obligatoire.
-- Wallet / Trust Score / commandes : jamais modifiés ici.
-- Additive uniquement.
-- =====================================================================

alter table public.verification_requests
  add column if not exists document_url_2 text,
  add column if not exists ai_scan jsonb;

-- ---------- Porte 1 : soumission + scan IA ----------
create or replace function public.submit_double_scan(
  p_note text,
  p_document_url text default null,
  p_document_url_2 text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_score integer := 0;
  v_reasons jsonb := '[]'::jsonb;
  v_verdict text;
  v_business public.businesses%rowtype;
  v_has_business boolean;
  v_inserted uuid;
begin
  if v_uid is null then
    raise exception 'Connexion requise.';
  end if;
  if v_note is null or char_length(v_note) < 10 then
    raise exception 'Présentez votre activité (10 caractères minimum).';
  end if;

  -- Pièce 1 : identité (+25)
  if p_document_url is not null then
    v_score := v_score + 25;
    v_reasons := v_reasons || jsonb_build_array(jsonb_build_object('label', 'Pièce d''identité fournie', 'ok', true));
  else
    v_reasons := v_reasons || jsonb_build_array(jsonb_build_object('label', 'Pièce d''identité manquante', 'ok', false));
  end if;

  -- Pièce 2 : justificatif d'activité (+25)
  if p_document_url_2 is not null then
    v_score := v_score + 25;
    v_reasons := v_reasons || jsonb_build_array(jsonb_build_object('label', 'Justificatif d''activité fourni', 'ok', true));
  else
    v_reasons := v_reasons || jsonb_build_array(jsonb_build_object('label', 'Justificatif d''activité manquant', 'ok', false));
  end if;

  -- Profondeur de la présentation (+10 / +20)
  if char_length(v_note) >= 80 then
    v_score := v_score + 20;
    v_reasons := v_reasons || jsonb_build_array(jsonb_build_object('label', 'Présentation détaillée (≥ 80 caractères)', 'ok', true));
  elsif char_length(v_note) >= 40 then
    v_score := v_score + 10;
    v_reasons := v_reasons || jsonb_build_array(jsonb_build_object('label', 'Présentation suffisante (≥ 40 caractères)', 'ok', true));
  else
    v_reasons := v_reasons || jsonb_build_array(jsonb_build_object('label', 'Présentation trop courte (< 40 caractères)', 'ok', false));
  end if;

  -- Commerce structuré : secteur + ville + description (+15)
  select * into v_business from public.businesses where owner_id = v_uid limit 1;
  v_has_business := found;
  if v_has_business
     and v_business.sector is not null and char_length(trim(v_business.sector)) > 0
     and v_business.city is not null and char_length(trim(v_business.city)) > 0
     and char_length(coalesce(v_business.description, '')) >= 20 then
    v_score := v_score + 15;
    v_reasons := v_reasons || jsonb_build_array(jsonb_build_object('label', 'Page entreprise complète (secteur, ville, description)', 'ok', true));
  else
    v_reasons := v_reasons || jsonb_build_array(jsonb_build_object('label', 'Page entreprise incomplète (secteur, ville, description ≥ 20 car)', 'ok', false));
  end if;

  -- Téléphone camerounais vérifiable (+15)
  if v_has_business and v_business.phone is not null and v_business.phone ~ '^(\+237|00237|6)[0-9 .()-]{7,}$' then
    v_score := v_score + 15;
    v_reasons := v_reasons || jsonb_build_array(jsonb_build_object('label', 'Téléphone camerounais renseigné', 'ok', true));
  else
    v_reasons := v_reasons || jsonb_build_array(jsonb_build_object('label', 'Téléphone camerounais absent ou invalide', 'ok', false));
  end if;

  v_verdict := case when v_score >= 70 then 'pass' when v_score >= 40 then 'review' else 'fail' end;

  insert into public.verification_requests (requester_id, note, document_url, document_url_2, ai_scan)
  values (v_uid, v_note, p_document_url, p_document_url_2,
          jsonb_build_object('score', v_score, 'verdict', v_verdict, 'reasons', v_reasons, 'model', 'economia-heuristics-v1'))
  returning id into v_inserted;

  return jsonb_build_object('id', v_inserted, 'score', v_score, 'verdict', v_verdict, 'reasons', v_reasons);

exception when unique_violation then
  raise exception 'Vous avez déjà une demande de certification en cours.';
end $$;

revoke all on function public.submit_double_scan(text, text, text) from public, anon;
grant execute on function public.submit_double_scan(text, text, text) to authenticated;

-- ---------- Porte 2 : revue HUMAINE (Modération, AAL2/MFA) ----------
create or replace function public.admin_double_scan_review(
  p_request_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.verification_requests%rowtype;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if not public.has_admin_role('moderation') then
    raise exception 'not_authorized';
  end if;

  select * into v_req from public.verification_requests where id = p_request_id for update;
  if not found then
    raise exception 'Demande introuvable.';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Demande déjà traitée.';
  end if;

  if not p_approve and (v_reason is null or char_length(v_reason) < 10) then
    raise exception 'Motif de refus obligatoire (10 caractères minimum).';
  end if;

  update public.verification_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewed_by = auth.uid(),
         reviewed_at = now()
   where id = p_request_id;

  if p_approve then
    update public.profiles set is_verified = true, updated_at = now() where id = v_req.requester_id;
  end if;

  perform public.admin_log(
    case when p_approve then 'double_scan_approved' else 'double_scan_rejected' end,
    'verification_request',
    p_request_id::text,
    jsonb_build_object(
      'requester_id', v_req.requester_id,
      'ai_score', coalesce((v_req.ai_scan ->> 'score')::integer, -1),
      'ai_verdict', coalesce(v_req.ai_scan ->> 'verdict', 'unknown'),
      'reason', v_reason
    ),
    'moderation'
  );

  return jsonb_build_object('status', case when p_approve then 'approved' else 'rejected' end, 'id', p_request_id);
end $$;

revoke all on function public.admin_double_scan_review(uuid, boolean, text) from public, anon;
grant execute on function public.admin_double_scan_review(uuid, boolean, text) to authenticated;

-- Trace d'installation
insert into public.admin_audit_log (actor_id, actor_role, action, target_type, target_id, detail)
values (null, 'system', 'double_scan_installed', 'migration', '202612310008',
        '{"gates": ["deterministic_ai", "human_moderation"]}'::jsonb);
