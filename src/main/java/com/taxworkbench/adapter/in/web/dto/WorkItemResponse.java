package com.taxworkbench.adapter.in.web.dto;

import com.taxworkbench.domain.workitem.WorkItem;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record WorkItemResponse(
        Long id,
        Long clientId,
        String clientName,
        String bizNo,
        String tier,
        String type,
        String status,
        String assignee,
        LocalDate dueDate,
        String priority,
        String taxType,
        Integer taxYear,
        List<String> tags,
        String memo,
        LocalDateTime completedAt,
        LocalDateTime statusChangedAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        Long version
) {
    public static WorkItemResponse from(WorkItem item) {
        return new WorkItemResponse(
                item.getId(),
                item.getClientId(),
                item.getClientName(),
                item.getBizNo(),
                item.getClientTier() != null ? item.getClientTier().name() : null,
                item.getType().name(),
                item.getStatus().name(),
                item.getAssignee(),
                item.getDueDate(),
                item.getPriority().name(),
                item.getTaxType(),
                item.getTaxYear(),
                item.getTags(),
                item.getMemo(),
                item.getCompletedAt(),
                item.getStatusChangedAt(),
                item.getCreatedAt(),
                item.getUpdatedAt(),
                item.getVersion()
        );
    }
}
