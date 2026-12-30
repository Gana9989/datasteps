-- PostgreSQL on Neon. Run once on a new database, before enabling accounts.
CREATE TABLE ds_users (
  id uuid PRIMARY KEY,
  access_hash text NOT NULL UNIQUE,
  goal jsonb NOT NULL DEFAULT '{"target":1,"at":0}',
  daily jsonb,
  revision bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ds_lessons (
  id text PRIMARY KEY,
  module text NOT NULL,
  title text NOT NULL
);
CREATE TABLE ds_progress (
  user_id uuid REFERENCES ds_users(id),
  lesson_id text REFERENCES ds_lessons(id),
  checkpoint jsonb NOT NULL,
  PRIMARY KEY (user_id, lesson_id)
);
CREATE TABLE ds_attempts (
  user_id uuid REFERENCES ds_users(id),
  id uuid NOT NULL,
  lesson_id text NOT NULL,
  task smallint NOT NULL,
  passed boolean NOT NULL,
  attempted_at bigint NOT NULL,
  local_day integer NOT NULL,
  PRIMARY KEY (user_id,id),
  FOREIGN KEY (user_id,lesson_id) REFERENCES ds_progress(user_id,lesson_id)
);
CREATE TABLE ds_achievements (
  user_id uuid REFERENCES ds_users(id),
  badge text NOT NULL,
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id,badge)
);
CREATE TABLE ds_quota (
  bucket text PRIMARY KEY,
  hits integer NOT NULL,
  expires bigint NOT NULL
);
CREATE INDEX ds_expiry ON ds_quota(expires);
