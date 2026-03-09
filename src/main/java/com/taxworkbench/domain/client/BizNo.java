package com.taxworkbench.domain.client;

import java.util.regex.Pattern;

public record BizNo(String value) {

    private static final Pattern PATTERN = Pattern.compile("\\d{3}-\\d{2}-\\d{5}");

    public BizNo {
        if (value != null && !value.isBlank() && !PATTERN.matcher(value).matches()) {
            throw new IllegalArgumentException(
                    "Invalid business registration number format: '%s'. Expected: ###-##-#####".formatted(value));
        }
    }

    public static BizNo of(String value) {
        return (value == null || value.isBlank()) ? null : new BizNo(value);
    }
}
