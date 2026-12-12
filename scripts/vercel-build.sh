#!/usr/bin/env sh
# Vercel derlemesi: migration + demo seed + Next.js build.
# Neon entegrasyonu doğrudan bağlantıyı DATABASE_URL_UNPOOLED olarak verir; Prisma DIRECT_URL bekler.
set -e
export DIRECT_URL="${DIRECT_URL:-${DATABASE_URL_UNPOOLED:-$DATABASE_URL}}"
npx prisma generate
npx prisma migrate deploy
npx tsx prisma/seed.ts
npx next build
