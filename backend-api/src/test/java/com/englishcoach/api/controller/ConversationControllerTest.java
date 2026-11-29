package com.englishcoach.api.controller;

import com.englishcoach.api.model.User;
import com.englishcoach.api.service.ConversationService;
import com.englishcoach.api.service.GeminiService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ConversationControllerTest {

    @Mock private ConversationService conversationService;
    @Mock private GeminiService geminiService;
    @InjectMocks private ConversationController controller;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void rejectsAnotherUsersConversationBeforeCallingGemini() {
        User user = User.builder().id(UUID.randomUUID()).email("student@example.com").build();
        UUID conversationId = UUID.randomUUID();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
        doThrow(new IllegalArgumentException("Conversation not found or access denied"))
                .when(conversationService).verifyConversationOwnership(conversationId, user.getId());

        assertThrows(IllegalArgumentException.class, () -> controller.sendMessage(
                conversationId, new MockMultipartFile("audio", "clip.webm", "audio/webm", new byte[]{1})));

        verify(conversationService).verifyConversationOwnership(conversationId, user.getId());
        verifyNoInteractions(geminiService);
    }

    @Test
    void rejectsAudioOverTenMegabytesBeforeProcessing() {
        User user = User.builder().id(UUID.randomUUID()).email("student@example.com").build();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
        byte[] oversizedAudio = new byte[10 * 1024 * 1024 + 1];

        assertThrows(IllegalArgumentException.class, () -> controller.sendMessage(
                UUID.randomUUID(), new MockMultipartFile("audio", "clip.webm", "audio/webm", oversizedAudio)));

        verifyNoInteractions(geminiService);
    }

    @Test
    void acceptsAudioAtTenMegabyteLimit() {
        User user = User.builder().id(UUID.randomUUID()).email("student@example.com").build();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
        byte[] maximumAudio = new byte[10 * 1024 * 1024];
        UUID conversationId = UUID.randomUUID();

        controller.sendMessage(conversationId,
                new MockMultipartFile("audio", "clip.webm", "audio/webm", maximumAudio));

        verify(conversationService).verifyConversationOwnership(conversationId, user.getId());
        verify(geminiService).processVoiceMessageSynchronously(user.getId(), conversationId, maximumAudio, "audio/webm");
    }

    @Test
    void rejectsUnsupportedAudioMimeTypeBeforeProcessing() {
        User user = User.builder().id(UUID.randomUUID()).email("student@example.com").build();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));

        assertThrows(IllegalArgumentException.class, () -> controller.sendMessage(
                UUID.randomUUID(), new MockMultipartFile("audio", "clip.mp4", "video/mp4", new byte[]{1})));

        verifyNoInteractions(geminiService);
    }
}
