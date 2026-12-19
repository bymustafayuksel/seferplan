# Güvenlik Politikası (Security Policy)

SeferPlan'ın güvenliği bizim için önceliklidir. Gerçek zamanlı konum verileri, çoklu kurum izolasyonu (multi-tenancy) ve kullanıcı kimlik doğrulaması içerdiği için olası güvenlik açıklarını sorumlu bir şekilde bildirmenizi rica ederiz.

## Desteklenen Sürümler

| Sürüm | Destek Durumu |
| :--- | :--- |
| `main` / `v1.0.x` | Aktif olarak destekleniyor |
| Eski taslaklar | Desteklenmiyor |

## Güvenlik Açığı Bildirme

**Lütfen güvenlik açıklarını herkese açık (Public) Issue olarak açmayın.**

Bunun yerine:
1. GitHub üzerindeki **Security → Advisories → Report a vulnerability** bölümünü kullanarak gizli bildirim oluşturun (`https://github.com/bymustafayuksel/seferplan/security/advisories/new`).
2. Bildiriminize şunları eklemeye çalışın:
   - Etkilenen bileşen (`servis-pilot`, `servis-sofor-mobil` veya `supabase/` RPC)
   - Açığı yeniden üretme adımları
   - Olası etki ve varsa önerilen düzeltme

## Güvenlik İlkeleri

- **Gizli Anahtarlar:** `SUPABASE_SECRET_KEY` gibi yönetici anahtarları yalnızca sunucu ortamında kullanılır; istemci ve mobil uygulamalarda kesinlikle yer almaz.
- **Yetkilendirme & RLS:** Tüm PostgreSQL tablolarında Row Level Security (RLS) aktiftir; veri erişimi rol ve `company_id` denetimli `SECURITY DEFINER` RPC'ler üzerinden yapılır.
- **Giriş Koruması:** Kullanıcı adı ile girişlerde kalıcı hız sınırı (`pilot_login_guard`) uygulanır.
- **KVKK / Konum Gizliliği:** Çalışan telefonlarının konumu toplanmaz; yalnızca aktif seferdeki araç konumu işlenir ve sefer bitiminde silinir.
