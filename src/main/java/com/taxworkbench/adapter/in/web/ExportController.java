package com.taxworkbench.adapter.in.web;

import com.taxworkbench.application.port.in.ExportUseCase;
import com.taxworkbench.application.port.out.WorkItemRepository.WorkItemFilter;
import com.taxworkbench.domain.workitem.WorkStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/work-items")
public class ExportController {

    private final ExportUseCase exportUseCase;

    public ExportController(ExportUseCase exportUseCase) {
        this.exportUseCase = exportUseCase;
    }

    @GetMapping("/export")
    public ResponseEntity<StreamingResponseBody> export(
            @RequestParam(required = false) List<String> status,
            @RequestParam(required = false) String assignee,
            @RequestParam(required = false) String clientName,
            @RequestParam(required = false) String tier,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String dueBefore,
            @RequestParam(required = false) String dueAfter,
            @RequestParam(required = false) Integer taxYear,
            @RequestParam(required = false) String workType,
            @RequestParam(required = false) String taxType,
            @RequestParam(required = false) List<String> columns,
            @RequestParam(required = false, defaultValue = "csv") String format) {

        List<WorkStatus> statuses = status != null ? status.stream().map(WorkStatus::valueOf).toList() : null;
        LocalDate dueBeforeDate = dueBefore != null ? LocalDate.parse(dueBefore) : null;
        LocalDate dueAfterDate = dueAfter != null ? LocalDate.parse(dueAfter) : null;

        var filter = new WorkItemFilter(statuses, assignee, clientName, tier, search, dueBeforeDate, dueAfterDate, taxYear, workType, taxType);

        StreamingResponseBody body = outputStream -> exportUseCase.exportToCsv(filter, columns, outputStream);

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_TYPE, "text/csv; charset=UTF-8")
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=workitems.csv")
                .body(body);
    }
}
