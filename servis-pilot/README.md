# Servisim · Tek servis pilotu

> Bu klasör web İK panelinin kaynaklarıdır. Şoförün ekran kilidinde konum paylaşımı için güncel telefon uygulaması `servis-sofor-mobil` klasöründedir. Aşağıdaki ilk web pilotu notları tarihsel kapsamı anlatır. Canlı veritabanında `reliability.sql` ardından `pilot-operations.sql` uygulanmadan yeni mobil plan/sayaç işlemleri kullanılamaz.

23 Ekim 2026 — Next.js 16 + React + TypeScript; gerçek telefon testi için Supabase Auth/PostgreSQL. Bir fabrika, bir araç, bir şoför ve ilk etapta bir çalışan. Veriler 5 saniyede bir sorgulanır; GPS en sık 10 saniyede bir gönderilir; rota geçmişi tutulmadan GPS noktalarından tahmini toplam km hesaplanır. Ek WebSocket sunucusu ve ücretli rota/ETA servisi yoktur.

## Yerel gösterimi aç

Bu bilgisayarda bağımlılıklar kuruldu ve `.env.local` yerel demo için hazırlandı. Proje klasöründe:

```powershell
npm.cmd run dev
```

Tarayıcı: http://127.0.0.1:3000. Çalışan, şoför veya İK demo hesabını seç. Gerçek modda rol seçimi yoktur; rol Supabase'deki yetkilendirilmiş profile bağlıdır.

Başka bilgisayara taşımak için Node.js 24 LTS, ardından `npm ci`, `.env.example` dosyasını `.env.local` olarak kopyalama ve `npm run dev` yeterlidir. Kilit dosyasını kullanın; `npm update` gerekli değildir. Yerel demo verisi `.local/state.json` içinde kalıcıdır; yalnızca tek Node süreci içindir. Demo girişleri şifresizdir ve gerçek personel verisi için kullanılmaz. Uygulama Vercel'de demo modunu reddeder. Yerel adres telefonun erişebileceği bir HTTPS adresi değildir.

## Bu sürümde çalışanlar

- Çalışan: İstanbul tarihine göre bugünkü vardiya, servis, durak ve planlanan biniş; kendi aracının haritadaki taze konumu; bugün binmeme ve geri alma.
- Şoför: kendisine atanmış seferi başlatma/bitirme, aktif seferde GPS, paylaşımı duraklatıp açma, yolcu listesi ve binmeme durumları.
- İK: pilot seferi oluşturma, tanımlı personele vardiya/durak/biniş saati atama ve değiştirme, kapasite kontrolü, yolcu tercihi ve son konumu görme.
- 250 metre yakınlık uyarısı ekranda görünür. Bildirim altyapısının ilk parçasıdır; arka planda push/SMS gönderilmez. ETA kuş uçuşu mesafe / anlık hız hesabıdır; trafik, yol ağı ve durak sırasını bilmez. Hız yoksa, GPS doğruluğu 100 metreden kötüyse veya konum 45 saniye eskiyse süre gösterilmez.

İK panelinde personel, araç, durak, güzergâh, güzergâh durak sırası ve vardiya ekleme/düzenleme vardır. Kullanıcı adı, ilk şifre ve rol ile çalışan/şoför/İK hesabı oluşturulabilir; mevcut kullanıcıların ad ve kullanıcı adı düzenlenebilir. Hesap açılan çalışanın sicili hesapsız bir personelde varsa o kayda bağlanır. Gerçek e-posta kutusu olmayan hesaplar için Auth içinde teslimat yapılmayan `.test` alanında dahili kimlik oluşturulur. Bu hesaplarda e-posta ile şifre sıfırlama kullanılmaz. Otomatik Excel içe aktarma henüz yoktur. İlişkiler ve kaynak bulguları `DATA-MODEL.md` içindedir.

## Gerçek test için Supabase

