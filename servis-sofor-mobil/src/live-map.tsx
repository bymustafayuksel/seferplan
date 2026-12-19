import {useEffect,useMemo,useRef,useState,type ComponentType,type Ref} from 'react';
import {Linking,Pressable,StyleSheet,View} from 'react-native';
import {WebView,type WebViewMessageEvent} from 'react-native-webview';
import {Text,colors,currentTheme,registerThemeStyles} from './ui';

type Point={latitude:number;longitude:number};
type Props={vehicle:Point;stop?:Point};
// WebView 14 intersects Android, iOS and Windows prop types into `never` under
// this project's generated React Native types. Limit the cast to used props.
const MapWebView=WebView as unknown as ComponentType<{
 ref?:Ref<WebView>;originWhitelist:string[];source:{html:string;baseUrl:string};style:object;
 javaScriptEnabled:boolean;domStorageEnabled:boolean;scrollEnabled:boolean;nestedScrollEnabled:boolean;
 onError:()=>void;onMessage:(event:WebViewMessageEvent)=>void;
}>;

// OpenFreeMap serves vector tiles. The public OSM raster server is not an app basemap.
function mapHtml(initial:Point,theme:'dark'|'light'){
 const latitude=Number.isFinite(initial.latitude)?initial.latitude:0;
 const longitude=Number.isFinite(initial.longitude)?initial.longitude:0;
 return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
 <link rel="stylesheet" href="https://unpkg.com/maplibre-gl@6.16.0/dist/maplibre-gl.css"/>
 <style>html,body,#map{height:100%;width:100%;margin:0;background:${theme==='dark'?'#18243A':'#E8EEF5'}}body{overflow:hidden}#map{touch-action:none}
 .vehicle{width:40px;height:40px;border:2.5px solid #F59E0B;border-radius:12px;background:#0F172A;box-shadow:0 5px 14px rgba(11,17,32,.38);display:grid;place-items:center}
 .stop{width:17px;height:17px;border:3px solid white;border-radius:50%;background:#0F172A;box-shadow:0 2px 7px #0005}
 .maplibregl-ctrl-attrib{font-size:10px!important}</style></head><body><div id="map"></div>
 <script type="module">
 import * as maplibregl from 'https://unpkg.com/maplibre-gl@6.16.0/dist/maplibre-gl.mjs';
 const notify=(message)=>window.ReactNativeWebView?.postMessage(message);
 let loaded=false,errors=0,vehicleMarker=null,stopMarker=null,following=true,lastVehicle=[${longitude},${latitude}];
 const map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/liberty',center:lastVehicle,zoom:14,attributionControl:false,dragPan:true,touchZoomRotate:true,touchPitch:false});
 map.addControl(new maplibregl.AttributionControl({compact:false}),'bottom-left');
 map.on('dragstart',()=>{following=false;});
 map.on('zoomstart',()=>{following=false;});
 window.zoomMap=(step)=>{following=false;map.zoomTo(map.getZoom()+step,{duration:220});};
 window.recenterVehicle=()=>{following=true;map.easeTo({center:lastVehicle,duration:350});};
 window.updatePoints=(payload)=>{
  if(!loaded)return;
  const v=payload.vehicle,s=payload.stop;
  lastVehicle=[v.longitude,v.latitude];
  if(!vehicleMarker){const element=document.createElement('div');element.className='vehicle';element.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>';vehicleMarker=new maplibregl.Marker({element});}
  vehicleMarker.setLngLat([v.longitude,v.latitude]).addTo(map);
  if(s){if(!stopMarker){const element=document.createElement('div');element.className='stop';stopMarker=new maplibregl.Marker({element});}stopMarker.setLngLat([s.longitude,s.latitude]).addTo(map);}
  else if(stopMarker){stopMarker.remove();stopMarker=null;}
  if(following)map.easeTo({center:lastVehicle,duration:450});
 };
 map.on('load',()=>{loaded=true;notify('ready');});
 map.on('error',()=>{if(!loaded&&++errors>=3)notify('failed');});
 window.addEventListener('error',()=>notify('failed'));
 setTimeout(()=>{if(!loaded)notify('failed');},15000);
 </script></body></html>`;
}

export function LiveMap({vehicle,stop}:Props){
 const webRef=useRef<WebView>(null);
 const theme=currentTheme();
 const [initialVehicle]=useState(vehicle);
 const source=useMemo(()=>({html:mapHtml(initialVehicle,theme),baseUrl:'https://openfreemap.org/'}),[initialVehicle,theme]);
 const [readyTheme,setReadyTheme]=useState<string|null>(null),[failedTheme,setFailedTheme]=useState<string|null>(null);
 const ready=readyTheme===theme,failed=failedTheme===theme;
 const mapAction=(action:string)=>webRef.current?.injectJavaScript(`window.${action};true;`);
 const payload=JSON.stringify({vehicle,stop:stop??null});
 useEffect(()=>{
  if(!ready||failed)return;
  webRef.current?.injectJavaScript(`window.updatePoints(${payload});true;`);
 },[ready,failed,payload]);
 const openMap=()=>{
  const lat=vehicle.latitude,lon=vehicle.longitude;
  void Linking.openURL(`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=15/${lat}/${lon}`);
 };
 if(failed)return <View style={styles.fallback}><Text style={styles.fallbackTitle}>Harita yüklenemedi</Text><Text style={styles.fallbackText}>Araç konumu alınmaya devam ediyor. Haritayı tarayıcıda açabilirsin.</Text><Pressable accessibilityRole="button" onPress={openMap} style={styles.openButton}><Text style={styles.openText}>Haritada aç ↗</Text></Pressable></View>;
 return <View style={styles.frame}>
  <MapWebView key={theme} ref={webRef} originWhitelist={['*']} source={source} style={styles.webview} javaScriptEnabled domStorageEnabled scrollEnabled={false} nestedScrollEnabled onError={()=>setFailedTheme(theme)} onMessage={event=>{if(event.nativeEvent.data==='ready')setReadyTheme(theme);if(event.nativeEvent.data==='failed')setFailedTheme(theme);}}/>
  {!ready?<View pointerEvents="none" style={styles.loading}><Text style={styles.loadingText}>Harita yükleniyor…</Text></View>:null}
  {ready?<View pointerEvents="box-none" style={styles.controls}>
   <Pressable accessibilityRole="button" accessibilityLabel="Haritayı yakınlaştır" onPress={()=>mapAction('zoomMap(1)')} style={styles.control}><Text style={styles.controlText}>+</Text></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel="Haritayı uzaklaştır" onPress={()=>mapAction('zoomMap(-1)')} style={styles.control}><Text style={styles.controlText}>−</Text></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel="Haritayı araca ortala" onPress={()=>mapAction('recenterVehicle()')} style={styles.control}><Text style={styles.controlText}>⌖</Text></Pressable>
  </View>:null}
  <Text style={styles.credit}>OpenFreeMap · © OpenMapTiles · OpenStreetMap</Text>
 </View>;
}

const createStyles=()=>StyleSheet.create({
 frame:{height:300,borderRadius:16,overflow:'hidden',backgroundColor:colors.panel},
 webview:{flex:1,backgroundColor:colors.panel},
 controls:{position:'absolute',right:10,top:10,gap:7},
 control:{width:46,height:46,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:colors.white,borderWidth:1,borderColor:colors.line,elevation:3},
 controlText:{fontSize:27,lineHeight:31,fontWeight:'700',color:colors.ink},
 loading:{position:'absolute',top:0,right:0,bottom:0,left:0,alignItems:'center',justifyContent:'center',backgroundColor:colors.panel},
 loadingText:{color:colors.muted,fontSize:14,fontWeight:'700'},
 credit:{position:'absolute',left:6,bottom:3,backgroundColor:'#fffffff0',color:'#465C70',fontSize:9,paddingHorizontal:5,paddingVertical:2,borderRadius:3},
 fallback:{minHeight:200,borderRadius:16,backgroundColor:colors.panel,padding:22,justifyContent:'center',gap:11},
 fallbackTitle:{color:colors.ink,fontSize:17,fontWeight:'800'},
 fallbackText:{color:colors.muted,fontSize:13,lineHeight:20},
 openButton:{alignSelf:'flex-start',backgroundColor:colors.accent,borderRadius:10,paddingHorizontal:14,paddingVertical:11},
 openText:{color:colors.buttonText,fontWeight:'800'},
});
let styles=createStyles();registerThemeStyles(()=>{styles=createStyles();});
