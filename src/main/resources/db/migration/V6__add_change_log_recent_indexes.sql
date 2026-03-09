-- Index for recent changes query (ORDER BY changed_at DESC with LIMIT)
CREATE INDEX IF NOT EXISTS idx_change_log_changed_at_desc ON field_change_log(changed_at DESC);

-- Composite index for filtering by user + time ordering
CREATE INDEX IF NOT EXISTS idx_change_log_changed_by_at ON field_change_log(changed_by, changed_at DESC);
