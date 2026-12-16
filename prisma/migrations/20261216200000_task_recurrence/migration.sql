-- Tekrarlayan görevler
ALTER TABLE "tasks" ADD COLUMN "recurrence" TEXT;
ALTER TABLE "tasks" ADD COLUMN "next_task_id" INTEGER;
CREATE UNIQUE INDEX "tasks_next_task_id_key" ON "tasks"("next_task_id");
