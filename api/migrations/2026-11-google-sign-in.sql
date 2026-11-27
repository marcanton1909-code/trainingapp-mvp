CREATE TABLE IF NOT EXISTS user_google_identities (
    subject TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS google_sign_in_challenges (
    nonce TEXT PRIMARY KEY NOT NULL,
    session_id TEXT,
    expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS google_sign_in_challenges_expiry
    ON google_sign_in_challenges(expires_at);
