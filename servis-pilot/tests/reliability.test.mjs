import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
test('Güvenilirlik SQL: tekrar sefer, aktif kayıt koruması, İK kapatma yetkisi ve GPS silme',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email text);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
  const load=async name=>db.exec(await fs.readFile(new URL('../supabase/'+name,import.meta.url),'utf8'));
  await load('schema.sql');await db.exec('alter table public.profiles add column username text unique;');await load('admin-management.sql');await load('reliability.sql');
  const ids={admin:'00000000-0000-0000-0000-000000000001',driver:'00000000-0000-0000-0000-000000000002',employee:'00000000-0000-0000-0000-000000000003'};
  for(const [role,id] of Object.entries(ids)){await db.query('insert into auth.users(id) values($1)',[id]);await db.query('insert into public.profiles(id,full_name,role) values($1,$2,$2)',[id,role]);}
  const insert=async sql=>(await db.query(sql+' returning id')).rows[0].id;
  const route=await insert("insert into public.routes(name) values('Test')"),stop=await insert("insert into public.stops(name,latitude,longitude) values('Test',40,31)"),vehicle=await insert("insert into public.vehicles(label,plate,capacity) values('Test','TEST',1)");
  await db.query('insert into public.route_stops values($1,$2,1)',[route,stop]);
  const as=async(role,sqlRole='authenticated')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids[role]]);await db.exec('set role '+sqlRole);};
  const act=payload=>db.query('select public.pilot_action($1::jsonb)',[JSON.stringify(payload)]);
  const manage=actor=>db.query("select public.pilot_manage_record('vehicle',$1::jsonb,$2)",[JSON.stringify({id:vehicle,label:'Updated',plate:'TEST',capacity:2}),actor]);
  await as('admin');await assert.rejects(()=>manage(ids.admin));
  const day=(await db.query("select (now() at time zone 'Europe/Istanbul')::date::text as d")).rows[0].d;
  const plan={type:'schedule',date:day,route_id:route,vehicle_id:vehicle,driver_id:ids.driver,request_id:'10000000-0000-0000-0000-000000000001'};
  await act(plan);await act(plan);
  await db.exec('reset role');const trips=await db.query('select * from public.trips');assert.equal(trips.rows.length,1);const trip=trips.rows[0].id;
  await as('employee','service_role');await assert.rejects(()=>manage(ids.employee));
  await as('admin','service_role');await manage(ids.admin);
  await as('driver');await act({type:'start',trip_id:trip});await act({type:'position',trip_id:trip,latitude:40,longitude:31,accuracy:10,recorded_at:new Date().toISOString()});
  const close=reason=>db.query('select public.pilot_admin_close($1,$2)',[trip,reason]);
  await assert.rejects(()=>close('Şoför telefonuna erişilemiyor'));
  await as('admin','service_role');await assert.rejects(()=>manage(ids.admin));
  await as('admin');await assert.rejects(()=>close('kısa'));await close('Şoför telefonuna erişilemiyor');await close('Tekrar gönderilen kapatma isteği');
  await db.exec('reset role');assert.equal((await db.query('select count(*)::int n from public.trip_positions')).rows[0].n,0);assert.equal((await db.query('select count(*)::int n from public.pilot_operation_log')).rows[0].n,1);assert.equal((await db.query('select status from public.trips')).rows[0].status,'ended');
  await as('employee');await assert.rejects(()=>db.query('select * from public.pilot_operation_log'));
  await as('driver');await assert.rejects(()=>act({type:'position',trip_id:trip,latitude:40,longitude:31,accuracy:10,recorded_at:new Date().toISOString()}));
  await as('admin','service_role');await manage(ids.admin);
 }finally{await db.close();}
});
