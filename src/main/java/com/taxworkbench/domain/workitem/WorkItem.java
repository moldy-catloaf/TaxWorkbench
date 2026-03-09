package com.taxworkbench.domain.workitem;

import com.taxworkbench.domain.client.Client;
import com.taxworkbench.domain.client.ClientTier;
import com.taxworkbench.domain.event.DomainEvent;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class WorkItem {

    private Long id;
    private Long clientId;
    private String clientName;
    private String bizNo;
    private ClientTier clientTier;
    private WorkType type;
    private WorkStatus status;
    private String assignee;
    private LocalDate dueDate;
    private Priority priority;
    private String taxType;
    private Integer taxYear;
    private List<String> tags;
    private String memo;
    private LocalDateTime completedAt;
    private LocalDateTime statusChangedAt;
    private boolean deleted;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Long version;

    private final List<DomainEvent> domainEvents = new ArrayList<>();

    public WorkItem() {}

    public static WorkItem create(Client client, WorkType type, String assignee,
                                   LocalDate dueDate, String taxType, Integer taxYear,
                                   List<String> tags, String memo) {
        WorkItemPolicy.validateClientActive(client);
        WorkItemPolicy.validateVipAssignee(client.getTier(), assignee);

        WorkItem item = new WorkItem();
        item.clientId = client.getId();
        item.clientName = client.getName();
        item.bizNo = client.getBizNo() != null ? client.getBizNo().value() : null;
        item.clientTier = client.getTier();
        item.type = type;
        item.status = WorkStatus.TODO;
        item.assignee = assignee;
        item.priority = WorkItemPolicy.calculatePriority(client.getTier());
        item.taxType = taxType;
        item.taxYear = taxYear;
        item.tags = tags != null ? new ArrayList<>(tags) : new ArrayList<>();
        item.memo = memo;
        item.deleted = false;
        item.version = 0L;
        item.createdAt = LocalDateTime.now();
        item.updatedAt = LocalDateTime.now();
        item.statusChangedAt = LocalDateTime.now();

        // Auto due date for FILING type
        if (type == WorkType.FILING && dueDate == null && taxType != null && taxYear != null) {
            item.dueDate = DueDatePolicy.calculateDueDate(taxType, taxYear);
        } else {
            item.dueDate = dueDate;
        }

        return item;
    }

    public void changeStatus(WorkStatus newStatus, String changedBy) {
        WorkStatus oldStatus = this.status;
        this.status = newStatus;
        this.statusChangedAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();

        if (newStatus == WorkStatus.DONE) {
            this.completedAt = LocalDateTime.now();
        }

        domainEvents.add(new WorkItemFieldChanged(this.id, "status", oldStatus.name(), newStatus.name(), changedBy));
    }

    public void holdBySystemReason(String reason) {
        if (this.status == WorkStatus.TODO) {
            WorkStatus oldStatus = this.status;
            this.status = WorkStatus.HOLD;
            this.statusChangedAt = LocalDateTime.now();
            this.updatedAt = LocalDateTime.now();
            domainEvents.add(new WorkItemFieldChanged(this.id, "status", oldStatus.name(), "HOLD", "SYSTEM"));
            if (reason != null) {
                String oldMemo = this.memo;
                this.memo = (this.memo != null ? this.memo + "\n" : "") + "[SYSTEM] " + reason;
                domainEvents.add(new WorkItemFieldChanged(this.id, "memo", oldMemo, this.memo, "SYSTEM"));
            }
        }
    }

    public void recalculatePriority(ClientTier newTier) {
        Priority oldPriority = this.priority;
        this.clientTier = newTier;
        this.priority = WorkItemPolicy.recalculatePriority(newTier, this.priority);
        this.updatedAt = LocalDateTime.now();
        if (oldPriority != this.priority) {
            domainEvents.add(new WorkItemFieldChanged(this.id, "priority", oldPriority.name(), this.priority.name(), "SYSTEM"));
        }

        // Check VIP assignee rule after tier change
        if (newTier == ClientTier.VIP && (this.assignee == null || this.assignee.isBlank())) {
            domainEvents.add(new VipUnassignedWarning(this.id, this.clientId, this.clientName));
        }
    }

    public void updateField(String fieldName, Object newValue, String changedBy) {
        Object oldValue = getFieldValue(fieldName);
        setFieldValue(fieldName, newValue);
        this.updatedAt = LocalDateTime.now();
        domainEvents.add(new WorkItemFieldChanged(
                this.id, fieldName,
                oldValue != null ? oldValue.toString() : null,
                newValue != null ? newValue.toString() : null,
                changedBy));
    }

    public void updateClientName(String newClientName) {
        this.clientName = newClientName;
        this.updatedAt = LocalDateTime.now();
    }

    public void updateBizNo(String newBizNo) {
        this.bizNo = newBizNo;
        this.updatedAt = LocalDateTime.now();
    }

    public void softDelete() {
        this.deleted = true;
        this.updatedAt = LocalDateTime.now();
    }

    private Object getFieldValue(String fieldName) {
        return switch (fieldName) {
            case "assignee" -> this.assignee;
            case "dueDate" -> this.dueDate;
            case "priority" -> this.priority;
            case "memo" -> this.memo;
            case "tags" -> this.tags;
            case "taxType" -> this.taxType;
            case "taxYear" -> this.taxYear;
            case "type" -> this.type;
            default -> throw new IllegalArgumentException("Unknown field: " + fieldName);
        };
    }

    @SuppressWarnings("unchecked")
    private void setFieldValue(String fieldName, Object newValue) {
        switch (fieldName) {
            case "assignee" -> this.assignee = (String) newValue;
            case "dueDate" -> this.dueDate = (LocalDate) newValue;
            case "priority" -> this.priority = (Priority) newValue;
            case "memo" -> this.memo = (String) newValue;
            case "tags" -> this.tags = (List<String>) newValue;
            case "taxType" -> this.taxType = (String) newValue;
            case "taxYear" -> this.taxYear = (Integer) newValue;
            case "type" -> this.type = (WorkType) newValue;
            default -> throw new IllegalArgumentException("Unknown field: " + fieldName);
        }
    }

    public List<DomainEvent> getDomainEvents() {
        return List.copyOf(domainEvents);
    }

    public void clearDomainEvents() {
        domainEvents.clear();
    }

    // Getters
    public Long getId() { return id; }
    public Long getClientId() { return clientId; }
    public String getClientName() { return clientName; }
    public String getBizNo() { return bizNo; }
    public ClientTier getClientTier() { return clientTier; }
    public WorkType getType() { return type; }
    public WorkStatus getStatus() { return status; }
    public String getAssignee() { return assignee; }
    public LocalDate getDueDate() { return dueDate; }
    public Priority getPriority() { return priority; }
    public String getTaxType() { return taxType; }
    public Integer getTaxYear() { return taxYear; }
    public List<String> getTags() { return tags != null ? List.copyOf(tags) : List.of(); }
    public String getMemo() { return memo; }
    public LocalDateTime getCompletedAt() { return completedAt; }
    public LocalDateTime getStatusChangedAt() { return statusChangedAt; }
    public boolean isDeleted() { return deleted; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public Long getVersion() { return version; }

    // Setters — used exclusively for hydration/reconstruction from persistence layer (JPA/JDBC).
    // Domain state changes should go through dedicated domain methods (e.g., changeStatus, updateField).
    public void setId(Long id) { this.id = id; }
    public void setClientId(Long clientId) { this.clientId = clientId; }
    public void setClientName(String clientName) { this.clientName = clientName; }
    public void setBizNo(String bizNo) { this.bizNo = bizNo; }
    public void setClientTier(ClientTier clientTier) { this.clientTier = clientTier; }
    public void setType(WorkType type) { this.type = type; }
    public void setStatus(WorkStatus status) { this.status = status; }
    public void setAssignee(String assignee) { this.assignee = assignee; }
    public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }
    public void setPriority(Priority priority) { this.priority = priority; }
    public void setTaxType(String taxType) { this.taxType = taxType; }
    public void setTaxYear(Integer taxYear) { this.taxYear = taxYear; }
    public void setTags(List<String> tags) { this.tags = tags != null ? new ArrayList<>(tags) : new ArrayList<>(); }
    public void setMemo(String memo) { this.memo = memo; }
    public void setCompletedAt(LocalDateTime completedAt) { this.completedAt = completedAt; }
    public void setStatusChangedAt(LocalDateTime statusChangedAt) { this.statusChangedAt = statusChangedAt; }
    public void setDeleted(boolean deleted) { this.deleted = deleted; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
    public void setVersion(Long version) { this.version = version; }

    // Domain Events
    public record WorkItemFieldChanged(Long workItemId, String fieldName, String oldValue, String newValue, String changedBy) implements DomainEvent {}
    public record VipUnassignedWarning(Long workItemId, Long clientId, String clientName) implements DomainEvent {}
}
