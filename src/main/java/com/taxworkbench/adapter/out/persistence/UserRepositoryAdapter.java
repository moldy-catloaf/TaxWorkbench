package com.taxworkbench.adapter.out.persistence;

import com.taxworkbench.adapter.out.persistence.mapper.UserMapper;
import com.taxworkbench.application.port.out.UserRepository;
import com.taxworkbench.domain.user.User;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class UserRepositoryAdapter implements UserRepository {

    private final UserJpaRepository jpaRepository;

    public UserRepositoryAdapter(UserJpaRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public List<User> findAll() {
        return jpaRepository.findAll().stream().map(UserMapper::toDomain).toList();
    }

    @Override
    public Optional<User> findById(Long id) {
        return jpaRepository.findById(id).map(UserMapper::toDomain);
    }

    @Override
    public Optional<User> findByName(String name) {
        return jpaRepository.findByName(name).map(UserMapper::toDomain);
    }
}
