# Stage 1 enrichment duplicate reconciliation

**Status:** Editorial decision required  
**Scope:** Duplicate lesson IDs found by `scripts/validate-curriculum.mjs` across authoring-only enrichment batches 01 and 02.  
**Release policy:** Both batches remain draft and blocked from learner import. This report does not approve, merge, discard, or publish either version.

## Findings

The curriculum validator currently reports three cross-batch duplicate IDs:

| Lesson ID | Batch 01 | Batch 02 | Editorial distinction to review |
|---|---|---|---|
| `ml-en.stage1.simple-questions` | Practice asks about workplace location, wellbeing, and an item's price. Feedback distinguishes `Do you live...` from temporary `Are you living...`; price correction uses `How much is this pen?`. | Practice asks about home, wellbeing, and price. Feedback explicitly accepts `Where are you staying?` for temporary accommodation and contrasts it with `Where do you live?`. | Decide whether to retain both contexts as complementary practice or create one consolidated task. Check that the question-word/auxiliary progression matches the approved lesson. |
| `ml-en.stage1.polite-requests` | Three requests: slow down, repeat one point, and allow a minute to think. Common errors cover modal base form, `Please you...`, and `a little time`. | Three requests in a noisy setting: slow down, repeat, and ask for a minute. Common errors distinguish base verb from `-ing` after `could`; spaced review asks for a second valid request form. | Decide whether the expanded modal-verb error coverage and alternative request practice should be combined. Preserve natural register distinctions. |
| `ml-en.stage1.food-and-drinks` | Preference, polite order, and a usual negative food habit. Common errors cover `I am like...`, `would like to drink...`, and `don't eats...`. | Same broad learning goals, with additional countability guidance for `water` (`some water` / `a bottle of water`) and explicit `I'd like...` acceptance. | Decide whether countable/uncountable noun guidance belongs in this lesson or a separate vocabulary extension. Keep preference, order, and habit meanings distinct. |

## Required editorial decisions

For each lesson ID, the Kerala Malayalam editor, English language editor, and learning designer should record one of these decisions in the approved review workflow:

1. **Keep batch 01** — with a short rationale and any specific corrections.
2. **Keep batch 02** — with a short rationale and any specific corrections.
3. **Consolidate** — identify exact fields/activities to retain from each batch and assign one reviewed content version.
4. **Keep as complementary activities** — only if the curriculum schema supports multiple enrichment activities for one lesson without duplicate lesson records.

Do not infer a decision from CI, file order, or the more recent batch number. Do not copy both records into the learner curriculum under the same lesson ID.

## Approval and import gates

- All three duplicate IDs remain unresolved until explicit editorial decisions are recorded.
- Malayalam wording must be checked for natural Kerala usage by the Kerala Malayalam editor.
- English corrections and alternatives must be checked by the English language editor.
- Practice scope, sequencing, and learning evidence must be checked by the learning designer.
- The batches remain authoring-only; this report does not change their draft status or import policy.
- Only a separately approved, schema-integrated result may be considered for learner import.

## Validation evidence

The latest successful CI curriculum validation reported 64 lessons and 33 listening scripts, with zero errors and three warnings. Those warnings are the three duplicate IDs listed above. Passing structural validation is not editorial approval.
