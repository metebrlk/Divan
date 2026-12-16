# Divan — Mimari ve Kurallar

Bu belge, projede çalışacak kişi ve yapay zekâ ajanları için kısa bir yol haritasıdır.

## Teknoloji
- Next.js 16 App Router (`proxy.ts` = eski middleware), React 19, TypeScript
- Prisma 6 + PostgreSQL. Şema değişikliği: `npx prisma migrate dev --name <ad>` (db push kullanmayın; migration'lar `prisma/migrations` altında).
- Stil: CSS Modules + `app/globals.css` değişkenleri. Tailwind yok.
- İkonlar `lucide-react`, bildirim baloncukları `react-hot-toast`, sürükle-bırak `@dnd-kit/core`.
- Yapay zekâ: `@google/genai`, model `GEMINI_MODEL` ortam değişkeninden. Anahtar önce kullanıcının kendi anahtarı (Ayarlar), yoksa sunucudaki `GEMINI_API_KEY` (günlük kotalı, `geminiWithFallback`).
- Barındırma: Vercel + Neon. Uzun süre açık kalan bağlantı (WebSocket) ve arka plan işi yok.

## Klasörler
- `app/share/[token]` girişsiz salt okunur pano (`proxy.ts` OPEN_PAGES). Veri `lib/server/share.ts`'te dar tutulur (açıklama/yorum/e-posta yok, adlar kısaltılmış); belirteç ayrı `ProjectShare` tablosunda.
- `app/(main)/` oturum gerektiren sayfalar; ortak `layout.tsx` (MobileNav, UserProvider; üst menü her sayfadaki `TopBar`).
- `app/api/` REST uç noktaları. Her route `authed()` ya da `publicRoute()` ile sarılır (`app/lib/server/api.ts`).
- `app/lib/server/` yalnızca sunucu: `access.ts` (yetki), `auth.ts` (JWT çerez), `notify.ts`, `demo.ts`, `crypto.ts`…
- `app/lib/client/` yalnızca istemci: `api.ts` (fetch + Türkçe hata), `user.tsx` (oturum bağlamı), `format.ts`, `types.ts`.
- `app/lib/roles.ts` ve `validation.ts` iki tarafta ortak.
- `app/components/` `layout/`, `ui/` (Modal, ConfirmDialog, Avatar), `projects/`, `teams/`, `auth/`.

## Kurallar
1. Kimlik yalnızca çerezdeki oturumdan gelir (`session.userId`). İstek gövdesinde ya da sorguda `userId` kabul edilmez.
2. Erişim kontrolü `access.ts` fonksiyonlarıyla yapılır (`requireProjectPermission`, `requireTaskAccess`…). Görünmeyen kaynak 404 döner.
3. Renkler `globals.css` değişkenleriyle verilir (`--accent-primary`, `--bg-secondary`, `--text-primary`…).
4. `alert`/`confirm` kullanılmaz: `toast` ve `useConfirm()`.
5. Görev ve projeler yumuşak silinir (`deleted_at`).
   Tekrarlayan görev (`Task.recurrence`) cron'suz çalışır: `done` olunca `spawnNextOccurrence` sıradakini açar, `next_task_id` ikinci kopyayı engeller; PATCH yanıtında `next_task` döner.
6. Yeni özellik için test: yetki kuralları `tests/e2e/api.spec.ts`, saf fonksiyonlar `tests/unit`.

## Tasarım dili
- Fikir: divan ve kaftan. Üstte lal (nar kırmızısı) bant (`--band-bg`, `--band-deep`) ve altında 3px altın sırma çizgi (`--honey`); çalışma alanı parşömen (`--bg-primary`), kartlar fildişi. Koyu tema lacivert değil, sıcak is siyahıdır.
- Renkler kaftan paletinden: `--garnet` (lal), `--pine` (çam yeşili), `--saffron`, `--erguvan`, `--bole` (zencefre, yalnızca acil/tehlike), `--slate` (sıcak taş). Üstünde beyaz yazı olan dolu yüzeylerde iki temada da koyu kalan `--deep-*` sürümleri kullanılır (kanban şeritleri, proje/ekip karoları, görev başlığı). Gölgeler `rgba(var(--shadow-tint), a)` ile yazılır; lacivert tonlu gölge kullanılmaz.
- Yazı: başlıklar Newsreader serif (`--font-display`), gövde Nunito Sans (yumuşak, insancıl; YTLC ekseniyle biraz büyük küçük harf). Gövde ağırlığı 550; 500 altı ağırlık kullanılmaz, vurgu 620–780 arası. BÜYÜK HARF etiket ve emoji ikon yok (lucide).
- Yerleşim simetrik: üst menüde 3 bağlantı, ortada logo, 3 bağlantı; sayfalar `PageHero` bandıyla ortalanmış serif başlıkla açılır, içerik `overlap` ile bandın üstüne biner. Izgaralar sabit genişlikli kolonlarla ortalanır.
- Bant üstündeki sekmeler global `.hero-tabs` (aria-selected ile). Çini deseni `public/brand/pattern.svg`, düşük opaklıkla.
- Düğmeler hap biçiminde; birincil lal, bant üstünde altın.
- Pano sırası `Task.position` (boşsa sonda); kart sütun içinde `@dnd-kit/sortable` ile sıralanır, `PUT /api/projects/[id]/tasks/order` sütunun tüm sırasını yazar. Filtre açıkken yalnızca durum değişir. Durum değişince `position` sıfırlanır.
- Kanban kartında alt görev sayacı bir düğmedir: ok listeyi kartın içinde küçük satırlarla açar; satıra tıklamak alt görevi açar.
- Proje sayfası istisnadır: `PageHero` yerine solda lal panel (`ProjectSidebar`: ad, ilerleme halkası, durum dağılımı, tüm eylemler; daraltılabilir, telefonda üstte kısa şerit). Sağda Pano / Liste / Zaman görünümleri (`TaskViews.tsx`), seçim `localStorage`'da.
- Hareket: geçişler 150–320 ms, yalnızca `transform`/`opacity`; düğmeler basınca küçülür, sayfa içeriği girişte hafifçe yükselir (`main-layout.module.css`). `prefers-reduced-motion` globals.css'te hepsini kapatır.
- Akıcı gezinme: `api.get` yanıtları bellekte tutulur; sayfalar ilk çizimde `api.peek(url)` ile son veriyi gösterip arkadan tazeler. Yerel değişiklik `api.prime` ile önbelleğe yazılır; menü bağlantıları ve proje kartları üstüne gelince veriyi `api.prefetch` ile önceden çeker. Yeni sayfa eklerken aynı deseni kullanın.
