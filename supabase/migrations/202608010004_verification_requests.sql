-- Professional verification requests. Users request a badge; only administrators approve it.
create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  note text not null check (char_length(note) between 10 and 1200),
  document_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists one_pending_verification_per_user
on public.verification_requests(requester_id)
where status = 'pending';

create index if not exists verification_requests_status_idx
on public.verification_requests(status, created_at desc);

drop trigger if exists verification_requests_set_updated_at on public.verification_requests;
create trigger verification_requests_set_updated_at before update on public.verification_requests
for each row execute function public.set_updated_at();

alter table public.verification_requests enable row level security;

create policy "Users submit verification requests"
on public.verification_requests for insert to authenticated
with check (requester_id = (select auth.uid()) and status = 'pending');

create policy "Users read own verification requests"
on public.verification_requests for select to authenticated
using (requester_id = (select auth.uid()) or public.is_admin());

create policy "Admins review verification requests"
on public.verification_requests for update to authenticated
using (public.is_admin())
with check (public.is_admin());

create or replace function public.review_verification_request(target_request_id uuid, decision text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
begin
  if not public.is_admin() then raise exception 'Administrator required'; end if;
  if decision not in ('approved', 'rejected') then raise exception 'Invalid decision'; end if;

  update public.verification_requests
  set status = decision,
      reviewed_by = (select auth.uid()),
      reviewed_at = now(),
      updated_at = now()
  where id = target_request_id and status = 'pending'
  returning requester_id into target_user_id;

  if target_user_id is null then raise exception 'Request unavailable'; end if;
  if decision = 'approved' then
    update public.profiles set is_verified = true, updated_at = now() where id = target_user_id;
  end if;
end;
$$;

grant execute on function public.review_verification_request(uuid, text) to authenticated;
grant select, insert, update on public.verification_requests to authenticated;

-- A regular account must never be able to promote itself or change its verification flag.
revoke update (role) on public.profiles from authenticated;
revoke update (is_verified) on public.profiles from authenticated;
revoke update (is_suspended) on public.profiles from authenticated;