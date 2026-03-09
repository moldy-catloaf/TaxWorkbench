package com.taxworkbench.application.port.in;

import java.util.List;
import java.util.Map;

public interface BulkImportUseCase {

    BulkImportResult importWorkItems(List<Map<String, Object>> items);

    record BulkImportResult(
            int totalRequested,
            int successCount,
            int failedCount,
            List<BulkImportError> errors
    ) {}

    record BulkImportError(
            int row,
            String field,
            String message
    ) {}
}
