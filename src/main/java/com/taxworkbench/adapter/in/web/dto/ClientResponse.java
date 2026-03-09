package com.taxworkbench.adapter.in.web.dto;

import com.taxworkbench.domain.client.Client;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record ClientResponse(
        Long id,
        String name,
        String bizNo,
        String type,
        String status,
        String tier,
        String ceoName,
        String contactEmail,
        String contactPhone,
        LocalDate contractStartDate,
        String notes,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        Long version
) {
    public static ClientResponse from(Client client) {
        return new ClientResponse(
                client.getId(),
                client.getName(),
                client.getBizNo() != null ? client.getBizNo().value() : null,
                client.getType().name(),
                client.getStatus().name(),
                client.getTier().name(),
                client.getCeoName(),
                client.getContactEmail(),
                client.getContactPhone(),
                client.getContractStartDate(),
                client.getNotes(),
                client.getCreatedAt(),
                client.getUpdatedAt(),
                client.getVersion()
        );
    }
}
