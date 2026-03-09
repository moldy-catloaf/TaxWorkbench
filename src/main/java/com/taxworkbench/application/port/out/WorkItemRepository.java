package com.taxworkbench.application.port.out;

import com.taxworkbench.domain.workitem.WorkItem;
import com.taxworkbench.domain.workitem.WorkItemExportRow;
import com.taxworkbench.domain.workitem.WorkStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;

public interface WorkItemRepository {

    WorkItem save(WorkItem workItem);

    Optional<WorkItem> findById(Long id);

    List<WorkItem> findByClientIdAndStatus(Long clientId, WorkStatus status);

    List<WorkItem> findByClientIdAndStatusIn(Long clientId, List<WorkStatus> statuses);

    long countByClientIdAndStatusIn(Long clientId, List<WorkStatus> statuses);

    Stream<WorkItem> streamAllSummaries();

    List<WorkItem> findChangedSince(LocalDateTime since);

    List<Long> findDeletedIdsSince(LocalDateTime since);

    void updateClientNameByClientId(Long clientId, String newName);

    void updateBizNoByClientId(Long clientId, String newBizNo);

    void batchInsert(List<WorkItem> workItems);

    Stream<WorkItem> streamByFilter(WorkItemFilter filter);

    /**
     * Lightweight projection for CSV export (loads all into memory).
     * Prefer {@link #streamExportRowsByFilter(WorkItemFilter)} for large datasets.
     */
    List<WorkItemExportRow> findExportRowsByFilter(WorkItemFilter filter);

    /**
     * Streaming lightweight projection for CSV export.
     * Uses cursor-based JDBC iteration to avoid loading all rows into memory.
     */
    Stream<WorkItemExportRow> streamExportRowsByFilter(WorkItemFilter filter);

    long count();

    void deleteById(Long id);

    List<WorkItem> findDeleted();

    Optional<WorkItem> findByIdIncludingDeleted(Long id);

    List<WorkItem> findByIds(List<Long> ids);

    /**
     * Batch UPDATE status for all given IDs where current status is in validSourceStatuses.
     * Returns the number of rows actually updated.
     */
    int bulkUpdateStatus(List<Long> ids, WorkStatus newStatus, List<WorkStatus> validSourceStatuses);

    /**
     * Batch UPDATE a single column for all given IDs.
     * fieldName is the domain field name (e.g. "assignee", "dueDate").
     * Returns the number of rows actually updated.
     */
    int bulkUpdateField(List<Long> ids, String fieldName, Object value);

    /**
     * Batch UPDATE multiple fields in a single SQL statement.
     * fields map: domain field name -> value (e.g. "assignee" -> "kimtax", "status" -> WorkStatus.DONE).
     * Returns the number of rows actually updated.
     */
    int bulkUpdateFields(List<Long> ids, Map<String, Object> fields);

    /**
     * Bulk append memo text for HOLD items of a given client.
     */
    int bulkAppendMemoForClientHoldItems(Long clientId, String memoSuffix);

    /**
     * Bulk update client_tier and recalculate priority for active work items of a client.
     * Priority logic: URGENT is preserved; otherwise VIP -> HIGH, others -> NORMAL.
     * Returns number of rows updated.
     */
    int bulkRecalculatePriorityForClient(Long clientId, String newTier);

    record WorkItemFilter(
            List<WorkStatus> statuses,
            String assignee,
            String clientName,
            String tier,
            String search,
            java.time.LocalDate dueBefore,
            java.time.LocalDate dueAfter,
            Integer taxYear,
            String workType,
            String taxType
    ) {}
}
