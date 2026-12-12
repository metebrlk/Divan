// İstemci ve sunucu tarafından ortak kullanılan doğrulama kuralları.

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Şifre kuralını sağlamıyorsa hata mesajını, sağlıyorsa null döner. */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return 'Şifre en az 8 karakter olmalı.';
  if (password.length > 128) return 'Şifre en fazla 128 karakter olabilir.';
  if (!/[a-zçğıöşü]/.test(password)) return 'Şifre en az bir küçük harf içermeli.';
  if (!/[A-ZÇĞİÖŞÜ]/.test(password)) return 'Şifre en az bir büyük harf içermeli.';
  if (!/[0-9]/.test(password)) return 'Şifre en az bir rakam içermeli.';
  return null;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
