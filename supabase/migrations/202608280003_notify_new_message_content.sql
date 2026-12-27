-- Le trigger de notification à la réception d'un message existait déjà (messages_notify_members,
-- voir 202608010001), mais le titre/corps ne mentionnaient pas l'expéditeur. Ce correctif enrichit
-- le contenu ; le vrai bug (l'onglet Notifications ne lisait pas ces lignes) est côté frontend.
create or replace function public.notify_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  sender_name text;
begin
  select display_name into sender_name from public.profiles where id = new.sender_id;
  sender_name := coalesce(sender_name, 'Un membre Économia');

  insert into public.notifications (user_id, kind, title, body, data)
  select
    cm.user_id,
    'message',
    'Nouveau message de ' || sender_name,
    left(new.body, 60) || (case when char_length(new.body) > 60 then '…' else '' end),
    jsonb_build_object('conversation_id', new.conversation_id, 'sender_id', new.sender_id)
  from public.conversation_members cm
  where cm.conversation_id = new.conversation_id and cm.user_id <> new.sender_id;
  return new;
end;
$$;

-- Le badge de notifications du frontend écoute les INSERT en direct sur cette table
-- (même mécanisme que pour les messages) : sans ceci, il ne se met à jour qu'au rechargement.
do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end $$;
