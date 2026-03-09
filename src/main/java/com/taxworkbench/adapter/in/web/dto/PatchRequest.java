package com.taxworkbench.adapter.in.web.dto;

import jakarta.validation.constraints.NotEmpty;

import java.util.Map;

public record PatchRequest(
        @NotEmpty(message = "fields는 비어있을 수 없습니다")
        Map<String, Object> fields
) {}
