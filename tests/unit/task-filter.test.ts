import { describe, expect, it } from 'vitest';
import { EMPTY_FILTERS, filtersFromParams, filtersToSearch, filterTasks } from '@/app/lib/client/task-filter';

const NOW = new Date('2026-12-16T12:00:00Z').getTime();
const day = (n: number) => new Date(NOW + n * 86_400_000).toISOString();

function task(over: Partial<Parameters<typeof filterTasks>[0][number]> & { id: number }) {
  return { title: 'Görev', description: null, status: 'todo', priority: 'medium', due_date: null, assignees: [], assigned_teams: [], labels: [], ...over };
}

describe('görev filtreleri', () => {
  const tasks = [
    task({ id: 1, title: 'Giriş sayfası', due_date: day(-2) }),
    task({ id: 2, title: 'Rapor', due_date: day(3), assignees: [{ user_id: 7 }] }),
    task({ id: 3, title: 'Eski iş', due_date: day(-5), status: 'done' }),
    task({ id: 4, title: 'Tasarım', priority: 'urgent' }),
  ];
  const ids = (f: Partial<typeof EMPTY_FILTERS>, extra = {}) =>
    filterTasks(tasks, { ...EMPTY_FILTERS, ...f }, { now: NOW, userId: 7, ...extra }).map((t) => (t as { id: number }).id);

  it('teslim filtresi: geciken, bu hafta, tarihsiz (biten gecikmiş sayılmaz)', () => {
    expect(ids({ due: 'overdue' })).toEqual([1]);
    expect(ids({ due: 'week' })).toEqual([2]);
    expect(ids({ due: 'none' })).toEqual([4]);
  });

  it('kişi ve öncelik filtreleri', () => {
    expect(ids({ assignee: 'me' })).toEqual([2]);
    expect(ids({ assignee: 'none' })).toEqual([1, 3, 4]);
    expect(ids({ priority: 'urgent' })).toEqual([4]);
  });

  it('arama Türkçe harfleri ve alt görevleri de kapsar', () => {
    expect(ids({ q: 'GİRİŞ' })).toEqual([1]);
    const subs = new Map([[4, [task({ id: 9, title: 'Logo çizimi' })]]]);
    expect(ids({ q: 'logo' }, { subtasksOf: (t: { id: number }) => subs.get(t.id) })).toEqual([4]);
  });

  it('adres çubuğu ile gidiş dönüş; diğer parametreler korunur', () => {
    const f = { ...EMPTY_FILTERS, q: 'rapor', due: 'overdue', assignee: 'me' };
    const s = filtersToSearch(f, '?taskId=5');
    expect(filtersFromParams(new URLSearchParams(s))).toEqual(f);
    expect(new URLSearchParams(s).get('taskId')).toBe('5');
    expect(filtersToSearch(EMPTY_FILTERS, '')).toBe('');
    expect(filtersFromParams(new URLSearchParams('teslim=saçma')).due).toBe('all');
  });
});
