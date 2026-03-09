package com.taxworkbench.domain.exception;

/**
 * Domain-level exception for optimistic locking conflicts.
 * Shared across services (WorkItemService, ClientService, etc.).
 */
public class OptimisticLockConflictException extends RuntimeException {

    private final Long entityId;
    private final Long expectedVersion;
    private final Long actualVersion;

    public OptimisticLockConflictException(Long entityId, Long expectedVersion, Long actualVersion) {
        super("Optimistic lock conflict for entity %d: expected version %d, actual %d"
                .formatted(entityId, expectedVersion, actualVersion));
        this.entityId = entityId;
        this.expectedVersion = expectedVersion;
        this.actualVersion = actualVersion;
    }

    public Long getEntityId() { return entityId; }
    public Long getExpectedVersion() { return expectedVersion; }
    public Long getActualVersion() { return actualVersion; }
}
