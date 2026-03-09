package com.taxworkbench.adapter.out.persistence;

import com.taxworkbench.adapter.out.persistence.mapper.ClientMapper;
import com.taxworkbench.application.port.out.ClientRepository;
import com.taxworkbench.domain.client.Client;
import com.taxworkbench.domain.client.ClientStatus;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class ClientRepositoryAdapter implements ClientRepository {

    private final ClientJpaRepository jpaRepository;

    public ClientRepositoryAdapter(ClientJpaRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public Client save(Client client) {
        var entity = ClientMapper.toEntity(client);
        var saved = jpaRepository.saveAndFlush(entity);
        return ClientMapper.toDomain(saved);
    }

    @Override
    public Optional<Client> findById(Long id) {
        return jpaRepository.findByIdAndNotDeleted(id).map(ClientMapper::toDomain);
    }

    @Override
    public Optional<Client> findByIdForUpdate(Long id) {
        return jpaRepository.findByIdForUpdate(id).map(ClientMapper::toDomain);
    }

    @Override
    public List<Client> findAll() {
        return jpaRepository.findByDeletedFalse().stream().map(ClientMapper::toDomain).toList();
    }

    @Override
    public List<Client> findAll(int page, int size) {
        return jpaRepository.findByDeletedFalse(PageRequest.of(page, size, Sort.by("id")))
                .stream().map(ClientMapper::toDomain).toList();
    }

    @Override
    public long countAll() {
        return jpaRepository.countByDeletedFalse();
    }

    @Override
    public List<Client> findAllActive() {
        return jpaRepository.findByDeletedFalseAndStatus(ClientStatus.ACTIVE).stream()
                .map(ClientMapper::toDomain).toList();
    }

    @Override
    public Optional<Client> findByName(String name) {
        return jpaRepository.findFirstByNameAndDeletedFalse(name).map(ClientMapper::toDomain);
    }

    @Override
    public void deleteById(Long id) {
        jpaRepository.deleteById(id);
    }
}
