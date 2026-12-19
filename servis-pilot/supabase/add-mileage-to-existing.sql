-- Beyaz yaka 09:00-17:00 vardiyasini ekler. Guvenle tekrar calistirilabilir.
insert into public.shifts(label,starts_at,ends_at)
select 'Beyaz yaka','09:00','17:00'
where not exists (select 1 from public.shifts where label='Beyaz yaka' and starts_at='09:00' and ends_at='17:00');

-- Mevcut pilot veritabanina bir kez uygula.
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS total_km numeric(10,3) NOT NULL DEFAULT 0 CHECK(total_km>=0);

create or replace function public.pilot_action(payload jsonb) returns void language plpgsql security definer set search_path='' as $$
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
