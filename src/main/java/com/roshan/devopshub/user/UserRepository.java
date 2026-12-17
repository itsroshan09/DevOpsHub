package com.roshan.devopshub.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    // Existing method retained for compatibility with existing tests/code.
    List<User> findByRoleInOrderByDisplayNameAsc(
            Collection<UserRole> roles
    );

    // New method: only active users.
    List<User> findByRoleInAndActiveTrueOrderByDisplayNameAsc(
            Collection<UserRole> roles
    );

    List<User> findAllByOrderByDisplayNameAsc();
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select user
        from User user
        where user.role = com.roshan.devopshub.user.UserRole.ADMIN
          and user.active = true
        """)
    List<User> findActiveAdminsForUpdate();
}