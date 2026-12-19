-- Adds safe multi-tenant deletion for users and trial/completed trips.
begin;

create or replace function public.pilot_delete_trip(p_trip_id uuid, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_company uuid;
  trip_company uuid;
  trip_status text;
begin
  select company_id into actor_company
  from public.profiles
  where id = p_actor and role = 'admin';
  if actor_company is null then
    raise exception 'Bu işlem yalnızca İK için kullanılabilir.';
  end if;

  select company_id, status into trip_company, trip_status
  from public.trips
  where id = p_trip_id;
  if trip_company is null or trip_company <> actor_company then
    raise exception 'Sefer bulunamadı.';
  end if;
  if trip_status = 'active' then
    raise exception 'Aktif seferi silmeden önce kapatın.';
  end if;

  delete from public.trip_positions where trip_id = p_trip_id;
  delete from public.trip_passengers where trip_id = p_trip_id;
  delete from public.pilot_operation_log where trip_id = p_trip_id;
  delete from public.pilot_plan_log where trip_id = p_trip_id;
  delete from public.pilot_odometer_log where trip_id = p_trip_id;
  delete from public.trips where id = p_trip_id;
end;
$$;

create or replace function public.pilot_delete_user(p_user_id uuid, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_company uuid;
  target_company uuid;
begin
  if p_user_id = p_actor then
    raise exception 'Kendi aktif yönetici hesabınızı silemezsiniz.';
  end if;

  select company_id into actor_company
  from public.profiles
  where id = p_actor and role = 'admin';
  if actor_company is null then
    raise exception 'Bu işlem yalnızca İK için kullanılabilir.';
  end if;

  select company_id into target_company
  from public.profiles
  where id = p_user_id;
  if target_company is null or target_company <> actor_company then
    raise exception 'Kullanıcı hesabı bulunamadı.';
  end if;

  if exists (select 1 from public.trips where driver_id = p_user_id) then
    raise exception 'Bu şoföre bağlı sefer kayıtları var. Önce ilgili seferleri silin veya şoförü değiştirin.';
  end if;

  update public.employees set profile_id = null where profile_id = p_user_id;
  update public.trips set created_by = null where created_by = p_user_id;
  delete from public.pilot_operation_log where actor_id = p_user_id;
  delete from public.pilot_plan_log where actor_id = p_user_id;
  delete from public.pilot_odometer_log where actor_id = p_user_id;
  delete from public.push_subscriptions where user_id = p_user_id;
  delete from public.profiles where id = p_user_id;
end;
$$;

revoke all on function public.pilot_delete_trip(uuid, uuid) from public, anon, authenticated;
revoke all on function public.pilot_delete_user(uuid, uuid) from public, anon, authenticated;
grant execute on function public.pilot_delete_trip(uuid, uuid) to service_role;
grant execute on function public.pilot_delete_user(uuid, uuid) to service_role;

create or replace function public.pilot_delete_employee(p_employee_id uuid, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_company uuid;
  emp_company uuid;
begin
  select company_id into actor_company
  from public.profiles
  where id = p_actor and role = 'admin';
  if actor_company is null then
    raise exception 'Bu işlem yalnızca İK için kullanılabilir.';
  end if;

  select company_id into emp_company
  from public.employees
  where id = p_employee_id;
  if emp_company is null or emp_company <> actor_company then
    raise exception 'Personel kaydı bulunamadı.';
  end if;

  if exists (
    select 1
    from public.trip_passengers tp
    join public.trips t on t.id = tp.trip_id
    where tp.employee_id = p_employee_id and t.status = 'active'
  ) then
    raise exception 'Aktif seferde kayıtlı personel silinemez.';
  end if;

  delete from public.trip_passengers where employee_id = p_employee_id;
  delete from public.work_assignments where employee_id = p_employee_id;
  delete from public.employees where id = p_employee_id;
end;
$$;

revoke all on function public.pilot_delete_employee(uuid, uuid) from public, anon, authenticated;
grant execute on function public.pilot_delete_employee(uuid, uuid) to service_role;

commit;
