const fs=require('node:fs');
const path=require('node:path');
const {createClient}=require('@supabase/supabase-js');
const file=path.join(__dirname,'..','servis-pilot','.env.local');
const env={};
for(const line of fs.readFileSync(file,'utf8').split(/\r?\n/)){const match=line.match(/^([A-Z_]+)=(.*)$/);if(match)env[match[1]]=match[2].trim();}
const client=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
(async()=>{
 const reliability=await client.from('trips').select('request_id').limit(0);
 const operations=await client.from('trips').select('gps_sample_count,start_odometer_km,end_odometer_km').limit(0);
 console.log('Güvenilirlik SQL: '+(reliability.error?'eksik veya erişilemiyor':'kurulu'));
 console.log('Plan/sayaç SQL: '+(operations.error?'eksik veya erişilemiyor':'kurulu'));
 const queries=[
  ['Şoför hesabı',client.from('profiles').select('*',{count:'exact',head:true}).eq('role','driver')],
  ['Çalışan hesabı',client.from('profiles').select('*',{count:'exact',head:true}).eq('role','employee')],
  ['Araç',client.from('vehicles').select('*',{count:'exact',head:true})],
  ['Sefer',client.from('trips').select('*',{count:'exact',head:true})],
  ['Aktif sefer',client.from('trips').select('*',{count:'exact',head:true}).eq('status','active')]
 ];
 for(const [name,promise] of queries){const result=await promise;if(result.error){console.log(name+': kontrol edilemedi ('+(result.error.code||result.status||'bağlantı')+')');continue;}console.log(name+': '+result.count);}
})().catch(e=>{console.error('Hazırlık kontrolü başarısız: '+e.message);process.exitCode=1;});
