# SeferPlan · Ücretsiz Karayolu Rota Motoru (`Project-OSRM/osrm-backend`)

SeferPlan varsayılan olarak hiçbir dış servise ihtiyaç duymadan `@turf/turf` ve Haversine ile kuş uçuşu yaklaşma / durak çemberi (geofence) hesabı yapar.

Kuş uçuşu yerine **gerçek karayolu kilometresi** (araç sayacı mutabakatı için ikinci doğrulama) ve **gerçek yol ağı üzerinden dakika bazlı varış tahmini (ETA)** istediğinizde Google Maps API faturası ödemeden kendi sunucunuzda `Project-OSRM` çalıştırabilirsiniz:

```powershell
mkdir osrm\data
Invoke-WebRequest -Uri "https://download.geofabrik.de/europe/turkey-latest.osm.pbf" -OutFile "osrm\data\turkey-latest.osm.pbf"
docker compose -f osrm\docker-compose.yml --profile prep run --rm osrm-prep
docker compose -f osrm\docker-compose.yml up -d osrm
```

Ardından `.env.local` içine `OSRM_BASE_URL=http://127.0.0.1:5000` eklemeniz yeterlidir; `lib/geo.ts` otomatik olarak gerçek yol mesafesini kullanır, OSRM kapalıysa kesintisiz biçimde yerel hesaba geri döner.
