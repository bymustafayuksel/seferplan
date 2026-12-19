# Doğrulama — 23 Ekim 2026

## Güvenilirlik güncellemesi

Son sürümde 18 otomatik test ve üretim derlemesi geçti. Ek testler: HTTP 401 ile servis hatasının ayrılması; yazma isteğinde belirsiz sonucun otomatik tekrarlanmaması; istek kimliğiyle aynı seferin tek kez oluşturulması; aktif sefer varken kayıt değişikliğinin reddi; İK kapatma yetkisi ve gerekçe zorunluluğu; kapatma sırasında GPS silinmesi; yinelenen kapatmanın ikinci işlem kaydı üretmemesi. SQL güncellemesi gömülü PostgreSQL üzerinde denendi.

Bu sürüm için canlı Supabase'de `supabase/reliability.sql` uygulanması gerekiyor. Yerel test, canlı migration uygulandığı anlamına gelmez. Gerçek çok bağlantılı eşzamanlılık, tarayıcılar arası oturum kapanışı ve iki fiziksel telefonda GPS kesinti testi henüz yapılmadı. Aşağıdaki ilk sürüm notları tarihsel doğrulama kapsamını anlatır; güncel test sayısı 18'dir.

## Geçen kontroller

- Next.js 16.4.2 / React 19.3.1 / TypeScript 5.9.3 ile üretim derlemesi geçti.
- TypeScript kontrolü geçti.
- 11 otomatik test geçti: İstanbul gün sınırı, GPS doğruluğu ve zaman kontrolü, temel ETA, yaklaşma, rol doğrulama ve gömülü PostgreSQL güvenlik testi.
- PostgreSQL testinde gerçek `schema.sql` çalıştırıldı: anonim erişim, doğrudan tablo okuma, çalışan tarafından şoför işlemi, atanmamış sefer erişimi ve aynı şoföre ikinci aktif sefer reddedildi. Çalışanın diğer yolcuları göremediği ve başka yolcunun tercihini değiştiremediği kontrol edildi. Konum yalnızca aktif seferde kabul edildi; sefer sonunda fiziksel silme doğrulandı.
- Yerel HTTP testi üç ayrı imzalı oturumla geçti: çalışan/şoför/İK, sentetik GPS yazımı ve okunması, binmeme tercihi, sefer sonu konum silme, yabancı Origin isteğinin reddi.
- Tarayıcıda üç rolün ekranları açıldı. Çalışanın vardiya/durak/servis bilgisi ve harita döşemeleri göründü. Binmeme seçimi kaydedildi; İK ekranında “Binmeyecek” ve yolcu sayısı güncellendi. Şoför ekranında bilgilendirme seçilmeden başlatma düğmesinin kapalı olduğu görüldü.
- Yaklaşık 617 px genişlikte mobil düzen görsel olarak incelendi; yatay veri tablosu kendi kaydırma alanında. `preview.png` çalışan ekranının gerçek tarayıcı görüntüsüdür.

## Henüz doğrulanmayanlar

- Gerçek Android/iPhone GPS izinleri, ekran kilidi ve mobil internet davranışı. Testte konum sunucuya sentetik değer olarak gönderildi; bu bilgisayardan gerçek konum alınmadı.
- Canlı Supabase projesine migration/Auth kurulumu, Cron görevi ve iki fiziksel telefon arasında uçtan uca test. Gömülü PostgreSQL testi bunların yerine geçmez.
- Kullanıcının kimliği/sicili ve seçtiği servis, gerçek şoför/araç/durak koordinatları. Demo atamaları sentetiktir; Excel kayıtları gerçek hesaplara otomatik bağlanmadı.
- Vercel dağıtımı, hesap planının uygunluğu ve bulut URL'si. Bu milestone yerel çalıştırma ve hazır dağıtım dosyalarıdır.
- Trafiğe ve gerçek yol güzergâhına göre ETA; bu sürüm yalnızca temel altyapıyı içerir. Push bildirimi yoktur.

Kaynak dosyaların hiçbirine yazılmadı. Excel'in ham kişisel verisi uygulama paketine dahil edilmedi. Testlerin oluşturduğu demo sefer değişiklikleri HTTP testinden sonra geri alındı; UI'da denenen “binmeyeceğim” tercihi örnek veri olarak kalabilir.
