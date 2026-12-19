import {today,type PilotState} from './backend';
export function previewState(role:PilotState['profile']['role']):PilotState{
 const day=today();
 return {
  profile:{id:role==='employee'?'u-employee':role==='driver'?'u-driver':'u-admin',full_name:role==='admin'?'Ayşe Demir':role==='driver'?'Mehmet Kaya':'Deniz Yılmaz',role},
  employees:[{id:'e1',profile_id:'u-employee',full_name:'Deniz Yılmaz',personnel_no:'1001',department:'Üretim'},{id:'e2',profile_id:null,full_name:'Ali Çelik',personnel_no:'1002',department:'Depo'}],
  stops:[{id:'s1',name:'Kültür Hastane',latitude:40.989,longitude:29.032},{id:'s2',name:'Merkez Durağı',latitude:40.985,longitude:29.038}],
  shifts:[{id:'sh1',label:'Gündüz vardiyası',starts_at:'08:00',ends_at:'16:00'}],
  work_assignments:[{employee_id:'e1',work_date:day,shift_id:'sh1'}],
  trips:[{id:'t1',service_date:day,route_id:'r1',vehicle_id:'v1',driver_id:'u-driver',status:'active',total_km:12.4}],
  trip_passengers:[{trip_id:'t1',employee_id:'e1',stop_id:'s1',pickup_time:'07:25',not_riding:false},{trip_id:'t1',employee_id:'e2',stop_id:'s2',pickup_time:'07:30',not_riding:true}],
  trip_positions:[],
  routes:[{id:'r1',name:'Pilot güzergâh'}],
  route_stops:[{route_id:'r1',stop_id:'s1',sequence:1},{route_id:'r1',stop_id:'s2',sequence:2}],
  vehicles:[{id:'v1',label:'1. Servis',plate:'34 ABC 123',capacity:16}],
  drivers:[{id:'u-driver',full_name:'Mehmet Kaya'}]
 };
}
