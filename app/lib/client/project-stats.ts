// Proje paneli için tempo: haftalık tamamlanan görev sayısı ve ortalama bitirme süresi.

interface StatTask {
  status: string;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

const DAY = 86_400_000;

/** Verilen anın haftasının pazartesi 00:00'ı (yerel saat). */
export function weekStart(d: Date): Date {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
}

export interface ProjectTempo {
  /** Eskiden yeniye; son öğe bu hafta. */
  weeks: { start: Date; count: number }[];
  thisWeek: number;
  /** Başlangıçtan (yoksa oluşturulmadan) bitişe ortalama gün; veri yoksa null. */
  avgDays: number | null;
}

export function projectTempo(tasks: StatTask[], now = new Date(), weekCount = 6): ProjectTempo {
  const current = weekStart(now);
  const weeks = Array.from({ length: weekCount }, (_, i) => {
    const start = new Date(current);
    start.setDate(start.getDate() - (weekCount - 1 - i) * 7);
    return { start, count: 0 };
  });
  const first = weeks[0].start.getTime();

  let total = 0;
  let n = 0;
  for (const t of tasks) {
    if (t.status !== 'done' || !t.completed_at) continue;
    const done = new Date(t.completed_at).getTime();
    if (done >= first) {
      // Yaz saati geçişlerinde hafta sınırı kaymasın diye pazartesiler doğrudan karşılaştırılır
      for (let i = weeks.length - 1; i >= 0; i--) {
        if (done >= weeks[i].start.getTime()) {
          weeks[i].count++;
          break;
        }
      }
    }
    const from = new Date(t.started_at ?? t.created_at).getTime();
    if (done >= from) {
      total += done - from;
      n++;
    }
  }
  return { weeks, thisWeek: weeks[weeks.length - 1].count, avgDays: n ? total / n / DAY : null };
}

/** "3,5 gün", "5 saat" gibi kısa süre. */
export function formatDays(days: number): string {
  if (days < 1) return `${Math.max(1, Math.round(days * 24))} saat`;
  return `${(Math.round(days * 10) / 10).toLocaleString('tr-TR')} gün`;
}
