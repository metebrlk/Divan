import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

// ─── Soft Delete Middleware ────────────────────
// Soft delete olan modeller (deleted_at alanı olanlar)
const SOFT_DELETE_MODELS = ['User', 'Team', 'Project'];

prisma.$use(async (params, next) => {
  // findMany, findFirst, findUnique → deleted_at IS NULL filtresi ekle
  if (SOFT_DELETE_MODELS.includes(params.model ?? '')) {
    if (params.action === 'findMany' || params.action === 'findFirst') {
      if (!params.args) params.args = {};
      if (!params.args.where) params.args.where = {};
      // Eğer açıkça deleted_at filtresi verilmemişse, null olanları getir
      if (params.args.where.deleted_at === undefined) {
        params.args.where.deleted_at = null;
      }
    }

    // delete → soft delete'e çevir
    if (params.action === 'delete') {
      params.action = 'update';
      params.args['data'] = { deleted_at: new Date() };
    }

    // deleteMany → soft delete'e çevir
    if (params.action === 'deleteMany') {
      params.action = 'updateMany';
      if (!params.args) params.args = {};
      params.args['data'] = { deleted_at: new Date() };
    }
  }

  return next(params);
});
