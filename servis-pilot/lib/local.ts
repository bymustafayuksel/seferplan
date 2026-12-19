import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { today, validatePosition, segmentMeters, requireRole, type State, type Profile, type Action } from './domain';
const dir=path.join(process.cwd(),'.local'),file=path.join(dir,'state.json');
export const accounts:Profile[]=[{id:'admin',role:'admin',full_name:'Pilot İK'},{id:'driver',role:'driver',full_name:'Demo Şoför'},{id:'employee',role:'employee',full_name:'Demo Çalışan'}];
export function seed():State {
 return {profile:accounts[0],company:{id:'c1',name:'Demo Kurum',sector_mode:'factory'},drivers:[accounts[1]],employees:[{id:'e1',profile_id:'employee',full_name:'Demo Çalışan',personnel_no:'DEMO-001',department:'Pilot'},{id:'e2',profile_id:null,full_name:'Örnek Yolcu',personnel_no:'DEMO-002',department:'Pilot'}],stops:[{id:'s1',name:'Örnek Durak A',latitude:40.735,longitude:31.604},{id:'s2',name:'Örnek Durak B',latitude:40.739,longitude:31.61}],shifts:[{id:'day',label:'Sabah',starts_at:'08:00',ends_at:'16:00'},{id:'evening',label:'Akşam',starts_at:'16:00',ends_at:'00:00'},{id:'night',label:'Gece',starts_at:'00:00',ends_at:'08:00'},{id:'white_collar',label:'Beyaz yaka',starts_at:'09:00',ends_at:'17:00'}],work_assignments:[{employee_id:'e1',work_date:today(),shift_id:'white_collar'},{employee_id:'e2',work_date:today(),shift_id:'day'}],routes:[{id:'r1',name:'Tek servis pilotu'}],route_stops:[{route_id:'r1',stop_id:'s1',sequence:1},{route_id:'r1',stop_id:'s2',sequence:2}],vehicles:[{id:'v1',label:'Pilot Servis',plate:'DEMO ARAÇ',capacity:17}],trips:[{id:'t1',service_date:today(),route_id:'r1',vehicle_id:'v1',driver_id:'driver',status:'planned',started_at:null,ended_at:null,total_km:0}],trip_passengers:[{trip_id:'t1',employee_id:'e1',stop_id:'s1',pickup_time:'08:20',not_riding:false,boarding_status:'waiting'},{trip_id:'t1',employee_id:'e2',stop_id:'s2',pickup_time:'07:25',not_riding:false,boarding_status:'waiting'}],trip_positions:[]};
}
function read():State { if(!fs.existsSync(file)) { const s=seed();save(s);return s; } const s=JSON.parse(fs.readFileSync(file,'utf8')) as State; let changed=false; if(!s.company){s.company={id:'c1',name:'Demo Kurum',sector_mode:'factory'};changed=true;} for(const trip of s.trips) if(trip.total_km===undefined){trip.total_km=0;changed=true;} if(!s.shifts.some(x=>x.id==='white_collar')){s.shifts.push({id:'white_collar',label:'Beyaz yaka',starts_at:'09:00',ends_at:'17:00'});changed=true;} if(changed)save(s); return s; }
function save(s:State) {fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(s));fs.renameSync(file+'.tmp',file);}
// Synchronous read/modify/write: a single local Node process serializes all mutations.
export function scoped(s:State,p:Profile):State {
 const employee=s.employees.find(e=>e.profile_id===p.id);
 const trips=s.trips.filter(t=>p.role==='admin'||(p.role==='driver'?t.driver_id===p.id:s.trip_passengers.some(a=>a.trip_id===t.id&&a.employee_id===employee?.id)));
 const ids=new Set(trips.map(t=>t.id));
 return {...s,profile:p,trips,employees:p.role==='admin'?s.employees:p.role==='employee'?s.employees.filter(e=>e.id===employee?.id):s.employees.filter(e=>s.trip_passengers.some(a=>a.employee_id===e.id&&ids.has(a.trip_id))),work_assignments:s.work_assignments.filter(a=>p.role==='admin'||a.employee_id===employee?.id),trip_passengers:s.trip_passengers.filter(a=>ids.has(a.trip_id)&&(p.role!=='employee'||a.employee_id===employee?.id)),trip_positions:s.trip_positions.filter(pos=>trips.some(t=>t.id===pos.trip_id&&t.status==='active')&&Date.now()-Date.parse(pos.recorded_at)<120000),drivers:p.role==='admin'?s.drivers:[]};
}
export function getState(p:Profile) {return scoped(read(),p);}
export function action(p:Profile,a:Action) {
 const s=read();const t=s.trips.find(t=>t.id===a.trip_id);
 if(['start','end','position'].includes(a.type)) {
  requireRole(p,'driver');if(!t||t.driver_id!==p.id) throw new Error('Sefer size atanmamış');
  if(a.type==='start') {if(t.status!=='planned'||t.service_date!==today()) throw new Error('Yalnızca bugünkü planlı sefer başlatılabilir');if(s.trips.some(x=>(x.driver_id===p.id||x.vehicle_id===t.vehicle_id)&&x.status==='active')) throw new Error('Önce aktif seferi bitirin');t.status='active';t.started_at=new Date().toISOString();t.total_km=0;}
  if(a.type==='end') {if(t.status!=='active') throw new Error('Sefer aktif değil');if(s.company?.sector_mode==='school'&&!a.vehicle_checked)throw new Error('Okul modunda araç içi kontrol onayı gereklidir');t.status='ended';t.ended_at=new Date().toISOString();t.vehicle_checked=!!a.vehicle_checked;s.trip_positions=s.trip_positions.filter(x=>x.trip_id!==t.id);}
  if(a.type==='position') {if(t.status!=='active') throw new Error('Aktif sefer dışında konum alınmaz');validatePosition(a);const old=s.trip_positions.find(x=>x.trip_id===t.id);if(old&&Date.parse(a.recorded_at!)<=Date.parse(old.recorded_at)) throw new Error('Sırasız konum');t.total_km=Math.round((t.total_km+segmentMeters(old,{trip_id:t.id,latitude:a.latitude!,longitude:a.longitude!,accuracy:a.accuracy!,speed:a.speed??null,recorded_at:a.recorded_at!})/1000)*1000)/1000;s.trip_positions=s.trip_positions.filter(x=>x.trip_id!==t.id);s.trip_positions.push({trip_id:t.id,latitude:a.latitude!,longitude:a.longitude!,accuracy:a.accuracy!,speed:a.speed??null,recorded_at:a.recorded_at!});}
 } else if(a.type==='optout') {
  requireRole(p,'employee');const e=s.employees.find(e=>e.profile_id===p.id);const passenger=s.trip_passengers.find(x=>x.trip_id===t?.id&&x.employee_id===e?.id);
  if(!t||t.status==='ended'||t.service_date!==today()||!passenger||typeof a.not_riding!=='boolean') throw new Error('Bugüne ait açık sefer ataması bulunamadı');passenger.not_riding=a.not_riding;
 } else if(a.type==='assign') {
  requireRole(p,'admin');if(!t||t.status!=='planned') throw new Error('Yalnızca planlı sefer değiştirilebilir');
  if(!s.employees.some(e=>e.id===a.employee_id)||!s.shifts.some(x=>x.id===a.shift_id)||!s.route_stops.some(x=>x.route_id===t.route_id&&x.stop_id===a.stop_id)) throw new Error('Personel, vardiya veya durak geçersiz');
  if(a.pickup_time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.pickup_time)) throw new Error('Biniş saati SS:DD olmalı');
  const v=s.vehicles.find(v=>v.id===t.vehicle_id)!;if(!s.trip_passengers.some(x=>x.trip_id===t.id&&x.employee_id===a.employee_id)&&s.trip_passengers.filter(x=>x.trip_id===t.id).length>=v.capacity) throw new Error('Araç kapasitesi dolu');
  s.work_assignments=s.work_assignments.filter(x=>!(x.employee_id===a.employee_id&&x.work_date===t.service_date));s.work_assignments.push({employee_id:a.employee_id!,work_date:t.service_date,shift_id:a.shift_id!});
  s.trip_passengers=s.trip_passengers.filter(x=>!(x.trip_id===t.id&&x.employee_id===a.employee_id));s.trip_passengers.push({trip_id:t.id,employee_id:a.employee_id!,stop_id:a.stop_id!,pickup_time:a.pickup_time||null,not_riding:false});
 } else if(a.type==='remove_passenger') {
  requireRole(p,'admin');if(!t||t.status!=='planned')throw new Error('Yalnızca planlı sefer değiştirilebilir');
  const index=s.trip_passengers.findIndex(x=>x.trip_id===t.id&&x.employee_id===a.employee_id);
  if(index<0)throw new Error('Yolcu bu seferde bulunamadı');
  s.trip_passengers.splice(index,1);
 } else if(a.type==='schedule') {
  requireRole(p,'admin');const parsed=new Date(`${a.date}T12:00:00Z`);if(!a.date||!/^\d{4}-\d{2}-\d{2}$/.test(a.date)||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==a.date||a.date<today()||!s.routes.some(x=>x.id===a.route_id)||!s.vehicles.some(x=>x.id===a.vehicle_id)||!s.drivers.some(x=>x.id===a.driver_id)) throw new Error('Sefer tarihi veya atamalar geçersiz');
  s.trips.push({id:randomUUID(),service_date:a.date,route_id:a.route_id!,vehicle_id:a.vehicle_id!,driver_id:a.driver_id!,status:'planned',started_at:null,ended_at:null,total_km:0});
 } else if(a.type==='boarding') {
  requireRole(p,'driver','admin');if(!t||t.status==='ended')throw new Error('Tamamlanmış seferde yoklama değiştirilemez');
  const passenger=s.trip_passengers.find(x=>x.trip_id===t.id&&x.employee_id===a.employee_id);
  if(!passenger||!a.boarding_status)throw new Error('Yolcu veya durum geçersiz');
  passenger.boarding_status=a.boarding_status;
  passenger.not_riding=a.boarding_status==='absent';
  if(a.boarding_status==='boarded')passenger.boarded_at=new Date().toISOString();
  if(a.boarding_status==='dropped')passenger.dropped_at=new Date().toISOString();
 } else if(a.type==='company_update') {
  requireRole(p,'admin');
  s.company={id:s.company?.id??'c1',name:a.company_name?.trim()||s.company?.name||'Demo Kurum',sector_mode:a.sector_mode??s.company?.sector_mode??'factory'};
 } else throw new Error('Bilinmeyen işlem');
 save(s);return scoped(s,p);
}
