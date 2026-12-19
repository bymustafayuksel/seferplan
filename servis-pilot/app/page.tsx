'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  Bell,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  Edit3,
  FileText,
  Gauge,
  LogOut,
  MapPin,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  Trash2,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import AdminManagement, { type AdminFocusRequest, type AdminProfileRow } from '@/components/AdminManagement';
import PasswordSettings from '@/components/PasswordSettings';
import AdminCloseTrip from '@/components/AdminCloseTrip';
import AdminPlanTrip from '@/components/AdminPlanTrip';
import AdminTripCosts from '@/components/AdminTripCosts';
import AdminExcelImport from '@/components/AdminExcelImport';
import { requestJson, HttpError } from '@/lib/http';
import { today, estimate, type State, type Action } from '@/lib/domain';
import { sectorLabels } from '@/lib/labels';
import { pilotReadiness } from '@/lib/readiness';
import { stopsAwayFromPassenger, summarizeStopsForDriver } from '@/lib/geo';

const LiveMap = dynamic(() => import('@/components/LiveMap'), {
  ssr: false,
  loading: () => <div className="map loading">Harita hazırlanıyor…</div>,
});

const demo = process.env.NEXT_PUBLIC_PILOT_MODE === 'demo';
let client: SupabaseClient | null = null;

function auth() {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      throw new Error('Supabase ayarları eksik. .env.local dosyasını kurulum kılavuzuna göre doldurun.');
    }
    client = createClient(url, key);
  }
  return client;
}

