package com.taxworkbench.adapter.in.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public record WorkItemRequest(
        @NotNull(message = "clientId는 필수입니다")
        Long clientId,

        @NotBlank(message = "type은 필수입니다")
        String type,

        @Size(max = 50, message = "assignee는 최대 50자입니다")
        String assignee,

        LocalDate dueDate,

        @Size(max = 50, message = "taxType은 최대 50자입니다")
        String taxType,

        Integer taxYear,

        @Size(max = 20, message = "tags는 최대 20개입니다")
        List<String> tags,

        @Size(max = 2000, message = "memo는 최대 2000자입니다")
        String memo
) {}
