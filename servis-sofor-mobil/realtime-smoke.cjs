const fs=require('node:fs');
const {createClient}=require('@supabase/supabase-js');
const env={};
for(const line of fs.readFileSync(__dirname+'/.env.local','utf8').split(/\r?\n/)){const m=line.match(/^([A-Z_]+)=(.*)$/);if(m)env[m[1]]=m[2].trim();}
const a=createClient(env.EXPO_PUBLIC_SUPABASE_URL,env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false}});
const b=createClient(env.EXPO_PUBLIC_SUPABASE_URL,env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false}});
const name='servisim-qr-test-smoke-'+Date.now();
let count=0,done=false;
const channelA=a.channel(name),channelB=b.channel(name);
const timeout=setTimeout(()=>finish(Error('Canlı yayın bağlantısı zaman aşımına uğradı')),15000);
function finish(error){if(done)return;done=true;clearTimeout(timeout);void Promise.all([a.removeChannel(channelA),b.removeChannel(channelB)]).finally(()=>{if(error){console.error(error.message);process.exitCode=1;}else console.log('Canlı yayın iki istemci arasında çalışıyor.');setTimeout(()=>process.exit(),100);});}
channelB.on('broadcast',{event:'ping'},({payload})=>{if(payload?.value==='ok')finish();}).subscribe(status=>{if(status==='SUBSCRIBED'){count++;if(count===2)void channelA.send({type:'broadcast',event:'ping',payload:{value:'ok'}});}else if(status==='CHANNEL_ERROR')finish(Error('Alıcı kanalı açılamadı'));});
channelA.subscribe(status=>{if(status==='SUBSCRIBED'){count++;if(count===2)void channelA.send({type:'broadcast',event:'ping',payload:{value:'ok'}});}else if(status==='CHANNEL_ERROR')finish(Error('Gönderici kanalı açılamadı'));});
