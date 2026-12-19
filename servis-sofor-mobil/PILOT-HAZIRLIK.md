# Servisim pilot hazırlığı — 23 Ekim 2026

27 Ekim yazılım kapanış özeti için `YAZILIM-KAPANIS.md` dosyasına bakın. Aşağıdaki kayıt önceki hazırlık aşamasının tarihsel notudur.

Bu liste gerçek personel ve servis verileri girilmeden önce teknik durumun kaydıdır.

## Kodda hazır

- Şoförün yalnız aktif seferde GPS paylaşması; çalışanın yalnız kendi aracını görmesi. Çalışan telefonu konum istemez.
- Android ve iPhone için arka plan konum görevi yapılandırması. Expo Go QR denemesi yalnız ön planı doğrular.
- Mobil İK: sefer oluşturma, yolcu atama, planlı seferi düzeltme/iptal etme, yolcu çıkarma, açık kalan aktif seferi gerekçeyle kapatma.
- Şoför başlangıç/bitiş araç sayacı; İK ekranında sayaç farkı, GPS tahmini, GPS örnek/boşluk bilgisi ve geçici TL/km hesabı.
- Uzun sefer için Auth token yenilemesi; bağlantı kopunca eski GPS noktalarını telefonda biriktirmeden yeniden deneme.
- Android ve iOS JavaScript paketleme, mobil TypeScript, yerel PostgreSQL yetki/işlem testleri geçti. Bunlar fiziksel arka plan GPS davranışını doğrulamaz.

## Veriye geçmeden tamamlanacak kurulum

1. **Tamamlandı:** `reliability.sql` ve `pilot-operations.sql` canlı projede kurulu. Son dosya kullanıcı tarafından SQL Editor'de çalıştırıldı; yeni sayaç/kalite alanları salt okunur sorguyla doğrulandı.
2. En yeni Android önizleme derlemesinin tamamlandığını doğrula. İlk derleme `e9a89144-1043-419a-863a-03abb8b7816f` eski kodu içerir. Güncel kod derlemesi `e421e771-5222-4693-ba40-cb9a73a6aca9` olarak sıraya alındı. Yalnız yeni paketi testte kullan.
3. İlk gerçek İK hesabı mevcut e-postasına bağlıdır. Yeni mobil uygulamada kullanıcı adıyla giriş için ya güvenli HTTPS web giriş adresi kurulmalı ya hesap, mevcut parolası korunarak dahili kullanıcı adı kimliğine taşınmalıdır. Bu yapılmadan ilk İK hesabının mobil girişi doğrulanmış sayılmaz. İK web paneli mevcut hesapla çalışabilir.
4. iPhone'a imzalı önizleme kurmak için Apple Developer hesabı/cihaz kaydı gerekir. iOS JavaScript paketi hazırlanmış olması telefona kurulabilir IPA anlamına gelmez.

## Veri girildikten sonraki kabul testi

- Tek servis için gerçek şoför, çalışan, araç, güzergâh, durak, vardiya ve sefer atamalarını İK web panelinden gir.
- Şoför ve çalışan ayrı hesaplarla uygulamaya girsin. Çalışan cihazı konum izni istemesin.
- Şoför seferi başlatıp uygulamadan çıksın, sonra ekranı kilitlesin. Çalışan telefonunda taze araç konumu en az beş dakika izlenebilsin.
- İnterneti kesip geri aç; eski noktalar gecikmeli gönderilmesin. İK GPS boşluk süresini görsün.
- Şoför sayaç başlangıç/bitişini kaydetsin; İK gerçek sayaç farkı ile GPS tahminini karşılaştırsın.
- Şoför ve İK sefer bitirme akışlarını ayrı denesin; sefer bitince son GPS noktası silinsin.
- Aynı testleri iPhone şoför cihazında tekrarla. İşletim sistemi güç tasarrufu ve zorla kapatma davranışı ayrıca ölçülmeli.

Mağazalarda yayınlama, bildirim, trafik tabanlı ETA, günlük plan kopyalama ve kapsamlı maliyet/hakediş raporu bu küçük saha pilotunun parçası değildir. Uygulamanın arka planda güvenilir çalıştığı ölçüldükten sonra bunlara öncelik verilir.
