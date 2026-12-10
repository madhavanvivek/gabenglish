# Stage 1 enrichment reconciliation and listening coverage audit

**Branch:** `feature/stage1-listening-script-review`  
**Audit basis:** enrichment batches 01 and 02, the 32-lesson Stage 1 seed, the 33-script listening pack, and the Stage 1 review register.  
**Disposition:** editorial recommendations only. No learner seed, enrichment source, review decision, or audio-release status was changed.

## 1. Duplicate enrichment IDs: batches 01 and 02

Three lesson IDs appear in both batches. The records are not byte-for-byte duplicates; they contain overlapping practice goals and complementary teaching details. Keep both source entries intact until the editorial reviewers choose a canonical merged version.

### `ml-en.stage1.simple-questions`

- **Shared learning intent:** ask about a person's location, wellbeing, and an item's price.
- **Batch 01 strengths:** asks where someone works; its error set covers missing do-support, missing `is` in a price question, and incorrectly combining `are` with a simple-present main verb. The spaced review includes location, wellbeing, and price in a community-event/shop context.
- **Batch 02 strengths:** focuses on home location and explicitly distinguishes permanent `Where do you live?` from temporary `Where are you staying?`. It adds a useful contrast between `do` and `are + -ing`, and a word-order example for `How much is this?`.
- **Recommendation:** retain the permanent/temporary accommodation distinction from batch 02 and the workplace question from batch 01. Ensure the final practice still elicits a wellbeing question and a price question. Avoid treating either natural alternative as universally wrong; context determines the best form.

### `ml-en.stage1.polite-requests`

- **Shared learning intent:** ask someone to slow down, repeat information, and allow a short pause.
- **Batch 01 strengths:** explicitly elicits all three communicative functions and includes a useful `a little time` / `a minute` correction.
- **Batch 02 strengths:** adds the distinct error `Could you repeating ...?`, makes the modal + base-verb rule explicit, and includes a direct `Please + base verb` alternative.
- **Recommendation:** combine the non-overlapping error patterns from both batches, but keep the learner task short. Preserve the register guidance: `Can you ...?` and `Could you ...?` can both be appropriate, depending on context.

### `ml-en.stage1.food-and-drinks`

- **Shared learning intent:** express a preference, make a polite order, and describe a regular food habit.
- **Batch 01 strengths:** distinguishes preference, request, and habit; explains `would like to + verb` versus `would like + noun`; explicitly says not to judge or assume a learner's dietary preference.
- **Batch 02 strengths:** adds the countability explanation for `water` (`some water` / `a bottle of water`) and more explicit guidance for countable serving/container phrases.
- **Recommendation:** retain batch 01's non-judgemental feedback policy and verb-pattern contrast, and batch 02's countability explanation. Keep the examples culturally neutral and allow learners to use their own food preferences.

## 2. Stage 1 lesson-to-listening coverage

The current seed and listening pack have complete ID-level coverage:

| Check | Result |
|---|---:|
| Stage 1 seed lessons | 32 |
| Listening scripts | 33 |
| Lessons with at least one linked script | 32 / 32 |
| Listening scripts linked to a seed lesson | 33 / 33 |
| Lesson review-register entries | 32 / 32 |
| Listening review-register entries | 33 / 33 |
| Missing lesson review entries | 0 |
| Missing listening review entries | 0 |
| Orphan listening scripts | 0 |

The 33rd script is an additional listening scenario for the train-ticket/platform lesson, which has two linked scripts. Every other Stage 1 lesson has one linked script.

## 3. Editorial and release gate

Coverage is structurally complete, but it is not equivalent to editorial approval or audio readiness. The review register currently contains pending review entries. Keep all enrichment batches in draft and excluded from learner import until the required reviewers complete their sign-offs, the duplicate content is reconciled, and the schema/import path explicitly integrates approved fields.

The listening pack's scripts are authored scripts, not evidence of recorded or approved learner audio. Preserve the separate recording, audio QA, and release-eligibility gates.

## 4. Recommended next actions

1. Ask the English educator, Kerala Malayalam editor, and learning designer to resolve the three duplicate IDs using the recommendations above.
2. Record the editorial decisions in the review process; do not infer or pre-fill approvals.
3. After approval, create a single canonical enrichment record per lesson and add validator coverage for the merged content.
4. Continue recording and audio QA independently; do not enable learner playback merely because script coverage is complete.
5. Keep the three unseeded batch 11 entries as lesson proposals until their seed lesson records, prerequisites, listening scripts, and review-register entries are authored and reviewed.
