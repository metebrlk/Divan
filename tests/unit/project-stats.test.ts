import { describe, expect, it } from 'vitest';
import { formatDays, projectTempo, weekStart } from '@/app/lib/client/project-stats';

const now = new Date(2026, 11, 16, 12); // Çarşamba
const at = (y: number, m: number, d: number, h = 10) => new Date(y, m, d, h).toISOString();
const done = (completed: string, started: string | null = null, created = at(2026, 10, 1)) => ({ status: 'done', created_at: created, started_at: started, completed_at: completed });

describe('proje temposu', () => {
  it('hafta pazartesi başlar', () => {
    expect(weekStart(now)).toEqual(new Date(2026, 11, 14));
    expect(weekStart(new Date(2026, 11, 14, 0, 0))).toEqual(new Date(2026, 11, 14));
    expect(weekStart(new Date(2026, 11, 20, 23))).toEqual(new Date(2026, 11, 14));
  });

  it('tamamlananları haftalara dağıtır, eski ve bitmemişleri saymaz', () => {
    const tempo = projectTempo(
      [
        done(at(2026, 11, 14)), // bu hafta pazartesi
        done(at(2026, 11, 16)),
        done(at(2026, 11, 13)), // geçen hafta pazar
        done(at(2026, 8, 1)), // 6 haftadan eski
        { status: 'todo', created_at: at(2026, 11, 1), started_at: null, completed_at: null },
      ],
      now,
    );
    expect(tempo.weeks.map((w) => w.count)).toEqual([0, 0, 0, 0, 1, 2]);
    expect(tempo.thisWeek).toBe(2);
  });

  it('ortalama süre başlangıçtan, yoksa oluşturulmadan ölçülür', () => {
    const tempo = projectTempo([done(at(2026, 11, 10), at(2026, 11, 8)), done(at(2026, 11, 10), null, at(2026, 11, 6))], now);
    expect(tempo.avgDays).toBeCloseTo(3);
    expect(projectTempo([], now).avgDays).toBeNull();
  });

  it('süre biçimi', () => {
    expect(formatDays(0.2)).toBe('5 saat');
    expect(formatDays(3.46)).toBe('3,5 gün');
  });
});
