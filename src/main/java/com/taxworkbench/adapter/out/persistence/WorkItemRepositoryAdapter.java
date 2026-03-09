package com.taxworkbench.adapter.out.persistence;

import com.taxworkbench.adapter.out.persistence.mapper.WorkItemMapper;
import com.taxworkbench.application.port.out.WorkItemRepository;
import com.taxworkbench.domain.client.ClientTier;
import com.taxworkbench.domain.workitem.*;
import jakarta.persistence.EntityManager;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Repository
public class WorkItemRepositoryAdapter implements WorkItemRepository {

    private final WorkItemJpaRepository jpaRepository;
    private final JdbcTemplate jdbcTemplate;
    private final EntityManager entityManager;

    public WorkItemRepositoryAdapter(WorkItemJpaRepository jpaRepository, JdbcTemplate jdbcTemplate, EntityManager entityManager) {
        this.jpaRepository = jpaRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.entityManager = entityManager;
    }

    @Override
    public WorkItem save(WorkItem workItem) {
        var entity = WorkItemMapper.toEntity(workItem);
        var saved = jpaRepository.saveAndFlush(entity);
        return WorkItemMapper.toDomain(saved);
    }

    @Override
    public Optional<WorkItem> findById(Long id) {
        return jpaRepository.findByIdAndNotDeleted(id).map(WorkItemMapper::toDomain);
    }

    @Override
    public List<WorkItem> findByClientIdAndStatus(Long clientId, WorkStatus status) {
        return jpaRepository.findByClientIdAndStatusAndDeletedFalse(clientId, status).stream()
                .map(WorkItemMapper::toDomain).toList();
    }

    @Override
    public List<WorkItem> findByClientIdAndStatusIn(Long clientId, List<WorkStatus> statuses) {
        return jpaRepository.findByClientIdAndStatusInAndDeletedFalse(clientId, statuses).stream()
                .map(WorkItemMapper::toDomain).toList();
    }

    @Override
    public long countByClientIdAndStatusIn(Long clientId, List<WorkStatus> statuses) {
        return jpaRepository.countByClientIdAndStatusInAndDeletedFalse(clientId, statuses);
    }

    @Override
    public Stream<WorkItem> streamAllSummaries() {
        return jpaRepository.streamAllNotDeleted().map(WorkItemMapper::toDomain);
    }

    @Override
    public List<WorkItem> findChangedSince(LocalDateTime since) {
        return jpaRepository.findByUpdatedAtAfterAndDeletedFalse(since).stream()
                .map(WorkItemMapper::toDomain).toList();
    }

    @Override
    public List<Long> findDeletedIdsSince(LocalDateTime since) {
        return jpaRepository.findDeletedIdsByUpdatedAtAfter(since);
    }

    @Override
    public void updateClientNameByClientId(Long clientId, String newName) {
        jpaRepository.updateClientNameByClientId(clientId, newName);
    }

    @Override
    public void updateBizNoByClientId(Long clientId, String newBizNo) {
        jpaRepository.updateBizNoByClientId(clientId, newBizNo);
    }

    @Override
    public void batchInsert(List<WorkItem> workItems) {
        String sql = """
                INSERT INTO work_item (client_id, client_name, biz_no, type, status, assignee, due_date,
                    priority, tax_type, tax_year, tags, memo, status_changed_at, deleted, created_at, updated_at, version)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """;

        jdbcTemplate.batchUpdate(sql, workItems, 1000, (ps, item) -> {
            ps.setLong(1, item.getClientId());
            ps.setString(2, item.getClientName());
            ps.setString(3, item.getBizNo());
            ps.setString(4, item.getType().name());
            ps.setString(5, item.getStatus().name());
            ps.setString(6, item.getAssignee());
            ps.setObject(7, item.getDueDate());
            ps.setString(8, item.getPriority().name());
            ps.setString(9, item.getTaxType());
            ps.setObject(10, item.getTaxYear());
            ps.setString(11, WorkItemMapper.fromTags(item.getTags()));
            ps.setString(12, item.getMemo());
            ps.setTimestamp(13, Timestamp.valueOf(item.getStatusChangedAt()));
            ps.setBoolean(14, item.isDeleted());
            ps.setTimestamp(15, Timestamp.valueOf(item.getCreatedAt()));
            ps.setTimestamp(16, Timestamp.valueOf(item.getUpdatedAt()));
            ps.setLong(17, 0L);
        });
    }

