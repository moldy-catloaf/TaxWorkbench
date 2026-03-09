package com.taxworkbench.adapter.out.persistence.mapper;

import com.taxworkbench.adapter.out.persistence.entity.ChangeLogJpaEntity;
import com.taxworkbench.domain.audit.ChangeLog;

public final class ChangeLogMapper {

    private ChangeLogMapper() {}

    public static ChangeLog toDomain(ChangeLogJpaEntity entity) {
        ChangeLog log = new ChangeLog();
        log.setId(entity.getId());
        log.setWorkItemId(entity.getWorkItemId());
        log.setFieldName(entity.getFieldName());
        log.setOldValue(entity.getOldValue());
        log.setNewValue(entity.getNewValue());
        log.setChangedBy(entity.getChangedBy());
        log.setChangedAt(entity.getChangedAt());
        log.setChangeReason(entity.getChangeReason());
        return log;
    }

    public static ChangeLogJpaEntity toEntity(ChangeLog domain) {
        ChangeLogJpaEntity entity = new ChangeLogJpaEntity();
        entity.setId(domain.getId());
        entity.setWorkItemId(domain.getWorkItemId());
        entity.setFieldName(domain.getFieldName());
        entity.setOldValue(domain.getOldValue());
        entity.setNewValue(domain.getNewValue());
        entity.setChangedBy(domain.getChangedBy());
        entity.setChangedAt(domain.getChangedAt());
        entity.setChangeReason(domain.getChangeReason());
        return entity;
    }
}
