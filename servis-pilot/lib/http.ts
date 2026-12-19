export class HttpError extends Error {
 status:number;
 uncertain:boolean;
 constructor(message:string,status:number,uncertain=false){super(message);this.status=status;this.uncertain=uncertain;}
}
export async function requestJson(url:string,init:RequestInit={},expired?:()=>void){
 let res:Response;
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),12000);
 try{res=await fetch(url,{...init,cache:'no-store',signal:controller.signal});}catch{throw new HttpError(init.method==='POST'?'İşlemin sonucu doğrulanamadı. Yeniden göndermeden önce kayıtları yenileyin.':'Sunucuya ulaşılamıyor. Bağlantı yeniden denenecek.',0,init.method==='POST');}
 finally{clearTimeout(timer);}
 let data;
 try{data=await res.json();}catch{if(res.status===401)expired?.();throw new HttpError('Sunucu yanıtı okunamadı. Kayıtları yenileyin.',res.status,init.method==='POST');}
 if(!res.ok){if(res.status===401||data.code==='PROFILE_DENIED')expired?.();throw new HttpError(data.error||'İşlem tamamlanamadı',res.status,init.method==='POST'&&res.status>=500);}
 return data;
}