    @Override
    public Stream<WorkItem> streamByFilter(WorkItemFilter filter) {
        if (filter == null) {
            return streamAllSummaries();
        }

        StringBuilder sql = new StringBuilder("SELECT * FROM work_item WHERE deleted = false");
        List<Object> params = new ArrayList<>();

        appendFilterClauses(sql, params, filter);
        sql.append(" ORDER BY id");

        // Use cursor-based streaming via PreparedStatement fetchSize instead of loading all into List
        return jdbcTemplate.queryForStream(sql.toString(), (rs, rowNum) -> mapRowToWorkItem(rs), params.toArray());
    }

    private void appendFilterClauses(StringBuilder sql, List<Object> params, WorkItemFilter filter) {
        if (filter == null) return;

        if (filter.statuses() != null && !filter.statuses().isEmpty()) {
            String placeholders = filter.statuses().stream().map(s -> "?").collect(Collectors.joining(","));
            sql.append(" AND status IN (").append(placeholders).append(")");
            filter.statuses().forEach(s -> params.add(s.name()));
        }
        if (filter.assignee() != null) {
            sql.append(" AND assignee = ?");
            params.add(filter.assignee());
        }
        if (filter.clientName() != null) {
            sql.append(" AND client_name LIKE ?");
            params.add("%" + escapeLike(filter.clientName()) + "%");
        }
        if (filter.tier() != null) {
            sql.append(" AND client_tier = ?");
            params.add(filter.tier());
        }
        if (filter.search() != null) {
            sql.append(" AND (LOWER(client_name) LIKE ? OR LOWER(assignee) LIKE ? OR LOWER(biz_no) LIKE ? OR LOWER(memo) LIKE ?)");
            String searchPattern = "%" + escapeLike(filter.search()).toLowerCase() + "%";
            params.add(searchPattern);
            params.add(searchPattern);
            params.add(searchPattern);
            params.add(searchPattern);
        }
        if (filter.dueBefore() != null) {
            sql.append(" AND due_date < ?");
            params.add(java.sql.Date.valueOf(filter.dueBefore()));
        }
        if (filter.dueAfter() != null) {
            sql.append(" AND due_date > ?");
            params.add(java.sql.Date.valueOf(filter.dueAfter()));
        }
        if (filter.taxYear() != null) {
            sql.append(" AND tax_year = ?");
            params.add(filter.taxYear());
        }
        if (filter.workType() != null) {
            sql.append(" AND type = ?");
            params.add(filter.workType());
        }
        if (filter.taxType() != null) {
            sql.append(" AND tax_type = ?");
            params.add(filter.taxType());
        }
    }

    @Override
    public Stream<WorkItemExportRow> streamExportRowsByFilter(WorkItemFilter filter) {
        StringBuilder sql = new StringBuilder(
                "SELECT id, client_name, biz_no, type, status, assignee, due_date, priority, " +
                "tax_type, tax_year, tags, memo, created_at, updated_at FROM work_item WHERE deleted = false");
        List<Object> params = new ArrayList<>();

        appendFilterClauses(sql, params, filter);
        sql.append(" ORDER BY id");

        return jdbcTemplate.queryForStream(sql.toString(), (rs, rowNum) -> new WorkItemExportRow(
                rs.getLong("id"),
                rs.getString("client_name"),
                rs.getString("biz_no"),
                WorkType.valueOf(rs.getString("type")),
                WorkStatus.valueOf(rs.getString("status")),
                rs.getString("assignee"),
                rs.getDate("due_date") != null ? rs.getDate("due_date").toLocalDate() : null,
                Priority.valueOf(rs.getString("priority")),
                rs.getString("tax_type"),
                rs.getObject("tax_year", Integer.class),
                WorkItemMapper.toTags(rs.getString("tags")),
                rs.getString("memo"),
                rs.getTimestamp("created_at") != null ? rs.getTimestamp("created_at").toLocalDateTime() : null,
                rs.getTimestamp("updated_at") != null ? rs.getTimestamp("updated_at").toLocalDateTime() : null
        ), params.toArray());
    }

