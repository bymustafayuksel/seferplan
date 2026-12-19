import type {State,Profile} from './domain.ts';
export function pilotReadiness(state:State,profiles:Profile[],day:string){
 const routeIds=state.routes.filter(r=>state.route_stops.some(rs=>rs.route_id===r.id&&state.stops.some(s=>s.id===rs.stop_id))).map(r=>r.id);
 const employees=state.employees.filter(e=>profiles.some(p=>p.id===e.profile_id&&p.role==='employee'));
 const trips=state.trips.filter(t=>t.service_date===day&&t.status!=='ended'&&routeIds.includes(t.route_id)&&state.vehicles.some(v=>v.id===t.vehicle_id)&&state.drivers.some(d=>d.id===t.driver_id));
 const readyTrips=trips.filter(t=>{
  const passengers=state.trip_passengers.filter(p=>p.trip_id===t.id);
  const vehicle=state.vehicles.find(v=>v.id===t.vehicle_id)!;
  return passengers.length>0&&passengers.length<=vehicle.capacity&&passengers.every(p=>employees.some(e=>e.id===p.employee_id)&&!!p.pickup_time&&state.route_stops.some(rs=>rs.route_id===t.route_id&&rs.stop_id===p.stop_id)&&state.work_assignments.some(w=>w.employee_id===p.employee_id&&w.work_date===day&&state.shifts.some(s=>s.id===w.shift_id)));
 });
 return {routeIds,readyTripIds:readyTrips.map(t=>t.id),steps:[
  {key:'stop',label:'Haritadan biniş durağını belirle',done:state.stops.length>0},
  {key:'route_stop',label:'Durağı güzergâha sırayla bağla',done:routeIds.length>0},
  {key:'vehicle',label:'Araç ve koltuk sayısını tanımla',done:state.vehicles.length>0},
  {key:'user',label:'Şoför hesabını oluştur',done:state.drivers.length>0},
  {key:'user',label:'Çalışanın hesabını siciline bağla',done:employees.length>0},
  {key:'shift',label:'Vardiyayı tanımla',done:state.shifts.length>0},
  {key:'schedule',label:'Bugün için sefer oluştur',done:trips.length>0},
  {key:'assignments',label:'Yolcu, vardiya ve biniş saatini ata',done:readyTrips.length>0},
 ]};
}
