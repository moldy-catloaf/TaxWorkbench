package com.taxworkbench.application.port.in;

import com.taxworkbench.domain.audit.ChangeLog;

import java.time.LocalDateTime;
import java.util.List;

public interface AuditQueryUseCase {

    AuditResult getWorkItemHistory(Long workItemId, int page, int size);

    RecentChangesResult getRecentChanges(int page, int size, String changedBy, String fieldName, String search);

    record AuditResult(
            List<ChangeLog> items,
            boolean hasMore,
            int page,
            int size
    ) {}

    record RecentChangeItem(
            Long id,
            Long workItemId,
            String clientName,
            String fieldName,
            String oldValue,
            String newValue,
            String changedBy,
            LocalDateTime changedAt,
            String changeReason
    ) {}

    record RecentChangesResult(
            List<RecentChangeItem> items,
            boolean hasMore,
            int page,
            int size
    ) {}
}
