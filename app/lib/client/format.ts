// Tarih, isim ve renk biçimlendirme yardımcıları (tr-TR).

const TZ = 'Europe/Istanbul';

export function initials(name?: string | null): string {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toLocaleUpperCase('tr-TR'))
    .join('');
}

const AVATAR_COLORS = ['#d4a72c', '#14b8a6', '#3b82f6', '#ec4899', '#f97316', '#22c55e', '#a855f7', '#ef4444'];

/** Aynı kullanıcıya her zaman aynı avatar rengi. */
export function avatarColor(seed: number | string | undefined): string {
  const n = typeof seed === 'number' ? seed : String(seed ?? '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return AVATAR_COLORS[Math.abs(n) % AVATAR_COLORS.length];
}

export function formatDate(value: string | Date | null | undefined, withTime = false): string {
  if (!value) return '';
  return new Date(value).toLocaleString('tr-TR', {
    timeZone: TZ,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime && { hour: '2-digit', minute: '2-digit' }),
  });
}

export function formatTime(value: string | Date): string {
  return new Date(value).toLocaleTimeString('tr-TR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
}

/** Bugünse yalnızca saat, değilse tarih + saat. */
export function formatMessageTime(value: string | Date): string {
  const date = new Date(value);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay ? formatTime(date) : formatDate(date, true);
}

export function relativeTime(value: string | Date): string {
  const diff = (Date.now() - new Date(value).getTime()) / 1000;
  const future = diff < 0;
  const s = Math.abs(diff);
  const fmt = (n: number, unit: string) => (future ? `${n} ${unit} sonra` : `${n} ${unit} önce`);
  if (s < 60) return future ? 'birazdan' : 'az önce';
  if (s < 3600) return fmt(Math.floor(s / 60), 'dk');
  if (s < 86400) return fmt(Math.floor(s / 3600), 'saat');
  if (s < 86400 * 7) return fmt(Math.floor(s / 86400), 'gün');
  return formatDate(value);
}

/** <input type="datetime-local"> için yerel saat değeri. */
export function toLocalInput(value: string | Date | null | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** datetime-local değerini ISO'ya çevirir (tarayıcının saat dilimiyle). */
export function fromLocalInput(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}

export const STATUS_LABELS: Record<string, string> = {
  todo: 'Yapılacak',
  in_progress: 'Devam Ediyor',
  review: 'İncelemede',
  done: 'Tamamlandı',
};

export const PRIORITY_LABELS: Record<string, string> = { low: 'Düşük', medium: 'Orta', high: 'Yüksek', urgent: 'Acil' };
export const PRIORITY_COLORS: Record<string, string> = { low: '#64748b', medium: '#3b82f6', high: '#f59e0b', urgent: '#ef4444' };

export function isOverdue(task: { due_date?: string | null; status: string }) {
  return !!task.due_date && task.status !== 'done' && new Date(task.due_date) < new Date();
}
