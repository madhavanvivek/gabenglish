# Stage 1 editorial review handoff

The Stage 1 review packet tools prepare role-specific material for human review. They do not approve lessons, publish content, change audio status, or alter learner visibility.

## Generate lesson bundles

Run from the repository root:

```bash
pnpm stage1:review-bundle -- --kind lesson --role kerala_malayalam_editor --out /tmp/stage1-lessons-malayalam.md
pnpm stage1:review-bundle -- --kind lesson --role english_language_editor --out /tmp/stage1-lessons-english.md
pnpm stage1:review-bundle -- --kind lesson --role learning_designer --out /tmp/stage1-lessons-design.md
```

Each bundle contains all 32 core Stage 1 lesson packets, an index, current item/role review status, and the role-specific checklist.

## Generate listening-script bundles

```bash
pnpm stage1:review-bundle -- --kind listening_script --role kerala_malayalam_editor --out /tmp/stage1-listening-malayalam.md
pnpm stage1:review-bundle -- --kind listening_script --role english_language_editor --out /tmp/stage1-listening-english.md
pnpm stage1:review-bundle -- --kind listening_script --role listening_assessment_designer --out /tmp/stage1-listening-assessment.md
pnpm stage1:review-bundle -- --kind listening_script --role audio_qa --out /tmp/stage1-listening-audio-qa.md
```

Each bundle contains all 33 listening-script packets. The `audio_qa` role is specifically for checking the slow-clear and natural-paced recordings against the approved script, including exact wording, speaker turns, intelligibility, pronunciation, pacing, clipping, noise, playback and recorded evidence.

## Review and record decisions

1. Assign each bundle to the named reviewer role. Reviewers must assess the source item, not only the generated packet.
2. Record the three editorial sign-offs with `pnpm stage1:record-review`. This command is only for `kerala_malayalam_editor`, `english_language_editor`, and `listening_assessment_designer`; it deliberately does not record audio QA decisions.
3. After all three editorial roles approve a listening script, register each real recording with the dedicated command below. It hashes the supplied local source file and stores a durable HTTPS/S3/GS asset reference plus duration and recording provenance. The source file is never copied into the repository. The command does not create or generate audio.
   ```bash
   pnpm stage1:register-recording -- --script-id ml-en.stage1.listen.shop-purchase --profile slow_clear --audio-file https://YOUR-ASSET-HOST/path/slow-clear.wav --source-file /path/to/slow-clear.wav --duration-ms 42000 --recorded-by "RECORDER NAME"
   pnpm stage1:register-recording -- --script-id ml-en.stage1.listen.shop-purchase --profile natural_paced --audio-file https://YOUR-ASSET-HOST/path/natural-paced.wav --source-file /path/to/natural-paced.wav --duration-ms 31000 --recorded-by "RECORDER NAME"
   ```
   The source file must exist and be non-empty; its SHA-256 is computed locally. **Upload those exact source bytes to the object-storage asset reference before registration** and retain the original file as the checksum evidence. Registration does not fetch the remote HTTPS/S3/GS object or verify that its contents match the locally computed checksum; that remote-object integrity check remains an operational responsibility. Use a durable object URL without embedded credentials, signed query parameters, or fragments. The script must have its three editorial approvals before registration. Run with `--dry-run` to preview the computed checksum and metadata. Registration sets `recorded_pending_qa`; it does not approve QA or enable learner playback.
