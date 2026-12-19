const fs=require('node:fs');
const path=require('node:path');
const root=__dirname;
const lines=fs.readFileSync(path.join(root,'.env.local'),'utf8').split(/\r?\n/);
const env={};
for(const line of lines){const match=line.match(/^([A-Z_]+)=(.*)$/);if(match)env[match[1]]=match[2].trim();}
if(!/^https:\/\//.test(env.EXPO_PUBLIC_SUPABASE_URL||'')||!/^sb_publishable_/.test(env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY||'')){
 console.error('Supabase public URL veya publishable key eksik.');process.exit(1);
}
const file=path.join(root,'eas.json');
const config=JSON.parse(fs.readFileSync(file,'utf8'));
config.build.preview.env={
 EXPO_PUBLIC_SUPABASE_URL:env.EXPO_PUBLIC_SUPABASE_URL,
 EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
};
if(/^https:\/\//.test(env.EXPO_PUBLIC_PILOT_WEB_URL||''))config.build.preview.env.EXPO_PUBLIC_PILOT_WEB_URL=env.EXPO_PUBLIC_PILOT_WEB_URL;
else delete config.build.preview.env.EXPO_PUBLIC_PILOT_WEB_URL; // Local HTTP is only for Expo Go development.
fs.writeFileSync(file,JSON.stringify(config,null,2)+'\n');
console.log('Yalnız public mobil bağlantı ayarları test paketine eklendi.');
