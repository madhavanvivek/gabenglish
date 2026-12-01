-- Shared lease prevents the same learner opening realtime sessions on
-- multiple API replicas. The lease outlives the 15-minute session limit by
-- one minute so a crashed process cannot hold the learner indefinitely.
CREATE TABLE gabroo_realtime_connection_reservations (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  reservation_id uuid NOT NULL UNIQUE,
  session_id uuid NOT NULL UNIQUE,
  acquired_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  CHECK (expires_at > acquired_at)
);

CREATE INDEX gabroo_realtime_connection_reservations_expiry_idx
  ON gabroo_realtime_connection_reservations(expires_at);

COMMENT ON TABLE gabroo_realtime_connection_reservations IS
  'Cross-instance lease for one active Gabroo realtime connection per learner. Expired leases can be atomically reclaimed after process failure.';
