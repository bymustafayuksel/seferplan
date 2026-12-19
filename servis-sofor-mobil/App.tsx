import {useEffect,useRef,useState} from 'react';
import {AppState,Image,Linking,SafeAreaView,ScrollView,StyleSheet,TextInput,View,Pressable,KeyboardAvoidingView,Platform,Keyboard,Animated,Easing,ActivityIndicator,type ScrollViewInstance} from 'react-native';
import {StatusBar} from 'expo-status-bar';
import * as Location from 'expo-location';
import * as Crypto from 'expo-crypto';
import type {RealtimeChannel} from '@supabase/supabase-js';
import {backend,login,rpc,today,SessionEnded,type DriverState} from './src/backend';
import {isExpoGo,isTracking,requestPermissions,startTracking,stopTracking,trackingStatus} from './src/tracking';
import {AdminScreen,EmployeeScreen} from './src/role-screens';
import {ActionButton as Button,EmptyState,Text,colors,ui,currentTheme,loadTheme,registerThemeStyles,saveTheme,type Theme} from './src/ui';
import {previewState} from './src/preview';
import {OdometerCard} from './src/odometer';
import {DriverOverview} from './src/driver-overview';
import {PreviewPanel} from './src/preview-panel';
import {NavIcon,type NavIconName} from './src/nav-icon';
import {AccountPassword} from './src/account-password';
import {createRefreshQueue} from './src/refresh-queue';
import {RadarSplash} from './src/splash-screen';
function NavTab({item,selected,onPress}:{item:{label:string;tab:string;icon:NavIconName};selected:boolean;onPress:()=>void}){
 const [progress]=useState(()=>new Animated.Value(selected?1:0));
 useEffect(()=>{Animated.timing(progress,{toValue:selected?1:0,duration:200,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start();},[progress,selected]);
 const scale=progress.interpolate({inputRange:[0,1],outputRange:[0.94,1]});
 return <Pressable accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{selected}} onPress={onPress} style={styles.bottomItem}><Animated.View pointerEvents="none" style={[styles.bottomSelection,{opacity:progress,transform:[{scale}]}]}/><NavIcon name={item.icon} color={selected?colors.brandAmber:colors.muted} size={21}/><Text numberOfLines={1} style={[styles.bottomLabel,selected&&styles.bottomLabelActive]}>{item.tab}</Text></Pressable>;
}
export default function App(){
 const [state,setState]=useState<DriverState|null>(null),[username,setUsername]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[status,setStatus]=useState('Konum paylaşımı kapalı'),[sharing,setSharing]=useState(false),[consent,setConsent]=useState(false),[vehicleChecked,setVehicleChecked]=useState(false);
 const [section,setSection]=useState('overview'),[keyboardOpen,setKeyboardOpen]=useState(false),[initializing,setInitializing]=useState(true),[notice,setNotice]=useState('');
 const [theme,setTheme]=useState<Theme>(currentTheme()),[themeReady,setThemeReady]=useState(false),[splashMinDone,setSplashMinDone]=useState(false),[showSplash,setShowSplash]=useState(true);
 const [tabAnim]=useState(()=>new Animated.Value(1));
 useEffect(()=>{void loadTheme().then(saved=>{setTheme(saved);setThemeReady(true);});},[]);
 useEffect(()=>{const t=setTimeout(()=>setSplashMinDone(true),900);return()=>clearTimeout(t);},[]);
 function toggleTheme(){const next=theme==='dark'?'light':'dark';void saveTheme(next);setTheme(next);}
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),4000);return()=>clearTimeout(timer);},[notice]);
 useEffect(()=>{const shown=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillShow':'keyboardDidShow',()=>setKeyboardOpen(true));const hidden=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillHide':'keyboardDidHide',()=>setKeyboardOpen(false));return()=>{shown.remove();hidden.remove();};},[]);
 const scrollRef=useRef<ScrollViewInstance|null>(null);
 const authEpoch=useRef(0);
 const [load]=useState(()=>createRefreshQueue(refresh));
 function openSection(next:string){setSection(next);scrollRef.current?.scrollTo({y:0,animated:true});}
 const preview=useRef(false);
 const previewWatch=useRef<Location.LocationSubscription|null>(null);
 const qrChannel=useRef<RealtimeChannel|null>(null),qrReady=useRef(false),lastQrSent=useRef(0);
 const [qrCode,setQrCode]=useState(''),[qrDraft,setQrDraft]=useState(''),[qrStatus,setQrStatus]=useState('');
 const trip=state?.trips.find(t=>t.status==='active')??state?.trips.find(t=>t.status==='planned'&&t.service_date===today());
 const menuItems:{id:string;label:string;tab:string;icon:NavIconName}[]=state?.profile.role==='admin'?[{id:'overview',label:'Genel bakış',tab:'Özet',icon:'home'},{id:'passengers',label:'Yolcular',tab:'Yolcular',icon:'users'},{id:'planning',label:'Sefer planı',tab:'Planlama',icon:'calendar'},{id:'account',label:'Hesabım',tab:'Hesap',icon:'account'}]:state?.profile.role==='driver'?[{id:'overview',label:'Seferim',tab:'Sefer',icon:'bus'},{id:'mileage',label:'Kilometre',tab:'Km',icon:'gauge'},{id:'account',label:'Hesabım',tab:'Hesap',icon:'account'}]:[{id:'overview',label:'Yolculuğum',tab:'Servisim',icon:'bus'},{id:'notice',label:'Binme bildirimi',tab:'Bildirim',icon:'bell'},{id:'account',label:'Hesabım',tab:'Hesap',icon:'account'}];
 const activeSection=menuItems.some(item=>item.id===section)?section:'overview';
 useEffect(()=>{tabAnim.setValue(0);Animated.timing(tabAnim,{toValue:1,duration:240,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start();},[activeSection,tabAnim]);
 async function refresh(){
  if(preview.current)return false;
  const generation=authEpoch.current;
  const current=()=>generation===authEpoch.current&&!preview.current;
  try{
    const {data,error:sessionError}=await backend.auth.getSession();
    if(!current())return false;
    if(sessionError)throw sessionError;
    if(!data.session){await stopTracking();if(!current())return false;setState(null);setSharing(false);return false;}
    const s=await rpc<DriverState>('pilot_state');
    if(!current())return false;
    setState(s);
    if(s.profile.role!=='driver'||!s.trips.some(t=>t.status==='active'))await stopTracking('Aktif şoför seferi yok; konum paylaşımı kapalı');
    const nextStatus=await trackingStatus(),nextSharing=await isTracking();
    if(!current())return false;
    setStatus(nextStatus);setSharing(nextSharing);return true;
  }catch(e){
    if(!current())return false;
    if(e instanceof SessionEnded){await stopTracking('Oturum sona erdi');if(!current())return false;setState(null);setSharing(false);}
    setError(e instanceof Error?e.message:'Bağlantı güncellenemedi.');return false;
  }
 }
 useEffect(()=>{
  void Promise.resolve().then(()=>load()).finally(()=>setInitializing(false));backend.auth.startAutoRefresh();
  const sub=AppState.addEventListener('change',next=>{if(next==='active'){backend.auth.startAutoRefresh();void load();}else{backend.auth.stopAutoRefresh();if(preview.current)stopPreviewGps();}});
  const authSub=backend.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){authEpoch.current++;void stopTracking('Oturum kapandı');setState(null);setSharing(false);}});
  const timer=setInterval(()=>{if(AppState.currentState==='active')void load();},10000);
  return()=>{previewWatch.current?.remove();sub.remove();authSub.data.subscription.unsubscribe();clearInterval(timer);backend.auth.stopAutoRefresh();};
 },[]);
 useEffect(()=>{
  if(!qrCode)return;
  qrReady.current=false;
  const channel=backend.channel('servisim-qr-test-'+qrCode,{config:{broadcast:{ack:true}}});qrChannel.current=channel;
  channel.on('broadcast',{event:'position'},({payload})=>{
   if(!preview.current)return;
   const {latitude,longitude,accuracy,recorded_at}=payload||{};
   if(typeof latitude!=='number'||!Number.isFinite(latitude)||Math.abs(latitude)>90||typeof longitude!=='number'||!Number.isFinite(longitude)||Math.abs(longitude)>180||typeof accuracy!=='number'||!Number.isFinite(accuracy)||typeof recorded_at!=='string'||Math.abs(Date.now()-Date.parse(recorded_at))>45000)return;
   setState(old=>old?{...old,trip_positions:[{trip_id:'t1',latitude,longitude,accuracy,speed:null,recorded_at}]}:old);
   setQrStatus('Canlı konum alındı · '+new Date(recorded_at).toLocaleTimeString('tr-TR'));
  }).subscribe(status=>{qrReady.current=status==='SUBSCRIBED';setQrStatus(status==='SUBSCRIBED'?'Canlı bağlantı hazır':'Canlı bağlantı: '+status);});
  return()=>{qrReady.current=false;if(qrChannel.current===channel)qrChannel.current=null;void backend.removeChannel(channel);};
 },[qrCode]);
 async function run(action:()=>Promise<void>,successText?:string){if(busy||preview.current)return;setBusy(true);setError('');setNotice('');try{await action();const refreshed=await load(true);if(successText)setNotice(refreshed?successText:'İşlem kaydedildi; güncel bilgiler yüklenemedi. Tekrar yenile.');}catch(e){const message=e instanceof Error?e.message:'İşlem tamamlanamadı.';await load(true);setError(message);}finally{setBusy(false);}}
 function stopPreviewGps(){previewWatch.current?.remove();previewWatch.current=null;setSharing(false);setStatus('QR GPS testi durduruldu');}
 async function startPreviewGps(){
  if(busy)return;setBusy(true);setError('');
  try{
   if(!(await Location.hasServicesEnabledAsync()))throw Error('Telefonun konumunu aç.');
   const permission=await Location.requestForegroundPermissionsAsync();if(permission.status!=='granted')throw Error('Konum izni gerekli.');
   previewWatch.current?.remove();
   previewWatch.current=await Location.watchPositionAsync({accuracy:Location.Accuracy.High,timeInterval:3000,distanceInterval:0},point=>{
    setStatus(`Telefon GPS: ${point.coords.latitude.toFixed(5)}, ${point.coords.longitude.toFixed(5)} · ±${Math.round(point.coords.accuracy??0)} m · ${new Date().toLocaleTimeString('tr-TR')}`);
    setState(old=>old?{...old,trip_positions:[{trip_id:'t1',latitude:point.coords.latitude,longitude:point.coords.longitude,accuracy:point.coords.accuracy??100,speed:point.coords.speed,recorded_at:new Date(point.timestamp).toISOString()}]}:old);
    if(qrReady.current&&qrChannel.current&&Date.now()-lastQrSent.current>=5000){lastQrSent.current=Date.now();void qrChannel.current.send({type:'broadcast',event:'position',payload:{latitude:point.coords.latitude,longitude:point.coords.longitude,accuracy:point.coords.accuracy??100,recorded_at:new Date(point.timestamp).toISOString()}}).then(result=>{if(result!=='ok')setQrStatus('Konum gönderilemedi: '+result);});}
   });setSharing(true);setStatus('Telefon GPS konumu bekleniyor…');
  }catch(e){setError(e instanceof Error?e.message:'GPS başlatılamadı.');}finally{setBusy(false);}
 }
 const activeVehicle=state?.vehicles.find(v=>v.id===trip?.vehicle_id);
 const clockText=new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',hour:'2-digit',minute:'2-digit'}).format(new Date());
 const cockpitMeta=state?(activeVehicle?`${activeVehicle.plate} · ${activeVehicle.label}`:state.company?.name||'SeferPlan'):'Kurumsal Servis Yönetimi';
 const driverQuickLabel=trip?.status==='active'?(sharing?'DURAKLAT':'GPS AÇ'):'BAŞLAT';
 const handleDriverQuickAction=()=>{
  if(!trip)return;
  if(activeSection!=='overview'){openSection('overview');return;}
  if(preview.current){if(sharing)stopPreviewGps();else void startPreviewGps();return;}
  if(trip.status==='planned'){
   if(!consent){setError('Önce konum paylaşımı onay kutusunu açın.');return;}
   void run(async()=>{await requestPermissions();await rpc('pilot_action',{payload:{type:'start',trip_id:trip.id}});await startTracking(trip.id);},'Sefer başlatıldı.');
  }else if(trip.status==='active'){
   void run(async()=>{if(sharing)await stopTracking('Şoför paylaşımı duraklattı');else{await requestPermissions();await startTracking(trip.id);}},sharing?'GPS paylaşımı duraklatıldı.':'GPS paylaşımı açıldı.');
  }
 };
 return <SafeAreaView style={styles.safe}><StatusBar style={theme==='dark'?'light':'dark'}/><KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView ref={scrollRef} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets={Platform.OS==='ios'}>
 {/* Ö2 Otomobil Kokpiti Üst Gösterge Paneli */}
 <View style={styles.cockpitBar}>
  <View style={styles.cockpitLeft}>
   <Image source={require('./assets/icon.png')} style={{width:34,height:34,borderRadius:10}} accessibilityLabel="SeferPlan logosu"/>
   <View style={{flex:1}}>
    <Text style={styles.cockpitEyebrow}>{state?'SEFERPLAN KOKPİT':'SEFERPLAN'}</Text>
    <Text numberOfLines={1} style={styles.cockpitTitle}>{cockpitMeta}</Text>
   </View>
  </View>
  <View style={styles.cockpitRight}>
   {state?<Text style={styles.cockpitClock}>{clockText}</Text>:null}
   <Pressable accessibilityRole="button" accessibilityLabel={theme==='dark'?'Açık temaya geç':'Koyu temaya geç'} onPress={toggleTheme} style={styles.cockpitIconBtn}><NavIcon name={theme==='dark'?'sun':'moon'} color={colors.brandAmber} size={18}/></Pressable>
   {state?<Pressable accessibilityRole="button" accessibilityLabel="Hesabım" onPress={()=>openSection('account')} style={[styles.cockpitIconBtn,activeSection==='account'&&{borderColor:colors.brandAmber,backgroundColor:colors.warm}]}><NavIcon name="account" color={activeSection==='account'?colors.brandAmber:colors.ink} size={19}/></Pressable>:null}
  </View>
 </View>
 {error?<Text accessibilityRole="alert" style={styles.error}>{error}</Text>:null}
 {notice?<View accessibilityLiveRegion="polite" style={styles.success}><Text style={styles.successText}>✓ {notice}</Text></View>:null}
 {state&&busy?<View style={styles.progress}><ActivityIndicator size="small" color={colors.accent}/><Text style={ui.muted}>İşlem yapılıyor…</Text></View>:null}
 {initializing&&!state?<View style={styles.card}><ActivityIndicator color={colors.accent}/><Text style={ui.muted}>SeferPlan hazırlanıyor…</Text></View>:null}
 {!state&&!initializing?<View style={{paddingVertical:12,gap:8}}><Text style={ui.eyebrow}>KURUMSAL SERVİS VE VARDİYA YÖNETİMİ</Text><Text style={ui.h1}>Servisin nerede, artık belli.</Text><Text style={ui.muted}>Vardiyanı gör, durağını kontrol et, servisinin gelişini takip et.</Text></View>:null}
 {!state&&!initializing?<View style={styles.card}><Text style={styles.title}>Giriş yap</Text><Text style={ui.label}>Kullanıcı adı veya e-posta</Text><TextInput style={styles.input} placeholderTextColor={colors.placeholder} selectionColor={colors.accent} placeholder="Kullanıcı adı veya hesap e-postası" autoCapitalize="none" autoCorrect={false} autoComplete="username" keyboardType="email-address" value={username} onChangeText={setUsername}/><Text style={ui.label}>Şifre</Text><TextInput style={styles.input} placeholderTextColor={colors.placeholder} selectionColor={colors.accent} placeholder="Şifre" autoComplete="current-password" secureTextEntry value={password} onChangeText={setPassword}/><Button title={busy?'Giriş yapılıyor…':'Giriş yap'} disabled={busy||!username||!password} onPress={()=>void run(async()=>{try{const nextState=await login(username,password);authEpoch.current++;setState(nextState);}finally{setPassword('');}})}/></View>:null}
 {!state&&!initializing&&__DEV__?<View style={styles.card}><Text style={ui.h2}>QR ile canlı GPS testi</Text><Text style={ui.muted}>Şoför ve çalışan telefonunda aynı QR uygulamasını açın. Şoförün gösterdiği test kodunu çalışan telefonuna yazın.</Text>{(['driver','employee'] as const).map(role=><Button key={role} kind="secondary" title={role==='driver'?'Şoför olarak başla':'Çalışan olarak izle'} onPress={()=>{authEpoch.current++;preview.current=true;setState(previewState(role));setQrStatus('');setError('');if(role==='driver'){const code=Array.from(Crypto.getRandomBytes(8),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();setQrCode(code);setQrDraft(code);}else{setQrCode('');setQrDraft('');}}}/>)}</View>:null}
 {state?<Animated.View style={{gap:18,opacity:tabAnim,transform:[{scale:tabAnim.interpolate({inputRange:[0,1],outputRange:[0.95,1]})}]}}>
 <View><Text style={{...ui.eyebrow,marginBottom:5}}>{new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',weekday:'long',day:'numeric',month:'long'}).format(new Date())}</Text><Text style={styles.title}>Merhaba, {state.profile.full_name.split(' ')[0]}</Text></View>
 <View style={styles.sectionHeading}><Text style={styles.sectionHeadingText}>{menuItems.find(item=>item.id===activeSection)?.label}</Text></View>
 {preview.current?<PreviewPanel role={state.profile.role==='driver'?'driver':'employee'} qrCode={qrCode} qrDraft={qrDraft} qrStatus={qrStatus} onDraft={setQrDraft} onConnect={()=>setQrCode(qrDraft.toUpperCase())} onRoleChange={role=>setState(old=>({...previewState(role),trip_positions:old?.trip_positions||[]}))} onExit={()=>{stopPreviewGps();preview.current=false;setQrCode('');setQrDraft('');setState(null);setConsent(false);}}/>:null}
 {state.profile.role==='employee'?activeSection!=='account'?<EmployeeScreen state={state} busy={busy||preview.current} run={action=>void run(action,'İşlem kaydedildi.')} section={activeSection==='notice'?'notice':'journey'}/>:null:state.profile.role==='admin'?activeSection!=='account'?<AdminScreen state={state} busy={busy||preview.current} run={action=>void run(action,'İşlem kaydedildi.')} section={activeSection==='planning'?'planning':activeSection==='passengers'?'passengers':'overview'} onSectionChange={openSection}/>:null:activeSection==='overview'?<DriverOverview state={state} trip={trip} status={status} sharing={sharing} consent={consent} vehicleChecked={vehicleChecked} busy={busy} preview={preview.current} expoGo={isExpoGo} onConsent={setConsent} onVehicleChecked={setVehicleChecked} onBoarding={(employeeId,bStatus)=>void run(async()=>{if(!trip)return;await rpc('pilot_action',{payload:{type:'boarding',trip_id:trip.id,employee_id:employeeId,boarding_status:bStatus}});},'Yoklama güncellendi.')} onStart={()=>void run(async()=>{if(!trip)return;await requestPermissions();await rpc('pilot_action',{payload:{type:'start',trip_id:trip.id}});await startTracking(trip.id);},'Sefer başlatıldı.') } onToggle={()=>{if(!trip)return;if(preview.current){if(sharing)stopPreviewGps();else void startPreviewGps();return;}void run(async()=>{if(sharing)await stopTracking('Şoför paylaşımı duraklattı');else{await requestPermissions();await startTracking(trip.id);}},sharing?'GPS paylaşımı duraklatıldı.':'GPS paylaşımı açıldı.');}} onEnd={()=>void run(async()=>{if(!trip)return;await rpc('pilot_action',{payload:{type:'end',trip_id:trip.id,vehicle_checked:vehicleChecked}});await stopTracking('Sefer tamamlandı');setConsent(false);setVehicleChecked(false);},'Sefer tamamlandı.')} onMileage={()=>openSection('mileage')}/>:null}
 {state.profile.role==='driver'&&trip&&!preview.current&&activeSection==='mileage'?<OdometerCard trip={trip} busy={busy} run={action=>void run(action,'İşlem kaydedildi.')}/>:null}
 {state.profile.role==='driver'&&!trip&&activeSection==='mileage'?<EmptyState title="Kilometre kaydı bekliyor" detail="Sana sefer atandığında araç sayacını burada girebilirsin."/>:null}
 {!preview.current&&activeSection==='account'?<><View style={styles.card}><Text style={styles.title}>Hesabım</Text><Text style={ui.muted}>{state.profile.full_name}</Text><Text style={ui.muted}>Bilgilerini yenileyebilir veya güvenle çıkış yapabilirsin.</Text></View><AccountPassword/><Button title="Bilgileri yenile" disabled={busy} onPress={()=>void load(true)}/><View style={styles.gap}/><Button title="Çıkış yap" disabled={busy} onPress={()=>void run(async()=>{await stopTracking('Çıkış yapıldı');await backend.auth.signOut({scope:'local'});setState(null);setConsent(false);setSection('overview');})}/></>:null}
 </Animated.View>:null}
 {state?.profile.role==='driver'&&activeSection==='account'?<><View style={styles.gap}/><Button title="Konum izinleri için telefon ayarları" onPress={()=>void Linking.openSettings()}/></>:null}
 {activeSection==='account'||!state?<Text style={styles.note}>Yalnız aktif seferin araç konumu gönderilir. Konum geçmişi telefonda biriktirilmez. Uygulamayı zorla kapatmak veya konum iznini kaldırmak paylaşımı durdurabilir. Sürüş sırasında telefonu kullanmayın.</Text>:null}
 </ScrollView>{state&&!keyboardOpen?<View style={styles.splitDockWrap} accessibilityRole="tablist"><View style={styles.bottomNav}>{menuItems.map(item=><NavTab key={item.id} item={item} selected={activeSection===item.id} onPress={()=>openSection(item.id)}/>)}</View>{state.profile.role==='driver'&&trip&&trip.status!=='ended'?<Pressable accessibilityRole="button" accessibilityLabel={driverQuickLabel} disabled={busy} onPress={handleDriverQuickAction} style={({pressed})=>[styles.splitActionBtn,pressed&&{opacity:0.85}]}><NavIcon name="location" color={colors.buttonText} size={17}/><Text style={styles.splitActionText}>{driverQuickLabel}</Text></Pressable>:null}</View>:null}</KeyboardAvoidingView>{showSplash?<RadarSplash visible={!themeReady||initializing||!splashMinDone} onDone={()=>setShowSplash(false)}/>:null}</SafeAreaView>;
}
const createStyles=()=>StyleSheet.create({safe:{flex:1,backgroundColor:colors.canvas},keyboard:{flex:1},body:{paddingHorizontal:20,paddingTop:36,paddingBottom:52,gap:18,maxWidth:620,width:'100%',alignSelf:'center'},brand:{fontSize:27,fontWeight:'900',color:colors.ink,letterSpacing:-1},title:{fontSize:24,fontWeight:'800',color:colors.ink,letterSpacing:-.4,marginBottom:4},card:{...ui.surface},input:{...ui.field},error:{backgroundColor:colors.peach,padding:16,borderRadius:14,color:colors.red,fontSize:14},success:{backgroundColor:colors.tint,padding:14,borderRadius:14},successText:{color:colors.accent,fontWeight:'800',fontSize:14},progress:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:colors.white,padding:12,borderRadius:14,borderWidth:1,borderColor:colors.line},status:{backgroundColor:colors.tint,padding:14,borderRadius:13,color:colors.accent,fontWeight:'700'},expoNotice:{backgroundColor:colors.peach,borderRadius:13,padding:14},expoNoticeText:{color:colors.red,fontSize:13,lineHeight:20,fontWeight:'700'},themeToggle:{width:42,height:42,borderRadius:21,backgroundColor:colors.tint,borderWidth:1,borderColor:colors.line,alignItems:'center',justifyContent:'center'},themeIcon:{fontSize:23,color:colors.accent},consent:{flexDirection:'row',alignItems:'center',gap:12,marginVertical:12,backgroundColor:colors.panel,padding:12,borderRadius:14},flex:{flex:1,color:colors.ink,lineHeight:21},note:{fontSize:12,color:colors.muted,lineHeight:19},gap:{height:8},brandButton:{flexDirection:'row',alignItems:'center',gap:8,minHeight:46},brandChevron:{fontSize:13,fontWeight:'800',color:colors.accent,marginLeft:2},currentSection:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:colors.white,borderWidth:1,borderColor:colors.line,borderRadius:16,paddingHorizontal:15,paddingVertical:10},currentSectionLabel:{fontSize:10,fontWeight:'800',letterSpacing:1,color:colors.muted},currentSectionName:{flex:1,fontSize:15,fontWeight:'800',color:colors.ink},sectionMenuButton:{backgroundColor:colors.tint,borderRadius:10,paddingHorizontal:12,paddingVertical:10},sectionMenuText:{color:colors.accent,fontWeight:'800',fontSize:13},drawerOverlay:{flex:1,flexDirection:'row',backgroundColor:'#18273988'},drawerScrim:{...StyleSheet.absoluteFill},drawer:{width:'84%',maxWidth:340,height:'100%',backgroundColor:colors.white,paddingHorizontal:20,paddingTop:46,paddingBottom:28,shadowColor:'#000',shadowOpacity:0.22,shadowRadius:16,elevation:12},drawerHeader:{flexDirection:'row',alignItems:'center',gap:11,paddingBottom:25,borderBottomWidth:1,borderBottomColor:colors.line},drawerTitle:{fontSize:23,fontWeight:'900',color:colors.ink},drawerSub:{fontSize:12,color:colors.muted,marginTop:3},drawerClose:{width:40,height:40,alignItems:'center',justifyContent:'center',borderRadius:11,backgroundColor:colors.tint},drawerEyebrow:{fontSize:11,fontWeight:'800',letterSpacing:2,color:colors.muted,marginTop:27,marginBottom:10},drawerItem:{minHeight:58,flexDirection:'row',alignItems:'center',gap:15,paddingHorizontal:14,borderRadius:13,marginBottom:6},drawerItemActive:{backgroundColor:colors.primaryBg},drawerIcon:{width:27,fontSize:20,color:colors.accent,fontWeight:'800',textAlign:'center'},drawerItemText:{flex:1,fontSize:16,fontWeight:'700',color:colors.ink},drawerItemTextActive:{color:colors.buttonText},drawerFooter:{marginTop:'auto',borderTopWidth:1,borderTopColor:colors.line,paddingTop:16},sectionHeading:{paddingHorizontal:2,marginTop:-4},sectionHeadingText:{fontSize:15,fontWeight:'800',color:colors.accent},cockpitBar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,backgroundColor:colors.white,borderWidth:1,borderColor:colors.line,borderRadius:20,paddingHorizontal:14,paddingVertical:11},cockpitLeft:{flexDirection:'row',alignItems:'center',gap:10,flex:1,minWidth:0},cockpitEyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1.4,color:colors.brandAmber},cockpitTitle:{fontSize:14,fontWeight:'800',color:colors.ink,marginTop:1},cockpitRight:{flexDirection:'row',alignItems:'center',gap:8},cockpitClock:{fontSize:14,fontWeight:'900',color:colors.ink,fontVariant:['tabular-nums'],marginRight:2},cockpitIconBtn:{width:38,height:38,borderRadius:12,backgroundColor:colors.tint,borderWidth:1,borderColor:colors.line,alignItems:'center',justifyContent:'center'},splitDockWrap:{flexDirection:'row',alignItems:'center',gap:9,marginHorizontal:13,marginBottom:10},bottomNav:{flex:1,flexDirection:'row',alignItems:'center',backgroundColor:colors.white,borderWidth:1,borderColor:colors.line,borderRadius:20,paddingHorizontal:5,paddingVertical:5,shadowColor:'#0B1120',shadowOpacity:0.22,shadowRadius:14,shadowOffset:{width:0,height:5},elevation:8},bottomItem:{flex:1,minHeight:50,alignItems:'center',justifyContent:'center',gap:3,paddingHorizontal:3,borderRadius:15,overflow:'hidden'},bottomSelection:{...StyleSheet.absoluteFill,backgroundColor:colors.warm,borderRadius:15},bottomLabel:{fontSize:11,fontWeight:'700',color:colors.muted},bottomLabelActive:{color:colors.brandAmber,fontWeight:'800'},splitActionBtn:{minHeight:60,paddingHorizontal:16,borderRadius:20,backgroundColor:colors.primaryBg,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,shadowColor:'#0B1120',shadowOpacity:0.28,shadowRadius:12,shadowOffset:{width:0,height:4},elevation:9},splitActionText:{fontSize:12,fontWeight:'900',color:colors.buttonText,letterSpacing:0.5}});
let styles=createStyles();registerThemeStyles(()=>{styles=createStyles();});
