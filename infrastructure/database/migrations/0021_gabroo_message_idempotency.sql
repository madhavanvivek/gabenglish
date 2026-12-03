-- Idempotent, replayable learner message submissions for Gabroo.
-- The lease lets a later retry recover if a worker exits before finalizing a request.

CREATE TABLE gabroo_message_requests (
  conversation_id uuid NOT NULL REFERENCES gabroo_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  request_hash char(64) NOT NULL,
  state text NOT NULL CHECK (state IN ('processing','completed')),
  response jsonb,
  lease_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, request_id),
  CHECK (
    (state = 'processing' AND response IS NULL AND lease_expires_at IS NOT NULL)
    OR
    (state = 'completed' AND response IS NOT NULL AND lease_expires_at IS NULL)
  )
);

CREATE INDEX gabroo_message_requests_user_created_idx
  ON gabroo_message_requests(user_id, created_at DESC);
