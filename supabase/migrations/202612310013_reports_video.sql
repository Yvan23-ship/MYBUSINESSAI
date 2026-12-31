-- Signalements : prise en charge des vidéos pédagogiques (educational_videos).
-- La RLS existante ("Users create reports", "Users read own reports", "Admins update reports")
-- reste valable telle quelle : elle est au niveau de la table, pas de la colonne.
alter table public.reports
  add column if not exists video_id uuid references public.educational_videos(id) on delete cascade;

create index if not exists reports_video_id_idx on public.reports (video_id) where video_id is not null;
