package com.taxworkbench.application.port.out;

import com.taxworkbench.domain.audit.ChangeLog;

import java.util.List;

public interface ChangeLogRepository {

    ChangeLog save(ChangeLog changeLog);

    List<ChangeLog> saveAll(List<ChangeLog> changeLogs);

    List<ChangeLog> findByWorkItemId(Long workItemId, int offset, int limit);

    List<RecentChangeProjection> findRecent(int offset, int limit, String changedBy, String fieldName, String search);
}
