package com.taxworkbench.adapter.out.persistence;

import com.taxworkbench.adapter.out.persistence.entity.DeadLetterJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DeadLetterJpaRepository extends JpaRepository<DeadLetterJpaEntity, Long> {
}
