import { GoogleGenAI } from '@google/genai';
import { prisma } from './prisma';
import { HttpError } from './api';
import { decryptSecret } from './crypto';

// Kullanıcı kendi Gemini API anahtarını getirir (Ayarlar). Model ortam değişkeniyle değiştirilebilir.
export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

export async function geminiFor(userId: number): Promise<GoogleGenAI> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { gemini_api_key: true, is_demo: true } });
  const apiKey = decryptSecret(user.gemini_api_key);
  if (!apiKey) {
    throw new HttpError(
      400,
      user.is_demo
        ? 'Yapay zekâ özellikleri kendi Gemini API anahtarınızla çalışır. Denemek için kendi hesabınızı oluşturup Ayarlar sayfasından anahtar ekleyin.'
        : 'Önce Ayarlar sayfasından Gemini API anahtarınızı ekleyin.',
    );
  }
  return new GoogleGenAI({ apiKey });
}

export function geminiError(error: unknown): never {
  if (error instanceof HttpError) throw error;
  const message = error instanceof Error ? error.message : String(error);
  console.error('[gemini]', message);
  if (/API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
    throw new HttpError(400, 'Gemini API anahtarınız geçersiz. Ayarlar sayfasından kontrol edin.');
  }
  if (/RESOURCE_EXHAUSTED|quota|429/i.test(message)) {
    throw new HttpError(429, 'Gemini kota sınırına ulaşıldı. Biraz sonra tekrar deneyin.');
  }
  throw new HttpError(502, 'Yapay zekâ servisi şu an yanıt vermiyor.');
}