async function sessionWithTimeout() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      auth().auth.getSession(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Oturum kontrolü zaman aşımına uğradı. Bağlantıyı kontrol edip yeniden giriş yapın.')),
          10000
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const statusText = {
  planned: 'Hareket bekleniyor',
  active: 'Sefer devam ediyor',
  ended: 'Tamamlandı',
};

const roleBadge = {
  admin: 'İK',
  driver: 'Şoför',
  employee: 'Çalışan',
};

type TabId = 'live' | 'plan' | 'cost' | 'records' | 'passengers' | 'notice';

function TabGlyph({ id }: { id: TabId }) {
  if (id === 'live') return <MapPin size={16} strokeWidth={2.1} aria-hidden="true" />;
  if (id === 'plan') return <CalendarPlus size={16} strokeWidth={2.1} aria-hidden="true" />;
  if (id === 'cost') return <Gauge size={16} strokeWidth={2.1} aria-hidden="true" />;
  if (id === 'records') return <FileText size={16} strokeWidth={2.1} aria-hidden="true" />;
  if (id === 'passengers') return <Users size={16} strokeWidth={2.1} aria-hidden="true" />;
  if (id === 'notice') return <Bell size={16} strokeWidth={2.1} aria-hidden="true" />;
  return null;
}

export default function Page() {
  const [state, setState] = useState<State | null>(null);
  const [adminProfiles, setAdminProfiles] = useState<AdminProfileRow[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [splashMinDone, setSplashMinDone] = useState(false);
  const [splashLeaving, setSplashLeaving] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setSplashMinDone(true), 1600);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!ready || !splashMinDone) return;
    setSplashLeaving(true);
    const t = window.setTimeout(() => setShowSplash(false), 360);
    return () => window.clearTimeout(t);
  }, [ready, splashMinDone]);
  const [selection, setSelection] = useState('');
  const [sharing, setSharing] = useState(false);
  const [visible, setVisible] = useState(true);
  const [clock, setClock] = useState(Date.now());
  const [gps, setGps] = useState('Konum paylaşımı kapalı');
  const [consent, setConsent] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // True single-page tab state (zero page jump)
  const [activeTab, setActiveTab] = useState<TabId>('live');
  const [accountOpen, setAccountOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [adminFocus, setAdminFocus] = useState<AdminFocusRequest | null>(null);

  // Plan tab inline drawers
  const [planDrawer, setPlanDrawer] = useState<'new' | 'copy' | 'edit' | 'excel' | null>(null);
  const [closeDrawerOpen, setCloseDrawerOpen] = useState(false);
  const [vehicleChecked, setVehicleChecked] = useState(false);
  const [pushStatus, setPushStatus] = useState<'idle' | 'enabled' | 'unsupported'>('idle');

  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  useEffect(() => {
    try {
      const saved = localStorage.getItem('servisim-theme');
      if (saved === 'dark') {
        setTheme('dark');
        document.documentElement.dataset.theme = 'dark';
      } else {
        document.documentElement.dataset.theme = 'light';
      }
    } catch {}
  }, []);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('servisim-theme', next);
    } catch {}
  }

  const [connection, setConnection] = useState<'online' | 'offline' | 'retrying'>('online');
  const [employee, setEmployee] = useState('');
  const [stopId, setStopId] = useState('');
  const [shift, setShift] = useState('');
  const [pickup, setPickup] = useState('');
  const [date, setDate] = useState(today());
  const [copySourceId, setCopySourceId] = useState('');
  const [copyDate, setCopyDate] = useState(today());

  const requestId = useRef(0);
  const lastSent = useRef(0);
  const watch = useRef<number | null>(null);
  const alive = useRef(true);
  const inflight = useRef(false);
  const mutationRunning = useRef(false);
  const epoch = useRef(0);
  const applied = useRef(0);
  const hasState = useRef(false);
  const scheduleRequests = useRef(new Map<string, string>());

  const stopWatch = useCallback(() => {
    if (watch.current !== null) {
      navigator.geolocation?.clearWatch(watch.current);
      watch.current = null;
    }
  }, []);

  const clearSession = useCallback(
    (reason?: string) => {
      stopWatch();
      epoch.current++;
      hasState.current = false;
      setSharing(false);
      setGps('Konum paylaşımı kapalı');
      setState(null);
      setAdminProfiles([]);
      setSelection('');
      setConsent(false);
      setPassword('');
      setMessage('');
      setAccountOpen(false);
      setPlanDrawer(null);
      setCloseDrawerOpen(false);
      setActiveTab('live');
      setError(reason || '');
    },
    [stopWatch]
  );

  const expired = useCallback(() => {
    const show = hasState.current;
    clearSession(show ? 'Oturum sona erdi. Konum paylaşımı durduruldu; tekrar giriş yapın.' : undefined);
    if (!demo) void auth().auth.signOut({ scope: 'local' });
  }, [clearSession]);

  const call = useCallback(
    async (body?: Action | Record<string, unknown>, quiet = false) => {
      const id = ++requestId.current;
      const generation = epoch.current;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (!demo) {
        const { data } = await sessionWithTimeout();
        if (!data.session) {
          expired();
          throw new HttpError('Giriş yapın', 401);
        }
        headers.Authorization = `Bearer ${data.session.access_token}`;
      }
      if (generation !== epoch.current) throw new HttpError('Oturum değişti', 401);
      let data;
      try {
        data = await requestJson(
          '/api/pilot',
          { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined },
          expired
        );
      } catch (e) {
        if (!(e instanceof HttpError) || e.status === 0 || e.status >= 500) {
          setConnection(navigator.onLine ? 'retrying' : 'offline');
        }
        throw e;
      }
      if (generation !== epoch.current) throw new HttpError('Oturum değişti', 401);
      setConnection('online');
      if (data.profile && alive.current && id > applied.current) {
        applied.current = id;
        hasState.current = true;
        setState(data);
      }
      if (data.refresh_pending && id > applied.current) applied.current = id;
      if (!quiet) setError('');
      return data as State;
    },
    [expired]
  );

  useEffect(() => {
    alive.current = true;
    call(undefined, true)
      .catch((e) => {
        if (!String(e.message).includes('Giriş yapın')) setError(e.message);
      })
      .finally(() => setReady(true));
    return () => {
      alive.current = false;
      stopWatch();
    };
  }, [call, stopWatch]);

  useEffect(() => {
    if (!state) return;
    let pending = false;
    const timer = setInterval(() => {
      if (pending || mutationRunning.current) return;
      pending = true;
      call(undefined, true)
        .catch((e) => {
          if (!(e instanceof HttpError) || (e.status >= 400 && e.status < 500 && e.status !== 401)) {
            setError(e.message);
          }
        })
        .finally(() => {
          pending = false;
        });
    }, 5000);
    return () => clearInterval(timer);
  }, [!!state, call]);

  // Load admin profiles once so the smart top guide bar works on every tab
  useEffect(() => {
    if (demo || state?.profile.role !== 'admin') return;
    let active = true;
    (async () => {
      try {
        const { data } = await sessionWithTimeout();
        if (!data.session) return;
        const res = await requestJson(
          '/api/admin',
          { method: 'GET', headers: { Authorization: `Bearer ${data.session.access_token}` } },
          expired
        );
        if (active && Array.isArray(res.profiles)) setAdminProfiles(res.profiles);
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, [state?.profile.id, state?.profile.role, expired]);

  useEffect(() => {
    if (demo) return;
    const { data } = auth().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        clearSession(hasState.current ? 'Oturum kapandı. Konum paylaşımı durduruldu.' : undefined);
      }
    });
    return () => data.subscription.unsubscribe();
  }, [clearSession]);

  useEffect(() => {
    const offline = () => {
      setConnection('offline');
      stopWatch();
    };
    const online = () => {
      setConnection('retrying');
      call(undefined, true).catch(() => {});
    };
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    if (!navigator.onLine) offline();
    return () => {
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
    };
  }, [call, stopWatch]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    const visibility = () => {
      setVisible(!document.hidden);
      if (document.hidden) {
        stopWatch();
        setGps('Sekme arka planda · paylaşım duraklatıldı');
      }
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [stopWatch]);

  useEffect(() => {
    if (!accountOpen && !setupOpen) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setAccountOpen(false);
        setSetupOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [accountOpen, setupOpen]);

  const day = today(new Date(clock));
  const oldActiveTrips = state?.trips.filter((t) => t.status === 'active' && t.service_date < day) ?? [];
  const trips =
    state?.trips
      .filter((t) => state.profile.role === 'admin' || t.service_date === day || t.status === 'active')
      .sort((a, b) => b.service_date.localeCompare(a.service_date)) ?? [];

  const trip =
    trips.find((t) => t.id === selection) ??
    (state?.profile.role === 'admin'
      ? trips.find((t) => t.status === 'active') ?? trips.find((t) => t.status === 'planned')
      : undefined) ??
    trips[0];

  const mine = state?.employees.find((e) => e.profile_id === state.profile.id);
  const passenger = state?.trip_passengers.find(
    (a) => a.trip_id === trip?.id && (state.profile.role !== 'employee' || a.employee_id === mine?.id)
  );
  const stop = state?.stops.find((s) => s.id === passenger?.stop_id);
  const pos = state?.trip_positions.find((p) => p.trip_id === trip?.id);
  const eta = estimate(pos, stop, trip?.status === 'active', clock);
  const position = trip?.status === 'active' && pos && clock - Date.parse(pos.recorded_at) < 45000 ? pos : undefined;

  const orderedTripStops =
    trip && state
      ? state.route_stops
          .filter((rs) => rs.route_id === trip.route_id)
          .sort((a, b) => a.sequence - b.sequence)
          .map((rs) => state.stops.find((s) => s.id === rs.stop_id))
          .filter((s): s is NonNullable<typeof s> => !!s)
      : [];
  const stopsAway = stop ? stopsAwayFromPassenger(position, orderedTripStops, stop.id) : null;
  const driverStopSummary =
    state && trip && state.profile.role === 'driver'
      ? summarizeStopsForDriver(state.route_stops, state.stops, state.trip_passengers, trip.id, trip.route_id, position)
      : [];
  const nextBoardingStop = driverStopSummary.find((s) => s.boardingCount > 0) ?? driverStopSummary[0];

  const daily = state?.work_assignments.find((a) => a.employee_id === mine?.id && a.work_date === day);
  const myShift = state?.shifts.find((s) => s.id === daily?.shift_id);
  const isWhiteCollar = myShift?.starts_at.slice(0, 5) === '09:00' && myShift.ends_at.slice(0, 5) === '17:00';
  const whatsappUrl = 'https://wa.me/?text=' + encodeURIComponent('Bu serviste yokum.');
  const vehicle = state?.vehicles.find((v) => v.id === trip?.vehicle_id);
  const L = sectorLabels(state?.company?.sector_mode);
  const boardingLabel = (p: State['trip_passengers'][number] | undefined) => {
    if (!p) return 'Bekleniyor';
    if (p.boarding_status === 'boarded') return 'Serviste ✓';
    if (p.boarding_status === 'dropped') return 'İndirildi ✓';
    if (p.not_riding || p.boarding_status === 'absent') return 'Binmeyecek';
    return 'Bekleniyor';
  };

  const tabs: { id: TabId; label: string; short: string }[] = useMemo(() => {
    if (!state) return [];
    if (state.profile.role === 'admin') {
      return [
        { id: 'live', label: 'Canlı Takip', short: 'Canlı' },
        { id: 'plan', label: 'Sefer & Yolcular', short: 'Plan' },
        { id: 'cost', label: 'Km & Hakediş', short: 'Hakediş' },
        ...(!demo ? [{ id: 'records' as const, label: 'Tanımlar', short: 'Tanımlar' }] : []),
      ];
    }
    if (state.profile.role === 'driver') {
      return [
        { id: 'live', label: 'Sefer & GPS', short: 'Sefer' },
        { id: 'passengers', label: 'Yolcular', short: 'Yolcular' },
      ];
    }
    return [
      { id: 'live', label: 'Servisim', short: 'Servisim' },
      { id: 'notice', label: 'Binme Tercihim', short: 'Tercihim' },
    ];
  }, [state?.profile.role]);

  const currentTab: TabId = tabs.some((t) => t.id === activeTab) ? activeTab : 'live';

  const readiness = useMemo(() => {
    if (!state || state.profile.role !== 'admin') return null;
    const mappedProfiles = adminProfiles.length
      ? adminProfiles.map((p) => ({ id: p.id, full_name: p.full_name, role: p.role }))
      : [state.profile, ...state.drivers];
    return pilotReadiness(state, mappedProfiles, day);
  }, [state, adminProfiles, day]);

  const setupSteps = readiness ? readiness.steps.slice(0, 6) : [];
  const setupDoneCount = setupSteps.filter((s) => s.done).length;
  const setupIncomplete = !!readiness && setupDoneCount < setupSteps.length;

  function jumpToStep(stepKey: string) {
    if (stepKey === 'schedule') {
      setActiveTab('plan');
      setPlanDrawer('new');
      return;
    }
    if (stepKey === 'assignments') {
      const todayPlanned = state?.trips.find((t) => t.service_date === day && t.status === 'planned');
      if (todayPlanned) setSelection(todayPlanned.id);
      setActiveTab('plan');
      setPlanDrawer(null);
      return;
    }
    if (demo) return;
    setActiveTab('records');
    const nonce = Date.now();
    if (stepKey === 'stop') setAdminFocus({ group: 'routes', openForm: 'stop', nonce });
    else if (stepKey === 'route_stop')
      setAdminFocus({ group: 'routes', openForm: state?.routes.length ? 'route_stop' : 'route', nonce });
    else if (stepKey === 'vehicle') setAdminFocus({ group: 'vehicle', openForm: 'vehicle', nonce });
    else if (stepKey === 'shift') setAdminFocus({ group: 'shift', openForm: 'shift', nonce });
    else setAdminFocus({ group: 'team', openForm: 'user', nonce });
  }

  useEffect(() => {
    stopWatch();
    if (!sharing || !visible || connection === 'offline' || state?.profile.role !== 'driver' || trip?.status !== 'active')
      return;
    if (!window.isSecureContext || !navigator.geolocation) {
      setGps('Konum için HTTPS ve desteklenen tarayıcı gerekir');
      setSharing(false);
      return;
    }
    lastSent.current = 0;
    const tripId = trip.id;
    const generation = epoch.current;
    watch.current = navigator.geolocation.watchPosition(
      async (p) => {
        if (generation !== epoch.current || !alive.current) return;
        const accuracy = p.coords.accuracy;
        if (!Number.isFinite(accuracy) || accuracy > 100) {
          setGps(
            Number.isFinite(accuracy)
              ? `GPS doğruluğu ±${Math.round(accuracy)} m; güvenilir konum bekleniyor.`
              : 'GPS doğruluğu bilinmiyor; konum paylaşılmadı.'
          );
          return;
        }
        if (inflight.current || Date.now() - lastSent.current < 10000) return;
        inflight.current = true;
        lastSent.current = Date.now();
        try {
          await call(
            {
              type: 'position',
              trip_id: tripId,
              latitude: p.coords.latitude,
              longitude: p.coords.longitude,
              accuracy: p.coords.accuracy,
              speed: p.coords.speed,
              recorded_at: new Date(p.timestamp).toISOString(),
            },
            true
          );
          setGps(`Son paylaşım ${new Date().toLocaleTimeString('tr-TR')} · ±${Math.round(p.coords.accuracy)} m`);
        } catch (e) {
          setGps(`Konum gönderilemedi: ${(e as Error).message}`);
        } finally {
          inflight.current = false;
        }
      },
      (e) => {
        setGps(e.code === 1 ? 'Konum izni reddedildi. Tarayıcı ayarlarından izin verip tekrar açın.' : `GPS alınamadı: ${e.message}`);
        if (e.code === 1) {
          stopWatch();
          setSharing(false);
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
    setGps('GPS bekleniyor…');
    return stopWatch;
  }, [sharing, visible, connection === 'offline', state?.profile.role, trip?.id, trip?.status, call, stopWatch]);

  async function mutate(a: Action, onSuccess?: (result: State & { refresh_pending?: boolean }) => void) {
    if (mutationRunning.current) return false;
    if (!navigator.onLine) {
      setError('İnternet bağlantısı yok. İşlem gönderilmedi.');
      return false;
    }
    mutationRunning.current = true;
    setBusy(true);
    setMessage('');
    const fingerprint = JSON.stringify(a);
    const storageKey = 'pilot.schedule:' + state?.profile.id + ':' + fingerprint;
    const forget = () => {
      scheduleRequests.current.delete(fingerprint);
      try {
        sessionStorage.removeItem(storageKey);
      } catch {}
    };
    if (a.type === 'schedule') {
      let pending = scheduleRequests.current.get(fingerprint);
      try {
        pending = pending || sessionStorage.getItem(storageKey) || undefined;
      } catch {}
      if (!pending) pending = crypto.randomUUID();
      scheduleRequests.current.set(fingerprint, pending);
      try {
        sessionStorage.setItem(storageKey, pending);
      } catch {}
      a = { ...a, request_id: pending };
    }
    try {
      const result = (await call(a)) as State & { refresh_pending?: boolean };
      forget();
      setMessage(result.refresh_pending ? 'Kaydedildi. Liste yenilenmesi bekleniyor.' : 'Kaydedildi.');
      onSuccess?.(result);
      return true;
    } catch (e) {
      if (e instanceof HttpError && !e.uncertain && e.status > 0) forget();
      if (!(e instanceof HttpError) || e.status !== 401) setError((e as Error).message);
      return false;
    } finally {
      mutationRunning.current = false;
      setBusy(false);
    }
  }

  async function copyTripWithPassengers(e: React.FormEvent) {
    e.preventDefault();
    if (!state || mutationRunning.current) return;
    const source = state.trips.find((t) => t.id === (copySourceId || state.trips[0]?.id));
    if (!source) {
      setError('Kopyalanacak kaynak sefer bulunamadı.');
      return;
    }
    const previousIds = new Set(state.trips.map((t) => t.id));
    let createdId = '';
    const ok = await mutate(
      {
        type: 'schedule',
        date: copyDate,
        route_id: source.route_id,
        vehicle_id: source.vehicle_id,
        driver_id: source.driver_id,
      },
      (updated) => {
        const created = updated.trips?.find(
          (t) => !previousIds.has(t.id) && t.service_date === copyDate && t.status === 'planned'
        );
        if (created) createdId = created.id;
      }
    );
    if (!ok || !createdId) return;

    const sourcePassengers = state.trip_passengers.filter((p) => p.trip_id === source.id);
    const defaultShiftId = state.shifts[0]?.id ?? '';
    for (const p of sourcePassengers) {
      const empShift =
        state.work_assignments.find((w) => w.employee_id === p.employee_id && w.work_date === source.service_date)
          ?.shift_id ?? defaultShiftId;
      if (!empShift) continue;
      await mutate({
        type: 'assign',
        trip_id: createdId,
        employee_id: p.employee_id,
        stop_id: p.stop_id,
        shift_id: empShift,
        pickup_time: p.pickup_time?.slice(0, 5) ?? '',
      });
    }
    setSelection(createdId);
    setPlanDrawer(null);
    setMessage(`Sefer ve ${sourcePassengers.length} yolcu ${copyDate} tarihine kopyalandı.`);
  }

  async function enablePushNotifications() {
    try {
      if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
        setPushStatus('unsupported');
        setError('Bu tarayıcı push bildirimini desteklemiyor.');
        return;
      }
      setBusy(true);
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setError('Bildirim izni verilmedi.');
        return;
      }
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const keyRes = await fetch('/api/push');
      const { publicKey } = (await keyRes.json()) as { publicKey: string };
      const pad = '='.repeat((4 - (publicKey.length % 4)) % 4);
      const base64 = (publicKey + pad).replace(/-/g, '+').replace(/_/g, '/');
      const raw = atob(base64);
      const applicationServerKey = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) applicationServerKey[i] = raw.charCodeAt(i);

      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (!demo) {
        const { data } = await sessionWithTimeout();
        if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
      }
      const saveRes = await fetch('/api/push', {
        method: 'POST',
        headers,
        body: JSON.stringify(sub.toJSON()),
      });
      if (!saveRes.ok) throw new Error('Bildirim aboneliği kaydedilemedi.');
      setPushStatus('enabled');
      setMessage('Yaklaşma bildirimi açıldı. Servis 2 durak yaklaşınca haber vereceğiz.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function downloadHakedisExcel() {
    try {
      setBusy(true);
      const headers: Record<string, string> = {};
      if (!demo) {
        const { data } = await sessionWithTimeout();
        if (!data.session) {
          expired();
          return;
        }
        headers.Authorization = `Bearer ${data.session.access_token}`;
      }
      const res = await fetch('/api/hakedis', { headers });
      if (!res.ok) throw new Error('Excel raporu indirilemedi.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `seferplan-hakedis-${day}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setMessage('Excel mutabakat raporu indirildi.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function login(account?: string) {
    setBusy(true);
    try {
      if (demo) await call({ type: 'login', account });
      else {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
          cache: 'no-store',
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || 'Giriş yapılamadı');
        const { error } = await auth().auth.setSession(result.session);
        if (error) throw error;
        await call();
      }
      setPassword('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    clearSession();
    try {
      if (demo) await call({ type: 'logout' });
      else await auth().auth.signOut({ scope: 'local' });
    } catch {
      setError('Yerel ekran kapatıldı. Çıkış isteği doğrulanamadı.');
    }
  }

  async function changePassword(current: string, next: string) {
    if (next.length < 6 || next.length > 128 || next === current)
      throw new Error('Yeni şifre farklı ve 6–128 karakter olmalı.');
    const { data, error } = await auth().auth.getUser();
    if (error || !data.user?.email) throw new Error('Hesabına yeniden giriş yap.');
    const verified = await auth().auth.signInWithPassword({ email: data.user.email, password: current });
    if (verified.error) throw new Error('Mevcut şifre doğrulanamadı.');
    const updated = await auth().auth.updateUser({ password: next, current_password: current });
    if (updated.error) throw new Error('Şifre değiştirilemedi. Yeni şifreni kontrol edip tekrar dene.');
  }

  function shareAbsence() {
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    setMessage('WhatsApp açıldı; grubu seçip mesajı gönderin.');
    if (trip && !passenger?.not_riding) void mutate({ type: 'optout', trip_id: trip.id, not_riding: true });
  }

  const changeTrip = (id: string) => {
    stopWatch();
    setSharing(false);
    setSelection(id);
    setCloseDrawerOpen(false);
    setMessage('');
  };

  const markSrc = theme === 'light' ? '/seferplan-mark-light.svg' : '/seferplan-mark-dark.svg';
  const tripPassengers = state && trip ? state.trip_passengers.filter((a) => a.trip_id === trip.id) : [];
  const ridingCount = tripPassengers.filter((a) => !a.not_riding).length;

  function formatTripOption(t: State['trips'][number]) {
    const rName = state?.routes.find((r) => r.id === t.route_id)?.name ?? 'Hat';
    const vPlate = state?.vehicles.find((v) => v.id === t.vehicle_id)?.plate ?? '';
    return `${t.service_date.split('-').reverse().join('.')} · ${rName}${vPlate ? ` (${vPlate})` : ''} · ${statusText[t.status]}`;
  }

  return (
    <div className="shell">
      {/* Unified Compact Header: Logo + In-Place Capsule Tabs + Theme & User Menu */}
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon">
            <img src={markSrc} alt="" />
          </span>
          <span className="brand-name">
            Sefer<span className="brand-accent">Plan</span>
          </span>
        </div>

        {state && (
          <nav className="topbar-tabs" aria-label="Çalışma bölümleri">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                className={currentTab === item.id ? 'topbar-tab active' : 'topbar-tab'}
                aria-current={currentTab === item.id ? 'page' : undefined}
                onClick={() => setActiveTab(item.id)}
              >
                <TabGlyph id={item.id} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        )}

        <div className="top-right">
          {!state && (
            <span className="date">
              {new Intl.DateTimeFormat('tr-TR', {
                timeZone: 'Europe/Istanbul',
                day: 'numeric',
                month: 'long',
                weekday: 'long',
              }).format(new Date(clock))}
            </span>
          )}
          {state && state.profile.role === 'admin' && setupIncomplete && (
            <button
              type="button"
              className="setup-pill"
              aria-expanded={setupOpen}
              onClick={() => setSetupOpen(!setupOpen)}
            >
              Kurulum {setupDoneCount}/{setupSteps.length}
            </button>
          )}
          <button
            className="theme-toggle"
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
            title={theme === 'dark' ? 'Açık tema' : 'Koyu tema'}
          >
            {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          {state && (
            <button
              type="button"
              className="profile-chip"
              aria-expanded={accountOpen}
              onClick={() => setAccountOpen(!accountOpen)}
            >
              <UserCircle size={17} aria-hidden="true" />
              <span className="profile-chip-name">{state.profile.full_name.split(' ')[0]}</span>
              <small>{L.mode === 'school' ? `${state.company?.name ?? 'Okul'} · Okul` : roleBadge[state.profile.role]}</small>
              <ChevronDown size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {/* Compact Account Modal / Popover */}
      {state && accountOpen && (
        <div
          className="account-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Hesap menüsü"
          onMouseDown={(ev) => {
            if (ev.target === ev.currentTarget) setAccountOpen(false);
          }}
        >
          <div className="account-modal card">
            <div className="account-modal-head">
              <div>
                <span className="eyebrow">{roleBadge[state.profile.role]} HESABI</span>
                <h2>{state.profile.full_name}</h2>
                <small className="muted-hint">
                  {new Intl.DateTimeFormat('tr-TR', {
                    timeZone: 'Europe/Istanbul',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                    weekday: 'long',
                  }).format(new Date(clock))}
                </small>
              </div>
              <button
                type="button"
                className="icon-close"
                aria-label="Hesap penceresini kapat"
                onClick={() => setAccountOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            {!demo && <PasswordSettings update={changePassword} />}
            <div className="account-modal-foot">
              <button type="button" className="danger" onClick={logout}>
                <LogOut size={15} aria-hidden="true" /> Çıkış Yap
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiet Setup Checklist Modal (only rendered when 1+ of the 6 core setup steps is missing) */}
      {state && state.profile.role === 'admin' && setupIncomplete && setupOpen && (
        <div
          className="account-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="İlk kurulum adımları"
          onMouseDown={(ev) => {
            if (ev.target === ev.currentTarget) setSetupOpen(false);
          }}
        >
          <div className="account-modal card">
            <div className="account-modal-head">
              <div>
                <span className="eyebrow">İLK KURULUM · {setupDoneCount}/{setupSteps.length}</span>
                <h2>Temel tanımları tamamla</h2>
                <small className="muted-hint">
                  Bu 6 temel tanım tamamlandığında kurulum göstergesi otomatik kapanır.
                </small>
              </div>
              <button
                type="button"
                className="icon-close"
                aria-label="Kurulum penceresini kapat"
                onClick={() => setSetupOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="setup-progress-track" aria-hidden="true">
              <div
                className="setup-progress-fill"
                style={{ width: `${Math.round((setupDoneCount / setupSteps.length) * 100)}%` }}
              />
            </div>
            <div className="setup-checklist">
              {setupSteps.map((step, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={step.done ? 'setup-row done' : 'setup-row'}
                  onClick={() => {
                    jumpToStep(step.key);
                    setSetupOpen(false);
                  }}
                >
                  <span className="setup-mark">{step.done ? '✓' : '○'}</span>
                  <span className="setup-text">{step.label}</span>
                  {!step.done && <span className="setup-go">Tamamla →</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <main className="compact-main">
        {demo && (
          <div className="demo-banner">
            Yerel gösterim · kişi, araç ve duraklar örnektir. Gerçek fabrika verisi değildir.
          </div>
        )}
        {connection !== 'online' && (
          <div className="connection-banner" role="status">
            {connection === 'offline'
              ? 'İnternet bağlantısı yok. Konum paylaşımı duraklatıldı; bilgiler güncel olmayabilir.'
              : 'Sunucu bağlantısı kontrol ediliyor. Bilgiler güncel olmayabilir.'}
          </div>
        )}
        {error && (
          <div className="alert compact-alert" role="alert">
            <span>{error}</span>
            <button onClick={() => setError('')} aria-label="Uyarıyı kapat">
              ×
            </button>
          </div>
        )}
        {state && busy && (
          <div className="action-progress" role="status">
            <span className="loading-orb" aria-hidden="true" /> İşlem yapılıyor…
          </div>
        )}

        {showSplash ? (
          <div className={`radar-splash${splashLeaving ? ' is-leaving' : ''}`} role="status" aria-live="polite">
            <div className="radar-splash-inner">
              <div className="radar-loading" aria-hidden="true">
                <span className="radar-ring radar-ring-1" />
                <span className="radar-ring radar-ring-2" />
                <span className="radar-sweep" />
                <img src={markSrc} alt="" className="radar-logo" width={64} height={64} />
              </div>
              <h2 className="radar-splash-title">SeferPlan</h2>
              <div className="radar-splash-sub">KURUMSAL SERVİS VE VARDİYA YÖNETİMİ</div>
              <p className="radar-splash-note">Sefer ve hesap bilgileri kontrol ediliyor…</p>
            </div>
          </div>
        ) : null}

        {!state && ready ? (
          <section className="login">
            <div className="eyebrow">KURUMSAL SERVİS VE VARDİYA YÖNETİMİ</div>
            <h1>
              Servisin nerede,
              <br />
              <em>artık belli.</em>
            </h1>
            <p>
              Bugünkü vardiyanı gör, durağını kontrol et,
              <br />
              servisini yola çıktığında takip et.
            </p>
            <div className="login-box">
              <h2>{demo ? 'SeferPlan’ı keşfet' : 'Hesabına giriş yap'}</h2>
              {demo ? (
                <>
                  <p>Bir demo hesabıyla akışı test et.</p>
                  <div className="demo-logins">
                    {[
                      ['employee', 'Çalışan', 'Vardiyam ve servisim'],
                      ['driver', 'Şoför', 'Sefer ve konum paylaşımı'],
                      ['admin', 'İK / Yönetici', 'Seferler ve atamalar'],
                    ].map(([id, title, sub]) => (
                      <button disabled={busy || !ready} key={id} onClick={() => login(id)}>
                        <span>
                          {title}
                          <small>{sub}</small>
                        </span>
                        <b>↗</b>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    login();
                  }}
                >
                  <label>
                    Kullanıcı adı
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      minLength={3}
                      maxLength={32}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </label>
                  <label>
                    Şifre
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                  <button className="primary" disabled={busy}>
                    Giriş yap →
                  </button>
                </form>
              )}
            </div>
            <p className="privacy">
              <ShieldCheck size={14} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} aria-hidden="true" />
              Çalışan konumu alınmaz. Yalnızca aktif seferdeki araç paylaşılır.
            </p>
          </section>
        ) : state ? (
          <>
            {/* =========================================================
                VIEW 1: CANLI TAKİP (live) — Compact, Viewport-Fit
            ========================================================= */}
            {currentTab === 'live' && (
              <div key={currentTab} className="tab-stage">
                {/* Single-row compact KPI & selector bar */}
                <div className="context-strip">
                  {state.profile.role === 'admin' && (
                    <>
                      <div className="kpi-pills">
                        <span className="kpi-pill">
                          Bugün: <strong>{state.trips.filter((t) => t.service_date === day).length}</strong> sefer
                        </span>
                        <span className="kpi-pill">
                          Aktif: <strong>{state.trips.filter((t) => t.status === 'active').length}</strong>
                        </span>
                        {trip && (
                          <span className="kpi-pill">
                            Doluluk: <strong>{ridingCount} / {vehicle?.capacity ?? '—'}</strong> koltuk
                          </span>
                        )}
                      </div>
                      <div className="context-right">
                        {trips.length > 1 && (
                          <select
                            aria-label="İncelenen sefer"
                            className="compact-select"
                            value={trip?.id ?? ''}
                            onChange={(e) => changeTrip(e.target.value)}
                          >
                            {trips.map((t) => (
                              <option key={t.id} value={t.id}>
                                {formatTripOption(t)}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          className="secondary compact-btn"
                          onClick={() => {
                            setActiveTab('plan');
                            if (!trip) setPlanDrawer('new');
                          }}
                        >
                          <CalendarPlus size={15} /> {trip ? 'Sefer & Yolcular' : 'Yeni Sefer Planla'}
                        </button>
                      </div>
                    </>
                  )}

                  {state.profile.role === 'employee' && (
                    <div className="kpi-pills">
                      <span className="kpi-pill">
                        {L.shiftNoun}:{' '}
                        <strong>
                          {myShift ? `${myShift.starts_at.slice(0, 5)}–${myShift.ends_at.slice(0, 5)}` : 'Bekleniyor'}
                        </strong>
                      </span>
                      <span className="kpi-pill">
                        Servis: <strong>{vehicle ? `${vehicle.label} (${vehicle.plate})` : 'Atama yok'}</strong>
                      </span>
                      <span className="kpi-pill">
                        Durak:{' '}
                        <strong>
                          {stop?.name ?? 'Atanmadı'}
                          {passenger?.pickup_time ? ` · ${passenger.pickup_time.slice(0, 5)}` : ''}
                        </strong>
                      </span>
                      {L.mode === 'school' && passenger && (
                        <span className="kpi-pill">
                          Durum: <strong>{boardingLabel(passenger)}</strong>
                        </span>
                      )}
                    </div>
                  )}

                  {state.profile.role === 'driver' && (
                    <div className="kpi-pills">
                      <span className="kpi-pill">
                        Araç: <strong>{vehicle ? `${vehicle.label} · ${vehicle.plate}` : 'Atama bekleniyor'}</strong>
                      </span>
                      {trip && (
                        <span className="kpi-pill">
                          Binecek Yolcu: <strong>{ridingCount}</strong> kişi
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {state.profile.role === 'admin' && oldActiveTrips.length > 0 && (
                  <div className="stale-trip-alert" role="status">
                    <div>
                      <strong>Geçmiş tarihten {oldActiveTrips.length} açık sefer bulunuyor.</strong>
                      <p>
                        İlk açık sefer: {oldActiveTrips[0].service_date.split('-').reverse().join('.')}. Gerçekte sona erdiğini doğrulamadan kapatmayın.
                      </p>
                    </div>
                    {trip?.id !== oldActiveTrips[0].id ? (
                      <button type="button" className="secondary compact-btn" onClick={() => changeTrip(oldActiveTrips[0].id)}>
                        Seferi İncele
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="danger compact-btn"
                        onClick={() => setCloseDrawerOpen(!closeDrawerOpen)}
                      >
                        {closeDrawerOpen ? 'Formu Kapat' : 'Gerekçeyle Kapat'}
                      </button>
                    )}
                  </div>
                )}

                {!demo && state.profile.role === 'admin' && trip?.status === 'active' && closeDrawerOpen && (
                  <AdminCloseTrip
                    serviceDate={trip.service_date}
                    busy={busy}
                    close={(reason) => mutate({ type: 'admin_end', trip_id: trip.id, reason })}
                  />
                )}

                {!trip ? (
                  <section className="card empty">
                    <span className="empty-mark" aria-hidden="true">
                      <MapPin size={24} />
                    </span>
                    <h2>Bugün için görüntülenecek sefer yok.</h2>
                    <p>
                      {state.profile.role === 'admin'
                        ? 'Sefer & Yolcular sekmesinden yeni sefer oluşturabilir veya önceki seferi kopyalayabilirsin.'
                        : 'İK sefer ataması yaptığında servis ve durak bilgilerin burada açılacak.'}
                    </p>
                    {state.profile.role === 'admin' && (
                      <div style={{ marginTop: 14 }}>
                        <button
                          type="button"
                          className="primary"
                          onClick={() => {
                            setActiveTab('plan');
                            setPlanDrawer('new');
                          }}
                        >
                          + Sefer Oluştur
                        </button>
                      </div>
                    )}
                  </section>
                ) : (
                  <div className="dashboard">
                    <section className="card map-card">
                      <div className="card-heading compact-card-heading">
                        <div>
                          <span className="eyebrow">
                            {state.profile.role === 'employee' ? 'SERVİSİM NEREDE?' : 'CANLI KONUM & GÜZERGÂH'}
                          </span>
                          <h2>
                            {vehicle?.label ?? 'Servis'} {vehicle?.plate ? `· ${vehicle.plate}` : ''}
                          </h2>
                        </div>
                        <span className={`status ${trip.status}`}>
                          <i />
                          {statusText[trip.status]}
                        </span>
                      </div>
                      <LiveMap key={trip.id} stop={stop} position={position} />
                      <div className={`eta ${eta.kind === 'near' ? 'near' : ''}`} role="status">
                        <span className="eta-icon">
                          <Clock size={20} aria-hidden="true" />
                        </span>
                        <div>
                          <strong>
                            {trip.status === 'ended' ? 'Sefer tamamlandı' : eta.message}
                            {trip.status === 'active' && stopsAway !== null && stopsAway > 0
                              ? ` · ${stopsAway} durak uzakta`
                              : ''}
                          </strong>
                          <small>
                            {position
                              ? 'Aracın son konumu · 5 sn arayla güncellenir'
                              : 'Güncel GPS gelene kadar araç haritada gösterilmez'}
                          </small>
                        </div>
                        {position && <span className="live-dot">CANLI</span>}
                      </div>
                    </section>

                    <aside>
                      <section className="card journey">
                        <div className="eyebrow">SEFER ÖZETİ</div>
                        <h2>
                          {trip.service_date === day
                            ? 'Bugünkü servis'
                            : trip.status === 'planned'
                            ? 'Planlanan servis'
                            : trip.status === 'ended'
                            ? 'Tamamlanan servis'
                            : 'Devam eden sefer'}
                        </h2>
                        <div className="timeline compact-timeline">
                          <div>
                            <i />
                            <span>
                              Güzergâh
                              <strong>{state.routes.find((r) => r.id === trip.route_id)?.name ?? '—'}</strong>
                            </span>
                          </div>
                          <div>
                            <i />
                            <span>
                              {state.profile.role === 'employee' ? 'Biniş durağın' : 'Tarih & Araç'}
                              <strong>
                                {state.profile.role === 'employee'
                                  ? stop?.name ?? 'Atama bekleniyor'
                                  : `${trip.service_date.split('-').reverse().join('.')} · ${vehicle?.plate ?? '—'}`}
                              </strong>
                            </span>
                          </div>
                        </div>

                        {state.profile.role === 'employee' && (
                          <>
                            <div className="divider" />
                            <p>
                              {passenger?.not_riding
                                ? 'Bugün binmeyeceğin İK ve şoföre bildirildi.'
                                : 'Planın değişirse tek dokunuşla şoföre haber ver.'}
                            </p>
                            {!passenger?.not_riding ? (
                              <button
                                className="secondary"
                                disabled={busy || trip.status === 'ended' || !passenger || trip.service_date !== day}
                                onClick={() => mutate({ type: 'optout', trip_id: trip.id, not_riding: true })}
                              >
                                Bugün servise binmeyeceğim
                              </button>
                            ) : (
                              <button
                                className="primary"
                                disabled={busy || trip.status === 'ended' || !passenger || trip.service_date !== day}
                                onClick={() => mutate({ type: 'optout', trip_id: trip.id, not_riding: false })}
                              >
                                Tekrar bineceğim
                              </button>
                            )}
                            <button
                              type="button"
                              className="secondary"
                              disabled={busy || pushStatus === 'enabled'}
                              onClick={() => void enablePushNotifications()}
                            >
                              <Bell size={15} />{' '}
                              {pushStatus === 'enabled' ? 'Yaklaşma Bildirimi Açık ✓' : 'Yaklaşma Bildirimi Aç'}
                            </button>
                          </>
                        )}

                        {state.profile.role === 'driver' && (
                          <>
                            <div className="divider" />
                            <div className="driver-panel">
                              <div className="passenger-count">
                                <strong className="mileage">{trip.total_km.toFixed(2)} km</strong>
                                <span>Tahmini sefer mesafesi</span>
                              </div>
                              <p className="driver-note">
                                Konum yalnızca aktif seferde paylaşılır. Ekran kilitliyken takip için SeferPlan Şoför APK kullanın.
                              </p>
                              {trip.status === 'planned' && (
                                <>
                                  <label className="check">
                                    <input
                                      type="checkbox"
                                      checked={consent}
                                      onChange={(e) => setConsent(e.target.checked)}
                                    />{' '}
                                    Sefer sırasında araç konumunu paylaşacağımı biliyorum.
                                  </label>
                                  <button
                                    className="primary"
                                    disabled={busy || !consent || trip.service_date !== day}
                                    onClick={async () => {
                                      if (await mutate({ type: 'start', trip_id: trip.id })) setSharing(true);
                                    }}
                                  >
                                    Seferi başlat →
                                  </button>
                                </>
                              )}
                              {trip.status === 'active' && (
                                <>
                                  <p className="gps" role="status">
                                    {gps}
                                  </p>
                                  <button
                                    className="secondary"
                                    disabled={busy}
                                    onClick={() => {
                                      stopWatch();
                                      setSharing(!sharing);
                                      setGps(sharing ? 'Konum paylaşımı duraklatıldı' : 'GPS bekleniyor…');
                                    }}
                                  >
                                    {sharing ? 'Paylaşımı duraklat' : 'Konum paylaşımını aç'}
                                  </button>
                                  {L.mode === 'school' && (
                                    <label className="check">
                                      <input
                                        type="checkbox"
                                        checked={vehicleChecked}
                                        onChange={(e) => setVehicleChecked(e.target.checked)}
                                      />{' '}
                                      Araç içi kontrol edildi, öğrenci kalmadı.
                                    </label>
                                  )}
                                  <button
                                    className="danger"
                                    disabled={busy || (L.mode === 'school' && !vehicleChecked)}
                                    onClick={async () => {
                                      if (
                                        await mutate({
                                          type: 'end',
                                          trip_id: trip.id,
                                          vehicle_checked: L.mode === 'school' ? vehicleChecked : false,
                                        })
                                      ) {
                                        stopWatch();
                                        setSharing(false);
                                        setVehicleChecked(false);
                                        setGps('Konum paylaşımı kapalı');
                                      }
                                    }}
                                  >
                                    Seferi bitir
                                  </button>
                                </>
                              )}
                            </div>
                            {driverStopSummary.length > 0 && (
                              <div className="driver-stops-card">
                                <div className="eyebrow">DURAKTA KİM VAR?</div>
                                {nextBoardingStop && (
                                  <div className="driver-next-stop">
                                    <strong>
                                      {nextBoardingStop.sequence}. {nextBoardingStop.stop.name}
                                    </strong>
                                    <span>
                                      {nextBoardingStop.boardingCount > 0
                                        ? `${nextBoardingStop.boardingCount} kişi binecek`
                                        : 'Bekleyen yolcu yok'}
                                      {nextBoardingStop.distanceMeters !== null
                                        ? ` · ${(nextBoardingStop.distanceMeters / 1000).toFixed(1)} km`
                                        : ''}
                                    </span>
                                  </div>
                                )}
                                <ul className="driver-stop-list">
                                  {driverStopSummary.map((item) => (
                                    <li key={item.stop.id} className={item.isSkipRecommended ? 'skip' : ''}>
                                      <span>
                                        <b>{item.sequence}.</b> {item.stop.name}
                                      </span>
                                      {item.isSkipRecommended ? (
                                        <span className="tag muted">Boş · Pas geç</span>
                                      ) : (
                                        <span className="tag">
                                          {item.boardingCount} binecek
                                          {item.notRidingCount > 0 ? ` (${item.notRidingCount} yok)` : ''}
                                        </span>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </>
                        )}

                        {state.profile.role === 'admin' && (
                          <>
                            <div className="divider" />
                            <div className="admin-side-stats">
                              <div>
                                <small>Binecek Yolcu</small>
                                <strong>
                                  {ridingCount} / {vehicle?.capacity ?? '—'}
                                </strong>
                              </div>
                              <div>
                                <small>GPS Tahmini</small>
                                <strong>{trip.total_km.toFixed(2)} km</strong>
                              </div>
                            </div>
                            <p className="muted-hint">
                              Son konum: {pos ? new Date(pos.recorded_at).toLocaleTimeString('tr-TR') : 'Paylaşılmadı'}
                            </p>
                            <button
                              type="button"
                              className="secondary"
                              onClick={() => setActiveTab('plan')}
                            >
                              Yolcu Listesi ve Atamalar →
                            </button>
                            {!demo && trip.status === 'active' && (
                              <button
                                type="button"
                                className="danger"
                                onClick={() => setCloseDrawerOpen(!closeDrawerOpen)}
                              >
                                {closeDrawerOpen ? 'Kapatma Formunu Gizle' : 'Açık Seferi Gerekçeyle Kapat'}
                              </button>
                            )}
                          </>
                        )}
                      </section>
                      <div className="privacy-note">
                        <span>
                          <ShieldCheck size={18} aria-hidden="true" />
                        </span>
                        <p>
                          <strong>KVKK Uyumlu.</strong> Çalışan konumu alınmaz; aracın son konumu sefer bitince silinir.
                        </p>
                      </div>
                    </aside>
                  </div>
                )}
              </div>
            )}

            {/* =========================================================
                VIEW 2: SEFER & YOLCULAR (plan — Admin Unified Operations)
            ========================================================= */}
            {currentTab === 'plan' && state.profile.role === 'admin' && (
              <div key={currentTab} className="tab-stage">
                <section className="card plan-workspace">
                  <div className="compact-admin-head">
                    <div className="plan-selector-group">
                      {trips.length > 0 ? (
                        <select
                          aria-label="Düzenlenen sefer"
                          className="compact-select wide"
                          value={trip?.id ?? ''}
                          onChange={(e) => changeTrip(e.target.value)}
                        >
                          {trips.map((t) => (
                            <option key={t.id} value={t.id}>
                              {formatTripOption(t)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <strong>Henüz planlı sefer yok</strong>
                      )}
                      {trip && (
                        <span className="kpi-pill">
                          <strong>
                            {ridingCount} / {vehicle?.capacity ?? '—'}
                          </strong>{' '}
                          koltuk
                        </span>
                      )}
                    </div>

                    <div className="compact-admin-actions">
                      {state.trips.length > 0 && (
                        <button
                          type="button"
                          className="secondary compact-btn"
                          onClick={() => {
                            setCopySourceId(trip?.id ?? state.trips[0]?.id ?? '');
                            setPlanDrawer(planDrawer === 'copy' ? null : 'copy');
                          }}
                        >
                          <Copy size={14} /> Seferi Kopyala
                        </button>
                      )}
                      {!demo && trip?.status === 'planned' && (
                        <button
                          type="button"
                          className="secondary compact-btn"
                          onClick={() => setPlanDrawer(planDrawer === 'edit' ? null : 'edit')}
                        >
                          <Edit3 size={14} /> Düzenle / İptal
                        </button>
                      )}
                      {!demo && trip && trip.status !== 'active' && (
                        <button
                          type="button"
                          className="secondary compact-btn"
                          disabled={busy}
                          onClick={async () => {
                            if (
                              !window.confirm(
                                `${trip.service_date} tarihli bu seferi ve bağlı tüm yolcu/GPS/log kayıtlarını kalıcı olarak silmek istiyor musunuz?`
                              )
                            ) {
                              return;
                            }
                            setBusy(true);
                            setError('');
                            setMessage('');
                            try {
                              const { data } = await sessionWithTimeout();
                              const token = data.session?.access_token;
                              if (!token) throw new Error('Giriş yapın');
                              const res = await fetch('/api/admin', {
                                method: 'POST',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${token}`,
                                },
                                body: JSON.stringify({ kind: 'delete_trip', id: trip.id }),
                              });
                              const body = await res.json();
                              if (!res.ok) throw new Error(body.error || 'Sefer silinemedi');
                              setSelection('');
                              setPlanDrawer(null);
                              setMessage('Sefer ve bağlı deneme kayıtları silindi.');
                              await call();
                            } catch (e) {
                              setError(e instanceof Error ? e.message : 'Sefer silinemedi');
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          <Trash2 size={14} /> Seferi Sil
                        </button>
                      )}
                      <button
                        type="button"
                        className="secondary compact-btn"
                        onClick={() => setPlanDrawer(planDrawer === 'excel' ? null : 'excel')}
                      >
                        <FileText size={14} /> Excel’den Aktar
                      </button>
                      <button
                        type="button"
                        className="primary compact-btn"
                        onClick={() => setPlanDrawer(planDrawer === 'new' ? null : 'new')}
                      >
                        {planDrawer === 'new' ? <X size={15} /> : <Plus size={15} />} Yeni Sefer
                      </button>
                    </div>
                  </div>

                  <div className="compact-admin-body">
                    {/* Drawer D: Excel Import Wizard */}
                    {planDrawer === 'excel' && (
                      <AdminExcelImport
                        tripId={trip?.id}
                        canAssign={trip?.status === 'planned'}
                        getToken={async () => {
                          if (demo) return null;
                          const { data } = await sessionWithTimeout();
                          return data.session?.access_token ?? null;
                        }}
                        assignRow={(action) => mutate(action)}
                        onClose={() => setPlanDrawer(null)}
                        onDone={(summary) => setMessage(summary)}
                      />
                    )}

                    {/* Drawer A: New Trip */}
                    {(planDrawer === 'new' || trips.length === 0) && (
                      <form
                        className="compact-drawer"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const form = new FormData(e.currentTarget);
                          const previousIds = new Set(state.trips.map((t) => t.id));
                          await mutate(
                            {
                              type: 'schedule',
                              date,
                              route_id: String(form.get('route_id')),
                              vehicle_id: String(form.get('vehicle_id')),
                              driver_id: String(form.get('driver_id')),
                            },
                            (updated) => {
                              const created = updated.trips?.find(
                                (t) => !previousIds.has(t.id) && t.service_date === date && t.status === 'planned'
                              );
                              if (created) setSelection(created.id);
                              setPlanDrawer(null);
                            }
                          );
                        }}
                      >
                        <div className="compact-drawer-head">
                          <strong>Yeni sefer planla</strong>
                          {trips.length > 0 && (
                            <button type="button" className="text-button" onClick={() => setPlanDrawer(null)}>
                              Kapat ×
                            </button>
                          )}
                        </div>
                        <div className="compact-form-grid four-cols">
                          <label>
                            Sefer tarihi
                            <input
                              type="date"
                              min={day}
                              required
                              value={date}
                              onChange={(e) => setDate(e.target.value)}
                            />
                          </label>
                          <label>
                            Güzergâh
                            <select name="route_id" required>
                              <option value="">Seçiniz</option>
                              {state.routes
                                .filter((r) => state.route_stops.some((rs) => rs.route_id === r.id))
                                .map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.name}
                                  </option>
                                ))}
                            </select>
                          </label>
                          <label>
                            Araç
                            <select name="vehicle_id" required>
                              <option value="">Seçiniz</option>
                              {state.vehicles.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.label} · {v.plate}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Şoför
                            <select name="driver_id" required>
                              <option value="">Seçiniz</option>
                              {state.drivers.filter((d) => d.is_active !== false).map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.full_name}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <div className="compact-drawer-foot">
                          <button
                            className="primary"
                            disabled={busy || !state.drivers.length || !state.vehicles.length || !state.route_stops.length}
                          >
                            Seferi Oluştur
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Drawer B: Copy Previous Trip + Passengers */}
                    {planDrawer === 'copy' && (
                      <form className="compact-drawer highlight" onSubmit={copyTripWithPassengers}>
                        <div className="compact-drawer-head">
                          <strong>Mevcut seferi yolcu listesiyle yeni tarihe kopyala</strong>
                          <button type="button" className="text-button" onClick={() => setPlanDrawer(null)}>
                            Kapat ×
                          </button>
                        </div>
                        <div className="compact-inline-fields">
                          <label>
                            Kaynak sefer
                            <select
                              required
                              value={copySourceId}
                              onChange={(e) => setCopySourceId(e.target.value)}
                            >
                              {trips.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {formatTripOption(t)} ({state.trip_passengers.filter((p) => p.trip_id === t.id).length} yolcu)
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Hedef tarih
                            <input
                              type="date"
                              min={day}
                              required
                              value={copyDate}
                              onChange={(e) => setCopyDate(e.target.value)}
                            />
                          </label>
                          <button className="primary" disabled={busy}>
                            Yolcularıyla Kopyala
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Drawer C: Edit / Cancel Planned Trip */}
                    {planDrawer === 'edit' && !demo && trip?.status === 'planned' && (
                      <AdminPlanTrip
                        key={`${trip.id}:${trip.service_date}:${trip.route_id}:${trip.vehicle_id}:${trip.driver_id}`}
                        trip={trip}
                        state={state}
                        busy={busy}
                        onClose={() => setPlanDrawer(null)}
                        update={(plan) =>
                          mutate({ type: 'admin_plan_update', trip_id: trip.id, ...plan }, (result) => {
                            if (result.refresh_pending)
                              setState((old) =>
                                old
                                  ? {
                                      ...old,
                                      trips: old.trips.map((t) => (t.id === trip.id ? { ...t, ...plan } : t)),
                                    }
                                  : old
                              );
                          })
                        }
                        cancel={(reason) =>
                          mutate({ type: 'admin_plan_cancel', trip_id: trip.id, reason }, (result) => {
                            if (result.refresh_pending)
                              setState((old) =>
                                old
                                  ? {
                                      ...old,
                                      trips: old.trips.filter((t) => t.id !== trip.id),
                                      trip_passengers: old.trip_passengers.filter((p) => p.trip_id !== trip.id),
                                    }
                                  : old
                              );
                            setSelection('');
                          })
                        }
                      />
                    )}

                    {/* Quick 1-Row Passenger Assignment (only for planned trips) */}
                    {trip && trip.status === 'planned' && (
                      <form
                        className="quick-assign-bar"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void mutate({
                            type: 'assign',
                            trip_id: trip.id,
                            employee_id: employee,
                            stop_id: stopId,
                            shift_id: shift,
                            pickup_time: pickup,
                          });
                        }}
                      >
                        <label>
                          Personel
                          <select required value={employee} onChange={(e) => setEmployee(e.target.value)}>
                            <option value="">Personel seçiniz…</option>
                            {state.employees.filter((e) => e.is_active !== false).map((e) => (
                              <option value={e.id} key={e.id}>
                                {e.full_name} · {e.personnel_no}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Biniş durağı
                          <select required value={stopId} onChange={(e) => setStopId(e.target.value)}>
                            <option value="">Durak seçiniz…</option>
                            {state.stops
                              .filter((s) =>
                                state.route_stops.some((r) => r.route_id === trip.route_id && r.stop_id === s.id)
                              )
                              .map((s) => (
                                <option value={s.id} key={s.id}>
                                  {s.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label>
                          Vardiya
                          <select required value={shift} onChange={(e) => setShift(e.target.value)}>
                            <option value="">Vardiya…</option>
                            {state.shifts.map((s) => (
                              <option value={s.id} key={s.id}>
                                {s.starts_at.slice(0, 5)}–{s.ends_at.slice(0, 5)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Saat
                          <input type="time" value={pickup} onChange={(e) => setPickup(e.target.value)} />
                        </label>
                        <button className="primary" disabled={busy}>
                          + Yolcu Ata
                        </button>
                      </form>
                    )}

                    {trip && trip.status !== 'planned' && (
                      <div className="assignment-notice compact-lock-note" role="status">
                        Bu sefer {trip.status === 'active' ? 'devam ediyor' : 'tamamlandı'}; yolcu listesi salt okunurdur. Değişiklik için üstten planlı bir sefer seçin veya yeni sefer oluşturun.
                      </div>
                    )}

                    {/* Passenger Table */}
                    {trip && (
                      <div className="table-scroll compact-table">
                        <table>
                          <thead>
                            <tr>
                              <th>Personel</th>
                              <th>Durak</th>
                              <th>Biniş Saati</th>
                              <th>Durum</th>
                              {trip.status === 'planned' && <th className="actions-col">İşlem</th>}
                            </tr>
                          </thead>
                          <tbody>
                            {tripPassengers.map((a) => {
                              const emp = state.employees.find((e) => e.id === a.employee_id);
                              return (
                                <tr key={a.employee_id}>
                                  <td>
                                    <strong>{emp?.full_name ?? '—'}</strong>
                                    {emp?.personnel_no ? (
                                      <span className="muted-inline"> · {emp.personnel_no}</span>
                                    ) : null}
                                  </td>
                                  <td>{state.stops.find((s) => s.id === a.stop_id)?.name ?? '—'}</td>
                                  <td>{a.pickup_time?.slice(0, 5) ?? 'Belirsiz'}</td>
                                  <td>
                                    <span className={`tag ${a.not_riding ? 'muted' : ''}`}>
                                      {a.not_riding ? 'Binmeyecek' : 'Binecek'}
                                    </span>
                                  </td>
                                  {trip.status === 'planned' && (
                                    <td className="actions-cell">
                                      <button
                                        type="button"
                                        className="danger"
                                        disabled={busy}
                                        onClick={() => {
                                          const name = emp?.full_name ?? 'Bu yolcu';
                                          if (window.confirm(`${name} bu seferden çıkarılsın mı?`)) {
                                            void mutate({
                                              type: 'remove_passenger',
                                              trip_id: trip.id,
                                              employee_id: a.employee_id,
                                            });
                                          }
                                        }}
                                      >
                                        Çıkar
                                      </button>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                            {tripPassengers.length === 0 && (
                              <tr>
                                <td className="table-empty" colSpan={trip.status === 'planned' ? 5 : 4}>
                                  Bu sefere henüz yolcu atanmadı.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* =========================================================
                VIEW 3: KM & HAKEDİŞ (cost — Admin Odometer & Excel Export)
            ========================================================= */}
            {currentTab === 'cost' && state.profile.role === 'admin' && (
              <div key={currentTab} className="tab-stage">
                <div className="context-strip">
                  <div className="plan-selector-group">
                    {trips.length > 0 ? (
                      <select
                        aria-label="Hakedişi incelenen sefer"
                        className="compact-select wide"
                        value={trip?.id ?? ''}
                        onChange={(e) => changeTrip(e.target.value)}
                      >
                        {trips.map((t) => (
                          <option key={t.id} value={t.id}>
                            {formatTripOption(t)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="muted-hint">Kayıtlı sefer bulunmuyor</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="primary compact-btn"
                    disabled={busy || trips.length === 0}
                    onClick={() => void downloadHakedisExcel()}
                  >
                    <Download size={15} /> Excel Mutabakat İndir (.xlsx)
                  </button>
                </div>

                {trip ? (
                  <AdminTripCosts
                    key={trip.id}
                    trip={trip}
                    busy={busy}
                    saveOdometer={
                      demo
                        ? undefined
                        : (phase, km, reason) =>
                            mutate(
                              {
                                type: 'admin_odometer',
                                trip_id: trip.id,
                                phase,
                                km,
                                reason: reason ?? undefined,
                              },
                              (result) => {
                                if (result.refresh_pending)
                                  setState((old) =>
                                    old
                                      ? {
                                          ...old,
                                          trips: old.trips.map((t) =>
                                            t.id === trip.id
                                              ? phase === 'start'
                                                ? { ...t, start_odometer_km: km }
                                                : { ...t, end_odometer_km: km }
                                              : t
                                          ),
                                        }
                                      : old
                                  );
                              }
                            )
                    }
                  />
                ) : (
                  <section className="card empty">
                    <h2>Sayaç ve maliyet hesabı için sefer bekleniyor.</h2>
                    <p>Sefer oluşturulduğunda başlangıç/bitiş sayaçlarını ve GPS mesafesini buradan doğrulayabilirsin.</p>
                  </section>
                )}

                {trips.length > 0 && (
                  <section className="card compact-ledger">
                    <div className="card-heading compact-card-heading">
                      <div>
                        <span className="eyebrow">TÜM SEFERLER</span>
                        <h2>Kilometre ve Sayaç Özeti</h2>
                      </div>
                      <span className="small-badge">{trips.length} sefer</span>
                    </div>
                    <div className="table-scroll compact-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Tarih</th>
                            <th>Güzergâh / Araç</th>
                            <th>Durum</th>
                            <th>Başlangıç – Bitiş</th>
                            <th>Sayaç Farkı</th>
                            <th>GPS Km</th>
                          </tr>
                        </thead>
                        <tbody>
                          {trips.map((t) => {
                            const s = t.start_odometer_km;
                            const e = t.end_odometer_km;
                            const diff = s != null && e != null ? (Number(e) - Number(s)).toFixed(1) + ' km' : '—';
                            const veh = state.vehicles.find((v) => v.id === t.vehicle_id);
                            return (
                              <tr
                                key={t.id}
                                className={t.id === trip?.id ? 'selected-row' : undefined}
                                onClick={() => changeTrip(t.id)}
                                style={{ cursor: 'pointer' }}
                              >
                                <td>
                                  <strong>{t.service_date.split('-').reverse().join('.')}</strong>
                                </td>
                                <td>
                                  {state.routes.find((r) => r.id === t.route_id)?.name ?? '—'}{' '}
                                  {veh ? <span className="muted-inline">({veh.plate})</span> : null}
                                </td>
                                <td>
                                  <span className={`tag ${t.status === 'ended' ? 'muted' : ''}`}>
                                    {statusText[t.status]}
                                  </span>
                                </td>
                                <td>
                                  {s != null ? Number(s).toFixed(1) : '—'} / {e != null ? Number(e).toFixed(1) : '—'}
                                </td>
                                <td>
                                  <strong>{diff}</strong>
                                </td>
                                <td>{Number(t.total_km).toFixed(2)} km</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* =========================================================
                VIEW 4: TANIMLAR (records — Consolidated 4-Group Admin)
            ========================================================= */}
            {currentTab === 'records' && state.profile.role === 'admin' && !demo && (
              <div key={currentTab} className="tab-stage">
                <AdminManagement
                  state={state}
                  profiles={adminProfiles}
                  onProfilesChange={setAdminProfiles}
                  focusRequest={adminFocus}
                  getToken={async () => {
                    const { data } = await auth().auth.getSession();
                    if (!data.session) {
                      expired();
                      throw new Error('Giriş yapın');
                    }
                    return data.session.access_token;
                  }}
                  refresh={() => call()}
                  onExpired={expired}
                />
              </div>
            )}

            {/* =========================================================
                DRIVER VIEW 2: YOLCULAR (passengers)
            ========================================================= */}
            {currentTab === 'passengers' && state.profile.role === 'driver' && (
              <div key={currentTab} className="tab-stage">
                {!trip ? (
                  <section className="card empty">
                    <h2>Yolcu listesi için sefer bekleniyor.</h2>
                    <p>İK yeni sefer oluşturduğunda yolcu listesi burada açılacak.</p>
                  </section>
                ) : (
                  <section className="card">
                    <div className="card-heading compact-card-heading">
                      <div>
                        <span className="eyebrow">YOLCU LİSTESİ</span>
                        <h2>{state.routes.find((r) => r.id === trip.route_id)?.name ?? 'Sefer Atamaları'}</h2>
                      </div>
                      <span className="small-badge">{ridingCount} binecek</span>
                    </div>
                    <div className="table-scroll compact-table">
                      <table>
                        <thead>
                          <tr>
                            <th>{L.passengerNoun}</th>
                            <th>Durak</th>
                            <th>Biniş</th>
                            <th>Durum</th>
                            {L.mode === 'school' && trip.status !== 'ended' && <th className="actions-col">Yoklama</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {tripPassengers.map((a) => (
                            <tr key={a.employee_id}>
                              <td>
                                <strong>{state.employees.find((e) => e.id === a.employee_id)?.full_name}</strong>
                              </td>
                              <td>{state.stops.find((s) => s.id === a.stop_id)?.name}</td>
                              <td>{a.pickup_time?.slice(0, 5) ?? 'Belirsiz'}</td>
                              <td>
                                <span className={`tag ${a.not_riding ? 'muted' : ''}`}>
                                  {L.mode === 'school' ? boardingLabel(a) : a.not_riding ? 'Binmeyecek' : 'Binecek'}
                                </span>
                              </td>
                              {L.mode === 'school' && trip.status !== 'ended' && (
                                <td className="actions-cell">
                                  <button
                                    type="button"
                                    className={a.boarding_status === 'boarded' ? 'primary compact-btn' : 'secondary compact-btn'}
                                    disabled={busy}
                                    onClick={() =>
                                      void mutate({
                                        type: 'boarding',
                                        trip_id: trip.id,
                                        employee_id: a.employee_id,
                                        boarding_status: 'boarded',
                                      })
                                    }
                                  >
                                    Bindi ✓
                                  </button>
                                  <button
                                    type="button"
                                    className={a.boarding_status === 'dropped' ? 'primary compact-btn' : 'secondary compact-btn'}
                                    disabled={busy}
                                    onClick={() =>
                                      void mutate({
                                        type: 'boarding',
                                        trip_id: trip.id,
                                        employee_id: a.employee_id,
                                        boarding_status: 'dropped',
                                      })
                                    }
                                  >
                                    İndi ✓
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                          {tripPassengers.length === 0 && (
                            <tr>
                              <td className="table-empty" colSpan={L.mode === 'school' && trip.status !== 'ended' ? 5 : 4}>
                                Bu sefere henüz {L.passengerNoun.toLocaleLowerCase('tr-TR')} atanmadı.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* =========================================================
                EMPLOYEE VIEW 2: BİNME TERCİHİM (notice)
            ========================================================= */}
            {currentTab === 'notice' && state.profile.role === 'employee' && (
              <div key={currentTab} className="tab-stage">
                {!trip ? (
                  <section className="card empty">
                    <h2>Binme tercihi için sefer bekleniyor.</h2>
                    <p>İK sana sefer atadığında buradan bildirim yapabilirsin.</p>
                  </section>
                ) : (
                  <section className="card compact-notice-card">
                    <span className="eyebrow">BUGÜNKÜ YOLCULUK TERCİHİN</span>
                    <h2>Bugün servise binecek misin?</h2>
                    <p>
                      {passenger?.not_riding
                        ? 'Binmeyeceğin İK ve şoföre bildirildi. Fikrin değişirse aşağıdan geri alabilirsin.'
                        : `${stop?.name ?? 'Biniş'} durağından (${passenger?.pickup_time?.slice(0, 5) ?? 'saat bekleniyor'}) binişin aktif görünüyor.`}
                    </p>
                    <div className="notice-actions">
                      {!passenger?.not_riding ? (
                        <button
                          className="secondary"
                          disabled={busy || trip.status === 'ended' || !passenger || trip.service_date !== day}
                          onClick={() => mutate({ type: 'optout', trip_id: trip.id, not_riding: true })}
                        >
                          Bugün servise binmeyeceğim
                        </button>
                      ) : (
                        <button
                          className="primary"
                          disabled={busy || trip.status === 'ended' || !passenger || trip.service_date !== day}
                          onClick={() => mutate({ type: 'optout', trip_id: trip.id, not_riding: false })}
                        >
                          <CheckCircle2 size={16} /> Tekrar bineceğim
                        </button>
                      )}
                      {isWhiteCollar && (
                        <button
                          className="secondary whatsapp-link"
                          disabled={busy || trip.status === 'ended' || !passenger || trip.service_date !== day}
                          onClick={shareAbsence}
                        >
                          WhatsApp’ta mesajı hazırla ↗
                        </button>
                      )}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* Mobile Floating Bottom Tabs (Zero page jump) */}
            <nav className="mobile-bottom-tabs" aria-label="Mobil bölümler">
              {tabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={currentTab === item.id ? 'mobile-tab active' : 'mobile-tab'}
                  aria-current={currentTab === item.id ? 'page' : undefined}
                  onClick={() => setActiveTab(item.id)}
                >
                  <TabGlyph id={item.id} />
                  <span>{item.short}</span>
                </button>
              ))}
            </nav>
          </>
        ) : null}

        {message && (
          <div className="toast" role="status">
            ✓ {message}
          </div>
        )}

        <footer>
          <span>
            <strong>SeferPlan</strong> <b>·</b> kurumsal servis ve vardiya yönetimi
          </span>
          <span>KVKK Uyumlu · Canlı Sefer ve Sayaç Doğrulama</span>
        </footer>
      </main>
    </div>
  );
}
