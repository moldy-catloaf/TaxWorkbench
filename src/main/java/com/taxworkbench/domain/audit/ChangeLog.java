package com.taxworkbench.domain.audit;

import java.time.LocalDateTime;

public class ChangeLog {

    private Long id;
    private Long workItemId;
    private String fieldName;
    private String oldValue;
    private String newValue;
    private String changedBy;
    private LocalDateTime changedAt;
    private String changeReason;

    public ChangeLog() {}

    public static ChangeLog create(Long workItemId, String fieldName,
                                    String oldValue, String newValue,
                                    String changedBy, String changeReason) {
        ChangeLog log = new ChangeLog();
        log.workItemId = workItemId;
        log.fieldName = fieldName;
        log.oldValue = oldValue;
        log.newValue = newValue;
        log.changedBy = changedBy;
        log.changedAt = LocalDateTime.now();
        log.changeReason = changeReason;
        return log;
    }

    public Long getId() { return id; }
    public Long getWorkItemId() { return workItemId; }
    public String getFieldName() { return fieldName; }
    public String getOldValue() { return oldValue; }
    public String getNewValue() { return newValue; }
    public String getChangedBy() { return changedBy; }
    public LocalDateTime getChangedAt() { return changedAt; }
    public String getChangeReason() { return changeReason; }

    public void setId(Long id) { this.id = id; }
    public void setWorkItemId(Long workItemId) { this.workItemId = workItemId; }
    public void setFieldName(String fieldName) { this.fieldName = fieldName; }
    public void setOldValue(String oldValue) { this.oldValue = oldValue; }
    public void setNewValue(String newValue) { this.newValue = newValue; }
    public void setChangedBy(String changedBy) { this.changedBy = changedBy; }
    public void setChangedAt(LocalDateTime changedAt) { this.changedAt = changedAt; }
    public void setChangeReason(String changeReason) { this.changeReason = changeReason; }
}
