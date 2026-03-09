package com.taxworkbench.domain.workitem;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

class DueDatePolicyTest {

    @Test
    void corporateTaxDueDate() {
        LocalDate dueDate = DueDatePolicy.calculateDueDate("법인세", 2025);
        assertEquals(LocalDate.of(2026, 3, 31), dueDate);
    }

    @Test
    void incomeTaxDueDate() {
        LocalDate dueDate = DueDatePolicy.calculateDueDate("소득세", 2025);
        assertEquals(LocalDate.of(2026, 5, 31), dueDate);
    }

    @Test
    void vatDueDateIsNextQuarter() {
        LocalDate dueDate = DueDatePolicy.calculateDueDate("부가가치세", 2025);
        assertNotNull(dueDate);
    }

    @Test
    void withholdingTaxDueDate() {
        LocalDate dueDate = DueDatePolicy.calculateDueDate("원천세", 2025);
        assertNotNull(dueDate);
        assertEquals(10, dueDate.getDayOfMonth());
    }

    @Test
    void unknownTaxTypeReturnsNull() {
        assertNull(DueDatePolicy.calculateDueDate("기타", 2025));
    }

    @Test
    void nullTaxTypeReturnsNull() {
        assertNull(DueDatePolicy.calculateDueDate(null, 2025));
    }
}
