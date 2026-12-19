import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('İK plan düzeltme/iptal yetkisi ve GPS kalite sayacı',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email text);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
  for(const file of ['schema.sql','admin-management.sql','reliability.sql','pilot-operations.sql']){
   if(file==='admin-management.sql')await db.exec('alter table public.profiles add column username text unique');
   await db.exec(await fs.readFile(new URL('../supabase/'+file,import.meta.url),'utf8'));
  }
  await db.exec(await fs.readFile(new URL('../supabase/pilot-operations.sql',import.meta.url),'utf8'));
  const ids={admin:'00000000-0000-0000-0000-000000000001',driver:'00000000-0000-0000-0000-000000000002',employee:'00000000-0000-0000-0000-000000000003'};
  for(const [role,id] of Object.entries(ids)){await db.query('insert into auth.users(id) values($1)',[id]);await db.query('insert into public.profiles(id,full_name,role) values($1,$2,$2)',[id,role]);}
  const add=async(sql,args=[])=> (await db.query(sql+' returning id',args)).rows[0].id;
  const route=await add("insert into public.routes(name) values('R')"),stop=await add("insert into public.stops(name,latitude,longitude) values('S',40,31)"),vehicle=await add("insert into public.vehicles(label,plate,capacity) values('V','TEST',1)");
  const replacementVehicle=await add("insert into public.vehicles(label,plate,capacity) values('V2','TEST2',1)");
  const employee=await add("insert into public.employees(personnel_no,full_name) values('P1','Kişi')"),shift=await add("insert into public.shifts(label,starts_at,ends_at) values('Gündüz','08:00','16:00')");
  await db.query('insert into public.route_stops values($1,$2,1)',[route,stop]);
  const as=async(role)=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids[role]]);await db.exec('set role authenticated');};
  const plan=(id,action,data={})=>db.query('select public.pilot_admin_plan($1,$2,$3::jsonb)',[id,action,JSON.stringify(data)]);
  const act=payload=>db.query('select public.pilot_action($1::jsonb)',[JSON.stringify(payload)]);
  const day=(await db.query("select (now() at time zone 'Europe/Istanbul')::date::text d")).rows[0].d;
  await as('admin');await act({type:'schedule',date:day,route_id:route,vehicle_id:vehicle,driver_id:ids.driver});
  await db.exec('reset role');const trip=(await db.query('select id from public.trips')).rows[0].id;
  await as('employee');await assert.rejects(()=>plan(trip,'cancel',{reason:'İptal nedeni'}));
  await as('admin');await act({type:'assign',trip_id:trip,employee_id:employee,stop_id:stop,shift_id:shift,pickup_time:'07:30'});
  await plan(trip,'update',{service_date:day,route_id:route,vehicle_id:replacementVehicle,driver_id:ids.driver});
  await plan(trip,'remove_passenger',{employee_id:employee});
  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::int n from public.trip_passengers where trip_id=$1',[trip])).rows[0].n,0);
  assert.equal((await db.query('select vehicle_id from public.trips where id=$1',[trip])).rows[0].vehicle_id,replacementVehicle);
  await as('admin');
  await assert.rejects(()=>plan(trip,'remove_passenger',{employee_id:employee}));
  await assert.rejects(()=>plan(trip,'cancel',{reason:'a'}));
  await plan(trip,'cancel',{reason:'Yanlış planlandı'});
  await db.exec('reset role');assert.equal((await db.query('select count(*)::int n from public.trips')).rows[0].n,0);
  assert.equal((await db.query('select count(*)::int n from public.pilot_plan_log')).rows[0].n,3);
  await as('admin');await act({type:'schedule',date:day,route_id:route,vehicle_id:vehicle,driver_id:ids.driver});
  await db.exec('reset role');const active=(await db.query('select id from public.trips')).rows[0].id;
  await as('driver');await act({type:'start',trip_id:active});
  await as('admin');await assert.rejects(()=>plan(active,'cancel',{reason:'Yanlış planlandı'}));
  await assert.rejects(()=>plan(active,'update',{vehicle_id:replacementVehicle}));
  await assert.rejects(()=>plan(active,'remove_passenger',{employee_id:employee}));
  const meter=(phase,km,reason=null)=>db.query('select public.pilot_set_odometer($1,$2,$3,$4)',[active,phase,km,reason]);
  await as('employee');await assert.rejects(()=>meter('start',100));
  await as('driver');await meter('start',100);await assert.rejects(()=>meter('end',99));await meter('end',105.5);
  await assert.rejects(()=>meter('end',106));await meter('end',106,'Sayaç okuması düzeltildi');
  await act({type:'position',trip_id:active,latitude:40,longitude:31,accuracy:10,recorded_at:new Date(Date.now()-20000).toISOString()});
  await act({type:'position',trip_id:active,latitude:40,longitude:31.0001,accuracy:10,recorded_at:new Date().toISOString()});
  await db.exec('reset role');const quality=(await db.query('select gps_sample_count,gps_gap_seconds from public.trips where id=$1',[active])).rows[0];
  assert.equal(quality.gps_sample_count,2);assert.equal(quality.gps_gap_seconds,0);
  const odometer=(await db.query('select start_odometer_km,end_odometer_km from public.trips where id=$1',[active])).rows[0];
  assert.equal(Number(odometer.end_odometer_km)-Number(odometer.start_odometer_km),6);
  assert.equal((await db.query('select count(*)::int n from public.pilot_odometer_log')).rows[0].n,3);
 }finally{await db.close();}
});
