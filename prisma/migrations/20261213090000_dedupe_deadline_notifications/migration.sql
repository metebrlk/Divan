-- Aynı görev için süre bildirimleri eşzamanlı isteklerde iki kez oluşabiliyordu.
DELETE FROM "notifications" a
USING "notifications" b
WHERE a.id > b.id
  AND a.user_id = b.user_id
  AND a.type = b.type
  AND a.related_entity_id = b.related_entity_id
  AND a.related_entity_type = 'task'
  AND b.related_entity_type = 'task'
  AND a.type IN ('task_due_soon', 'task_overdue');

CREATE UNIQUE INDEX "notifications_deadline_once"
  ON "notifications" ("user_id", "type", "related_entity_id")
  WHERE "related_entity_type" = 'task' AND "type" IN ('task_due_soon', 'task_overdue');
