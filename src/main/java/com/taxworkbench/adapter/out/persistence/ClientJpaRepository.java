package com.taxworkbench.adapter.out.persistence;

import com.taxworkbench.adapter.out.persistence.entity.ClientJpaEntity;
import com.taxworkbench.domain.client.ClientStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ClientJpaRepository extends JpaRepository<ClientJpaEntity, Long> {

    List<ClientJpaEntity> findByDeletedFalse();

    Page<ClientJpaEntity> findByDeletedFalse(Pageable pageable);

    long countByDeletedFalse();

    List<ClientJpaEntity> findByDeletedFalseAndStatus(ClientStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM ClientJpaEntity c WHERE c.id = :id AND c.deleted = false")
    Optional<ClientJpaEntity> findByIdForUpdate(@Param("id") Long id);

    @Query("SELECT c FROM ClientJpaEntity c WHERE c.id = :id AND c.deleted = false")
    Optional<ClientJpaEntity> findByIdAndNotDeleted(@Param("id") Long id);

    Optional<ClientJpaEntity> findFirstByNameAndDeletedFalse(String name);
}
