import {useState} from 'react';
import {StyleSheet,TextInput,View} from 'react-native';
import {rpc,type Trip} from './backend';
import {ActionButton as Button,Text,colors,registerThemeStyles,ui} from './ui';

type Props={trip:Trip;busy:boolean;run:(action:()=>Promise<void>)=>void};
const createStyles=()=>StyleSheet.create({card:{...ui.surface,gap:16},panel:{backgroundColor:colors.panel,borderRadius:18,padding:16,gap:11},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},label:{fontSize:15,fontWeight:'800',color:colors.ink},value:{fontSize:14,fontWeight:'800',color:colors.accent},input:{...ui.field},summary:{backgroundColor:colors.tint,borderRadius:15,padding:15,gap:4},summaryValue:{fontSize:22,fontWeight:'900',color:colors.ink}});
let styles=createStyles();registerThemeStyles(()=>{styles=createStyles();});
const parseKm=(s:string)=>{const normalized=s.trim().replace(',','.');return /^\d{1,9}(\.\d)?$/.test(normalized)?Number(normalized):null;};

export function OdometerCard({trip,busy,run}:Props){
 const [start,setStart]=useState(''),[end,setEnd]=useState(''),[reason,setReason]=useState('');
 const driven=trip.start_odometer_km!=null&&trip.end_odometer_km!=null?trip.end_odometer_km-trip.start_odometer_km:null;
 const correctingStart=trip.start_odometer_km!=null&&parseKm(start)!=null&&parseKm(start)!==trip.start_odometer_km;
 const correctingEnd=trip.end_odometer_km!=null&&parseKm(end)!=null&&parseKm(end)!==trip.end_odometer_km;
 const save=(phase:'start'|'end',value:string)=>{
  const km=parseKm(value),old=phase==='start'?trip.start_odometer_km:trip.end_odometer_km;
  if(km===null)return;
  run(async()=>{await rpc('pilot_set_odometer',{p_trip_id:trip.id,p_phase:phase,p_km:km,p_reason:old!=null&&old!==km?reason.trim():null});setReason('');if(phase==='start')setStart('');else setEnd('');});
 };
 return <View style={styles.card}><View style={{gap:4}}><Text style={ui.h2}>Araç kilometre sayacı</Text><Text style={ui.muted}>Sefer başında ve sonunda araç göstergesindeki değeri gir.</Text></View>
  <View style={styles.summary}><Text style={ui.label}>GERÇEK SEFER MESAFESİ</Text><Text style={styles.summaryValue}>{driven==null?'İki sayaç değeri bekleniyor':`${driven.toFixed(1)} km`}</Text><Text style={ui.muted}>GPS tahmini: {Number(trip.total_km).toFixed(2)} km</Text></View>
  {trip.status!=='ended'?<><View style={styles.panel}><View style={styles.row}><Text style={styles.label}>1 · Başlangıç sayacı</Text><Text style={styles.value}>{trip.start_odometer_km?.toFixed(1)??'Bekliyor'} km</Text></View><TextInput placeholderTextColor={colors.placeholder} selectionColor={colors.accent} style={styles.input} accessibilityLabel="Başlangıç kilometresi" placeholder="Örn. 12345,6" value={start} onChangeText={setStart} keyboardType="decimal-pad"/><Button title={trip.start_odometer_km==null?'Başlangıcı kaydet':'Başlangıcı güncelle'} disabled={busy||parseKm(start)===null||correctingStart&&reason.trim().length<5} onPress={()=>save('start',start)}/></View>
  {trip.status==='active'?<View style={styles.panel}><View style={styles.row}><Text style={styles.label}>2 · Bitiş sayacı</Text><Text style={styles.value}>{trip.end_odometer_km?.toFixed(1)??'Bekliyor'} km</Text></View><TextInput placeholderTextColor={colors.placeholder} selectionColor={colors.accent} style={styles.input} accessibilityLabel="Bitiş kilometresi" placeholder="Örn. 12357,2" value={end} onChangeText={setEnd} keyboardType="decimal-pad"/><Button title={trip.end_odometer_km==null?'Bitişi kaydet':'Bitişi güncelle'} disabled={busy||parseKm(end)===null||correctingEnd&&reason.trim().length<5} onPress={()=>save('end',end)}/></View>:null}
  {(correctingStart||correctingEnd)?<View style={{gap:7}}><Text style={ui.label}>DÜZELTME NEDENİ</Text><TextInput placeholderTextColor={colors.placeholder} selectionColor={colors.accent} style={styles.input} accessibilityLabel="Sayaç düzeltme nedeni" placeholder="En az 5 karakter yaz" value={reason} onChangeText={setReason}/></View>:null}</>:null}
 </View>;
}
