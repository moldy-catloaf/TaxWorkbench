package com.taxworkbench.domain.workitem;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class WorkStatusTest {

    @Test
    void allStatusValuesExist() {
        assertEquals(4, WorkStatus.values().length);
        assertNotNull(WorkStatus.valueOf("TODO"));
        assertNotNull(WorkStatus.valueOf("IN_PROGRESS"));
        assertNotNull(WorkStatus.valueOf("DONE"));
        assertNotNull(WorkStatus.valueOf("HOLD"));
    }
}
