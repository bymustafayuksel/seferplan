# Servisim pilotu — yazılım kapanış durumu

27 Ekim 2026. Kapsam: tek servis, İK, şoför ve çalışan. Bu belge kaynak kodu ve yerel derlemeyi değerlendirir; gerçek telefon kabul testi sonucunu temsil etmez.

## Pilot yazılımında hazır

- İK sefer oluşturur, planlı seferi düzenler/iptal eder, yolcu atar/çıkarır, açık seferi gerekçeyle kapatır.
- Şoför sefer başlatır/bitirir, aktif seferde GPS paylaşır, araç sayacını girer.
- Çalışan vardiyasını, servisini, durağını ve güncel araç konumunu görür; binmeme tercihini değiştirir. Çalışan GPS izni istenmez.
- İK araç sayacı farkını, GPS mesafe tahminini ve konum boşluğunu görür; geçici TL/km hesabı yapar.
- Açık/koyu tema ve üç role uygun mobil menü bulunur. QR GPS deneme paneli yalnız geliştirme sürümündedir.
- Web ve mobil haritalar OpenFreeMap vektör haritasını kullanır. Webdeki engellenen OSM raster döşemesi kaldırıldı.
- Mobil sefer oluşturma isteği aynı istek kimliğini belirsiz sonuçtan sonra yeniden kullanır; kayıt sonrası yenileme hatası ayrı bildirilir.

## Geçen yerel kapılar

- Web: 19 otomatik test, TypeScript ve üretim derlemesi.
- Mobil: 2 konum süzme testi, TypeScript, Expo lint, Expo Doctor 20/20, Android ve iOS JavaScript paketleme.
- Web giriş ekranı açık ve koyu temada tarayıcıda görsel olarak incelendi.

## Telefon testinden önce gereken kurulum

1. Eski e-posta hesabının mobilde kullanıcı adıyla girişi için web uygulamasını HTTPS üzerinde yayınla ve mobil `EXPO_PUBLIC_PILOT_WEB_URL` değerini bu adrese ayarla. İK panelinden yeni açılan hesaplar doğrudan mobil giriş yapabilir.
2. Güncel kodla Android önizleme APK'sını oluştur. Önceki APK son görsel ve harita düzeltmelerini içermez.
3. iPhone önizlemesi için Apple Developer imzalama ve cihaz kaydı hazırla.

Telefonun arka plandaki gerçek GPS davranışı, haritanın cihazda açılması ve son görsel düzen bu kurulumdan sonraki kabul testinde doğrulanır. Expo CLI içindeki Zod bağımlılığı için npm audit uyarısı bulunuyor; Expo'nun önerdiği SDK sürümleri ve Doctor kontrolü geçiyor. `npm audit fix --force` SDK'yı eski sürüme indirdiği için uygulanmadı.

Günlük plan kopyalama, push bildirim, trafik tabanlı ETA, rota optimizasyonu ve kapsamlı maliyet raporu tek servis pilotunun kapsamı dışındadır.
