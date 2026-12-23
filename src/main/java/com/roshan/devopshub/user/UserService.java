
package com.roshan.devopshub.user;

import com.roshan.devopshub.auth.EmailAlreadyExistsException;
import com.roshan.devopshub.auth.RefreshTokenRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenRepository refreshTokenRepository;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            RefreshTokenRepository refreshTokenRepository
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.refreshTokenRepository = refreshTokenRepository;
    }

    @Transactional
    public UserResponse createUser(UserCreateRequest request) {
        String normalizedEmail =
                request.email().trim().toLowerCase(Locale.ROOT);

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new EmailAlreadyExistsException();
        }

        User user = new User(
                normalizedEmail,
                request.displayName().trim(),
                request.role()
        );

        user.setPasswordHash(
                passwordEncoder.encode(request.password())
        );

        User savedUser = userRepository.save(user);

        return UserResponse.from(savedUser);
    }

    @Transactional(readOnly = true)
    public UserResponse getUserById(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));

        return UserResponse.from(user);
    }

    @Transactional(readOnly = true)
    public List<UserResponse> getAssignableUsers() {
        return userRepository
                .findByRoleInAndActiveTrueOrderByDisplayNameAsc(
                        List.of(UserRole.ADMIN, UserRole.RESPONDER)
                )
                .stream()
                .map(UserResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<UserResponse> getAllUsers() {
        return userRepository.findAllByOrderByDisplayNameAsc()
                .stream()
                .map(UserResponse::from)
                .toList();
    }

    @Transactional
    public UserResponse deactivateUser(Long userId, Long actorId) {

        // Lock admins in a consistent order before locking the target user.
        // This preserves the last-admin rule without reversing the auth lock order.
        List<User> activeAdmins = userRepository.findActiveAdminsForUpdate();
        User user = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));

        if (!user.isActive()) {
            return UserResponse.from(user);
        }

        if (userId.equals(actorId)) {
            throw new UserManagementConflictException(
                    "You cannot deactivate your own account."
            );
        }

        if (user.getRole() == UserRole.ADMIN) {

            if (activeAdmins.size() <= 1) {
                throw new UserManagementConflictException(
                        "The last active administrator cannot be deactivated."
                );
            }
        }

        user.deactivate();

        refreshTokenRepository.revokeAllActiveByUserId(
                userId,
                Instant.now()
        );

        return UserResponse.from(user);
    }

    @Transactional
    public UserResponse reactivateUser(Long userId) {

        User user = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));

        if (!user.isActive()) {
            user.reactivate();
        }

        return UserResponse.from(user);
    }
}
