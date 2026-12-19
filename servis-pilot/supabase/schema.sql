-- Tek fabrika / tek pilot. Supabase SQL Editor'de bir kez çalıştırın.
begin;
create table public.profiles(id uuid primary key references auth.users(id) on delete cascade, full_name text not null, role text not null check(role in ('admin','driver','employee')));
create table public.employees(id uuid primary key default gen_random_uuid(), personnel_no text not null unique, profile_id uuid unique references public.profiles(id), full_name text not null, department text not null default 'Pilot');
create table public.stops(id uuid primary key default gen_random_uuid(), name text not null, latitude double precision not null check(latitude between -90 and 90), longitude double precision not null check(longitude between -180 and 180));
create table public.routes(id uuid primary key default gen_random_uuid(), name text not null);
create table public.route_stops(route_id uuid references public.routes(id), stop_id uuid references public.stops(id), sequence integer not null check(sequence>0), primary key(route_id,stop_id), unique(route_id,sequence));
create table public.vehicles(id uuid primary key default gen_random_uuid(), label text not null, plate text not null unique, capacity integer not null check(capacity>0));
create table public.shifts(id uuid primary key default gen_random_uuid(), label text not null, starts_at time not null, ends_at time not null);
create table public.work_assignments(employee_id uuid references public.employees(id), work_date date not null, shift_id uuid not null references public.shifts(id), primary key(employee_id,work_date));
create table public.trips(id uuid primary key default gen_random_uuid(), service_date date not null, route_id uuid not null references public.routes(id), vehicle_id uuid not null references public.vehicles(id), driver_id uuid not null references public.profiles(id), status text not null default 'planned' check(status in ('planned','active','ended')), started_at timestamptz, ended_at timestamptz, total_km numeric(10,3) not null default 0 check(total_km>=0), unique(id,route_id), check((status='planned' and started_at is null and ended_at is null) or (status='active' and started_at is not null and ended_at is null) or (status='ended' and started_at is not null and ended_at is not null)));
create unique index one_active_trip_per_driver on public.trips(driver_id) where status='active';
create unique index one_active_trip_per_vehicle on public.trips(vehicle_id) where status='active';
create table public.trip_passengers(trip_id uuid references public.trips(id), employee_id uuid references public.employees(id), stop_id uuid not null references public.stops(id), pickup_time time, not_riding boolean not null default false, primary key(trip_id,employee_id));
create table public.trip_positions(trip_id uuid primary key references public.trips(id) on delete cascade, latitude double precision not null check(latitude between -90 and 90), longitude double precision not null check(longitude between -180 and 180), accuracy double precision not null check(accuracy between 0 and 10000), speed double precision check(speed between 0 and 100), recorded_at timestamptz not null);
create index passenger_employee on public.trip_passengers(employee_id,trip_id);
create index trips_driver on public.trips(driver_id,service_date);

-- Client doğrudan tablo okuyamaz/yazamaz. Yalnızca iki kontrollü RPC.
alter table public.profiles enable row level security;
alter table public.employees enable row level security;
alter table public.stops enable row level security;
alter table public.routes enable row level security;
alter table public.route_stops enable row level security;
alter table public.vehicles enable row level security;
alter table public.shifts enable row level security;
alter table public.work_assignments enable row level security;
alter table public.trips enable row level security;
alter table public.trip_passengers enable row level security;
alter table public.trip_positions enable row level security;
revoke all on public.profiles,public.employees,public.stops,public.routes,public.route_stops,public.vehicles,public.shifts,public.work_assignments,public.trips,public.trip_passengers,public.trip_positions from anon,authenticated;

create schema if not exists pilot_private;
revoke all on schema pilot_private from public,anon,authenticated;
create function pilot_private.can_read_trip(tid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p join public.trips t on t.id=tid where p.id=auth.uid() and (p.role='admin' or (p.role='driver' and t.driver_id=p.id) or (p.role='employee' and exists(select 1 from public.trip_passengers tp join public.employees e on e.id=tp.employee_id where tp.trip_id=t.id and e.profile_id=p.id))));
$$;

