package com.taxworkbench.adapter.out.persistence.mapper;

import com.taxworkbench.adapter.out.persistence.entity.ClientJpaEntity;
import com.taxworkbench.domain.client.BizNo;
import com.taxworkbench.domain.client.Client;

public final class ClientMapper {

    private ClientMapper() {}

    public static Client toDomain(ClientJpaEntity entity) {
        Client client = new Client();
        client.setId(entity.getId());
        client.setName(entity.getName());
        client.setBizNo(BizNo.of(entity.getBizNo()));
        client.setType(entity.getType());
        client.setStatus(entity.getStatus());
        client.setTier(entity.getTier());
        client.setCeoName(entity.getCeoName());
        client.setContactEmail(entity.getContactEmail());
        client.setContactPhone(entity.getContactPhone());
        client.setContractStartDate(entity.getContractStartDate());
        client.setNotes(entity.getNotes());
        client.setDeleted(entity.isDeleted());
        client.setCreatedAt(entity.getCreatedAt());
        client.setUpdatedAt(entity.getUpdatedAt());
        client.setVersion(entity.getVersion());
        return client;
    }

    public static ClientJpaEntity toEntity(Client domain) {
        ClientJpaEntity entity = new ClientJpaEntity();
        entity.setId(domain.getId());
        entity.setName(domain.getName());
        entity.setBizNo(domain.getBizNo() != null ? domain.getBizNo().value() : null);
        entity.setType(domain.getType());
        entity.setStatus(domain.getStatus());
        entity.setTier(domain.getTier());
        entity.setCeoName(domain.getCeoName());
        entity.setContactEmail(domain.getContactEmail());
        entity.setContactPhone(domain.getContactPhone());
        entity.setContractStartDate(domain.getContractStartDate());
        entity.setNotes(domain.getNotes());
        entity.setDeleted(domain.isDeleted());
        entity.setCreatedAt(domain.getCreatedAt());
        entity.setUpdatedAt(domain.getUpdatedAt());
        entity.setVersion(domain.getVersion());
        return entity;
    }
}
