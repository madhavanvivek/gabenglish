-- Schedule learner-owned revision after a lesson is completed, then move it
-- forward or bring it back sooner as the learner retries its exercises.
CREATE TABLE learner_lesson_revision_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
  lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE RESTRICT,
  lesson_version_id uuid NOT NULL REFERENCES lesson_versions(id) ON DELETE RESTRICT,
  learning_direction text NOT NULL CHECK (learning_direction IN ('ml_to_en','en_to_ml')),
  due_at timestamptz NOT NULL,
  interval_days integer NOT NULL DEFAULT 1 CHECK (interval_days >= 0),
  repetitions integer NOT NULL DEFAULT 0 CHECK (repetitions >= 0),
  revision_attempts integer NOT NULL DEFAULT 0 CHECK (revision_attempts >= 0),
  last_outcome text CHECK (last_outcome IN ('again','good')),
  last_reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id,lesson_id,lesson_version_id,learning_direction)
);

CREATE INDEX learner_lesson_revision_due_idx
  ON learner_lesson_revision_schedule(user_id,learning_direction,due_at,lesson_id);

CREATE FUNCTION seed_learner_lesson_revision_schedule()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status='completed' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM 'completed') THEN
    INSERT INTO learner_lesson_revision_schedule(
      user_id,course_id,lesson_id,lesson_version_id,learning_direction,due_at
    ) VALUES (
      NEW.user_id,NEW.course_id,NEW.lesson_id,NEW.lesson_version_id,NEW.learning_direction,now()+interval '1 day'
    )
    ON CONFLICT(user_id,lesson_id,lesson_version_id,learning_direction) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER learner_lesson_revision_schedule_seed
  AFTER INSERT OR UPDATE OF status ON learner_lesson_progress
  FOR EACH ROW EXECUTE FUNCTION seed_learner_lesson_revision_schedule();

CREATE FUNCTION update_learner_lesson_revision_schedule()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE current_repetitions integer; current_interval integer; next_repetitions integer; next_interval integer; next_due timestamptz;
BEGIN
  INSERT INTO learner_lesson_revision_schedule(
    user_id,course_id,lesson_id,lesson_version_id,learning_direction,due_at
  ) VALUES (
    NEW.user_id,NEW.course_id,NEW.lesson_id,NEW.lesson_version_id,NEW.learning_direction,now()+interval '1 day'
  )
  ON CONFLICT(user_id,lesson_id,lesson_version_id,learning_direction) DO NOTHING;

  SELECT repetitions,interval_days INTO current_repetitions,current_interval
    FROM learner_lesson_revision_schedule
    WHERE user_id=NEW.user_id AND lesson_id=NEW.lesson_id
      AND lesson_version_id=NEW.lesson_version_id AND learning_direction=NEW.learning_direction
    FOR UPDATE;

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

CREATE TRIGGER learner_revision_attempt_schedule_update
  AFTER INSERT ON learner_revision_attempts
  FOR EACH ROW EXECUTE FUNCTION update_learner_lesson_revision_schedule();

CREATE FUNCTION enforce_learner_lesson_revision_direction()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE course_direction text; version_direction text; version_lesson uuid; lesson_course uuid;
BEGIN
  SELECT c.learning_direction,m.course_id INTO course_direction,lesson_course
    FROM courses c JOIN modules m ON m.course_id=c.id
    JOIN lessons l ON l.module_id=m.id
    WHERE c.id=NEW.course_id AND l.id=NEW.lesson_id;
  SELECT learning_direction,lesson_id INTO version_direction,version_lesson
    FROM lesson_versions WHERE id=NEW.lesson_version_id;
  IF course_direction IS DISTINCT FROM NEW.learning_direction
    OR lesson_course IS DISTINCT FROM NEW.course_id
    OR version_direction IS DISTINCT FROM NEW.learning_direction
    OR version_lesson IS DISTINCT FROM NEW.lesson_id THEN
    RAISE EXCEPTION 'Lesson revision schedule direction/course/version mismatch';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER learner_lesson_revision_direction_guard
  BEFORE INSERT OR UPDATE ON learner_lesson_revision_schedule
  FOR EACH ROW EXECUTE FUNCTION enforce_learner_lesson_revision_direction();

-- Existing learners may already have completed lessons before this migration.
-- Backfill only the exact version that is still published and eligible for practice.
INSERT INTO learner_lesson_revision_schedule(
  user_id,course_id,lesson_id,lesson_version_id,learning_direction,due_at
)
SELECT p.user_id,p.course_id,p.lesson_id,p.lesson_version_id,p.learning_direction,now()+interval '1 day'
FROM learner_lesson_progress p
JOIN courses c ON c.id=p.course_id AND c.status='published'
JOIN modules m ON m.course_id=c.id
JOIN lessons l ON l.id=p.lesson_id AND l.module_id=m.id AND l.status='published'
JOIN lesson_versions lv ON lv.id=p.lesson_version_id AND lv.lesson_id=l.id AND lv.status='published'
WHERE p.status='completed'
  AND l.current_published_version_id=p.lesson_version_id
  AND c.learning_direction=p.learning_direction
  AND lv.learning_direction=p.learning_direction
  AND (p.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')
ON CONFLICT(user_id,lesson_id,lesson_version_id,learning_direction) DO NOTHING;
