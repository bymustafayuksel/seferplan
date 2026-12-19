# SeferPlan · Kurumsal Servis, Vardiya ve Canlı Takip Platformu

**SeferPlan**, fabrika ve okul servisleri için geliştirilmiş; **Web (İK / Yönetici / Çalışan / Veli)** ve **Mobil (Şoför / Hostes / Çalışan / İK)** uygulamalarından oluşan uçtan uca bir servis yönetim ve canlı GPS takip platformudur.

[English README](./README.en.md) · [Canlı Demo](https://seferplan.vercel.app) · [Changelog](./CHANGELOG.md) · [Katkı Rehberi](./CONTRIBUTING.md) · [Güvenlik Politikası](./SECURITY.md) · [MIT Lisansı](./LICENSE)

[![CI](https://github.com/bymustafayuksel/seferplan/actions/workflows/ci.yml/badge.svg)](https://github.com/bymustafayuksel/seferplan/actions/workflows/ci.yml)

---

## Ekran Görüntüleri

<p align="center">
  <img src="./servis-pilot/public/seferplan-mark-light.svg" alt="SeferPlan Logo" width="88" height="88" />
  <br />
  <strong>SeferPlan</strong>
</p>

| Giriş Ekranı (Açık Tema) | Giriş Ekranı (Koyu Tema) |
| :---: | :---: |
| ![SeferPlan Açık Tema](./docs/screenshots/web-login-light.png) | ![SeferPlan Koyu Tema](./docs/screenshots/web-login-dark.png) |

---

## Temel Özellikler

### Roller ve İşlevler
- **İK / Kurum Yöneticisi (Web & Mobil):**
  - Gerçek zamanlı harita üzerinde aktif servisleri, araç konumlarını, durakları ve yaklaşma durumunu izleme.
  - Tek sayfa sekmeli çalışma alanı: **Canlı Takip**, **Sefer & Yolcular**, **Km & Hakediş**, **Tanımlar**.
  - **Çoklu Kurum & Sektör Modu:** Kurum adı ve çalışma modunu (**Fabrika** veya **Okul / Öğrenci**) dinamik olarak değiştirme (`companies.sector_mode`).
  - **Ekip, Araç, Güzergâh, Durak ve Vardiya Yönetimi:** Kullanıcı hesabı açma, şifre sıfırlama, hesabı pasife alma / aktifleştirme ve kalıcı silme (`pilot_delete_user`, `pilot_delete_employee`, `pilot_delete_trip`).
  - **Excel Vardiya/Yolcu İçe Aktarma & Hakediş Çıktısı:** `exceljs` ile şablon indirme, önizlemeli toplu yolcu atama (`/api/import-excel`) ve aylık km/hakediş mutabakat `.xlsx` raporu (`/api/hakedis`).
- **Şoför / Hostes (Mobil APK & Web):**
  - Tek dokunuşla sefer başlatma, arka planda ve ekran kilitliyken güvenli GPS konum paylaşımı, sefer sonu kilometre sayaç girişi.
  - **"Durakta Kim Var?"** akıllı özeti: Boş duraklar otomatik olarak *"Boş · Pas geç"* şeklinde işaretlenir.
  - **Okul Modu Yoklama & Güvenlik:** Öğrenci bazlı `Bindi ✓` / `İndi ✓` yoklaması (veliye anlık Web Push bildirimi) ve sefer bitiminde zorunlu *"Araç içi kontrol edildi, öğrenci kalmadı"* onayı.
- **Çalışan / Veli (Web PWA & Mobil):**
  - Kendi servis aracının canlı konumu, durak mesafesi ve tahmini varış süresi (ETA).
  - **"Bugün Binmeyeceğim"** bildirimi ve geri alma.
  - **Durak Bazlı Web Push:** Araç 2 durak / 350 m çevresine yaklaştığında ücretsiz VAPID Web Push bildirimi.

### Tasarım ve Kullanıcı Deneyimi
- **Kurumsal Kimlik:** Lacivert & Altın Kehribar renk sistemi (`#0B1120` / `#F59E0B` koyu, `#F4F6F9` / `#C26A04` açık tema; varsayılan açık tema), `Nunito` yazı tipi ve 2B Konum-S pin logosu.
- **Animasyon & Mobil Kokpit:** R1 GPS Radar tam ekran açılış animasyonu, A3 Lens Focus sekme geçişi, mobilde Ö2 Kokpit üst bar + Split-Dock alt gezinme ve iOS ikonları.

---

## Mimari ve Klasör Yapısı

```text
├── servis-pilot/               # Web Uygulaması (Next.js 16.5.1 + React 19 + TypeScript)
│   ├── app/                    # App Router sayfaları, API rotaları (/api/admin, /api/login, /api/pilot, /api/hakedis, /api/import-excel, /api/push)
│   ├── components/             # Yönetim, planlama, maliyet, Excel sihirbazı ve harita bileşenleri
│   ├── lib/                    # Alan tipleri, coğrafi hesaplama (@turf/turf), Web Push, dinamik etiketler, giriş koruması
│   ├── supabase/               # Veritabanı şeması ve sıralı SQL migration dosyaları
│   ├── tests/                  # Birim ve SQL entegrasyon testleri (node --test)
│   ├── e2e/                    # Playwright uçtan uca ve 3-rol sürüş simülasyonu testleri
│   └── public/                 # PWA manifest, Service Worker (sw.js), kurumsal ikonlar
│
└── servis-sofor-mobil/         # Mobil Uygulama (Expo SDK 58 + React Native + TypeScript)
    ├── App.tsx                 # Ana uygulama, Ö2 kokpit, Split-Dock, R1 Radar splash ve A3 geçiş
    ├── src/                    # Ekranlar, arka plan konum takibi, yenileme kuyruğu, tema ve ikonlar
    └── eas.json                # EAS Preview APK yapılandırması
```

---

## Teknoloji Yığını

| Katman | Teknolojiler |
| :--- | :--- |
| **Web Frontend & API** | Next.js 16.5.1 (App Router, Turbopack), React 19, TypeScript, Lucide Icons |
| **Mobil Uygulama** | Expo / React Native, `expo-location`, `expo-task-manager`, `expo-secure-store`, `lucide-react-native` |
| **Veritabanı & Yetkilendirme** | Supabase (PostgreSQL, Auth, RLS, `SECURITY DEFINER` RPC'ler, `pg_cron`) |
| **Harita & Coğrafi Hesaplama** | Leaflet, MapLibre GL, `@turf/turf` (geofence & durak mesafesi), OSRM |
| **Raporlama & Bildirim** | `exceljs` (.xlsx içe/dışa aktarım), `web-push` (VAPID PWA bildirimleri) |
| **Test & Kalite** | Node Test Runner (`node --test`), Playwright E2E, ESLint, TypeScript `tsc --noEmit` |

---

## Veritabanı Kurulumu (Supabase SQL Sırası)

Yeni bir Supabase projesinde `SQL Editor` üzerinden aşağıdaki dosyalar sırayla çalıştırılır:
1. `servis-pilot/supabase/schema.sql` — Temel tablolar, RLS ve çekirdek RPC'ler
2. `servis-pilot/supabase/username-login.sql` — Kullanıcı adı ile giriş altyapısı
3. `servis-pilot/supabase/admin-management.sql` — İK kayıt/kullanıcı yönetimi RPC'leri
4. `servis-pilot/supabase/reliability.sql` — Aktif sefer koruması, idempotency ve işlem logları
5. `servis-pilot/supabase/pilot-operations.sql` — Plan düzenleme, iptal, sayaç ve GPS kalite metrikleri
6. `servis-pilot/supabase/lifecycle-and-push.sql` — Hesap pasifleştirme ve Web Push abonelikleri
7. `servis-pilot/supabase/login-rate-limit.sql` — Kalıcı giriş hız sınırı (`login_attempts`)
8. `servis-pilot/supabase/multi-tenant-school.sql` — Çoklu kurum (`companies`) ve Okul/Fabrika modu
9. `servis-pilot/supabase/admin-delete.sql` — Kullanıcı, personel ve deneme seferi silme RPC'leri
10. `servis-pilot/supabase/cleanup.sql` — `pg_cron` ile eski konum temizliği *(opsiyonel)*

---

## Ortam Değişkenleri

Gizli anahtarlar depoya eklenmez. Örnek şablonlar `.env.example` içindedir:

**Web (`servis-pilot/.env.local`):**
```dotenv
NEXT_PUBLIC_PILOT_MODE=supabase
NEXT_PUBLIC_SUPABASE_URL=https://PROJE_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY=SUPABASE_SECRET_KEY
```

**Mobil (`servis-sofor-mobil/.env.local`):**
```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://PROJE_ID.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=SUPABASE_PUBLISHABLE_KEY
EXPO_PUBLIC_PILOT_WEB_URL=https://seferplan.vercel.app
```

---

## Yerel Geliştirme ve Testler

### Web (`servis-pilot`)
```bash
cd servis-pilot
npm ci
npm run dev          # http://127.0.0.1:3000
npm run typecheck    # TypeScript doğrulaması
npm test             # Birim ve SQL testleri (21 test)
npm run build        # Üretim derlemesi
npm run test:e2e     # Playwright E2E testleri
```

### Mobil (`servis-sofor-mobil`)
```bash
cd servis-sofor-mobil
npm ci
npm run typecheck    # TypeScript doğrulaması
npm test             # Konum politikası ve yenileme kuyruğu testleri (3 test)
npm run lint         # Expo ESLint kontrolü
npx expo start       # Expo Go önizlemesi
```

---

## Güvenlik ve Gizlilik (KVKK)
- Tablolarda **Row Level Security (RLS)** aktiftir; istemciler doğrudan tablo yazamaz, tüm işlemler yetki ve kurum izolasyonu denetleyen `SECURITY DEFINER` RPC'ler üzerinden yapılır.
- Çalışanların telefon konumu alınmaz; yalnızca aktif seferdeki araç konumu işlenir ve sefer bitiminde son konum silinir.
- Gerçek `SUPABASE_SECRET_KEY` ve `.env.local` dosyaları `.gitignore` ile korunur; mobil uygulamada gizli sunucu anahtarı kullanılmaz.
- Güvenlik açıklarını sorumlu bir şekilde bildirmek için [SECURITY.md](./SECURITY.md) dosyasına bakın.

## Katkıda Bulunma ve CI
- Katkı süreci, dal (branch) ve doğrulama kuralları için [CONTRIBUTING.md](./CONTRIBUTING.md) dosyasına bakın.
- `main` dalındaki her push ve PR için [GitHub Actions](./.github/workflows/ci.yml) otomatik olarak Web (`typecheck`, `test`, `build`) ve Mobil (`typecheck`, `test`, `lint`) kontrollerini çalıştırır.

## Lisans
Bu proje [MIT Lisansı](./LICENSE) altında lisanslanmıştır.
