import dns from 'node:dns';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {}

const attempts = new Map<string, { count: number; resetAt: number }>();
const windowMs = 10 * 60 * 1000;
const maxAttempts = 8;

function response(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function usernameLogin(req: NextRequest, enforceOrigin = true) {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (enforceOrigin && (!origin || !host || new URL(origin).host !== host || new URL(origin).protocol !== req.nextUrl.protocol)) {
    return response({ error: 'İstek kaynağı doğrulanamadı' }, 403);
  }
  if (Number(req.headers.get('content-length') || 0) > 4096) {
    return response({ error: 'İstek çok büyük' }, 413);
  }

  let body: { username?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return response({ error: 'Kullanıcı adı veya şifre hatalı' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return response({ error: 'Kullanıcı adı veya şifre hatalı' }, 400);
  }

  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!/^[a-z0-9._-]{3,32}$/.test(username) || password.length < 1 || password.length > 256) {
    return response({ error: 'Kullanıcı adı veya şifre hatalı' }, 401);
  }

  const forwardedFor = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const address = forwardedFor || req.headers.get('x-real-ip') || 'local';
  const attemptKey = `${address}:${username}`;
  const now = Date.now();
  const previous = attempts.get(attemptKey);
  if (previous && previous.resetAt > now && previous.count >= maxAttempts) {
    return response({ error: 'Çok fazla deneme yapıldı. Bir süre sonra tekrar deneyin.' }, 429);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !publishableKey || !secretKey) {
    return response({ error: 'Kullanıcı adı girişi için sunucu anahtarı ayarı eksik.' }, 503);
  }

  try {
    const admin = createClient(url, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });

    // Persistent DB rate-limit check (falls back cleanly to in-memory if RPC unavailable)
    const { data: allowed } = await admin.rpc('pilot_login_guard', {
      p_key: attemptKey,
      p_action: 'check',
      p_max: maxAttempts,
      p_window_seconds: 600,
    });
    if (allowed === false) {
      return response({ error: 'Çok fazla deneme yapıldı. Bir süre sonra tekrar deneyin.' }, 429);
    }

    const recordFailure = async () => {
      try {
        await admin.rpc('pilot_login_guard', {
          p_key: attemptKey,
          p_action: 'fail',
          p_max: maxAttempts,
          p_window_seconds: 600,
        });
      } catch {}
      return failedLogin(attemptKey, previous, now);
    };

    let { data: profile, error: lookupError } = await admin
      .from('profiles')
      .select('id, is_active')
      .eq('username', username)
      .maybeSingle();

    if (lookupError && !lookupError.code) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      ({ data: profile, error: lookupError } = await admin
        .from('profiles')
        .select('id, is_active')
        .eq('username', username)
        .maybeSingle());
    }

    if (lookupError) {
      return response(
        {
          error: lookupError.code
            ? 'Kullanıcı adı girişi için veritabanı kurulumu tamamlanmamış.'
            : 'Veritabanına bağlanılamadı. Sunucunun internet bağlantısını kontrol edin.',
        },
        503
      );
    }
    if (!profile) return await recordFailure();
    if (profile.is_active === false) {
      return response({ error: 'Hesabınız pasif durumdadır. İK ile iletişime geçin.' }, 403);
    }

    const { data: userResult, error: userError } = await admin.auth.admin.getUserById(profile.id);
    const email = userResult.user?.email;
    if (userError || !email) return await recordFailure();

    const publicClient = createClient(url, publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const { data, error } = await publicClient.auth.signInWithPassword({ email, password });
    if (error || !data.session) return await recordFailure();

    attempts.delete(attemptKey);
    try {
      await admin.rpc('pilot_login_guard', { p_key: attemptKey, p_action: 'clear' });
    } catch {}
    return response({
      session: { access_token: data.session.access_token, refresh_token: data.session.refresh_token },
    });
  } catch {
    return response({ error: 'Giriş şu anda tamamlanamadı. Ayarları kontrol edip tekrar deneyin.' }, 503);
  }
}

function failedLogin(key: string, previous: { count: number; resetAt: number } | undefined, now: number) {
  const current = previous && previous.resetAt > now ? previous : { count: 0, resetAt: now + windowMs };
  current.count += 1;
  attempts.set(key, current);
  return response({ error: 'Kullanıcı adı veya şifre hatalı' }, 401);
}
