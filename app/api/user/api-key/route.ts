import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, forbidden, readJson } from '@/app/lib/server/api';
import { decryptSecret, encryptSecret, maskSecret } from '@/app/lib/server/crypto';

// GET /api/user/api-key — kayıtlı Gemini anahtarının maskelenmiş hali
export const GET = authed(async (_request, { session }) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.userId }, select: { gemini_api_key: true } });
  const key = decryptSecret(user.gemini_api_key);
  return { hasKey: !!key, maskedKey: key ? maskSecret(key) : '' };
});

// POST /api/user/api-key — { apiKey } kaydet; boş gönderilirse siler
export const POST = authed(async (request, { session }) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.userId }, select: { is_demo: true } });
  if (user.is_demo) throw forbidden('Demo hesabına API anahtarı eklenemez. Denemek için kendi hesabınızı oluşturun.');
  const { apiKey } = await readJson(request);
  if (apiKey !== null && apiKey !== '' && (typeof apiKey !== 'string' || apiKey.trim().length < 20 || apiKey.length > 200)) {
    throw badRequest('Geçersiz API anahtarı.');
  }
  await prisma.user.update({
    where: { id: session.userId },
    data: { gemini_api_key: apiKey ? encryptSecret(apiKey.trim()) : null },
  });
  return { success: true };
});