4. Record audio QA separately for each profile with the dedicated command. For example:
   ```bash
   pnpm stage1:record-audio-qa -- --script-id ml-en.stage1.listen.shop-purchase --profile slow_clear --status in_progress --reviewer "REVIEWER NAME"
   pnpm stage1:record-audio-qa -- --script-id ml-en.stage1.listen.shop-purchase --profile slow_clear --status approved --reviewer "REVIEWER NAME" --check script_approved=passed --check speaker_assignment_confirmed=passed --check wording_matches_approved_script=passed --check pronunciation_checked=passed --check intelligibility_phone_speaker=passed --check intelligibility_headphones=passed --check no_clipping_or_distortion=passed --check noise_floor_acceptable=passed --check leading_trailing_silence_checked=passed --check loudness_consistent=passed --check playback_profile_verified=passed --check transcript_timing_verified=passed
   pnpm stage1:record-audio-qa -- --script-id ml-en.stage1.listen.shop-purchase --profile natural_paced --status approved --reviewer "REVIEWER NAME" --check script_approved=passed --check speaker_assignment_confirmed=passed --check wording_matches_approved_script=passed --check pronunciation_checked=passed --check intelligibility_phone_speaker=passed --check intelligibility_headphones=passed --check no_clipping_or_distortion=passed --check noise_floor_acceptable=passed --check leading_trailing_silence_checked=passed --check loudness_consistent=passed --check playback_profile_verified=passed --check transcript_timing_verified=passed
   ```
   The QA recorder updates the selected profile and the separate `audio_qa` reviewer status. The role becomes approved only when both profiles are approved. Use `changes_requested` with a failed `--check` and specific `--notes` when a recording needs another take. Add `--dry-run` to preview both register and manifest changes without writing them.
5. Run `pnpm validate:stage1-review` after recording decisions. The validator independently checks editorial sign-offs, recording provenance, reviewer identity, timestamps, and all required QA checks.

 
## Learner playback integration

The learner lesson schema supports either the legacy single `audio_url` field or a pair of independently recorded profile URLs. For Stage 1, use the pair only after the script has all three editorial approvals and both recording slots have passed audio QA:

```json
{
  "type": "listening",
  "id": "listen-shop-purchase",
  "title": "Buying a notebook",
  "instruction": "Listen first, then answer the question.",
  "audio_profiles": {
    "slow_clear": "https://YOUR-ASSET-HOST/path/slow-clear.wav",
    "natural_paced": "https://YOUR-ASSET-HOST/path/natural-paced.wav"
  },
  "transcript_policy": "hide_until_first_attempt"
}
```

The two profile URLs must be distinct durable HTTPS object URLs without credentials, signed query parameters or fragments. The learner player selects the matching recording; it does not simulate the slow-clear take by changing the natural-paced recording's playback rate. The legacy `audio_url` field remains supported only for older single-asset lessons. Do not populate either field with placeholders, preview links or unapproved recordings. Learner visibility still requires the separate reviewed lesson-version import and publication gates.

 
## Stage 1 teaching-goal completeness

All 32 core Stage 1 lesson records now contain a concise learner-facing teaching goal aligned with the lesson summary and existing examples. The curriculum validator enforces this field for every Stage 1 lesson so future edits cannot silently reintroduce missing goals. These additions remain draft authoring content and do not constitute editorial approval.

## Generate the learner playback allowlist

Run `pnpm stage1:build-playback-map` to inspect which listening scripts are eligible for learner playback. The command reads the core lesson pack, listening script pack, editorial review register and recording manifest. It writes a read-only allowlist to stdout; it does not modify review decisions, seed content, learner records or publication state.

A script is included only when its linked lesson has all three editorial approvals, the listening script has its three editorial approvals plus audio-QA approval, and both distinct slow-clear/natural-paced recordings have valid durable HTTPS object URLs, checksums, duration, recorder and QA provenance, and all required QA checks passed. The release-policy switches must also remain enabled. Temporary URLs, incomplete metadata, one-profile-only recordings and failed/pending QA keep the script blocked.

To save the current allowlist to a new file, use:

```bash
pnpm stage1:build-playback-map -- --output /tmp/stage1-listening-playback-map.json
```

Add `--require-all` when a release process must fail unless every listening script is eligible. This generated map is an integration input for a later reviewed learner-content import; it is not itself a publication or deployment command.

Bundle generation is read-only with respect to the review register. It reports the status it finds; it never changes it. Editorial approval, publication and production deployment remain separate gates.
