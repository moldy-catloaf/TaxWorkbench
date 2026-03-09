package com.taxworkbench.adapter.in.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.taxworkbench.adapter.in.web.dto.*;
import com.taxworkbench.adapter.in.web.shared.ETagUtil;
import com.taxworkbench.application.port.in.AuditQueryUseCase;
import com.taxworkbench.application.port.in.BulkImportUseCase;
import com.taxworkbench.application.port.in.ManageWorkItemUseCase;
import com.taxworkbench.application.port.in.ManageWorkItemUseCase.CreateWorkItemCommand;
import com.taxworkbench.domain.workitem.WorkItem;
import com.taxworkbench.domain.workitem.WorkStatus;
import com.taxworkbench.domain.workitem.WorkType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Validated
@RestController
@RequestMapping("/work-items")
public class WorkItemController {

    private final ManageWorkItemUseCase workItemUseCase;
    private final BulkImportUseCase bulkImportUseCase;
    private final AuditQueryUseCase auditQueryUseCase;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate readOnlyTx;

    public WorkItemController(ManageWorkItemUseCase workItemUseCase,
                              BulkImportUseCase bulkImportUseCase,
                              AuditQueryUseCase auditQueryUseCase,
                              ObjectMapper objectMapper,
                              PlatformTransactionManager txManager) {
        this.workItemUseCase = workItemUseCase;
        this.bulkImportUseCase = bulkImportUseCase;
        this.auditQueryUseCase = auditQueryUseCase;
        this.objectMapper = objectMapper;
        this.readOnlyTx = new TransactionTemplate(txManager);
        this.readOnlyTx.setReadOnly(true);
    }

    private static final int NDJSON_FLUSH_INTERVAL = 1000;

    @GetMapping(value = "/index", produces = "application/x-ndjson")
    public ResponseEntity<StreamingResponseBody> streamIndex() {
        StreamingResponseBody body = outputStream -> {
            var buffered = new java.io.BufferedOutputStream(outputStream, 64 * 1024);
            readOnlyTx.executeWithoutResult(status -> {
                try (var stream = workItemUseCase.streamAllForIndex()) {
                    final int[] count = {0};
                    stream.map(WorkItemResponse::from).forEach(item -> {
                        try {
                            buffered.write(objectMapper.writeValueAsBytes(item));
                            buffered.write('\n');
                            if (++count[0] % NDJSON_FLUSH_INTERVAL == 0) {
                                buffered.flush();
                            }
                        } catch (java.io.IOException e) {
                            throw new java.io.UncheckedIOException(e);
                        }
                    });
                }
            });
            buffered.flush();
        };
        return ResponseEntity.ok()
                .header("X-Accel-Buffering", "no")
                .header(HttpHeaders.CACHE_CONTROL, "no-cache")
                .body(body);
    }

    @GetMapping("/count")
    public ResponseEntity<Map<String, Long>> getCount() {
        long count = workItemUseCase.getCount();
        return ResponseEntity.ok(Map.of("count", count));
    }

    @GetMapping("/changes")
    public ResponseEntity<DeltaSyncResponse> getChanges(@RequestParam String since) {
        String cleaned = since.endsWith("Z") ? since.substring(0, since.length() - 1) : since;
        LocalDateTime sinceTime = LocalDateTime.parse(cleaned);
        var result = workItemUseCase.getChangesSince(sinceTime);
        var response = new DeltaSyncResponse(
                result.updated().stream().map(WorkItemResponse::from).toList(),
                result.deleted(),
                result.serverTime()
        );
        return ResponseEntity.ok(response);
    }

    @PostMapping
    public ResponseEntity<WorkItemResponse> createWorkItem(
            @Valid @RequestBody WorkItemRequest request,
            @RequestHeader(value = "X-User-Id", defaultValue = "kimtax") String userId) {
        var command = new CreateWorkItemCommand(
                request.clientId(),
                WorkType.valueOf(request.type()),
                request.assignee(),
                request.dueDate(),
                request.taxType(),
                request.taxYear(),
                request.tags(),
                request.memo()
        );
        WorkItem created = workItemUseCase.createWorkItem(command);
        return ResponseEntity.status(201)
                .eTag("\"" + created.getVersion() + "\"")
                .body(WorkItemResponse.from(created));
    }

