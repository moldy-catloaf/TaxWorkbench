-- Performance indexes for common filter combinations and search patterns

-- 클라이언트명 검색 최적화
CREATE INDEX IF NOT EXISTS idx_work_item_client_name ON work_item(client_name);

-- 복합 인덱스: 필터 조합 최적화
CREATE INDEX IF NOT EXISTS idx_work_item_deleted_status ON work_item(deleted, status);
CREATE INDEX IF NOT EXISTS idx_work_item_status_assignee ON work_item(status, assignee);
CREATE INDEX IF NOT EXISTS idx_work_item_status_due_date ON work_item(status, due_date);

-- 생성일 범위 쿼리
CREATE INDEX IF NOT EXISTS idx_work_item_created_at ON work_item(created_at);

-- 변경이력 조회 최적화
CREATE INDEX IF NOT EXISTS idx_field_change_log_changed_at ON field_change_log(changed_at);
CREATE INDEX IF NOT EXISTS idx_field_change_log_work_item_changed ON field_change_log(work_item_id, changed_at);
