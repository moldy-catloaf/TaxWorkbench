package com.taxworkbench.application.service;

import com.taxworkbench.application.port.in.AuditQueryUseCase;
import com.taxworkbench.application.port.out.ChangeLogRepository;
import com.taxworkbench.application.port.out.RecentChangeProjection;
import com.taxworkbench.domain.audit.ChangeLog;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class AuditService implements AuditQueryUseCase {

    private final ChangeLogRepository changeLogRepository;

    public AuditService(ChangeLogRepository changeLogRepository) {
        this.changeLogRepository = changeLogRepository;
    }

    @Override
    public RecentChangesResult getRecentChanges(int page, int size, String changedBy, String fieldName, String search) {
        int offset = page * size;
        List<RecentChangeProjection> projections = changeLogRepository.findRecent(offset, size + 1, changedBy, fieldName, search);
        boolean hasMore = projections.size() > size;
        if (hasMore) {
            projections = projections.subList(0, size);
        }
        List<RecentChangeItem> items = projections.stream()
                .map(p -> new RecentChangeItem(p.id(), p.workItemId(), p.clientName(),
                        p.fieldName(), p.oldValue(), p.newValue(), p.changedBy(),
                        p.changedAt(), p.changeReason()))
                .toList();
        return new RecentChangesResult(items, hasMore, page, size);
    }

    @Override
    public AuditResult getWorkItemHistory(Long workItemId, int page, int size) {
        int offset = page * size;
        List<ChangeLog> items = changeLogRepository.findByWorkItemId(workItemId, offset, size + 1);
        boolean hasMore = items.size() > size;
        if (hasMore) {
            items = items.subList(0, size);
        }
        return new AuditResult(items, hasMore, page, size);
    }
}
