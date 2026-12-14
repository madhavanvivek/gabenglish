# Stage 1 lessons 33–35 recording preparation brief

**Status:** Production preparation only; recording is blocked pending editorial approval.  
**Source:** `content/editorial/stage-one-lessons-33-35-authoring-pack.json`  
**Audio state:** All three scripts remain `script_only`. No audio files, recording slots, QA approvals or learner playback entries are created by this brief.

## Recording inventory

Word counts below use whitespace-separated spoken tokens in the dialogue turns; speaker labels and comprehension questions are excluded. Runtime estimates are planning ranges, not measured audio durations. They allow a small pause between turns and sequence markers.

| Proposed lesson | Spoken words | Slow-clear target | Natural-paced target |
|---|---:|---:|---:|
| Ask about a course | 49 | 28–35 sec | 22–26 sec |
| Ask about an event | 64 | 36–43 sec | 28–32 sec |
| Explain a simple process | 45 | 26–32 sec | 20–24 sec |
| **Total** | **158** | **90–110 sec** | **70–82 sec** |

The figures are estimates based on approximately 100–120 words per minute for slow-clear delivery and 130–150 words per minute for natural-paced delivery, with brief turn pauses. Final durations must come from the recorded files and be measured during upload finalization.

## Session direction

### 33 — Ask about a course

- Two adult voices: learner and course coordinator.
- Friendly, clear Indian English; natural conversational intonation.
- Preserve the question-form contrast: “When does the course start?” versus “Could you tell me how I can register?”
- Check that “register” is intelligible and that “next Monday” is not changed into an invented calendar date.
- Keep “three days a week” clearly distinct from a course start date.

### 34 — Ask about an event

- Two adult voices: caller and event organiser.
- Keep the venue and nearby landmark distinct: town hall is the venue; public library is the landmark.
- Make the information contrast explicit: no ticket or entry fee is needed, but registration is required.
- The organiser must explicitly answer the ticket question before explaining the entry-fee and registration requirements.
- Read “six in the evening” naturally and consistently in both pace profiles.

### 35 — Explain a simple process

- Two adult voices: guide and listener.
- Calm instructional delivery with clear step boundaries.
- Leave short pauses after “First”, “Next” and “Finally”.
- Keep “tap the menu” and “choose Save” as two distinct actions.
- Do not add app sound effects, technical steps or additional safety instructions.

## File and recording conventions

1. Record two versions per script: `slow_clear` and `natural_paced`.
2. The spoken wording must be identical across both profiles; pace and pauses may differ.
3. Use clean, dry voice recordings first. No music, ambience, compression artifacts or sound effects in the initial release.
4. Use consistent microphone distance, room conditions and loudness across all scripts.
5. Keep each speaker's identity consistent within a script. Record speaker assignment in the production workflow before recording.
6. Preserve the approved script revision. Any wording change after editorial approval must return to script review before recording.
7. Final duration, file size, checksum and object metadata must be captured from the actual uploaded file; never estimate these values in the manifest.

## Release gates — do not bypass

- [ ] Kerala Malayalam editor approves the lesson and listening prompt language.
- [ ] English-language editor approves grammar, register and spoken wording.
- [ ] Learning designer approves the lesson progression and learner evidence.
- [ ] Listening assessment designer approves the listening questions and answer evidence.
- [ ] The script review register records named reviewers and timestamps.
- [ ] Recording readiness is generated from approved script reviews; do not hand-edit a slot to ready.
- [ ] Audio QA independently checks the recording against the approved script and all required technical checks.
- [ ] The release validator confirms provenance, checksum, duration and QA evidence before learner playback is enabled.

A passing CI run validates structure and safeguards. It is not a human editorial sign-off, recording, audio QA approval or permission to publish.
