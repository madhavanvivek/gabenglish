-- Short-lived, single-use provenance for server-processed voice transcripts.
-- Stores hashes and lifecycle metadata only; never raw audio or transcript text.
CREATE TABLE gabroo_voice_recognition_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES gabroo_conversations(id) ON DELETE CASCADE,
  provider_transcript_hash char(64) NOT NULL CHECK (provider_transcript_hash ~ '^[0-9a-f]{64}$'),
  reviewed_transcript_hash char(64) CHECK (reviewed_transcript_hash IS NULL OR reviewed_transcript_hash ~ '^[0-9a-f]{64}$'),
  language_detected text NOT NULL CHECK (language_detected IN ('ml','en','mixed','unknown')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'),
  consumed_at timestamptz,
  consumed_message_id uuid REFERENCES gabroo_conversation_messages(id) ON DELETE SET NULL,
  transcript_edited boolean,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (consumed_at IS NULL AND consumed_message_id IS NULL AND reviewed_transcript_hash IS NULL AND transcript_edited IS NULL)
    OR
    (consumed_at IS NOT NULL AND consumed_message_id IS NOT NULL AND reviewed_transcript_hash IS NOT NULL AND transcript_edited IS NOT NULL)
  )
);
CREATE INDEX gabroo_voice_recognition_receipts_owner_idx
  ON gabroo_voice_recognition_receipts(user_id, conversation_id, expires_at DESC);
CREATE INDEX gabroo_voice_recognition_receipts_expiry_idx
  ON gabroo_voice_recognition_receipts(expires_at)
  WHERE consumed_at IS NULL;
