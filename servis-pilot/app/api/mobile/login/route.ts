import {NextRequest} from 'next/server';
import {usernameLogin} from '@/lib/server-login';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function POST(req:NextRequest){return usernameLogin(req,false);}
