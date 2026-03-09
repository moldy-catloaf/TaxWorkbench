package com.taxworkbench.adapter.out.persistence.mapper;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.taxworkbench.adapter.out.persistence.entity.WorkItemJpaEntity;
import com.taxworkbench.domain.workitem.WorkItem;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.List;

public final class WorkItemMapper {

    private static final Logger log = LoggerFactory.getLogger(WorkItemMapper.class);
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final TypeReference<List<String>> LIST_TYPE = new TypeReference<>() {};

    private WorkItemMapper() {}

    public static WorkItem toDomain(WorkItemJpaEntity entity) {
        WorkItem item = new WorkItem();
        item.setId(entity.getId());
        item.setClientId(entity.getClientId());
        item.setClientName(entity.getClientName());
        item.setBizNo(entity.getBizNo());
        item.setClientTier(entity.getClientTier());
        item.setType(entity.getType());
        item.setStatus(entity.getStatus());
        item.setAssignee(entity.getAssignee());
        item.setDueDate(entity.getDueDate());
        item.setPriority(entity.getPriority());
        item.setTaxType(entity.getTaxType());
        item.setTaxYear(entity.getTaxYear());
        item.setTags(toTags(entity.getTags()));
        item.setMemo(entity.getMemo());
        item.setCompletedAt(entity.getCompletedAt());
        item.setStatusChangedAt(entity.getStatusChangedAt());
        item.setDeleted(entity.isDeleted());
        item.setCreatedAt(entity.getCreatedAt());
        item.setUpdatedAt(entity.getUpdatedAt());
        item.setVersion(entity.getVersion());
        return item;
    }

    public static WorkItemJpaEntity toEntity(WorkItem domain) {
        WorkItemJpaEntity entity = new WorkItemJpaEntity();
        entity.setId(domain.getId());
        entity.setClientId(domain.getClientId());
        entity.setClientName(domain.getClientName());
        entity.setBizNo(domain.getBizNo());
        entity.setClientTier(domain.getClientTier());
        entity.setType(domain.getType());
        entity.setStatus(domain.getStatus());
        entity.setAssignee(domain.getAssignee());
        entity.setDueDate(domain.getDueDate());
        entity.setPriority(domain.getPriority());
        entity.setTaxType(domain.getTaxType());
        entity.setTaxYear(domain.getTaxYear());
        entity.setTags(fromTags(domain.getTags()));
        entity.setMemo(domain.getMemo());
        entity.setCompletedAt(domain.getCompletedAt());
        entity.setStatusChangedAt(domain.getStatusChangedAt());
        entity.setDeleted(domain.isDeleted());
        entity.setCreatedAt(domain.getCreatedAt());
        entity.setUpdatedAt(domain.getUpdatedAt());
        entity.setVersion(domain.getVersion());
        return entity;
    }

    public static List<String> toTags(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return JSON.readValue(json, LIST_TYPE);
        } catch (JsonProcessingException e) {
            log.warn("Failed to parse tags JSON: '{}' - returning empty list", json, e);
            return List.of();
        }
    }

    public static String fromTags(List<String> tags) {
        if (tags == null || tags.isEmpty()) return null;
        try {
            return JSON.writeValueAsString(tags);
        } catch (JsonProcessingException e) {
            return null;
        }
    }
}