    @Override
    public List<WorkItemExportRow> findExportRowsByFilter(WorkItemFilter filter) {
        StringBuilder sql = new StringBuilder(
                "SELECT id, client_name, biz_no, type, status, assignee, due_date, priority, " +
                "tax_type, tax_year, tags, memo, created_at, updated_at FROM work_item WHERE deleted = false");
        List<Object> params = new ArrayList<>();

        appendFilterClauses(sql, params, filter);
        sql.append(" ORDER BY id");

        return jdbcTemplate.query(sql.toString(), (rs, rowNum) -> new WorkItemExportRow(
                rs.getLong("id"),
                rs.getString("client_name"),
                rs.getString("biz_no"),
                WorkType.valueOf(rs.getString("type")),
                WorkStatus.valueOf(rs.getString("status")),
                rs.getString("assignee"),
                rs.getDate("due_date") != null ? rs.getDate("due_date").toLocalDate() : null,
                Priority.valueOf(rs.getString("priority")),
                rs.getString("tax_type"),
                rs.getObject("tax_year", Integer.class),
                WorkItemMapper.toTags(rs.getString("tags")),
                rs.getString("memo"),
                rs.getTimestamp("created_at") != null ? rs.getTimestamp("created_at").toLocalDateTime() : null,
                rs.getTimestamp("updated_at") != null ? rs.getTimestamp("updated_at").toLocalDateTime() : null
        ), params.toArray());
    }

    /**
     * Escape LIKE wildcard characters (%, _) to prevent unintended pattern matching.
     */
    private static String escapeLike(String value) {
        if (value == null) return null;
        return value.replace("%", "\\%").replace("_", "\\_");
    }

    @Override
    public long count() {
        return jpaRepository.countByDeletedFalse();
    }

    @Override
    public void deleteById(Long id) {
        jpaRepository.deleteById(id);
    }

    @Override
    public List<WorkItem> findDeleted() {
        return jpaRepository.findAllDeleted().stream()
                .map(WorkItemMapper::toDomain).toList();
    }

    @Override
    public Optional<WorkItem> findByIdIncludingDeleted(Long id) {
        return jpaRepository.findByIdIncludingDeleted(id).map(WorkItemMapper::toDomain);
    }

    @Override
    public List<WorkItem> findByIds(List<Long> ids) {
        if (ids.isEmpty()) return List.of();
        // Clear JPA L1 cache to ensure fresh data after JDBC batch updates
        entityManager.clear();
        return jpaRepository.findAllById(ids).stream()
                .filter(e -> !e.isDeleted())
                .map(WorkItemMapper::toDomain)
                .toList();
    }

    @Override
    public int bulkAppendMemoForClientHoldItems(Long clientId, String memoSuffix) {
        String sql = """
                UPDATE work_item SET memo = CASE WHEN memo IS NOT NULL THEN CONCAT(memo, ?, ?) ELSE ? END,
                updated_at = CURRENT_TIMESTAMP, version = version + 1
                WHERE client_id = ? AND deleted = false AND status = 'HOLD'
                """;
        return jdbcTemplate.update(sql, "\n", memoSuffix, memoSuffix, clientId);
    }

    @Override
    public int bulkRecalculatePriorityForClient(Long clientId, String newTier) {
        // Priority logic: URGENT preserved; VIP -> HIGH, others -> NORMAL
        String newPriority = "VIP".equals(newTier) ? "HIGH" : "NORMAL";
        String sql = """
                UPDATE work_item SET client_tier = ?, priority = CASE WHEN priority = 'URGENT' THEN 'URGENT' ELSE ? END,
                updated_at = CURRENT_TIMESTAMP, version = version + 1
                WHERE client_id = ? AND deleted = false AND status IN ('TODO', 'IN_PROGRESS')
                """;
        return jdbcTemplate.update(sql, newTier, newPriority, clientId);
    }

    private static final Map<String, String> FIELD_TO_COLUMN = Map.of(
            "assignee", "assignee",
            "dueDate", "due_date",
            "priority", "priority",
            "memo", "memo",
            "taxType", "tax_type",
            "taxYear", "tax_year",
            "type", "type",
            "tags", "tags"
    );

    @Override
    public int bulkUpdateStatus(List<Long> ids, WorkStatus newStatus, List<WorkStatus> validSourceStatuses) {
        if (ids.isEmpty()) return 0;

        String idPlaceholders = ids.stream().map(i -> "?").collect(Collectors.joining(","));

        String sql = "UPDATE work_item SET status = ?, status_changed_at = CURRENT_TIMESTAMP, " +
                "updated_at = CURRENT_TIMESTAMP, version = version + 1" +
                (newStatus == WorkStatus.DONE ? ", completed_at = CURRENT_TIMESTAMP" : "") +
                " WHERE id IN (" + idPlaceholders + ") AND deleted = false";

        List<Object> params = new ArrayList<>();
        params.add(newStatus.name());
        params.addAll(ids);

        return jdbcTemplate.update(sql, params.toArray());
    }

