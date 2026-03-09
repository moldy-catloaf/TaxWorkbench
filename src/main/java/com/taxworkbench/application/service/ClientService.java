package com.taxworkbench.application.service;

import com.taxworkbench.application.port.in.ManageClientUseCase;
import com.taxworkbench.application.port.out.ClientRepository;
import com.taxworkbench.application.port.out.EventPublisher;
import com.taxworkbench.application.port.out.WorkItemRepository;
import com.taxworkbench.domain.client.BizNo;
import com.taxworkbench.domain.client.Client;
import com.taxworkbench.domain.client.ClientStatus;
import com.taxworkbench.domain.exception.OptimisticLockConflictException;
import com.taxworkbench.domain.workitem.WorkStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class ClientService implements ManageClientUseCase {

    private final ClientRepository clientRepository;
    private final WorkItemRepository workItemRepository;
    private final EventPublisher eventPublisher;

    public ClientService(ClientRepository clientRepository,
                         WorkItemRepository workItemRepository,
                         EventPublisher eventPublisher) {
        this.clientRepository = clientRepository;
        this.workItemRepository = workItemRepository;
        this.eventPublisher = eventPublisher;
    }

    @Override
    public Client createClient(CreateClientCommand command) {
        Client client = Client.create(
                command.name(),
                command.type(),
                command.tier(),
                BizNo.of(command.bizNo()),
                command.ceoName()
        );
        client.setContactEmail(command.contactEmail());
        client.setContactPhone(command.contactPhone());
        client.setContractStartDate(command.contractStartDate());
        client.setNotes(command.notes());

        return clientRepository.save(client);
    }

    @Override
    @Transactional(readOnly = true)
    public Client getClient(Long id) {
        return clientRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Client not found: " + id));
    }

    @Override
    @Transactional(readOnly = true)
    public List<Client> getAllClients() {
        return clientRepository.findAll();
    }

    @Override
    @Transactional(readOnly = true)
    public List<Client> getAllClients(int page, int size) {
        return clientRepository.findAll(page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public long getClientCount() {
        return clientRepository.countAll();
    }

    @Override
    public Client updateClient(Long id, Long expectedVersion, UpdateClientCommand command) {
        Client client = clientRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Client not found: " + id));

        if (expectedVersion != null && !client.getVersion().equals(expectedVersion)) {
            throw new OptimisticLockConflictException(id, expectedVersion, client.getVersion());
        }

        client.updateDetails(
                command.name(),
                BizNo.of(command.bizNo()),
                command.type(),
                command.tier(),
                command.ceoName(),
                command.contactEmail(),
                command.contactPhone(),
                command.contractStartDate(),
                command.notes()
        );

        var events = client.getDomainEvents();
        client.clearDomainEvents();

        Client saved = clientRepository.save(client);

        events.forEach(eventPublisher::publish);

        return saved;
    }

    @Override
    public Client changeClientStatus(Long id, Long expectedVersion, ClientStatus newStatus) {
        Client client = clientRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Client not found: " + id));

        if (expectedVersion != null && !client.getVersion().equals(expectedVersion)) {
            throw new OptimisticLockConflictException(id, expectedVersion, client.getVersion());
        }

        client.changeStatus(newStatus);

        var events = client.getDomainEvents();
        client.clearDomainEvents();

        Client saved = clientRepository.save(client);

        events.forEach(eventPublisher::publish);

        return saved;
    }

    @Override
    public DeleteClientResult deleteClient(Long id) {
        Client client = clientRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Client not found: " + id));

        long activeCount = workItemRepository.countByClientIdAndStatusIn(
                id, List.of(WorkStatus.TODO, WorkStatus.IN_PROGRESS));

        if (activeCount > 0) {
            return new DeleteClientResult(false,
                    "활성 업무 %d건이 있습니다. 먼저 완료하거나 INACTIVE로 전환하세요.".formatted(activeCount),
                    activeCount);
        }

        // HOLD items: add deletion reason via single bulk SQL (avoids N+1)
        workItemRepository.bulkAppendMemoForClientHoldItems(id, "[SYSTEM] 고객사 삭제");

        client.softDelete();
        clientRepository.save(client);

        return new DeleteClientResult(true, "삭제 완료", 0);
    }
}
