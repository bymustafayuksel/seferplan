import {useState} from 'react';
import {View} from 'react-native';
import {changePassword} from './backend';
import {ActionButton,Field,Surface,Text,colors,ui} from './ui';

export function AccountPassword(){
 const [current,setCurrent]=useState(''),[next,setNext]=useState(''),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const save=async()=>{
  if(busy)return;
  setError('');setNotice('');
  if(next!==confirm){setError('Yeni şifreler aynı olmalı.');return;}
  if(next===current){setError('Yeni şifren mevcut şifrenden farklı olmalı.');return;}
  setBusy(true);
  try{await changePassword(current,next);setNotice('Şifren değiştirildi. Sonraki girişte yeni şifreni kullan.');}
  catch(e){setError(e instanceof Error?e.message:'Şifre değiştirilemedi.');}
  finally{setCurrent('');setNext('');setConfirm('');setBusy(false);}
 };
 return <Surface><View style={{gap:5}}><Text style={ui.h2}>Şifremi değiştir</Text><Text style={ui.muted}>Mevcut şifreni doğrula ve yeni şifreni belirle.</Text></View>
  <Field label="Mevcut şifre" accessibilityLabel="Mevcut şifre" secureTextEntry autoComplete="current-password" autoCapitalize="none" autoCorrect={false} maxLength={256} value={current} onChangeText={setCurrent}/>
  <Field label="Yeni şifre" accessibilityLabel="Yeni şifre" secureTextEntry autoComplete="new-password" autoCapitalize="none" autoCorrect={false} maxLength={128} value={next} onChangeText={setNext}/>
  <Field label="Yeni şifre tekrar" accessibilityLabel="Yeni şifre tekrar" secureTextEntry autoComplete="new-password" autoCapitalize="none" autoCorrect={false} maxLength={128} value={confirm} onChangeText={setConfirm}/>
  <ActionButton title={busy?'Güncelleniyor…':'Şifremi güncelle'} disabled={busy||!current||next.length<6||next.length>128||!confirm} onPress={()=>void save()}/>
  {error?<Text accessibilityRole="alert" style={{color:colors.red}}>{error}</Text>:null}
  {notice?<Text accessibilityLiveRegion="polite" style={{color:colors.accent,fontWeight:'700'}}>{notice}</Text>:null}
 </Surface>;
}
