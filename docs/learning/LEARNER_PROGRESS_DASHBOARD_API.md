# Learner progress dashboard API

## Endpoint

`GET /api/v1/learning/progress-dashboard`

Requires a verified learner account and active subscription. The dashboard is scoped to the authenticated learner and their selected learning direction.

## Response sections

- `stage`: current learning-path stage, or `null` if no stage is assigned.
- `exercise_activity`: the last seven calendar days, including zero-activity days. Each daily row contains date, attempts, correct answers and percentage accuracy.
- `skill_progress`: latest attempt per current published exercise, grouped by skill. Includes evidence count, correct count, accuracy, evidence status and last attempt time.
- `vocabulary_progress`: total, reviewed, mastered-by-schedule, developing, due and last-reviewed counts.

## Evidence policy

- Exercise attempts must belong to the learner and selected learning direction.
- Only attempts for the current published lesson version and exercises still present in that version are included.
- Each exercise contributes only its latest attempt to skill-level evidence, avoiding repeated retries inflating the evidence count.
- Skill labels are withheld until five distinct exercises have evidence. At least 80% is labelled strong; at most 50% is labelled needs practice; other evidence is developing.
- Vocabulary mastery is a spaced-repetition schedule signal, not a fluency score.
- The dashboard is a learning aid, not a CEFR assessment, proficiency certificate or verified measure of spoken fluency.

## Performance and scope

The API fetches stage, seven-day activity, skill evidence and vocabulary progress concurrently. It does not mutate learner progress or trigger stage promotion.
