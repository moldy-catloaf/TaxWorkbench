package com.taxworkbench.application.port.in;

import com.taxworkbench.domain.workitem.Priority;
import com.taxworkbench.domain.workitem.WorkItem;
import com.taxworkbench.domain.workitem.WorkStatus;
import com.taxworkbench.domain.workitem.WorkType;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;


public interface ManageWorkItemUseCase {

    WorkItem createWorkItem(CreateWorkItemCommand command);

    WorkItem getWorkItem(Long id);

    WorkItem updateWorkItem(Long id, Long expectedVersion, Map<String, Object> fields, String changedBy);

    WorkItem changeStatus(Long id, Long expectedVersion, WorkStatus newStatus, String changedBy);

    void deleteWorkItem(Long id);

    List<WorkItem> getDeletedWorkItems();

    WorkItem restoreWorkItem(Long id);

    BulkUpdateResult bulkUpdate(List<Long> ids, Map<String, Object> fields, String changedBy);

    /**
     * Returns a Stream of all work items for the index endpoint.
     * The caller is responsible for consuming the stream within an active transaction.
     */
    Stream<WorkItem> streamAllForIndex();

    long getCount();

    DeltaSyncResult getChangesSince(LocalDateTime since);

    record CreateWorkItemCommand(
            Long clientId,
            WorkType type,
            String assignee,
            LocalDate dueDate,
            String taxType,
            Integer taxYear,
            List<String> tags,
            String memo
    ) {}

    record DeltaSyncResult(
            List<WorkItem> updated,
            List<Long> deleted,
            LocalDateTime serverTime
    ) {}

    record BulkUpdateResult(
            List<Long> success,
            List<FailedItem> failed,
            List<WorkItem> updatedItems
    ) {
        public record FailedItem(Long id, String reason) {}
    }
}
