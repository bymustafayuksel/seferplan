import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
test('PostgreSQL: auth, roller, yolcu gizliliği, sefer ve GPS yaşam döngüsü',async()=>{
 const db=new PGlite();
 try {
 await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key,email text); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
 await db.exec(await fs.readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
 const ids={admin:'00000000-0000-0000-0000-000000000001',driver:'00000000-0000-0000-0000-000000000002',employee:'00000000-0000-0000-0000-000000000003',other:'00000000-0000-0000-0000-000000000004'};
 for(const [role,id] of Object.entries(ids)){await db.query('insert into auth.users values($1,$2)',[id,role]);await db.query('insert into public.profiles values($1,$2,$3)',[id,role,role==='other'?'employee':role]);}
 const insert=async(sql,args=[])=> (await db.query(sql+' returning id',args)).rows[0].id;
 const emp=await insert("insert into public.employees(personnel_no,profile_id,full_name) values('P1',$1,'Employee')",[ids.employee]);
 const emp2=await insert("insert into public.employees(personnel_no,profile_id,full_name) values('P2',$1,'Other employee')",[ids.other]);
 const route=await insert("insert into public.routes(name) values('Pilot')");
 const stop=await insert("insert into public.stops(name,latitude,longitude) values('S',40.7,31.6)");
 await db.query('insert into public.route_stops values($1,$2,1)',[route,stop]);
 const vehicle=await insert("insert into public.vehicles(label,plate,capacity) values('V','P',2)");
 const shift=await insert("insert into public.shifts(label,starts_at,ends_at) values('Gece','00:00','08:00')");
 const trip=await insert("insert into public.trips(service_date,route_id,vehicle_id,driver_id) values((now() at time zone 'Europe/Istanbul')::date,$1,$2,$3)",[route,vehicle,ids.driver]);
 const unassigned=await insert("insert into public.trips(service_date,route_id,vehicle_id,driver_id) values((now() at time zone 'Europe/Istanbul')::date,$1,$2,$3)",[route,vehicle,ids.driver]);
 const as=async(role)=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids[role]||'']);await db.exec('set role '+(role==='anon'?'anon':'authenticated'));};
 const act=async(payload)=>db.query('select public.pilot_action($1::jsonb)',[JSON.stringify(payload)]);
 const state=async()=> (await db.query('select public.pilot_state() as s')).rows[0].s;
 await as('anon');await assert.rejects(()=>state());
 await as('employee');await assert.rejects(()=>db.query('select * from public.employees'));await assert.rejects(()=>act({type:'start',trip_id:trip}));
 await as('admin');for(const eid of [emp,emp2])await act({type:'assign',trip_id:trip,employee_id:eid,stop_id:stop,shift_id:shift,pickup_time:'23:30'});
 await as('employee');let s=await state();assert.equal(s.employees.length,1);assert.equal(s.trip_passengers.length,1);assert.equal(s.trips.length,1);assert.ok(!s.trips.some(t=>t.id===unassigned));await assert.rejects(()=>act({type:'optout',trip_id:unassigned,not_riding:true}));
 await act({type:'optout',trip_id:trip,employee_id:emp2,not_riding:true});
 await as('admin');s=await state();assert.equal(s.trip_passengers.find(x=>x.employee_id===emp).not_riding,true);assert.equal(s.trip_passengers.find(x=>x.employee_id===emp2).not_riding,false);
 await as('driver');await assert.rejects(()=>act({type:'position',trip_id:trip,latitude:40.7,longitude:31.6,accuracy:10,recorded_at:new Date().toISOString()}));await act({type:'start',trip_id:trip});
 await assert.rejects(()=>act({type:'start',trip_id:unassigned}));
 const position={type:'position',trip_id:trip,latitude:40.7,longitude:31.6,accuracy:10,speed:5,recorded_at:new Date(Date.now()-15000).toISOString()};
 await act(position);await act({...position,longitude:31.6003,recorded_at:new Date(Date.now()-5000).toISOString()});assert.ok((await state()).trips.find(t=>t.id===trip).total_km>0.02);await as('employee');assert.equal((await state()).trip_positions.length,1);await assert.rejects(()=>act(position));
 await as('driver');await assert.rejects(()=>act({...position,latitude:91}));await assert.rejects(()=>act({...position,recorded_at:new Date(Date.now()-60000).toISOString()}));
 await act({type:'end',trip_id:trip});assert.equal((await state()).trip_positions.length,0);await assert.rejects(()=>act({...position,recorded_at:new Date().toISOString()}));
 await db.exec('reset role');assert.equal((await db.query('select count(*)::int as n from public.trip_positions')).rows[0].n,0);
 }finally{await db.close();}
});
