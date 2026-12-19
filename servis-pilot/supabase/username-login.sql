-- Kullanıcı adı ile giriş için Supabase SQL Editor'de bir kez çalıştırın.
begin;

alter table public.profiles add column if not exists username text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_username_format_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_username_format_check
      check (username is null or username ~ '^[a-z0-9._-]{3,32}$');
  end if;
end $$;

create unique index if not exists profiles_username_lower_uidx
  on public.profiles (lower(username))
  where username is not null;

-- Secret API key maps to service_role; allow this server-only lookup, not browser roles.
grant usage on schema public to service_role;
grant select (id, username) on public.profiles to service_role;

do $$
declare
  pilot_user_id uuid := '6ae06ad2-05f7-4e6d-9304-65d2083cdb52';
  initial_username text;
begin
  select lower(split_part(u.email, '@', 1))
    into initial_username
    from auth.users u
   where u.id = pilot_user_id;

  if initial_username is null then
    raise exception 'Pilot Auth kullanıcısı bulunamadı';
  end if;
  if initial_username !~ '^[a-z0-9._-]{3,32}$' then
    raise exception 'E-posta ön eki geçerli kullanıcı adı biçiminde değil; kullanıcı adını elle belirleyin';
  end if;

  update public.profiles
     set username = initial_username
   where id = pilot_user_id;

  if not found then
    raise exception 'Pilot profili bulunamadı; önce tek kullanıcı kurulum sorgusunu çalıştırın';
  end if;
end $$;

notify pgrst, 'reload schema';

commit;
