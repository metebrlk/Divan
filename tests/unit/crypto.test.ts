import { beforeAll, describe, expect, it } from 'vitest';

beforeAll(() => {
  process.env.ENCRYPTION_KEY = 'test-encryption-key-test-encryption-key';
});

describe('API anahtarı şifreleme', async () => {
  const { decryptSecret, encryptSecret, maskSecret } = await import('@/app/lib/server/crypto');

  it('şifreler ve geri çözer; her seferinde farklı çıktı üretir', () => {
    const a = encryptSecret('AIzaSyExampleKey123456789');
    const b = encryptSecret('AIzaSyExampleKey123456789');
    expect(a).not.toBe(b);
    expect(a).not.toContain('AIzaSy');
    expect(decryptSecret(a)).toBe('AIzaSyExampleKey123456789');
  });

  it('bozulmuş veri ya da düz metin null döner', () => {
    const enc = encryptSecret('gizli-anahtar-degeri');
    expect(decryptSecret(enc.slice(0, -4) + 'AAAA')).toBeNull();
    expect(decryptSecret('AIzaSyDuzMetin')).toBeNull();
    expect(decryptSecret(null)).toBeNull();
  });

  it('maskeler', () => {
    expect(maskSecret('AIzaSyExampleKey123456789')).toBe('AIza••••••••6789');
  });
});
