'use client';
import {useEffect,useRef} from 'react';
import L from 'leaflet';
import {addBasemap} from '@/lib/map-basemap';
type Point={latitude:number;longitude:number};
export default function StopPicker({value,initialCenter,onChange,disabled=false}:{value?:Point;initialCenter?:Point;onChange:(point:Point)=>void;disabled?:boolean}){
 const element=useRef<HTMLDivElement>(null),map=useRef<L.Map|null>(null),marker=useRef<L.Marker|null>(null);
 const change=useRef(onChange),locked=useRef(disabled);
 change.current=onChange;locked.current=disabled;
 useEffect(()=>{
  if(!element.current)return;
  const center=value??initialCenter??{latitude:40.735,longitude:31.604};
  const instance=L.map(element.current,{scrollWheelZoom:true,touchZoom:true,dragging:true}).setView([center.latitude,center.longitude],15);
  map.current=instance;
  addBasemap(instance);
  instance.on('click',(e:L.LeafletMouseEvent)=>{if(!locked.current)change.current({latitude:e.latlng.lat,longitude:e.latlng.lng});});
  const observer=new ResizeObserver(()=>instance.invalidateSize());observer.observe(element.current);
  return()=>{observer.disconnect();instance.remove();map.current=null;marker.current=null;};
 },[]);
 useEffect(()=>{
  if(!map.current)return;
  if(!value){marker.current?.remove();marker.current=null;return;}
  const point=L.latLng(value.latitude,value.longitude);
  if(!marker.current){
   marker.current=L.marker(point,{draggable:!disabled,icon:L.divIcon({className:'stop-picker-pin',html:'<span aria-hidden="true">●</span>',iconSize:[32,32],iconAnchor:[16,16]})}).addTo(map.current).bindTooltip('Biniş noktası · sürükleyerek düzeltin');
   marker.current.on('dragend',()=>{const pos=marker.current?.getLatLng();if(pos&&!locked.current)change.current({latitude:pos.lat,longitude:pos.lng});});
  }else marker.current.setLatLng(point);
  if(!map.current.getBounds().contains(point))map.current.panTo(point);
  if(disabled)marker.current.dragging?.disable();else marker.current.dragging?.enable();
 },[value?.latitude,value?.longitude,disabled]);
 return <div className="stop-picker">
  <p id="stop-picker-help">Haritayı kaydırıp yakınlaştırın ve tam biniş noktasına dokunun. İşaretçiyi sürükleyerek düzeltebilirsiniz.</p>
  <div className="map stop-picker-map" ref={element} role="region" aria-label="Durak konumu seçme haritası" aria-describedby="stop-picker-help"/>
  <div className="stop-picker-tools"><button type="button" className="secondary" disabled={disabled} onClick={()=>{const pos=map.current?.getCenter();if(pos)onChange({latitude:pos.lat,longitude:pos.lng});}}>Haritanın merkezini seç</button><span role="status">{value?'Biniş noktası seçildi. Kaydetmeden önce yerini kontrol edin.':'Henüz konum seçilmedi.'}</span></div>
 </div>;
}
