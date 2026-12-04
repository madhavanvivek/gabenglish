# Spaced repetition schedule

## Purpose

Gabenglish should help learners remember words and sentence patterns through short, timely retrieval sessions. This policy is the scheduling foundation; it does not itself persist cards or expose a learner API.

## Review grades

| Grade | Meaning | Next review |
|---|---|---|
| 0 | Incorrect / could not recall | 10 minutes |
| 1 | Difficult recall | 1 day |
| 2 | Correct recall | 1, 3, then progressively spaced days |
| 3 | Easy recall | 2, 5, then progressively spaced days |

The successful-recall interval is multiplied by 2.2 for grade 2 or 2.8 for grade 3. Intervals are capped at 60 and 90 days respectively. Incorrect and difficult answers reset the successful-recall streak.

## Learner experience rules

- Keep each review short and focused on active recall, not passive rereading.
- Show the Malayalam cue or meaning first when practising Malayalam-to-English.
- Ask the learner to produce the English word or phrase before revealing the answer.
- Treat a wrong answer as a learning opportunity; do not use punitive language.
- Allow the learner to hear a reviewed pronunciation model when audio is available.
- Never infer a learner's CEFR level or promote a learner to another stage from review volume.

## Implementation boundary

The scheduler is a deterministic, pure function with unit tests. A later integration must persist per-learner, per-card review state, use server timestamps, make attempts idempotent where appropriate, and expose a due-review API before the mobile app can present a real review queue. No production scheduling or persistence is claimed by this change.
