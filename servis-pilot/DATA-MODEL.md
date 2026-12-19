# Excel incelemesi ve normalleştirme

Dosyalar önceki sohbetin eklerinden 23.10.2026 tarihinde salt okunur olarak açıldı. Sayfa XML'leri, dolu hücreler ve birleşimler incelendi. Hiçbir kaynak değiştirilmedi. Tam hücre dökümü çalışma alanındaki `work/excel-raw.json` içinde kişisel veri içerir; uygulamaya, Git'e veya buluta yüklenmemelidir.

| Dosya | Sayfa | Gözlenen yapı |
|---|---:|---|
| 2026 VARDİYA LİSTESİ | 45 | Haftalık yatay vardiya blokları. 26 EKİM: B/C/D, F/G/H, J/K/L; sicil, isim, bölüm. Önceki haftalarda A/B/C, E/F/G, I/J/K. FORMAT şablonu veri değildir. |
| 2026 SERVİS GÜZERGAHI | 42 | Ana personel listesi 114 satır; A isim, B saat, C durak. 43 farklı metin değeri, bunlardan biri `-`; 42 adlandırılmış durak, 3 kayıtta durak eksik. Haftalık sayfalarda vardiya saati ve servis başlıklarıyla ayrılan dikey bloklar var. Bazı listeler F/G/H gibi yan sütunlarda da bulunuyor. |
| PAZAR MESAİ | 29 | Sicil, isim, bölüm ve vardiya; sütun yerleşimi haftaya göre değişiyor. 25 EKİM sayfasının B1 başlığı 18.10.2026: tarih çelişkisi. |
| PAZAR SERVİS | 23 | Başlık, servis bloğu, sıra, isim, saat, durak. Eski sayfalarda ek sayısal sütun var; bunun sicil olduğu varsayılamaz. 25 EKİM sayfasının A1 başlığı 16.08.2026 ve ilk blokta isimler boş: doğrulanmadan sefer üretilemez. |

26 EKİM vardiya sayfasındaki B/F/J sütunlarında toplam 71/36/22 sicilli satır var. Başlıklar ayrıldığında normal 08–16 / 16–00 / 00–08 blokları 55 / 24 / 21 kayıt; F44/J44 altındaki 08–20 / 20–08 blokları 12 / 1 kayıt; B64 altındaki pazar listesi 16 kayıttır. Toplam 129 satır günlük tekil kişi sayısı değildir: aynı sicil farklı plan bloklarında tekrar edebiliyor. Başlık bağlamı ve mesai bölümleri ayrılmadan tekilleştirmek çalışma planını bozabilir.

## Kritik dönüşüm kuralları

- Sicil metin kimliktir; birincil anahtar değildir. `employees.id` UUID, sicil unique olur. Tarihsel sicil/isim çelişkileri staging'de bekletilir; son kaydı sessizce kazanmış saymayız.
- Servis listesinde sicil yok. Türkçe büyük/küçük harf, fazla boşluk temizliği yalnızca eşleşme adayı üretir. İsim değişikliği ve benzer isimler admin tarafından doğrulanır; bulanık eşleştirme otomatik yayınlanmaz.
- `XX:00:00`, `XX:15:00` geçerli saat değildir. Ham metin korunur, kesin biniş saati null bırakılır; saat kısmı İK tarafından tamamlanır. Dakikayı vardiya saatine kendiliğinden eklemeyiz.
- Sayfa adı ve hücre başlığı tarihleri çelişiyorsa içe aktarım bloke edilir. `19 EKİM` ve `19 EKİM 2` revizyon adaylarıdır, otomatik birleştirilmez.
- `(RAPOR)` gibi notları isimden ayırmak gerekir. Pilot uygulamada sağlık gerekçesi saklanmaz; yalnızca servis ataması yapılmaması için operasyonel uygunluk kullanılır.
- `-` durak değildir. Durak adları koordinat sağlamaz. Pilot durak koordinatları kullanıcı/şoför tarafından sahada doğrulanmalıdır; otomatik geocoding yoktur.
- Haftalık plan günlük tarihli kayıtlara açılır; yalnızca başlıktaki doğrulanmış günler. Pazar mesaisi ayrı günlük kayıt olarak İK onayıyla normal planın yerini alır. İki farklı vardiya/sefer sessizce üst üste yazılmaz.
- Gece vardiyasında bitiş ertesi gündür. İstanbul saat dilimi kullanılır. Servis tarihi, vardiya başlangıç tarihinden ayrı tutulur: gece yarısı öncesi biniş mümkündür.

## Pilot ilişkisel model

Tek fabrika için tek veritabanı projesi kullanılır. Çok müşterili SaaS kapsam dışıdır.

| Tablo | Ana alanlar ve ilişki |
|---|---|
| profiles | auth.users.id → rol: admin / driver / employee; ad. Kullanıcı kendi rolünü değiştiremez. |
| employees | id, unique personnel_no, profile_id unique, full_name, department |
| stops | id, name, latitude, longitude; doğrulanmış durak konumu |
| routes | id, name |
| route_stops | route_id + stop_id PK, sequence unique(route_id, sequence) |
| vehicles | id, label, plate, capacity |
| shifts | id, label, starts_at time, ends_at time; gece devri ends_at ≤ starts_at |
| work_assignments | employee_id + work_date PK, shift_id; tarihe bağlı tek vardiya |
| trips | id, service_date, route_id, vehicle_id, driver_id → profiles, status, started_at, ended_at |
| trip_passengers | trip_id + employee_id PK, stop_id, pickup_time nullable, not_riding; kontrollü RPC durağın seferin rotasında olduğunu doğrular |
| trip_positions | trip_id PK, latitude, longitude, accuracy, speed nullable, recorded_at; yalnızca son konum |

Çalışan → günlük vardiya ve aynı gün atanmış sefer → araç/şoför/rota → kendi durağı. Dönüş için ayrı sefer açılabilir; pilot arayüzü ilk günlük seferi gösterir. İlk gerçek testte yalnızca bir giriş seferi planlanır.

## İçe aktarım sınırı

Bu milestone'da tüm fabrikanın verisi canlı sisteme aktarılmıyor. İnceleme gerçek kaynaklara dayanır; gösterim verileri sentetiktir. Kullanıcının sicili, seçtiği servis, şoför hesabı ve durak koordinatları doğrulanınca yalnızca bu alt küme İK panelinden atanır. Genel Excel yükleme arayüzü bu pilotta yoktur. SQL tabloları içe aktarımın hedefidir; otomatik yayından önce dosya/sayfa/hücre ve hata kaydı tutan staging aşaması sonraki adımdır.
