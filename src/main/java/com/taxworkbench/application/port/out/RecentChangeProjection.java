package com.taxworkbench.application.port.out;

import java.time.LocalDateTime;

/**
 * Projection type for recent change log queries, used by the outbound port
 * to avoid depending on inbound port types.
 */
public record RecentChangeProjection(
        Long id,
        Long workItemId,
        String clientName,
        String fieldName,
        String oldValue,
        String newValue,
        String changedBy,
        LocalDateTime changedAt,
        String changeReason
) {}
