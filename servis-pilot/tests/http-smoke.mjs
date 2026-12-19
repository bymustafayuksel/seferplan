// Yerel demo sunucusu açıkken: node tests/http-smoke.mjs
// Yalnızca .local/demo verisiyle kullanın; Supabase modunda çalışmayı reddeder.
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3000';
async function request(cookie,body){const res=await fetch(base+'/api/pilot',{method:body?'POST':'GET',headers:{Origin:base,'Content-Type':'application/json',Cookie:cookie||''},body:body?JSON.stringify(body):undefined});return {res,data:await res.json()};}
async function login(account){const {res,data}=await request('',{type:'login',account});assert.equal(res.status,200);assert.equal(data.profile.id,account);return res.headers.get('set-cookie').split(';')[0];}
const admin=await login('admin'),driver=await login('driver'),employee=await login('employee');
const initial=(await request(admin)).data;
assert.ok(initial.employees.every(e=>e.personnel_no.startsWith('DEMO-')),'Gerçek veriyle smoke test çalıştırılamaz');
const t=initial.trips.find(t=>t.status==='planned');assert.ok(t,'Planlı demo seferi gerekiyor');
assert.equal((await request(employee,{type:'start',trip_id:t.id})).res.status,400);
assert.equal((await request(driver,{type:'position',trip_id:t.id,latitude:40.735,longitude:31.604,accuracy:10,recorded_at:new Date().toISOString()})).res.status,400);
assert.equal((await request(driver,{type:'start',trip_id:t.id})).res.status,200);
assert.equal((await request(driver,{type:'position',trip_id:t.id,latitude:40.735,longitude:31.604,accuracy:10,speed:5,recorded_at:new Date().toISOString()})).res.status,200);
let s=(await request(employee)).data;assert.equal(s.trip_positions.length,1);assert.equal(s.employees.length,1);assert.equal(s.trip_passengers.length,1);
assert.equal((await request(employee,{type:'optout',trip_id:t.id,not_riding:true})).res.status,200);
s=(await request(admin)).data;assert.equal(s.trip_passengers.find(a=>a.employee_id==='e1').not_riding,true);
assert.equal((await request(driver,{type:'end',trip_id:t.id})).res.status,200);
assert.equal((await request(employee)).data.trip_positions.length,0);
assert.equal((await request(driver,{type:'position',trip_id:t.id,latitude:40.735,longitude:31.604,accuracy:10,recorded_at:new Date().toISOString()})).res.status,400);
const cross=await fetch(base+'/api/pilot',{method:'POST',headers:{Origin:'https://example.invalid','Content-Type':'application/json',Cookie:admin},body:JSON.stringify({type:'schedule'})});assert.equal(cross.status,403);
console.log('HTTP smoke başarılı: 3 ayrı oturum, rol kontrolü, canlı GPS, binmeme, sefer sonu silme, CSRF.');
