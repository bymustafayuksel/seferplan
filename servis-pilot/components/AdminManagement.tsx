'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Bus, Clock, KeyRound, MapPin, Plus, Route as RouteIcon, Search, UserPlus, Users, X } from 'lucide-react';
import type { Profile, SectorMode, State } from '@/lib/domain';
import { sectorLabels } from '@/lib/labels';
import { requestJson } from '@/lib/http';

const StopPicker = dynamic(() => import('./StopPicker'), {
  ssr: false,
  loading: () => <p className="muted-hint">Durak haritası hazırlanıyor…</p>,
});

export type AdminGroup = 'team' | 'routes' | 'vehicle' | 'shift';
export type AdminFocusRequest = {
  group: AdminGroup;
  openForm?: 'user' | 'employee' | 'stop' | 'route' | 'route_stop' | 'vehicle' | 'shift';
  nonce: number;
};

export type AdminProfileRow = {
  id: string;
  full_name: string;
  username: string | null;
  role: Profile['role'];
  is_active?: boolean;
};

type Row = Record<string, string | number | null>;

const roleLabels: Record<Profile['role'], string> = {
  employee: 'Çalışan',
  driver: 'Şoför',
  admin: 'İK / Yönetici',
};

function TimeParts({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [hour = '', minute = ''] = value.split(':');
  const change = (part: 'hour' | 'minute', next: string) =>
    onChange(part === 'hour' ? `${next}:${minute}` : `${hour}:${next}`);
  return (
    <span className="time-parts">
      <input
        aria-label={`${label} saati`}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="SS"
        maxLength={2}
        pattern="(?:[01][0-9]|2[0-3])"
        required
        value={hour}
        onChange={(e) => change('hour', e.target.value.replace(/\D/g, '').slice(0, 2))}
        onBlur={() => {
          if (hour.length === 1) change('hour', hour.padStart(2, '0'));
        }}
      />
      <span aria-hidden="true">:</span>
      <input
        aria-label={`${label} dakikası`}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="DD"
        maxLength={2}
        pattern="[0-5][0-9]"
        required
        value={minute.slice(0, 2)}
        onChange={(e) => change('minute', e.target.value.replace(/\D/g, '').slice(0, 2))}
        onBlur={() => {
          if (minute.length === 1) change('minute', minute.padStart(2, '0'));
        }}
      />
    </span>
  );
}

export default function AdminManagement({
  state,
  profiles,
  getToken,
  refresh,
  onProfilesChange,
  onExpired,
  focusRequest,
}: {
  state: State;
  profiles: AdminProfileRow[];
  getToken: () => Promise<string>;
  refresh: () => Promise<unknown>;
  onProfilesChange: (next: AdminProfileRow[]) => void;
  onExpired: () => void;
  focusRequest?: AdminFocusRequest | null;
}) {
  const [group, setGroup] = useState<AdminGroup>('team');
  const [drawerKind, setDrawerKind] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Row>({ role: 'employee' });
  const [query, setQuery] = useState('');
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [linkStopId, setLinkStopId] = useState('');
  const [linkSeq, setLinkSeq] = useState('');
  const [resetTarget, setResetTarget] = useState<{ id: string; label: string } | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [companyName, setCompanyName] = useState(state.company?.name ?? 'Pilot Kurum');
  const [sectorMode, setSectorMode] = useState<SectorMode>(state.company?.sector_mode ?? 'factory');
  const saving = useRef(false);
  const L = sectorLabels(state.company?.sector_mode);

  useEffect(() => {
    if (state.company) {
      setCompanyName(state.company.name);
      setSectorMode(state.company.sector_mode);
    }
  }, [state.company?.name, state.company?.sector_mode]);

  const activeRouteId = useMemo(() => {
    if (selectedRouteId && state.routes.some((r) => r.id === selectedRouteId)) return selectedRouteId;
    return state.routes[0]?.id ?? '';
  }, [selectedRouteId, state.routes]);

  useEffect(() => {
    if (!focusRequest) return;
    setGroup(focusRequest.group);
    setError('');
    setNotice('');
    setResetTarget(null);
    if (focusRequest.openForm) {
      setEditing(false);
      if (focusRequest.openForm === 'user') setValues({ role: 'employee' });
      else if (focusRequest.openForm === 'route_stop') {
        setDrawerKind(null);
        return;
      } else setValues({});
      setDrawerKind(focusRequest.openForm);
    }
  }, [focusRequest]);

  async function api(body?: Row) {
    const token = await getToken();
    return requestJson(
      '/api/admin',
      {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      },
      onExpired
    );
  }

  async function reloadAll(successLabel: string) {
    setNotice(successLabel);
    try {
      await refresh();
      const result = await api();
      if (Array.isArray(result.profiles)) onProfilesChange(result.profiles);
    } catch {
      setNotice(successLabel + ' Liste yenilenemedi; sayfayı yenileyin.');
    }
  }

  async function submitRecord(kindOverride?: string, payloadOverride?: Row) {
    if (saving.current) return;
    if (!navigator.onLine) {
      setError('İnternet bağlantısı yok. İşlem gönderilmedi.');
      return;
    }
    const targetKind = kindOverride ?? drawerKind;
    if (!targetKind) return;
    const payload = payloadOverride ?? values;
    saving.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api({ ...payload, kind: targetKind });
      const label =
        targetKind === 'user' && !editing
          ? 'Hesap oluşturuldu. İlk şifreyi kullanıcıyla paylaşın.'
          : targetKind === 'reset_password'
          ? 'Kullanıcı şifresi güncellendi.'
          : targetKind === 'toggle_active'
          ? payload.active
            ? 'Hesap yeniden aktifleştirildi.'
            : 'Hesap pasife alındı.'
          : targetKind === 'company'
          ? 'Kurum ve sektör modu güncellendi.'
          : targetKind === 'delete_user'
          ? 'Kullanıcı hesabı kalıcı olarak silindi.'
          : targetKind === 'delete_employee'
          ? 'Personel kaydı kalıcı olarak silindi.'
          : 'Kayıt kaydedildi.';
      if (!kindOverride) {
        setDrawerKind(null);
        setEditing(false);
        setValues({ role: 'employee' });
      }
      await reloadAll(label);
    } catch (e) {
      setValues((v) => ({ ...v, password: '' }));
      setError((e as Error).message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  async function handlePasswordReset(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget || saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api({ kind: 'reset_password', id: resetTarget.id, password: resetPasswordValue });
      const who = resetTarget.label;
      setResetTarget(null);
      setResetPasswordValue('');
      setNotice(`${who} hesabının şifresi sıfırlandı.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  // Unified Team & Accounts rows (merges profiles + employees cleanly)
  const teamRows = useMemo(() => {
    const linkedEmployeeByProfile = new Map(
      state.employees.filter((e) => e.profile_id).map((e) => [e.profile_id!, e])
    );
    const list: {
      key: string;
      full_name: string;
      username: string | null;
      personnel_no: string | null;
      department: string | null;
      role: Profile['role'] | 'unlinked_employee';
      is_active: boolean;
      profileId: string | null;
      employeeId: string | null;
    }[] = [];

    for (const p of profiles) {
      const emp = linkedEmployeeByProfile.get(p.id);
      list.push({
        key: `p:${p.id}`,
        full_name: p.full_name,
        username: p.username ?? null,
        personnel_no: emp?.personnel_no ?? null,
        department: emp?.department ?? null,
        role: p.role,
        is_active: p.is_active !== false,
        profileId: p.id,
        employeeId: emp?.id ?? null,
      });
    }
    for (const e of state.employees) {
      if (e.profile_id && profiles.some((p) => p.id === e.profile_id)) continue;
      list.push({
        key: `e:${e.id}`,
        full_name: e.full_name,
        username: null,
        personnel_no: e.personnel_no,
        department: e.department,
        role: 'unlinked_employee',
        is_active: e.is_active !== false,
        profileId: null,
        employeeId: e.id,
      });
    }
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return list;
    return list.filter((item) =>
      [item.full_name, item.username, item.personnel_no, item.department]
        .filter(Boolean)
        .some((v) => String(v).toLocaleLowerCase('tr-TR').includes(q))
    );
  }, [profiles, state.employees, query]);

  const routeStopsForActive = useMemo(() => {
    if (!activeRouteId) return [];
    return state.route_stops
      .filter((rs) => rs.route_id === activeRouteId)
      .sort((a, b) => a.sequence - b.sequence)
      .map((rs) => ({
        ...rs,
        stop: state.stops.find((s) => s.id === rs.stop_id),
      }));
  }, [activeRouteId, state.route_stops, state.stops]);

  const nextStopSequence = useMemo(() => {
    if (!routeStopsForActive.length) return 1;
    return Math.max(...routeStopsForActive.map((r) => r.sequence)) + 1;
  }, [routeStopsForActive]);

  const availableStopsToLink = useMemo(
    () => state.stops.filter((s) => !routeStopsForActive.some((rs) => rs.stop_id === s.id)),
    [state.stops, routeStopsForActive]
  );

  const stopPoint =
    values.latitude !== undefined &&
    values.longitude !== undefined &&
    values.latitude !== null &&
    values.longitude !== null &&
    values.latitude !== '' &&
    values.longitude !== ''
      ? { latitude: Number(values.latitude), longitude: Number(values.longitude) }
      : undefined;

  function switchGroup(next: AdminGroup) {
    setGroup(next);
    setDrawerKind(null);
    setEditing(false);
    setResetTarget(null);
    setError('');
    setNotice('');
  }

  function openNewDrawer(kind: string, initial: Row = {}) {
    if (drawerKind === kind && !editing) {
      setDrawerKind(null);
      return;
    }
    setEditing(false);
    setValues(initial);
    setDrawerKind(kind);
    setError('');
    setNotice('');
  }

  function openEditDrawer(kind: string, row: Row) {
    setEditing(true);
    setValues({ ...row });
    setDrawerKind(kind);
    setError('');
    setNotice('');
  }

  return (
    <section className="card compact-admin">
      {/* Kurum ve Sektör Modu Ayarı */}
      <form
        className="company-mode-bar"
        onSubmit={(e) => {
          e.preventDefault();
          void submitRecord('company', { name: companyName, sector_mode: sectorMode });
        }}
      >
        <div className="company-mode-fields">
          <label>
            Kurum Adı
            <input
              type="text"
              required
              maxLength={120}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
          </label>
          <label>
            Kullanım Modu
            <select
              value={sectorMode}
              onChange={(e) => setSectorMode(e.target.value as SectorMode)}
            >
              <option value="factory">Fabrika / Personel Servisi</option>
              <option value="school">Okul / Öğrenci Servisi</option>
            </select>
          </label>
        </div>
        <button className="secondary compact-btn" disabled={busy}>
          Modu Kaydet
        </button>
      </form>

      {/* 4 Consolidated Sub-Tabs Header */}
      <div className="compact-admin-head">
        <nav className="compact-subtabs" aria-label="Tanım grupları">
          <button
            type="button"
            className={group === 'team' ? 'subtab active' : 'subtab'}
            aria-current={group === 'team' ? 'page' : undefined}
            onClick={() => switchGroup('team')}
          >
            <Users size={15} aria-hidden="true" />
            <span>Ekip & Hesaplar</span>
            <small>{profiles.length + state.employees.filter((e) => !e.profile_id).length}</small>
          </button>
          <button
            type="button"
            className={group === 'routes' ? 'subtab active' : 'subtab'}
            aria-current={group === 'routes' ? 'page' : undefined}
            onClick={() => switchGroup('routes')}
          >
            <RouteIcon size={15} aria-hidden="true" />
            <span>Güzergâh & Durak</span>
            <small>{state.routes.length} / {state.stops.length}</small>
          </button>
          <button
            type="button"
            className={group === 'vehicle' ? 'subtab active' : 'subtab'}
            aria-current={group === 'vehicle' ? 'page' : undefined}
            onClick={() => switchGroup('vehicle')}
          >
            <Bus size={15} aria-hidden="true" />
            <span>Araçlar</span>
            <small>{state.vehicles.length}</small>
          </button>
          <button
            type="button"
            className={group === 'shift' ? 'subtab active' : 'subtab'}
            aria-current={group === 'shift' ? 'page' : undefined}
            onClick={() => switchGroup('shift')}
          >
            <Clock size={15} aria-hidden="true" />
            <span>{L.shiftNoun}lar</span>
            <small>{state.shifts.length}</small>
          </button>
        </nav>

        <div className="compact-admin-actions">
              {group === 'team' && (
            <>
              <button
                type="button"
                className="secondary compact-btn"
                onClick={() => openNewDrawer('employee', {})}
              >
                {drawerKind === 'employee' && !editing ? <X size={15} /> : <Plus size={15} />} Hesapsız {L.passengerNoun}
              </button>
              <button
                type="button"
                className="primary compact-btn"
                onClick={() => openNewDrawer('user', { role: 'employee' })}
              >
                {drawerKind === 'user' && !editing ? <X size={15} /> : <UserPlus size={15} />} Yeni Hesap
              </button>
            </>
          )}
          {group === 'routes' && (
            <>
              <button
                type="button"
                className="secondary compact-btn"
                onClick={() => openNewDrawer('route', {})}
              >
                {drawerKind === 'route' && !editing ? <X size={15} /> : <Plus size={15} />} Yeni Güzergâh
              </button>
              <button
                type="button"
                className="primary compact-btn"
                onClick={() => openNewDrawer('stop', {})}
              >
                {drawerKind === 'stop' && !editing ? <X size={15} /> : <MapPin size={15} />} Haritadan Durak Ekle
              </button>
            </>
          )}
          {group === 'vehicle' && (
            <button
              type="button"
              className="primary compact-btn"
              onClick={() => openNewDrawer('vehicle', {})}
            >
              {drawerKind === 'vehicle' && !editing ? <X size={15} /> : <Plus size={15} />} Yeni Araç
            </button>
          )}
          {group === 'shift' && (
            <button
              type="button"
              className="primary compact-btn"
              onClick={() => openNewDrawer('shift', {})}
            >
              {drawerKind === 'shift' && !editing ? <X size={15} /> : <Plus size={15} />} Yeni Vardiya
            </button>
          )}
        </div>
      </div>

      <div className="compact-admin-body">
        {error && (
          <div role="alert" className="alert compact-alert">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')} aria-label="Uyarıyı kapat">
              ×
            </button>
          </div>
        )}
        {notice && (
          <div role="status" className="compact-notice">
            ✓ {notice}
          </div>
        )}

        {/* Inline Password Reset Drawer */}
        {resetTarget && (
          <form className="compact-drawer highlight" onSubmit={handlePasswordReset}>
            <div className="compact-drawer-head">
              <strong>
                <KeyRound size={15} aria-hidden="true" /> {resetTarget.label} için şifre sıfırla
              </strong>
              <button type="button" className="text-button" onClick={() => setResetTarget(null)}>
                Vazgeç
              </button>
            </div>
            <div className="compact-inline-fields">
              <label>
                Yeni geçici şifre (en az 6 karakter)
                <input
                  type="password"
                  required
                  minLength={6}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder="Yeni şifreyi girin"
                  value={resetPasswordValue}
                  onChange={(e) => setResetPasswordValue(e.target.value)}
                />
              </label>
              <button className="primary" disabled={busy || resetPasswordValue.length < 6}>
                {busy ? 'Güncelleniyor…' : 'Şifreyi Güncelle'}
              </button>
            </div>
          </form>
        )}

        {/* On-Demand Form Drawer */}
        {drawerKind && (
          <form
            className="compact-drawer"
            onSubmit={(e) => {
              e.preventDefault();
              void submitRecord();
            }}
          >
            <div className="compact-drawer-head">
              <strong>
                {editing
                  ? drawerKind === 'route_stop'
                    ? 'Durak sırasını düzenle'
                    : 'Kaydı düzenle'
                  : drawerKind === 'user'
                  ? 'Yeni kullanıcı hesabı (E-posta gerekmez)'
                  : drawerKind === 'employee'
                  ? 'Yeni personel kaydı (Giriş hesabı olmadan)'
                  : drawerKind === 'stop'
                  ? 'Haritadan yeni biniş durağı'
                  : drawerKind === 'route'
                  ? 'Yeni güzergâh'
                  : drawerKind === 'vehicle'
                  ? 'Yeni servis aracı'
                  : 'Yeni vardiya'}
              </strong>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setDrawerKind(null);
                  setEditing(false);
                }}
              >
                Kapat ×
              </button>
            </div>

            <div className="compact-form-grid">
              {drawerKind === 'user' && (
                <>
                  <label>
                    Ad soyad
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={String(values.full_name ?? '')}
                      onChange={(e) => setValues({ ...values, full_name: e.target.value })}
                    />
                  </label>
                  <label>
                    Kullanıcı adı
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={32}
                      placeholder="orn. mcalisan"
                      value={String(values.username ?? '')}
                      onChange={(e) => setValues({ ...values, username: e.target.value })}
                    />
                  </label>
                  {!editing && (
                    <label>
                      İlk şifre (en az 6 karakter)
                      <input
                        type="password"
                        required
                        minLength={6}
                        maxLength={128}
                        autoComplete="new-password"
                        value={String(values.password ?? '')}
                        onChange={(e) => setValues({ ...values, password: e.target.value })}
                      />
                    </label>
                  )}
                  <label>
                    Rol
                    <select
                      required
                      disabled={editing}
                      value={String(values.role ?? 'employee')}
                      onChange={(e) => setValues({ ...values, role: e.target.value })}
                    >
                      <option value="employee">{L.riderRole}</option>
                      <option value="driver">Şoför</option>
                      <option value="admin">{L.adminRole}</option>
                    </select>
                  </label>
                  {!editing && String(values.role ?? 'employee') === 'employee' && (
                    <>
                      <label>
                        {L.codeNoun}
                        <input
                          type="text"
                          required
                          maxLength={40}
                          value={String(values.personnel_no ?? '')}
                          onChange={(e) => setValues({ ...values, personnel_no: e.target.value })}
                        />
                      </label>
                      <label>
                        {L.deptNoun} (opsiyonel)
                        <input
                          type="text"
                          maxLength={80}
                          value={String(values.department ?? '')}
                          onChange={(e) => setValues({ ...values, department: e.target.value })}
                        />
                      </label>
                    </>
                  )}
                </>
              )}

              {drawerKind === 'employee' && (
                <>
                  <label>
                    Ad soyad
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={String(values.full_name ?? '')}
                      onChange={(e) => setValues({ ...values, full_name: e.target.value })}
                    />
                  </label>
                  <label>
                    Sicil numarası
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={String(values.personnel_no ?? '')}
                      onChange={(e) => setValues({ ...values, personnel_no: e.target.value })}
                    />
                  </label>
                  <label>
                    Bölüm
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={String(values.department ?? '')}
                      onChange={(e) => setValues({ ...values, department: e.target.value })}
                    />
                  </label>
                </>
              )}

              {drawerKind === 'route' && (
                <label>
                  Güzergâh adı
                  <input
                    type="text"
                    required
                    maxLength={120}
                    placeholder="Örn. Merkez – OSB Hattı"
                    value={String(values.name ?? '')}
                    onChange={(e) => setValues({ ...values, name: e.target.value })}
                  />
                </label>
              )}

              {drawerKind === 'stop' && (
                <label className="full-span">
                  Durak adı
                  <input
                    type="text"
                    required
                    maxLength={120}
                    placeholder="Örn. Kalıcı Konutlar Meydan"
                    value={String(values.name ?? '')}
                    onChange={(e) => setValues({ ...values, name: e.target.value })}
                  />
                </label>
              )}

              {drawerKind === 'route_stop' && (
                <label>
                  Yeni durak sırası
                  <input
                    type="number"
                    required
                    min={1}
                    max={500}
                    value={String(values.sequence ?? '')}
                    onChange={(e) => setValues({ ...values, sequence: e.target.value })}
                  />
                </label>
              )}

              {drawerKind === 'vehicle' && (
                <>
                  <label>
                    Servis adı
                    <input
                      type="text"
                      required
                      maxLength={120}
                      placeholder="Örn. 1. Servis · Merkez"
                      value={String(values.label ?? '')}
                      onChange={(e) => setValues({ ...values, label: e.target.value })}
                    />
                  </label>
                  <label>
                    Plaka
                    <input
                      type="text"
                      required
                      maxLength={20}
                      placeholder="14 ABC 123"
                      value={String(values.plate ?? '')}
                      onChange={(e) => setValues({ ...values, plate: e.target.value })}
                    />
                  </label>
                  <label>
                    Koltuk kapasitesi
                    <input
                      type="number"
                      required
                      min={1}
                      max={100}
                      value={String(values.capacity ?? '')}
                      onChange={(e) => setValues({ ...values, capacity: e.target.value })}
                    />
                  </label>
                </>
              )}

              {drawerKind === 'shift' && (
                <>
                  <label>
                    Vardiya adı
                    <input
                      type="text"
                      required
                      maxLength={120}
                      placeholder="Örn. Gündüz Vardiyası"
                      value={String(values.label ?? '')}
                      onChange={(e) => setValues({ ...values, label: e.target.value })}
                    />
                  </label>
                  <label>
                    Başlangıç
                    <TimeParts
                      label="Başlangıç"
                      value={String(values.starts_at ?? '')}
                      onChange={(v) => setValues((old) => ({ ...old, starts_at: v }))}
                    />
                  </label>
                  <label>
                    Bitiş
                    <TimeParts
                      label="Bitiş"
                      value={String(values.ends_at ?? '')}
                      onChange={(v) => setValues((old) => ({ ...old, ends_at: v }))}
                    />
                  </label>
                </>
              )}
            </div>

            {drawerKind === 'stop' && (
              <StopPicker
                key={String(values.id ?? 'new')}
                value={stopPoint}
                initialCenter={state.stops[0]}
                disabled={busy}
                onChange={(point) => setValues((v) => ({ ...v, ...point }))}
              />
            )}

            <div className="compact-drawer-foot">
              <button className="primary" disabled={busy || (drawerKind === 'stop' && !stopPoint)}>
                {busy ? 'Kaydediliyor…' : editing ? 'Değişiklikleri Kaydet' : 'Kaydet'}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setDrawerKind(null);
                  setEditing(false);
                }}
              >
                Vazgeç
              </button>
            </div>
          </form>
        )}

        {/* TAB 1: TEAM & ACCOUNTS */}
        {group === 'team' && (
          <div className="compact-section">
            <div className="compact-toolbar">
              <div className="compact-search">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Ad, kullanıcı adı, sicil veya bölüm ara…"
                  aria-label="Ekip ve hesaplarda ara"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <span className="muted-hint">{teamRows.length} kayıt</span>
            </div>

            <div className="table-scroll compact-table">
              <table>
                <thead>
                  <tr>
                    <th>Ad Soyad</th>
                    <th>Kullanıcı / Sicil</th>
                    <th>Bölüm</th>
                    <th>Rol & Durum</th>
                    <th className="actions-col">İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {teamRows.map((row) => (
                    <tr key={row.key}>
                      <td>
                        <strong>{row.full_name}</strong>
                      </td>
                      <td>
                        {row.username ? <span className="mono-chip">{row.username}</span> : null}
                        {row.username && row.personnel_no ? ' · ' : null}
                        {row.personnel_no ? <span className="muted-inline">Sicil: {row.personnel_no}</span> : null}
                        {!row.username && !row.personnel_no ? '—' : null}
                      </td>
                      <td>{row.department || '—'}</td>
                      <td>
                        {row.role === 'unlinked_employee' ? (
                          <span className="tag muted">Personel · Hesapsız</span>
                        ) : (
                          <span className="tag">{roleLabels[row.role]}</span>
                        )}
                        {!row.is_active && <span className="tag muted" style={{ marginLeft: 6 }}>Pasif</span>}
                      </td>
                      <td className="actions-cell">
                        {row.role === 'unlinked_employee' && row.is_active && (
                          <button
                            type="button"
                            className="text-button accent-link"
                            onClick={() =>
                              openNewDrawer('user', {
                                role: 'employee',
                                full_name: row.full_name,
                                personnel_no: row.personnel_no ?? '',
                                department: row.department ?? '',
                              })
                            }
                          >
                            Hesap Aç
                          </button>
                        )}
                        {row.profileId && row.is_active && (
                          <button
                            type="button"
                            className="text-button accent-link"
                            onClick={() => {
                              setResetTarget({
                                id: row.profileId!,
                                label: row.username ? `${row.full_name} (${row.username})` : row.full_name,
                              });
                              setResetPasswordValue('');
                              setDrawerKind(null);
                            }}
                          >
                            Şifre Sıfırla
                          </button>
                        )}
                        {row.profileId !== state.profile.id && (
                          <button
                            type="button"
                            className="text-button"
                            disabled={busy}
                            onClick={() => {
                              const nextActive = !row.is_active;
                              const msg = nextActive
                                ? `${row.full_name} yeniden aktifleştirilsin mi?`
                                : `${row.full_name} pasife alınsın mı? Geçmiş sefer kayıtları korunur ancak giriş yapamaz.`;
                              if (!window.confirm(msg)) return;
                              void submitRecord('toggle_active', {
                                target_kind: row.profileId ? 'user' : 'employee',
                                id: row.profileId ?? row.employeeId,
                                active: nextActive as unknown as number,
                              });
                            }}
                          >
                            {row.is_active ? 'Pasife Al' : 'Aktifleştir'}
                          </button>
                        )}
                        {row.profileId ? (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() =>
                              openEditDrawer('user', {
                                id: row.profileId,
                                full_name: row.full_name,
                                username: row.username ?? '',
                                role: row.role === 'unlinked_employee' ? 'employee' : row.role,
                              })
                            }
                          >
                            Düzenle
                          </button>
                        ) : row.employeeId ? (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() =>
                              openEditDrawer('employee', {
                                id: row.employeeId,
                                full_name: row.full_name,
                                personnel_no: row.personnel_no ?? '',
                                department: row.department ?? '',
                              })
                            }
                          >
                            Düzenle
                          </button>
                        ) : null}
                        {(row.profileId && row.profileId !== state.profile.id) || (!row.profileId && row.employeeId) ? (
                          <button
                            type="button"
                            className="text-button"
                            disabled={busy}
                            onClick={() => {
                              const label = row.profileId
                                ? `${row.full_name} (@${row.username ?? ''}) hesabını`
                                : `${row.full_name} (${row.personnel_no ?? ''}) personel kaydını`;
                              if (!window.confirm(`${label} kalıcı olarak silmek istiyor musunuz?`)) {
                                return;
                              }
                              if (row.profileId) {
                                void submitRecord('delete_user', { id: row.profileId });
                              } else if (row.employeeId) {
                                void submitRecord('delete_employee', { id: row.employeeId });
                              }
                            }}
                          >
                            Sil
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                  {teamRows.length === 0 && (
                    <tr>
                      <td colSpan={5} className="table-empty">
                        Eşleşen kişi veya hesap bulunamadı.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: ROUTES & STOPS (Unified!) */}
        {group === 'routes' && (
          <div className="compact-routes-layout">
            <div className="route-selector-bar">
              <span className="muted-hint">Seçili Güzergâh:</span>
              <div className="route-pills">
                {state.routes.map((r) => {
                  const count = state.route_stops.filter((rs) => rs.route_id === r.id).length;
                  const active = r.id === activeRouteId;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className={active ? 'route-pill active' : 'route-pill'}
                      onClick={() => setSelectedRouteId(r.id)}
                    >
                      <span>{r.name}</span>
                      <small>{count} durak</small>
                    </button>
                  );
                })}
                {state.routes.length === 0 && <span className="muted-hint">Henüz güzergâh yok. Sağ üstten ekleyin.</span>}
              </div>
              {activeRouteId && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    const current = state.routes.find((r) => r.id === activeRouteId);
                    if (current) openEditDrawer('route', { id: current.id, name: current.name });
                  }}
                >
                  Hat adını düzenle
                </button>
              )}
            </div>

            {activeRouteId && (
              <div className="route-stops-panel">
                <div className="table-scroll compact-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Sıra</th>
                        <th>Durak Adı</th>
                        <th className="actions-col">İşlem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {routeStopsForActive.map((rs) => (
                        <tr key={`${rs.route_id}:${rs.stop_id}`}>
                          <td>
                            <span className="seq-badge">{rs.sequence}</span>
                          </td>
                          <td>
                            <strong>{rs.stop?.name ?? 'Bilinmeyen durak'}</strong>
                          </td>
                          <td className="actions-cell">
                            <button
                              type="button"
                              className="text-button"
                              onClick={() =>
                                openEditDrawer('route_stop', {
                                  route_id: rs.route_id,
                                  stop_id: rs.stop_id,
                                  sequence: rs.sequence,
                                })
                              }
                            >
                              Sırayı değiştir
                            </button>
                            {rs.stop && (
                              <button
                                type="button"
                                className="text-button"
                                onClick={() =>
                                  openEditDrawer('stop', {
                                    id: rs.stop!.id,
                                    name: rs.stop!.name,
                                    latitude: rs.stop!.latitude,
                                    longitude: rs.stop!.longitude,
                                  })
                                }
                              >
                                Haritada düzenle
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {routeStopsForActive.length === 0 && (
                        <tr>
                          <td colSpan={3} className="table-empty">
                            Bu güzergâha henüz durak bağlanmadı. Aşağıdan mevcut bir durağı ekleyin veya haritadan yeni durak oluşturun.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {availableStopsToLink.length > 0 && (
                  <form
                    className="quick-link-bar"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!linkStopId) return;
                      const seq = Number(linkSeq || nextStopSequence);
                      void submitRecord('route_stop', {
                        route_id: activeRouteId,
                        stop_id: linkStopId,
                        sequence: seq,
                      }).then(() => {
                        setLinkStopId('');
                        setLinkSeq('');
                      });
                    }}
                  >
                    <label>
                      Hatta eklenecek durak
                      <select required value={linkStopId} onChange={(e) => setLinkStopId(e.target.value)}>
                        <option value="">Durak seçiniz…</option>
                        {availableStopsToLink.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="seq-input">
                      Sıra
                      <input
                        type="number"
                        min={1}
                        max={500}
                        placeholder={String(nextStopSequence)}
                        value={linkSeq}
                        onChange={(e) => setLinkSeq(e.target.value)}
                      />
                    </label>
                    <button className="secondary" disabled={busy || !linkStopId}>
                      + Güzergâha Bağla
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Collapsible All Stops Directory */}
            <details className="stops-pool">
              <summary>Tüm kayıtlı duraklar ({state.stops.length})</summary>
              <div className="table-scroll compact-table">
                <table>
                  <thead>
                    <tr>
                      <th>Durak Adı</th>
                      <th>Koordinat</th>
                      <th className="actions-col">İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.stops.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <strong>{s.name}</strong>
                        </td>
                        <td className="muted-inline">
                          {s.latitude.toFixed(5)}, {s.longitude.toFixed(5)}
                        </td>
                        <td className="actions-cell">
                          <button
                            type="button"
                            className="text-button"
                            onClick={() =>
                              openEditDrawer('stop', {
                                id: s.id,
                                name: s.name,
                                latitude: s.latitude,
                                longitude: s.longitude,
                              })
                            }
                          >
                            Haritada düzenle
                          </button>
                        </td>
                      </tr>
                    ))}
                    {state.stops.length === 0 && (
                      <tr>
                        <td colSpan={3} className="table-empty">
                          Henüz kayıtlı durak yok.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        )}

        {/* TAB 3: VEHICLES */}
        {group === 'vehicle' && (
          <div className="table-scroll compact-table">
            <table>
              <thead>
                <tr>
                  <th>Servis Adı</th>
                  <th>Plaka</th>
                  <th>Kapasite</th>
                  <th className="actions-col">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {state.vehicles.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <strong>{v.label}</strong>
                    </td>
                    <td>
                      <span className="mono-chip">{v.plate}</span>
                    </td>
                    <td>{v.capacity} koltuk</td>
                    <td className="actions-cell">
                      <button
                        type="button"
                        className="text-button"
                        onClick={() =>
                          openEditDrawer('vehicle', {
                            id: v.id,
                            label: v.label,
                            plate: v.plate,
                            capacity: v.capacity,
                          })
                        }
                      >
                        Düzenle
                      </button>
                    </td>
                  </tr>
                ))}
                {state.vehicles.length === 0 && (
                  <tr>
                    <td colSpan={4} className="table-empty">
                      Henüz araç tanımlanmadı. Sağ üstten yeni araç ekleyin.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 4: SHIFTS */}
        {group === 'shift' && (
          <div className="table-scroll compact-table">
            <table>
              <thead>
                <tr>
                  <th>Vardiya Adı</th>
                  <th>Saat Aralığı</th>
                  <th className="actions-col">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {state.shifts.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.label}</strong>
                    </td>
                    <td>
                      <span className="mono-chip">
                        {s.starts_at.slice(0, 5)} – {s.ends_at.slice(0, 5)}
                      </span>
                    </td>
                    <td className="actions-cell">
                      <button
                        type="button"
                        className="text-button"
                        onClick={() =>
                          openEditDrawer('shift', {
                            id: s.id,
                            label: s.label,
                            starts_at: s.starts_at.slice(0, 5),
                            ends_at: s.ends_at.slice(0, 5),
                          })
                        }
                      >
                        Düzenle
                      </button>
                    </td>
                  </tr>
                ))}
                {state.shifts.length === 0 && (
                  <tr>
                    <td colSpan={3} className="table-empty">
                      Henüz vardiya tanımlanmadı. Sağ üstten yeni vardiya ekleyin.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
