// Pano sıralaması: sunucudaki sırayla aynı karşılaştırma ve sürükle-bırak sonrası yeni sütun dizisi.

interface Orderable {
  id: number;
  status: string;
  position: number | null;
  created_at: string;
}

/** position artan (boşlar sonda), eşitlikte oluşturulma sırası. */
export function byPosition(a: Orderable, b: Orderable) {
  if (a.position !== b.position) {
    if (a.position === null) return 1;
    if (b.position === null) return -1;
    return a.position - b.position;
  }
  return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id - b.id;
}

export type DropTarget = { task: number } | { column: string };

/**
 * Bırakılan yere göre hedef sütunun yeni id dizisini verir; hiçbir şey değişmediyse null.
 * `tasks` panoda görünen sırayla gelmelidir.
 */
export function planDrop(tasks: Orderable[], activeId: number, target: DropTarget): { status: string; ids: number[] } | null {
  const active = tasks.find((t) => t.id === activeId);
  if (!active) return null;
  const overTask = 'task' in target ? tasks.find((t) => t.id === target.task) : undefined;
  if ('task' in target && !overTask) return null;
  const status = overTask ? overTask.status : (target as { column: string }).column;

  const column = tasks.filter((t) => t.status === status).map((t) => t.id);
  const without = column.filter((id) => id !== activeId);
  let index = without.length;
  if (overTask && overTask.id !== activeId) {
    index = without.indexOf(overTask.id);
    // Aynı sütunda aşağı taşırken üzerine gelinen kartın altına yerleşir
    if (status === active.status && column.indexOf(activeId) < column.indexOf(overTask.id)) index += 1;
  } else if (overTask) {
    return null; // kendi üstüne bırakıldı
  }
  const ids = [...without.slice(0, index), activeId, ...without.slice(index)];
  if (status === active.status && ids.every((id, i) => id === column[i])) return null;
  return { status, ids };
}
