import { GoogleGenAI, ThinkingLevel, type GenerateContentConfig } from '@google/genai';
import { prisma } from './prisma';
import { HttpError } from './api';
import { decryptSecret } from './crypto';

// Kullanıcı kendi Gemini API anahtarını getirir (Ayarlar). Model ortam değişkeniyle değiştirilebilir.
export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

/** Gemini isteğinin en uzun süresi. Vercel fonksiyonu (maxDuration 60 sn) bundan önce kesilmesin diye kısa tutulur. */
export const GEMINI_TIMEOUT_MS = 45_000;

/**
 * Tüm Gemini çağrıları için ortak ayar: zaman aşımı ve düşük düşünme seviyesi.
 * Gemini 3 modelleri varsayılan olarak uzun "düşünür"; görev listesi gibi işlerde bu yalnızca bekletir.
 */
export function geminiConfig(extra: GenerateContentConfig = {}): GenerateContentConfig {
  return {
    ...extra,
    httpOptions: { timeout: GEMINI_TIMEOUT_MS },
    ...(/^gemini-3/.test(GEMINI_MODEL) && { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
  };
}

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
  if (/abort|timeout|timed out|ETIMEDOUT|DEADLINE_EXCEEDED|504/i.test(message)) {
    throw new HttpError(504, 'Yapay zekâ zamanında yanıt vermedi. Biraz sonra tekrar deneyin ya da hedefi kısaltın.');
  }
  if (/NOT_FOUND|is not found|not supported for generateContent/i.test(message)) {
    throw new HttpError(502, `Yapay zekâ modeli (${GEMINI_MODEL}) bulunamadı. GEMINI_MODEL ayarını kontrol edin.`);
  }
  if (/RESOURCE_EXHAUSTED|quota|429/i.test(message)) {
    throw new HttpError(429, 'Gemini kota sınırına ulaşıldı. Biraz sonra tekrar deneyin.');
  }
  throw new HttpError(502, 'Yapay zekâ servisi şu an yanıt vermiyor.');
}

// ─── Paylaşılan anahtar (GEMINI_API_KEY) ────────────────────
// Kullanıcının kendi anahtarı yoksa, sunucuda GEMINI_API_KEY tanımlıysa o kullanılır.
// Canlı demo herkese açık olduğundan paylaşılan anahtar günlük kotayla sınırlanır.

export const SHARED_DAILY_LIMIT = { user: 10, demo: 3 } as const;
/** Yeni hesap açarak kotayı katlamaya karşı: paylaşılan anahtarın herkes için toplam günlük tavanı */
export const SHARED_GLOBAL_DAILY = Number(process.env.GEMINI_SHARED_DAILY_CAP) || 100;
export const DAY_MS = 24 * 60 * 60 * 1000;

export interface AiSource {
  ai: GoogleGenAI | null;
  /** own: kullanıcının anahtarı, shared: sunucu anahtarı, null: hiçbiri */
  source: 'own' | 'shared' | null;
  /** paylaşılan anahtarda günlük sınır; kendi anahtarında null */
  dailyLimit: number | null;
}

export async function geminiWithFallback(userId: number): Promise<AiSource> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { gemini_api_key: true, is_demo: true } });
  const own = decryptSecret(user.gemini_api_key);
  if (own) return { ai: new GoogleGenAI({ apiKey: own }), source: 'own', dailyLimit: null };
  const shared = process.env.GEMINI_API_KEY?.trim();
  if (shared) {
    return {
      ai: new GoogleGenAI({ apiKey: shared }),
      source: 'shared',
      dailyLimit: user.is_demo ? SHARED_DAILY_LIMIT.demo : SHARED_DAILY_LIMIT.user,
    };
  }
  return { ai: null, source: null, dailyLimit: null };
}
