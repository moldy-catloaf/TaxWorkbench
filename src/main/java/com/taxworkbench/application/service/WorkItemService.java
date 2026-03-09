package com.taxworkbench.application.service;

import com.taxworkbench.application.port.in.ManageWorkItemUseCase;
import com.taxworkbench.application.port.out.ChangeLogRepository;
import com.taxworkbench.application.port.out.ClientRepository;
import com.taxworkbench.application.port.out.EventPublisher;
import com.taxworkbench.application.port.out.WorkItemRepository;
import com.taxworkbench.domain.audit.ChangeLog;
import com.taxworkbench.domain.client.Client;
import com.taxworkbench.domain.client.ClientStatus;
import com.taxworkbench.domain.workitem.WorkItem;
import com.taxworkbench.domain.workitem.WorkStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@Transactional
public class WorkItemService implements ManageWorkItemUseCase {

    private static final Logger log = LoggerFactory.getLogger(WorkItemService.class);

    private final WorkItemRepository workItemRepository;
    private final ClientRepository clientRepository;
    private final EventPublisher eventPublisher;
    private final ChangeLogRepository changeLogRepository;

    public WorkItemService(WorkItemRepository workItemRepository,
                           ClientRepository clientRepository,
                           EventPublisher eventPublisher,
                           ChangeLogRepository changeLogRepository) {
        this.workItemRepository = workItemRepository;
        this.clientRepository = clientRepository;
        this.eventPublisher = eventPublisher;
        this.changeLogRepository = changeLogRepository;
    }

    @Override
    public WorkItem createWorkItem(CreateWorkItemCommand command) {
        // SELECT FOR UPDATE to prevent race condition with Client INACTIVE transition
        Client client = clientRepository.findByIdForUpdate(command.clientId())
                .orElseThrow(() -> new IllegalArgumentException("Client not found: " + command.clientId()));

        if (client.getStatus() == ClientStatus.INACTIVE) {
            throw new IllegalStateException(
                    "Cannot create WorkItem for INACTIVE client: %s (id=%d)".formatted(client.getName(), client.getId()));
        }

        WorkItem workItem = WorkItem.create(
                client, command.type(), command.assignee(),
                command.dueDate(), command.taxType(), command.taxYear(),
                command.tags(), command.memo());

        var events = workItem.getDomainEvents();
        workItem.clearDomainEvents();

        WorkItem saved = workItemRepository.save(workItem);

        events.forEach(eventPublisher::publish);

        return saved;
    }

