import { PrismaClient } from '@prisma/client';

// Geliştirmede hot-reload her seferinde yeni bağlantı havuzu açmasın diye
// istemci globalThis üzerinde tek örnek olarak tutulur.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
