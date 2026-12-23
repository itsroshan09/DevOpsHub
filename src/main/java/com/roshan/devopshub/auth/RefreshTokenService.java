
package com.roshan.devopshub.auth;

import com.roshan.devopshub.user.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
@Service
public class RefreshTokenService {

    private final RefreshTokenRepository refreshTokenRepository;
    private final long expirationSeconds;
    private final SecureRandom secureRandom = new SecureRandom();
    private static final Logger log =
            LoggerFactory.getLogger(RefreshTokenService.class);

    public RefreshTokenService(
            RefreshTokenRepository refreshTokenRepository,
            @Value("${app.auth.refresh-token-expiration-seconds:2592000}")
            long expirationSeconds
    ) {
        if (expirationSeconds <= 0) {
            throw new IllegalArgumentException(
                    "Refresh-token expiration must be positive"
            );
        }

        this.refreshTokenRepository = refreshTokenRepository;
        this.expirationSeconds = expirationSeconds;
    }

    @Transactional
    public void revokeAllForUser(Long userId) {
        refreshTokenRepository.revokeAllActiveByUserId(userId, Instant.now());
    }

    @Transactional
    public String create(User user) {
        if (!user.isActive() || user.getActiveSessionId() == null) {
            throw new InvalidRefreshTokenException();
        }
        byte[] randomBytes = new byte[32];
        secureRandom.nextBytes(randomBytes);

        String rawToken = Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(randomBytes);

        RefreshToken token = new RefreshToken(
                user,
                hash(rawToken),
                Instant.now().plusSeconds(expirationSeconds)
        );

        refreshTokenRepository.save(token);

        return rawToken;
    }


    @Transactional
    public RotationResult rotate(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            log.debug(
                    "Refresh diagnostic: cookie token is missing or blank"
            );
            throw new InvalidRefreshTokenException();
        }

        String tokenHash = hash(rawToken);

        User user = refreshTokenRepository.findOwnerForUpdate(tokenHash)
                .orElseThrow(InvalidRefreshTokenException::new);

        var optionalToken =
                refreshTokenRepository.findByTokenHashForUpdate(tokenHash);

        if (optionalToken.isEmpty()) {
            log.debug(
                    "Refresh diagnostic: token hash did not match a database record"
            );
            throw new InvalidRefreshTokenException();
        }

        RefreshToken current = optionalToken.get();

        if (current.isExpired()) {
            log.debug("Refresh diagnostic: matching token is expired");
            throw new InvalidRefreshTokenException();
        }

        if (current.isRevoked()) {
            log.debug("Refresh diagnostic: matching token is revoked");
            throw new InvalidRefreshTokenException();
        }

        if (!user.isActive() || !belongsToActiveSession(current, user)) {
            throw new InvalidRefreshTokenException();
        }

        current.revoke();
        String replacement = create(user);

        log.debug(
                "Refresh diagnostic: token accepted and rotation completed"
        );

        return new RotationResult(user, replacement);
    }


    @Transactional
    public void revoke(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }

        String tokenHash = hash(rawToken);
        refreshTokenRepository.findOwnerForUpdate(tokenHash).ifPresent(user ->
                refreshTokenRepository.findByTokenHashForUpdate(tokenHash)
                        .filter(RefreshToken::isUsable)
                        .filter(token -> belongsToActiveSession(token, user))
                        .ifPresent(token -> {
                            user.endSession();
                            revokeAllForUser(user.getId());
                        }));
    }

    private boolean belongsToActiveSession(RefreshToken token, User user) {
        return user.getActiveSessionId() != null
                && user.getActiveSessionId().equals(token.getSessionId());
    }

    private String hash(String rawToken) {
        try {
            byte[] digest = MessageDigest
                    .getInstance("SHA-256")
                    .digest(rawToken.getBytes(StandardCharsets.UTF_8));

            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(
                    "SHA-256 is unavailable", exception
            );
        }
    }

    public record RotationResult(User user, String refreshToken) {
    }
}
