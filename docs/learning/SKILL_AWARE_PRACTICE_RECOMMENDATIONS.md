# Skill-aware lesson practice recommendations

The learner recommendation endpoint is:

`GET /api/v1/learning/recommendation`

It retains the existing `recommendation` field for the next lesson and adds an independent nullable `skill_practice` field.

## Evidence policy

A skill is eligible for a focused practice suggestion only when all of the following hold:

- At least five distinct exercises have a latest recorded attempt.
- The latest attempt per lesson/exercise is used, so retries do not inflate the evidence count.
- Accuracy across those latest attempts is 50% or lower.
- Attempts belong to the learner's current learning direction and current published lesson versions.
- For English-to-Malayalam content, the current published version must have educator approval.

When more than one skill qualifies, the lowest accuracy is considered first. A tie is broken by the larger evidence count and then the stable skill key. A skill is skipped if no unfinished, published lesson contains an exercise for that skill and the learner's selected stage.

## Response addition

When a matching lesson exists:

```json
{
  "skill_practice": {
    "skillKey": "grammar",
    "exerciseCount": 6,
    "accuracy": 33.3,
    "lesson": {
      "lessonId": "lesson-uuid",
      "courseId": "course-uuid",
      "title": "Everyday sentences",
      "slug": "everyday-sentences",
      "moduleTitle": "Everyday English",
      "reason": "next_in_sequence",
      "progressPercent": 0,
      "stage": 2
    }
  }
}
```

If evidence is insufficient or no eligible lesson matches, `skill_practice` is `null`. The client must not infer a weakness from missing evidence.

## Interpretation

This is a curriculum navigation and practice hint, not an English proficiency score, diagnosis, certificate or guarantee of improvement. The learner's existing stage selection and ordinary next-lesson recommendation remain unchanged.
