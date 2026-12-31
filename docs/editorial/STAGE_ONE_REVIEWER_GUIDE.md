# Stage 1 editorial and listening review guide

Status: **Reviewer handoff draft — no content approved**

## Scope

This guide supports the human review of the Stage 1 Malayalam-to-English authoring set on the Stage 1 content branch.

| Review set | Items | Required review roles |
|---|---:|---|
| Core lessons | 39 | Kerala Malayalam editor; English language editor; learning designer |
| Listening scripts | 40 | Kerala Malayalam editor; English language editor; listening assessment designer; audio QA |
| Enrichment entries | 52 | Kerala Malayalam editor; English language editor; learning designer |

The enrichment batch 10 file contains 12 lesson-linked entries. The review register contains 52 enrichment entries across the complete Stage 1 set.

All items remain pending review. This guide does not assign reviewers, record decisions, change the review register, authorize learner import, or permit audio publication.

## Review sequence

1. **Freeze the review candidate.** Record the branch, commit SHA, file paths and versions being reviewed. Reviewers should not review a moving branch without recording the exact candidate SHA.
2. **Review core lesson language and teaching quality.** The Kerala Malayalam editor and English language editor review independently; the learning designer checks level, progression, practice design and assessment evidence.
3. **Review listening scripts.** Reviewers check each script against its linked lesson and verify that questions assess what the dialogue actually says. Audio QA remains a separate gate after an approved script is recorded.
4. **Review enrichment entries.** Check lesson alignment, language naturalness, target structures, independent practice and feedback guidance. Confirm that draft enrichment is not accidentally imported as learner content.
5. **Resolve requested changes.** Keep the item in `changes_requested` until the author updates it and the required reviewers re-check the changed material.
6. **Record decisions in the review register.** Each required role must have an identifiable reviewer, ISO-8601 review timestamp and concise notes. Only then may the item-level decision be updated under the register policy.
7. **Run the repository validation commands and exact-head CI.** Automated validation confirms schema and structural integrity; it does not replace human editorial or audio QA.

## Role-specific checklist

### Kerala Malayalam editor
- Confirm Malayalam explanations and instructions are idiomatic, clear and appropriate for the intended learner.
- Check that the Malayalam meaning accurately matches the English target and does not introduce extra assumptions.
- Flag unnatural literal translations, ambiguous wording, dialect-sensitive phrasing and register mismatches.
- Ensure feedback explanations are understandable and actionable.

### English language editor
- Check grammar, word order, articles, prepositions, tense/aspect, collocations and everyday naturalness.
- Confirm examples are suitable for beginner learners and use consistent Indian English where appropriate.
- Distinguish grammatical errors from valid but less natural alternatives.
- Verify that accepted answers preserve the intended meaning and that prompts do not force one unnecessarily narrow wording.

### Learning designer
- Confirm learning objectives, prerequisite progression and difficulty are appropriate for Stage 1.
- Check that guided practice scaffolds independent production rather than merely repeating examples.
- Verify answer keys and evidence criteria assess the stated objective.
- Check feedback is focused, constructive and supports a retry or transfer task.

### Listening assessment designer
- Confirm each comprehension question is answerable from the dialogue and measures the stated listening objective.
- Check distractors are plausible but unambiguous, and the correct option is uniquely supported.
- Ensure question difficulty and vocabulary are suitable for the linked lesson.
- Flag questions that test outside knowledge rather than listening comprehension.

### Audio QA
- Audio QA starts only after the script is approved and recorded in an authorized workflow.
- Verify pronunciation, intelligibility, pacing, speaker distinction, clipping, silence, noise and consistency with the approved script.
- Check both slow-clear and natural-paced profiles where supplied.
- Record the exact audio asset/build reviewed; do not approve a script-only placeholder as playable audio.

## Item-level review record

For every review decision, record:
- Exact item ID and content version.
- Exact candidate commit SHA.
- Reviewer identity and required role.
- Decision: pending, in review, changes requested, approved, or not applicable only where policy permits.
- ISO-8601 timestamp.
- Specific notes, including example text and suggested correction for each requested change.
- Re-review reference when a previously requested change is resolved.

Do not use a generic “looks good” note for a substantive approval. Approval should identify the scope reviewed and any accepted alternatives or known limitations.

## Release boundaries

- Keep all 39 lessons, 40 listening scripts and 52 enrichment entries out of learner-facing publication until their required reviews and repository gates are complete.
- Listening scripts marked `script_only` are not audio assets. Do not expose playback or claim audio QA until a recording exists and has been checked.
- Do not mark a review approved on behalf of an absent reviewer or infer approval from CI.
- Do not add reviewer names, timestamps or decisions until the actual reviewer supplies them.
- Physical Android voice acceptance is a separate release gate and is not satisfied by editorial review or CI.
- Merge, learner import, curriculum publication, production deployment and paid provider activation remain separate authorization decisions.

## Evidence and privacy

Use short text examples, item IDs, commit SHAs and redacted defect references. Do not attach learner personal data, access tokens, session cookies, raw audio or unnecessary transcript content to review evidence.