    @Override
    @Transactional(readOnly = true)
    public WorkItem getWorkItem(Long id) {
        return workItemRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("WorkItem not found: " + id));
    }

    @Override
    public WorkItem updateWorkItem(Long id, Long expectedVersion, Map<String, Object> fields, String changedBy) {
        WorkItem workItem = workItemRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("WorkItem not found: " + id));

        if (expectedVersion != null && !workItem.getVersion().equals(expectedVersion)) {
            throw new OptimisticLockConflictException(id, expectedVersion, workItem.getVersion());
        }

        fields.forEach((fieldName, value) -> workItem.updateField(fieldName, value, changedBy));

        var events = workItem.getDomainEvents();
        workItem.clearDomainEvents();

        WorkItem saved = workItemRepository.save(workItem);

        events.forEach(eventPublisher::publish);

        return saved;
    }

    @Override
    public WorkItem changeStatus(Long id, Long expectedVersion, WorkStatus newStatus, String changedBy) {
        WorkItem workItem = workItemRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("WorkItem not found: " + id));

        if (expectedVersion != null && !workItem.getVersion().equals(expectedVersion)) {
            throw new OptimisticLockConflictException(id, expectedVersion, workItem.getVersion());
        }

        workItem.changeStatus(newStatus, changedBy);

        var events = workItem.getDomainEvents();
        workItem.clearDomainEvents();

        WorkItem saved = workItemRepository.save(workItem);

        events.forEach(eventPublisher::publish);

        return saved;
    }

    @Override
    public void deleteWorkItem(Long id) {
        WorkItem workItem = workItemRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("WorkItem not found: " + id));
        workItem.softDelete();
        workItemRepository.save(workItem);
    }

    @Override
    @Transactional(readOnly = true)
    public List<WorkItem> getDeletedWorkItems() {
        return workItemRepository.findDeleted();
    }

    @Override
    public WorkItem restoreWorkItem(Long id) {
        WorkItem workItem = workItemRepository.findByIdIncludingDeleted(id)
                .orElseThrow(() -> new IllegalArgumentException("WorkItem not found: " + id));
        if (!workItem.isDeleted()) {
            throw new IllegalStateException("WorkItem is not deleted: " + id);
        }
        workItem.setDeleted(false);
        workItem.setUpdatedAt(LocalDateTime.now());
        return workItemRepository.save(workItem);
    }

    @Override
    @Transactional(readOnly = true)
    public Stream<WorkItem> streamAllForIndex() {
        return workItemRepository.streamAllSummaries();
    }

    @Override
    @Transactional(readOnly = true)
    public long getCount() {
        return workItemRepository.count();
    }

    @Override
    @Transactional(readOnly = true)
    public DeltaSyncResult getChangesSince(LocalDateTime since) {
        var updated = workItemRepository.findChangedSince(since);
        var deleted = workItemRepository.findDeletedIdsSince(since);
        return new DeltaSyncResult(updated, deleted, LocalDateTime.now());
    }

    @Override
    public BulkUpdateResult bulkUpdate(List<Long> ids, Map<String, Object> fields, String changedBy) {
        if (ids.isEmpty()) {
            return new BulkUpdateResult(List.of(), List.of(), List.of());
        }

        long start = System.currentTimeMillis();

        // 1) Snapshot old values
        List<WorkItem> oldItems = workItemRepository.findByIds(ids);
        Map<Long, WorkItem> oldMap = oldItems.stream()
                .collect(Collectors.toMap(WorkItem::getId, w -> w));
        List<Long> foundIds = oldItems.stream().map(WorkItem::getId).toList();

        // Track not-found IDs
        Set<Long> foundSet = new HashSet<>(foundIds);
        List<BulkUpdateResult.FailedItem> failed = ids.stream()
                .filter(id -> !foundSet.contains(id))
                .map(id -> new BulkUpdateResult.FailedItem(id, "항목 없음"))
                .collect(Collectors.toCollection(ArrayList::new));

        // 2) Build change logs from old values vs requested new values (before SQL)
        List<ChangeLog> changeLogs = new ArrayList<>();
        List<Long> successIds = new ArrayList<>();

        // Compute new field values as strings for diff
        Map<String, String> newFieldValues = new HashMap<>();
        for (var entry : fields.entrySet()) {
            newFieldValues.put(entry.getKey(), entry.getValue() != null ? entry.getValue().toString() : null);
        }

        for (Long id : foundIds) {
            WorkItem oldItem = oldMap.get(id);
            if (oldItem == null) continue;

            boolean willChange = false;
            for (String fieldName : fields.keySet()) {
                String oldVal = getFieldAsString(oldItem, fieldName);
                String newVal = newFieldValues.get(fieldName);
                if (!Objects.equals(oldVal, newVal)) {
                    changeLogs.add(ChangeLog.create(id, fieldName, oldVal, newVal, changedBy, null));
                    willChange = true;
                }
            }
            if (willChange) {
                successIds.add(id);
            }
            // Items with no actual change are silently skipped (not failed)
        }

        // 3) Execute batch UPDATE (single SQL for all fields) — only for items that actually change
        if (!successIds.isEmpty()) {
            int updated = workItemRepository.bulkUpdateFields(successIds, fields);
            log.info("Bulk update {} fields: {}/{} rows updated", fields.size(), updated, successIds.size());
        }

        // 4) Save change logs
        if (!changeLogs.isEmpty()) {
            changeLogRepository.saveAll(changeLogs);
        }

        // 5) Fetch updated items for response
        List<WorkItem> updatedItems = successIds.isEmpty() ? List.of() : workItemRepository.findByIds(successIds);

        long elapsed = System.currentTimeMillis() - start;
        log.info("bulkUpdate completed: {} success, {} failed, {} change logs in {}ms",
                successIds.size(), failed.size(), changeLogs.size(), elapsed);

        return new BulkUpdateResult(successIds, failed, updatedItems);
    }

    private String getFieldAsString(WorkItem item, String fieldName) {
        return switch (fieldName) {
            case "status" -> item.getStatus() != null ? item.getStatus().name() : null;
            case "assignee" -> item.getAssignee();
            case "dueDate" -> item.getDueDate() != null ? item.getDueDate().toString() : null;
            case "priority" -> item.getPriority() != null ? item.getPriority().name() : null;
            case "memo" -> item.getMemo();
            case "taxType" -> item.getTaxType();
            case "taxYear" -> item.getTaxYear() != null ? item.getTaxYear().toString() : null;
            case "type" -> item.getType() != null ? item.getType().name() : null;
            case "tags" -> item.getTags() != null ? item.getTags().toString() : null;
            default -> null;
        };
    }

    /**
     * @deprecated Use {@link com.taxworkbench.domain.exception.OptimisticLockConflictException} directly.
     * Kept as a type alias for backward compatibility with existing exception handlers.
     */
    public static class OptimisticLockConflictException
            extends com.taxworkbench.domain.exception.OptimisticLockConflictException {
        public OptimisticLockConflictException(Long entityId, Long expectedVersion, Long actualVersion) {
            super(entityId, expectedVersion, actualVersion);
        }
    }
}
