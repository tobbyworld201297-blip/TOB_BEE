ALTER TABLE twitch_sessions ADD COLUMN provider_token TEXT NOT NULL DEFAULT '';
ALTER TABLE twitch_sessions ADD COLUMN validated INTEGER NOT NULL DEFAULT 0;
CREATE INDEX twitch_sessions_expiry ON twitch_sessions(expires);
CREATE INDEX twitch_challenges_expiry ON twitch_challenges(expires);
