package com.englishcoach.api.exception;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.slf4j.Logger;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void unexpectedExceptionReturnsStableGenericServerError() {
        var response = handler.handleAllExceptions(new IllegalStateException("sensitive internal detail"));

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertEquals("An unexpected error occurred.", response.getBody().get("error"));
    }

    @Test
    void oversizedUploadReturnsStableGenericPayloadTooLargeError() {
        var response = handler.handleMaxSizeException(new MaxUploadSizeExceededException(1024));

        assertEquals(HttpStatus.PAYLOAD_TOO_LARGE, response.getStatusCode());
        assertEquals("Uploaded file is too large.", response.getBody().get("error"));
    }

    @Test
    void invalidRequestReturnsStableGenericClientError() {
        var response = handler.handleInvalidRequest(new IllegalArgumentException("sensitive parser detail"));

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("Invalid request.", response.getBody().get("error"));
    }

    @Test
    void exceptionLoggingRedactsCredentialsAndEmailAddresses() {
        Logger logger = mock(Logger.class);
        RuntimeException exception = new RuntimeException(
                "Authorization: Bearer bearer-secret api_key=api-secret student@example.com");

        RedactedExceptionLogger.error(logger, "test failure", exception);

        ArgumentCaptor<String> details = ArgumentCaptor.forClass(String.class);
        verify(logger).error(eq("{}: {}"), eq("test failure"), details.capture());
        assertTrue(details.getValue().contains("RuntimeException"));
        assertTrue(details.getValue().contains("[REDACTED]"));
        assertTrue(details.getValue().contains("[REDACTED_EMAIL]"));
        assertFalse(details.getValue().contains("bearer-secret"));
        assertFalse(details.getValue().contains("api-secret"));
        assertFalse(details.getValue().contains("student@example.com"));
    }
}
