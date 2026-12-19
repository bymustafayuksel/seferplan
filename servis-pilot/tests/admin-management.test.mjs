import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
test('İK hesap kurulumu: yalnız sunucu yetkisi, sicil bağlama ve atomik hata',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon; create role authenticated; create role service_role;
   create schema auth; create table auth.users(id uuid primary key,email text);
   create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;`);
  await db.exec(await fs.readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
  await db.exec('alter table public.profiles add column username text unique;');
  await db.exec(await fs.readFile(new URL('../supabase/admin-management.sql',import.meta.url),'utf8'));
  const one='00000000-0000-0000-0000-000000000001',two='00000000-0000-0000-0000-000000000002';
  await db.query('insert into auth.users(id) values($1),($2)',[one,two]);
  await db.exec("insert into public.employees(personnel_no,full_name) values('P1','Mevcut Personel');");
  const provision=(id,name)=>db.query("select public.pilot_provision_user($1,$2,'Test','employee','P1','Pilot')",[id,name]);
  await db.exec('set role authenticated');await assert.rejects(()=>provision(one,'userone'));
  await db.exec('reset role; set role anon');await assert.rejects(()=>provision(one,'userone'));
  await db.exec('reset role; set role service_role');await provision(one,'userone');
  await db.query("update public.profiles set full_name='Güncel Ad' where id=$1",[one]);
  await assert.rejects(()=>db.query("update public.profiles set role='admin' where id=$1",[one]));
  await assert.rejects(()=>provision(two,'usertwo'));
  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::int n from public.profiles')).rows[0].n,1);
  const employee=(await db.query('select * from public.employees')).rows[0];
  assert.equal(employee.profile_id,one);assert.equal(employee.full_name,'Mevcut Personel');
  await db.exec('set role authenticated');await assert.rejects(()=>db.query('select * from public.employees'));
 }finally{await db.close();}
});
