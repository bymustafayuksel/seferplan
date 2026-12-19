# Servisim — Android ve iPhone pilotu

## Android telefonda ekranları hemen görme

1. Telefon ve bilgisayarı aynı Wi-Fi ağına bağlayın.
2. Android'e SDK 58 ile uyumlu Expo Go uygulamasını [expo.dev/go](https://expo.dev/go) üzerinden yükleyin.
3. `baslat-mobil-onizleme.cmd` dosyasına çift tıklayın; açılan penceredeki QR kodunu Expo Go ile okutun. Pencereyi test boyunca açık bırakın.
4. İlk telefonda **Şoför olarak başla** seçin. Gösterilen 16 haneli test kodunu ikinci telefondaki **Çalışan olarak izle** ekranına girip **Canlı konuma bağlan** düğmesine basın. Şoför telefonunda **Telefon GPS’ini aç** düğmesine basıp ön plan konum iznini verin. İki telefon aynı QR uygulamasını kullanır; örnek sefer bilgileri veritabanına yazılmaz. Konum yalnız o test kodunun geçici Supabase Realtime kanalında yayınlanır. Kod rastgele üretilir; başka kişilere göndermeyin. Uygulama içindeki Şoför/Çalışan düğmeleriyle ekran değiştirirken GPS açık kalır. Expo Go şoför telefonu arka plana alınırsa veya kilitlenirse GPS durur; o test APK ile yapılır.

Bu hızlı önizleme Android ekran tasarımını görmek içindir. iPhone SDK 58 ile Expo Go kullanımı için özel dağıtım gerekebilir; iPhone ve Android'de gerçek giriş, arka plan GPS ve kilit ekranı testi için imzalı geliştirme/önizleme sürümü gerekir. İK panelinden oluşturulan yeni kullanıcı adları Supabase'e doğrudan giriş yapabilir. Eski, gerçek e-posta adresine bağlı hesapların kullanıcı adıyla girişi için web giriş servisi gerekir. Expo Go yerel denemesinde `EXPO_PUBLIC_PILOT_WEB_URL=http://192.168.0.23:3000` kullanılabilir; bu geliştirme bağlantısı yalnız güvenilen yerel ağ içindir. Kurulabilir sürümde yayınlanmış HTTPS adresi gerekir.

## Android'de gerçek şoför → çalışan GPS testi

`android-gps-testi-hazirla.cmd` dosyası Expo oturumunu açtırır, projeyi hesabınıza bağlar, yalnız public Supabase ayarlarını `preview` derlemesine ekler ve Android APK derlemesini başlatır. Expo hesabınızda oturum açmanız gerekir; şifrenizi sohbete yazmayın. Derleme bittiğinde Expo'nun verdiği kurulum bağlantısını hem şoför hem çalışan Android telefonunda açın. Expo Go bu testte kullanılmaz.

Veritabanında ayrı bir şoför ve çalışan hesabı, araca/şoföre atanmış aktif sefer ve çalışana bağlanmış yolcu kaydı bulunmalı. İK panelinde oluşturulmuş kullanıcı adları mobilde doğrudan giriş yapar. Şoför uygulamada seferi başlatıp konum iznini verir; çalışan kendi hesabıyla uygulamayı açar ve servis kartındaki canlı haritayı izler. Arka plan testi için şoför telefonu başka uygulamaya geçirip kilitler; en az beş dakika çalışan ekranında güncel konumun değiştiğini kontrol edin. Araç kullanırken telefonla etkileşmeyin.

Mobil harita OpenFreeMap vektör haritasını WebView içinde gösterir. Expo Go bu görüntüleyiciyi içerir; önceki APK'lar yeni harita kodunu içermez. Harita servisi veya görüntüleyici açılmazsa uygulama araç konumunu almaya devam eder ve tarayıcıda haritayı açma düğmesi gösterir.

Bu proje çalışan, şoför ve İK için telefona kurulan Expo/React Native uygulamasıdır. Aynı Supabase projesinin kullanıcıları ve `pilot_state` / `pilot_action` yetkileri kullanılır. Çalışan vardiya, durak, canlı araç ve servise binmeme ekranını; İK sefer, yolcu, atama, plan düzeltme/iptal ve sefer oluşturma ekranını kullanır. Temel kullanıcı/personel/durak kayıtları hâlâ web İK panelinden girilir. Gerçek hesaplarla ekran kilidi ve bağlantı kesintisi testi henüz yapılmadı.

## Davranış

- İK panelinden oluşturulan çalışan ve şoför hesapları kullanıcı adı/şifre ile doğrudan Supabase'e girer. Eski e-posta temelli hesaplar için web sunucusundaki `/api/mobile/login` kullanılır; Secret key mobil pakete girmez.
- Sefer başlamadan konum izni istenmez. Şoför paylaşım bilgilendirmesini seçip başlatmaya dokunduğunda ön plan ve arka plan izinleri istenir.
- Aktif seferde `expo-location` + `expo-task-manager` görevi, şoför başka uygulamadayken ve ekran kilitliyken konum göndermek üzere yapılandırılmıştır. Android bildirimli konum servisi, iPhone arka plan konum yeteneği kullanılır.
- Konum görevi React ekranı görünür olmasına bağlı değildir. Seferin hâlâ aktif ve sürücünün yetkili olduğunu kontrol eder. Sefer kapandığında veya oturum kaybolduğunda durur. Çıkış önce konum görevini kapatır.
- Yaklaşık 10 saniye gönderim hedeflenir; işletim sistemi aynı sıklığı garanti etmez. Yalnızca son 30 saniyeden, geçerli ve doğruluğu en fazla 100 metre olan son nokta gönderilir. Eski noktalar gönderilmez ve telefonda rota geçmişi saklanmaz.
- Bağlantı kesilirse görev yeni GPS noktalarını saklamadan yeniden bağlanmayı bekler. Sunucuya ulaşınca sefer/rol doğrulaması yapılır; sefer kapanmışsa veya oturum geçersizse paylaşım durur. Bağlantı boşluğu kilometrede eksik ölçüme yol açabilir; GPS örneği ve 30 saniyeyi aşan boşluk süresi İK ekranında gösterilir. Şoför araç sayacının başlangıç/bitiş değerlerini girebilir; İK sayaç farkını GPS tahminiyle karşılaştırıp TL/km deneme hesabı yapabilir. İlk GPS kilometresi hâlâ tahmindir.
- Kullanıcının uygulamayı zorla kapatması, izni kaldırması veya üreticinin güç yönetimi paylaşımı kesebilir. Bu kaynaklar uygulama zorla kapatılmışken kesintisiz GPS vaadi içermez.

