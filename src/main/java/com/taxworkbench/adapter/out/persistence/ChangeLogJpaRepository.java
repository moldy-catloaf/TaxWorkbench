package com.taxworkbench.adapter.out.persistence;

import com.taxworkbench.adapter.out.persistence.entity.ChangeLogJpaEntity;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ChangeLogJpaRepository extends JpaRepository<ChangeLogJpaEntity, Long> {

    @Query("SELECT c FROM ChangeLogJpaEntity c WHERE c.workItemId = :workItemId ORDER BY c.changedAt DESC")
    List<ChangeLogJpaEntity> findByWorkItemIdOrderByChangedAtDesc(@Param("workItemId") Long workItemId, Pageable pageable);

}
