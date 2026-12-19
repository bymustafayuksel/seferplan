# Tek servis pilotu — 23 Ekim 2026

1. Dört kaynak Excel'in sayfa, başlık, tarih, personel ve durak yapısını salt okunur incele. Veriyi otomatik olarak gerçek hesaplara bağlama.
2. Sicil/kimlik, günlük vardiya, durak, güzergâh, araç, sefer ve yolcu atamalarını normalleştir. Belirsiz isim eşleşmelerini manuel onaya bırak.
3. Next.js mobil arayüz: çalışan, şoför, İK. Yerel gösterimde açıkça etiketlenmiş sentetik kişiler; gerçek modda Supabase Auth ve veritabanı yetkileri.
4. Şoför aktif seferde GPS paylaşır. Çalışandan konum istenmez. Son konum güncellenir, rota geçmişi biriktirilmez. Sefer sonunda son konum silinir.
5. Kendi seferini haritada görme, binmeme tercihi, yönetici atamaları, tazelik kontrolü ve yaklaşık ETA.
6. Derleme, kritik izin/konum/ETA testleri; HTTPS üzerinden iki telefonla kabul testi ve Vercel/Supabase kurulum kılavuzu.

Kapsam dışı: AI, rota optimizasyonu, QR, PDKS, bordro, hakediş, ERP, arka planda kesintisiz GPS ve push bildirimi.