    @GetMapping("/{id}")
    public ResponseEntity<WorkItemResponse> getWorkItem(@PathVariable Long id) {
        WorkItem item = workItemUseCase.getWorkItem(id);
        return ResponseEntity.ok()
                .eTag("\"" + item.getVersion() + "\"")
                .body(WorkItemResponse.from(item));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<WorkItemResponse> updateWorkItem(
            @PathVariable Long id,
            @RequestHeader(value = "If-Match", required = false) String ifMatch,
            @RequestHeader(value = "X-User-Id", defaultValue = "kimtax") String userId,
            @Valid @RequestBody PatchRequest request) {

        Long expectedVersion = parseETag(ifMatch);

        // Convert field values to proper types
        Map<String, Object> fields = convertFields(request.fields());

        WorkItem updated = workItemUseCase.updateWorkItem(id, expectedVersion, fields, userId);
        return ResponseEntity.ok()
                .eTag("\"" + updated.getVersion() + "\"")
                .body(WorkItemResponse.from(updated));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<WorkItemResponse> changeStatus(
            @PathVariable Long id,
            @RequestHeader(value = "If-Match", required = false) String ifMatch,
            @RequestHeader(value = "X-User-Id", defaultValue = "kimtax") String userId,
            @Valid @RequestBody StatusChangeRequest request) {

        Long expectedVersion = parseETag(ifMatch);
        WorkStatus newStatus = WorkStatus.valueOf(request.status());
        WorkItem updated = workItemUseCase.changeStatus(id, expectedVersion, newStatus, userId);
        return ResponseEntity.ok()
                .eTag("\"" + updated.getVersion() + "\"")
                .body(WorkItemResponse.from(updated));
    }

    @PatchMapping("/bulk")
    public ResponseEntity<BulkUpdateResponse> bulkUpdate(
            @RequestHeader(value = "X-User-Id", defaultValue = "kimtax") String userId,
            @Valid @RequestBody BulkUpdateRequest request) {

        Map<String, Object> fields = convertFields(request.fields());
        var result = workItemUseCase.bulkUpdate(request.ids(), fields, userId);
        return ResponseEntity.ok(BulkUpdateResponse.from(result));
    }

    @GetMapping("/deleted")
    public ResponseEntity<List<WorkItemResponse>> getDeletedWorkItems() {
        List<WorkItemResponse> deleted = workItemUseCase.getDeletedWorkItems().stream()
                .map(WorkItemResponse::from).toList();
        return ResponseEntity.ok(deleted);
    }

    @PostMapping("/{id}/restore")
    public ResponseEntity<WorkItemResponse> restoreWorkItem(@PathVariable Long id) {
        WorkItem restored = workItemUseCase.restoreWorkItem(id);
        return ResponseEntity.ok(WorkItemResponse.from(restored));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteWorkItem(@PathVariable Long id) {
        workItemUseCase.deleteWorkItem(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/bulk")
    public ResponseEntity<BulkImportUseCase.BulkImportResult> bulkImport(
            @RequestBody List<Map<String, Object>> items) {
        var result = bulkImportUseCase.importWorkItems(items);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/{id}/history")
    public ResponseEntity<AuditQueryUseCase.AuditResult> getHistory(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") @Max(value = 100, message = "size는 최대 100입니다") int size) {
        return ResponseEntity.ok(auditQueryUseCase.getWorkItemHistory(id, page, size));
    }

    @GetMapping("/history/recent")
    public ResponseEntity<AuditQueryUseCase.RecentChangesResult> getRecentChanges(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") @Max(value = 100, message = "size는 최대 100입니다") int size,
            @RequestParam(required = false) String changedBy,
            @RequestParam(required = false) String fieldName,
            @RequestParam(required = false) String search) {
        return ResponseEntity.ok(auditQueryUseCase.getRecentChanges(page, size, changedBy, fieldName, search));
    }

    private Long parseETag(String ifMatch) {
        return ETagUtil.parseETag(ifMatch);
    }

    private Map<String, Object> convertFields(Map<String, Object> raw) {
        if (raw == null) return Map.of();
        // Convert string dates to LocalDate
        var result = new java.util.HashMap<>(raw);
        if (result.containsKey("dueDate") && result.get("dueDate") instanceof String s) {
            result.put("dueDate", LocalDate.parse(s));
        }
        if (result.containsKey("priority") && result.get("priority") instanceof String s) {
            result.put("priority", com.taxworkbench.domain.workitem.Priority.valueOf(s));
        }
        if (result.containsKey("type") && result.get("type") instanceof String s) {
            result.put("type", WorkType.valueOf(s));
        }
        return result;
    }
}
