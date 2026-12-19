import {Pressable,StyleSheet,TextInput,View} from 'react-native';
import {NavIcon} from './nav-icon';
import {ActionButton,Text,colors,registerThemeStyles,ui} from './ui';

type Props={
  role:'driver'|'employee';
  qrCode:string;
  qrDraft:string;
  qrStatus:string;
  onDraft:(value:string)=>void;
  onConnect:()=>void;
  onRoleChange:(role:'driver'|'employee')=>void;
  onExit:()=>void;
};

const createStyles=()=>StyleSheet.create({
  panel:{...ui.surface,padding:18,gap:13},
  heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  eyebrow:{...ui.eyebrow,fontSize:10},
  testBadge:{backgroundColor:colors.tint,borderRadius:99,paddingHorizontal:10,paddingVertical:5},
  testBadgeText:{color:colors.accent,fontSize:11,fontWeight:'800'},
  codeBox:{backgroundColor:colors.tint,borderRadius:14,padding:14,gap:4},
  codeLabel:{fontSize:10,fontWeight:'800',letterSpacing:1.2,color:colors.muted},
  code:{fontSize:19,fontWeight:'900',letterSpacing:1,color:colors.ink},
  helper:{...ui.muted,fontSize:12},
  status:{flexDirection:'row',alignItems:'center',gap:7},
  statusDot:{fontSize:13,color:colors.accent},
  statusText:{...ui.muted,flex:1},
  tabs:{flexDirection:'row',gap:8},
  tab:{flex:1,minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,borderRadius:13,borderWidth:1.5,borderColor:colors.accent,backgroundColor:colors.white},
  tabSelected:{backgroundColor:colors.accent,borderColor:colors.accent},
  tabText:{fontSize:14,fontWeight:'800',color:colors.accent},
  tabTextSelected:{color:colors.buttonText},
});
let styles=createStyles();registerThemeStyles(()=>{styles=createStyles();});

export function PreviewPanel({role,qrCode,qrDraft,qrStatus,onDraft,onConnect,onRoleChange,onExit}:Props){
  return <View style={styles.panel}>
    <View style={styles.heading}><Text style={styles.eyebrow}>CANLI GPS DENEMESİ</Text><View style={styles.testBadge}><Text style={styles.testBadgeText}>TEST MODU</Text></View></View>
    {qrCode?<View style={styles.codeBox}><Text style={styles.codeLabel}>EŞLEŞTİRME KODU</Text><Text selectable numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.code}>{qrCode}</Text></View>:<View style={{gap:9}}><Text style={styles.helper}>Şoför telefonundaki kodu yaz.</Text><TextInput style={ui.field} placeholderTextColor={colors.placeholder} selectionColor={colors.accent} value={qrDraft} onChangeText={onDraft} autoCapitalize="characters" autoCorrect={false} maxLength={16} placeholder="16 haneli test kodu"/><ActionButton title="Canlı konuma bağlan" disabled={!/^[0-9A-F]{16}$/.test(qrDraft.toUpperCase())} onPress={onConnect}/></View>}
    <View style={styles.status}><Text style={styles.statusDot}>●</Text><Text style={styles.statusText}>{qrStatus||'Bağlantı bekleniyor'}</Text></View>
    <View style={styles.tabs}>{(['driver','employee'] as const).map(item=>{const selected=role===item;const tint=selected?colors.buttonText:colors.accent;return <Pressable key={item} accessibilityRole="button" accessibilityState={{selected}} onPress={()=>onRoleChange(item)} style={[styles.tab,selected&&styles.tabSelected]}><NavIcon name={item==='driver'?'bus':'users'} color={tint} size={19}/><Text style={[styles.tabText,selected&&styles.tabTextSelected]}>{item==='driver'?'Şoför':'Çalışan'}</Text></Pressable>;})}</View>
    <ActionButton title="Giriş ekranına dön" kind="secondary" onPress={onExit}/>
  </View>;
}
