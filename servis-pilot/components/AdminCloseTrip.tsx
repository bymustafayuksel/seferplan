'use client';
import {useState} from 'react';
export default function AdminCloseTrip({close,busy,serviceDate}:{close:(reason:string)=>Promise<boolean>;busy:boolean;serviceDate:string}){
 const [reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false);
 return <section className="card schedule"><h2>Açık kalan seferi kapat</h2><p><strong>Sefer tarihi: {serviceDate.split('-').reverse().join('.')}</strong></p><p>Şoför seferi kapatamıyorsa, seferin bittiğini doğruladıktan sonra İK olarak kapatabilirsin. İşlem gerekçen ve hesabınla kaydedilir; araç konumu silinir.</p><form onSubmit={async e=>{e.preventDefault();if(await close(reason)){setReason('');setConfirmed(false);}}}><label>Kapatma gerekçesi<input required minLength={10} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label><label className="check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>Seferin sona erdiğini doğruladım.</label><button className="danger" disabled={busy||!confirmed||reason.trim().length<10}>Gerekçeyle seferi kapat</button></form></section>;
}
