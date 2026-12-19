import {useEffect,useState} from 'react';
import {Animated,Easing,StyleSheet,View} from 'react-native';
import Svg,{Circle,ClipPath,Defs,G,Mask,Path,Rect} from 'react-native-svg';
import {Text,colors} from './ui';

const stdPin='M 31.33 66.08 A 35 35 0 1 1 88.67 66.08 L 63.6 101.8 Q 60 107 56.4 101.8 Z';
const curve2B='M 106 30 L 94 30 C 35 27, 35 41, 60 47 C 85 53, 85 67, 26 64 L 14 64';

export function RadarSplash({visible,onDone}:{visible:boolean;onDone:()=>void}){
 const [ring1]=useState(()=>new Animated.Value(0));
 const [ring2]=useState(()=>new Animated.Value(0));
 const [spin]=useState(()=>new Animated.Value(0));
 const [beat]=useState(()=>new Animated.Value(0.92));
 const [fadeOut]=useState(()=>new Animated.Value(1));

 useEffect(()=>{
  const r1=Animated.loop(Animated.timing(ring1,{toValue:1,duration:1500,easing:Easing.out(Easing.cubic),useNativeDriver:true}));
  const r2=Animated.loop(Animated.sequence([Animated.delay(500),Animated.timing(ring2,{toValue:1,duration:1500,easing:Easing.out(Easing.cubic),useNativeDriver:true})]));
  const sp=Animated.loop(Animated.timing(spin,{toValue:1,duration:2200,easing:Easing.linear,useNativeDriver:true}));
  const bt=Animated.loop(Animated.sequence([
   Animated.timing(beat,{toValue:1.05,duration:750,easing:Easing.inOut(Easing.ease),useNativeDriver:true}),
   Animated.timing(beat,{toValue:0.96,duration:750,easing:Easing.inOut(Easing.ease),useNativeDriver:true}),
  ]));
  r1.start();r2.start();sp.start();bt.start();
  return()=>{r1.stop();r2.stop();sp.stop();bt.stop();};
 },[ring1,ring2,spin,beat]);

 useEffect(()=>{
  if(visible)return;
  Animated.timing(fadeOut,{toValue:0,duration:320,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start(()=>onDone());
 },[visible,fadeOut,onDone]);

 const spinDeg=spin.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']});
 const ringStyle=(anim:Animated.Value)=>({
  transform:[{scale:anim.interpolate({inputRange:[0,1],outputRange:[0.6,2.15]})}],
  opacity:anim.interpolate({inputRange:[0,1],outputRange:[0.85,0]}),
 });

 return <Animated.View pointerEvents="auto" style={[styles.overlay,{backgroundColor:colors.canvas,opacity:fadeOut}]}>
  <View style={styles.radarBox}>
   <Animated.View style={[styles.ring,{borderColor:colors.brandAmber},ringStyle(ring1)]}/>
   <Animated.View style={[styles.ring,{borderColor:colors.brandAmber},ringStyle(ring2)]}/>
   <Animated.View style={[styles.arcWrap,{transform:[{rotate:spinDeg}]}]}>
    <Svg width={132} height={132} viewBox="0 0 120 120">
     <Circle cx="60" cy="60" r="54" fill="none" stroke={colors.brandAmber} strokeWidth="2.8" strokeDasharray="72 270" strokeLinecap="round"/>
    </Svg>
   </Animated.View>
   <Animated.View style={{transform:[{scale:beat}]}}>
    <Svg width={82} height={82} viewBox="0 0 120 120">
     <Defs>
      <ClipPath id="sp-cp"><Path d={stdPin}/></ClipPath>
      <Mask id="sp-mk" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
       <Rect width="120" height="120" fill="#FFFFFF"/>
       <Path d={curve2B} fill="none" stroke="#000000" strokeWidth={9.2} strokeLinecap="round"/>
      </Mask>
     </Defs>
     <G clipPath="url(#sp-cp)" mask="url(#sp-mk)">
      <Path d={`${curve2B} L 0 0 L 120 0 Z`} fill={colors.ink}/>
      <Path d={`${curve2B} L 0 120 L 120 120 Z`} fill={colors.brandAmber}/>
     </G>
    </Svg>
   </Animated.View>
  </View>
  <View style={styles.titleWrap}>
   <Text style={[styles.brand,{color:colors.ink}]}>Sefer<Text style={{color:colors.brandAmber}}>Plan</Text></Text>
   <Text style={[styles.sub,{color:colors.muted}]}>GPS & KOKPİT HAZIRLANIYOR</Text>
  </View>
 </Animated.View>;
}

const styles=StyleSheet.create({
 overlay:{...StyleSheet.absoluteFill,zIndex:999,alignItems:'center',justifyContent:'center',padding:24},
 radarBox:{width:150,height:150,alignItems:'center',justifyContent:'center'},
 ring:{position:'absolute',width:96,height:96,borderRadius:48,borderWidth:2},
 arcWrap:{position:'absolute',width:132,height:132,alignItems:'center',justifyContent:'center'},
 titleWrap:{marginTop:22,alignItems:'center',gap:6},
 brand:{fontSize:28,fontWeight:'900',letterSpacing:-0.7},
 sub:{fontSize:11,fontWeight:'800',letterSpacing:1.6},
});