1. Ayrı bir pilot Supabase projesi aç. Mevcut üretim veritabanına kurma.
2. SQL Editor'de `supabase/schema.sql` dosyasını bir kez çalıştır. Tablolarda RLS açıktır, `anon` ve `authenticated` rollerinin doğrudan tablo erişimi kaldırılmıştır. Okuma/yazma yalnızca rol ve sefer atamasını denetleyen `pilot_state` / `pilot_action` fonksiyonlarıyla yapılır. Güvenlik anahtarı olarak service-role key kullanılmaz.
3. Auth > Users bölümünde İK, şoför ve senin için üç ayrı e-posta/şifre hesabı oluştur. Şifreleri kullanıcılar kendileri belirlesin; sohbete veya depoya yazma. Genel kullanıcı kaydını kapat. Kullanıcı açmak tek başına erişim sağlamaz; `profiles` kaydı gereklidir.
4. `supabase/setup-pilot.sql` içindeki üç e-postayı bu hesaplarla değiştir. Kullanıcının doğrulanmış sicil/adını, şoför/servis bilgilerini, gerçek kapasiteyi ve biniş durağının sahada doğrulanmış koordinatını gir. `example.invalid`, örnek plaka ve örnek koordinatlarla saha testine çıkma. Dosyayı SQL Editor'de çalıştır. Varsayılan biniş saati belirsizdir; İK doğrulayıp atama ekranından kaydeder.
5. Supabase Integrations > Cron bölümünde `pg_cron` etkinleştir; `supabase/cleanup.sql` dosyasını bir kez çalıştır. Bu, son konumu 2 dakika eskidikten sonraki ilk dakikalık görevde fiziksel olarak siler. Normal sefer bitişi konumu aynı işlem içinde hemen siler. Cron olmadan eski nokta UI'da gizlenir fakat sefer bitene kadar fiziksel olarak kalabilir.
5a. Mevcut pilot veritabanında `supabase/add-mileage-to-existing.sql` dosyasını bir kez çalıştır. Yeni veritabanı kuruyorsan `schema.sql` içinde toplam kilometre alanı zaten vardır.

6. `.env.local` dosyasında aşağıdaki değerleri tanımla. URL ve anon/publishable key tarayıcıda görünür; güvenlik veritabanındaki yetki denetimidir. Dashboard'dan proje URL'sini ve istemciye uygun anahtarı al. Secret/service-role anahtarı yazma.

```dotenv
NEXT_PUBLIC_PILOT_MODE=supabase
NEXT_PUBLIC_SUPABASE_URL=https://PROJE.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=ISTEMCI_ANAHTARI
```

7. Mod veya `NEXT_PUBLIC_` değerleri değiştiğinde sunucuyu yeniden başlat; üretim sürümünü yeniden derle. Üç hesapla ayrı tarayıcı profillerinde giriş yap. Tüm ana kayıtlar tanımlı olunca İK yeni tarihli sefer oluşturabilir. Yeni sefere yolcuları tekrar atamak gerekir; önceki günün yolcuları otomatik kopyalanmaz.

### Kullanıcı adıyla giriş — tek hesaplı ilk deneme

İlk çalışan hesabı `schema.sql` ve profil kurulum sorgusuyla eklendikten sonra SQL Editor'de `supabase/username-login.sql` dosyasını çalıştırın. İlk kullanıcı adı, Auth e-posta adresinin `@` öncesindeki küçük harfli kısmı olur. Giriş ekranı e-posta yerine bu adı ve mevcut parolayı ister.

`.env.local` içinde `SUPABASE_SECRET_KEY` değerini yalnızca sunucuda çalışan kullanıcı adı çözümleme rotası için doldurun. Bu değer `NEXT_PUBLIC_` ile başlamaz; uygulama tarayıcısına gönderilmez ve sohbette paylaşılmaz. Ayar değişince `Baslat.cmd` sunucusunu yeniden başlatın. Bu ilk yerel pilot akışı tek hesap içindir; ek kullanıcı adları eklenirken her Auth hesabına ayrı bir `profiles.username` tanımlanmalıdır.

### İK kayıt yönetimini etkinleştirme

SQL Editor'de `supabase/admin-management.sql` dosyasını çalıştırın. İlk hesabın profili `admin` olmalı. İK panelindeki Kullanıcılar sekmesinden yeni hesapları açabilirsiniz; şoförler de buradan şoför rolüyle eklenir. Hesap oluşturma, doğrulanmış oturum ve veritabanındaki güncel İK rolü kontrol edildikten sonra sunucuda gerçekleştirilir. Tarayıcı rollerine tablo yazma veya hesap oluşturma RPC yetkisi verilmez. Profil/personel kurulumu tek veritabanı işlemidir; başarısız olursa sunucu yeni Auth hesabını geri alır. Aktif sefer varken temel kayıt güncellemeleri engellenir. Sefer oluşturmak için güzergâhı, sıralı duraklarını, aracı, vardiyayı ve şoförü tanımlayın; ardından sefer ve yolcu ataması yapın.

### Güvenilirlik güncellemesi

