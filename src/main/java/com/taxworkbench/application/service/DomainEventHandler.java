package com.taxworkbench.application.service;

import com.taxworkbench.application.port.out.ChangeLogRepository;
import com.taxworkbench.application.port.out.DeadLetterRepository;
import com.taxworkbench.application.port.out.WorkItemRepository;
import com.taxworkbench.domain.audit.ChangeLog;
import com.taxworkbench.domain.client.Client.ClientDeactivated;
import com.taxworkbench.domain.client.Client.ClientNameChanged;
import com.taxworkbench.domain.client.Client.ClientTierChanged;
import com.taxworkbench.domain.workitem.WorkItem;
import com.taxworkbench.domain.workitem.WorkItem.WorkItemFieldChanged;
import com.taxworkbench.domain.workitem.WorkStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;

@Component
public class DomainEventHandler {

    private static final Logger log = LoggerFactory.getLogger(DomainEventHandler.class);
    private static final int MAX_RETRY_ATTEMPTS = 3;
    private static final long RETRY_DELAY_MS = 500;

    private final WorkItemRepository workItemRepository;
    private final ChangeLogRepository changeLogRepository;
    private final DeadLetterRepository deadLetterRepository;

    public DomainEventHandler(WorkItemRepository workItemRepository,
                              ChangeLogRepository changeLogRepository,
                              DeadLetterRepository deadLetterRepository) {
        this.workItemRepository = workItemRepository;
        this.changeLogRepository = changeLogRepository;
        this.deadLetterRepository = deadLetterRepository;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onClientDeactivated(ClientDeactivated event) {
        executeWithRetry("ClientDeactivated", event.toString(), () -> {
            log.info("Processing ClientDeactivated event for client: {}", event.clientId());
            // Issue #10: Use bulk update instead of individual save() calls
            List<WorkItem> todoItems = workItemRepository.findByClientIdAndStatus(event.clientId(), WorkStatus.TODO);
            if (!todoItems.isEmpty()) {
                List<Long> todoIds = todoItems.stream().map(WorkItem::getId).toList();
                workItemRepository.bulkUpdateStatus(todoIds, WorkStatus.HOLD, List.of(WorkStatus.TODO));
            }
        });
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onClientTierChanged(ClientTierChanged event) {
        executeWithRetry("ClientTierChanged", event.toString(), () -> {
            log.info("Processing ClientTierChanged event for client: {} ({} -> {})",
                    event.clientId(), event.oldTier(), event.newTier());
            // Use single bulk SQL instead of N+1 individual saves
            int updated = workItemRepository.bulkRecalculatePriorityForClient(
                    event.clientId(), event.newTier().name());
            log.info("Bulk updated {} work items for tier change", updated);
        });
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onClientNameChanged(ClientNameChanged event) {
        executeWithRetry("ClientNameChanged", event.toString(), () -> {
            log.info("Processing ClientNameChanged event for client: {} ('{}' -> '{}')",
                    event.clientId(), event.oldName(), event.newName());
            workItemRepository.updateClientNameByClientId(event.clientId(), event.newName());
        });
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onWorkItemFieldChanged(WorkItemFieldChanged event) {
        executeWithRetry("WorkItemFieldChanged", event.toString(), () -> {
            ChangeLog changeLog = ChangeLog.create(
                    event.workItemId(), event.fieldName(),
                    event.oldValue(), event.newValue(),
                    event.changedBy(), null);
            changeLogRepository.save(changeLog);
        });
    }

    /**
     * Manual retry logic to replace @Retryable (which doesn't work correctly
     * combined with @TransactionalEventListener).
     */
    private void executeWithRetry(String eventType, String payload, Runnable action) {
        Exception lastException = null;
        for (int attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
            try {
                action.run();
                return;
            } catch (Exception e) {
                lastException = e;
                log.warn("Attempt {}/{} failed for {}: {}", attempt, MAX_RETRY_ATTEMPTS, eventType, e.getMessage());
                if (attempt < MAX_RETRY_ATTEMPTS) {
                    try {
                        Thread.sleep(RETRY_DELAY_MS);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        break;
                    }
                }
            }
        }
        log.error("Failed to process {} after {} retries", eventType, MAX_RETRY_ATTEMPTS, lastException);
        deadLetterRepository.save(eventType, payload, lastException != null ? lastException.getMessage() : "Unknown error");
    }
}
