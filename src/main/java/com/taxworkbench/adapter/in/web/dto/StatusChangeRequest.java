package com.taxworkbench.adapter.in.web.dto;

import jakarta.validation.constraints.NotBlank;

public record StatusChangeRequest(
        @NotBlank(message = "status는 필수입니다")
        String status
) {}
