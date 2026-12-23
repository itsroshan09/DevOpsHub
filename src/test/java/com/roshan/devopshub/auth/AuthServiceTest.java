
package com.roshan.devopshub.auth;

import com.roshan.devopshub.user.User;
import com.roshan.devopshub.user.UserRepository;
import com.roshan.devopshub.user.UserResponse;
import com.roshan.devopshub.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import com.roshan.devopshub.security.JwtService;

import java.time.Instant;
import java.util.Optional;
import java.util.Locale;
import static org.mockito.Mockito.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AuthServiceTest {

    private final UserRepository userRepository = mock(UserRepository.class);
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final JwtService jwtService = mock(JwtService.class);
    private final RefreshTokenService refreshTokenService =
            mock(RefreshTokenService.class);
    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(
                userRepository,
                passwordEncoder,
                jwtService,
                refreshTokenService
        );
    }
    @Test
    void registerShouldHashPasswordAndAssignViewerRole() {
        RegisterRequest request = new RegisterRequest(
                "  TEST@example.com ",
                " Test User ",
                "Strong-Test-Password-123!"
        );

        when(userRepository.existsByEmail("test@example.com"))
                .thenReturn(false);

        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User user = invocation.getArgument(0);
            assertEquals("test@example.com", user.getEmail());
            assertEquals("Test User", user.getDisplayName());
            assertEquals(UserRole.VIEWER, user.getRole());
            assertNotEquals(request.password(), user.getPasswordHash());
            assertTrue(passwordEncoder.matches(
                    request.password(), user.getPasswordHash()));

            return user;
        });

        UserResponse response = authService.register(request);

        assertEquals("test@example.com", response.email());
        assertEquals("Test User", response.displayName());
        assertEquals(UserRole.VIEWER, response.role());
        assertNull(response.id()); // Mock repository does not generate IDs.
        verify(userRepository).save(any(User.class));
    }

    @Test
    void registerShouldRejectDuplicateEmail() {
        RegisterRequest request = new RegisterRequest(
                "test@example.com",
                "Test User",
                "Strong-Test-Password-123!"
        );

        when(userRepository.existsByEmail("test@example.com"))
                .thenReturn(true);

        assertThrows(
                EmailAlreadyExistsException.class,
                () -> authService.register(request)
        );

        verify(userRepository, never()).save(any(User.class));
    }


    @Test
    void loginShouldReturnAccessTokenForValidCredentials() {
        String rawPassword = "Strong-Test-Password-123!";
        User user = new User(
                "test@example.com",
                "Test User",
                UserRole.VIEWER
        );
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        org.springframework.test.util.ReflectionTestUtils.setField(user, "id", 42L);

        when(userRepository.findByEmailForUpdate("test@example.com"))
                .thenReturn(Optional.of(user));
        when(jwtService.generateAccessToken(user))
                .thenReturn("signed-test-token");
        when(jwtService.getExpirationSeconds()).thenReturn(900L);
        when(refreshTokenService.create(user))
                .thenReturn("test-refresh-token");

        AuthService.LoginResult result = authService.login(
                new LoginRequest(" TEST@example.com ", rawPassword)
        );

        LoginResponse response = result.response();

        assertEquals("test-refresh-token", result.refreshToken());

        assertEquals("signed-test-token", response.accessToken());
        assertEquals("Bearer", response.tokenType());
        assertEquals(900L, response.expiresIn());
        assertNotNull(user.getActiveSessionId());
        verify(refreshTokenService).revokeAllForUser(42L);
        verify(refreshTokenService).create(user);
        verify(jwtService).generateAccessToken(user);
    }

    @Test
    void loginShouldRejectUnknownEmail() {
        when(userRepository.findByEmailForUpdate("unknown@example.com"))
                .thenReturn(Optional.empty());

        assertThrows(
                InvalidCredentialsException.class,
                () -> authService.login(
                        new LoginRequest(
                                "unknown@example.com",
                                "Strong-Test-Password-123!"
                        )
                )
        );

        verify(jwtService, never()).generateAccessToken(any(User.class));
    }

    @Test
    void loginShouldRejectIncorrectPassword() {
        User user = new User(
                "test@example.com",
                "Test User",
                UserRole.VIEWER
        );
        user.setPasswordHash(
                passwordEncoder.encode("Correct-Password-123!")
        );

        when(userRepository.findByEmailForUpdate("test@example.com"))
                .thenReturn(Optional.of(user));

        assertThrows(
                InvalidCredentialsException.class,
                () -> authService.login(
                        new LoginRequest(
                                "test@example.com",
                                "Wrong-Password-123!"
                        )
                )
        );

        verify(jwtService, never()).generateAccessToken(any(User.class));
    }

    @Test
    void loginShouldRejectUserWithoutPasswordHash() {
        User user = new User(
                "test@example.com",
                "Test User",
                UserRole.VIEWER
        );

        when(userRepository.findByEmailForUpdate("test@example.com"))
                .thenReturn(Optional.of(user));

        assertThrows(
                InvalidCredentialsException.class,
                () -> authService.login(
                        new LoginRequest(
                                "test@example.com",
                                "Strong-Test-Password-123!"
                        )
                )
        );

        verify(jwtService, never()).generateAccessToken(any(User.class));
    }

    @Test
    void secondLoginShouldReplaceSessionAndRevokePreviousRefreshTokens() {
        String password = "Strong-Test-Password-123!";
        User user = new User("test@example.com", "Test User", UserRole.VIEWER);
        org.springframework.test.util.ReflectionTestUtils.setField(user, "id", 42L);
        user.setPasswordHash(passwordEncoder.encode(password));
        when(userRepository.findByEmailForUpdate(user.getEmail()))
                .thenReturn(Optional.of(user));
        when(jwtService.generateAccessToken(user))
                .thenAnswer(invocation -> user.getActiveSessionId());
        when(refreshTokenService.create(user)).thenReturn("refresh-one", "refresh-two");
        LoginRequest request = new LoginRequest(user.getEmail(), password);

        AuthService.LoginResult first = authService.login(request);
        String firstSession = user.getActiveSessionId();
        AuthService.LoginResult second = authService.login(request);
        String secondSession = user.getActiveSessionId();

        assertNotNull(firstSession);
        assertNotNull(secondSession);
        assertNotEquals(firstSession, secondSession);
        assertEquals(firstSession, first.response().accessToken());
        assertEquals(secondSession, second.response().accessToken());
        var order = inOrder(refreshTokenService, jwtService);
        for (int i = 0; i < 2; i++) {
            order.verify(refreshTokenService).revokeAllForUser(42L);
            order.verify(jwtService).generateAccessToken(user);
            order.verify(refreshTokenService).create(user);
            order.verify(jwtService).getExpirationSeconds();
        }
    }
}
