# Stage 1 listening assessment integration contract

## Purpose and release boundary

This contract defines the learner flow for the 40 authoring-only Stage 1 listening scripts in `content/seed/stage-one-listening-script-pack.json`, covering all 39 Stage 1 lessons (with two script variants for train-ticket-and-platform). It does not approve those scripts, create audio, publish lessons, or make listening results count toward Stage 1 progression.

A listening activity may enter a learner lesson only after its recording, transcript, Malayalam prompts, answer keys and audio QA have been approved. Never use a placeholder URL or a sample CDN URL in seed content.

## Activity-to-exercise relationship

- Keep one stable listening activity ID per recording.
- Represent each comprehension check as a normal authored `exercise` block with its own stable exercise ID, options and server-side correct option.
- Add an explicit `listening_activity_id` association to each comprehension exercise in the authoring model. Validate that the referenced listening activity exists in the same lesson and that exercise IDs are unique.
- Keep the transcript and answer keys in authoring-only content. The learner projection may contain only the listening ID, title, instruction, approved HTTPS audio URL, transcript policy, and learner-visible exercise prompts/options.
- Do not send correct option IDs, dialogue turns, transcript, speaker notes, or production notes in the initial lesson response.

## Attempt and transcript behaviour

1. The learner starts the listening activity. The mobile app requires one complete playback before enabling the first comprehension response; this is a local learner-experience gate, not a server-verifiable proof of listening. Playback completion is not currently persisted as a server activity attempt.
2. The learner submits each comprehension response to the existing authenticated, server-graded exercise-attempt route. The server validates the published lesson version, exercise association, option ID and answer key, then persists the attempt. The server does not currently enforce the one-playback prerequisite, so clients must not describe that prerequisite as tamper-proof or use it as formal assessment evidence.
3. A first submitted response—correct or incorrect—unlocks transcript access for that learner and that exact listening activity/lesson version. Merely opening or playing the audio does not unlock it.
4. Transcript access must be checked server-side against the authenticated learner and a persisted attempt for the same listening activity and published lesson version. Never trust a client flag such as `has_attempted`.
5. Return only the transcript after the gate is satisfied. Do not return answer keys, private feedback notes, speaker notes or other authoring metadata.
6. Preserve first-pass and replay attempts as separate records. Do not overwrite the first attempt when the learner retries after replay.
7. If the lesson version changes, prior attempts must not unlock the transcript for the new version.

## Assessment and progression boundaries

- Comprehension checks are practice and feedback. A correct multiple-choice response is not proof of speaking ability.
- The existing Stage 1 assessment model requires listening evidence to use an audio or live-observation response mode; text-only lesson quiz attempts must not be inserted as formal listening evidence.
- Do not add `listening_comprehension` to the lesson exercise's Stage 1 evidence domain enum merely to record quiz correctness. Keep quiz attempt analytics separate from educator-reviewed assessment evidence.
- No listening score may automatically complete a lesson, pass a stage, or advance a learner. Existing educator review and progression safeguards remain authoritative.

## Required automated coverage

- Learner projection includes the approved audio URL and learner-visible questions but strips transcript, correct option IDs, answer keys and authoring notes.
- Invalid or non-HTTPS audio URLs are rejected.
- The exercise attempt route rejects an exercise that is not associated with the requested listening activity.
- Mobile requires one complete playback before the first comprehension response; tests cover the local gate and saved-attempt retry path. This is a client-side UX rule until a privacy-reviewed, server-persisted playback event is designed and implemented.
- Correct and incorrect first attempts are both persisted and both unlock transcript access.
- An authenticated learner without an attempt receives no transcript; another learner cannot use the first learner's attempt.
- An attempt against an older lesson version does not unlock a newer version's transcript.
- Replay attempts remain separately visible in attempt history and do not overwrite the first attempt.
- Quiz attempts do not create formal Stage 1 listening evidence and never trigger automatic progression.

## Implementation order

1. Extend the authoring schema and validator with the listening-to-exercise association.
2. If server-enforced playback evidence is later required, design a privacy-reviewed playback event with replay/idempotency semantics before adding a server gate; do not treat client-reported completion as trusted evidence.
2. Extend the learner projection and authenticated lesson response to expose only learner-safe activity metadata and questions.
3. Add the attempt-aware transcript endpoint with learner, lesson-version and activity ownership checks.
4. Add API integration tests for attempt persistence, transcript gating, version isolation and answer-key secrecy.
5. Add mobile question, result, replay and transcript-reveal states; preserve the existing natural/slow playback-rate controls.
6. Import only educator-approved recorded assets, then run curriculum validation and full API/mobile CI.

Until these steps and the editorial/audio release gate pass, the listening pack remains draft-only and is not a learner-ready feature.

## Backend transcript gate implementation

The API now exposes the authenticated endpoint:

`GET /api/v1/learning/lessons/:id/listening/:activityId/transcript`

The endpoint resolves only the current published, educator-approved lesson version for the learner's selected direction. It checks prerequisites, finds the authoring listening block and its associated exercise IDs (`listening_activity_id`), then checks for a persisted attempt belonging to the same learner, lesson, version and direction. Without a matching attempt it returns `LISTENING_TRANSCRIPT_LOCKED`; after an attempt it returns only the transcript and stable activity/version identifiers.

The learner lesson projection continues to strip the transcript. The API integration suite now covers the locked-before-attempt and unlocked-after-submission path. The listening pack currently contains 40 authoring-only scripts. Their learner-facing exercise associations and approved recordings are not yet integrated; all scripts remain draft-only until editorial, audio-QA and publication gates are satisfied.
