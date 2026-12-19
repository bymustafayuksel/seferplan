import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { generateVAPIDKeys, sendNotification, setVapidDetails } from 'web-push';
import { createClient } from '@supabase/supabase-js';
import { accounts, getState } from './local';
import { isInsideStopZone, stopsAwayFromPassenger } from './geo';
import type { Position, State } from './domain';

type StoredSub = {
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

const localDir = path.join(process.cwd(), '.local');
const vapidFile = path.join(localDir, 'vapid.json');
const subsFile = path.join(localDir, 'push-subs.json');
const sentNotifications = new Set<string>();

export function getVapidKeys() {
  const envPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const envPrivate = process.env.VAPID_PRIVATE_KEY;
  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate };
  }
  if (fs.existsSync(vapidFile)) {
    return JSON.parse(fs.readFileSync(vapidFile, 'utf8')) as { publicKey: string; privateKey: string };
  }
  const generated = generateVAPIDKeys();
  fs.mkdirSync(localDir, { recursive: true });
  fs.writeFileSync(vapidFile, JSON.stringify(generated));
  return generated;
}

function configureWebPush() {
  const keys = getVapidKeys();
  setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:bildirim@seferplan.local',
    keys.publicKey,
    keys.privateKey
  );
}

function readLocalSubs(): StoredSub[] {
  if (!fs.existsSync(subsFile)) return [];
  try {
    return JSON.parse(fs.readFileSync(subsFile, 'utf8')) as StoredSub[];
  } catch {
    return [];
  }
}

function writeLocalSubs(subs: StoredSub[]) {
  fs.mkdirSync(localDir, { recursive: true });
  fs.writeFileSync(subsFile, JSON.stringify(subs));
}

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  return createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export async function savePushSubscription(sub: StoredSub) {
  if (process.env.NEXT_PUBLIC_PILOT_MODE === 'demo') {
    const all = readLocalSubs().filter((item) => item.endpoint !== sub.endpoint);
    all.push(sub);
    writeLocalSubs(all);
    return;
  }
  const admin = getServiceClient();
  if (!admin) throw new Error('Sunucu push anahtarı ayarlı değil');
  const { error } = await admin
    .from('push_subscriptions')
    .upsert(sub, { onConflict: 'endpoint' });
  if (error) throw new Error('Bildirim aboneliği kaydedilemedi');
}

export async function removePushSubscription(endpoint: string, userId: string) {
  if (process.env.NEXT_PUBLIC_PILOT_MODE === 'demo') {
    writeLocalSubs(readLocalSubs().filter((s) => !(s.endpoint === endpoint && s.user_id === userId)));
    return;
  }
  const admin = getServiceClient();
  if (!admin) return;
  await admin.from('push_subscriptions').delete().eq('endpoint', endpoint).eq('user_id', userId);
}

