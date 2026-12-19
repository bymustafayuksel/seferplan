'use client';
import { useState } from 'react';
import { today, type State, type Trip } from '@/lib/domain';

type Plan = { service_date: string; route_id: string; vehicle_id: string; driver_id: string };

export default function AdminPlanTrip({
  trip,
  state,
  busy,
  update,
  cancel,
  onClose,
}: {
  trip: Trip;
  state: State;
  busy: boolean;
  update: (plan: Plan) => Promise<boolean>;
  cancel: (reason: string) => Promise<boolean>;
  onClose?: () => void;
}) {
  const [date, setDate] = useState(trip.service_date);
  const [route, setRoute] = useState(trip.route_id);
  const [vehicle, setVehicle] = useState(trip.vehicle_id);
  const [driver, setDriver] = useState(trip.driver_id);
  const [reason, setReason] = useState('');
  const changed =
    date !== trip.service_date ||
    route !== trip.route_id ||
    vehicle !== trip.vehicle_id ||
    driver !== trip.driver_id;

  return (
    <div className="compact-drawer">
      <div className="compact-drawer-head">
        <strong>Seçili planlı seferi düzenle veya iptal et</strong>
        {onClose && (
          <button type="button" className="text-button" onClick={onClose}>
            Kapat ×
          </button>
        )}
      </div>
      <form
        className="compact-form-grid"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await update({ service_date: date, route_id: route, vehicle_id: vehicle, driver_id: driver })) {
            onClose?.();
          }
        }}
      >
        <label>
          Sefer tarihi
          <input type="date" required min={today()} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Güzergâh
          <select required value={route} onChange={(e) => setRoute(e.target.value)}>
            {state.routes
              .filter((r) => r.id === trip.route_id || state.route_stops.some((s) => s.route_id === r.id))
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Araç
          <select required value={vehicle} onChange={(e) => setVehicle(e.target.value)}>
            {state.vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} · {v.plate}
              </option>
            ))}
          </select>
        </label>
        <label>
          Şoför
          <select required value={driver} onChange={(e) => setDriver(e.target.value)}>
            {state.drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.full_name}
              </option>
            ))}
          </select>
        </label>
        <div className="compact-drawer-foot">
          <button className="primary" disabled={busy || !changed || date < today()}>
            Değişiklikleri Kaydet
          </button>
        </div>
      </form>
      <div className="plan-cancel compact-cancel-bar">
        <label>
          Sefer iptal gerekçesi
          <input
            type="text"
            minLength={5}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="İptal için en az 5 karakter neden yazın"
          />
        </label>
        <button
          type="button"
          className="danger"
          disabled={busy || reason.trim().length < 5}
          onClick={async () => {
            const detail = reason.trim();
            if (!window.confirm('Bu planlı sefer ve yolcu atamaları silinecek. Sefer iptal edilsin mi?')) return;
            if (await cancel(detail)) {
              setReason('');
              onClose?.();
            }
          }}
        >
          Seferi İptal Et
        </button>
      </div>
    </div>
  );
}
