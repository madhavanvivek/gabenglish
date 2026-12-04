-- Persist Stage 1 checkpoint attempts and educator-reviewed evidence.
-- This migration stores references and review metadata only; learner audio is not stored here.
CREATE TABLE learner_stage_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  learning_direction text NOT NULL DEFAULT 'ml_to_en'
    CHECK (learning_direction = 'ml_to_en'),
  stage_number integer NOT NULL DEFAULT 1 CHECK (stage_number = 1),
  status text NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress','submitted','under_educator_review','reviewed','closed')),
  learner_confidence_confirmed_at timestamptz,
  learner_reflection text CHECK (learner_reflection IS NULL OR length(learner_reflection) <= 1000),
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status NOT IN ('submitted','under_educator_review','reviewed') OR submitted_at IS NOT NULL)
);
CREATE INDEX learner_stage_assessments_user_created_idx
  ON learner_stage_assessments(user_id, created_at DESC);

CREATE TABLE learner_stage_assessment_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES learner_stage_assessments(id) ON DELETE CASCADE,
  domain text NOT NULL CHECK (domain IN (
    'functional_vocabulary','grammar_and_patterns','listening_comprehension',
    'sentence_construction','guided_conversation'
  )),
  sample_id uuid NOT NULL DEFAULT gen_random_uuid(),
  learning_session_id uuid REFERENCES speaking_sessions(id) ON DELETE SET NULL,
  source_type text NOT NULL CHECK (source_type IN (
    'lesson_exercise','guided_conversation','listening_task','educator_observation'
  )),
  source_reference text CHECK (source_reference IS NULL OR length(source_reference) <= 160),
  response_mode text NOT NULL CHECK (response_mode IN ('text','audio','live_observation','mixed')),
  transcript_only boolean NOT NULL DEFAULT false,
  review_status text NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending','approved','needs_revision','rejected')),
  rubric_score smallint CHECK (rubric_score BETWEEN 0 AND 4),
  educator_feedback text CHECK (educator_feedback IS NULL OR length(educator_feedback) <= 2000),
  reviewer_admin_account_id uuid REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(assessment_id, domain, sample_id),
  CHECK (
    (review_status = 'pending' AND rubric_score IS NULL AND reviewer_admin_account_id IS NULL AND reviewed_at IS NULL)
    OR
    (review_status <> 'pending' AND rubric_score IS NOT NULL AND reviewer_admin_account_id IS NOT NULL AND reviewed_at IS NOT NULL)
  ),
  CHECK (NOT (domain = 'listening_comprehension' AND transcript_only AND response_mode = 'text')),
  CHECK (NOT (domain = 'guided_conversation' AND transcript_only AND response_mode = 'text'))
);
CREATE INDEX learner_stage_assessment_evidence_domain_idx
  ON learner_stage_assessment_evidence(assessment_id, domain, created_at);

-- A source session, when supplied, must belong to the same learner as the assessment.
CREATE FUNCTION enforce_stage_assessment_evidence_owner()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE assessment_owner uuid; source_owner uuid;
BEGIN
  SELECT user_id INTO assessment_owner
    FROM learner_stage_assessments WHERE id = NEW.assessment_id;
  IF assessment_owner IS NULL THEN
    RAISE EXCEPTION 'Stage assessment does not exist';
  END IF;
  IF NEW.learning_session_id IS NOT NULL THEN
    SELECT user_id INTO source_owner FROM speaking_sessions WHERE id = NEW.learning_session_id;
    IF source_owner IS DISTINCT FROM assessment_owner THEN
      RAISE EXCEPTION 'Stage assessment evidence session owner mismatch';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER learner_stage_assessment_evidence_owner_guard
  BEFORE INSERT OR UPDATE ON learner_stage_assessment_evidence
  FOR EACH ROW EXECUTE FUNCTION enforce_stage_assessment_evidence_owner();

-- A checkpoint's final status remains educator-controlled; no automatic advancement field exists.
