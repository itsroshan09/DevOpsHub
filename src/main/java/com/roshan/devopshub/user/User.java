
package com.roshan.devopshub.user;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
        name = "users",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_users_email",
                        columnNames = "email"
                )
        }
)
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 254)
    private String email;

    @Column(name = "display_name", nullable = false, length = 100)
    private String displayName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UserRole role;


    @Column(name = "password_hash", length = 255)
    private String passwordHash;


    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "active_session_id", length = 36)
    private String activeSessionId;

    protected User() {
        // Required by JPA.
    }

    public User(String email, String displayName, UserRole role) {
        this.email = email;
        this.displayName = displayName;
        this.role = role;
    }

    @PrePersist
    protected void onCreate() {
        createdAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getDisplayName() {
        return displayName;
    }

    public UserRole getRole() {
        return role;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }


    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }
    public boolean isActive() {
        return active;
    }

    public String getActiveSessionId() {
        return activeSessionId;
    }

    public void startSession() {
        this.activeSessionId = java.util.UUID.randomUUID().toString();
    }

    public void endSession() {
        this.activeSessionId = null;
    }

    public void deactivate() {
        this.active = false;
        endSession();
    }

    public void reactivate() {
        this.active = true;
    }

}
