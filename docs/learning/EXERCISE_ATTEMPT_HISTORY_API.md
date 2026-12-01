# Learner exercise attempt history API

## Endpoint

`GET /api/v1/learning/exercise-attempts`

Requires a verified learner account and an active Gabenglish subscription. The endpoint returns only the authenticated learner's own exercise attempts in their currently selected learning direction.

## Query parameters

| Parameter | Required | Rules |
|---|---|---|
| `limit` | No | Whole number from 1 to 50; defaults to 20 |
| `exercise_id` | No | Exact authored exercise ID, 1–64 letters, digits, underscores or hyphens |

Unknown parameters, repeated/non-string values, malformed IDs and out-of-range limits return `400 VALIDATION_ERROR`.

## Response

The response includes `learning_direction`, `total_count` and `items`. Each item contains:

- `lesson_id`, `lesson_title`, `exercise_id`
- `response`, `is_correct`, `feedback`
- `learner_stage`, `skill_key`
- `attempted_at`

The endpoint currently returns the most recent matching attempts, newest first. `total_count` is the total number of matching attempts, not the number returned after applying the limit.

## Visibility and interpretation

- Attempts are scoped to the signed-in learner and selected learning direction.
- Only the current published lesson version is eligible.
- The exercise must still exist in that published version; attempts for removed exercises are hidden.
- Malayalam-to-English and English-to-Malayalam publication approval rules are respected.
- Exercise history is feedback for learning continuity. It is not a proficiency certificate or a validated measure of spoken fluency.

## Example

```http
GET /api/v1/learning/exercise-attempts?limit=20&exercise_id=ordering_01
Authorization: Bearer <learner-access-token>
```
