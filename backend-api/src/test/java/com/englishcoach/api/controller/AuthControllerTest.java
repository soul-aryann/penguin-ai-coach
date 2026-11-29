package com.englishcoach.api.controller;

import com.englishcoach.api.dto.LoginRequest;
import com.englishcoach.api.dto.SignupRequest;
import com.englishcoach.api.dto.SignupResponse;
import com.englishcoach.api.model.User;
import com.englishcoach.api.repository.UserRepository;
import com.englishcoach.api.security.JwtUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    @Mock private UserRepository userRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private AuthenticationManager authenticationManager;
    @Mock private JwtUtil jwtUtil;
    @InjectMocks private AuthController controller;

    @BeforeEach
    void setExpiration() {
        ReflectionTestUtils.setField(controller, "jwtExpirationMs", 3_600_000L);
    }

    @Test
    void signupStoresHashedPasswordAndReturnsCreated() {
        UUID userId = UUID.randomUUID();
        when(userRepository.existsByEmail("student@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("hashed-password");
        when(userRepository.save(any(User.class))).thenReturn(
                User.builder().id(userId).email("student@example.com").passwordHash("hashed-password").build());

        var response = controller.signup(new SignupRequest("student@example.com", "password123"));

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertEquals(userId, ((SignupResponse) response.getBody()).getUserId());
        verify(passwordEncoder).encode("password123");
        verify(userRepository).save(argThat(user -> user.getPasswordHash().equals("hashed-password")));
    }

    @Test
    void signupDuplicateReturnsGenericClientError() {
        when(userRepository.existsByEmail("student@example.com")).thenReturn(true);

        var response = controller.signup(new SignupRequest("student@example.com", "password123"));

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("Unable to create account", ((AuthController.ErrorResponse) response.getBody()).getError());
        verify(userRepository, never()).save(any());
    }

    @Test
    void successfulLoginSetsSecureHttpOnlyCookie() {
        User user = User.builder().id(UUID.randomUUID()).email("student@example.com").passwordHash("hash").build();
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenReturn(new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
        when(userRepository.findByEmail("student@example.com")).thenReturn(Optional.of(user));
        when(jwtUtil.generateToken(user)).thenReturn("signed-session");

        var response = controller.login(new LoginRequest("student@example.com", "password123"));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(3600L, ((com.englishcoach.api.dto.AuthResponse) response.getBody()).getExpiresIn());
        String cookie = response.getHeaders().getFirst(HttpHeaders.SET_COOKIE);
        assertNotNull(cookie);
        assertTrue(cookie.contains("HttpOnly"));
        assertTrue(cookie.contains("Secure"));
        assertTrue(cookie.contains("SameSite=Strict"));
        assertTrue(cookie.contains("Path=/"));
    }

    @Test
    void invalidLoginUsesGenericUnauthorizedResponse() {
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("bad credentials"));

        var response = controller.login(new LoginRequest("student@example.com", "wrong"));

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        assertEquals("Invalid email or password", ((AuthController.ErrorResponse) response.getBody()).getError());
        verify(userRepository, never()).findByEmail(any());
    }
}
