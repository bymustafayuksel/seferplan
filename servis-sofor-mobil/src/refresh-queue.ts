export function createRefreshQueue(refresh:()=>Promise<boolean>){
 let inFlight:Promise<boolean>|null=null;
 return async function load(force=false):Promise<boolean>{
  if(inFlight){
   if(!force)return inFlight;
   await inFlight;
  }
  const request=refresh();
  inFlight=request;
  try{return await request;}finally{if(inFlight===request)inFlight=null;}
 };
}
