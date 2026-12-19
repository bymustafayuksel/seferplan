import {Pressable,StyleSheet,Switch,View} from 'react-native';
import {type DriverState,type Trip} from './backend';
import {NavIcon} from './nav-icon';
import {ActionButton as Button,EmptyState,Text,colors,registerThemeStyles,ui} from './ui';

type Props={state:DriverState;trip:Trip|undefined;status:string;sharing:boolean;consent:boolean;vehicleChecked:boolean;busy:boolean;preview:boolean;expoGo:boolean;onConsent:(value:boolean)=>void;onVehicleChecked:(value:boolean)=>void;onStart:()=>void;onToggle:()=>void;onEnd:()=>void;onMileage:()=>void;onBoarding?:(employeeId:string,status:'boarded'|'dropped')=>void};
const createStyles=()=>StyleSheet.create({hero:{backgroundColor:colors.hero,borderRadius:24,padding:18,gap:8,borderWidth:1,borderColor:colors.line},heroTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},eyebrow:{...ui.eyebrow,color:colors.heroAccent},heroTitle:{fontSize:24,fontWeight:'900',color:colors.heroText},heroMeta:{color:colors.heroSub,fontSize:13},heroBadge:{backgroundColor:colors.heroAccent,paddingHorizontal:11,paddingVertical:6,borderRadius:99},heroBadgeText:{color:colors.hero,fontSize:11,fontWeight:'800'},tilesRow:{flexDirection:'row',gap:10},tile:{flex:1,backgroundColor:colors.white,borderRadius:18,padding:14,borderWidth:1,borderColor:colors.line,gap:3},tileLabel:{fontSize:11,fontWeight:'700',color:colors.muted},tileValue:{fontSize:15,fontWeight:'900',color:colors.ink},tileSub:{fontSize:12,fontWeight:'700',color:colors.brandAmber},card:{...ui.surface,gap:14},row:{flexDirection:'row',alignItems:'center',gap:11},icon:{width:40,height:40,borderRadius:13,backgroundColor:colors.tint,alignItems:'center',justifyContent:'center'},title:{...ui.h2,flex:1},status:{backgroundColor:colors.tint,borderRadius:15,padding:14,gap:4},statusTitle:{fontSize:13,fontWeight:'800',color:colors.accent},consent:{flexDirection:'row',alignItems:'center',gap:12,padding:12,borderRadius:14,backgroundColor:colors.panel},notice:{...ui.muted,backgroundColor:colors.peach,padding:12,borderRadius:12,color:colors.red},mileage:{flexDirection:'row',alignItems:'center',gap:11,padding:15,borderRadius:18,backgroundColor:colors.white,borderWidth:1,borderColor:colors.line},mileageText:{flex:1,gap:2},stopRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:9,borderBottomWidth:1,borderBottomColor:colors.line,gap:8},stopBadge:{paddingHorizontal:10,paddingVertical:5,borderRadius:99,backgroundColor:colors.tint},stopBadgeSkip:{backgroundColor:colors.peach},stopBadgeText:{fontSize:12,fontWeight:'800',color:colors.accent}});
let styles=createStyles();registerThemeStyles(()=>{styles=createStyles();});

