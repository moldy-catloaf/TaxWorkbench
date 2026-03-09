package com.taxworkbench.adapter.in.web.shared;

/**
 * Utility class for parsing ETag values from HTTP headers.
 */
public final class ETagUtil {

    private ETagUtil() {}

    /**
     * Parse an ETag header value (e.g., "\"3\"" or "W/\"3\"") to a Long version number.
     * Returns null if the header is null, blank, or not a valid number.
     */
    public static Long parseETag(String ifMatch) {
        if (ifMatch == null || ifMatch.isBlank()) return null;
        String cleaned = ifMatch.replace("\"", "").replace("W/", "");
        try {
            return Long.parseLong(cleaned);
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
