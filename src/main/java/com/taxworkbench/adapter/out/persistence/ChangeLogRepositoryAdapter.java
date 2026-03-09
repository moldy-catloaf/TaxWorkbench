package com.taxworkbench.adapter.out.persistence;

import com.taxworkbench.adapter.out.persistence.mapper.ChangeLogMapper;
import com.taxworkbench.application.port.out.ChangeLogRepository;
import com.taxworkbench.application.port.out.RecentChangeProjection;
import com.taxworkbench.domain.audit.ChangeLog;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;

@Repository
public class ChangeLogRepositoryAdapter implements ChangeLogRepository {

    private final ChangeLogJpaRepository jpaRepository;
    private final JdbcTemplate jdbcTemplate;

    public ChangeLogRepositoryAdapter(ChangeLogJpaRepository jpaRepository, JdbcTemplate jdbcTemplate) {
        this.jpaRepository = jpaRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public ChangeLog save(ChangeLog changeLog) {
        var entity = ChangeLogMapper.toEntity(changeLog);
        var saved = jpaRepository.save(entity);
        return ChangeLogMapper.toDomain(saved);
    }

    @Override
    public List<ChangeLog> saveAll(List<ChangeLog> changeLogs) {
        if (changeLogs.isEmpty()) return List.of();

        String sql = """
            INSERT INTO field_change_log (work_item_id, field_name, old_value, new_value, changed_by, changed_at, change_reason)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """;

        jdbcTemplate.batchUpdate(sql, changeLogs, 1000, (ps, log) -> {
            ps.setLong(1, log.getWorkItemId());
            ps.setString(2, log.getFieldName());
            ps.setString(3, log.getOldValue());
            ps.setString(4, log.getNewValue());
            ps.setString(5, log.getChangedBy());
            ps.setTimestamp(6, java.sql.Timestamp.valueOf(log.getChangedAt()));
            ps.setString(7, log.getChangeReason());
        });

        return changeLogs;
    }

    @Override
    public List<ChangeLog> findByWorkItemId(Long workItemId, int offset, int limit) {
        // Use native JDBC with explicit index hint for H2 performance on 5M+ rows
        String sql = """
            SELECT id, work_item_id, field_name, old_value, new_value, changed_by, changed_at, change_reason
            FROM field_change_log
            WHERE work_item_id = ?
            ORDER BY changed_at DESC
            LIMIT ? OFFSET ?
            """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> {
            ChangeLog log = new ChangeLog();
            log.setId(rs.getLong("id"));
            log.setWorkItemId(rs.getLong("work_item_id"));
            log.setFieldName(rs.getString("field_name"));
            log.setOldValue(rs.getString("old_value"));
            log.setNewValue(rs.getString("new_value"));
            log.setChangedBy(rs.getString("changed_by"));
            log.setChangedAt(rs.getTimestamp("changed_at").toLocalDateTime());
            log.setChangeReason(rs.getString("change_reason"));
            return log;
        }, workItemId, limit, offset);
    }

    @Override
    public List<RecentChangeProjection> findRecent(int offset, int limit, String changedBy, String fieldName, String search) {
        StringBuilder sql = new StringBuilder("""
            SELECT cl.id, cl.work_item_id, wi.client_name, cl.field_name, cl.old_value, cl.new_value, cl.changed_by, cl.changed_at, cl.change_reason
            FROM field_change_log cl
            LEFT JOIN work_item wi ON cl.work_item_id = wi.id
            WHERE 1=1
            """);
        List<Object> params = new ArrayList<>();

        if (changedBy != null && !changedBy.isBlank()) {
            sql.append(" AND cl.changed_by = ?");
            params.add(changedBy);
        }
        if (fieldName != null && !fieldName.isBlank()) {
            sql.append(" AND cl.field_name = ?");
            params.add(fieldName);
        }
        if (search != null && !search.isBlank()) {
            sql.append(" AND (cl.old_value LIKE ? OR cl.new_value LIKE ? OR wi.client_name LIKE ?)");
            String like = "%" + search + "%";
            params.add(like);
            params.add(like);
            params.add(like);
        }

        sql.append(" ORDER BY cl.changed_at DESC LIMIT ? OFFSET ?");
        params.add(limit);
        params.add(offset);

        return jdbcTemplate.query(sql.toString(), (rs, rowNum) -> new RecentChangeProjection(
                rs.getLong("id"),
                rs.getLong("work_item_id"),
                rs.getString("client_name"),
                rs.getString("field_name"),
                rs.getString("old_value"),
                rs.getString("new_value"),
                rs.getString("changed_by"),
                rs.getTimestamp("changed_at").toLocalDateTime(),
                rs.getString("change_reason")
        ), params.toArray());
    }
}
