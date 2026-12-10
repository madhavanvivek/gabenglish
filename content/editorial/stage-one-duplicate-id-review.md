# Stage 1 duplicate lesson ID review

Status: **editorial decision required**  
Scope: enrichment batches 01 and 02  
Learner import: **blocked** until the canonical lesson enrichment is selected and the editorial review gates are satisfied.

## Why this review exists

The curriculum validator now scans enrichment batches 02–11 and reports repeated lesson IDs across batches as warnings. It does not discard either version, merge content automatically, or choose a canonical version.

Three lesson IDs appear in both batch 01 and batch 02:

| Lesson ID | Batch 01 emphasis | Batch 02 emphasis | Review recommendation |
|---|---|---|---|
| `ml-en.stage1.simple-questions` | Asking where a colleague works, asking how a friend is, and asking a price. Practice focuses on workplace location and basic question forms. | Broader location questions, temporary accommodation alternatives, wellbeing, and price questions; adds explicit contrast between do-support and be-questions. | Retain the batch 02 distinction between permanent and temporary situations, while preserving batch 01's workplace-location context. English editor should verify the grammar contrasts and examples. |
| `ml-en.stage1.polite-requests` | Three practical requests: slow down, repeat a point, and allow a minute to think. Emphasises accepting natural request alternatives and avoiding over-correction. | Requests to slow down, repeat, and wait; adds explicit base-verb practice after *could* and register guidance. | Combine the clearer base-verb teaching from batch 02 with batch 01's broader acceptance of natural alternatives and time-request correction. |
| `ml-en.stage1.food-and-drinks` | Preference, polite order, and food habit; distinguishes preference/request/habit and avoids judging dietary choices. | Preference, order, and negative habit; adds countability guidance for *water* and a more explicit *don't + base verb* correction. | Preserve batch 01's learner-sensitive feedback policy and add batch 02's countability and negative-verb explanations after English-editor review. |

## Enrichment inventory snapshot

A repository audit of the 11 enrichment files found:

- **38 authored enrichment entries**
- **35 unique lesson IDs**
- **Three repeated IDs**, all confined to batches 01 and 02
- **Three proposed lesson IDs** in batch 11 are not yet present in the 32-lesson Stage 1 seed
- **All 11 batches remain draft**, with editorial review marked pending

| Batch | Entries | Editorial status |
|---|---:|---|
| 01 | 6 | Draft / pending |
| 02 | 3 | Draft / pending |
| 03 | 3 | Draft / pending |
| 04 | 3 | Draft / pending |
| 05 | 3 | Draft / pending |
| 06 | 3 | Draft / pending |
| 07 | 3 | Draft / pending |
| 08 | 3 | Draft / pending |
| 09 | 3 | Draft / pending |
| 10 | 5 | Draft / pending |
| 11 | 3 | Draft / pending |

## Automated verification

The duplicate tracker was corrected to include batch 01 before scanning batches 02–11. CI confirms the three expected cross-batch warnings, with **zero curriculum validation errors**. A second audit found that batch 11 contains three IDs that do not exist in the current 32-lesson Stage 1 seed. These are treated as new lesson proposals—not as valid enrichments of existing lessons—and are now explicitly warned about by the validator. They require seed lesson authoring and review-register coverage before integration.

The validator also checks task-type identifiers, non-empty constraints, unique evidence tags, unique learner-error patterns, and non-empty spaced-review success criteria consistently across the enrichment batches.

The CI run is a structural validation only. It does not constitute Malayalam editorial approval, English-language sign-off, learning-design approval, or authorization to import the draft content.

## Safe reconciliation procedure

1. A Kerala Malayalam editor checks that each Malayalam prompt and explanation is natural, unambiguous, and appropriate for a beginner.
2. An English-language editor verifies grammar, register, countability, and acceptable alternative answers.
3. A learning designer checks that each task elicits the intended evidence without showing a model answer too early.
4. The reviewers agree on one canonical enrichment per lesson ID. Preserve both original batch files as an audit trail; record the selected source and any merged changes in the canonical revision.
5. Update the editorial review register and run `pnpm validate:curriculum`.
6. Do not import these drafts into the learner curriculum until the required editorial approvals and schema integration are complete.

## Batch 11: new lesson proposals

These entries are not yet backed by lesson records in `content/seed/ml-en-stage1-starter-pack.json`:

- `ml-en.stage1.ask-about-a-course`
- `ml-en.stage1.ask-about-an-event`
- `ml-en.stage1.explain-a-simple-process`

They should remain authoring proposals. Before they can become learner-facing lessons, create and review the base lesson records, add appropriate prerequisites and listening-script coverage, and extend the editorial review register. Do not silently add them to the existing seed or treat the enrichment file as the lesson itself.

## Current decision

No canonical version has been selected. Both batch versions remain unchanged. The validator's duplicate warnings are intentional and must not be suppressed by renaming lesson IDs or deleting a source batch.
