import { describe, expect, it } from 'vitest';
import { wouldCreateCycle, type DependencyEdge } from '@/app/lib/dependencies';

describe('görev bağımlılığı döngüsü', () => {
  // 3, 2'yi bekler; 2, 1'i bekler
  const edges: DependencyEdge[] = [
    [3, 2],
    [2, 1],
  ];
  it('kendine bağımlılık döngüdür', () => expect(wouldCreateCycle(edges, 4, 4)).toBe(true));
  it('dolaylı döngüyü yakalar', () => {
    expect(wouldCreateCycle(edges, 1, 3)).toBe(true);
    expect(wouldCreateCycle(edges, 2, 3)).toBe(true);
  });
  it('döngüsüz kenarlara izin verir', () => {
    expect(wouldCreateCycle(edges, 3, 1)).toBe(false);
    expect(wouldCreateCycle(edges, 4, 3)).toBe(false);
    expect(wouldCreateCycle([], 1, 2)).toBe(false);
  });
});