create function public.pilot_state() returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.profiles; result jsonb;
begin
 select * into p from public.profiles where id=auth.uid();
 if p.id is null then raise exception 'Hesabınız pilot için yetkilendirilmemiş'; end if;
 select jsonb_build_object(
  'profile',to_jsonb(p),
  'employees',coalesce((select jsonb_agg(to_jsonb(e)) from public.employees e where p.role='admin' or e.profile_id=p.id or (p.role='driver' and exists(select 1 from public.trip_passengers tp join public.trips t on t.id=tp.trip_id where tp.employee_id=e.id and t.driver_id=p.id))), '[]'::jsonb),
  'stops',coalesce((select jsonb_agg(to_jsonb(s)) from public.stops s where p.role='admin' or exists(select 1 from public.route_stops rs join public.trips t on t.route_id=rs.route_id where rs.stop_id=s.id and pilot_private.can_read_trip(t.id))), '[]'::jsonb),
  'routes',coalesce((select jsonb_agg(to_jsonb(r)) from public.routes r where p.role='admin' or exists(select 1 from public.trips t where t.route_id=r.id and pilot_private.can_read_trip(t.id))), '[]'::jsonb),
  'route_stops',coalesce((select jsonb_agg(to_jsonb(rs)) from public.route_stops rs where p.role='admin' or exists(select 1 from public.trips t where t.route_id=rs.route_id and pilot_private.can_read_trip(t.id))), '[]'::jsonb),
  'vehicles',coalesce((select jsonb_agg(to_jsonb(v)) from public.vehicles v where p.role='admin' or exists(select 1 from public.trips t where t.vehicle_id=v.id and pilot_private.can_read_trip(t.id))), '[]'::jsonb),
  'shifts',coalesce((select jsonb_agg(to_jsonb(s)) from public.shifts s),'[]'::jsonb),
  'drivers',case when p.role='admin' then coalesce((select jsonb_agg(to_jsonb(d)) from public.profiles d where d.role='driver'),'[]'::jsonb) else '[]'::jsonb end,
  'work_assignments',coalesce((select jsonb_agg(to_jsonb(w)) from public.work_assignments w join public.employees e on e.id=w.employee_id where p.role='admin' or e.profile_id=p.id),'[]'::jsonb),
  'trips',coalesce((select jsonb_agg(to_jsonb(t) order by t.service_date,t.id) from public.trips t where pilot_private.can_read_trip(t.id)),'[]'::jsonb),
  'trip_passengers',coalesce((select jsonb_agg(to_jsonb(tp)) from public.trip_passengers tp join public.employees e on e.id=tp.employee_id where pilot_private.can_read_trip(tp.trip_id) and (p.role<>'employee' or e.profile_id=p.id)),'[]'::jsonb),
  'trip_positions',coalesce((select jsonb_agg(to_jsonb(pos)) from public.trip_positions pos join public.trips t on t.id=pos.trip_id where t.status='active' and pos.recorded_at>now()-interval '2 minutes' and pilot_private.can_read_trip(pos.trip_id)),'[]'::jsonb)
 ) into result;
 return result;
end; $$;

