# Pilot uygulama: veri girişinden bağımsız eksikler

23 Ekim 2026. Bu inceleme kaynak kod üzerinden yapıldı. Canlı hesapların parolaları kullanılmadı, gerçek GPS veya iki telefon testi yapılmadı. Son geliştirmede geçen 15 otomatik test ve derleme, aşağıdaki eksik akışların doğrulandığı anlamına gelmez.

## Önce düzeltilecek davranışlar

1. **Oturum kaybı ve GPS:** `app/page.tsx` içinde periyodik istek başarısız olursa hata gösteriliyor; oturum reddedildiğinde mevcut ekranı temizleyip konum izleyicisini kapatan ortak akış ve Auth durum dinleyicisi yok. Başka sekmede çıkış veya oturum kaybında araç noktası sunucuda reddedilse de cihazdaki GPS izleyicisi açık kalabilir. Genel bağlantı hataları ile oturum hataları ayrılmalı; oturum kaybı GPS'yi kapatıp girişe döndürmeli.

2. **Açık kalan sefer:** `pilot_action` yalnızca atanmış şoförün seferi bitirmesine izin veriyor. Telefon kapanır veya şoför hesabına erişilemezse İK'nın gerekçe kaydederek açık seferi kapatma yolu yok. Aktif sefer aynı aracın/şoförün yeni seferini engeller. Yetkili kapatma, zaman/aktör/gerekçe kaydı ve konum silme aynı işlemde olmalı.

3. **Eşzamanlı yönetim:** `app/api/admin/route.ts` önce aktif sefer sayısını okuyor, sonra ayrı istekte temel kaydı değiştiriyor. Arada şoför sefer başlatırsa aktif seferde değişiklik yasağı aşılabilir. Kontrol ve değişiklik, sefer başlatmayla uyumlu kilitleme kullanan bir veritabanı işlemi olmalı.

4. **Bağlantı ve kayıt sonucu:** Ortak çevrimdışı/yeniden bağlanma durumu yok. `AdminManagement` içinde kayıt başarılı olup ardından liste yenileme başarısız olursa işlem başarısız gibi gösterilebilir. Kaydetme sonucu ile liste yenileme ayrı ele alınmalı. Tekrarlanan sefer oluşturma isteğinin aynı seferi iki kez üretmesini engelleyen istek kimliği yok.

## Günlük operasyon eksikleri

- Planlı seferin tarihini, aracını ve şoförünü düzenleme; planlı seferi iptal etme; yolcuyu seferden çıkarma yok. Mevcut akış yalnızca oluşturma ve yolcu ekleme/güncelleme sunuyor.
- Önceki günün seferini/yolcu listesini yeni tarihe kopyalama yok. Kopyalama eklenirse binmeme tercihi, konum, mesafe ve sefer durumu yeni güne taşınmamalı; vardiya çelişkileri gösterilmeli.
- Kullanıcı hesabını pasife alma, yeniden açma ve e-postasız hesapların unutulan şifresini İK tarafından sıfırlama yok. Kişinin kendi şifresini değiştirmesi var. Mevcut hesapta rol değişikliği arayüzü yok.
- Durak/güzergâh/araç/personel arşivleme yok; güzergâhtan durak çıkarma yok. Geçmiş seferlerin referansları korunarak geliştirilmesi gerekiyor.
- Kim hangi atamayı/kullanıcıyı değiştirdi, kim seferi yetkili kapattı sorularını cevaplayan uygulama işlem geçmişi yok.

## Kilometre ve maliyet

- `schema.sql` mesafeyi yalnızca iyi GPS doğruluğu ve en fazla 30 saniye aralıklı noktalar arasında biriktiriyor. Uzun bağlantı boşluğu/arka plan kesintisinde mesafe eksik kalabilir; kayıp ölçüm süresi veya güvenilirlik etiketi tutulmuyor.
- Başlangıç/bitiş araç kilometre sayacı, GPS ile karşılaştırma, gerekçeli düzeltme ve düzeltme geçmişi yok. Maliyet için doğrulanmış mesafe kabulü henüz kurulmuş değil.
- Tarih/araç bazında sefer geçmişi ve toplam kilometre raporu, birim km bedeli ile tahmini maliyet ve dışa aktarma yok. Bu, bordro/hakediş entegrasyonu eklemeden sınırlı bir pilot raporu olarak ele alınabilir.

## Telefon ve yayın

- Mobil uyumlu web ekranları var; uygulama simgesi/manifest ile ana ekrana kurulum akışı yok.
- Web GPS'i mevcut kodda sekme arka plana geçince bilerek duraklatılıyor. Kesintisiz arka plan takibi bu sürümün yeteneği değil; gerçek Android/iPhone davranışı ölçülmeden böyle bir vaat verilmemeli.
- Yaklaşma bilgisi yalnızca açık ekranda gösteriliyor; arka plan push bildirimi yok. Yol/trafik tabanlı ETA yok; mevcut ETA kuş uçuşu yaklaşımı.
- HTTPS yayını, gerçek telefon izinleri, kilit ekranı, internet kesilip gelmesi ve iki ayrı rol arasında uçtan uca kabul testi henüz doğrulanmadı.

## Yayın öncesi kontroller

- Giriş denemesi sınırlaması `app/api/login/route.ts` içinde sunucu belleğinde. Yeniden başlatma veya birden fazla sunucu örneğinde kalıcı değil. Yayın için ortak ve süreli bir sınırlandırma gerekli.
- Yeni İK API'sinin çalışan/şoför/anonim isteklerini reddetmesi ve hesap açma/şifre değiştirme akışları için HTTP/tarayıcı entegrasyon testleri eksik. Mevcut testler ağırlıklı olarak SQL, iş kuralları ve hazırlık durumunu kapsıyor.
- Eski konumu fiziksel silen `cleanup.sql` var; canlı Cron kurulumunun gerçekten çalıştığı bu incelemede doğrulanmadı. Dosyanın bulunması, görevin kurulu olduğu anlamına gelmez.
- `VERIFICATION.md` eski sürümdeki 11 test ve ilk demo incelemesini anlatıyor; yeni özelliklerin test kapsamı ve canlı kurulum durumu ile güncellenmeli.

## Önerilen geliştirme sırası

1. Oturum/GPS kapanışı, bağlantı durumları, kayıt sonuçları ve eşzamanlılık düzeltmeleri.
2. Sefer düzenleme/iptal, gerekçeli yetkili kapatma, yolcu çıkarma ve işlem geçmişi.
3. Hesap pasifleştirme ve şifre sıfırlama; günlük planı kopyalama.
4. Kilometre ölçüm kalitesi, sayaç karşılaştırması ve basit araç/sefer raporu.
5. Ana ekrana kurulum, HTTPS yayını ve gerçek telefon kabul testleri.

Arka plan GPS, push ve trafik tabanlı ETA ilk saha denemesinin sonucuna göre ayrıca önceliklendirilebilir. AI, rota optimizasyonu, QR ve ERP bu listeye eklenmedi.
