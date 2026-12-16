import { describe, expect, it } from 'vitest';
import { byPosition, planDrop } from '@/app/lib/client/task-order';

const t = (id: number, status: string, position: number | null = null, created_at = `2026-01-0${id}`) => ({ id, status, position, created_at });

describe('pano sıralaması', () => {
  it('position artan, boşlar sonda oluşturulma sırasıyla', () => {
    const list = [t(1, 'todo'), t(2, 'todo', 5), t(3, 'todo', 0), t(4, 'todo')].sort(byPosition);
    expect(list.map((x) => x.id)).toEqual([3, 2, 1, 4]);
  });

  const board = [t(1, 'todo'), t(2, 'todo'), t(3, 'todo'), t(4, 'done'), t(5, 'done')];

  it('aynı sütunda aşağı ve yukarı taşıma', () => {
    expect(planDrop(board, 1, { task: 3 })).toEqual({ status: 'todo', ids: [2, 3, 1] });
    expect(planDrop(board, 3, { task: 1 })).toEqual({ status: 'todo', ids: [3, 1, 2] });
  });

  it('başka sütuna kartın önüne ya da sütunun sonuna', () => {
    expect(planDrop(board, 2, { task: 5 })).toEqual({ status: 'done', ids: [4, 2, 5] });
    expect(planDrop(board, 2, { column: 'done' })).toEqual({ status: 'done', ids: [4, 5, 2] });
    expect(planDrop(board, 2, { column: 'review' })).toEqual({ status: 'review', ids: [2] });
  });

  it('değişiklik yoksa null', () => {
    expect(planDrop(board, 2, { task: 2 })).toBeNull();
    expect(planDrop(board, 3, { column: 'todo' })).toBeNull();
  });
});
