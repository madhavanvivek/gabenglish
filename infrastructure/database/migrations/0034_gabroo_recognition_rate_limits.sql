-- Bound expensive speech-recognition requests per authenticated learner across API instances.
CREATE TABLE gabroo_recognition_rate_limits (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  minute_bucket timestamptz NOT NULL,
  minute_count integer NOT NULL DEFAULT 0 CHECK (minute_count >= 0),
  hour_bucket timestamptz NOT NULL,
  hour_count integer NOT NULL DEFAULT 0 CHECK (hour_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
