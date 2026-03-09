package com.taxworkbench.adapter.in.web.dto;

import java.time.LocalDateTime;
import java.util.List;

public record DeltaSyncResponse(
        List<WorkItemResponse> updated,
        List<Long> deleted,
        LocalDateTime serverTime
) {}
