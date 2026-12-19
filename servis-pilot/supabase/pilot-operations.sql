-- Run after reliability.sql. Adds planned-trip corrections and GPS coverage counters.
begin;

create table if not exists public.pilot_plan_log (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid not null references public.profiles(id),
 trip_id uuid not null,
 operation text not null check (operation in ('update','remove_passenger','cancel')),
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.pilot_plan_log enable row level security;
revoke all on public.pilot_plan_log from public, anon, authenticated;

alter table public.trips add column if not exists gps_sample_count integer not null default 0;
alter table public.trips add column if not exists gps_gap_seconds integer not null default 0;
alter table public.trips add column if not exists start_odometer_km numeric(12,1);
alter table public.trips add column if not exists end_odometer_km numeric(12,1);
alter table public.trips drop constraint if exists trips_odometer_order;
alter table public.trips add constraint trips_odometer_order check (
 start_odometer_km is null or end_odometer_km is null or end_odometer_km>=start_odometer_km
);
create table if not exists public.pilot_odometer_log (
 id uuid primary key default gen_random_uuid(),
 trip_id uuid not null,
 actor_id uuid not null references public.profiles(id),
 phase text not null check (phase in ('start','end')),
 old_value numeric(12,1),new_value numeric(12,1) not null,
 reason text,created_at timestamptz not null default now()
);
alter table public.pilot_odometer_log enable row level security;
revoke all on public.pilot_odometer_log from public,anon,authenticated;

create or replace function public.pilot_count_gps_coverage()
returns trigger language plpgsql security definer set search_path='' as $$
declare gap integer;
begin
 if tg_op='INSERT' then
  update public.trips set gps_sample_count=gps_sample_count+1 where id=new.trip_id;
 else
  gap:=greatest(0,extract(epoch from (new.recorded_at-old.recorded_at))::integer);
  if gap>0 then
   update public.trips set gps_sample_count=gps_sample_count+1,
    gps_gap_seconds=gps_gap_seconds+case when gap>30 then gap else 0 end
   where id=new.trip_id;
  end if;
 end if;
 return new;
end $$;
drop trigger if exists pilot_count_gps_coverage on public.trip_positions;
create trigger pilot_count_gps_coverage after insert or update on public.trip_positions
for each row execute function public.pilot_count_gps_coverage();

create or replace function public.pilot_set_odometer(p_trip_id uuid,p_phase text,p_km numeric,p_reason text default null)
returns void language plpgsql security definer set search_path='' as $$
declare t public.trips; actor public.profiles; old_km numeric(12,1);
begin
 perform pg_advisory_xact_lock(20261023,1);
 select * into actor from public.profiles where id=auth.uid();
 select * into t from public.trips where id=p_trip_id for update;
 if t.id is null then raise exception 'Sefer bulunamadı'; end if;
 if actor.role<>'admin' and (actor.role<>'driver' or t.driver_id<>actor.id) then raise exception 'Bu sefere yetkiniz yok'; end if;
 if p_phase not in ('start','end') or p_km is null or p_km<0 or p_km>999999999 or p_km<>round(p_km,1) then raise exception 'Geçersiz sayaç değeri'; end if;
 if actor.role='driver' then
  if t.service_date<>(now() at time zone 'Europe/Istanbul')::date then raise exception 'Yalnız bugünkü sayaç kaydedilir'; end if;
  if (p_phase='start' and t.status not in ('planned','active')) or
     (p_phase='end' and t.status<>'active') then raise exception 'Bu aşamada sayaç kaydedilemez'; end if;
 end if;
 old_km:=case when p_phase='start' then t.start_odometer_km else t.end_odometer_km end;
 if old_km is not null and old_km<>p_km and length(trim(coalesce(p_reason,'')))<5 then
  raise exception 'Düzeltme nedeni en az 5 karakter olmalı';
 end if;
 if p_phase='start' then
  if t.end_odometer_km is not null and p_km>t.end_odometer_km then raise exception 'Başlangıç bitişten büyük olamaz'; end if;
  update public.trips set start_odometer_km=p_km where id=t.id;
 else
  if t.start_odometer_km is not null and p_km<t.start_odometer_km then raise exception 'Bitiş başlangıçtan küçük olamaz'; end if;
  update public.trips set end_odometer_km=p_km where id=t.id;
 end if;
 if old_km is distinct from p_km then
  insert into public.pilot_odometer_log(trip_id,actor_id,phase,old_value,new_value,reason)
   values(t.id,actor.id,p_phase,old_km,p_km,nullif(trim(p_reason),''));
 end if;
end $$;
revoke all on function public.pilot_set_odometer(uuid,text,numeric,text) from public,anon;
grant execute on function public.pilot_set_odometer(uuid,text,numeric,text) to authenticated;

create or replace function public.pilot_admin_plan(p_trip_id uuid,p_action text,p_data jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare t public.trips; new_route uuid; new_vehicle uuid; new_driver uuid; new_date date; employee uuid; capacity integer;
begin
 perform pg_advisory_xact_lock(20261023,1);
 if not exists(select 1 from public.profiles where id=auth.uid() and role='admin') then
  raise exception 'Bu işlem yalnızca İK için kullanılabilir';
 end if;
 select * into t from public.trips where id=p_trip_id for update;
 if t.id is null then raise exception 'Sefer bulunamadı'; end if;
 if t.status<>'planned' then raise exception 'Yalnızca planlı sefer değiştirilebilir'; end if;
 if pg_column_size(p_data)>4096 then raise exception 'İstek çok büyük'; end if;

 if p_action='update' then
  new_route:=coalesce(nullif(p_data->>'route_id','')::uuid,t.route_id);
  new_vehicle:=coalesce(nullif(p_data->>'vehicle_id','')::uuid,t.vehicle_id);
  new_driver:=coalesce(nullif(p_data->>'driver_id','')::uuid,t.driver_id);
  new_date:=coalesce(nullif(p_data->>'service_date','')::date,t.service_date);
  if new_date<(now() at time zone 'Europe/Istanbul')::date then raise exception 'Geçmiş tarih seçilemez'; end if;
  if not exists(select 1 from public.profiles where id=new_driver and role='driver') then raise exception 'Geçersiz şoför'; end if;
  if not exists(select 1 from public.route_stops where route_id=new_route) then raise exception 'Güzergâhta durak yok'; end if;
  if exists(select 1 from public.trip_passengers tp where tp.trip_id=t.id and not exists
   (select 1 from public.route_stops rs where rs.route_id=new_route and rs.stop_id=tp.stop_id)) then
   raise exception 'Yolcu durağı yeni güzergahta yok';
  end if;
  select v.capacity into capacity from public.vehicles v where v.id=new_vehicle;
  if capacity is null or capacity<(select count(*) from public.trip_passengers where trip_id=t.id) then
   raise exception 'Araç kapasitesi yolcu sayısından az';
  end if;
  -- Work shifts belong to a day. Move only if no conflicting target-day assignment exists.
  if new_date<>t.service_date then
   if exists(select 1 from public.work_assignments w join public.trip_passengers tp on tp.employee_id=w.employee_id
     where tp.trip_id=t.id and w.work_date=new_date) then raise exception 'Yeni tarihte vardiya çakışması var'; end if;
   insert into public.work_assignments(employee_id,work_date,shift_id)
    select w.employee_id,new_date,w.shift_id from public.work_assignments w
    join public.trip_passengers tp on tp.employee_id=w.employee_id
    where tp.trip_id=t.id and w.work_date=t.service_date;
  end if;
  update public.trips set route_id=new_route,vehicle_id=new_vehicle,driver_id=new_driver,service_date=new_date where id=t.id;
  insert into public.pilot_plan_log(actor_id,trip_id,operation,details)
   values(auth.uid(),t.id,'update',jsonb_build_object('before',jsonb_build_object('date',t.service_date,'route',t.route_id,'vehicle',t.vehicle_id,'driver',t.driver_id),'after',jsonb_build_object('date',new_date,'route',new_route,'vehicle',new_vehicle,'driver',new_driver)));
 elsif p_action='remove_passenger' then
  employee:=(p_data->>'employee_id')::uuid;
  delete from public.trip_passengers where trip_id=t.id and employee_id=employee;
  if not found then raise exception 'Yolcu bu seferde bulunamadı'; end if;
  insert into public.pilot_plan_log(actor_id,trip_id,operation,details)
   values(auth.uid(),t.id,'remove_passenger',jsonb_build_object('employee_id',employee));
 elsif p_action='cancel' then
  if length(trim(coalesce(p_data->>'reason','')))<5 then raise exception 'İptal nedeni en az 5 karakter olmalı'; end if;
  insert into public.pilot_plan_log(actor_id,trip_id,operation,details)
   values(auth.uid(),t.id,'cancel',jsonb_build_object('reason',left(trim(p_data->>'reason'),500)));
  delete from public.trip_passengers where trip_id=t.id;
  delete from public.trips where id=t.id;
 else
  raise exception 'İşlem geçersiz';
 end if;
end $$;
revoke all on function public.pilot_admin_plan(uuid,text,jsonb) from public,anon;
grant execute on function public.pilot_admin_plan(uuid,text,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
