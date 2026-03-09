package com.taxworkbench.application.service;

import com.taxworkbench.application.port.in.BulkImportUseCase;
import com.taxworkbench.application.port.out.ClientRepository;
import com.taxworkbench.application.port.out.WorkItemRepository;
import com.taxworkbench.domain.client.Client;
import com.taxworkbench.domain.workitem.WorkItem;
import com.taxworkbench.domain.workitem.WorkType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class BulkImportService implements BulkImportUseCase {

    private static final int CHUNK_SIZE = 1000;

    private final WorkItemRepository workItemRepository;
    private final ClientRepository clientRepository;
    private final TransactionTemplate txTemplate;

    public BulkImportService(WorkItemRepository workItemRepository,
                             ClientRepository clientRepository,
                             PlatformTransactionManager txManager) {
        this.workItemRepository = workItemRepository;
        this.clientRepository = clientRepository;
        this.txTemplate = new TransactionTemplate(txManager);
        this.txTemplate.setPropagationBehavior(org.springframework.transaction.TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Override
    public BulkImportResult importWorkItems(List<Map<String, Object>> items) {
        int totalRequested = items.size();
        int successCount = 0;
        List<BulkImportError> errors = new ArrayList<>();

        // Issue #8: Cache all clients upfront to avoid N+1 per-row lookups
        List<Client> allClients = clientRepository.findAll();
        Map<Long, Client> clientByIdCache = new HashMap<>();
        Map<String, Client> clientByNameCache = new HashMap<>();
        for (Client c : allClients) {
            clientByIdCache.put(c.getId(), c);
            clientByNameCache.put(c.getName(), c);
        }

        // Process in chunks
        for (int i = 0; i < items.size(); i += CHUNK_SIZE) {
            int chunkEnd = Math.min(i + CHUNK_SIZE, items.size());
            List<Map<String, Object>> chunk = items.subList(i, chunkEnd);

            try {
                int chunkSuccess = processChunk(chunk, i, errors, clientByIdCache, clientByNameCache);
                successCount += chunkSuccess;
            } catch (Exception e) {
                // Entire chunk failed
                for (int j = 0; j < chunk.size(); j++) {
                    errors.add(new BulkImportError(i + j + 1, "chunk", "Chunk processing failed: " + e.getMessage()));
                }
            }
        }

        return new BulkImportResult(totalRequested, successCount, errors.size(), errors);
    }

    /**
     * Process a chunk within a REQUIRES_NEW transaction using TransactionTemplate
     * to avoid self-invocation proxy bypass issue.
     */
    private int processChunk(List<Map<String, Object>> chunk, int offset, List<BulkImportError> errors,
                             Map<Long, Client> clientByIdCache, Map<String, Client> clientByNameCache) {
        List<WorkItem> validItems = new ArrayList<>();

        for (int i = 0; i < chunk.size(); i++) {
            int rowNum = offset + i + 1;
            Map<String, Object> row = chunk.get(i);
            try {
                WorkItem item = mapToWorkItem(row, clientByIdCache, clientByNameCache);
                validItems.add(item);
            } catch (Exception e) {
                errors.add(new BulkImportError(rowNum, "validation", e.getMessage()));
            }
        }

        if (!validItems.isEmpty()) {
            List<WorkItem> itemsToInsert = validItems;
            txTemplate.executeWithoutResult(status -> workItemRepository.batchInsert(itemsToInsert));
        }

        return validItems.size();
    }

    private WorkItem mapToWorkItem(Map<String, Object> row,
                                   Map<Long, Client> clientByIdCache,
                                   Map<String, Client> clientByNameCache) {
        Client client = resolveClient(row, clientByIdCache, clientByNameCache);

        WorkType type = toEnum(row.get("type"), WorkType.class, "type");
        String assignee = toStr(row.get("assignee"));
        LocalDate dueDate = toLocalDate(row.get("dueDate"));
        String taxType = toStr(row.get("taxType"));
        Integer taxYear = toInteger(row.get("taxYear"));
        String memo = toStr(row.get("memo"));
        List<String> tags = toTagList(row.get("tags"));

        return WorkItem.create(client, type, assignee, dueDate, taxType, taxYear, tags, memo);
    }

    private Client resolveClient(Map<String, Object> row,
                                 Map<Long, Client> clientByIdCache,
                                 Map<String, Client> clientByNameCache) {
        // Try clientId first
        Object clientIdVal = row.get("clientId");
        if (clientIdVal != null) {
            Long clientId = toLong(clientIdVal);
            Client client = clientByIdCache.get(clientId);
            if (client == null) {
                throw new IllegalArgumentException("고객 ID를 찾을 수 없습니다: " + clientId);
            }
            return client;
        }

        // Fall back to clientName lookup
        String clientName = (String) row.get("clientName");
        if (clientName != null && !clientName.isBlank()) {
            Client client = clientByNameCache.get(clientName.trim());
            if (client == null) {
                throw new IllegalArgumentException("업체명을 찾을 수 없습니다: " + clientName);
            }
            return client;
        }

        throw new IllegalArgumentException("clientId 또는 clientName(업체명)이 필요합니다");
    }

    private Long toLong(Object value) {
        if (value == null) return null;
        if (value instanceof Number n) return n.longValue();
        if (value instanceof String s && !s.isBlank()) return Long.parseLong(s.trim());
        return null;
    }

    private Integer toInteger(Object value) {
        if (value == null) return null;
        if (value instanceof Number n) return n.intValue();
        if (value instanceof String s && !s.isBlank()) return Integer.parseInt(s.trim());
        return null;
    }

    private String toStr(Object value) {
        if (value == null) return null;
        String s = value.toString().trim();
        return s.isEmpty() ? null : s;
    }

    private LocalDate toLocalDate(Object value) {
        if (value == null) return null;
        if (value instanceof String s && !s.isBlank()) return LocalDate.parse(s.trim());
        return null;
    }

    private <E extends Enum<E>> E toEnum(Object value, Class<E> enumClass, String fieldName) {
        if (value == null) throw new IllegalArgumentException(fieldName + " 필드가 비어있습니다");
        String s = value.toString().trim().toUpperCase();
        try {
            return Enum.valueOf(enumClass, s);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException(fieldName + " 값이 올바르지 않습니다: " + value);
        }
    }

    @SuppressWarnings("unchecked")
    private List<String> toTagList(Object value) {
        if (value == null) return null;
        if (value instanceof List<?> list) return (List<String>) list;
        // CSV에서 콤마/세미콜론 구분 문자열 지원
        if (value instanceof String s && !s.isBlank()) {
            return List.of(s.split("[,;]")).stream()
                    .map(String::trim).filter(t -> !t.isEmpty()).toList();
        }
        return null;
    }
}
