# Spaced repetition schedule

## Purpose

Gabenglish helps learners remember words and sentence patterns through short, timely retrieval sessions. The API now uses one deterministic scheduling policy for saved vocabulary reviews.

## Review grades

| Grade | Meaning | Next review |
|---|---|---|
| 0 — Again | Incorrect / could not recall | 10 minutes |
| 1 — Hard | Difficult recall | 1 day |
| 2 — Good | Correct recall | 1, 3, then progressively spaced days |
| 3 — Easy | Easy recall | 2, 5, then progressively spaced days |

The successful-recall interval is multiplied by 2.2 for Good or 2.8 for Easy. Intervals are capped at 60 and 90 days respectively. Again and Hard reset the successful-recall streak. Ease-factor and lapse history remain stored for learner analytics and continuity.

## API integration

- `POST /api/v1/vocabulary/:id/review` maps the learner's Again / Hard / Good / Easy rating to the shared scheduler.
- The vocabulary item update and review-history insert run in one database transaction.
- The due timestamp is calculated from the database review timestamp and persisted with the next interval.
- `GET /api/v1/vocabulary/review` returns due saved items; `GET /api/v1/vocabulary/review/priority` provides coaching priority based on learner ratings and review timing.
- `GET /api/v1/vocabulary/stats` and `GET /api/v1/vocabulary/retention` provide review activity and cautious recall signals.

## Learner experience rules

- Keep each review short and focused on active recall, not passive rereading.
- Show the Malayalam cue or meaning first when practising Malayalam-to-English.
- Ask the learner to produce the English word or phrase before revealing the answer.
- Treat a wrong answer as a learning opportunity; do not use punitive language.
- Allow the learner to hear a reviewed pronunciation model when audio is available.
- Retention signals are based on learner self-ratings and review timing; they are not proof of mastery.
- Never infer a learner's CEFR level or promote a learner to another stage from review volume.

## Remaining work

The API persistence and scheduling path are implemented. The next integration is the Android learner experience: due-review queue, reveal/answer interaction, rating controls, progress feedback, and Gabroo coaching. End-to-end device testing is still required before release.
