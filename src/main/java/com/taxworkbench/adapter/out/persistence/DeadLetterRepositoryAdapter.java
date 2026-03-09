package com.taxworkbench.adapter.out.persistence;

import com.taxworkbench.adapter.out.persistence.entity.DeadLetterJpaEntity;
import com.taxworkbench.application.port.out.DeadLetterRepository;
import com.taxworkbench.domain.deadletter.DeadLetter;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public class DeadLetterRepositoryAdapter implements DeadLetterRepository {

    private final DeadLetterJpaRepository jpaRepository;

    public DeadLetterRepositoryAdapter(DeadLetterJpaRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public void save(String eventType, String payload, String failureReason) {
        DeadLetterJpaEntity entity = new DeadLetterJpaEntity();
        entity.setEventType(eventType);
        entity.setPayload(payload);
        entity.setFailureReason(failureReason);
        entity.setCreatedAt(LocalDateTime.now());
        jpaRepository.save(entity);
    }

    @Override
    public List<DeadLetter> findAll() {
        return jpaRepository.findAll().stream().map(this::toDomain).toList();
    }

    @Override
    public void deleteById(Long id) {
        jpaRepository.deleteById(id);
    }

    private DeadLetter toDomain(DeadLetterJpaEntity entity) {
        return new DeadLetter(
                entity.getId(),
                entity.getEventType(),
                entity.getPayload(),
                entity.getFailureReason(),
                entity.getCreatedAt(),
                entity.isResolved(),
                entity.getResolvedAt()
        );
    }
}
