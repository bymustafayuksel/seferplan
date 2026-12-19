import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pilotReadiness} from '../lib/readiness.ts';
import type {State,Profile} from '../lib/domain.ts';
const day='2026-10-23';
function fixture():State{return {
 profile:{id:'a',full_name:'Test İK',role:'admin'},drivers:[{id:'d',full_name:'Test Şoför',role:'driver'}],
 employees:[{id:'e',profile_id:'u',full_name:'Test Çalışan',personnel_no:'P1',department:'Test'}],
 stops:[{id:'s',name:'Test Durağı',latitude:40,longitude:31}],routes:[{id:'r',name:'Test Rotası'}],route_stops:[{route_id:'r',stop_id:'s',sequence:1}],
 vehicles:[{id:'v',label:'Test',plate:'TEST',capacity:1}],shifts:[{id:'sh',label:'Sabah',starts_at:'08:00',ends_at:'16:00'}],
 work_assignments:[{employee_id:'e',work_date:day,shift_id:'sh'}],
 trips:[{id:'t',route_id:'r',vehicle_id:'v',driver_id:'d',service_date:day,status:'planned',started_at:null,ended_at:null,total_km:0}],
 trip_passengers:[{trip_id:'t',employee_id:'e',stop_id:'s',pickup_time:'07:20',not_riding:false}],trip_positions:[]};}
const worker:Profile={id:'u',full_name:'Test Çalışan',role:'employee'};
test('Hazırlık: yalnız tanımların bulunması test planını tamamlamaz',()=>{
 const s=fixture();s.trip_passengers=[];
 assert.deepEqual(pilotReadiness(s,[worker],day).readyTripIds,[]);
});
test('Hazırlık: çalışan hesabı, güncel vardiya ve kesin biniş saati gereklidir',()=>{
 const s=fixture();assert.deepEqual(pilotReadiness(s,[worker],day).readyTripIds,['t']);
 assert.deepEqual(pilotReadiness(s,[{...worker,role:'admin'}],day).readyTripIds,[]);
 s.work_assignments[0].work_date='2026-10-22';assert.deepEqual(pilotReadiness(s,[worker],day).readyTripIds,[]);
 s.work_assignments[0].work_date=day;s.trip_passengers[0].pickup_time=null;assert.deepEqual(pilotReadiness(s,[worker],day).readyTripIds,[]);
});
test('Hazırlık: eski sefer ve güzergâh dışında kalan durak hazır sayılmaz',()=>{
 const s=fixture();s.trips[0].service_date='2026-10-22';assert.deepEqual(pilotReadiness(s,[worker],day).readyTripIds,[]);
 s.trips[0].service_date=day;s.route_stops=[];assert.deepEqual(pilotReadiness(s,[worker],day).readyTripIds,[]);
});
