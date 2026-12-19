import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import ExcelJS from 'exceljs';
import { accounts, getState } from '@/lib/local';
import type { State } from '@/lib/domain';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function normalizeText(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('tr-TR');
}

function cellText(cell: ExcelJS.CellValue): string {
  if (cell == null) return '';
  if (typeof cell === 'object' && 'text' in cell && typeof cell.text === 'string') return cell.text.trim();
  if (typeof cell === 'object' && 'result' in cell && cell.result != null) return String(cell.result).trim();
  if (cell instanceof Date) {
    const hh = String(cell.getHours()).padStart(2, '0');
    const mm = String(cell.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  return String(cell).trim();
}

function parseValidTime(raw: string): string | null {
  const clean = raw.trim();
  if (!clean || /x/i.test(clean)) return null;
  const m = clean.match(/^([01]?\d|2[0-3])[:.]([0-5]\d)(?::[0-5]\d)?$/);
  if (!m) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

async function loadAdminState(req: NextRequest): Promise<State> {
  if (process.env.NEXT_PUBLIC_PILOT_MODE === 'demo') {
    if (process.env.VERCEL === '1') throw new Error('Demo modu yayında kapalıdır');
    return getState(accounts[0]);
  }
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) throw new Error('Giriş yapın');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error('Sunucu ayarları eksik');
  const client = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.rpc('pilot_state');
  if (error || !data) throw new Error('Yetkisiz veya bağlantı hatası');
  const state = data as State;
  if (state.profile.role !== 'admin') throw new Error('Yalnızca İK erişebilir');
  return state;
}

export async function GET() {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SeferPlan';
  const ws = wb.addWorksheet('Yolcu Listesi');
  ws.columns = [
    { header: 'Sicil No', key: 'sicil', width: 16 },
    { header: 'Ad Soyad', key: 'name', width: 24 },
    { header: 'Bölüm', key: 'dept', width: 18 },
    { header: 'Durak', key: 'stop', width: 24 },
    { header: 'Vardiya', key: 'shift', width: 18 },
    { header: 'Biniş Saati', key: 'time', width: 14 },
  ];
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  ws.addRow({
    sicil: 'DEMO-001',
    name: 'Örnek Personel',
    dept: 'Üretim',
    stop: 'Örnek Durak A',
    shift: '08:00-16:00',
    time: '07:25',
  });
  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buf), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="seferplan-yolcu-sablon.xlsx"',
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const state = await loadAdminState(req);
    const form = await req.formData();
    const file = form.get('file');
    const tripId = String(form.get('trip_id') ?? '');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Excel (.xlsx) dosyası seçin' }, { status: 400 });
    }
    if (file.size > 4 * 1024 * 1024) {
      return NextResponse.json({ error: 'Dosya boyutu 4 MB sınırını aşıyor' }, { status: 400 });
    }

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const ws = wb.worksheets[0];
    if (!ws) return NextResponse.json({ error: 'Excel çalışma sayfası bulunamadı' }, { status: 400 });

    const headerMap = new Map<string, number>();
    const firstRow = ws.getRow(1);
    firstRow.eachCell((cell, colNumber) => {
      const h = normalizeText(cellText(cell.value));
      if (h.includes('sicil')) headerMap.set('sicil', colNumber);
      else if (h.includes('ad') || h.includes('isim') || h.includes('personel')) headerMap.set('name', colNumber);
      else if (h.includes('bölüm') || h.includes('bolum') || h.includes('departman')) headerMap.set('dept', colNumber);
      else if (h.includes('durak')) headerMap.set('stop', colNumber);
      else if (h.includes('vardiya')) headerMap.set('shift', colNumber);
      else if (h.includes('saat') || h.includes('biniş') || h.includes('binis')) headerMap.set('time', colNumber);
    });

    const trip = state.trips.find((t) => t.id === tripId);
    const routeStopIds = trip
      ? new Set(state.route_stops.filter((rs) => rs.route_id === trip.route_id).map((rs) => rs.stop_id))
      : null;

    const rows: {
      rowNumber: number;
      personnelNo: string;
      fullName: string;
      department: string;
      stopName: string;
      shiftLabel: string;
      pickupTime: string | null;
      employeeId: string | null;
      stopId: string | null;
      shiftId: string | null;
      status: 'ready' | 'warning';
      note: string;
    }[] = [];

    ws.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const personnelNo = cellText(row.getCell(headerMap.get('sicil') ?? 1).value);
      const fullName = cellText(row.getCell(headerMap.get('name') ?? 2).value);
      const department = cellText(row.getCell(headerMap.get('dept') ?? 3).value);
      const stopName = cellText(row.getCell(headerMap.get('stop') ?? 4).value);
      const shiftLabel = cellText(row.getCell(headerMap.get('shift') ?? 5).value);
      const rawTime = cellText(row.getCell(headerMap.get('time') ?? 6).value);

      if (!personnelNo && !fullName) return;

      const emp =
        state.employees.find(
          (e) =>
            e.is_active !== false &&
            ((personnelNo && normalizeText(e.personnel_no) === normalizeText(personnelNo)) ||
              (fullName && normalizeText(e.full_name) === normalizeText(fullName)))
        ) ?? null;

      const stop =
        state.stops.find((s) => normalizeText(s.name) === normalizeText(stopName)) ?? null;

      const shift =
        state.shifts.find(
          (s) =>
            normalizeText(s.label) === normalizeText(shiftLabel) ||
            normalizeText(`${s.starts_at.slice(0, 5)}-${s.ends_at.slice(0, 5)}`) === normalizeText(shiftLabel) ||
            normalizeText(`${s.starts_at.slice(0, 5)}–${s.ends_at.slice(0, 5)}`) === normalizeText(shiftLabel)
        ) ?? state.shifts[0] ?? null;

      const pickupTime = parseValidTime(rawTime);
      const notes: string[] = [];
      if (!emp) notes.push('Personel sistemde yok');
      if (!stop) notes.push('Durak eşleşmedi');
      else if (routeStopIds && !routeStopIds.has(stop.id)) notes.push('Durak bu rotada değil');
      if (!shift) notes.push('Vardiya tanımlı değil');
      if (rawTime && !pickupTime) notes.push('Saat belirsiz bırakıldı');

      const ready = !!emp && !!stop && (!routeStopIds || routeStopIds.has(stop.id)) && !!shift;
      rows.push({
        rowNumber,
        personnelNo,
        fullName: emp?.full_name ?? fullName,
        department,
        stopName,
        shiftLabel: shift?.label ?? shiftLabel,
        pickupTime,
        employeeId: emp?.id ?? null,
        stopId: stop?.id ?? null,
        shiftId: shift?.id ?? null,
        status: ready ? 'ready' : 'warning',
        note: notes.length ? notes.join(' · ') : 'Atamaya hazır',
      });
    });

    const readyCount = rows.filter((r) => r.status === 'ready').length;
    return NextResponse.json({
      totalRows: rows.length,
      readyCount,
      warningCount: rows.length - readyCount,
      rows: rows.slice(0, 200),
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || 'Excel okunamadı' }, { status: 400 });
  }
}
