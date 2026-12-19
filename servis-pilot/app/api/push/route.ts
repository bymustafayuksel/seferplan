import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getVapidKeys, removePushSubscription, savePushSubscription } from '@/lib/push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function resolveUserId(req: NextRequest): Promise<string | null> {
  if (process.env.NEXT_PUBLIC_PILOT_MODE === 'demo') {
    const cookie = req.cookies.get('pilot_session')?.value || '';
    const [id] = cookie.split('.');
    return id || null;
  }
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await client.auth.getUser(token);
  return data.user?.id ?? null;
}

export async function GET() {
  const { publicKey } = getVapidKeys();
  return NextResponse.json({ publicKey }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  try {
    const userId = await resolveUserId(req);
    if (!userId) return NextResponse.json({ error: 'Giriş yapın' }, { status: 401 });
    const body = (await req.json()) as {
      endpoint?: string;
      keys?: { p256dh?: string; auth?: string };
    };
    if (!body?.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
      return NextResponse.json({ error: 'Geçersiz bildirim aboneliği' }, { status: 400 });
    }
    await savePushSubscription({
      user_id: userId,
      endpoint: body.endpoint,
      p256dh: body.keys.p256dh,
      auth: body.keys.auth,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveUserId(req);
    if (!userId) return NextResponse.json({ error: 'Giriş yapın' }, { status: 401 });
    const body = (await req.json()) as { endpoint?: string };
    if (body?.endpoint) await removePushSubscription(body.endpoint, userId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
