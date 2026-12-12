<p align="center">
  <img src="public/brand/divan-logo.png" alt="Divan" height="72" />
</p>

<p align="center">Küçük ekipler için proje, görev ve toplantı yönetimi. Türkçe arayüz, telefona uygulama olarak kurulabilir (PWA).</p>

<p align="center">
  <b>Canlı demo:</b> <a href="https://divan-xi.vercel.app">https://divan-xi.vercel.app</a> · giriş ekranında <b>“Demo hesabıyla dene”</b>
</p>

---

## Özellikler

- **Ekipler ve roller** — Yönetici, Proje Yöneticisi, Üye, İzleyici, Kısıtlı sistem rolleri ve ekibe özel roller (yetkiler tek tek seçilir). Kimse kendinden yetkili bir rol veremez.
- **Davet** — kayıtlı kişiye uygulama içi davet ya da kullanım sınırlı, 7 gün geçerli bağlantı.
- **Projeler** — ekibe açık ya da gizli; başka ekipler kodla “misafir ekip” olarak eklenebilir. Kişi bazında proje rolü.
- **Kanban panosu** — sürükle-bırak (telefonda dokunarak), öncelik, son tarih, etiketler, alt görevler, yorumlar, bağlantı ekleri (Drive, Figma, GitHub…), filtreler, aktivite akışı.
- **Bildirimler** — atama, yorum, toplantı daveti, rol değişikliği; teslim tarihi yaklaşan ya da geçen görevler sayfa açıldığında hesaplanır (cron gerekmez).
- **Toplantılar** — ekip ya da proje üyelerine davet, ortak notlar, yalnızca sahibinin gördüğü kişisel notlar.
- **Mesajlaşma** — ortak ekipteki kişilerle birebir sohbet; okunmamış sayısı, sohbeti yalnızca kendi tarafında silme.
- **Yapay zekâ (Gemini)** — proje sağlık raporu ve toplantı notlarından otomatik görev çıkarma. Herkes kendi anahtarını ekler; anahtar AES-256-GCM ile şifreli saklanır.
- **PWA** — ana ekrana eklenebilir, alt gezinme çubuklu mobil arayüz, çevrimdışı sayfası.

## Teknoloji

Next.js 16 (App Router, `proxy.ts`), React 19, TypeScript, Prisma 6 + PostgreSQL, CSS Modules, JWT (HttpOnly çerez, `jose`), dnd-kit, Google Gemini (`@google/genai`), Vitest, Playwright, GitHub Actions. Yayın: Vercel + Neon.

## Mimari notlar

- **Tek yetki katmanı:** `app/lib/server/access.ts` ekip, proje, görev ve toplantı erişimini hesaplar. Tüm API route'ları `authed()` sarmalayıcısıyla oturumu çerezden okur; kimlik asla istek gövdesinden alınmaz. Görünmeyen kaynaklar 403 yerine 404 döner, böylece varlıkları sızmaz.
- **Sunucusuz uyum:** WebSocket yerine görünür sekmede kısa aralıklı yoklama (mesajlar 4 sn, bildirimler 30 sn); hatırlatma cron'u yerine istek anında hesaplama; giriş hız sınırı veritabanında.
- **Demo çalışma alanı:** `prisma/seed.ts` sistem rollerini ve örnek verili bir demo hesabını kurar. Vercel Cron her gece 03:00'te (UTC) `/api/cron/reset-demo` ile demoyu sıfırlar (`CRON_SECRET` tanımlıysa onu ister; tanımlı değilse uç nokta 20 saatte en fazla bir kez çalışır ve yalnızca demo verisine dokunur). Demo hesabında şifre, e-posta ve API anahtarı değiştirilemez.

```
app/
  (main)/            oturum gerektiren sayfalar (pano, projeler, ekipler, toplantılar, mesajlar…)
  api/               REST uç noktaları
  components/        layout, ui, projects, teams, auth bileşenleri
  lib/server/        prisma, oturum, yetki, bildirim, demo, şifreleme
  lib/client/        fetch yardımcıları, oturum bağlamı, biçimlendirme, tipler
prisma/              şema, migration'lar, seed
tests/unit           Vitest
tests/e2e            Playwright (API yetki senaryoları + masaüstü/mobil arayüz)
```

## Yerelde çalıştırma

```bash
docker compose up -d            # PostgreSQL 16
cp .env.example .env            # JWT_SECRET'ı doldurun: openssl rand -hex 32
npm ci
npx prisma migrate deploy
npm run db:seed                 # sistem rolleri + demo verisi (demo@divan.app / Demo1234)
npm run dev
```

Testler:

```bash
npm run typecheck && npm run lint && npm test
npm run build && npx playwright install chromium && npm run test:e2e
```

## Yayına alma (Vercel + Neon)

1. Vercel'de depoyu içe aktarın ve Storage sekmesinden bir Neon Postgres veritabanı bağlayın. `DATABASE_URL` ve `DATABASE_URL_UNPOOLED` otomatik gelir.
2. Vercel, `package.json` içindeki `vercel-build` betiğini kendiliğinden çalıştırır: migration + demo seed + build (`scripts/vercel-build.sh`).
3. Önerilen ortam değişkenleri: `JWT_SECRET` (yoksa veritabanı adresinden türetilir), `CRON_SECRET` (isteğe bağlı; yoksa sıfırlama uç noktası 20 saatlik sınırla açık kalır), isteğe bağlı `NEXT_PUBLIC_APP_URL`.

## Kapsam dışı bırakılanlar

Ücretsiz sunucusuz barındırmada güvenilir çalışmayan ya da gerçek bir e-posta altyapısı gerektiren özellikler bilinçli olarak çıkarıldı: e-posta bildirimleri ve doğrulama, şifre sıfırlama e-postası, Socket.IO ile gerçek zamanlı mesajlaşma (yoklama ile değiştirildi), zamanlanmış hatırlatma e-postaları (istek anında bildirim ile değiştirildi), dosya yükleme (bağlantı ekleriyle değiştirildi).

## Lisans

Henüz bir lisans seçilmedi; depo herkese açılmadan önce iki geliştiricinin birlikte karar vermesi gerekiyor.
