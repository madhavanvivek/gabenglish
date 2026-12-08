-- Permit a separately authenticated educator to record a live spoken observation.
-- Learner capture remains blocked for educator_observation; no audio is stored.
CREATE OR REPLACE FUNCTION enforce_stage_assessment_evidence_session_context()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE session_activity text; session_owner uuid; session_status text;
BEGIN
  IF NEW.source_type IN ('listening_task','guided_conversation') THEN
    RAISE EXCEPTION 'Stage assessment evidence source is not supported by learner capture';
  END IF;
  IF NEW.source_type='lesson_exercise' AND NEW.response_mode<>'text' THEN
    RAISE EXCEPTION 'Stage assessment evidence session context mismatch';
  END IF;
  IF NEW.source_type='educator_observation' AND (
    NEW.domain<>'guided_conversation' OR NEW.response_mode<>'live_observation' OR NEW.transcript_only
  ) THEN
    RAISE EXCEPTION 'Educator observation must be a live, non-transcript spoken observation';
  END IF;
  IF NEW.source_type='educator_observation' AND NEW.learning_session_id IS NULL THEN
    RAISE EXCEPTION 'Educator observation requires a learner conversation session';
  END IF;
  IF NEW.learning_session_id IS NULL THEN RETURN NEW; END IF;
  SELECT activity_type,user_id,status INTO session_activity,session_owner,session_status
    FROM speaking_sessions WHERE id=NEW.learning_session_id;
  IF session_owner IS DISTINCT FROM (
    SELECT user_id FROM learner_stage_assessments WHERE id=NEW.assessment_id
  ) THEN
    RAISE EXCEPTION 'Stage assessment evidence session owner mismatch';
  END IF;
  IF session_status NOT IN ('active','completed') THEN
    RAISE EXCEPTION 'Stage assessment evidence session context mismatch';
  END IF;
  IF NEW.source_type='lesson_exercise' AND (
    session_activity<>'lesson' OR NEW.response_mode<>'text'
    OR NEW.domain IN ('listening_comprehension','guided_conversation')
  ) THEN
    RAISE EXCEPTION 'Stage assessment evidence session context mismatch';
  END IF;
  IF NEW.source_type='educator_observation' AND (
    session_activity<>'conversation' OR session_status<>'completed'
    OR NEW.response_mode<>'live_observation' OR NEW.domain<>'guided_conversation'
  ) THEN
    RAISE EXCEPTION 'Educator observation requires a completed conversation session';
  END IF;
  IF NEW.source_type='listening_task' AND (
    session_activity<>'listening' OR NEW.response_mode NOT IN ('audio','live_observation','mixed')
    OR NEW.domain<>'listening_comprehension'
  ) THEN
    RAISE EXCEPTION 'Stage assessment evidence session context mismatch';
  END IF;
  IF NEW.source_type='guided_conversation' AND (
    session_activity<>'conversation' OR NEW.response_mode NOT IN ('audio','live_observation','mixed')
    OR NEW.domain<>'guided_conversation'
  ) THEN
    RAISE EXCEPTION 'Stage assessment evidence session context mismatch';
  END IF;
  RETURN NEW;
END;
$$;
