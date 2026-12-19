import { NextRequest,NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {accounts,getState,action} from '@/lib/local';
import {notifyApproachingPassengers,notifyBoardingEvent} from '@/lib/push';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const secret=randomBytes(32);
const demo=process.env.NEXT_PUBLIC_PILOT_MODE==='demo';
class ApiError extends Error {constructor(message:string,public status:number,public code?:string){super(message);}}
function failure(e:unknown){return e instanceof ApiError?response({error:e.message,code:e.code},e.status):response({error:(e as Error).message},400);}
function response(body:unknown,status=200){return NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});}
function checkLocal(req:NextRequest) { if(process.env.VERCEL||!['localhost','127.0.0.1','[::1]'].includes(req.nextUrl.hostname)) throw new Error('Demo yalnızca yerel bilgisayarda kullanılabilir'); }
function signature(id:string){return createHmac('sha256',secret).update(id).digest('hex');}
function profile(req:NextRequest){const [id,sig]= (req.cookies.get('pilot_session')?.value||'').split('.');const expected=signature(id||'');if(!sig||sig.length!==expected.length||!timingSafeEqual(Buffer.from(sig),Buffer.from(expected))) throw new Error('Giriş yapın');const p=accounts.find(x=>x.id===id);if(!p)throw new Error('Giriş yapın');return p;}
async function rpc(req:NextRequest,name:string,args:Record<string,unknown>={}) {
 const token=req.headers.get('authorization');if(!token?.startsWith('Bearer ')) throw new ApiError('Giriş yapın',401);
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)throw new Error('Supabase kurulumu eksik');
 const client=createClient(url,key,{global:{headers:{Authorization:token}},auth:{persistSession:false,autoRefreshToken:false}});
 const verified=await client.auth.getUser(token.slice(7));if(verified.error||!verified.data.user){if(verified.error&&(!verified.error.status||verified.error.status>=500))throw new ApiError('Kimlik doğrulama hizmetine ulaşılamıyor',503);throw new ApiError('Oturum sona erdi. Tekrar giriş yapın.',401);}
 const {data,error}=await client.rpc(name,args);if(error){if(error.message.includes('pilot için yetkilendirilmemiş'))throw new ApiError('Hesabınız pilot için yetkilendirilmemiş',403,'PROFILE_DENIED');if(['PGRST301','PGRST302','PGRST303'].includes(error.code))throw new ApiError('Oturum sona erdi. Tekrar giriş yapın.',401);throw new ApiError(error.message,error.code==='P0001'?400:503);}return data;
}
export async function GET(req:NextRequest){try{if(demo){checkLocal(req);return response(getState(profile(req)));}return response(await rpc(req,'pilot_state'));}catch(e){if(demo)return response({error:(e as Error).message},401);return failure(e);}}
export async function POST(req:NextRequest){try{
 const origin=req.headers.get('origin');const host=req.headers.get('host');if(!origin||!host||new URL(origin).host!==host||new URL(origin).protocol!==req.nextUrl.protocol) return response({error:'İstek kaynağı doğrulanamadı'},403);
 if(Number(req.headers.get('content-length')||0)>8192)return response({error:'İstek çok büyük'},413);
 const body=await req.json();
 if(demo){checkLocal(req);if(body.type==='login'){const p=accounts.find(x=>x.id===body.account);if(!p)throw new Error('Geçersiz demo hesabı');const res=response(getState(p));res.cookies.set('pilot_session',`${p.id}.${signature(p.id)}`,{httpOnly:true,sameSite:'strict',secure:req.nextUrl.protocol==='https:',path:'/',maxAge:28800});return res;}
 if(body.type==='logout'){const res=response({ok:true});res.cookies.delete('pilot_session');return res;}
 const next=action(profile(req),body);
 if(body.type==='position'&&body.trip_id&&typeof body.latitude==='number'&&typeof body.longitude==='number'){
  void notifyApproachingPassengers(String(body.trip_id),{trip_id:String(body.trip_id),latitude:body.latitude,longitude:body.longitude,accuracy:Number(body.accuracy??20),speed:typeof body.speed==='number'?body.speed:null,recorded_at:String(body.recorded_at||new Date().toISOString())});
 }
 if(body.type==='boarding'&&body.trip_id&&body.employee_id&&body.boarding_status){
  void notifyBoardingEvent(String(body.trip_id),String(body.employee_id),body.boarding_status);
 }
 return response(next);}
 if(body.type==='admin_end')await rpc(req,'pilot_admin_close',{p_trip_id:body.trip_id,p_reason:body.reason});
 else if(body.type==='remove_passenger')await rpc(req,'pilot_admin_plan',{p_trip_id:body.trip_id,p_action:'remove_passenger',p_data:{employee_id:body.employee_id}});
 else if(body.type==='admin_plan_update'){
  if(!body.trip_id||!/^\d{4}-\d{2}-\d{2}$/.test(body.service_date)||!body.route_id||!body.vehicle_id||!body.driver_id)throw new ApiError('Sefer bilgileri eksik',400);
  await rpc(req,'pilot_admin_plan',{p_trip_id:body.trip_id,p_action:'update',p_data:{service_date:body.service_date,route_id:body.route_id,vehicle_id:body.vehicle_id,driver_id:body.driver_id}});
 }else if(body.type==='admin_plan_cancel'){
  if(!body.trip_id||typeof body.reason!=='string'||body.reason.trim().length<5||body.reason.length>500)throw new ApiError('İptal gerekçesi 5–500 karakter olmalı',400);
  await rpc(req,'pilot_admin_plan',{p_trip_id:body.trip_id,p_action:'cancel',p_data:{reason:body.reason.trim()}});
 }else if(body.type==='admin_odometer'){
  if(!body.trip_id||!['start','end'].includes(body.phase)||typeof body.km!=='number'||!Number.isFinite(body.km)||body.km<0||body.km>999999999||Number(body.km.toFixed(1))!==body.km)throw new ApiError('Sayaç değeri geçersiz',400);
  if(body.reason!=null&&(typeof body.reason!=='string'||body.reason.length>500))throw new ApiError('Düzeltme gerekçesi geçersiz',400);
  await rpc(req,'pilot_set_odometer',{p_trip_id:body.trip_id,p_phase:body.phase,p_km:body.km,p_reason:body.reason?.trim()||null});
 }else await rpc(req,'pilot_action',{payload:body});
 if(body.type==='position'&&body.trip_id&&typeof body.latitude==='number'&&typeof body.longitude==='number'){
  void notifyApproachingPassengers(String(body.trip_id),{trip_id:String(body.trip_id),latitude:body.latitude,longitude:body.longitude,accuracy:Number(body.accuracy??20),speed:typeof body.speed==='number'?body.speed:null,recorded_at:String(body.recorded_at||new Date().toISOString())});
 }
 if(body.type==='boarding'&&body.trip_id&&body.employee_id&&body.boarding_status){
  void notifyBoardingEvent(String(body.trip_id),String(body.employee_id),body.boarding_status);
 }
 try{return response(await rpc(req,'pilot_state'));}catch{return response({ok:true,refresh_pending:true});}
 }catch(e){return failure(e);}}
