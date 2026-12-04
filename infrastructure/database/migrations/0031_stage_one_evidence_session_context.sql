-- When evidence references a session, require the session kind and modality to match its claim.
-- Evidence without a session remains pending but cannot satisfy the evaluator's distinct-session rule.
CREATE FUNCTION enforce_stage_assessment_evidence_session_context()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE session_activity text; session_owner uuid; session_status text;
BEGIN
  IF NEW.source_type IN ('listening_task','guided_conversation','educator_observation') THEN
    RAISE EXCEPTION 'Stage assessment evidence source is not supported by learner capture';
  END IF;
  IF NEW.source_type='lesson_exercise' AND NEW.response_mode<>'text' THEN
    RAISE EXCEPTION 'Stage assessment evidence session context mismatch';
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
CREATE TRIGGER learner_stage_assessment_evidence_session_context_guard
  BEFORE INSERT OR UPDATE ON learner_stage_assessment_evidence
  FOR EACH ROW EXECUTE FUNCTION enforce_stage_assessment_evidence_session_context();
