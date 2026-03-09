package com.taxworkbench.adapter.in.web.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

public record BulkUpdateRequest(
        @NotEmpty(message = "ids는 비어있을 수 없습니다")
        @Size(max = 500, message = "한 번에 최대 500건까지 일괄 수정 가능합니다")
        List<Long> ids,

        @NotEmpty(message = "fields는 비어있을 수 없습니다")
        Map<String, Object> fields
) {}
