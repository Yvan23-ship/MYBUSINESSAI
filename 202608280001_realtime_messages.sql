-- Active les mises à jour en direct (Supabase Realtime) pour la messagerie :
-- sans ceci, les nouveaux messages n'apparaissent qu'au rechargement du fil.
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;
