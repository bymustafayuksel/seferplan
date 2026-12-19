import { point, lineString } from '@turf/helpers';
import turfDistance from '@turf/distance';
import pointToLineDistance from '@turf/point-to-line-distance';
import type { Passenger, Position, Stop } from './domain';

export type GeoPoint = { latitude: number; longitude: number };

export type DriverStopSummary = {
  sequence: number;
  stop: Stop;
  boardingCount: number;
  notRidingCount: number;
  isSkipRecommended: boolean;
  distanceMeters: number | null;
};

/**
 * Şoför ekranı için güzergâh duraklarını sıra numarasına göre özetler.
 * Binecek yolcusu kalmayan durakları "pas geçilebilir" olarak işaretler.
 */
export function summarizeStopsForDriver(
  routeStops: { route_id: string; stop_id: string; sequence: number }[],
  stops: Stop[],
  passengers: Passenger[],
  tripId: string,
  routeId: string,
  vehicle?: Position
): DriverStopSummary[] {
  const tripPassengers = passengers.filter((p) => p.trip_id === tripId);
  return routeStops
    .filter((rs) => rs.route_id === routeId)
    .sort((a, b) => a.sequence - b.sequence)
    .map((rs) => {
      const stop = stops.find((s) => s.id === rs.stop_id);
      if (!stop) return null;
      const atStop = tripPassengers.filter((p) => p.stop_id === stop.id);
      const boardingCount = atStop.filter((p) => !p.not_riding).length;
      const notRidingCount = atStop.filter((p) => p.not_riding).length;
      return {
        sequence: rs.sequence,
        stop,
        boardingCount,
        notRidingCount,
        isSkipRecommended: boardingCount === 0 && notRidingCount > 0,
        distanceMeters: vehicle ? Math.round(geoDistanceMeters(vehicle, stop)) : null,
      };
    })
    .filter((item): item is DriverStopSummary => item !== null);
}

/** @turf/turf ile iki nokta arası metre cinsinden mesafe */
export function geoDistanceMeters(a: GeoPoint, b: GeoPoint): number {
  return turfDistance(
    point([a.longitude, a.latitude]),
    point([b.longitude, b.latitude]),
    { units: 'meters' }
  );
}

/** Aracın durağın geofence çemberi (varsayılan 250 m) içinde olup olmadığını döner */
export function isInsideStopZone(vehicle: GeoPoint, stop: GeoPoint, radiusMeters = 250): boolean {
  return geoDistanceMeters(vehicle, stop) <= radiusMeters;
}

/** Güzergâh durak dizisinden oluşturulan koridora göre aracın rotadan sapma mesafesi (metre) */
export function routeDeviationMeters(vehicle: GeoPoint, orderedStops: Stop[]): number | null {
  if (orderedStops.length < 2) return null;
  const line = lineString(orderedStops.map((s) => [s.longitude, s.latitude]));
  return pointToLineDistance(point([vehicle.longitude, vehicle.latitude]), line, {
    units: 'meters',
  });
}

/**
 * Sıralı güzergâh duraklarına göre aracın yolcunun durağına kaç durak uzakta olduğunu tahmin eder.
 * Harici rota API'si gerektirmez; "Servis 2 durak uzakta" bildirimi için temel oluşturur.
 */
export function stopsAwayFromPassenger(
  vehicle: Position | undefined,
  orderedStops: Stop[],
  passengerStopId: string
): number | null {
  if (!vehicle || orderedStops.length < 2) return null;
  const targetIndex = orderedStops.findIndex((s) => s.id === passengerStopId);
  if (targetIndex < 0) return null;

  let nearestIndex = 0;
  let nearestMeters = Infinity;
  for (let i = 0; i < orderedStops.length; i++) {
    const d = geoDistanceMeters(vehicle, orderedStops[i]);
    if (d < nearestMeters) {
      nearestMeters = d;
      nearestIndex = i;
    }
  }
  if (nearestIndex > targetIndex) return 0;
  return targetIndex - nearestIndex;
}

export type RoadRouteEstimate = {
  distanceMeters: number;
  durationSeconds: number;
  source: 'osrm';
};

/**
 * OSRM_BASE_URL tanımlıysa Project-OSRM üzerinden gerçek karayolu mesafesi ve süresini çeker.
 * Tanımlı değilse veya zaman aşımına uğrarsa null döner (uygulama kesintisiz yerel ETA'ya düşer).
 */
export async function fetchOsrmEstimate(
  from: GeoPoint,
  to: GeoPoint,
  baseUrl = process.env.OSRM_BASE_URL
): Promise<RoadRouteEstimate | null> {
  if (!baseUrl) return null;
  const cleanBase = baseUrl.replace(/\/$/, '');
  const coords = `${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${cleanBase}/route/v1/driving/${coords}?overview=false`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const body = (await res.json()) as {
      code?: string;
      routes?: { distance: number; duration: number }[];
    };
    const route = body.routes?.[0];
    if (body.code !== 'Ok' || !route) return null;
    return {
      distanceMeters: route.distance,
      durationSeconds: route.duration,
      source: 'osrm',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
