-- Covering index for the main streaming/listing query (deleted=false ORDER BY id)
CREATE INDEX IF NOT EXISTS idx_work_item_deleted_id ON work_item(deleted, id);

-- Composite index for delta sync: findByUpdatedAtAfterAndDeletedFalse
CREATE INDEX IF NOT EXISTS idx_work_item_deleted_updated_at ON work_item(deleted, updated_at);

-- Composite index for client HOLD items memo bulk update
CREATE INDEX IF NOT EXISTS idx_work_item_client_status_deleted ON work_item(client_id, status, deleted);

-- Index for recent changes query ordering
CREATE INDEX IF NOT EXISTS idx_field_change_log_changed_by ON field_change_log(changed_by, changed_at DESC);
