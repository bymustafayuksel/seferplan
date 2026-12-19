import 'react-native-url-polyfill/auto';
import {createClient,processLock} from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
const options={keychainAccessible:SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY};
const storage={
 async getItem(key:string){const k='auth.'+key;const count=Number(await SecureStore.getItemAsync(k+'.count'));if(!count)return null;const parts=await Promise.all(Array.from({length:count},(_,i)=>SecureStore.getItemAsync(k+'.'+i)));return parts.some(x=>x===null)?null:parts.join('');},
 async setItem(key:string,value:string){const k='auth.'+key;const old=Number(await SecureStore.getItemAsync(k+'.count'));const parts=value.match(/[\s\S]{1,1500}/g)||[];for(let i=0;i<parts.length;i++)await SecureStore.setItemAsync(k+'.'+i,parts[i],options);await SecureStore.setItemAsync(k+'.count',String(parts.length),options);for(let i=parts.length;i<old;i++)await SecureStore.deleteItemAsync(k+'.'+i);},
 async removeItem(key:string){const k='auth.'+key;const count=Number(await SecureStore.getItemAsync(k+'.count'));await SecureStore.deleteItemAsync(k+'.count');for(let i=0;i<count;i++)await SecureStore.deleteItemAsync(k+'.'+i);}
};
const url=process.env.EXPO_PUBLIC_SUPABASE_URL||'https://configuration-missing.supabase.co';
const key=process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY||'configuration-missing';
if(key.startsWith('sb_secret_'))throw new Error('Mobil uygulamada Secret key kullanılamaz');
const timedFetch:typeof fetch=async(input,init)=>{const controller=new AbortController();const abort=()=>controller.abort();if(init?.signal?.aborted)abort();init?.signal?.addEventListener('abort',abort);const timer=setTimeout(abort,15000);try{return await fetch(input,{...init,signal:controller.signal});}finally{clearTimeout(timer);init?.signal?.removeEventListener('abort',abort);}};
export const backend=createClient(url,key,{global:{fetch:timedFetch},auth:{storage,autoRefreshToken:true,persistSession:true,detectSessionInUrl:false,lock:processLock}});
export type Trip={id:string;status:'planned'|'active'|'ended';service_date:string;route_id:string;vehicle_id:string;driver_id:string;request_id?:string|null;total_km:number;gps_sample_count?:number;gps_gap_seconds?:number;start_odometer_km?:number|null;end_odometer_km?:number|null};
export type PilotState={profile:{id:string;full_name:string;role:'admin'|'driver'|'employee'};company?:{id:string;name:string;sector_mode:'factory'|'school'};trips:Trip[];vehicles:{id:string;plate:string;label:string;capacity:number}[];employees:{id:string;profile_id:string|null;full_name:string;personnel_no:string;department:string}[];stops:{id:string;name:string;latitude:number;longitude:number}[];shifts:{id:string;label:string;starts_at:string;ends_at:string}[];work_assignments:{employee_id:string;work_date:string;shift_id:string}[];trip_passengers:{trip_id:string;employee_id:string;stop_id:string;pickup_time:string|null;not_riding:boolean;boarding_status?:'waiting'|'boarded'|'dropped'|'absent'}[];trip_positions:{trip_id:string;latitude:number;longitude:number;accuracy:number;speed:number|null;recorded_at:string}[];routes:{id:string;name:string}[];route_stops:{route_id:string;stop_id:string;sequence:number}[];drivers:{id:string;full_name:string}[]};
export type DriverState=PilotState;
export class SessionEnded extends Error{}
export async function rpc<T>(name:string,args:Record<string,unknown>={}):Promise<T>{
 const {data:session,error:sessionError}=await backend.auth.getSession();
 if(sessionError)throw sessionError;
 if(!session.session)throw new SessionEnded('Tekrar giriş yapın');
 const {data,error}=await backend.rpc(name,args);
 if(error){if(['PGRST301','PGRST302','PGRST303'].includes(error.code)||error.message.includes('yetkilendirilmemiş'))throw new SessionEnded('Oturum sona erdi');throw error;}
 return data as T;
}
function isLocalDevWebUrl(value:string){
 if(!__DEV__)return false;
 try{
  const parsed=new URL(value);
  const host=parsed.hostname;
  return parsed.protocol==='http:'&&!parsed.username&&!parsed.password&&!parsed.search&&!parsed.hash&&
   (host==='localhost'||host==='127.0.0.1'||/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)||/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host));
 }catch{return false;}
}
export async function login(username:string,password:string){
 const name=username.trim().toLowerCase();
 if(name.includes('@')){
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(name))throw Error('Geçerli bir e-posta adresi yazın.');
  const {error}=await backend.auth.signInWithPassword({email:name,password});
  if(error)throw Error('Giriş yapılamadı. E-posta adresini ve şifreni kontrol et.');
  return rpc<PilotState>('pilot_state');
 }
 if(!/^[a-z0-9._-]{3,32}$/.test(name))throw Error('Kullanıcı adı 3–32 karakter olmalı.');
 const direct=await backend.auth.signInWithPassword({email:`${name}@accounts.servis-pilot.test`,password});
 if(direct.error){
  const base=process.env.EXPO_PUBLIC_PILOT_WEB_URL?.replace(/\/$/,'');
  if(!base||(!base.startsWith('https://')&&!isLocalDevWebUrl(base)))throw Error('Kullanıcı adı girişi için web bağlantısı ayarlı değil. E-posta ile giriş yapabilir veya yerel test adresini ayarlayabilirsin.');
  const response=await timedFetch(base+'/api/mobile/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:name,password})});
  const body=await response.json();if(!response.ok)throw Error(body.error||'Giriş yapılamadı');
  const {error}=await backend.auth.setSession(body.session);if(error)throw error;
 }
 const state=await rpc<PilotState>('pilot_state');
 return state;
}
export async function changePassword(current:string,next:string){
 if(next.length<6||next.length>128||next===current)throw Error('Yeni şifre farklı ve 6–128 karakter olmalı.');
 const {data,error}=await backend.auth.getUser();
 if(error||!data.user?.email)throw Error('Hesabına yeniden giriş yap.');
 const verified=await backend.auth.signInWithPassword({email:data.user.email,password:current});
 if(verified.error||verified.data.user?.id!==data.user.id)throw Error('Mevcut şifre doğrulanamadı.');
 const updated=await backend.auth.updateUser({password:next,current_password:current});
 if(updated.error)throw Error('Şifre değiştirilemedi. Yeni şifreni kontrol edip tekrar dene.');
}
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
