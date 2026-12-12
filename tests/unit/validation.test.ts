import { describe, expect, it } from 'vitest';
import { EMAIL_RE, normalizeEmail, passwordProblem } from '@/app/lib/validation';

describe('şifre kuralı', () => {
  it.each([
    ['kısa1A', /en az 8/],
    ['tamamenkucuk1', /büyük harf/],
    ['TAMAMENBUYUK1', /küçük harf/],
    ['RakamYokBurada', /rakam/],
  ])('%s reddedilir', (pw, msg) => {
    expect(passwordProblem(pw)).toMatch(msg);
  });

  it('Türkçe karakterli güçlü şifre kabul edilir', () => {
    expect(passwordProblem('Şifre1234')).toBeNull();
    expect(passwordProblem('Güçlü2026')).toBeNull();
  });
});

describe('e-posta', () => {
  it('normalize eder ve doğrular', () => {
    expect(normalizeEmail('  Ali@Ornek.COM ')).toBe('ali@ornek.com');
    expect(EMAIL_RE.test('ali@ornek.com')).toBe(true);
    expect(EMAIL_RE.test('ali@ornek')).toBe(false);
  });
});
