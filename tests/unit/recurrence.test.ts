import { describe, expect, it } from 'vitest';
import { nextDueDate } from '@/app/lib/recurrence';

const d = (s: string) => new Date(s);

describe('tekrarlayan görev tarihi', () => {
  const now = d('2026-12-16T12:00:00Z');

  it('zamanında bitince bir periyot ileri', () => {
    expect(nextDueDate(d('2026-12-17T09:00:00Z'), 'weekly', now).toISOString()).toBe('2026-12-24T09:00:00.000Z');
    expect(nextDueDate(d('2026-12-17T09:00:00Z'), 'daily', now).toISOString()).toBe('2026-12-18T09:00:00.000Z');
  });

  it('geç bitince gelecekteki ilk tekrara atlar, saat korunur', () => {
    expect(nextDueDate(d('2026-12-01T09:00:00Z'), 'weekly', now).toISOString()).toBe('2026-12-22T09:00:00.000Z');
    expect(nextDueDate(d('2026-12-10T09:00:00Z'), 'daily', now).toISOString()).toBe('2026-12-17T09:00:00.000Z');
  });

  it('ay sonu taşmaz', () => {
    expect(nextDueDate(d('2027-01-31T09:00:00Z'), 'monthly', d('2027-01-20T00:00:00Z')).toISOString()).toBe('2027-02-28T09:00:00.000Z');
  });

  it('teslim tarihi yoksa tamamlanma anından', () => {
    expect(nextDueDate(null, 'weekly', now).toISOString()).toBe('2026-12-23T12:00:00.000Z');
  });
});
