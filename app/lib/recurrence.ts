// Tekrarlayan görevler: bir sonraki teslim tarihinin hesabı (iki tarafta ortak).
import type { TaskRecurrence } from './roles';

export const RECURRENCE_LABELS: Record<TaskRecurrence, string> = {
  daily: 'Her gün',
  weekly: 'Her hafta',
  monthly: 'Her ay',
};

function step(d: Date, r: TaskRecurrence): Date {
  const next = new Date(d);
  if (r === 'daily') next.setUTCDate(next.getUTCDate() + 1);
  else if (r === 'weekly') next.setUTCDate(next.getUTCDate() + 7);
  else {
    // Ay sonu taşmasın: 31 Ocak → 28/29 Şubat
    const day = next.getUTCDate();
    next.setUTCDate(1);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
    next.setUTCDate(Math.min(day, last));
  }
  return next;
}

/**
 * Sonraki teslim tarihi: önceki teslimden periyot kadar ileri, geçmişte kalırsa
 * gelecekteki ilk tekrara kadar ilerler. Teslim tarihi yoksa tamamlanma anından sayılır.
 */
export function nextDueDate(due: Date | null, r: TaskRecurrence, now: Date): Date {
  let next = step(due ?? now, r);
  for (let i = 0; next.getTime() <= now.getTime() && i < 1000; i++) next = step(next, r);
  return next;
}
