// Yapay zekânın önerdiği görev planı: istemci (önizleme) ve sunucu (kayıt) aynı kuralları kullanır.
import { TASK_PRIORITIES, type TaskPriority } from './roles';

export const PLAN_LIMITS = { tasks: 12, subtasks: 6, title: 200, description: 1000, goal: 1500 } as const;

export interface PlannedTask {
  title: string;
  description: string;
  priority: TaskPriority;
  subtasks: string[];
}

const clean = (value: unknown, max: number) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** Modelden ya da istemciden gelen ham listeyi güvenli bir plana çevirir; bozuk öğeler atılır. */
export function sanitizePlan(raw: unknown): PlannedTask[] {
  if (!Array.isArray(raw)) return [];
  const plan: PlannedTask[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const t = item as Record<string, unknown>;
    const title = clean(t.title, PLAN_LIMITS.title);
    if (!title) continue;
    const priority = TASK_PRIORITIES.includes(t.priority as TaskPriority) ? (t.priority as TaskPriority) : 'medium';
    const subtasks = (Array.isArray(t.subtasks) ? t.subtasks : [])
      .map((s) => clean(s, PLAN_LIMITS.title))
      .filter(Boolean)
      .slice(0, PLAN_LIMITS.subtasks);
    plan.push({ title, description: clean(t.description, PLAN_LIMITS.description), priority, subtasks });
    if (plan.length === PLAN_LIMITS.tasks) break;
  }
  return plan;
}
