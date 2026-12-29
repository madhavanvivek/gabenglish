-- Permit Stage 1 guided-conversation evidence only from a completed,
-- lesson-bound Gabroo speaking session with a learner-confirmed voice receipt.
-- This does not create a score or educator approval.
CREATE OR REPLACE FUNCTION enforce_stage_assessment_evidence_session_context()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  session_activity text;
  session_owner uuid;
  session_status text;
  linked_conversation_id uuid;
  conversation_status text;
  conversation_lesson_id uuid;
  conversation_direction text;
  conversation_target text;
  verified_turn_count integer;
  persisted_turn_count integer;
BEGIN
  IF NEW.source_type IN ('listening_task','educator_observation') THEN
    RAISE EXCEPTION 'Stage assessment evidence source is not supported by learner capture';
  END IF;
  IF NEW.source_type='lesson_exercise' AND NEW.response_mode<>'text' THEN
    RAISE EXCEPTION 'Stage assessment evidence session context mismatch';
  END IF;
  IF NEW.source_type='guided_conversation' THEN
    IF NEW.domain<>'guided_conversation'
      OR NEW.response_mode NOT IN ('audio','mixed')
      OR NEW.transcript_only
      OR NEW.learning_session_id IS NULL THEN
      RAISE EXCEPTION 'Guided conversation evidence requires a completed verified Gabroo speaking session';
    END IF;
    SELECT s.activity_type,s.user_id,s.status,c.id,c.status,c.current_lesson_id,c.learning_direction,c.target_language
      INTO session_activity,session_owner,session_status,linked_conversation_id,conversation_status,
           conversation_lesson_id,conversation_direction,conversation_target
      FROM speaking_sessions s
      LEFT JOIN gabroo_conversations c ON c.learning_session_id=s.id AND c.user_id=s.user_id
      WHERE s.id=NEW.learning_session_id;
    IF session_owner IS DISTINCT FROM (SELECT user_id FROM learner_stage_assessments WHERE id=NEW.assessment_id) THEN
      RAISE EXCEPTION 'Stage assessment evidence session owner mismatch';
    END IF;
    IF session_activity IS DISTINCT FROM 'speaking'
      OR session_status IS DISTINCT FROM 'completed'
      OR conversation_status IS DISTINCT FROM 'closed'
      OR conversation_lesson_id IS NULL
      OR conversation_direction IS DISTINCT FROM 'ml_to_en'
      OR conversation_target IS DISTINCT FROM 'en' THEN
      RAISE EXCEPTION 'Stage assessment evidence session context mismatch';
    END IF;
    SELECT count(*)::int INTO verified_turn_count
      FROM gabroo_voice_recognition_receipts r
      JOIN gabroo_conversation_messages m
        ON m.id=r.consumed_message_id AND m.conversation_id=r.conversation_id
      WHERE r.conversation_id=linked_conversation_id
        AND r.user_id=session_owner
        AND r.consumed_at IS NOT NULL
        AND r.consumed_at<=r.expires_at
        AND r.language_detected IN ('en','mixed')
        AND r.reviewed_transcript_hash=encode(digest(m.content,'sha256'),'hex')
        AND m.role='user'
        AND EXISTS (
          SELECT 1 FROM speaking_turns st
          WHERE st.session_id=NEW.learning_session_id AND st.input_text=m.content
        );
    SELECT count(*)::int INTO persisted_turn_count
      FROM speaking_turns WHERE session_id=NEW.learning_session_id;
    IF verified_turn_count<1 OR persisted_turn_count<1 THEN
      RAISE EXCEPTION 'Gabroo speaking session has no verified voice turns';
    END IF;
    RETURN NEW;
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
  RETURN NEW;
END;
$$;

CREATE UNIQUE INDEX learner_stage_assessment_one_gabroo_session_evidence_uq
  ON learner_stage_assessment_evidence(assessment_id,learning_session_id)
  WHERE source_type='guided_conversation' AND learning_session_id IS NOT NULL;
