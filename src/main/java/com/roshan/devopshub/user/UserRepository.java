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

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.email = :email")
    Optional<User> findByEmailForUpdate(
            @org.springframework.data.repository.query.Param("email") String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> findByIdForUpdate(
            @org.springframework.data.repository.query.Param("id") Long id);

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
        order by user.id
        """)
    List<User> findActiveAdminsForUpdate();
}