import type { NextConfig } from 'next';
const config: NextConfig = { allowedDevOrigins:['127.0.0.1','192.168.0.23'], async headers() { return [{source:'/(.*)',headers:[{key:'Permissions-Policy',value:'geolocation=(self)'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},{key:'X-Content-Type-Options',value:'nosniff'},{key:'X-Frame-Options',value:'DENY'}]}]; } };
export default config;
