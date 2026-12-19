-- Keep a scheduled lesson review open while the learner revisits each exercise.
ALTER TABLE learner_lesson_revision_schedule
  ADD COLUMN review_started_at timestamptz;

-- The API owns the review batch boundary. Individual exercise attempts inside an
-- open batch must not advance the lesson's next due date prematurely.
CREATE OR REPLACE FUNCTION update_learner_lesson_revision_schedule()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  current_review_started_at timestamptz;
  current_repetitions integer;
  current_interval integer;
  next_repetitions integer;
  next_interval integer;
  next_due timestamptz;
BEGIN
  SELECT review_started_at,repetitions,interval_days
    INTO current_review_started_at,current_repetitions,current_interval
    FROM learner_lesson_revision_schedule
    WHERE user_id=NEW.user_id AND lesson_id=NEW.lesson_id
      AND lesson_version_id=NEW.lesson_version_id AND learning_direction=NEW.learning_direction
    FOR UPDATE;

  IF current_review_started_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO learner_lesson_revision_schedule(
    user_id,course_id,lesson_id,lesson_version_id,learning_direction,due_at
  ) VALUES (
    NEW.user_id,NEW.course_id,NEW.lesson_id,NEW.lesson_version_id,NEW.learning_direction,now()+interval '1 day'
  )
  ON CONFLICT(user_id,lesson_id,lesson_version_id,learning_direction) DO NOTHING;

  SELECT review_started_at,repetitions,interval_days
    INTO current_review_started_at,current_repetitions,current_interval
    FROM learner_lesson_revision_schedule
    WHERE user_id=NEW.user_id AND lesson_id=NEW.lesson_id
      AND lesson_version_id=NEW.lesson_version_id AND learning_direction=NEW.learning_direction
    FOR UPDATE;

  IF current_review_started_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.is_correct THEN
    next_repetitions:=current_repetitions+1;
    next_interval:=CASE
      WHEN current_repetitions=0 THEN 1
      WHEN current_repetitions=1 THEN 3
      ELSE LEAST(60,GREATEST(1,round(current_interval*2.2)::integer))
    END;
    next_due:=now()+(next_interval||' days')::interval;
  ELSE
    next_repetitions:=0;
    next_interval:=0;
    next_due:=now()+interval '10 minutes';
  END IF;

  UPDATE learner_lesson_revision_schedule
    SET repetitions=next_repetitions,interval_days=next_interval,
      revision_attempts=revision_attempts+1,
      last_outcome=CASE WHEN NEW.is_correct THEN 'good' ELSE 'again' END,
      last_reviewed_at=NEW.attempted_at,due_at=next_due,updated_at=now()
    WHERE user_id=NEW.user_id AND lesson_id=NEW.lesson_id
      AND lesson_version_id=NEW.lesson_version_id AND learning_direction=NEW.learning_direction;
  RETURN NEW;
END;
$$;