## Bağlantı

`.env.local` içine yalnız public değerler konur:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://PROJE.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
EXPO_PUBLIC_PILOT_WEB_URL=https://YAYINDAKI_PILOT
```

Mevcut yerel kurulumda URL ve publishable anahtarı aktarıldı; web HTTPS adresi boş bırakıldı. Yeni hesaplar doğrudan giriş yapabilir; ilk gerçek e-posta hesabının kullanıcı adıyla girişi için web sunucusunu HTTPS altında yayınlamak gerekir. Supabase Secret key yalnız web sunucusunun `SUPABASE_SECRET_KEY` ortam değişkeninde kalır.

Web kurulumu `schema.sql`, `username-login.sql`, `admin-management.sql`, `reliability.sql`, `pilot-operations.sql` sırasını kullanır. Son dosya plan düzeltme/iptal, GPS kalite sayaçları ve araç sayacı için gereklidir. Aktif şoför hesabı ve ona atanmış sefer İK panelinden oluşturulur.

## Telefona kurulan test sürümleri

Expo Go bu arka plan testi için kullanılmaz. Expo projesi `servisim-pilot/servisim-mobil` hesabına bağlandı. Android paket kimliği `com.servispilot.servisim` olarak ayarlandı.

1. `npm ci` ile bağımlılıkları kurun.
2. Expo hesabında oturum açın. Oturum ve imzalama bilgilerini sohbette paylaşmayın.
3. `preview` profilinde public Supabase URL ve publishable key bulunur; Secret key mobil pakete eklenmez.
4. Android: `npx eas-cli build --profile preview --platform android`. Internal APK telefona kurulur.
5. iPhone: Apple Developer hesabı, cihaz kaydı ve imzalama gereklidir. `npx eas-cli device:create` ile test cihazını kaydedip `npx eas-cli build --profile preview --platform ios` çalıştırılır. Bu Windows bilgisayarda yerel iOS derlemesi yerine EAS bulut derlemesi kullanılabilir.

Android EAS derlemesi başlatıldı; kurulabilir dosyanın tamamlandığı ayrıca kontrol edilmelidir. Apple hesabı ve iOS imzalama henüz yapılmadı. `development` profiliyle testte `npx expo start --dev-client` gerekir. `preview` sürümü geliştirme sunucusuna bağlı olmayan saha testi içindir.

## İki platformda kabul testi

Her testte çalışan web ekranında son konumun taze olduğunu kontrol edin. Şoför sürüş sırasında ekranla etkileşmemeli; testi araç kullanmayan kişi gözlemlemeli.

1. Şoför giriş yapar; sefer başlamadan konum izni veya gönderimi olmamalı.
2. Sefer başlatılır; Android'de bildirimli servis, iPhone'da konum göstergesi doğrulanır.
3. Başka bir uygulamaya geçilip en az beş dakika izlenir. Ayrı çalışan cihazında konum güncellenmeli.
4. Telefon ekranı en az beş dakika kilitlenip aynı kontrol yapılır.
5. Kısa ve iki dakikadan uzun internet kesintileri denenir; eski GPS yığını sunucuya gönderilmemeli, yeniden bağlanınca yalnız güncel konum gelmeli ve kalite boşluğu kayda geçmeli.
6. İK seferi kapatır; sonraki doğrulamada görev durmalı. Sunucu bitmiş sefere konum kabul etmemeli.
7. Şoför paylaşımı duraklatır ve çıkış yapar; bildirim/konum görevi kapanmalı.
8. İzin kaldırma, uygulamayı zorla kapatma ve telefonun güç tasarrufu ayrı denenir; bunlar normal arka plana geçme ile karıştırılmamalı.

## Yerel doğrulama ve açık sınırlamalar

TypeScript denetimi, iki GPS veri süzme testi ve Android/iOS JavaScript paketleme kontrolü yapıldı. Bunlar gerçek işletim sisteminde izin, ekran kilidi ve servis davranışını doğrulamaz.

Paket denetimi Expo araç zincirindeki `node-forge <=1.4.0` için GHSA-86w9-cpqp-85rv uyarısını ve buna bağlı toplam dört yüksek önem bulgusunu bildirdi. Denetlenen kayıt defterindeki en güncel sürüm 1.4.0 olduğu için otomatik düzeltme yapılmadı. `npm audit fix --force` önerisi Expo'yu eski 44 sürümüne indirdiğinden uygulanmadı. İmzalı saha dağıtımı öncesi güncel Expo/araç zinciri düzeltmeleri yeniden değerlendirilmelidir.

Kaynaklar: [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/), [Expo TaskManager](https://docs.expo.dev/versions/latest/sdk/task-manager/), [Supabase Auth](https://supabase.com/docs/reference/javascript/auth), [Araç zinciri uyarısı](https://github.com/advisories/GHSA-86w9-cpqp-85rv).
