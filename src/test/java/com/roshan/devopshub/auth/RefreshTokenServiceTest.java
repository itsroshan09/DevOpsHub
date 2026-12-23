
package com.roshan.devopshub.auth;

import com.roshan.devopshub.user.User;
import com.roshan.devopshub.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class RefreshTokenServiceTest {

    private RefreshTokenRepository repository;
    private RefreshTokenService service;

    @BeforeEach
    void setUp() {
        repository = mock(RefreshTokenRepository.class);
        service = new RefreshTokenService(repository, 3600);
    }

    @Test
    void createShouldStoreHashRatherThanRawToken() {
        User user = new User(
                "test@example.com",
                "Test User",
                UserRole.VIEWER
        );
        user.startSession();

        RefreshToken[] saved = new RefreshToken[1];

        when(repository.save(any(RefreshToken.class)))
                .thenAnswer(invocation -> {
                    saved[0] = invocation.getArgument(0);
                    return saved[0];
                });

        String rawToken = service.create(user);

        assertNotNull(rawToken);
        assertFalse(rawToken.isBlank());
        assertNotEquals(rawToken, saved[0].getTokenHash());
        assertEquals(64, saved[0].getTokenHash().length());
        assertEquals(user, saved[0].getUser());
        assertEquals(user.getActiveSessionId(), saved[0].getSessionId());
        assertTrue(saved[0].getExpiresAt().isAfter(Instant.now()));

        verify(repository).save(any(RefreshToken.class));
    }

    @Test
    void createShouldGenerateDifferentTokens() {
        User user = new User(
                "test@example.com",
                "Test User",
                UserRole.VIEWER
        );
        user.startSession();

        when(repository.save(any(RefreshToken.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        String first = service.create(user);
        String second = service.create(user);

        assertNotEquals(first, second);
    }

    @Test
    void rotateShouldRevokeOldTokenAndCreateReplacement() {
        User user = new User(
                "test@example.com",
                "Test User",
                UserRole.VIEWER
        );
        user.startSession();

        RefreshToken current = new RefreshToken(
                user,
                "stored-hash",
                Instant.now().plusSeconds(3600)
        );

        when(repository.findOwnerForUpdate(anyString()))
                .thenReturn(Optional.of(user));
        when(repository.findByTokenHashForUpdate(anyString()))
                .thenReturn(Optional.of(current));

        when(repository.save(any(RefreshToken.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        String sessionId = user.getActiveSessionId();
        RefreshTokenService.RotationResult result =
                service.rotate("presented-refresh-token");

        assertTrue(current.isRevoked());
        assertNotNull(result.refreshToken());
        assertNotEquals("presented-refresh-token", result.refreshToken());
        assertEquals(user, result.user());
        assertEquals(sessionId, user.getActiveSessionId());
        var replacement = org.mockito.ArgumentCaptor.forClass(RefreshToken.class);
        verify(repository).save(replacement.capture());
        assertEquals(sessionId, replacement.getValue().getSessionId());
    }

    @Test
    void rotateShouldRejectUnknownToken() {
        when(repository.findOwnerForUpdate(anyString()))
                .thenReturn(Optional.empty());

        assertThrows(
                InvalidRefreshTokenException.class,
                () -> service.rotate("unknown-token")
        );

        verify(repository, never()).save(any(RefreshToken.class));
    }

    @Test
    void rotateShouldRejectExpiredToken() {
        User user = new User(
                "test@example.com",
                "Test User",
                UserRole.VIEWER
        );
        user.startSession();

        RefreshToken expired = new RefreshToken(
                user,
                "expired-hash",
                Instant.now().minusSeconds(60)
        );

        when(repository.findOwnerForUpdate(anyString()))
                .thenReturn(Optional.of(user));
        when(repository.findByTokenHashForUpdate(anyString()))
                .thenReturn(Optional.of(expired));

        assertThrows(
                InvalidRefreshTokenException.class,
                () -> service.rotate("expired-token")
        );

        verify(repository, never()).save(any(RefreshToken.class));
    }

    @Test
    void rotateShouldRejectRevokedToken() {
        User user = new User(
                "test@example.com",
                "Test User",
                UserRole.VIEWER
        );
        user.startSession();

        RefreshToken revoked = new RefreshToken(
                user,
                "revoked-hash",
                Instant.now().plusSeconds(3600)
        );
        revoked.revoke();

        when(repository.findOwnerForUpdate(anyString()))
                .thenReturn(Optional.of(user));
        when(repository.findByTokenHashForUpdate(anyString()))
                .thenReturn(Optional.of(revoked));

        assertThrows(
                InvalidRefreshTokenException.class,
                () -> service.rotate("revoked-token")
        );

        verify(repository, never()).save(any(RefreshToken.class));
    }

    @Test
    void revokeShouldNotFailWhenTokenIsUnknown() {
        when(repository.findOwnerForUpdate(anyString()))
                .thenReturn(Optional.empty());

        assertDoesNotThrow(() -> service.revoke("unknown-token"));

        verify(repository).findOwnerForUpdate(anyString());
    }

    @Test
    void constructorShouldRejectNonPositiveExpiration() {
        assertThrows(
                IllegalArgumentException.class,
                () -> new RefreshTokenService(repository, 0)
        );
    }

    @Test
    void rotateShouldRejectTokenFromReplacedSession() {
        User user = new User("test@example.com", "Test User", UserRole.VIEWER);
        user.startSession();
        RefreshToken stale = new RefreshToken(user, "old-hash", Instant.now().plusSeconds(3600));
        user.startSession();
        String activeSession = user.getActiveSessionId();
        when(repository.findOwnerForUpdate(anyString())).thenReturn(Optional.of(user));
        when(repository.findByTokenHashForUpdate(anyString())).thenReturn(Optional.of(stale));

        assertThrows(InvalidRefreshTokenException.class, () -> service.rotate("old-token"));
        assertEquals(activeSession, user.getActiveSessionId());
        verify(repository, never()).save(any(RefreshToken.class));
    }

    @Test
    void logoutFromReplacedSessionShouldNotEndCurrentSession() {
        User user = new User("test@example.com", "Test User", UserRole.VIEWER);
        user.startSession();
        RefreshToken stale = new RefreshToken(user, "old-hash", Instant.now().plusSeconds(3600));
        user.startSession();
        String activeSession = user.getActiveSessionId();
        when(repository.findOwnerForUpdate(anyString())).thenReturn(Optional.of(user));
        when(repository.findByTokenHashForUpdate(anyString())).thenReturn(Optional.of(stale));

        service.revoke("old-token");

        assertEquals(activeSession, user.getActiveSessionId());
        verify(repository, never()).revokeAllActiveByUserId(any(), any());
    }

    @Test
    void logoutFromCurrentSessionShouldEndSessionAndRevokeTokens() {
        User user = new User("test@example.com", "Test User", UserRole.VIEWER);
        org.springframework.test.util.ReflectionTestUtils.setField(user, "id", 42L);
        user.startSession();
        RefreshToken current = new RefreshToken(user, "hash", Instant.now().plusSeconds(3600));
        when(repository.findOwnerForUpdate(anyString())).thenReturn(Optional.of(user));
        when(repository.findByTokenHashForUpdate(anyString())).thenReturn(Optional.of(current));

        service.revoke("current-token");

        assertNull(user.getActiveSessionId());
        verify(repository).revokeAllActiveByUserId(eq(42L), any(Instant.class));
    }

    @Test
    void createShouldRejectUserWithoutActiveSession() {
        User user = new User("test@example.com", "Test User", UserRole.VIEWER);
        assertThrows(InvalidRefreshTokenException.class, () -> service.create(user));
        verifyNoInteractions(repository);
    }
}