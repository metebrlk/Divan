import { describe, expect, it } from 'vitest';
import { PLAN_LIMITS, sanitizePlan } from '@/app/lib/ai-plan';

describe('yapay zekâ görev planı', () => {
  it('dizi olmayan girdiyi boş plana çevirir', () => {
    expect(sanitizePlan(null)).toEqual([]);
    expect(sanitizePlan({ title: 'x' })).toEqual([]);
  });

  it('başlıksız ve bozuk öğeleri atar, eksik alanları doldurur', () => {
    const plan = sanitizePlan([{ title: '  Giriş  sayfası ' }, { title: '' }, 'metin', null, { description: 'başlık yok' }]);
    expect(plan).toEqual([{ title: 'Giriş sayfası', description: '', priority: 'medium', subtasks: [] }]);
  });

  it('geçersiz önceliği orta yapar, geçerli olanı korur', () => {
    const plan = sanitizePlan([
      { title: 'a', priority: 'critical' },
      { title: 'b', priority: 'urgent' },
    ]);
    expect(plan.map((t) => t.priority)).toEqual(['medium', 'urgent']);
  });

  it('görev, alt görev ve uzunluk sınırlarını uygular', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({
      title: 'g'.repeat(500) + i,
      subtasks: Array.from({ length: 20 }, (_, k) => (k % 2 ? `alt ${k}` : 42)),
    }));
    const plan = sanitizePlan(many);
    expect(plan).toHaveLength(PLAN_LIMITS.tasks);
    expect(plan[0].title).toHaveLength(PLAN_LIMITS.title);
    expect(plan[0].subtasks).toHaveLength(PLAN_LIMITS.subtasks);
    expect(plan[0].subtasks.every((s) => s.startsWith('alt'))).toBe(true);
  });
});
