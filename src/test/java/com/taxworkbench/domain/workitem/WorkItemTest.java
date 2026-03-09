package com.taxworkbench.domain.workitem;

import com.taxworkbench.domain.client.BizNo;
import com.taxworkbench.domain.client.Client;
import com.taxworkbench.domain.client.ClientTier;
import com.taxworkbench.domain.client.ClientType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class WorkItemTest {

    private Client vipClient;
    private Client basicClient;

    @BeforeEach
    void setUp() {
        vipClient = Client.create("VIP Corp", ClientType.CORPORATE, ClientTier.VIP,
                new BizNo("123-45-67890"), "CEO");
        vipClient.setId(1L);

        basicClient = Client.create("Basic Corp", ClientType.CORPORATE, ClientTier.BASIC,
                new BizNo("999-99-99999"), "CEO");
        basicClient.setId(2L);
    }

    @Test
    void createWorkItemForVipWithoutAssigneeThrows() {
        assertThrows(IllegalStateException.class,
                () -> WorkItem.create(vipClient, WorkType.FILING, null, null, "법인세", 2025, null, null));
    }

    @Test
    void createWorkItemForVipWithAssigneeSucceeds() {
        WorkItem item = WorkItem.create(vipClient, WorkType.FILING, "kimtax", null, "법인세", 2025, null, null);
        assertNotNull(item);
        assertEquals(Priority.HIGH, item.getPriority());
        assertEquals(WorkStatus.TODO, item.getStatus());
    }

    @Test
    void statusTransition_todoToInProgress() {
        WorkItem item = WorkItem.create(basicClient, WorkType.CONSULTING, "kimtax", null, null, null, null, null);
        item.setId(1L);
        item.changeStatus(WorkStatus.IN_PROGRESS, "kimtax");
        assertEquals(WorkStatus.IN_PROGRESS, item.getStatus());
    }

    @Test
    void statusTransition_inProgressToDone_setsCompletedAt() {
        WorkItem item = WorkItem.create(basicClient, WorkType.CONSULTING, "kimtax", null, null, null, null, null);
        item.setId(1L);
        item.changeStatus(WorkStatus.IN_PROGRESS, "kimtax");
        item.changeStatus(WorkStatus.DONE, "kimtax");
        assertEquals(WorkStatus.DONE, item.getStatus());
        assertNotNull(item.getCompletedAt());
    }

    @Test
    void statusTransition_doneToTodo_succeeds() {
        WorkItem item = WorkItem.create(basicClient, WorkType.CONSULTING, "kimtax", null, null, null, null, null);
        item.setId(1L);
        item.changeStatus(WorkStatus.IN_PROGRESS, "kimtax");
        item.changeStatus(WorkStatus.DONE, "kimtax");
        item.changeStatus(WorkStatus.TODO, "kimtax");
        assertEquals(WorkStatus.TODO, item.getStatus());
    }

    @Test
    void holdBySystemReason_todoBecomesHold() {
        WorkItem item = WorkItem.create(basicClient, WorkType.CONSULTING, "kimtax", null, null, null, null, null);
        item.setId(1L);
        item.holdBySystemReason("고객사 비활성화");
        assertEquals(WorkStatus.HOLD, item.getStatus());
        assertTrue(item.getMemo().contains("[SYSTEM] 고객사 비활성화"));
    }

    @Test
    void holdBySystemReason_inProgressStaysInProgress() {
        WorkItem item = WorkItem.create(basicClient, WorkType.CONSULTING, "kimtax", null, null, null, null, null);
        item.setId(1L);
        item.changeStatus(WorkStatus.IN_PROGRESS, "kimtax");
        item.holdBySystemReason("고객사 비활성화"); // Should not change IN_PROGRESS
        assertEquals(WorkStatus.IN_PROGRESS, item.getStatus());
    }

    @Test
    void recalculatePriority_vipPromotion() {
        WorkItem item = WorkItem.create(basicClient, WorkType.CONSULTING, "kimtax", null, null, null, null, null);
        item.setId(1L);
        assertEquals(Priority.NORMAL, item.getPriority());

        item.recalculatePriority(ClientTier.VIP);
        assertEquals(Priority.HIGH, item.getPriority());
    }

    @Test
    void recalculatePriority_vipDemotion() {
        WorkItem item = WorkItem.create(vipClient, WorkType.FILING, "kimtax", null, "법인세", 2025, null, null);
        item.setId(1L);
        assertEquals(Priority.HIGH, item.getPriority());

        item.recalculatePriority(ClientTier.BASIC);
        assertEquals(Priority.NORMAL, item.getPriority());
    }

    @Test
    void domainEventsAreRecordedOnStatusChange() {
        WorkItem item = WorkItem.create(basicClient, WorkType.CONSULTING, "kimtax", null, null, null, null, null);
        item.setId(1L);
        item.clearDomainEvents();

        item.changeStatus(WorkStatus.IN_PROGRESS, "kimtax");
        assertFalse(item.getDomainEvents().isEmpty());
        assertTrue(item.getDomainEvents().getFirst() instanceof WorkItem.WorkItemFieldChanged);
    }

    @Test
    void tagsAreCopiedDefensively() {
        List<String> tags = new java.util.ArrayList<>(List.of("VIP", "urgent"));
        WorkItem item = WorkItem.create(basicClient, WorkType.CONSULTING, "kimtax", null, null, null, tags, null);
        tags.add("modified");
        assertFalse(item.getTags().contains("modified"));
    }
}
