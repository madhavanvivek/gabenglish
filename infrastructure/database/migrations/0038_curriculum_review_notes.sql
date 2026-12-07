-- Preserve educator notes on each immutable lesson version review.
ALTER TABLE lesson_versions
  ADD COLUMN educator_review_notes text
    CHECK (educator_review_notes IS NULL OR length(educator_review_notes) <= 2000);

CREATE INDEX lesson_versions_curriculum_review_queue_idx
  ON lesson_versions(educator_review_status, created_at, lesson_id)
  WHERE status='draft';
