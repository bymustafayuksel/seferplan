import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import {rpc,SessionEnded,type DriverState} from './backend';
import {latestFresh} from './location-policy';
export const TASK='servisim-active-trip-location';
const KEY='active-trip',STATUS='tracking-status';
let running=false;
let generation=0,lastRun=0;
let foreground:Location.LocationSubscription|null=null,foregroundBusy=false,foregroundSent=0;
export const isExpoGo=Constants.appOwnership==='expo';
export async function isTracking(){return !!foreground||await Location.hasStartedLocationUpdatesAsync(TASK);}
type Active={tripId:string;verifiedAt:number};
export async function trackingStatus(){return await SecureStore.getItemAsync(STATUS)||'Konum paylaşımı kapalı';}
export async function stopTracking(message='Konum paylaşımı kapalı'){
 generation++;
 foreground?.remove();foreground=null;
 await SecureStore.deleteItemAsync(KEY);
 if(await Location.hasStartedLocationUpdatesAsync(TASK))await Location.stopLocationUpdatesAsync(TASK);
 await SecureStore.setItemAsync(STATUS,message);
}
export async function requestPermissions(){
 if(!(await Location.hasServicesEnabledAsync()))throw Error('Telefonun konum hizmetini açın.');
 const foreground=await Location.requestForegroundPermissionsAsync();
 if(foreground.status!=='granted')throw Error('Konum izni verilmedi.');
 if(isExpoGo)return;
 if(!(await TaskManager.isAvailableAsync()))throw Error('Arka plan GPS için telefona kurulan test sürümü gerekir.');
 const background=await Location.requestBackgroundPermissionsAsync();
 if(background.status!=='granted')throw Error('Arka plan konum izni gerekli. Telefon ayarlarından sürekli konum iznini açın.');
}
export async function startTracking(tripId:string){
 generation++;lastRun=0;
 const state=await rpc<DriverState>('pilot_state');
 if(state.profile.role!=='driver'||!state.trips.some(t=>t.id===tripId&&t.status==='active'))throw Error('Size atanmış aktif sefer gerekli.');
 if(isExpoGo){
  foreground?.remove();foreground=null;foregroundSent=0;
  const currentGeneration=generation;
  foreground=await Location.watchPositionAsync({accuracy:Location.Accuracy.High,timeInterval:10000,distanceInterval:0},async point=>{
   if(currentGeneration!==generation||foregroundBusy||Date.now()-foregroundSent<10000)return;
   const fresh=latestFresh([point]);if(!fresh)return;
   foregroundBusy=true;foregroundSent=Date.now();
   try{await rpc('pilot_action',{payload:{type:'position',trip_id:tripId,latitude:fresh.coords.latitude,longitude:fresh.coords.longitude,accuracy:fresh.coords.accuracy,speed:fresh.coords.speed!=null&&fresh.coords.speed>=0?fresh.coords.speed:null,recorded_at:new Date(fresh.timestamp).toISOString()}});await SecureStore.setItemAsync(STATUS,'Ön plan son paylaşım: '+new Date().toLocaleTimeString('tr-TR'));}
   catch(e){if(e instanceof SessionEnded)await stopTracking('Oturum sona erdi');else await SecureStore.setItemAsync(STATUS,'Konum gönderilemedi; tekrar denenecek.');}
   finally{foregroundBusy=false;}
  });
  await SecureStore.setItemAsync(STATUS,'Expo Go: ekran açıkken konum paylaşımı');return;
 }
 await SecureStore.setItemAsync(KEY,JSON.stringify({tripId,verifiedAt:Date.now()}));
 try{
  await Location.startLocationUpdatesAsync(TASK,{accuracy:Location.Accuracy.High,timeInterval:10000,distanceInterval:0,pausesUpdatesAutomatically:false,showsBackgroundLocationIndicator:true,activityType:Location.ActivityType.AutomotiveNavigation,foregroundService:{notificationTitle:'SeferPlan · Aktif sefer',notificationBody:'Araç konumu sefer boyunca paylaşılıyor.',notificationColor:'#0F172A',killServiceOnDestroy:true}});
  await SecureStore.setItemAsync(STATUS,'Arka plan konum paylaşımı açık');
 }catch(e){await stopTracking('Konum başlatılamadı; sefer açık. Yeniden deneyin.');throw e;}
}
TaskManager.defineTask<{locations:Location.LocationObject[]}>(TASK,async({data,error})=>{
 if(running||Date.now()-lastRun<10000)return;running=true;lastRun=Date.now();const currentGeneration=generation;
 try{
  const raw=await SecureStore.getItemAsync(KEY);if(!raw){await stopTracking();return;}
  const active=JSON.parse(raw) as Active;
  if(error){await stopTracking('Konum hizmeti hata verdi. Uygulamadan yeniden açın.');return;}
  let state:DriverState;
  try{state=await rpc<DriverState>('pilot_state');}catch(e){
   if(e instanceof SessionEnded)await stopTracking('Oturum sona erdi. Uygulamadan yeniden açın.');
   else await SecureStore.setItemAsync(STATUS,'Bağlantı bekleniyor; yeni GPS noktaları saklanmıyor.');return;
  }
  if(state.profile.role!=='driver'||!state.trips.some(t=>t.id===active.tripId&&t.status==='active')){await stopTracking('Sefer kapandı; paylaşım durduruldu.');return;}
  // A foreground stop may occur while the state request is in flight.
  if(currentGeneration!==generation||(await SecureStore.getItemAsync(KEY))!==raw)return;
  await SecureStore.setItemAsync(KEY,JSON.stringify({...active,verifiedAt:Date.now()}));
  const point=latestFresh(data?.locations||[]);
  if(!point){await SecureStore.setItemAsync(STATUS,'Güncel ve yeterli doğrulukta GPS bekleniyor.');return;}
  if(currentGeneration!==generation||!await SecureStore.getItemAsync(KEY))return;
  try{await rpc('pilot_action',{payload:{type:'position',trip_id:active.tripId,latitude:point.coords.latitude,longitude:point.coords.longitude,accuracy:point.coords.accuracy,speed:point.coords.speed!=null&&point.coords.speed>=0?point.coords.speed:null,recorded_at:new Date(point.timestamp).toISOString()}});await SecureStore.setItemAsync(STATUS,'Son paylaşım: '+new Date().toLocaleTimeString('tr-TR'));}
  catch(e){if(e instanceof SessionEnded)await stopTracking('Oturum sona erdi; paylaşım durduruldu.');else await SecureStore.setItemAsync(STATUS,'Konum gönderilemedi; sonraki güncel nokta beklenecek.');}
 }catch{await stopTracking('Paylaşım durdu. Uygulamadan yeniden açın.');}finally{running=false;}
});
