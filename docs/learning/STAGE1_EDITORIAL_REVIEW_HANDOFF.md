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
2. Record a role's progress or decision with the review recorder, using the actual reviewer identity and notes:
   ```bash
   pnpm stage1:record-review -- --kind listening_script --id ml-en.stage1.listen.shop-purchase --role audio_qa --status in_review --reviewer "REVIEWER NAME"
   ```
3. Use `changes_requested` with specific notes when an item needs correction. Use `approved` only after that reviewer has completed the role's checks and supplied the required evidence.
4. Treat `audio_qa` as a separate post-recording reviewer role, not as a substitute for the three script-editorial sign-offs. The audio QA role may enter review only after both playback profiles have real audio files; it may be approved only after both profiles pass the manifest QA checks with recording and reviewer evidence. Do not infer audio approval from a script review. The current script-only assets still need both recording profiles and audio QA evidence before release.

Bundle generation is read-only with respect to the review register. It reports the status it finds; it never changes it. Editorial approval, publication and production deployment remain separate gates.
