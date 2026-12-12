import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

// Kullanıcıların Gemini API anahtarları veritabanında AES-256-GCM ile şifreli tutulur.
// Anahtar ENCRYPTION_KEY'den (yoksa JWT_SECRET'tan) türetilir; bu değer değişirse
// kayıtlı anahtarlar çözülemez ve kullanıcıların anahtarlarını yeniden girmesi gerekir.

const PREFIX = 'v1';

function key(): Buffer {
  const source = process.env.ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!source) throw new Error('ENCRYPTION_KEY veya JWT_SECRET tanımlı değil');
  return createHash('sha256').update(`divan-secret-box:${source}`).digest();
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [PREFIX, iv.toString('base64'), tag.toString('base64'), encrypted.toString('base64')].join(':');
}

/** Şifre çözülemezse (anahtar değişmiş ya da veri bozuk) null döner. */
export function decryptSecret(payload: string | null | undefined): string | null {
  if (!payload) return null;
  const [prefix, iv, tag, data] = payload.split(':');
  if (prefix !== PREFIX || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export function maskSecret(secret: string): string {
  if (secret.length <= 10) return '•'.repeat(secret.length);
  return `${secret.slice(0, 4)}${'•'.repeat(8)}${secret.slice(-4)}`;
}
