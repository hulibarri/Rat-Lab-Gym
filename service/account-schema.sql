-- Apply as the database role used by the Gym function, on its own Neon branch.
-- This schema is private. The browser only talks to the function.
BEGIN;
CREATE SCHEMA IF NOT EXISTS ratlab_gym_private;
REVOKE ALL ON SCHEMA ratlab_gym_private FROM PUBLIC;

CREATE TABLE IF NOT EXISTS ratlab_gym_private.gym_sessions (
  token_hash text PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  account text NOT NULL CHECK (length(account) BETWEEN 1 AND 128),
  email text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours',
  CHECK (expires_at > created_at AND expires_at <= created_at + interval '24 hours')
);
CREATE INDEX IF NOT EXISTS gym_session_expiry
  ON ratlab_gym_private.gym_sessions(expires_at);

-- Preserve object key order for clients comparing serialized snapshots.
CREATE TABLE IF NOT EXISTS ratlab_gym_private.gym_progress (
  account text PRIMARY KEY CHECK (length(account) BETWEEN 1 AND 128),
  revision integer NOT NULL CHECK (revision > 0),
  data json NOT NULL CHECK (json_typeof(data) = 'object' AND octet_length(data::text) <= 4000000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON ratlab_gym_private.gym_sessions, ratlab_gym_private.gym_progress FROM PUBLIC;
-- No policies for browser roles. Only the owning function role needs access.
ALTER TABLE ratlab_gym_private.gym_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ratlab_gym_private.gym_progress ENABLE ROW LEVEL SECURITY;
COMMIT;
