
package com.roshan.devopshub.user;

import com.roshan.devopshub.auth.RefreshTokenRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    private UserService userService;

    @BeforeEach
    void setUp() {
        userService = new UserService(
                userRepository,
                passwordEncoder,
                refreshTokenRepository
        );
    }

    @Test
    void shouldDeactivateResponderAndRevokeRefreshTokens() {
        User responder = new User(
                "responder@example.com",
                "Responder",
                UserRole.RESPONDER
        );

        responder.startSession();
        assertNotNull(responder.getActiveSessionId());
        when(userRepository.findByIdForUpdate(2L))
                .thenReturn(Optional.of(responder));

        UserResponse response = userService.deactivateUser(2L, 1L);

        assertFalse(responder.isActive());
        assertNull(responder.getActiveSessionId());
        assertFalse(response.active());

        verify(refreshTokenRepository)
                .revokeAllActiveByUserId(eq(2L), any(Instant.class));
    }

    @Test
    void shouldNotAllowUserToDeactivateTheirOwnAccount() {
        User user = new User(
                "admin@example.com",
                "Admin",
                UserRole.ADMIN
        );

        when(userRepository.findByIdForUpdate(1L))
                .thenReturn(Optional.of(user));

        assertThrows(
                UserManagementConflictException.class,
                () -> userService.deactivateUser(1L, 1L)
        );

        assertTrue(user.isActive());

        verifyNoInteractions(refreshTokenRepository);
    }

    @Test
    void shouldNotDeactivateLastActiveAdministrator() {
        User admin = new User(
                "admin@example.com",
                "Admin",
                UserRole.ADMIN
        );

        when(userRepository.findByIdForUpdate(2L))
                .thenReturn(Optional.of(admin));

        when(userRepository.findActiveAdminsForUpdate())
                .thenReturn(List.of(admin));

        assertThrows(
                UserManagementConflictException.class,
                () -> userService.deactivateUser(2L, 1L)
        );

        assertTrue(admin.isActive());

        verifyNoInteractions(refreshTokenRepository);
    }

    @Test
    void shouldDeactivateAdministratorWhenAnotherActiveAdminExists() {
        User adminToDeactivate = new User(
                "admin1@example.com",
                "Admin One",
                UserRole.ADMIN
        );

        User anotherAdmin = new User(
                "admin2@example.com",
                "Admin Two",
                UserRole.ADMIN
        );

        when(userRepository.findByIdForUpdate(2L))
                .thenReturn(Optional.of(adminToDeactivate));

        when(userRepository.findActiveAdminsForUpdate())
                .thenReturn(List.of(adminToDeactivate, anotherAdmin));

        UserResponse response =
                userService.deactivateUser(2L, 1L);

        assertFalse(adminToDeactivate.isActive());
        assertTrue(anotherAdmin.isActive());
        assertFalse(response.active());

        verify(refreshTokenRepository)
                .revokeAllActiveByUserId(eq(2L), any(Instant.class));
    }

    @Test
    void shouldReactivateInactiveUser() {
        User user = new User(
                "responder@example.com",
                "Responder",
                UserRole.RESPONDER
        );

        user.deactivate();

        when(userRepository.findByIdForUpdate(2L))
                .thenReturn(Optional.of(user));

        UserResponse response = userService.reactivateUser(2L);

        assertTrue(user.isActive());
        assertTrue(response.active());
        assertNull(user.getActiveSessionId());

        verifyNoInteractions(refreshTokenRepository);
    }

    @Test
    void shouldThrowExceptionWhenUserDoesNotExist() {
        when(userRepository.findByIdForUpdate(99L))
                .thenReturn(Optional.empty());

        assertThrows(
                UserNotFoundException.class,
                () -> userService.deactivateUser(99L, 1L)
        );

        verifyNoInteractions(refreshTokenRepository);
    }

    @Test
    void shouldNotRevokeTokensAgainWhenUserIsAlreadyInactive() {
        User user = new User(
                "responder@example.com",
                "Responder",
                UserRole.RESPONDER
        );

        user.deactivate();

        when(userRepository.findByIdForUpdate(2L))
                .thenReturn(Optional.of(user));

        UserResponse response = userService.deactivateUser(2L, 1L);

        assertFalse(response.active());
        assertFalse(user.isActive());

        verifyNoInteractions(refreshTokenRepository);
        verify(userRepository).findActiveAdminsForUpdate();
    }
}
