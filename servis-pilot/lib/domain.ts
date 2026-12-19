export type Role = 'admin' | 'driver' | 'employee';
export type SectorMode = 'factory' | 'school';
export type BoardingStatus = 'waiting' | 'boarded' | 'dropped' | 'absent';
export type Company = { id: string; name: string; sector_mode: SectorMode };
export type Profile = { id: string; full_name: string; role: Role; is_active?: boolean; company_id?: string };
export type Employee = { id: string; personnel_no: string; full_name: string; department: string; profile_id: string | null; is_active?: boolean };
export type Stop = { id: string; name: string; latitude: number; longitude: number };
export type Shift = { id: string; label: string; starts_at: string; ends_at: string };
export type Trip = { id: string; service_date: string; route_id: string; vehicle_id: string; driver_id: string; status: 'planned' | 'active' | 'ended'; started_at: string | null; ended_at: string | null; total_km: number; gps_sample_count?:number; gps_gap_seconds?:number; start_odometer_km?:number|null; end_odometer_km?:number|null; vehicle_checked?:boolean };
export type Passenger = { trip_id: string; employee_id: string; stop_id: string; pickup_time: string | null; not_riding: boolean; boarding_status?: BoardingStatus; boarded_at?: string | null; dropped_at?: string | null };
export type Position = { trip_id: string; latitude: number; longitude: number; accuracy: number; speed: number | null; recorded_at: string };
export function segmentMeters(previous:Position|undefined,next:Position):number { if(!previous||previous.accuracy>35||next.accuracy>35)return 0; const elapsed=(Date.parse(next.recorded_at)-Date.parse(previous.recorded_at))/1000; if(elapsed<=0||elapsed>30)return 0; const meters=distanceMeters(previous,next); if(meters<Math.max(5,(previous.accuracy+next.accuracy)*0.5)||meters/elapsed>45)return 0; return meters; }
export type State = { profile: Profile; company?: Company; employees: Employee[]; stops: Stop[]; shifts: Shift[]; work_assignments: { employee_id: string; work_date: string; shift_id: string }[]; trips: Trip[]; trip_passengers: Passenger[]; trip_positions: Position[]; routes: {id:string;name:string}[]; route_stops: {route_id:string;stop_id:string;sequence:number}[]; vehicles: {id:string;label:string;plate:string;capacity:number}[]; drivers: Profile[] };
export type Action = { type: string; reason?: string; request_id?: string; trip_id?: string; employee_id?: string; stop_id?: string; shift_id?: string; date?: string; service_date?: string; pickup_time?: string; not_riding?: boolean; boarding_status?: BoardingStatus; vehicle_checked?: boolean; latitude?: number; longitude?: number; accuracy?: number; speed?: number | null; recorded_at?: string; route_id?: string; vehicle_id?: string; driver_id?: string; phase?: 'start'|'end'; km?: number; company_name?: string; sector_mode?: SectorMode };
export function today(now = new Date()) { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', year:'numeric',month:'2-digit',day:'2-digit' }).format(now); }
export function distanceMeters(a: {latitude:number;longitude:number}, b: {latitude:number;longitude:number}) {
 const r=Math.PI/180, x=(b.latitude-a.latitude)*r,y=(b.longitude-a.longitude)*r;
 const h=Math.sin(x/2)**2+Math.cos(a.latitude*r)*Math.cos(b.latitude*r)*Math.sin(y/2)**2;
 return 6371000*2*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)));
}
export function estimate(position:Position | undefined, stop:Stop | undefined, active:boolean, now=Date.now()) {
 if(!active || !position || !stop) return {kind:'unavailable' as const, message: active ? 'Şoförden konum bekleniyor' : 'Sefer henüz başlamadı'};
 const age=now-Date.parse(position.recorded_at);
 if(!Number.isFinite(age)||age>45000||age< -5000) return {kind:'stale' as const,message:'Konum güncel değil · ETA duraklatıldı'};
 if(position.accuracy>100) return {kind:'inaccurate' as const,message:'GPS doğruluğu düşük · ETA bekleniyor'};
 const meters=distanceMeters(position,stop);
 if(meters<=250) return {kind:'near' as const,message:'Servis durağına yaklaşıyor',meters};
 if(!position.speed || position.speed<2) return {kind:'waiting' as const,message:'Araç yavaş veya duruyor · ETA bekleniyor',meters};
 const minutes=Math.max(1,Math.ceil(meters/position.speed/60));
 return {kind:'estimate' as const,message:`Yaklaşık ${minutes} dk · kuş uçuşu hesabı`,meters,minutes};
}
export function validatePosition(a:Action, now=Date.now()) {
 if(typeof a.latitude!=='number'||!Number.isFinite(a.latitude)||Math.abs(a.latitude)>90 || typeof a.longitude!=='number'||!Number.isFinite(a.longitude)||Math.abs(a.longitude)>180 || typeof a.accuracy!=='number'||!Number.isFinite(a.accuracy)||a.accuracy<0||a.accuracy>10000) throw new Error('Geçersiz GPS verisi');
 if(a.speed!=null && (!Number.isFinite(a.speed)||a.speed<0||a.speed>100)) throw new Error('Geçersiz hız');
 const time=Date.parse(a.recorded_at||'');
 if(!Number.isFinite(time)||now-time>30000||time-now>5000) throw new Error('Eski veya geçersiz konum zamanı');
}
export function requireRole(profile:Profile,...roles:Role[]) { if(!roles.includes(profile.role)) throw new Error('Bu işlem için yetkiniz yok'); }

