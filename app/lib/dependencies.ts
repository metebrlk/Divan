// Görev bağımlılıkları: döngü kontrolü (saf fonksiyon, birim testli).

/** `[görev, önce bitmesi gereken]` kenarları. */
export type DependencyEdge = [taskId: number, dependsOnId: number];

/** `taskId → dependsOnId` kenarı eklenirse döngü oluşur mu? (dependsOn zinciri taskId'ye ulaşıyorsa) */
export function wouldCreateCycle(edges: DependencyEdge[], taskId: number, dependsOnId: number): boolean {
  if (taskId === dependsOnId) return true;
  const next = new Map<number, number[]>();
  for (const [t, d] of edges) next.set(t, [...(next.get(t) ?? []), d]);
  const seen = new Set<number>();
  const stack = [dependsOnId];
  while (stack.length) {
    const id = stack.pop()!;
    if (id === taskId) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...(next.get(id) ?? []));
  }
  return false;
}

export const MAX_DEPENDENCIES = 20;
