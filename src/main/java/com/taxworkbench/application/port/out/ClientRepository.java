package com.taxworkbench.application.port.out;

import com.taxworkbench.domain.client.Client;

import java.util.List;
import java.util.Optional;

public interface ClientRepository {

    Client save(Client client);

    Optional<Client> findById(Long id);

    Optional<Client> findByIdForUpdate(Long id);

    List<Client> findAll();

    List<Client> findAll(int page, int size);

    long countAll();

    List<Client> findAllActive();

    Optional<Client> findByName(String name);

    void deleteById(Long id);
}