Yukarıdaki kurulumlardan sonra `supabase/reliability.sql` dosyasını SQL Editor'de çalıştırın. Yeni uygulama sürümünde temel kayıt kaydetme bu güncellemeyi gerektirir. Güncelleme tablo verilerini silmez; sefer istek kimliği, gerekçeli İK kapatma kaydı ve ortak işlem kilidi ekler. Tek pilotta sefer geçişleri ve temel kayıt değişiklikleri aynı veritabanı kilidini kullanır. Bağlantısı kesilen sefer oluşturma isteğinin kimliği aynı sekmede sayfa yenilense de korunur; başarılı yanıt alınana kadar yeniden denemede aynı istek kullanılır.

Mobil pilot için bunun hemen ardından `supabase/pilot-operations.sql` çalıştırın. Bu güncelleme planlı sefer düzenleme/iptal, yolcu çıkarma, GPS boşluğu sayacı ve araç kilometre sayacı kaydını ekler. Her iki SQL dosyası mevcut verileri silmeden tekrar çalıştırılabilir; planlı sefer iptali ise İK ekranından yapılan ayrı ve onaylı bir işlemdir.

İK, yalnız aktif sefere en az 10 karakter gerekçe girip seferin bittiğini doğrulayarak müdahale edebilir. GPS son noktası kapatma işlemi içinde silinir; hesap, gerekçe ve zaman `pilot_operation_log` tablosuna kaydedilir. Bu kaydın yönetim ekranında gösterimi sonraki adımdır. Yerel demo modunda yetkili kapatma desteklenmez.

Oturum kaybı cihazdaki GPS izleyicisini durdurur ve giriş ekranına döndürür. Genel servis/ağ arızası oturumu kapatmaz. İnternet kesilince paylaşım duraklatılır, bağlantı dönünce aktif sefer ve önceden açık paylaşım yeniden kontrol edilir. Çevrimdışı GPS geçmişi biriktirilmez. Yazma isteğinin sonucu belirsizse otomatik yeniden gönderilmez.

## Vercel'e dağıtım

1. Yalnızca bu proje klasörünün kaynaklarını özel bir Git deposuna koy. `node_modules`, `.next`, `.local`, `.env.local`, Excel dosyaları ve `work/` dökümlerini gönderme. Bunların çoğu `.gitignore` ile zaten dışarıda.
2. Vercel'de depoyu içe aktar. Framework: Next.js; build: `npm run build`; Node.js: 24.x. Monorepo kullanıyorsan Root Directory bu proje klasörü olmalı.
3. Üç ortam değerini Preview ve Production'a ekle; mode mutlaka `supabase`. Sonra deploy et. Hazır proje erişimi ve hesaplar bu oturumda sağlanmadığı için harici deployment yapılmadı.
4. HTTPS bağlantısını iki telefonda aç. Vercel Deployment Protection varsa iki test kullanıcısının erişimini mevcut ekip ayarlarınla sağla. Uygulamadaki Supabase girişi ayrıca gereklidir.
5. İlk denemeyi test hesapları ve doğrulanmış tek durakla yap. Başarılı olunca pilot çalışan atamasını kullan. Şifreyle giriş kullanıldığı için magic-link yönlendirmesi gerekmiyor.

