# Stage 1 listening recording and audio QA specification

## Scope and current state

This specification covers the 33 Stage 1 listening scripts and their two planned playback profiles: `slow_clear` and `natural_paced`. The accompanying manifest contains 66 planned recording slots. Every slot is currently blocked pending editorial script approval. There are no recordings, no selected provider, and no learner playback assets.

## Recording gates

1. The English language editor and Kerala Malayalam editor approve the script and comprehension prompts.
2. The listening assessment designer confirms every question, answer key and evidence tag against the final spoken turns.
3. Confirm speaker assignments and pronunciation notes for the script.
4. Record both profiles from the exact approved wording. Do not add, omit or paraphrase dialogue.
5. Audio QA reviews each profile and confirms that both versions preserve the same words and meaning.
6. Only after QA approval may an audio file be considered for learner integration. Publication still requires separate explicit release approval.

Do not record a script with unresolved editorial changes. Do not mark audio QA complete before an actual recording has been inspected.

## Proposed technical master

These are proposed production targets, not an instruction to purchase or activate a provider:

- Master: mono PCM WAV, 48 kHz, 24-bit.
- Delivery candidate: AAC at 48 kHz; final bitrate and packaging must be confirmed with the mobile playback implementation.
- Integrated loudness target: -16 LUFS, tolerance ±1 LU.
- True peak ceiling: -1 dBTP.
- Keep a clean, unprocessed archival master. Apply only transparent editing and consistent mastering; do not use aggressive noise reduction or compression that harms speech clarity.
- No background music or environmental effects in the initial learning pack.

Confirm the targets against the chosen recording chain and playback pipeline before production. If any target changes, document the approved change rather than silently varying assets.

## Performance direction

- Use clear, natural, friendly everyday Indian English. Avoid exaggerated accents, caricature, or forced regional mannerisms.
- Keep speaker identity and vocal character consistent within a script. Reuse voices across scripts where practical to reduce unnecessary variation.
- Make role changes unmistakable through conversational delivery, not theatrical character acting.
- Pronounce contrastive information deliberately: numbers, prices, dates, times, left/right, near/next to, names, colours and sizes.
- Preserve natural connected speech in the natural-paced version; do not make it artificially fast.
- In slow-clear, reduce pace and increase articulation and pause clarity without changing any words, contractions, sequence or meaning.
- Leave enough space between turns for learners to segment the exchange. Do not insert long dead air.

## File naming and traceability

Use this convention:

`ge_stage1_<lesson-slug>_<script-slug>_<profile>_v<major>.<minor>.wav`

Use `slow_clear` or `natural_paced` for the profile. Keep the script ID, lesson ID, source pack version, approved script revision, speaker IDs, recorder, recording date, checksum and QA reviewer in the manifest or associated asset metadata. Never overwrite an approved recording; create a new version and retain the prior audit trail.

## Audio QA checklist

For each recording slot, verify:

1. The source script has editorial approval and the recording matches it word-for-word.
2. Every line is present, correctly ordered and assigned to the intended speaker.
3. Pronunciation is clear for the target learner and contrastive details are distinguishable.
4. Speech is intelligible on a typical phone speaker and headphones at a comfortable volume.
5. No clipping, clicks, pops, dropouts, abrupt edits, distracting room noise or distortion.
6. Leading and trailing silence are intentional; pauses do not obscure turn boundaries.
7. Loudness is consistent with the pack target and true peak remains within the agreed ceiling.
8. The slow-clear and natural-paced versions contain identical wording and preserve the same meaning.
9. The transcript and answer evidence still align with the recorded spoken turns.
10. The final file opens, decodes and plays completely on the supported mobile playback path.

Record reviewer identity, timestamp, findings and pass/fail for every check. Any failed check blocks the asset until corrected and re-reviewed.

## Manifest status definitions

- `blocked_pending_script_approval`: no recording may begin.
- `ready_to_record`: required script and assessment sign-offs are complete.
- `recorded_pending_qa`: a real audio file exists but is not learner eligible.
- `qa_changes_requested`: QA found a blocking issue.
- `qa_approved`: the actual recording passed every required QA check.
- `blocked`: an explicit blocker prevents further work.

The manifest must never contain a fabricated file path, checksum, duration, recorder or QA sign-off. Null means the evidence does not exist yet.

## Release restrictions

The manifest is a planning and audit artifact only. It does not authorize recording spend, vendor access, synthetic voice generation, learner playback, content import, merge or production deployment. Keep the listening pack script-only until the relevant approvals and explicit release decision are complete.
