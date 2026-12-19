-- schema.sql sonrasında. ÖNCE Auth > Users üzerinden üç test hesabını oluşturun.
-- E-posta adreslerini gerçek Auth hesaplarıyla değiştirin. Sicil/adlar örnektir.
-- Gerçek durak koordinatları ve servis bilgileri doğrulanmadan saha testine çıkmayın.
do $$
declare admin_id uuid; driver_id uuid; employee_id uuid; e uuid; s uuid; r uuid; v uuid; sh uuid; t uuid;
begin
 select id into admin_id from auth.users where email='ik@example.invalid';
 select id into driver_id from auth.users where email='sofor@example.invalid';
 select id into employee_id from auth.users where email='calisan@example.invalid';
 if admin_id is null or driver_id is null or employee_id is null then raise exception 'Üç Auth hesabını oluşturup e-postalarını bu dosyada değiştirin'; end if;
 insert into public.profiles(id,full_name,role) values(admin_id,'Pilot İK','admin'),(driver_id,'Pilot Şoför','driver'),(employee_id,'Pilot Çalışan','employee');
 insert into public.employees(personnel_no,profile_id,full_name,department) values('PILOT-001',employee_id,'Pilot Çalışan','Pilot') returning id into e;
 insert into public.stops(name,latitude,longitude) values('Örnek Durak — koordinatı değiştirin',40.735,31.604) returning id into s;
 insert into public.routes(name) values('Pilot güzergâh') returning id into r;
 insert into public.route_stops(route_id,stop_id,sequence) values(r,s,1);
 insert into public.vehicles(label,plate,capacity) values('Pilot Servis','PLAKA GİRİN',17) returning id into v;
 insert into public.shifts(label,starts_at,ends_at) values('Sabah','08:00','16:00');
 insert into public.shifts(label,starts_at,ends_at) values('Beyaz yaka','09:00','17:00') returning id into sh;
 insert into public.work_assignments(employee_id,work_date,shift_id) values(e,(now() at time zone 'Europe/Istanbul')::date,sh);
 insert into public.trips(service_date,route_id,vehicle_id,driver_id) values((now() at time zone 'Europe/Istanbul')::date,r,v,driver_id) returning id into t;
 insert into public.trip_passengers(trip_id,employee_id,stop_id,pickup_time) values(t,e,s,'08:20');
end $$;
