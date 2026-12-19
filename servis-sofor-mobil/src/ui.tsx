import type {ReactNode} from 'react';
import {ActivityIndicator,Pressable,StyleSheet,Text as NativeText,TextInput,View,type TextInputProps,type TextProps} from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type Theme='dark'|'light';
const palettes={
 dark:{ink:'#F8FAFC',muted:'#94A3B8',accent:'#F59E0B',brandAmber:'#F59E0B',primaryBg:'#F59E0B',tint:'#1B273D',warm:'#2A2112',canvas:'#0B1120',line:'#24324A',white:'#131C2E',orange:'#F59E0B',peach:'#3B1D24',red:'#FECDD3',hero:'#131C2E',heroText:'#F8FAFC',heroSub:'#94A3B8',heroAccent:'#F59E0B',field:'#0E1628',panel:'#0E1628',buttonText:'#0B1120',placeholder:'#64748B',disabledBg:'#283548',disabledText:'#7C8CA3'},
 light:{ink:'#0F172A',muted:'#526277',accent:'#B45309',brandAmber:'#C26A04',primaryBg:'#0F172A',tint:'#EEF2F7',warm:'#FEF3C7',canvas:'#F4F6F9',line:'#DCE3EC',white:'#FFFFFF',orange:'#B45309',peach:'#FEF2F2',red:'#991B1B',hero:'#0F172A',heroText:'#F8FAFC',heroSub:'#CBD5E1',heroAccent:'#F59E0B',field:'#F8FAFC',panel:'#EEF2F7',buttonText:'#FFFFFF',placeholder:'#64748B',disabledBg:'#DCE3EC',disabledText:'#64748B'},
} as const;
export const colors:{[K in keyof typeof palettes.dark]:string}={...palettes.light};
let activeTheme:Theme='light';
const rebuilders=new Set<()=>void>();
export function currentTheme(){return activeTheme;}
export function registerThemeStyles(rebuild:()=>void){rebuilders.add(rebuild);}
export function applyTheme(theme:Theme){activeTheme=theme;Object.assign(colors,palettes[theme]);ui=createUi();rebuilders.forEach(rebuild=>rebuild());}
export async function loadTheme(){try{const saved=await SecureStore.getItemAsync('servisim-theme');if(saved==='light'||saved==='dark')applyTheme(saved);}catch{}return activeTheme;}
export async function saveTheme(theme:Theme){applyTheme(theme);try{await SecureStore.setItemAsync('servisim-theme',theme);}catch{}}
export function Text(props:TextProps){return <NativeText {...props} style={[{color:colors.ink},props.style]}/>;}
const createUi=()=>StyleSheet.create({
 surface:{backgroundColor:colors.white,borderRadius:24,padding:20,borderWidth:1,borderColor:colors.line,gap:14},
 eyebrow:{fontSize:11,fontWeight:'800',letterSpacing:1.5,color:colors.brandAmber,textTransform:'uppercase'},
 h1:{fontSize:30,fontWeight:'800',color:colors.ink,letterSpacing:-.7,lineHeight:36},
 h2:{fontSize:21,fontWeight:'800',color:colors.ink,letterSpacing:-.3},
 body:{fontSize:15,color:colors.ink,lineHeight:22},
 muted:{fontSize:13,color:colors.muted,lineHeight:19},
 field:{backgroundColor:colors.field,borderWidth:1,borderColor:colors.line,borderRadius:14,minHeight:52,paddingHorizontal:15,fontSize:16,color:colors.ink},
 label:{fontSize:12,fontWeight:'700',color:colors.muted,marginBottom:6},
 button:{minHeight:54,borderRadius:15,alignItems:'center',justifyContent:'center',paddingHorizontal:16},
 buttonText:{fontSize:15,fontWeight:'800'},
 badge:{paddingHorizontal:11,paddingVertical:7,borderRadius:99,backgroundColor:colors.tint,alignSelf:'flex-start'},
 badgeText:{fontSize:12,fontWeight:'800',color:colors.accent},
});
export let ui=createUi();
export function Surface({children,style}:{children:ReactNode;style?:object}){return <View style={[ui.surface,style]}>{children}</View>}
export function ActionButton({title,onPress,disabled=false,kind='primary',loading=false,color,icon}:{title:string;onPress:()=>void;disabled?:boolean;kind?:'primary'|'secondary'|'danger'|'quiet';loading?:boolean;color?:string;icon?:ReactNode}){
 const background=color?colors.peach:kind==='primary'?colors.primaryBg:kind==='danger'?colors.peach:kind==='secondary'?colors.white:'transparent';
 const foreground=color||(kind==='primary'?colors.buttonText:kind==='danger'?colors.red:colors.ink);
 return <Pressable accessibilityRole="button" accessibilityState={{disabled:disabled||loading}} disabled={disabled||loading} onPress={onPress} style={({pressed})=>[ui.button,{backgroundColor:disabled?colors.disabledBg:background,opacity:pressed&&!disabled?0.85:1,borderWidth:kind==='secondary'?1.5:0,borderColor:disabled?colors.line:colors.line,flexDirection:'row',gap:8}]}>{loading?<ActivityIndicator color={foreground}/>:<>{icon}<Text style={[ui.buttonText,{color:disabled?colors.disabledText:foreground}]}>{title}</Text></>}</Pressable>;
}
export function Field({label,...props}:TextInputProps&{label:string}){return <View><Text style={ui.label}>{label}</Text><TextInput {...props} placeholderTextColor={colors.placeholder} style={[ui.field,props.style]}/></View>}
export function Badge({text,tone='blue'}:{text:string;tone?:'blue'|'orange'}){return <View style={[ui.badge,tone==='orange'&&{backgroundColor:colors.peach}]}><Text style={[ui.badgeText,tone==='orange'&&{color:colors.orange}]}>{text}</Text></View>}
export function Detail({label,value}:{label:string;value:string}){return <View style={{gap:4,flex:1,minWidth:125}}><Text style={ui.label}>{label.toLocaleUpperCase('tr-TR')}</Text><Text style={[ui.body,{fontWeight:'700'}]}>{value}</Text></View>}
export function EmptyState({title,detail}:{title:string;detail:string}){
 return <View style={[ui.surface,{alignItems:'center',paddingVertical:32,gap:9}]}><View style={{width:42,height:42,borderRadius:21,backgroundColor:colors.tint,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:23,color:colors.brandAmber}}>◎</Text></View><Text style={[ui.h2,{textAlign:'center',fontSize:19}]}>{title}</Text><Text style={[ui.muted,{textAlign:'center',maxWidth:290}]}>{detail}</Text></View>;
}
