package com.taxworkbench.domain.workitem;

import com.taxworkbench.domain.client.BizNo;
import com.taxworkbench.domain.client.Client;
import com.taxworkbench.domain.client.ClientStatus;
import com.taxworkbench.domain.client.ClientTier;
import com.taxworkbench.domain.client.ClientType;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class WorkItemPolicyTest {

    // Rule 1: VIP Client WorkItems must have assignee
    @Test
    void vipClientRequiresAssignee() {
        assertThrows(IllegalStateException.class,
                () -> WorkItemPolicy.validateVipAssignee(ClientTier.VIP, null));

        assertThrows(IllegalStateException.class,
                () -> WorkItemPolicy.validateVipAssignee(ClientTier.VIP, ""));

        assertDoesNotThrow(
                () -> WorkItemPolicy.validateVipAssignee(ClientTier.VIP, "kimtax"));
    }

    @Test
    void nonVipDoesNotRequireAssignee() {
        assertDoesNotThrow(
                () -> WorkItemPolicy.validateVipAssignee(ClientTier.BASIC, null));
        assertDoesNotThrow(
                () -> WorkItemPolicy.validateVipAssignee(ClientTier.PREMIUM, null));
    }

    // Rule 2: CORPORATE must have bizNo
    @Test
    void corporateClientRequiresBizNo() {
        assertThrows(IllegalArgumentException.class,
                () -> Client.create("TestCorp", ClientType.CORPORATE, ClientTier.BASIC, null, "CEO"));

        assertDoesNotThrow(
                () -> Client.create("TestCorp", ClientType.CORPORATE, ClientTier.BASIC,
                        new BizNo("123-45-67890"), "CEO"));
    }

    @Test
    void individualClientDoesNotRequireBizNo() {
        assertDoesNotThrow(
                () -> Client.create("홍길동", ClientType.INDIVIDUAL, ClientTier.BASIC, null, "홍길동"));
    }

    // Rule 3: INACTIVE Client cannot have new WorkItems
    @Test
    void inactiveClientCannotCreateWorkItem() {
        Client client = Client.create("TestCorp", ClientType.CORPORATE, ClientTier.BASIC,
                new BizNo("123-45-67890"), "CEO");
        client.setId(1L);
        client.changeStatus(ClientStatus.INACTIVE);

        assertThrows(IllegalStateException.class,
                () -> WorkItemPolicy.validateClientActive(client));
    }

    @Test
    void activeClientCanCreateWorkItem() {
        Client client = Client.create("TestCorp", ClientType.CORPORATE, ClientTier.BASIC,
                new BizNo("123-45-67890"), "CEO");
        client.setId(1L);

        assertDoesNotThrow(() -> WorkItemPolicy.validateClientActive(client));
    }

    // Rule 4: FILING type auto due date
    @Test
    void filingTypeAutoCalculatesDueDate() {
        Client client = Client.create("TestCorp", ClientType.CORPORATE, ClientTier.BASIC,
                new BizNo("123-45-67890"), "CEO");
        client.setId(1L);

        WorkItem item = WorkItem.create(client, WorkType.FILING, "kimtax", null, "법인세", 2025, null, null);
        assertNotNull(item.getDueDate());
        assertEquals(2026, item.getDueDate().getYear());
        assertEquals(3, item.getDueDate().getMonthValue());
        assertEquals(31, item.getDueDate().getDayOfMonth());
    }

    // Rule 5: Priority calculation based on tier
    @Test
    void vipTierGetsHighPriority() {
        assertEquals(Priority.HIGH, WorkItemPolicy.calculatePriority(ClientTier.VIP));
    }

    @Test
    void basicTierGetsNormalPriority() {
        assertEquals(Priority.NORMAL, WorkItemPolicy.calculatePriority(ClientTier.BASIC));
    }

    @Test
    void premiumTierGetsNormalPriority() {
        assertEquals(Priority.NORMAL, WorkItemPolicy.calculatePriority(ClientTier.PREMIUM));
    }

    // Rule 6: Tier change recalculates priority
    @Test
    void tierUpgradeToVipRaisesPriority() {
        Priority result = WorkItemPolicy.recalculatePriority(ClientTier.VIP, Priority.NORMAL);
        assertEquals(Priority.HIGH, result);
    }

    @Test
    void tierDowngradeFromVipLowersPriority() {
        Priority result = WorkItemPolicy.recalculatePriority(ClientTier.BASIC, Priority.HIGH);
        assertEquals(Priority.NORMAL, result);
    }

    @Test
    void urgentPriorityIsPreservedOnTierChange() {
        Priority result = WorkItemPolicy.recalculatePriority(ClientTier.BASIC, Priority.URGENT);
        assertEquals(Priority.URGENT, result);
    }
}
