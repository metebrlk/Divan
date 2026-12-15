import { GoogleGenAI, ThinkingLevel, type GenerateContentConfig } from '@google/genai';
import { prisma } from './prisma';
import { HttpError } from './api';
import { decryptSecret } from './crypto';

// Kullanıcı kendi Gemini API anahtarını getirir (Ayarlar). Model ortam değişkeniyle değiştirilebilir.
// Varsayılan, kararlı (Stable) 3.6 Flash: 3.8 Flash yeni ve Aralık 2026'da sık sık 503/504 veriyordu.
export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

/**
 * Asıl model yoğunluktan (503) ya da bulunamadığından (404) yanıt vermezse sırayla denenen kararlı modeller.
 * Yeni çıkan modeller ilk haftalarda sık sık "high demand" 503'ü veriyor.
 */
export const GEMINI_FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODELS || 'gemini-3.5-flash-lite,gemini-3.8-flash,gemini-3.1-flash-lite')
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);

/** Tüm denemelerin toplam süresi. Vercel fonksiyonu (maxDuration 60 sn) bundan önce kesilmesin diye kısa tutulur. */
export const GEMINI_BUDGET_MS = 50_000;
/** Tek bir modelin en uzun süresi; arkadaki modellere de zaman kalsın. */
const ATTEMPT_TIMEOUT_MS = 20_000;

/** Başka modelle denemeye değer hatalar: yoğunluk, geçici kesinti, model yok. Anahtar ve kota hataları değil. */
export function shouldTryNextModel(message: string): boolean {
  if (/API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) return false;
  return /"code":\s*(503|500|504|404)|UNAVAILABLE|DEADLINE_EXCEEDED|Deadline|high demand|overloaded|INTERNAL|NOT_FOUND|is not found|abort|timeout|timed out/i.test(message);
}

/**
 * Gemini çağrısı: önce GEMINI_MODEL, olmazsa yedek modeller. Gemini 3 modellerinde düşük düşünme seviyesi
 * (varsayılan yüksek düşünme görev listesi gibi işlerde yalnızca bekletir). Hata olursa geminiError'a uygun hata fırlatır.
 */
export async function generateText(
  ai: GoogleGenAI,
  contents: string,
  config: GenerateContentConfig = {},
  tag = 'gemini',
): Promise<{ text: string; model: string }> {
  const models = Array.from(new Set([GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS]));
  const started = Date.now();
  let lastError: unknown = new Error('boş yanıt');
  const missing = new Set<string>(); // 404 veren model sonraki turlarda denenmez
  // Yoğunluk (503) genelde saniyeler içinde geçiyor: tüm modelleri dolaş, bekle, tekrar dolaş.
  for (let round = 0; round < 4; round++) {
    if (round > 0) {
      const wait = 1500 * 2 ** (round - 1); // 1.5, 3, 6 sn
      if (GEMINI_BUDGET_MS - (Date.now() - started) < wait + 5_000) break;
      await new Promise((r) => setTimeout(r, wait));
    }
    for (const model of models) {
      if (missing.has(model)) continue;
      const left = GEMINI_BUDGET_MS - (Date.now() - started);
      if (left < 5_000) break;
      const t0 = Date.now();
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            ...config,
            httpOptions: { timeout: Math.min(ATTEMPT_TIMEOUT_MS, left) },
            ...(/^gemini-3/.test(model) && !/lite/.test(model) && { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
          },
        });
        const text = response.text ?? '';
        console.info(`[${tag}] ${model} ${Date.now() - t0}ms (tur ${round + 1})`);
        if (text.trim()) return { text, model };
        lastError = new Error('boş yanıt');
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[${tag}] ${model} ${Date.now() - t0}ms sonra hata (tur ${round + 1}): ${message.slice(0, 300)}`);
        if (!shouldTryNextModel(message)) geminiError(error);
        if (/"code":\s*404|NOT_FOUND|is not found/i.test(message)) missing.add(model);
      }
    }
  }
  geminiError(lastError);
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
  if (/API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
    throw new HttpError(400, 'Gemini API anahtarınız geçersiz. Ayarlar sayfasından kontrol edin.');
  }
  if (/abort|timeout|timed out|ETIMEDOUT|DEADLINE_EXCEEDED|504/i.test(message)) {
    throw new HttpError(504, 'Yapay zekâ zamanında yanıt vermedi. Biraz sonra tekrar deneyin ya da hedefi kısaltın.');
  }
  if (/NOT_FOUND|is not found|not supported for generateContent/i.test(message)) {
    throw new HttpError(502, `Yapay zekâ modeli (${GEMINI_MODEL}) bulunamadı. GEMINI_MODEL ayarını kontrol edin.`);
  }
  if (/"code":\s*503|UNAVAILABLE|high demand|overloaded/i.test(message)) {
    throw new HttpError(503, 'Gemini şu an çok yoğun ve yedek modeller de yanıt vermedi. Birkaç dakika sonra tekrar deneyin.');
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
