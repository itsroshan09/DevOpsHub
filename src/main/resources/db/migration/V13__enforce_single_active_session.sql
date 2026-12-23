-- Existing tokens have no session identifier; require a fresh login after deployment.
ALTER TABLE users ADD COLUMN active_session_id VARCHAR(36);
ALTER TABLE refresh_tokens ADD COLUMN session_id VARCHAR(36);

UPDATE refresh_tokens
SET revoked_at = CURRENT_TIMESTAMP
WHERE revoked_at IS NULL;
