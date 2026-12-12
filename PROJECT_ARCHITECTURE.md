# Divan — Mimari ve Kurallar

Bu belge, projede çalışacak kişi ve yapay zekâ ajanları için kısa bir yol haritasıdır.

## Teknoloji
- Next.js 16 App Router (`proxy.ts` = eski middleware), React 19, TypeScript
- Prisma 6 + PostgreSQL. Şema değişikliği: `npx prisma migrate dev --name <ad>` (db push kullanmayın; migration'lar `prisma/migrations` altında).
- Stil: CSS Modules + `app/globals.css` değişkenleri. Tailwind yok.
- İkonlar `lucide-react`, bildirim baloncukları `react-hot-toast`, sürükle-bırak `@dnd-kit/core`.
- Yapay zekâ: `@google/genai`, model `GEMINI_MODEL` ortam değişkeninden.
- Barındırma: Vercel + Neon. Uzun süre açık kalan bağlantı (WebSocket) ve arka plan işi yok.

## Klasörler
- `app/(main)/` oturum gerektiren sayfalar; ortak `layout.tsx` (Sidebar, MobileNav, UserProvider).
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
6. Yeni özellik için test: yetki kuralları `tests/e2e/api.spec.ts`, saf fonksiyonlar `tests/unit`.

## Tasarım dili
- Kenar çubuğu iki temada da koyu "kurul yeşili" (`--rail-bg`), çalışma alanı taş grisi (`--bg-primary`), kartlar beyaz (`--bg-secondary`).
- Logodaki bal altını (`--honey`) yalnızca marka, seçili durum ve odak halkası için. Ana düğme mürekkep rengi (`--ink-button`); gradyan, parıltı ve hover'da zıplama yok.
- Yazı tipi tek aile: Schibsted Grotesk. Başlık ölçeği 1.25 oranlı; BÜYÜK HARF etiket ve emoji ikon kullanılmaz (lucide).
- Köşeler: kontrol 6px, kart 10px, modal 14px. Gölge yalnızca menü/modal gibi üstte duran katmanlarda.
- Her liste sayfası `page-header` içinde `h1` + kısa açıklama ile başlar; ızgaralar eşit kolonlu (simetri).
