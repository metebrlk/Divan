// Proje sayfasındaki görev filtreleri: saf fonksiyonlar (birim testli) ve adres çubuğu eşlemesi.

export interface TaskFilters {
  q: string;
  priority: string; // 'all' | öncelik
  assignee: string; // 'all' | 'me' | 'none' | kullanıcı id
  label: string; // 'all' | etiket id
  due: string; // 'all' | 'overdue' | 'week' | 'none'
}

export const EMPTY_FILTERS: TaskFilters = { q: '', priority: 'all', assignee: 'all', label: 'all', due: 'all' };

export const DUE_LABELS: Record<string, string> = {
  overdue: 'Gecikenler',
  week: 'Bu hafta teslim',
  none: 'Tarihsiz',
};

interface FilterableTask {
  title: string;
  description: string | null;
  status: string;
  priority: string | null;
  due_date: string | null;
  assignees: { user_id: number }[];
  assigned_teams: unknown[];
  labels: { label_id: number }[];
}

const PARAM: Record<keyof TaskFilters, string> = { q: 'q', priority: 'oncelik', assignee: 'kisi', label: 'etiket', due: 'teslim' };

/** Adres çubuğundaki sorgudan filtreleri okur; tanınmayan değerler yok sayılır. */
export function filtersFromParams(params: { get(name: string): string | null }): TaskFilters {
  const f = { ...EMPTY_FILTERS };
  for (const key of Object.keys(PARAM) as (keyof TaskFilters)[]) {
    const v = params.get(PARAM[key]);
    if (v) f[key] = key === 'q' ? v.slice(0, 200) : v;
  }
  if (f.due !== 'all' && !(f.due in DUE_LABELS)) f.due = 'all';
  return f;
}

/** Filtreleri mevcut sorguya yazar (taskId gibi diğer parametreler korunur). */
export function filtersToSearch(filters: TaskFilters, current: string): string {
  const params = new URLSearchParams(current);
  for (const key of Object.keys(PARAM) as (keyof TaskFilters)[]) {
    const v = filters[key].trim();
    if (v && v !== 'all') params.set(PARAM[key], v);
    else params.delete(PARAM[key]);
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

export function activeFilterCount(f: TaskFilters) {
  return [f.priority, f.assignee, f.label, f.due].filter((v) => v !== 'all').length;
}

const DAY = 86_400_000;

function matchesDue(task: FilterableTask, due: string, now: number) {
  if (due === 'all') return true;
  if (due === 'none') return !task.due_date;
  if (!task.due_date || task.status === 'done') return false;
  const t = new Date(task.due_date).getTime();
  if (due === 'overdue') return t < now;
  if (due === 'week') return t >= now && t <= now + 7 * DAY;
  return true;
}

function textOf(task: FilterableTask) {
  return `${task.title} ${task.description ?? ''}`.toLocaleLowerCase('tr');
}

/**
 * Üst düzey görevleri filtreler. Arama alt görevlerin başlığında da yapılır:
 * eşleşen alt görevin üst görevi listede kalır.
 */
export function filterTasks<T extends FilterableTask>(
  tasks: T[],
  f: TaskFilters,
  ctx: { userId?: number; subtasksOf?: (task: T) => FilterableTask[] | undefined; now?: number },
): T[] {
  const q = f.q.trim().toLocaleLowerCase('tr');
  const now = ctx.now ?? Date.now();
  return tasks.filter((t) => {
    if (f.priority !== 'all' && t.priority !== f.priority) return false;
    if (f.assignee === 'me' && !t.assignees.some((a) => a.user_id === ctx.userId)) return false;
    if (f.assignee === 'none' && (t.assignees.length > 0 || t.assigned_teams.length > 0)) return false;
    if (!['all', 'me', 'none'].includes(f.assignee) && !t.assignees.some((a) => a.user_id === Number(f.assignee))) return false;
    if (f.label !== 'all' && !t.labels.some((l) => l.label_id === Number(f.label))) return false;
    if (!matchesDue(t, f.due, now)) return false;
    if (q && !textOf(t).includes(q) && !(ctx.subtasksOf?.(t) ?? []).some((s) => textOf(s).includes(q))) return false;
    return true;
  });
}
