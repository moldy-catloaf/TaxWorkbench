package com.taxworkbench.domain.workitem;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Lightweight projection of WorkItem for CSV export.
 * Excludes domain logic, version, domain events, and other fields
 * not needed for export, reducing per-row memory footprint.
 */
public record WorkItemExportRow(
        Long id,
        String clientName,
        String bizNo,
        WorkType type,
        WorkStatus status,
        String assignee,
        LocalDate dueDate,
        Priority priority,
        String taxType,
        Integer taxYear,
        List<String> tags,
        String memo,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {}
