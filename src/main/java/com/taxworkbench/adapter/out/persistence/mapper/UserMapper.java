package com.taxworkbench.adapter.out.persistence.mapper;

import com.taxworkbench.adapter.out.persistence.entity.UserJpaEntity;
import com.taxworkbench.domain.user.User;

public final class UserMapper {

    private UserMapper() {}

    public static User toDomain(UserJpaEntity entity) {
        User user = new User();
        user.setId(entity.getId());
        user.setName(entity.getName());
        user.setRole(entity.getRole());
        user.setCreatedAt(entity.getCreatedAt());
        return user;
    }
}
