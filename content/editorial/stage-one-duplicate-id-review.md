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

## Safe reconciliation procedure

1. A Kerala Malayalam editor checks that each Malayalam prompt and explanation is natural, unambiguous, and appropriate for a beginner.
2. An English-language editor verifies grammar, register, countability, and acceptable alternative answers.
3. A learning designer checks that each task elicits the intended evidence without showing a model answer too early.
4. The reviewers agree on one canonical enrichment per lesson ID. Preserve both original batch files as an audit trail; record the selected source and any merged changes in the canonical revision.
5. Update the editorial review register and run `pnpm validate:curriculum`.
6. Do not import these drafts into the learner curriculum until the required editorial approvals and schema integration are complete.

## Current decision

No canonical version has been selected. Both batch versions remain unchanged. The validator's duplicate warnings are intentional and must not be suppressed by renaming lesson IDs or deleting a source batch.
