-- Durable, provider-neutral lifecycle records for Stage 1 listening recordings.
-- This migration stores object references and verified metadata only; it does not
-- select a storage vendor, create upload URLs, or expose learner playback.

CREATE TABLE stage_one_listening_audio_assets (
  listening_script_id text NOT NULL REFERENCES stage_one_listening_scripts(id) ON DELETE RESTRICT,
  profile text NOT NULL CHECK (profile IN ('slow_clear','natural_paced')),
  status text NOT NULL DEFAULT 'blocked_pending_script_approval'
    CHECK (status IN (
      'blocked_pending_script_approval',
      'ready_to_record',
      'recorded_pending_qa',
      'qa_changes_requested',
      'qa_approved',
      'blocked'
    )),
  storage_backend text CHECK (storage_backend IS NULL OR storage_backend ~ '^[a-z][a-z0-9_-]{1,47}$'),
  object_key text CHECK (object_key IS NULL OR (length(object_key) BETWEEN 1 AND 1024 AND object_key !~ '(^/|(^|/)\\.\\.?(/|$)|[[:cntrl:]])')),
  content_type text CHECK (content_type IS NULL OR content_type IN (
    'audio/mp4','audio/m4a','audio/aac','audio/wav','audio/x-wav','audio/ogg','audio/webm'
  )),
  size_bytes bigint CHECK (size_bytes IS NULL OR size_bytes > 0),
  checksum_sha256 text CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[a-f0-9]{64}$'),
  duration_ms integer CHECK (duration_ms IS NULL OR duration_ms > 0),
  recorded_by text CHECK (recorded_by IS NULL OR length(btrim(recorded_by)) BETWEEN 1 AND 160),
  recorded_at timestamptz,
  uploaded_by_admin_account_id uuid REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  qa_status text NOT NULL DEFAULT 'not_started'
    CHECK (qa_status IN ('not_started','in_review','changes_requested','approved')),
  qa_reviewer_admin_account_id uuid REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  qa_reviewed_at timestamptz,
  qa_checks jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(qa_checks)='object'),
  qa_notes text CHECK (qa_notes IS NULL OR length(qa_notes) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (listening_script_id,profile),
  CHECK (
    status NOT IN ('recorded_pending_qa','qa_changes_requested','qa_approved')
    OR (
      storage_backend IS NOT NULL AND object_key IS NOT NULL AND content_type IS NOT NULL
      AND size_bytes IS NOT NULL AND checksum_sha256 IS NOT NULL AND duration_ms IS NOT NULL
      AND recorded_by IS NOT NULL AND recorded_at IS NOT NULL
      AND uploaded_by_admin_account_id IS NOT NULL
    )
  ),
  CHECK (
    status<>'qa_changes_requested'
    OR (
      qa_status='changes_requested' AND qa_reviewer_admin_account_id IS NOT NULL
      AND qa_reviewed_at IS NOT NULL AND qa_notes IS NOT NULL AND length(btrim(qa_notes))>0
    )
  ),
  CHECK (
    status<>'qa_approved'
    OR (
      qa_status='approved' AND qa_reviewer_admin_account_id IS NOT NULL
      AND qa_reviewed_at IS NOT NULL
      AND qa_reviewer_admin_account_id<>uploaded_by_admin_account_id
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
    )
  )
);

CREATE INDEX stage_one_listening_audio_release_idx
  ON stage_one_listening_audio_assets(status,qa_status,listening_script_id);

CREATE OR REPLACE FUNCTION enforce_stage_one_listening_audio_editorial_gate()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE approved_roles integer;
BEGIN
  IF NEW.status IN ('ready_to_record','recorded_pending_qa','qa_changes_requested','qa_approved') THEN
    SELECT count(*) INTO approved_roles
    FROM stage_one_listening_script_reviews
    WHERE listening_script_id=NEW.listening_script_id AND status='approved';
    IF approved_roles<>3 THEN
      RAISE EXCEPTION 'Stage 1 listening script % requires all three editorial approvals before recording',NEW.listening_script_id
        USING ERRCODE='check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER stage_one_listening_audio_editorial_gate
  BEFORE INSERT OR UPDATE OF status,listening_script_id
  ON stage_one_listening_audio_assets
  FOR EACH ROW EXECUTE FUNCTION enforce_stage_one_listening_audio_editorial_gate();

-- Once a recording slot has advanced beyond the initial editorial block, source
-- content changes cannot silently erase the sign-off history. An audited
-- correction workflow must be implemented before resetting those decisions.
CREATE OR REPLACE FUNCTION protect_stage_one_listening_recording_signoffs()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status='approved' AND NEW.status<>'approved'
     AND EXISTS (
       SELECT 1 FROM stage_one_listening_audio_assets a
       WHERE a.listening_script_id=OLD.listening_script_id
         AND a.status<>'blocked_pending_script_approval'
     ) THEN
    RAISE EXCEPTION 'Cannot reset editorial approval while a recording slot has advanced; use an audited recording correction workflow'
      USING ERRCODE='check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER stage_one_listening_review_recording_protection
  BEFORE UPDATE OF status
  ON stage_one_listening_script_reviews
  FOR EACH ROW EXECUTE FUNCTION protect_stage_one_listening_recording_signoffs();
