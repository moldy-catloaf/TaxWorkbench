package com.taxworkbench.application.service;

import com.taxworkbench.application.port.in.ExportUseCase;
import com.taxworkbench.application.port.out.WorkItemRepository;
import com.taxworkbench.application.port.out.WorkItemRepository.WorkItemFilter;
import com.taxworkbench.domain.workitem.WorkItemExportRow;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.Semaphore;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class StreamingExportService implements ExportUseCase {

    private final WorkItemRepository workItemRepository;
    private final Semaphore exportSemaphore;

    private static final LinkedHashMap<String, String> COLUMN_HEADER_MAP = new LinkedHashMap<>();
    private static final Map<String, Function<WorkItemExportRow, String>> COLUMN_EXTRACTORS = new HashMap<>();

    static {
        COLUMN_HEADER_MAP.put("id", "ID");
        COLUMN_HEADER_MAP.put("clientName", "업체명");
        COLUMN_HEADER_MAP.put("businessNo", "사업자번호");
        COLUMN_HEADER_MAP.put("type", "업무유형");
        COLUMN_HEADER_MAP.put("status", "상태");
        COLUMN_HEADER_MAP.put("assignee", "담당자");
        COLUMN_HEADER_MAP.put("dueDate", "마감일");
        COLUMN_HEADER_MAP.put("priority", "우선순위");
        COLUMN_HEADER_MAP.put("taxType", "세목");
        COLUMN_HEADER_MAP.put("taxYear", "귀속연도");
        COLUMN_HEADER_MAP.put("tags", "태그");
        COLUMN_HEADER_MAP.put("memo", "메모");
        COLUMN_HEADER_MAP.put("createdAt", "생성일");
        COLUMN_HEADER_MAP.put("updatedAt", "수정일");
    }

    static {
        COLUMN_EXTRACTORS.put("id", item -> String.valueOf(item.id()));
        COLUMN_EXTRACTORS.put("clientName", WorkItemExportRow::clientName);
        COLUMN_EXTRACTORS.put("businessNo", WorkItemExportRow::bizNo);
        COLUMN_EXTRACTORS.put("type", item -> String.valueOf(item.type()));
        COLUMN_EXTRACTORS.put("status", item -> String.valueOf(item.status()));
        COLUMN_EXTRACTORS.put("assignee", WorkItemExportRow::assignee);
        COLUMN_EXTRACTORS.put("dueDate", item -> String.valueOf(item.dueDate()));
        COLUMN_EXTRACTORS.put("priority", item -> String.valueOf(item.priority()));
        COLUMN_EXTRACTORS.put("taxType", WorkItemExportRow::taxType);
        COLUMN_EXTRACTORS.put("taxYear", item -> String.valueOf(item.taxYear()));
        COLUMN_EXTRACTORS.put("tags", item -> item.tags() != null ? String.join(";", item.tags()) : "");
        COLUMN_EXTRACTORS.put("memo", WorkItemExportRow::memo);
        COLUMN_EXTRACTORS.put("createdAt", item -> String.valueOf(item.createdAt()));
        COLUMN_EXTRACTORS.put("updatedAt", item -> String.valueOf(item.updatedAt()));
    }

    public StreamingExportService(WorkItemRepository workItemRepository, Semaphore exportSemaphore) {
        this.workItemRepository = workItemRepository;
        this.exportSemaphore = exportSemaphore;
    }

    private static final int EXPORT_FLUSH_INTERVAL = 500;

    @Override
    @Transactional(readOnly = true)
    public void exportToCsv(WorkItemFilter filter, List<String> columns, OutputStream outputStream) {
        if (!exportSemaphore.tryAcquire()) {
            throw new ExportLimitExceededException();
        }

        List<String> selectedColumns = resolveColumns(columns);

        try (PrintWriter writer = new PrintWriter(
                new java.io.BufferedWriter(
                        new OutputStreamWriter(outputStream, StandardCharsets.UTF_8), 64 * 1024))) {
            // BOM for Excel compatibility
            writer.write('\uFEFF');

            // Header
            String header = selectedColumns.stream()
                    .map(COLUMN_HEADER_MAP::get)
                    .collect(Collectors.joining(","));
            writer.println(header);

            // Stream rows from DB using cursor-based iteration to avoid loading all into memory
            try (var stream = workItemRepository.streamExportRowsByFilter(filter)) {
                final int[] count = {0};
                stream.forEach(item -> {
                    String row = selectedColumns.stream()
                            .map(col -> extractValue(col, item))
                            .collect(Collectors.joining(","));
                    writer.println(row);
                    if (++count[0] % EXPORT_FLUSH_INTERVAL == 0) {
                        writer.flush();
                    }
                });
            }
        } finally {
            exportSemaphore.release();
        }
    }

    private List<String> resolveColumns(List<String> columns) {
        if (columns == null || columns.isEmpty()) {
            return new ArrayList<>(COLUMN_HEADER_MAP.keySet());
        }
        // Filter out unknown column IDs, preserve requested order
        return columns.stream()
                .filter(COLUMN_HEADER_MAP::containsKey)
                .toList();
    }

    private String extractValue(String columnId, WorkItemExportRow item) {
        Function<WorkItemExportRow, String> extractor = COLUMN_EXTRACTORS.get(columnId);
        if (extractor == null) {
            return "";
        }
        return escapeCsv(extractor.apply(item));
    }

    private String escapeCsv(String value) {
        if (value == null) return "";
        if (value.contains(",") || value.contains("\"") || value.contains("\n")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }

    public static class ExportLimitExceededException extends RuntimeException {
        public ExportLimitExceededException() {
            super("Export limit exceeded. Maximum 3 concurrent exports allowed. Please try again later.");
        }
    }
}
