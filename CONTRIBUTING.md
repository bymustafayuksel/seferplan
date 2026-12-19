# Katkı Rehberi (Contributing to SeferPlan)

SeferPlan'a katkı sağlamak istediğiniz için teşekkürler! Aşağıdaki adımları izleyerek hızlıca geliştirme ortamınızı kurabilir ve Pull Request (PR) gönderebilirsiniz.

## 1. Geliştirme Ortamı

- **Node.js:** 24 LTS (Web `package.json` gereksinimi)
- **Paket Yöneticisi:** `npm` (kilit dosyalarını korumak için `npm ci` önerilir)
- **Veritabanı:** İsteğe bağlı olarak ayrı bir geliştirme Supabase projesi (yerel demo için `NEXT_PUBLIC_PILOT_MODE=demo` yeterlidir)

```bash
git clone https://github.com/bymustafayuksel/seferplan.git
cd seferplan
```

### Web (`servis-pilot`)
```bash
cd servis-pilot
npm ci
cp .env.example .env.local
npm run dev
```

### Mobil (`servis-sofor-mobil`)
```bash
cd servis-sofor-mobil
npm ci
cp .env.example .env.local
npx expo start
```

## 2. Dal (Branch) ve Commit Kuralları

- Değişikliklerinizi `main` dalından açtığınız yeni bir dalda yapın (ör. `feat/route-eta`, `fix/login-retry`).
- Kısa ve açıklayıcı commit mesajları kullanın.
- Gerçek `.env.local` dosyalarını, API anahtarlarını, `.apk` veya kişisel test verilerini kesinlikle commit etmeyin.

## 3. PR Öncesi Doğrulama Kontrolleri

Pull Request açmadan önce ilgili klasörde aşağıdaki kontrollerin geçtiğinden emin olun:

**Web (`servis-pilot`):**
```bash
npm run typecheck
npm test
npm run build
```

**Mobil (`servis-sofor-mobil`):**
```bash
npm run typecheck
npm test
npm run lint
```

## 4. Veritabanı (SQL) Değişiklikleri

- Yeni şema veya RPC değişikliklerini `servis-pilot/supabase/` altına sıralı, idempotent (`if not exists` / `create or replace`) bir SQL dosyası olarak ekleyin.
- Çoklu kurum (`company_id`) izolasyonunu ve **RLS / `SECURITY DEFINER`** yetki kontrollerini koruyun.
- İlgili SQL testlerini `servis-pilot/tests/` altında güncelleyin.

## 5. Lisans

Katkıda bulunarak kodunuzun [MIT Lisansı](./LICENSE) kapsamında yayınlanmasını kabul etmiş olursunuz.
