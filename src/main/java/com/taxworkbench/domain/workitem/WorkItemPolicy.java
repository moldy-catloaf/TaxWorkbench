package com.taxworkbench.domain.workitem;

import com.taxworkbench.domain.client.Client;
import com.taxworkbench.domain.client.ClientStatus;
import com.taxworkbench.domain.client.ClientTier;

public final class WorkItemPolicy {

    private WorkItemPolicy() {}

    /**
     * Rule: INACTIVE Client cannot have new WorkItems
     */
    public static void validateClientActive(Client client) {
        if (client.getStatus() == ClientStatus.INACTIVE) {
            throw new IllegalStateException(
                    "Cannot create WorkItem for INACTIVE client: %s (id=%d)".formatted(client.getName(), client.getId()));
        }
    }

    /**
     * Rule: VIP Client WorkItems must have an assignee
     */
    public static void validateVipAssignee(ClientTier tier, String assignee) {
        if (tier == ClientTier.VIP && (assignee == null || assignee.isBlank())) {
            throw new IllegalStateException("VIP client work items must have an assignee");
        }
    }

    /**
     * Calculate priority based on client tier.
     * VIP -> HIGH, PREMIUM -> NORMAL, BASIC -> NORMAL
     * Can be overridden manually.
     */
    public static Priority calculatePriority(ClientTier tier) {
        return switch (tier) {
            case VIP -> Priority.HIGH;
            case PREMIUM, BASIC -> Priority.NORMAL;
        };
    }

    /**
     * Recalculate priority when client tier changes.
     * Upgrade: NORMAL -> HIGH (VIP promotion)
     * Downgrade: HIGH -> NORMAL (VIP demotion), only if not manually set to URGENT
     */
    public static Priority recalculatePriority(ClientTier newTier, Priority currentPriority) {
        if (currentPriority == Priority.URGENT) {
            return Priority.URGENT; // Manual override preserved
        }
        return calculatePriority(newTier);
    }
}
