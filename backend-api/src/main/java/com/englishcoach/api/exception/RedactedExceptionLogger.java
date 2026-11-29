package com.englishcoach.api.exception;

import org.slf4j.Logger;

import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Set;
import java.util.regex.Pattern;

public final class RedactedExceptionLogger {

    private static final Pattern AUTHORIZATION = Pattern.compile("(?i)(authorization\\s*[:=]\\s*bearer\\s+)[^\\s,;]+");
    private static final Pattern SECRET_ASSIGNMENT = Pattern.compile("(?i)(\\b(?:api[_-]?key|key|access[_-]?token|refresh[_-]?token|token|password|secret)\\b\\s*[=:]\\s*[\\\"']?)[^\\s&;,\\\"']+");
    private static final Pattern GOOGLE_API_KEY = Pattern.compile("AIza[0-9A-Za-z_-]{20,}");
    private static final Pattern EMAIL = Pattern.compile("(?i)\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b");
    private static final Pattern JDBC_PASSWORD = Pattern.compile("(?i)(jdbc:[^:/\\s]+://[^:/\\s]+:)[^@/\\s]+@");

    private RedactedExceptionLogger() {}

    public static void warn(Logger logger, String context, Throwable exception) {
        log(logger, context, exception, false);
    }

    public static void error(Logger logger, String context, Throwable exception) {
        log(logger, context, exception, true);
    }

    private static void log(Logger logger, String context, Throwable exception, boolean error) {
        String details = stackTrace(exception);
        if (error) {
            logger.error("{}: {}", context, details);
        } else {
            logger.warn("{}: {}", context, details);
        }
    }

    private static String stackTrace(Throwable exception) {
        StringBuilder details = new StringBuilder();
        Set<Throwable> seen = Collections.newSetFromMap(new IdentityHashMap<>());
        Throwable current = exception;
        while (current != null && seen.add(current)) {
            if (!details.isEmpty()) details.append("\nCaused by: ");
            details.append(current.getClass().getName());
            if (current.getMessage() != null) {
                details.append(": ").append(redact(current.getMessage()).replace("\r", "\\r").replace("\n", "\\n"));
            }
            for (StackTraceElement frame : current.getStackTrace()) {
                details.append("\n\tat ").append(frame);
            }
            current = current.getCause();
        }
        return details.toString();
    }

    private static String redact(String details) {
        String redacted = AUTHORIZATION.matcher(details).replaceAll("$1[REDACTED]");
        redacted = SECRET_ASSIGNMENT.matcher(redacted).replaceAll("$1[REDACTED]");
        redacted = GOOGLE_API_KEY.matcher(redacted).replaceAll("[REDACTED_API_KEY]");
        redacted = EMAIL.matcher(redacted).replaceAll("[REDACTED_EMAIL]");
        return JDBC_PASSWORD.matcher(redacted).replaceAll("$1[REDACTED]@");
    }
}
