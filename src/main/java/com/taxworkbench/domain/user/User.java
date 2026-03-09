package com.taxworkbench.domain.user;

import java.time.LocalDateTime;

public class User {

    private Long id;
    private String name;
    private String role;
    private LocalDateTime createdAt;

    public User() {}

    public static User create(String name, String role) {
        User user = new User();
        user.name = name;
        user.role = role;
        user.createdAt = LocalDateTime.now();
        return user;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getRole() { return role; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public void setId(Long id) { this.id = id; }
    public void setName(String name) { this.name = name; }
    public void setRole(String role) { this.role = role; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
