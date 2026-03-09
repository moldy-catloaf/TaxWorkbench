package com.taxworkbench.domain.deadletter;

import java.time.LocalDateTime;

/**
 * Domain model for dead letter events (failed domain event processing).
 */
public class DeadLetter {

    private Long id;
    private String eventType;
    private String payload;
    private String failureReason;
    private LocalDateTime createdAt;
    private boolean resolved;
    private LocalDateTime resolvedAt;

    public DeadLetter() {}

    public DeadLetter(Long id, String eventType, String payload, String failureReason,
                      LocalDateTime createdAt, boolean resolved, LocalDateTime resolvedAt) {
        this.id = id;
        this.eventType = eventType;
        this.payload = payload;
        this.failureReason = failureReason;
        this.createdAt = createdAt;
        this.resolved = resolved;
        this.resolvedAt = resolvedAt;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getEventType() { return eventType; }
    public void setEventType(String eventType) { this.eventType = eventType; }
    public String getPayload() { return payload; }
    public void setPayload(String payload) { this.payload = payload; }
    public String getFailureReason() { return failureReason; }
    public void setFailureReason(String failureReason) { this.failureReason = failureReason; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public boolean isResolved() { return resolved; }
    public void setResolved(boolean resolved) { this.resolved = resolved; }
    public LocalDateTime getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(LocalDateTime resolvedAt) { this.resolvedAt = resolvedAt; }
}
