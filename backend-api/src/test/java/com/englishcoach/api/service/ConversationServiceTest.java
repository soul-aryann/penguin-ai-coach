package com.englishcoach.api.service;

import com.englishcoach.api.repository.AiFeedbackRepository;
import com.englishcoach.api.repository.ConversationRepository;
import com.englishcoach.api.repository.MessageRepository;
import com.englishcoach.api.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ConversationServiceTest {

    @Mock private ConversationRepository conversationRepository;
    @Mock private MessageRepository messageRepository;
    @Mock private AiFeedbackRepository aiFeedbackRepository;
    @Mock private UserRepository userRepository;
    @InjectMocks private ConversationService conversationService;

    @Test
    void historyForConversationNotOwnedByUserIsRejectedBeforeReadingMessages() {
        UUID conversationId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        when(conversationRepository.findByIdAndUserId(conversationId, userId)).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class,
                () -> conversationService.getConversationHistory(conversationId, userId));

        verify(conversationRepository).findByIdAndUserId(conversationId, userId);
        verifyNoInteractions(messageRepository, aiFeedbackRepository);
    }
}
