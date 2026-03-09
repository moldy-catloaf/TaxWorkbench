package com.taxworkbench.application.port.out;

import com.taxworkbench.domain.user.User;

import java.util.List;
import java.util.Optional;

public interface UserRepository {

    List<User> findAll();

    Optional<User> findById(Long id);

    Optional<User> findByName(String name);
}
