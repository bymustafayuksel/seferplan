import test from 'node:test';
import assert from 'node:assert/strict';
import { isInsideStopZone, routeDeviationMeters, stopsAwayFromPassenger, summarizeStopsForDriver } from '../lib/geo.ts';
import type { Stop } from '../lib/domain.ts';

const stops: Stop[] = [
  { id: 's1', name: 'Merkez', latitude: 40.732, longitude: 31.601 },
  { id: 's2', name: 'Kalıcı Konutlar', latitude: 40.742, longitude: 31.615 },
  { id: 's3', name: 'OSB Girişi', latitude: 40.752, longitude: 31.630 },
];

test('geofence ve durak uzaklığı (@turf/turf) doğru hesaplanır', () => {
  assert.equal(isInsideStopZone({ latitude: 40.7325, longitude: 31.6015 }, stops[0], 250), true);
  assert.equal(isInsideStopZone({ latitude: 40.745, longitude: 31.62 }, stops[0], 250), false);

  const away = stopsAwayFromPassenger(
    {
      trip_id: 't1',
      latitude: 40.7322,
      longitude: 31.6012,
      accuracy: 12,
      speed: 8,
      recorded_at: new Date().toISOString(),
    },
    stops,
    's3'
  );
  assert.equal(away, 2);

  const deviation = routeDeviationMeters({ latitude: 40.742, longitude: 31.615 }, stops);
  assert.ok(deviation !== null && deviation < 50);
});

test('şoför durakta kim var özeti boş durakları pas geçilebilir işaretler', () => {
  const summary = summarizeStopsForDriver(
    [
      { route_id: 'r1', stop_id: 's1', sequence: 1 },
      { route_id: 'r1', stop_id: 's2', sequence: 2 },
    ],
    stops,
    [
      { trip_id: 't1', employee_id: 'e1', stop_id: 's1', pickup_time: '07:20', not_riding: true },
      { trip_id: 't1', employee_id: 'e2', stop_id: 's2', pickup_time: '07:30', not_riding: false },
    ],
    't1',
    'r1'
  );
  assert.equal(summary.length, 2);
  assert.equal(summary[0].isSkipRecommended, true);
  assert.equal(summary[0].boardingCount, 0);
  assert.equal(summary[1].isSkipRecommended, false);
  assert.equal(summary[1].boardingCount, 1);
});
