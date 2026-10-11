-- Prevent users from granting themselves the admin role through signup metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  requested_role text := coalesce(new.raw_user_meta_data ->> 'role', 'buyer');
  safe_role public.user_role;
begin
  safe_role := case
    when requested_role in ('buyer', 'seller', 'producer', 'service_provider', 'entrepreneur', 'creator')
      then requested_role::public.user_role
    else 'buyer'::public.user_role
  end;

  insert into public.profiles (id, display_name, role, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, new.phone, 'Membre Economia'), '@', 1)),
    safe_role,
    new.phone
  );
  return new;
end;
$$;

-- Create an administrator safely from the Supabase SQL editor after the account signs up:
-- update public.profiles
-- set role = 'admin'
-- where id = (select id from auth.users where email = 'admin@votre-domaine.com');