export function DriverOverview({state,trip,status,sharing,consent,vehicleChecked,busy,preview,expoGo,onConsent,onVehicleChecked,onStart,onToggle,onEnd,onMileage,onBoarding}:Props){
 if(!trip)return <EmptyState title="Bugün sefer bulunmuyor" detail="İK sana bir sefer atadığında araç ve konum paylaşımı burada görünecek."/>;
 const schoolMode=state.company?.sector_mode==='school';
 const vehicle=state.vehicles.find(item=>item.id===trip.vehicle_id);
 const tripPassengers=state.trip_passengers.filter(p=>p.trip_id===trip.id);
 const stopSummary=state.route_stops.filter(rs=>rs.route_id===trip.route_id).sort((a,b)=>a.sequence-b.sequence).map(rs=>{
  const stop=state.stops.find(s=>s.id===rs.stop_id);
  if(!stop)return null;
  const atStop=tripPassengers.filter(p=>p.stop_id===stop.id);
  const boarding=atStop.filter(p=>!p.not_riding).length;
  const skipped=atStop.filter(p=>p.not_riding).length;
  return {seq:rs.sequence,stop,boarding,skipped,isSkip:boarding===0&&skipped>0};
 }).filter((x):x is NonNullable<typeof x>=>!!x);
 const nextStop=stopSummary.find(s=>s.boarding>0)??stopSummary[0];
 const totalBoarding=stopSummary.reduce((sum,s)=>sum+s.boarding,0);
 return <>
  <View style={styles.hero}>
   <View style={styles.heroTop}><Text style={styles.eyebrow}>SEFERPLAN KOKPİT</Text><View style={styles.heroBadge}><Text style={styles.heroBadgeText}>{trip.status==='active'?'SEFER AÇIK':'HAREKET BEKLİYOR'}</Text></View></View>
   <Text style={styles.heroTitle}>{vehicle?.label||'Pilot sefer'}</Text>
   <Text style={styles.heroMeta}>{vehicle?.plate||'Araç plakası bekleniyor'} · {totalBoarding} yolcu · {trip.service_date}</Text>
  </View>
  <View style={styles.tilesRow}>
   <View style={styles.tile}>
    <Text style={styles.tileLabel}>Sıradaki Durak</Text>
    <Text numberOfLines={1} style={styles.tileValue}>{nextStop?nextStop.stop.name:'Atama yok'}</Text>
    <Text style={styles.tileSub}>{nextStop?`${nextStop.boarding} kişi binecek`:'Durak bekleniyor'}</Text>
   </View>
   <View style={styles.tile}>
    <Text style={styles.tileLabel}>Sayaç & GPS</Text>
    <Text style={styles.tileValue}>{trip.start_odometer_km!=null?`${Number(trip.start_odometer_km).toFixed(0)} km`:`${Number(trip.total_km).toFixed(2)} km`}</Text>
    <Text style={[styles.tileSub,!sharing&&{color:colors.muted}]}>{sharing?'Canlı yayın açık':'Bağlantı hazır'}</Text>
   </View>
  </View>
  <View style={styles.card}><View style={styles.row}><View style={styles.icon}><NavIcon name="location" color={colors.accent} size={19}/></View><Text style={styles.title}>Konum paylaşımı</Text></View><View style={styles.status}><Text style={styles.statusTitle}>{sharing?'GPS paylaşımı açık':'GPS paylaşımı kapalı'}</Text><Text style={ui.muted}>{status}</Text></View>
   {expoGo?<Text style={styles.notice}>Expo Go yalnız uygulama açıkken GPS paylaşır. Arka plan ve ekran kilidi testi SeferPlan APK’sıyla yapılır.</Text>:null}
   {!preview?<View style={styles.consent}><Switch value={consent} onValueChange={onConsent} trackColor={{false:colors.line,true:colors.accent}} thumbColor={consent?colors.buttonText:colors.muted} ios_backgroundColor={colors.line}/><Text style={[ui.muted,{flex:1}]}>{expoGo?'Ekran açıkken araç konumumu paylaşacağımı biliyorum.':'Aktif sefer boyunca arka planda araç konumumu paylaşacağımı biliyorum.'}</Text></View>:null}
   {trip.status==='planned'?<Button title="Seferi başlat ve GPS’i aç" icon={<NavIcon name="location" color={colors.buttonText} size={17}/>} disabled={busy||preview||!consent} onPress={onStart}/>:<><Button title={preview?(sharing?'QR GPS testini durdur':'Telefon GPS’ini aç'):sharing?'Paylaşımı duraklat':expoGo?'Ekran açıkken paylaş':'Konum paylaşımını aç'} icon={<NavIcon name="location" color={sharing?colors.ink:colors.buttonText} size={17}/>} disabled={busy||(!preview&&!sharing&&!consent)} kind={sharing?'secondary':'primary'} onPress={onToggle}/>{!preview&&schoolMode?<View style={styles.consent}><Switch value={vehicleChecked} onValueChange={onVehicleChecked} trackColor={{false:colors.line,true:colors.accent}} thumbColor={vehicleChecked?colors.buttonText:colors.muted} ios_backgroundColor={colors.line}/><Text style={[ui.muted,{flex:1}]}>Araç içi kontrol edildi, öğrenci kalmadı.</Text></View>:null}{!preview?<Button title="Seferi bitir" icon={<NavIcon name="power" color={colors.red} size={17}/>} kind="danger" disabled={busy||(schoolMode&&!vehicleChecked)} onPress={onEnd}/>:null}</>}
  </View>
  {!preview?<Pressable accessibilityRole="button" onPress={onMileage} style={styles.mileage}><View style={styles.icon}><NavIcon name="gauge" color={colors.accent}/></View><View style={styles.mileageText}><Text style={{fontWeight:'800',fontSize:16,color:colors.ink}}>Kilometre kaydı</Text><Text style={ui.muted}>Sayaç girişleri ve {Number(trip.total_km).toFixed(2)} km GPS tahmini</Text></View><Text style={{fontSize:24,color:colors.accent}}>›</Text></Pressable>:null}
  {stopSummary.length>0?<View style={styles.card}><Text style={ui.eyebrow}>DURAKTA KİM VAR?</Text>{stopSummary.map(item=><View key={item.stop.id} style={styles.stopRow}><Text style={{fontWeight:'700',flex:1}}>{item.seq}. {item.stop.name}</Text><View style={[styles.stopBadge,item.isSkip&&styles.stopBadgeSkip]}><Text style={[styles.stopBadgeText,item.isSkip&&{color:colors.red}]}>{item.isSkip?'Boş · Pas geç':`${item.boarding} binecek`}</Text></View></View>)}</View>:null}
  {schoolMode&&tripPassengers.length>0&&!preview?<View style={styles.card}><Text style={ui.eyebrow}>ÖĞRENCİ YOKLAMASI</Text>{tripPassengers.map(p=>{const emp=state.employees.find(e=>e.id===p.employee_id);return <View key={p.employee_id} style={[styles.stopRow,{flexDirection:'column',alignItems:'stretch'}]}><Text style={{fontWeight:'700'}}>{emp?.full_name||'Öğrenci'} · {p.boarding_status==='boarded'?'Serviste ✓':p.boarding_status==='dropped'?'İndirildi ✓':p.not_riding?'Binmeyecek':'Bekleniyor'}</Text><View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Button title="Bindi ✓" kind={p.boarding_status==='boarded'?'primary':'secondary'} disabled={busy} onPress={()=>onBoarding?.(p.employee_id,'boarded')}/></View><View style={{flex:1}}><Button title="İndi ✓" kind={p.boarding_status==='dropped'?'primary':'secondary'} disabled={busy} onPress={()=>onBoarding?.(p.employee_id,'dropped')}/></View></View></View>;})}</View>:null}
 </>;
}