create function public.pilot_action(payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare p public.profiles; t public.trips; previous_pos public.trip_positions; kind text:=payload->>'type'; tid uuid; eid uuid; sid uuid; shid uuid; lat double precision; lng double precision; acc double precision; vel double precision; stamp timestamptz; segment_m double precision; elapsed_s double precision; d date; v_capacity integer;
begin
 select * into p from public.profiles where id=auth.uid();
 if p.id is null then raise exception 'Hesabınız pilot için yetkilendirilmemiş'; end if;
 if pg_column_size(payload)>8192 then raise exception 'İstek çok büyük'; end if;
 if kind='schedule' then
  if p.role<>'admin' then raise exception 'Bu işlem için yetkiniz yok'; end if;
  d:=(payload->>'date')::date;
  if d is null or d<(now() at time zone 'Europe/Istanbul')::date then raise exception 'Sefer tarihi geçersiz'; end if;
  if not exists(select 1 from public.profiles where id=(payload->>'driver_id')::uuid and role='driver') then raise exception 'Geçersiz şoför'; end if;
  insert into public.trips(service_date,route_id,vehicle_id,driver_id) values(d,(payload->>'route_id')::uuid,(payload->>'vehicle_id')::uuid,(payload->>'driver_id')::uuid);
  return;
 end if;
 tid:=(payload->>'trip_id')::uuid;
 select * into t from public.trips where id=tid for update;
 if t.id is null then raise exception 'Sefer bulunamadı'; end if;
 if kind in ('start','end','position') then
  if p.role<>'driver' or t.driver_id<>p.id then raise exception 'Sefer size atanmamış'; end if;
  if kind='start' then
   if t.status<>'planned' or t.service_date<>(now() at time zone 'Europe/Istanbul')::date then raise exception 'Yalnızca bugünkü planlı sefer başlatılabilir'; end if;
   update public.trips set status='active',started_at=now(),total_km=0 where id=tid;
  elsif kind='end' then
   if t.status<>'active' then raise exception 'Sefer aktif değil'; end if;
   update public.trips set status='ended',ended_at=now() where id=tid;
   delete from public.trip_positions where trip_id=tid;
  else
   if t.status<>'active' then raise exception 'Aktif sefer dışında konum alınmaz'; end if;
   lat:=(payload->>'latitude')::double precision;lng:=(payload->>'longitude')::double precision;acc:=(payload->>'accuracy')::double precision;vel:=(payload->>'speed')::double precision;stamp:=(payload->>'recorded_at')::timestamptz;
   if lat is null or lng is null or acc is null or not(lat between -90 and 90) or not(lng between -180 and 180) or not(acc between 0 and 10000) or (vel is not null and not(vel between 0 and 100)) or stamp is null or stamp<now()-interval '30 seconds' or stamp>now()+interval '5 seconds' then raise exception 'Geçersiz veya eski GPS verisi'; end if;
   select * into previous_pos from public.trip_positions where trip_id=tid for update;
   if found and previous_pos.accuracy<=35 and acc<=35 then
    elapsed_s:=extract(epoch from (stamp-previous_pos.recorded_at));
    segment_m:=6371000*2*asin(sqrt(least(1,greatest(0,sin(radians(lat-previous_pos.latitude)/2)^2+cos(radians(previous_pos.latitude))*cos(radians(lat))*sin(radians(lng-previous_pos.longitude)/2)^2))));
    if elapsed_s>0 and elapsed_s<=30 and segment_m>=greatest(5,(previous_pos.accuracy+acc)*0.5) and segment_m/elapsed_s<=45 then update public.trips set total_km=total_km+segment_m/1000 where id=tid; end if;
   end if;   insert into public.trip_positions(trip_id,latitude,longitude,accuracy,speed,recorded_at) values(tid,lat,lng,acc,vel,stamp)
   on conflict(trip_id) do update set latitude=excluded.latitude,longitude=excluded.longitude,accuracy=excluded.accuracy,speed=excluded.speed,recorded_at=excluded.recorded_at where public.trip_positions.recorded_at<excluded.recorded_at;
  end if;
 elsif kind='optout' then
  if p.role<>'employee' or t.status='ended' or t.service_date<>(now() at time zone 'Europe/Istanbul')::date or jsonb_typeof(payload->'not_riding') is distinct from 'boolean' then raise exception 'Bugüne ait açık sefer ataması gerekir'; end if;
  update public.trip_passengers tp set not_riding=(payload->>'not_riding')::boolean where tp.trip_id=tid and exists(select 1 from public.employees e where e.id=tp.employee_id and e.profile_id=p.id);
  if not found then raise exception 'Bu sefere atanmamışsınız'; end if;
 elsif kind='assign' then
  if p.role<>'admin' or t.status<>'planned' then raise exception 'İK yalnızca planlı seferi değiştirebilir'; end if;
  eid:=(payload->>'employee_id')::uuid;sid:=(payload->>'stop_id')::uuid;shid:=(payload->>'shift_id')::uuid;
  if not exists(select 1 from public.route_stops where route_id=t.route_id and stop_id=sid) then raise exception 'Durak bu rotada değil'; end if;
  select capacity into v_capacity from public.vehicles where id=t.vehicle_id;
  if not exists(select 1 from public.trip_passengers where trip_id=tid and employee_id=eid) and (select count(*) from public.trip_passengers where trip_id=tid)>=v_capacity then raise exception 'Araç kapasitesi dolu'; end if;
  insert into public.work_assignments(employee_id,work_date,shift_id) values(eid,t.service_date,shid) on conflict(employee_id,work_date) do update set shift_id=excluded.shift_id;
  insert into public.trip_passengers(trip_id,employee_id,stop_id,pickup_time) values(tid,eid,sid,nullif(payload->>'pickup_time','')::time) on conflict(trip_id,employee_id) do update set stop_id=excluded.stop_id,pickup_time=excluded.pickup_time,not_riding=false;
 else raise exception 'Bilinmeyen işlem';
 end if;
end; $$;

revoke all on function public.pilot_state(),public.pilot_action(jsonb) from public,anon;
grant execute on function public.pilot_state(),public.pilot_action(jsonb) to authenticated;
revoke all on function pilot_private.can_read_trip(uuid) from public,anon,authenticated;
commit;
