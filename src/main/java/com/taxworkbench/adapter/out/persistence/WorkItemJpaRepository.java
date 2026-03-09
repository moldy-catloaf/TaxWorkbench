package com.taxworkbench.adapter.out.persistence;

import com.taxworkbench.adapter.out.persistence.entity.WorkItemJpaEntity;
import com.taxworkbench.domain.workitem.WorkStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.QueryHint;
import org.springframework.data.jpa.repository.QueryHints;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

import static org.hibernate.jpa.HibernateHints.HINT_FETCH_SIZE;

public interface WorkItemJpaRepository extends JpaRepository<WorkItemJpaEntity, Long> {

    @Query("SELECT w FROM WorkItemJpaEntity w WHERE w.id = :id AND w.deleted = false")
    Optional<WorkItemJpaEntity> findByIdAndNotDeleted(@Param("id") Long id);

    List<WorkItemJpaEntity> findByClientIdAndStatusAndDeletedFalse(Long clientId, WorkStatus status);

    List<WorkItemJpaEntity> findByClientIdAndStatusInAndDeletedFalse(Long clientId, List<WorkStatus> statuses);

    long countByClientIdAndStatusInAndDeletedFalse(Long clientId, List<WorkStatus> statuses);

    @QueryHints(@QueryHint(name = HINT_FETCH_SIZE, value = "1000"))
    @Query("SELECT w FROM WorkItemJpaEntity w WHERE w.deleted = false ORDER BY w.id")
    Stream<WorkItemJpaEntity> streamAllNotDeleted();

    @Query("SELECT w FROM WorkItemJpaEntity w WHERE w.updatedAt > :since AND w.deleted = false")
    List<WorkItemJpaEntity> findByUpdatedAtAfterAndDeletedFalse(@Param("since") LocalDateTime since);

    @Query("SELECT w.id FROM WorkItemJpaEntity w WHERE w.updatedAt > :since AND w.deleted = true")
    List<Long> findDeletedIdsByUpdatedAtAfter(@Param("since") LocalDateTime since);

    @Modifying
    @Query("UPDATE WorkItemJpaEntity w SET w.clientName = :name, w.updatedAt = CURRENT_TIMESTAMP, w.version = w.version + 1 WHERE w.clientId = :clientId AND w.deleted = false")
    void updateClientNameByClientId(@Param("clientId") Long clientId, @Param("name") String name);

    @Modifying
    @Query("UPDATE WorkItemJpaEntity w SET w.bizNo = :bizNo, w.updatedAt = CURRENT_TIMESTAMP, w.version = w.version + 1 WHERE w.clientId = :clientId AND w.deleted = false")
    void updateBizNoByClientId(@Param("clientId") Long clientId, @Param("bizNo") String bizNo);

    long countByDeletedFalse();

    @Query("SELECT w FROM WorkItemJpaEntity w WHERE w.deleted = true ORDER BY w.updatedAt DESC")
    List<WorkItemJpaEntity> findAllDeleted();

    @Query("SELECT w FROM WorkItemJpaEntity w WHERE w.id = :id")
    Optional<WorkItemJpaEntity> findByIdIncludingDeleted(@Param("id") Long id);
}