export async function notifyApproachingPassengers(tripId: string, pos: Position) {
  try {
    configureWebPush();
    let state: State;
    let subs: StoredSub[] = [];

    if (process.env.NEXT_PUBLIC_PILOT_MODE === 'demo') {
      state = getState(accounts[0]);
      subs = readLocalSubs();
    } else {
      const admin = getServiceClient();
      if (!admin) return;
      const [tripRes, paxRes, empRes, stopRes, rsRes, subRes] = await Promise.all([
        admin.from('trips').select('*').eq('id', tripId).maybeSingle(),
        admin.from('trip_passengers').select('*').eq('trip_id', tripId).eq('not_riding', false),
        admin.from('employees').select('id, profile_id'),
        admin.from('stops').select('*'),
        admin.from('route_stops').select('*'),
        admin.from('push_subscriptions').select('user_id, endpoint, p256dh, auth'),
      ]);
      if (!tripRes.data || !paxRes.data?.length || !subRes.data?.length) return;
      subs = subRes.data as StoredSub[];
      state = {
        profile: { id: 'system', full_name: 'System', role: 'admin' },
        trips: [tripRes.data],
        trip_passengers: paxRes.data,
        employees: (empRes.data ?? []).map((e) => ({ ...e, personnel_no: '', full_name: '', department: '' })),
        stops: stopRes.data ?? [],
        route_stops: rsRes.data ?? [],
        shifts: [],
        work_assignments: [],
        trip_positions: [],
        routes: [],
        vehicles: [],
        drivers: [],
      };
    }

    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip || trip.status !== 'active' || !subs.length) return;

    const orderedStops = state.route_stops
      .filter((rs) => rs.route_id === trip.route_id)
      .sort((a, b) => a.sequence - b.sequence)
      .map((rs) => state.stops.find((s) => s.id === rs.stop_id))
      .filter((s): s is NonNullable<typeof s> => !!s);

    const paxList = state.trip_passengers.filter((p) => p.trip_id === tripId && !p.not_riding);
    for (const p of paxList) {
      const emp = state.employees.find((e) => e.id === p.employee_id);
      if (!emp?.profile_id) continue;
      const targetStop = state.stops.find((s) => s.id === p.stop_id);
      if (!targetStop) continue;

      const dedupKey = `${tripId}:${emp.profile_id}`;
      if (sentNotifications.has(dedupKey)) continue;

      const nearZone = isInsideStopZone(pos, targetStop, 350);
      const stopsAway = stopsAwayFromPassenger(pos, orderedStops, p.stop_id);
      if (!nearZone && (stopsAway === null || stopsAway > 2 || stopsAway < 0)) continue;

      const userSubs = subs.filter((s) => s.user_id === emp.profile_id);
      if (!userSubs.length) continue;

      sentNotifications.add(dedupKey);
      const bodyText = nearZone
        ? `Servisiniz ${targetStop.name} durağına yaklaşıyor.`
        : `Servisiniz ${targetStop.name} durağına ${stopsAway} durak uzakta.`;

      await Promise.allSettled(
        userSubs.map((s) =>
          sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              JSON.stringify({ title: 'SeferPlan · Servis Yaklaşıyor', body: bodyText, url: '/' })
            )
            .catch(async (err: { statusCode?: number }) => {
              if (err?.statusCode === 404 || err?.statusCode === 410) {
                await removePushSubscription(s.endpoint, s.user_id);
              }
            })
        )
      );
    }
  } catch {
    // Non-blocking background notification
  }
}

export async function notifyBoardingEvent(
  tripId: string,
  employeeId: string,
  status: 'waiting' | 'boarded' | 'dropped' | 'absent'
) {
  if (status !== 'boarded' && status !== 'dropped') return;
  try {
    configureWebPush();
    let profileId: string | null = null;
    let studentName = 'Öğrenciniz';
    let subs: StoredSub[] = [];

    if (process.env.NEXT_PUBLIC_PILOT_MODE === 'demo') {
      const state = getState(accounts[0]);
      const emp = state.employees.find((e) => e.id === employeeId);
      profileId = emp?.profile_id ?? null;
      if (emp?.full_name) studentName = emp.full_name;
      subs = readLocalSubs();
    } else {
      const admin = getServiceClient();
      if (!admin) return;
      const { data: emp } = await admin
        .from('employees')
        .select('profile_id, full_name')
        .eq('id', employeeId)
        .maybeSingle();
      profileId = emp?.profile_id ?? null;
      if (emp?.full_name) studentName = emp.full_name;
      if (!profileId) return;
      const { data: subRows } = await admin
        .from('push_subscriptions')
        .select('user_id, endpoint, p256dh, auth')
        .eq('user_id', profileId);
      subs = (subRows ?? []) as StoredSub[];
    }

    if (!profileId || !subs.length) return;
    const userSubs = subs.filter((s) => s.user_id === profileId);
    if (!userSubs.length) return;

    const timeText = new Date().toLocaleTimeString('tr-TR', {
      timeZone: 'Europe/Istanbul',
      hour: '2-digit',
      minute: '2-digit',
    });
    const title = status === 'boarded' ? 'SeferPlan · Servise Bindi' : 'SeferPlan · Güvenle İndirildi';
    const body =
      status === 'boarded'
        ? `${studentName} servise bindi (${timeText}).`
        : `${studentName} güvenle indirildi (${timeText}).`;

    await Promise.allSettled(
      userSubs.map((s) =>
        sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title, body, url: '/', tag: `boarding:${tripId}:${employeeId}` })
        ).catch(async (err: { statusCode?: number }) => {
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await removePushSubscription(s.endpoint, s.user_id);
          }
        })
      )
    );
  } catch {
    // Non-blocking
  }
}
