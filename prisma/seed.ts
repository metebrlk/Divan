import { PrismaClient } from '@prisma/client';
import { resetDemo } from '../app/lib/server/demo';

// Sistem rollerini kurar ve demo çalışma alanını baştan oluşturur.
const prisma = new PrismaClient();

resetDemo(prisma)
  .then(() => console.log('✅ Seed tamamlandı: sistem rolleri + demo verisi'))
  .catch((error) => {
    console.error('❌ Seed hatası:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
