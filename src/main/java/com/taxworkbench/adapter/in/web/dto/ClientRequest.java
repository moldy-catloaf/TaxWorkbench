package com.taxworkbench.adapter.in.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ClientRequest(
        @NotBlank(message = "name은 필수입니다")
        @Size(max = 100, message = "name은 최대 100자입니다")
        String name,

        @NotBlank(message = "type은 필수입니다")
        String type,

        @NotBlank(message = "tier는 필수입니다")
        String tier,

        @Pattern(regexp = "\\d{3}-\\d{2}-\\d{5}", message = "사업자등록번호 형식이 올바르지 않습니다 (###-##-#####)")
        String bizNo,

        @Size(max = 50, message = "ceoName은 최대 50자입니다")
        String ceoName,

        @Size(max = 100, message = "contactEmail은 최대 100자입니다")
        String contactEmail,

        @Size(max = 20, message = "contactPhone은 최대 20자입니다")
        String contactPhone,

        LocalDate contractStartDate,

        @Size(max = 2000, message = "notes는 최대 2000자입니다")
        String notes
) {}
