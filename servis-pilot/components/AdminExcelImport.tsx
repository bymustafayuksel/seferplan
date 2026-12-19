'use client';
import { useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import type { Action } from '@/lib/domain';

type StagingRow = {
  rowNumber: number;
  personnelNo: string;
  fullName: string;
  stopName: string;
  shiftLabel: string;
  pickupTime: string | null;
  employeeId: string | null;
  stopId: string | null;
  shiftId: string | null;
  status: 'ready' | 'warning';
  note: string;
};

type StagingPreview = {
  totalRows: number;
  readyCount: number;
  warningCount: number;
  rows: StagingRow[];
};

export default function AdminExcelImport({
  tripId,
  canAssign,
  getToken,
  assignRow,
  onClose,
  onDone,
}: {
  tripId: string | undefined;
  canAssign: boolean;
  getToken: () => Promise<string | null>;
  assignRow: (action: Action) => Promise<boolean>;
  onClose: () => void;
  onDone: (summary: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<StagingPreview | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError('');
    setPreview(null);
    try {
      const form = new FormData();
      form.append('file', file);
      if (tripId) form.append('trip_id', tripId);

      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/import-excel', { method: 'POST', headers, body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Excel dosyası çözümlenemedi');
      setPreview(data as StagingPreview);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function applyReadyRows() {
    if (!preview || !tripId || !canAssign) return;
    setBusy(true);
    setError('');
    let applied = 0;
    try {
      for (const row of preview.rows) {
        if (row.status !== 'ready' || !row.employeeId || !row.stopId || !row.shiftId) continue;
        const ok = await assignRow({
          type: 'assign',
          trip_id: tripId,
          employee_id: row.employeeId,
          stop_id: row.stopId,
          shift_id: row.shiftId,
          pickup_time: row.pickupTime ?? '',
        });
        if (ok) applied++;
      }
      onDone(`${applied} yolcu Excel’den seçili sefere atandı.`);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="compact-drawer highlight">
      <div className="compact-drawer-head">
        <strong>
          <FileSpreadsheet size={15} aria-hidden="true" /> Excel Vardiya / Yolcu Listesi İçe Aktar (.xlsx)
        </strong>
        <button type="button" className="text-button" onClick={onClose}>
          Kapat ×
        </button>
      </div>

      <div className="excel-import-bar">
        <label className="excel-file-label">
          <span>
            <Upload size={14} /> {busy ? 'Excel inceleniyor…' : 'Excel (.xlsx) Dosyası Seç'}
          </span>
          <input type="file" accept=".xlsx" disabled={busy} onChange={(e) => void handleFileChange(e)} />
        </label>
        <a href="/api/import-excel" className="secondary compact-btn" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Download size={14} /> Örnek Şablon İndir
        </a>
      </div>

      {error && (
        <div className="alert compact-alert" role="alert">
          <span>{error}</span>
        </div>
      )}

      {preview && (
        <div className="excel-preview-wrap">
          <div className="kpi-pills">
            <span className="kpi-pill">
              Toplam: <strong>{preview.totalRows}</strong> satır
            </span>
            <span className="kpi-pill">
              Hazır: <strong>{preview.readyCount}</strong>
            </span>
            <span className="kpi-pill">
              Uyarı: <strong>{preview.warningCount}</strong>
            </span>
          </div>

          <div className="table-scroll compact-table" style={{ maxHeight: 240 }}>
            <table>
              <thead>
                <tr>
                  <th>Satır</th>
                  <th>Personel</th>
                  <th>Durak</th>
                  <th>Vardiya / Saat</th>
                  <th>Durum</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r) => (
                  <tr key={r.rowNumber}>
                    <td>{r.rowNumber}</td>
                    <td>
                      <strong>{r.fullName || '—'}</strong>{' '}
                      {r.personnelNo ? <span className="muted-inline">({r.personnelNo})</span> : null}
                    </td>
                    <td>{r.stopName || '—'}</td>
                    <td>
                      {r.shiftLabel || '—'} {r.pickupTime ? `· ${r.pickupTime}` : ''}
                    </td>
                    <td>
                      <span className={`tag ${r.status === 'warning' ? 'muted' : ''}`}>{r.note}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="compact-drawer-foot">
            <button
              type="button"
              className="primary"
              disabled={busy || !canAssign || preview.readyCount === 0}
              onClick={() => void applyReadyRows()}
            >
              {busy ? 'Aktarılıyor…' : `Hazır ${preview.readyCount} Yolcuyu Sefere Ata`}
            </button>
            {!canAssign && (
              <span className="muted-hint">Atama için üstten planlı bir sefer seçin.</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
