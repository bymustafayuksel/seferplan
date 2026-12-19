-- Önkoşul: schema.sql, username-login.sql, admin-management.sql, reliability.sql, pilot-operations.sql
begin;

alter table public.profiles add column if not exists is_active boolean not null default true;
alter table public.employees add column if not exists is_active boolean not null default true;

grant select (id, full_name, username, role, is_active) on public.profiles to service_role;
grant update (is_active) on public.profiles, public.employees to service_role;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
grant select, insert, delete on public.push_subscriptions to service_role;

create or replace function public.pilot_set_active(
  p_target_kind text,
  p_target_id uuid,
  p_active boolean,
  p_actor uuid
) returns void language plpgsql security definer set search_path='' as $$
declare
  linked_emp_id uuid;
begin
  perform pg_advisory_xact_lock(20261023, 1);
  if not exists(select 1 from public.profiles where id = p_actor and role = 'admin' and is_active = true) then
    raise exception 'Bu işlem yalnızca aktif İK için kullanılabilir';
  end if;
  if p_target_kind = 'user' then
    if p_target_id = p_actor and not p_active then
      raise exception 'Kendi hesabınızı pasife alamazsınız';
    end if;
    update public.profiles set is_active = p_active where id = p_target_id;
    if not found then raise exception 'Kullanıcı bulunamadı'; end if;
    update public.employees set is_active = p_active where profile_id = p_target_id;
  elsif p_target_kind = 'employee' then
    update public.employees set is_active = p_active where id = p_target_id returning profile_id into linked_emp_id;
    if not found then raise exception 'Personel bulunamadı'; end if;
    if linked_emp_id is not null then
      update public.profiles set is_active = p_active where id = linked_emp_id;
    end if;
  else
    raise exception 'Geçersiz hedef';
  end if;
end $$;

revoke all on function public.pilot_set_active(text, uuid, boolean, uuid) from public, anon, authenticated;
grant execute on function public.pilot_set_active(text, uuid, boolean, uuid) to service_role;

notify pgrst, 'reload schema';
commit;
