-- Preserve failed recording attempts before a corrected take is authorised.
ALTER TABLE stage_one_listening_audio_assets
  ADD COLUMN recording_revision integer NOT NULL DEFAULT 1
  CHECK (recording_revision >= 1);

CREATE TABLE stage_one_listening_audio_asset_revisions (
  listening_script_id text NOT NULL,
  profile text NOT NULL CHECK (profile IN ('slow_clear','natural_paced')),
  recording_revision integer NOT NULL CHECK (recording_revision >= 1),
  status text NOT NULL CHECK (status IN ('qa_changes_requested','qa_approved')),
  storage_backend text CHECK (storage_backend IS NULL OR storage_backend ~ '^[a-z][a-z0-9_-]{1,47}
  content_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  checksum_sha256 text NOT NULL CHECK (checksum_sha256 ~ '^[a-f0-9]{64}$'),
  duration_ms integer NOT NULL CHECK (duration_ms > 0),
  recorded_by text NOT NULL CHECK (length(btrim(recorded_by)) BETWEEN 1 AND 160),
  recorded_at timestamptz NOT NULL,
  uploaded_by_admin_account_id uuid NOT NULL REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  qa_status text NOT NULL CHECK (qa_status IN ('changes_requested','approved')),
  qa_reviewer_admin_account_id uuid NOT NULL REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  qa_reviewed_at timestamptz NOT NULL,
  qa_checks jsonb NOT NULL CHECK (jsonb_typeof(qa_checks)='object'),
  qa_notes text CHECK (qa_notes IS NULL OR length(qa_notes)<=2000),
  archived_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (listening_script_id,profile,recording_revision),
  FOREIGN KEY (listening_script_id,profile)
    REFERENCES stage_one_listening_audio_assets(listening_script_id,profile) ON DELETE RESTRICT,
  CHECK (qa_reviewer_admin_account_id<>uploaded_by_admin_account_id),
  CHECK (status<>'qa_changes_requested' OR (qa_status='changes_requested' AND qa_notes IS NOT NULL AND length(btrim(qa_notes))>0)),
  CHECK (status<>'qa_approved' OR (
    qa_status='approved'
    AND qa_checks->>'script_approved'='passed'
    AND qa_checks->>'speaker_assignment_confirmed'='passed'
    AND qa_checks->>'wording_matches_approved_script'='passed'
    AND qa_checks->>'pronunciation_checked'='passed'
    AND qa_checks->>'intelligibility_phone_speaker'='passed'
    AND qa_checks->>'intelligibility_headphones'='passed'
    AND qa_checks->>'no_clipping_or_distortion'='passed'
    AND qa_checks->>'noise_floor_acceptable'='passed'
    AND qa_checks->>'leading_trailing_silence_checked'='passed'
    AND qa_checks->>'loudness_consistent'='passed'
    AND qa_checks->>'playback_profile_verified'='passed'
    AND qa_checks->>'transcript_timing_verified'='passed'
  ))
);

CREATE INDEX stage_one_listening_audio_revision_history_idx
  ON stage_one_listening_audio_asset_revisions(listening_script_id,profile,recording_revision DESC);
),
  object_key text NOT NULL UNIQUE,
  content_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  checksum_sha256 text NOT NULL CHECK (checksum_sha256 ~ '^[a-f0-9]{64}$'),
  duration_ms integer NOT NULL CHECK (duration_ms > 0),
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL,
  uploaded_by_admin_account_id uuid NOT NULL REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  qa_status text NOT NULL CHECK (qa_status IN ('changes_requested','approved')),
  qa_reviewer_admin_account_id uuid NOT NULL REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  qa_reviewed_at timestamptz NOT NULL,
  qa_checks jsonb NOT NULL CHECK (jsonb_typeof(qa_checks)='object'),
  qa_notes text,
  archived_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (listening_script_id,profile,recording_revision),
  FOREIGN KEY (listening_script_id,profile)
    REFERENCES stage_one_listening_audio_assets(listening_script_id,profile) ON DELETE RESTRICT,
  CHECK (qa_reviewer_admin_account_id<>uploaded_by_admin_account_id),
  CHECK (status<>'qa_changes_requested' OR (qa_status='changes_requested' AND qa_notes IS NOT NULL AND length(btrim(qa_notes))>0))
);

CREATE INDEX stage_one_listening_audio_revision_history_idx
  ON stage_one_listening_audio_asset_revisions(listening_script_id,profile,recording_revision DESC);
