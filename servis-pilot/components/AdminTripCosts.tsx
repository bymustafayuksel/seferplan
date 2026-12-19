'use client';
import {useState} from 'react';
import type {Trip} from '@/lib/domain';

const money=new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'});
type Phase='start'|'end';
const parseKm=(value:string)=>{const normalized=value.trim().replace(',','.');return /^\d{1,9}(?:\.\d)?$/.test(normalized)?Number(normalized):null;};
export default function AdminTripCosts({trip,busy,saveOdometer}:{trip:Trip;busy:boolean;saveOdometer?:(phase:Phase,km:number,reason:string|null)=>Promise<boolean>}){
 const [rate,setRate]=useState('');
 const [startDraft,setStartDraft]=useState(''),[endDraft,setEndDraft]=useState(''),[reason,setReason]=useState('');
 const start=trip.start_odometer_km,end=trip.end_odometer_km;
 const distance=start!=null&&end!=null?Number(end)-Number(start):null;
 const validRate=/^\d{1,7}(?:[,.]\d{1,2})?$/.test(rate.trim());
 const cost=distance!==null&&validRate?distance*Number(rate.trim().replace(',','.')):null;
 const startValue=parseKm(startDraft),endValue=parseKm(endDraft);
 const correctingStart=start!=null&&startValue!=null&&startValue!==Number(start);
 const correctingEnd=end!=null&&endValue!=null&&endValue!==Number(end);
 const reasonRequired=correctingStart||correctingEnd;
 const canSaveStart=!busy&&startValue!==null&&(start==null||startValue!==Number(start))&&(end==null||startValue<=Number(end))&&(!correctingStart||reason.trim().length>=5);
 const canSaveEnd=!busy&&endValue!==null&&(end==null||endValue!==Number(end))&&(start==null||endValue>=Number(start))&&(!correctingEnd||reason.trim().length>=5);
 async function save(phase:Phase){const km=phase==='start'?startValue:endValue;if(km===null||!saveOdometer)return;const old=phase==='start'?start:end;const ok=await saveOdometer(phase,km,old!=null&&km!==Number(old)?reason.trim():null);if(ok){if(phase==='start')setStartDraft('');else setEndDraft('');setReason('');}}
 return <section className="card trip-costs" aria-labelledby="trip-costs-title">
  <div className="card-heading"><div><span className="eyebrow">SEÇİLİ SEFER</span><h2 id="trip-costs-title">Kilometre ve geçici maliyet</h2></div></div>
  <div className="trip-costs-body">
   <div className="trip-costs-grid"><div><small>Başlangıç sayacı</small><strong>{start==null?'Girilmedi':`${Number(start).toFixed(1)} km`}</strong></div><div><small>Bitiş sayacı</small><strong>{end==null?'Girilmedi':`${Number(end).toFixed(1)} km`}</strong></div><div><small>Sayaç farkı</small><strong>{distance===null?'İki değer bekleniyor':`${distance.toFixed(1)} km`}</strong></div><div><small>GPS tahmini</small><strong>{Number(trip.total_km).toFixed(2)} km</strong></div></div>
   <p>GPS örneği: {trip.gps_sample_count??'—'} · 30 saniyeyi aşan konum boşluğu: {trip.gps_gap_seconds==null?'—':`${trip.gps_gap_seconds} sn`}. GPS mesafesi hakediş için doğrulanmış değer değildir.</p>
   {saveOdometer&&<div className="trip-costs-edit"><h3>Sayaç değerini kaydet</h3><p>İK, araç göstergesindeki başlangıç ve bitiş değerlerini ayrı ayrı kaydedebilir. Düzeltmeler gerekçeyle kayıt altına alınır.</p><div className="trip-costs-edit-grid"><div><label>Başlangıç sayacı (km)<input type="text" inputMode="decimal" maxLength={11} placeholder="Örn. 12345,6" value={startDraft} onChange={e=>setStartDraft(e.target.value)}/></label><button type="button" className="secondary" disabled={!canSaveStart} onClick={()=>void save('start')}>Başlangıcı kaydet</button></div><div><label>Bitiş sayacı (km)<input type="text" inputMode="decimal" maxLength={11} placeholder="Örn. 12351,6" value={endDraft} onChange={e=>setEndDraft(e.target.value)}/></label><button type="button" className="secondary" disabled={!canSaveEnd} onClick={()=>void save('end')}>Bitişi kaydet</button></div></div>{reasonRequired&&<label>Düzeltme gerekçesi<input type="text" minLength={5} maxLength={500} placeholder="En az 5 karakter" value={reason} onChange={e=>setReason(e.target.value)}/></label>}{startValue!==null&&end!=null&&startValue>Number(end)&&<p className="trip-costs-error" role="alert">Başlangıç, kayıtlı bitişten büyük olamaz.</p>}{endValue!==null&&start!=null&&endValue<Number(start)&&<p className="trip-costs-error" role="alert">Bitiş, kayıtlı başlangıçtan küçük olamaz.</p>}</div>}
   <div className="trip-costs-calc"><label>Birim ücret (TL/km)<input type="text" inputMode="decimal" maxLength={10} value={rate} onChange={e=>setRate(e.target.value)} placeholder="Örn. 12,50" aria-describedby="trip-costs-help"/></label><div><small>Tahmini maliyet</small><strong>{cost===null?'Sayaç ve geçerli ücret bekleniyor':money.format(cost)}</strong></div></div>
   {rate&&!validRate&&<p className="trip-costs-error" role="alert">Ücreti en fazla iki ondalık basamakla gir.</p>}
   <p id="trip-costs-help">Birim ücret yalnız bu ekrandaki hesap için kullanılır; kaydedilmez.</p>
  </div>
 </section>;
}
