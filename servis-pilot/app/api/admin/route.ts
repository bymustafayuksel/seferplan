import {NextRequest,NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
function reply(body:unknown,status=200){return NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});}
class RequestError extends Error {constructor(message:string,public status=400){super(message);}}
async function authorize(req:NextRequest){
 const token=req.headers.get('authorization')?.replace(/^Bearer /,'');
 if(!token)throw new RequestError('Giriş yapın',401);
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,secret=process.env.SUPABASE_SECRET_KEY;
 if(!url||!key||!secret)throw new RequestError('Sunucu bağlantı ayarları eksik',503);
 const client=createClient(url,key,options);
 const {data,error}=await client.auth.getUser(token);
 if(error||!data.user){if(error&&(!error.status||error.status>=500))throw new RequestError('Kimlik doğrulama hizmetine ulaşılamıyor',503);throw new RequestError('Oturum geçersiz',401);}
 const admin=createClient(url,secret,options);
 const {data:profile,error:lookup}=await admin.from('profiles').select('role, company_id').eq('id',data.user.id).single();
 if(lookup)throw new RequestError('Yetki bilgisi okunamadı. Bağlantıyı veya SQL kurulumunu kontrol edin.',503);
 if(profile?.role!=='admin')throw new RequestError('Bu işlem yalnızca İK için kullanılabilir',403);
 return {admin,actorId:data.user.id,companyId:profile.company_id as string};
}
const text=(v:unknown,max=120,optional=false)=>{if(optional&&(v==null||v===''))return '';if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw new RequestError('Alanları geçerli değerlerle doldurun');return v.trim();};
const uuid=(v:unknown)=>{const s=text(v,36);if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s))throw new RequestError('Kayıt seçimi geçersiz');return s;};
const number=(v:unknown,min:number,max:number,integer=false)=>{if(v==null||v==='')throw new RequestError('Sayısal alan gerekli');const n=Number(v);if(!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))throw new RequestError('Sayısal alan geçersiz');return n;};
const time=(v:unknown)=>{const s=text(v,8);if(!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(s))throw new RequestError('Saat geçersiz');return s;};
export async function GET(req:NextRequest){try{const {admin,companyId}=await authorize(req);const {data,error}=await admin.from('profiles').select('id,full_name,username,role,is_active').eq('company_id',companyId).order('full_name');if(error)throw new RequestError('Yönetim SQL kurulumu gerekli',503);return reply({profiles:data});}catch(e){return fail(e);}}
export async function POST(req:NextRequest){try{
 const origin=req.headers.get('origin');const host=req.headers.get('host');
 let sameOrigin=false;
 try{const source=new URL(origin||'');sameOrigin=!!host&&source.origin===origin&&source.host===host&&source.protocol===req.nextUrl.protocol;}catch{}
 if(!sameOrigin)throw new RequestError('İstek kaynağı geçersiz',403);
 if(Number(req.headers.get('content-length')||0)>8192)throw new RequestError('İstek çok büyük',413);
 const {admin,actorId,companyId}=await authorize(req);
 const b=await req.json();
 if(b.kind==='company'){
  const name=text(b.name,120);
  const sector_mode=b.sector_mode==='school'?'school':'factory';
  const {error:compErr}=await admin.from('companies').update({name,sector_mode}).eq('id',companyId);
  if(compErr)throw new RequestError('Kurum ayarları güncellenemedi.');
  return reply({ok:true});
 }
 if(b.kind==='user'){
  const username=text(b.username,32).toLowerCase(),full_name=text(b.full_name),role=text(b.role);
  if(!/^[a-z0-9._-]{3,32}$/.test(username)||!['admin','driver','employee'].includes(role))throw new RequestError('Kullanıcı adı veya rol geçersiz');
  if(b.id){const {data,error}=await admin.from('profiles').update({username,full_name}).eq('id',uuid(b.id)).select('id').single();if(error||!data)throw new RequestError('Hesap güncellenemedi. Kullanıcı adı kullanımda olabilir.');return reply({ok:true});}
  if(typeof b.password!=='string'||b.password.length<6||b.password.length>128)throw new RequestError('Şifre 6–128 karakter olmalı');
  const personnel_no=role==='employee'?text(b.personnel_no,40):'',department=role==='employee'?text(b.department,80,true):'';
  const {data:exists,error:check}=await admin.from('profiles').select('id').eq('username',username).maybeSingle();
  if(check)throw new RequestError('Yönetim SQL kurulumu gerekli',503);
  if(exists)throw new RequestError('Bu kullanıcı adı kullanılıyor');
  const {data,error}=await admin.auth.admin.createUser({email:`${username}@accounts.servis-pilot.test`,password:b.password,email_confirm:true});
  if(error||!data.user)throw new RequestError('Hesap açılamadı. Kullanıcı adı ve şifre koşullarını kontrol edin.');
  const {error:provision}=await admin.rpc('pilot_provision_user',{uid:data.user.id,uname:username,fname:full_name,user_role:role,pno:personnel_no,dept:department,cid:companyId});
  if(provision){const {error:rollback}=await admin.auth.admin.deleteUser(data.user.id);if(rollback)throw new RequestError('Hesap kurulumu yarım kaldı. Supabase Users bölümündeki yeni hesabı kontrol edin.',503);throw new RequestError('Profil oluşturulamadı. Sicil başka hesaba bağlı olabilir veya yönetim SQL kurulumu eksik.');}
  return reply({ok:true});
 }
 if(b.kind==='toggle_active'){
  const targetKind=b.target_kind==='employee'?'employee':'user';
  const id=uuid(b.id);
  const active=Boolean(b.active);
  const {error:toggleError}=await admin.rpc('pilot_set_active',{p_target_kind:targetKind,p_target_id:id,p_active:active,p_actor:actorId});
  if(toggleError)throw new RequestError(toggleError.message||'Durum güncellenemedi.');
  let authUserId:string|null=targetKind==='user'?id:null;
  if(targetKind==='employee'){
   const {data:emp}=await admin.from('employees').select('profile_id').eq('id',id).maybeSingle();
   authUserId=emp?.profile_id??null;
  }
  if(authUserId){
   await admin.auth.admin.updateUserById(authUserId,{ban_duration:active?'none':'876000h'});
  }
  return reply({ok:true});
 }
 if(b.kind==='reset_password'){
  const id=uuid(b.id);
  if(typeof b.password!=='string'||b.password.length<6||b.password.length>128)throw new RequestError('Yeni şifre 6–128 karakter olmalı');
  const {data:target,error:lookup}=await admin.from('profiles').select('id').eq('id',id).maybeSingle();
  if(lookup||!target)throw new RequestError('Kullanıcı hesabı bulunamadı',404);
  const {error:resetError}=await admin.auth.admin.updateUserById(id,{password:b.password});
  if(resetError)throw new RequestError('Şifre sıfırlanamadı. Yeni şifre koşullarını kontrol edin.');
  return reply({ok:true});
 }
 if(b.kind==='delete_user'){
  const id=uuid(b.id);
  const {error:delErr}=await admin.rpc('pilot_delete_user',{p_user_id:id,p_actor:actorId});
  if(delErr)throw new RequestError(delErr.message||'Kullanıcı silinemedi.');
  const {error:authDelErr}=await admin.auth.admin.deleteUser(id);
  if(authDelErr&&!String(authDelErr.message||'').toLowerCase().includes('not found')){
   throw new RequestError('Profil silindi ancak Auth hesabı silinemedi.');
  }
  return reply({ok:true});
 }
 if(b.kind==='delete_trip'){
  const id=uuid(b.id);
  const {error:delTripErr}=await admin.rpc('pilot_delete_trip',{p_trip_id:id,p_actor:actorId});
  if(delTripErr)throw new RequestError(delTripErr.message||'Sefer silinemedi.');
  return reply({ok:true});
 }
 if(b.kind==='delete_employee'){
  const id=uuid(b.id);
  const {error:delEmpErr}=await admin.rpc('pilot_delete_employee',{p_employee_id:id,p_actor:actorId});
  if(delEmpErr)throw new RequestError(delEmpErr.message||'Personel silinemedi.');
  return reply({ok:true});
 }
 let table:string,row:Record<string,unknown>,conflict='id';
 switch(b.kind){
  case 'employee':table='employees';row={personnel_no:text(b.personnel_no,40),full_name:text(b.full_name),department:text(b.department,80)};break;
  case 'stop':table='stops';row={name:text(b.name),latitude:number(b.latitude,-90,90),longitude:number(b.longitude,-180,180)};break;
  case 'route':table='routes';row={name:text(b.name)};break;
  case 'route_stop':table='route_stops';row={route_id:uuid(b.route_id),stop_id:uuid(b.stop_id),sequence:number(b.sequence,1,500,true)};conflict='route_id,stop_id';break;
  case 'vehicle':table='vehicles';row={label:text(b.label),plate:text(b.plate,20).toLocaleUpperCase('tr-TR'),capacity:number(b.capacity,1,100,true)};break;
  case 'shift':table='shifts';row={label:text(b.label),starts_at:time(b.starts_at),ends_at:time(b.ends_at)};break;
  default:throw new RequestError('İşlem geçersiz');
 }
 if(b.id&&b.kind!=='route_stop')row.id=uuid(b.id);
 const {error}=await admin.rpc('pilot_manage_record',{p_kind:b.kind,p_record:row,p_actor:actorId});
 if(error){if(error.code==='PGRST202')throw new RequestError('Güvenilirlik SQL güncellemesi gerekli',503);if(error.message.includes('Aktif sefer'))throw new RequestError('Aktif sefer varken temel kayıtlar değiştirilemez. Sefer bittikten sonra deneyin.');throw new RequestError('Kayıt kaydedilemedi. Aynı sicil, plaka veya durak sırası kullanılıyor olabilir.');}
 return reply({ok:true});
 }catch(e){return fail(e);}}
function fail(e:unknown){return e instanceof RequestError?reply({error:e.message},e.status):reply({error:'İşlem tamamlanamadı'},400);}
