package com.taxworkbench.application.port.in;

import com.taxworkbench.domain.client.Client;
import com.taxworkbench.domain.client.ClientStatus;
import com.taxworkbench.domain.client.ClientTier;
import com.taxworkbench.domain.client.ClientType;

import java.time.LocalDate;
import java.util.List;

public interface ManageClientUseCase {

    Client createClient(CreateClientCommand command);

    Client getClient(Long id);

    List<Client> getAllClients();

    List<Client> getAllClients(int page, int size);

    long getClientCount();

    Client updateClient(Long id, Long expectedVersion, UpdateClientCommand command);

    Client changeClientStatus(Long id, Long expectedVersion, ClientStatus newStatus);

    DeleteClientResult deleteClient(Long id);

    record CreateClientCommand(
            String name,
            ClientType type,
            ClientTier tier,
            String bizNo,
            String ceoName,
            String contactEmail,
            String contactPhone,
            LocalDate contractStartDate,
            String notes
    ) {}

    record UpdateClientCommand(
            String name,
            ClientType type,
            ClientTier tier,
            String bizNo,
            String ceoName,
            String contactEmail,
            String contactPhone,
            LocalDate contractStartDate,
            String notes
    ) {}

    record DeleteClientResult(boolean success, String message, long activeWorkItemCount) {}
}