    @Override
    public int bulkUpdateField(List<Long> ids, String fieldName, Object value) {
        if (ids.isEmpty()) return 0;

        String columnName = FIELD_TO_COLUMN.get(fieldName);
        if (columnName == null) {
            throw new IllegalArgumentException("Unknown bulk-update field: " + fieldName);
        }

        String idPlaceholders = ids.stream().map(i -> "?").collect(Collectors.joining(","));

        String sql = "UPDATE work_item SET " + columnName + " = ?, updated_at = CURRENT_TIMESTAMP, " +
                "version = version + 1 WHERE id IN (" + idPlaceholders + ") AND deleted = false";

        List<Object> params = new ArrayList<>();
        // Convert domain types to DB-storable types
        if (value instanceof LocalDate ld) {
            params.add(java.sql.Date.valueOf(ld));
        } else if (value instanceof Enum<?> e) {
            params.add(e.name());
        } else {
            params.add(value);
        }
        params.addAll(ids);

        return jdbcTemplate.update(sql, params.toArray());
    }

    @Override
    public int bulkUpdateFields(List<Long> ids, Map<String, Object> fields) {
        if (ids.isEmpty() || fields.isEmpty()) return 0;

        List<Object> params = new ArrayList<>();
        StringBuilder sql = new StringBuilder("UPDATE work_item SET ");

        boolean hasStatus = fields.containsKey("status");
        WorkStatus newStatus = hasStatus ? WorkStatus.valueOf((String) fields.get("status")) : null;

        List<String> setClauses = new ArrayList<>();

        for (var entry : fields.entrySet()) {
            String fieldName = entry.getKey();
            Object value = entry.getValue();

            if ("status".equals(fieldName)) {
                setClauses.add("status = ?");
                params.add(newStatus.name());
                setClauses.add("status_changed_at = CURRENT_TIMESTAMP");
                if (newStatus == WorkStatus.DONE) {
                    setClauses.add("completed_at = CURRENT_TIMESTAMP");
                }
            } else {
                String columnName = FIELD_TO_COLUMN.get(fieldName);
                if (columnName == null) {
                    throw new IllegalArgumentException("Unknown bulk-update field: " + fieldName);
                }
                setClauses.add(columnName + " = ?");
                if (value instanceof LocalDate ld) {
                    params.add(java.sql.Date.valueOf(ld));
                } else if (value instanceof Enum<?> e) {
                    params.add(e.name());
                } else {
                    params.add(value);
                }
            }
        }

        setClauses.add("updated_at = CURRENT_TIMESTAMP");
        setClauses.add("version = version + 1");

        sql.append(String.join(", ", setClauses));

        String idPlaceholders = ids.stream().map(i -> "?").collect(Collectors.joining(","));
        sql.append(" WHERE id IN (").append(idPlaceholders).append(") AND deleted = false");
        params.addAll(ids);

        return jdbcTemplate.update(sql.toString(), params.toArray());
    }

    private WorkItem mapRowToWorkItem(ResultSet rs) throws SQLException {
        WorkItem item = new WorkItem();
        item.setId(rs.getLong("id"));
        item.setClientId(rs.getLong("client_id"));
        item.setClientName(rs.getString("client_name"));
        item.setBizNo(rs.getString("biz_no"));
        String tierStr = rs.getString("client_tier");
        item.setClientTier(tierStr != null ? ClientTier.valueOf(tierStr) : null);
        item.setType(WorkType.valueOf(rs.getString("type")));
        item.setStatus(WorkStatus.valueOf(rs.getString("status")));
        item.setAssignee(rs.getString("assignee"));
        java.sql.Date dueDate = rs.getDate("due_date");
        item.setDueDate(dueDate != null ? dueDate.toLocalDate() : null);
        item.setPriority(Priority.valueOf(rs.getString("priority")));
        item.setTaxType(rs.getString("tax_type"));
        item.setTaxYear(rs.getObject("tax_year", Integer.class));
        item.setTags(WorkItemMapper.toTags(rs.getString("tags")));
        item.setMemo(rs.getString("memo"));
        Timestamp completedAt = rs.getTimestamp("completed_at");
        item.setCompletedAt(completedAt != null ? completedAt.toLocalDateTime() : null);
        Timestamp statusChangedAt = rs.getTimestamp("status_changed_at");
        item.setStatusChangedAt(statusChangedAt != null ? statusChangedAt.toLocalDateTime() : null);
        item.setDeleted(rs.getBoolean("deleted"));
        Timestamp createdAt = rs.getTimestamp("created_at");
        item.setCreatedAt(createdAt != null ? createdAt.toLocalDateTime() : null);
        Timestamp updatedAt = rs.getTimestamp("updated_at");
        item.setUpdatedAt(updatedAt != null ? updatedAt.toLocalDateTime() : null);
        item.setVersion(rs.getLong("version"));
        return item;
    }
}
