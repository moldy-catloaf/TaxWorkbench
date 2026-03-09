package com.taxworkbench.domain.workitem;

import java.time.LocalDate;
import java.time.Month;

public final class DueDatePolicy {

    private DueDatePolicy() {}

    /**
     * Auto-calculate due date for FILING type based on taxType and taxYear.
     */
    public static LocalDate calculateDueDate(String taxType, int taxYear) {
        if (taxType == null) return null;

        return switch (taxType) {
            case "CORPORATE_TAX", "법인세" -> LocalDate.of(taxYear + 1, Month.MARCH, 31);
            case "INCOME_TAX", "소득세" -> LocalDate.of(taxYear + 1, Month.MAY, 31);
            case "VAT", "부가가치세" -> nextVatDueDate(taxYear);
            case "WITHHOLDING_TAX", "원천세" -> nextWithholdingDueDate();
            default -> null;
        };
    }

    private static LocalDate nextVatDueDate(int taxYear) {
        LocalDate now = LocalDate.now();
        LocalDate[] vatDates = {
                LocalDate.of(taxYear + 1, Month.JANUARY, 25),
                LocalDate.of(taxYear + 1, Month.APRIL, 25),
                LocalDate.of(taxYear + 1, Month.JULY, 25),
                LocalDate.of(taxYear + 1, Month.OCTOBER, 25)
        };
        for (LocalDate date : vatDates) {
            if (date.isAfter(now)) return date;
        }
        return vatDates[0].plusYears(1);
    }

    private static LocalDate nextWithholdingDueDate() {
        LocalDate now = LocalDate.now();
        LocalDate thisMonth = LocalDate.of(now.getYear(), now.getMonth(), 10);
        return thisMonth.isAfter(now) ? thisMonth : thisMonth.plusMonths(1);
    }
}
