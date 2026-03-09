package com.taxworkbench.adapter.in.web.dto;

import com.taxworkbench.application.port.in.ManageWorkItemUseCase.BulkUpdateResult;

import java.util.List;

public record BulkUpdateResponse(
        List<Long> success,
        List<FailedItem> failed,
        List<WorkItemResponse> updatedItems
) {
    public record FailedItem(Long id, String reason) {}

    public static BulkUpdateResponse from(BulkUpdateResult result) {
        return new BulkUpdateResponse(
                result.success(),
                result.failed().stream()
                        .map(f -> new FailedItem(f.id(), f.reason()))
                        .toList(),
                result.updatedItems().stream()
                        .map(WorkItemResponse::from)
                        .toList()
        );
    }
}
