-- Fix: indexes from V1 were skipped due to Hibernate ddl-auto:update + Flyway baseline-on-migrate
-- Re-create all critical indexes with IF NOT EXISTS

CREATE INDEX IF NOT EXISTS idx_change_log_work_item_id ON field_change_log(work_item_id);
CREATE INDEX IF NOT EXISTS idx_change_log_work_item_date ON field_change_log(work_item_id, changed_at DESC);

CREATE INDEX IF NOT EXISTS idx_client_status ON client(status);
CREATE INDEX IF NOT EXISTS idx_client_tier ON client(tier);
CREATE INDEX IF NOT EXISTS idx_client_deleted ON client(deleted);

CREATE INDEX IF NOT EXISTS idx_work_item_client_id ON work_item(client_id);
CREATE INDEX IF NOT EXISTS idx_work_item_status ON work_item(status);
CREATE INDEX IF NOT EXISTS idx_work_item_assignee ON work_item(assignee);
CREATE INDEX IF NOT EXISTS idx_work_item_due_date ON work_item(due_date);
CREATE INDEX IF NOT EXISTS idx_work_item_updated_at ON work_item(updated_at);
CREATE INDEX IF NOT EXISTS idx_work_item_deleted ON work_item(deleted);
