-- Sunucu yeniden başlatmalarında ve serverless örneklerde kalıcı giriş denemesi sınırı
begin;

create table if not exists public.login_attempts (
  attempt_key text primary key,
  attempt_count integer not null default 0,
  reset_at timestamptz not null
);
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from public, anon, authenticated;
grant select, insert, update, delete on public.login_attempts to service_role;

create or replace function public.pilot_login_guard(
  p_key text,
  p_action text,
  p_max integer default 8,
  p_window_seconds integer default 600
) returns boolean language plpgsql security definer set search_path='' as $$
declare
  rec public.login_attempts;
begin
  if p_action = 'clear' then
    delete from public.login_attempts where attempt_key = p_key;
    return true;
  end if;

  if p_action = 'check' then
    select * into rec from public.login_attempts where attempt_key = p_key;
    if found and rec.reset_at > now() and rec.attempt_count >= p_max then
      return false;
    end if;
    return true;
  end if;

  if p_action = 'fail' then
    insert into public.login_attempts(attempt_key, attempt_count, reset_at)
    values (p_key, 1, now() + make_interval(secs => p_window_seconds))
    on conflict (attempt_key) do update
    set
      attempt_count = case when public.login_attempts.reset_at <= now() then 1 else public.login_attempts.attempt_count + 1 end,
      reset_at = case when public.login_attempts.reset_at <= now() then now() + make_interval(secs => p_window_seconds) else public.login_attempts.reset_at end;
    return true;
  end if;

  return true;
end $$;

revoke all on function public.pilot_login_guard(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.pilot_login_guard(text, text, integer, integer) to service_role;

notify pgrst, 'reload schema';
commit;
