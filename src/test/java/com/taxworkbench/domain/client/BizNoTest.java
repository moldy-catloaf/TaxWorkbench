package com.taxworkbench.domain.client;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.*;

class BizNoTest {

    @Test
    void validBizNo() {
        BizNo bizNo = new BizNo("123-45-67890");
        assertEquals("123-45-67890", bizNo.value());
    }

    @Test
    void nullBizNoIsAllowed() {
        BizNo bizNo = new BizNo(null);
        assertNull(bizNo.value());
    }

    @Test
    void blankBizNoIsAllowed() {
        BizNo bizNo = new BizNo("");
        assertEquals("", bizNo.value());
    }

    @ParameterizedTest
    @ValueSource(strings = {"12345678901", "123-4567890", "1234-5-67890", "abc-de-fghij", "123-45-6789"})
    void invalidFormatsThrow(String value) {
        assertThrows(IllegalArgumentException.class, () -> new BizNo(value));
    }

    @Test
    void ofFactoryReturnsNullForNull() {
        assertNull(BizNo.of(null));
    }

    @Test
    void ofFactoryReturnsNullForBlank() {
        assertNull(BizNo.of(""));
        assertNull(BizNo.of("  "));
    }

    @Test
    void ofFactoryCreatesValidBizNo() {
        BizNo bizNo = BizNo.of("999-99-99999");
        assertNotNull(bizNo);
        assertEquals("999-99-99999", bizNo.value());
    }
}
