# Proje Şablonu ve Mimarisi (TaskFlow / Divan)

Bu belge, yapay zeka ajanlarının (AI Agents) projeyi hızlıca anlayabilmesi ve gereksiz token tüketimini (tüm dosyaları okuma ihtiyacını) azaltması için hazırlanmıştır.

## 1. Teknoloji Yığını (Tech Stack)
*   **Framework:** Next.js 16 (App Router)
*   **Dil:** TypeScript
*   **Hosting:** Vercel
*   **Veritabanı ORM:** Prisma
*   **Veritabanı:** Supabase (PostgreSQL). *Not: Geliştirme sürecinde local kullanılıyor olsa bile canlı sunucu Supabase'dir. Schema değişikliklerinde `npx prisma generate` ve `npx prisma db push` komutlarının Supabase uyumluluğuna dikkat edilmelidir.*
*   **Stil (CSS):** Vanilla CSS Modules (`.module.css`) + Global Variables (`globals.css`)
*   **İkonlar:** `lucide-react`
*   **E-posta:** `nodemailer` (Ethereal test ortamı entegreli)
*   **Realtime / Soket:** `socket.io` & `socket.io-client`


## 2. Klasör Yapısı
*   `app/`: Next.js App Router kök dizini.
    *   `app/(main)/`: Giriş yapmış kullanıcıların gördüğü korumalı sayfalar (Dashboard, Projeler, Ekipler, Ayarlar vb.). Ortak bir `layout.tsx` (Sidebar + TopBar) kullanır.
    *   `app/api/`: Backend servisleri (REST API). Tüm veritabanı işlemleri burada yapılır.
    *   `app/components/`: Yeniden kullanılabilir UI bileşenleri (`Sidebar`, `TopBar` vb.).
    *   `app/lib/`: Yardımcı fonksiyonlar (`prisma.ts`, `email.ts` vb.).
*   `prisma/`: Veritabanı şeması (`schema.prisma`) ve başlangıç verileri (`seed.ts`).
*   `scripts/`: Veritabanı bakım, temizlik ve onarım betikleri (`fix_*.ts`).

## 3. Temel Tasarım ve Kodlama Kuralları
1.  **CSS Modülleri:** Tailwind kullanılmaz. Stiller modüler olarak `.module.css` dosyalarında yazılır.
2.  **Tema Değişkenleri:** Işık ve Karanlık mod (Light/Dark theme) uyumluluğu için renkler `globals.css` içerisindeki `--bg-surface`, `--bg-secondary`, `--text-primary`, `--accent-primary` gibi CSS değişkenleriyle verilir. Kesinlikle hardcoded (örn: `#ffffff` veya `rgba()`) renk kullanılmamalıdır.
3.  **Veritabanı İşlemleri (Prisma):** API route'larında `import { prisma } from '@/app/lib/prisma'` kullanılarak işlemler yapılır. Silme işlemleri genellikle Soft-Delete mantığıyla (`deleted_at` sütunu doldurularak) yapılır.
4.  **Rol ve Yetkiler:** Kullanıcı yetkilendirmesi, `TeamMember` tablosundaki `Role` ilişkisi üzerinden yapılır.