Vercel Hobby yalnızca kişisel/ticari olmayan kullanım içindir; fabrikanın iş kullanımını otomatik olarak ücretsiz saymayın. Mevcut uygun Vercel planınızı kullanın. Supabase Free küçük pilot için başlangıç seçeneğidir; ücretsiz projeler bir hafta hareketsizlikten sonra duraklatılabilir. Güncel koşullar: [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Vercel ticari kullanım](https://vercel.com/docs/limits/fair-use-guidelines), [Supabase fiyatlandırma](https://supabase.com/pricing).

## Beyaz yaka WhatsApp bildirimi

09:00-17:00 vardiyası, İK atama ekranındaki vardiya seçeneklerine eklendi. Beyaz yaka çalışanı “WhatsApp'ta mesajı hazırla” düğmesine dokunduğunda WhatsApp, “Bu serviste yokum.” metni hazır ve alıcı seçme ekranında açılır. Çalışan grubu seçip Gönder'e dokunur. WhatsApp'ın alıcı seçmeden hazır metin açan bağlantısı bu akışta kullanılır; grup davet bağlantısı doğrudan gruba gider fakat hazır metin taşımaz.

## İki telefonla kabul testi

Testi sürüş öncesi ve güvenli koşullarda yap. Sürüş sırasında şoför ekrana dokunmamalı; telefonu sabitle, ekranı açık tut ve araç kullanmayan bir test sorumlusu gözlemlesin.

| Adım | Beklenen sonuç |
|---|---|
| İK, bugüne sefer ve çalışana vardiya/durak atar | Çalışan hesabı yalnızca kendi atamasını görür. |
| Çalışan ekranı açar | Konum izni istenmez. Araç henüz görünmez. |
| Şoför seferi başlatır; konum izni verir | GPS yalnızca bu aktif sefere gönderilir. |
| İkinci telefondaki çalışan haritayı açar | GPS geldikten sonra araç görünür; normal ağda güncelleme aralığı yaklaşık 10–15 saniyedir. |
| Araç durağın 250 m çevresine gelir | Taze ve doğru GPS ile ekranda yaklaşma uyarısı görünür. |
| Çalışan “bugün binmeyeceğim” seçer | İK/şoför listesinde en geç sonraki 5 sn sorgusunda durum değişir. |
| Şoför internetini keser veya sayfayı arka plana alır | Konum gönderilemez/duraklar; 45 sn sonra araç gizlenir ve ETA durur. Sayfa öne gelince paylaşım açık bırakıldıysa tekrar denenir. |
| GPS izni reddedilir | Şoför anlaşılır hata görür; izin ayarından sonra paylaşımı yeniden açabilir. |
| Şoför seferi bitirir | GPS izleyicisi kapanır; araç noktası DB'den silinir. Yeni GPS isteği sunucuda reddedilir. |
| Başka çalışan hesabıyla giriş yapılır | Atanmamış seferin GPS'i ve başka çalışanların listesi dönmez. |
| Sefer bitirilmeden telefon kapanır | Görev Cron kuruluysa son nokta yaklaşık 2–3 dakikada silinir; sefer açık kalır ve şoför yeniden girip bitirir. |

Web GPS ekran kilidinde veya arka planda güvenilir değildir. İlk pilot önde açık ekranla sınırlandırılmıştır; arka planda kesintisiz takip ihtiyacı doğrulanırsa şoför için native uygulama ayrı karardır. [MDN Geolocation](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/watchPosition) HTTPS ve açık konum iznini şart koşar.

## Veri ve mahremiyet

Çalışan cihazında hiçbir konum API'si çağrılmaz. Sunucu konum yazma yetkisini yalnızca seferin atanmış şoförüne ve aktif durumuna verir. Konum geçmişi tutulmaz: sefer başına tek son nokta güncellenir. Çalışan yalnızca kendi seferini okuyabilir. Local demo belleğe bağlı imzalı HttpOnly oturum kullanır; sunucu yeniden başlatılırsa tekrar giriş gerekir.

Bu teknik veri minimizasyonu tasarımı, hukuki uygunluk onayı değildir. Gerçek kullanım öncesi fabrikanın yetkili kişisi veri işleme dayanağı, şoför bilgilendirmesi, hesap erişimleri ve Supabase/Vercel sunucu bölgeleri dahil aktarım koşullarını netleştirmelidir. Excel'deki sağlık notları bu pilota taşınmaz. Normal atamalar için saklama süresi ayrıca belirlenmelidir. GPS'yi istek gövdesi olarak uygulama loglarına yazdırmayın; sağlayıcı yedek/log politikaları ayrı değerlendirilir.

Harita döşemeleri OpenStreetMap sunucusundan gelir; harita sağlayıcısı IP/HTTP yönlendiren bilgisi ve görüntülenen bölgeyi görebilir. Uygulama çalışan koordinatı göndermez. Atıf görünürdür; toplu ön yükleme/çevrimdışı indirme yapılmaz. [Döşeme politikası](https://operations.osmfoundation.org/policies/tiles/) kapsamında küçük pilotta normal etkileşimli görüntüleme kullanılır; harita servisi garantili değildir.

## Doğrulama

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Node 24'ün yerleşik TypeScript desteği testleri çalıştırır. Testte gömülü PostgreSQL (PGlite) gerçek SQL şemasını uygular ve rol/erişim/konum kurallarını dener; canlı Supabase kurulumu yerine geçmez. HTTP testi, demo sunucusu açıkken `node tests/http-smoke.mjs` ile yürütülür; demo seferini başlatıp bitirir, yalnızca disposable demo verisiyle kullanın. Doğrulama sonuçları ve kalan sınırlar `VERIFICATION.md` içindedir.
