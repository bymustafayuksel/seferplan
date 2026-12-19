import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import ExcelJS from 'exceljs';
import { accounts, getState } from '@/lib/local';
import type { State } from '@/lib/domain';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const demo = process.env.NEXT_PUBLIC_PILOT_MODE === 'demo';
    let state: State;

    if (demo) {
      if (process.env.VERCEL === '1') {
        return NextResponse.json({ error: 'Demo modu yayında kapalıdır' }, { status: 403 });
      }
      state = getState(accounts[0]);
    } else {
      const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
      if (!token) return NextResponse.json({ error: 'Giriş yapın' }, { status: 401 });
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !anon) return NextResponse.json({ error: 'Sunucu ayarları eksik' }, { status: 503 });

      const client = createClient(url, anon, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { data, error } = await client.rpc('pilot_state');
      if (error || !data) return NextResponse.json({ error: 'Veri okunamadı' }, { status: 401 });
      state = data as State;
      if (state.profile.role !== 'admin') {
        return NextResponse.json({ error: 'Yalnızca İK erişebilir' }, { status: 403 });
      }
    }

    const rateParam = Number((req.nextUrl.searchParams.get('rate') ?? '').replace(',', '.'));
    const unitRate = Number.isFinite(rateParam) && rateParam > 0 ? rateParam : null;

    const wb = new ExcelJS.Workbook();
    wb.creator = 'SeferPlan';
    wb.created = new Date();
    const ws = wb.addWorksheet('Sefer Hakedis Mutabakat');

    ws.columns = [
      { header: 'Tarih', key: 'date', width: 14 },
      { header: 'Durum', key: 'status', width: 15 },
      { header: 'Güzergâh', key: 'route', width: 24 },
      { header: 'Servis / Plaka', key: 'vehicle', width: 22 },
      { header: 'Şoför', key: 'driver', width: 20 },
      { header: 'Binen Yolcu', key: 'passengers', width: 14 },
      { header: 'Başlangıç Km', key: 'startKm', width: 15 },
      { header: 'Bitiş Km', key: 'endKm', width: 15 },
      { header: 'Sayaç Farkı (Km)', key: 'diffKm', width: 17 },
      { header: 'GPS Tahmini (Km)', key: 'gpsKm', width: 17 },
      { header: 'Birim Ücret (TL/Km)', key: 'rate', width: 19 },
      { header: 'Tutar (TL)', key: 'cost', width: 16 },
    ];

    const headerRow = ws.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    headerRow.alignment = { vertical: 'middle' };
    headerRow.height = 24;

    const statusLabel: Record<string, string> = {
      planned: 'Planlandı',
      active: 'Aktif',
      ended: 'Tamamlandı',
    };

    const sortedTrips = [...state.trips].sort((a, b) => b.service_date.localeCompare(a.service_date));
    for (const t of sortedTrips) {
      const route = state.routes.find((r) => r.id === t.route_id)?.name ?? '—';
      const v = state.vehicles.find((veh) => veh.id === t.vehicle_id);
      const driver = state.drivers.find((d) => d.id === t.driver_id)?.full_name ?? '—';
      const riding = state.trip_passengers.filter((p) => p.trip_id === t.id && !p.not_riding).length;
      const startKm = t.start_odometer_km != null ? Number(t.start_odometer_km) : null;
      const endKm = t.end_odometer_km != null ? Number(t.end_odometer_km) : null;
      const diffKm = startKm != null && endKm != null ? Number((endKm - startKm).toFixed(1)) : null;
      const cost = diffKm != null && unitRate != null ? Number((diffKm * unitRate).toFixed(2)) : null;

      ws.addRow({
        date: t.service_date,
        status: statusLabel[t.status] ?? t.status,
        route,
        vehicle: v ? `${v.label} (${v.plate})` : '—',
        driver,
        passengers: riding,
        startKm: startKm ?? '',
        endKm: endKm ?? '',
        diffKm: diffKm ?? '',
        gpsKm: Number(Number(t.total_km).toFixed(2)),
        rate: unitRate ?? '',
        cost: cost ?? '',
      });
    }

    const buffer = await wb.xlsx.writeBuffer();
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="seferplan-hakedis-${stamp}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Excel raporu oluşturulamadı' }, { status: 500 });
  }
}
