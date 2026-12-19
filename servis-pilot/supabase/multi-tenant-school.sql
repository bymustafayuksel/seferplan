-- Önkoşul: schema.sql, username-login.sql, admin-management.sql, reliability.sql, pilot-operations.sql, lifecycle-and-push.sql
begin;

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sector_mode text not null default 'factory' check (sector_mode in ('factory', 'school')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.companies enable row level security;
revoke all on public.companies from public, anon, authenticated;
grant select, insert, update on public.companies to service_role;

insert into public.companies (id, name, sector_mode)
values ('00000000-0000-0000-0000-000000000001', 'Pilot Kurum', 'factory')
on conflict (id) do nothing;

alter table public.profiles add column if not exists company_id uuid not null default '00000000-0000-0000-0000-000000000001' references public.companies(id);
alter table public.employees add column if not exists company_id uuid not null default '00000000-0000-0000-0000-000000000001' references public.companies(id);
alter table public.stops add column if not exists company_id uuid not null default '00000000-0000-0000-0000-000000000001' references public.companies(id);
alter table public.routes add column if not exists company_id uuid not null default '00000000-0000-0000-0000-000000000001' references public.companies(id);
alter table public.vehicles add column if not exists company_id uuid not null default '00000000-0000-0000-0000-000000000001' references public.companies(id);
alter table public.shifts add column if not exists company_id uuid not null default '00000000-0000-0000-0000-000000000001' references public.companies(id);
alter table public.trips add column if not exists company_id uuid not null default '00000000-0000-0000-0000-000000000001' references public.companies(id);
alter table public.trips add column if not exists vehicle_checked boolean not null default false;

alter table public.trip_passengers add column if not exists boarding_status text not null default 'waiting' check (boarding_status in ('waiting', 'boarded', 'dropped', 'absent'));
alter table public.trip_passengers add column if not exists boarded_at timestamptz;
alter table public.trip_passengers add column if not exists dropped_at timestamptz;

create index if not exists idx_profiles_company on public.profiles(company_id);
create index if not exists idx_employees_company on public.employees(company_id);
create index if not exists idx_trips_company on public.trips(company_id, service_date);

create or replace function pilot_private.can_read_trip(tid uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from public.profiles p
    join public.trips t on t.id = tid
    where p.id = auth.uid()
      and t.company_id = p.company_id
      and (
        p.role = 'admin'
        or (p.role = 'driver' and t.driver_id = p.id)
        or (p.role = 'employee' and exists(
          select 1 from public.trip_passengers tp
          join public.employees e on e.id = tp.employee_id
          where tp.trip_id = t.id and e.profile_id = p.id
        ))
      )
  );
$$;

create or replace function public.pilot_state() returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  p public.profiles;
  c public.companies;
  result jsonb;
begin
  select * into p from public.profiles where id = auth.uid();
  if p.id is null or not coalesce(p.is_active, true) then
    raise exception 'Hesabınız pilot için yetkilendirilmemiş veya pasif';
  end if;
  select * into c from public.companies where id = p.company_id;

  select jsonb_build_object(
    'profile', to_jsonb(p),
    'company', jsonb_build_object('id', c.id, 'name', c.name, 'sector_mode', c.sector_mode),
    'employees', coalesce((
      select jsonb_agg(to_jsonb(e)) from public.employees e
      where e.company_id = p.company_id
        and (p.role = 'admin' or e.profile_id = p.id or (p.role = 'driver' and exists(
          select 1 from public.trip_passengers tp join public.trips t on t.id = tp.trip_id
          where tp.employee_id = e.id and t.driver_id = p.id
        )))
    ), '[]'::jsonb),
    'stops', coalesce((
      select jsonb_agg(to_jsonb(s)) from public.stops s
      where s.company_id = p.company_id
        and (p.role = 'admin' or exists(
          select 1 from public.route_stops rs join public.trips t on t.route_id = rs.route_id
          where rs.stop_id = s.id and pilot_private.can_read_trip(t.id)
        ))
    ), '[]'::jsonb),
    'routes', coalesce((
      select jsonb_agg(to_jsonb(r)) from public.routes r
      where r.company_id = p.company_id
        and (p.role = 'admin' or exists(select 1 from public.trips t where t.route_id = r.id and pilot_private.can_read_trip(t.id)))
    ), '[]'::jsonb),
    'route_stops', coalesce((
      select jsonb_agg(to_jsonb(rs)) from public.route_stops rs
      join public.routes r on r.id = rs.route_id
      where r.company_id = p.company_id
        and (p.role = 'admin' or exists(select 1 from public.trips t where t.route_id = rs.route_id and pilot_private.can_read_trip(t.id)))
    ), '[]'::jsonb),
    'vehicles', coalesce((
      select jsonb_agg(to_jsonb(v)) from public.vehicles v
      where v.company_id = p.company_id
        and (p.role = 'admin' or exists(select 1 from public.trips t where t.vehicle_id = v.id and pilot_private.can_read_trip(t.id)))
    ), '[]'::jsonb),
    'shifts', coalesce((select jsonb_agg(to_jsonb(s)) from public.shifts s where s.company_id = p.company_id), '[]'::jsonb),
    'drivers', case when p.role = 'admin' then coalesce((select jsonb_agg(to_jsonb(d)) from public.profiles d where d.role = 'driver' and d.company_id = p.company_id), '[]'::jsonb) else '[]'::jsonb end,
    'work_assignments', coalesce((
      select jsonb_agg(to_jsonb(w)) from public.work_assignments w
      join public.employees e on e.id = w.employee_id
      where e.company_id = p.company_id and (p.role = 'admin' or e.profile_id = p.id)
    ), '[]'::jsonb),
    'trips', coalesce((select jsonb_agg(to_jsonb(t) order by t.service_date, t.id) from public.trips t where t.company_id = p.company_id and pilot_private.can_read_trip(t.id)), '[]'::jsonb),
    'trip_passengers', coalesce((
      select jsonb_agg(to_jsonb(tp)) from public.trip_passengers tp
      join public.employees e on e.id = tp.employee_id
      where pilot_private.can_read_trip(tp.trip_id) and (p.role <> 'employee' or e.profile_id = p.id)
    ), '[]'::jsonb),
    'trip_positions', coalesce((
      select jsonb_agg(to_jsonb(pos)) from public.trip_positions pos
      join public.trips t on t.id = pos.trip_id
      where t.status = 'active' and pos.recorded_at > now() - interval '2 minutes' and pilot_private.can_read_trip(pos.trip_id)
    ), '[]'::jsonb)
  ) into result;
  return result;
end $$;

create or replace function public.pilot_provision_user(
  uid uuid, uname text, fname text, user_role text, pno text, dept text, cid uuid default '00000000-0000-0000-0000-000000000001'
) returns void language plpgsql security definer set search_path='' as $$
declare existing public.employees;
begin
  if user_role not in ('admin','driver','employee') or uname !~ '^[a-z0-9._-]{3,32}$' or length(trim(fname)) = 0 then
    raise exception 'Geçersiz hesap';
  end if;
  insert into public.profiles(id, username, full_name, role, company_id) values(uid, uname, fname, user_role, cid);
  if user_role = 'employee' then
    if pno is null or length(trim(pno)) = 0 then raise exception 'Sicil gerekli'; end if;
    select * into existing from public.employees where personnel_no = pno and company_id = cid for update;
    if found then
      if existing.profile_id is not null then raise exception 'Sicil zaten bir hesaba bağlı'; end if;
      update public.employees set profile_id = uid where id = existing.id;
    else
      insert into public.employees(personnel_no, profile_id, full_name, department, company_id)
      values(pno, uid, fname, coalesce(nullif(dept,''), 'Genel'), cid);
    end if;
  end if;
end $$;

create or replace function public.pilot_manage_record(p_kind text, p_record jsonb, p_actor uuid)
returns void language plpgsql security definer set search_path='' as $$
declare
  rid uuid := coalesce(nullif(p_record->>'id','')::uuid, gen_random_uuid());
  actor_company uuid;
begin
  perform pg_advisory_xact_lock(20261023, 1);
  select company_id into actor_company from public.profiles where id = p_actor and role = 'admin' and is_active = true;
  if actor_company is null then raise exception 'Bu işlem yalnızca aktif İK için kullanılabilir'; end if;
  if exists(select 1 from public.trips where status = 'active' and company_id = actor_company) then
    raise exception 'Aktif sefer varken temel kayıtlar değiştirilemez';
  end if;
  case p_kind
  when 'employee' then
    insert into public.employees(id, personnel_no, full_name, department, company_id)
    values(rid, p_record->>'personnel_no', p_record->>'full_name', p_record->>'department', actor_company)
    on conflict(id) do update set personnel_no = excluded.personnel_no, full_name = excluded.full_name, department = excluded.department;
  when 'stop' then
    insert into public.stops(id, name, latitude, longitude, company_id)
    values(rid, p_record->>'name', (p_record->>'latitude')::double precision, (p_record->>'longitude')::double precision, actor_company)
    on conflict(id) do update set name = excluded.name, latitude = excluded.latitude, longitude = excluded.longitude;
  when 'route' then
    insert into public.routes(id, name, company_id) values(rid, p_record->>'name', actor_company)
    on conflict(id) do update set name = excluded.name;
  when 'route_stop' then
    insert into public.route_stops(route_id, stop_id, sequence)
    values((p_record->>'route_id')::uuid, (p_record->>'stop_id')::uuid, (p_record->>'sequence')::integer)
    on conflict(route_id, stop_id) do update set sequence = excluded.sequence;
  when 'vehicle' then
    insert into public.vehicles(id, label, plate, capacity, company_id)
    values(rid, p_record->>'label', p_record->>'plate', (p_record->>'capacity')::integer, actor_company)
    on conflict(id) do update set label = excluded.label, plate = excluded.plate, capacity = excluded.capacity;
  when 'shift' then
    insert into public.shifts(id, label, starts_at, ends_at, company_id)
    values(rid, p_record->>'label', (p_record->>'starts_at')::time, (p_record->>'ends_at')::time, actor_company)
    on conflict(id) do update set label = excluded.label, starts_at = excluded.starts_at, ends_at = excluded.ends_at;
  else raise exception 'İşlem geçersiz';
  end case;
end $$;

create or replace function public.pilot_action(payload jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
  p public.profiles;
  c public.companies;
  t public.trips;
  previous_pos public.trip_positions;
  kind text := payload->>'type';
  tid uuid; eid uuid; sid uuid; shid uuid;
  lat double precision; lng double precision; acc double precision; vel double precision;
  stamp timestamptz; segment_m double precision; elapsed_s double precision;
  d date; v_capacity integer; b_status text; v_checked boolean;
begin
  perform pg_advisory_xact_lock(20261023, 1);
  select * into p from public.profiles where id = auth.uid();
  if p.id is null or not coalesce(p.is_active, true) then
    raise exception 'Hesabınız pilot için yetkilendirilmemiş veya pasif';
  end if;
  select * into c from public.companies where id = p.company_id;
  if pg_column_size(payload) > 8192 then raise exception 'İstek çok büyük'; end if;

  if kind = 'schedule' then
    if p.role <> 'admin' then raise exception 'Bu işlem için yetkiniz yok'; end if;
    if nullif(payload->>'request_id','') is not null and exists(select 1 from public.trips where created_by = p.id and request_id = (payload->>'request_id')::uuid) then
      return;
    end if;
    d := (payload->>'date')::date;
    if d is null or d < (now() at time zone 'Europe/Istanbul')::date then raise exception 'Sefer tarihi geçersiz'; end if;
    if not exists(select 1 from public.profiles where id = (payload->>'driver_id')::uuid and role = 'driver' and company_id = p.company_id and coalesce(is_active, true)) then
      raise exception 'Geçersiz veya pasif şoför';
    end if;
    if not exists(select 1 from public.route_stops where route_id = (payload->>'route_id')::uuid) then
      raise exception 'Güzergâha en az bir durak ekleyin';
    end if;
    insert into public.trips(service_date, route_id, vehicle_id, driver_id, created_by, request_id, company_id)
    values(d, (payload->>'route_id')::uuid, (payload->>'vehicle_id')::uuid, (payload->>'driver_id')::uuid, p.id, nullif(payload->>'request_id','')::uuid, p.company_id)
    on conflict(created_by, request_id) do nothing;
    return;
  end if;

  tid := (payload->>'trip_id')::uuid;
  select * into t from public.trips where id = tid and company_id = p.company_id for update;
  if t.id is null then raise exception 'Sefer bulunamadı'; end if;

  if kind in ('start', 'end', 'position') then
    if p.role <> 'driver' or t.driver_id <> p.id then raise exception 'Sefer size atanmamış'; end if;
    if kind = 'start' then
      if t.status <> 'planned' or t.service_date <> (now() at time zone 'Europe/Istanbul')::date then
        raise exception 'Yalnızca bugünkü planlı sefer başlatılabilir';
      end if;
      update public.trips set status = 'active', started_at = now(), total_km = 0, vehicle_checked = false where id = tid;
    elsif kind = 'end' then
      if t.status <> 'active' then raise exception 'Sefer aktif değil'; end if;
      v_checked := coalesce((payload->>'vehicle_checked')::boolean, false);
      if c.sector_mode = 'school' and not v_checked then
        raise exception 'Okul modunda araç içi kontrol onayı olmadan sefer bitirilemez';
      end if;
      update public.trips set status = 'ended', ended_at = now(), vehicle_checked = v_checked where id = tid;
      delete from public.trip_positions where trip_id = tid;
    else
      if t.status <> 'active' then raise exception 'Aktif sefer dışında konum alınmaz'; end if;
      lat := (payload->>'latitude')::double precision; lng := (payload->>'longitude')::double precision;
      acc := (payload->>'accuracy')::double precision; vel := (payload->>'speed')::double precision;
      stamp := (payload->>'recorded_at')::timestamptz;
      if lat is null or lng is null or acc is null or not(lat between -90 and 90) or not(lng between -180 and 180) or not(acc between 0 and 10000) or (vel is not null and not(vel between 0 and 100)) or stamp is null or stamp < now() - interval '30 seconds' or stamp > now() + interval '5 seconds' then
        raise exception 'Geçersiz veya eski GPS verisi';
      end if;
      select * into previous_pos from public.trip_positions where trip_id = tid for update;
      if found and previous_pos.accuracy <= 35 and acc <= 35 then
        elapsed_s := extract(epoch from (stamp - previous_pos.recorded_at));
        segment_m := 6371000 * 2 * asin(sqrt(least(1, greatest(0, sin(radians(lat - previous_pos.latitude)/2)^2 + cos(radians(previous_pos.latitude)) * cos(radians(lat)) * sin(radians(lng - previous_pos.longitude)/2)^2))));
        if elapsed_s > 0 and elapsed_s <= 30 and segment_m >= greatest(5, (previous_pos.accuracy + acc) * 0.5) and segment_m / elapsed_s <= 45 then
          update public.trips set total_km = total_km + segment_m / 1000 where id = tid;
        end if;
      end if;
      insert into public.trip_positions(trip_id, latitude, longitude, accuracy, speed, recorded_at)
      values(tid, lat, lng, acc, vel, stamp)
      on conflict(trip_id) do update set latitude = excluded.latitude, longitude = excluded.longitude, accuracy = excluded.accuracy, speed = excluded.speed, recorded_at = excluded.recorded_at
      where public.trip_positions.recorded_at < excluded.recorded_at;
    end if;
  elsif kind = 'boarding' then
    if not (p.role = 'admin' or (p.role = 'driver' and t.driver_id = p.id)) then
      raise exception 'Yoklama için yetkiniz yok';
    end if;
    if t.status = 'ended' then raise exception 'Tamamlanmış seferde yoklama değiştirilemez'; end if;
    eid := (payload->>'employee_id')::uuid;
    b_status := payload->>'boarding_status';
    if b_status not in ('waiting', 'boarded', 'dropped', 'absent') then raise exception 'Geçersiz yoklama durumu'; end if;
    update public.trip_passengers
    set
      boarding_status = b_status,
      not_riding = (b_status = 'absent'),
      boarded_at = case when b_status = 'boarded' then now() else boarded_at end,
      dropped_at = case when b_status = 'dropped' then now() else dropped_at end
    where trip_id = tid and employee_id = eid;
    if not found then raise exception 'Yolcu bu seferde bulunamadı'; end if;
  elsif kind = 'optout' then
    if p.role <> 'employee' or t.status = 'ended' or t.service_date <> (now() at time zone 'Europe/Istanbul')::date or jsonb_typeof(payload->'not_riding') is distinct from 'boolean' then
      raise exception 'Bugüne ait açık sefer ataması gerekir';
    end if;
    update public.trip_passengers tp
    set
      not_riding = (payload->>'not_riding')::boolean,
      boarding_status = case when (payload->>'not_riding')::boolean then 'absent' else 'waiting' end
    where tp.trip_id = tid and exists(select 1 from public.employees e where e.id = tp.employee_id and e.profile_id = p.id);
    if not found then raise exception 'Bu sefere atanmamışsınız'; end if;
  elsif kind = 'assign' then
    if p.role <> 'admin' or t.status <> 'planned' then raise exception 'İK yalnızca planlı seferi değiştirebilir'; end if;
    eid := (payload->>'employee_id')::uuid; sid := (payload->>'stop_id')::uuid; shid := (payload->>'shift_id')::uuid;
    if not exists(select 1 from public.employees where id = eid and company_id = p.company_id and coalesce(is_active, true)) then
      raise exception 'Personel/öğrenci pasif veya bulunamadı';
    end if;
    if not exists(select 1 from public.route_stops where route_id = t.route_id and stop_id = sid) then
      raise exception 'Durak bu rotada değil';
    end if;
    select capacity into v_capacity from public.vehicles where id = t.vehicle_id;
    if not exists(select 1 from public.trip_passengers where trip_id = tid and employee_id = eid) and (select count(*) from public.trip_passengers where trip_id = tid) >= v_capacity then
      raise exception 'Araç kapasitesi dolu';
    end if;
    insert into public.work_assignments(employee_id, work_date, shift_id) values(eid, t.service_date, shid)
    on conflict(employee_id, work_date) do update set shift_id = excluded.shift_id;
    insert into public.trip_passengers(trip_id, employee_id, stop_id, pickup_time) values(tid, eid, sid, nullif(payload->>'pickup_time','')::time)
    on conflict(trip_id, employee_id) do update set stop_id = excluded.stop_id, pickup_time = excluded.pickup_time, not_riding = false, boarding_status = 'waiting';
  else
    raise exception 'Bilinmeyen işlem';
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
