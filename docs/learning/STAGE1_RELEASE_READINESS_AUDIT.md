# Stage 1 Malayalam-to-English release-readiness audit

**Audit scope:** `content/seed/ml-en-stage1-starter-pack.json` at the Gabroo speaking-practice integration head on 2026-12-18.  
**Purpose:** identify remaining authoring and release gates without treating draft material as approved curriculum.

## Inventory and structural checks

- 32 lesson records are present in the core Stage 1 starter pack (version 1.3.0).
- All 32 records are marked `draft`; all 32 have editorial review status `pending`.
- Every lesson has a prerequisite array. All prerequisite IDs resolve to lessons in this pack.
- The prerequisite graph is acyclic and has one entry lesson: `ml-en.stage1.introductions`. All 32 lessons are reachable in topological order.
- Every lesson has three guided-practice prompts, a quick check, and a speaking prompt.
- The core seed does not embed `independent_practice`, `common_errors`, or `spaced_review` fields. However, the separate authoring-only enrichment set contains 10 batches and 45 lesson entries covering all 32 unique Stage 1 lesson IDs (13 entries are repeated supplements/revisions). Those records include independent-practice tasks, lesson-specific common errors, and spaced-review prompts. All enrichment batches remain `draft` / `pending` and explicitly blocked from import until editorial approval and schema integration.
- The separate listening pack contains 33 dialogue scripts covering all 32 lessons. Every asset remains `script_only`; no recording is attached. The recording manifest has 66 planned profile slots (slow-clear and natural-paced per script), all blocked pending script approval with QA not started.
- The review register contains 32 lesson reviews and 33 listening-script reviews; none is approved.

## Lesson inventory

| # | Lesson ID | Title | Prerequisites |
|---:|---|---|---|
| 1 | `ml-en.stage1.introductions` | Introduce yourself | Entry lesson |
| 2 | `ml-en.stage1.daily-routine` | Talk about your day | `ml-en.stage1.introductions` |
| 3 | `ml-en.stage1.needs-and-wants` | Say what you want or need | `ml-en.stage1.daily-routine` |
| 4 | `ml-en.stage1.simple-questions` | Ask simple questions | `ml-en.stage1.needs-and-wants` |
| 5 | `ml-en.stage1.polite-requests` | Make polite requests | `ml-en.stage1.simple-questions` |
| 6 | `ml-en.stage1.food-and-drinks` | Talk about food and drinks | `ml-en.stage1.needs-and-wants` |
| 7 | `ml-en.stage1.shopping-and-prices` | Shop for everyday things | `ml-en.stage1.simple-questions` |
| 8 | `ml-en.stage1.asking-directions` | Ask for directions | `ml-en.stage1.simple-questions` |
| 9 | `ml-en.stage1.family-and-people` | Talk about your family | `ml-en.stage1.introductions` |
| 10 | `ml-en.stage1.yesterday-and-past` | Talk about yesterday | `ml-en.stage1.daily-routine` |
| 11 | `ml-en.stage1.describing-people-and-things` | Describe people and things | `ml-en.stage1.family-and-people`, `ml-en.stage1.food-and-drinks` |
| 12 | `ml-en.stage1.places-and-weather` | Talk about places and weather | `ml-en.stage1.describing-people-and-things` |
| 13 | `ml-en.stage1.feelings-and-simple-needs` | Talk about feelings and simple needs | `ml-en.stage1.needs-and-wants`, `ml-en.stage1.describing-people-and-things` |
| 14 | `ml-en.stage1.plans-and-invitations` | Make simple plans and invitations | `ml-en.stage1.daily-routine`, `ml-en.stage1.polite-requests` |
| 15 | `ml-en.stage1.opinions-and-reasons` | Give simple opinions and reasons | `ml-en.stage1.food-and-drinks`, `ml-en.stage1.plans-and-invitations` |
| 16 | `ml-en.stage1.transport-and-commuting` | Talk about transport and commuting | `ml-en.stage1.places-and-weather`, `ml-en.stage1.asking-directions` |
| 17 | `ml-en.stage1.work-and-study` | Talk about work and study | `ml-en.stage1.describing-people-and-things`, `ml-en.stage1.daily-routine` |
| 18 | `ml-en.stage1.phone-and-messages` | Talk on the phone and send messages | `ml-en.stage1.simple-questions`, `ml-en.stage1.polite-requests` |
| 19 | `ml-en.stage1.permissions-and-availability` | Ask for permission and check availability | `ml-en.stage1.polite-requests`, `ml-en.stage1.plans-and-invitations` |
| 20 | `ml-en.stage1.apologies-and-clarification` | Apologise and ask for clarification | `ml-en.stage1.phone-and-messages`, `ml-en.stage1.feelings-and-simple-needs` |
| 21 | `ml-en.stage1.make-appointments` | Make a simple appointment | `ml-en.stage1.permissions-and-availability`, `ml-en.stage1.plans-and-invitations` |
| 22 | `ml-en.stage1.restaurant-ordering` | Order food at a restaurant | `ml-en.stage1.food-and-drinks`, `ml-en.stage1.polite-requests` |
| 23 | `ml-en.stage1.hotel-check-in` | Check in at a hotel | `ml-en.stage1.plans-and-invitations`, `ml-en.stage1.polite-requests` |
| 24 | `ml-en.stage1.report-a-problem` | Explain a simple problem and ask for help | `ml-en.stage1.apologies-and-clarification`, `ml-en.stage1.polite-requests` |
| 25 | `ml-en.stage1.return-or-exchange-item` | Return or exchange an item | `ml-en.stage1.shopping-and-prices`, `ml-en.stage1.polite-requests` |
| 26 | `ml-en.stage1.ask-about-lost-item` | Ask about a lost item | `ml-en.stage1.simple-questions`, `ml-en.stage1.polite-requests` |
| 27 | `ml-en.stage1.ask-about-bus-delay` | Ask about a delayed bus | `ml-en.stage1.transport-and-commuting`, `ml-en.stage1.simple-questions` |
| 28 | `ml-en.stage1.ask-about-delivery` | Ask about an order delivery | `ml-en.stage1.shopping-and-prices`, `ml-en.stage1.simple-questions` |
| 29 | `ml-en.stage1.ask-about-opening-hours` | Ask about opening hours | `ml-en.stage1.simple-questions`, `ml-en.stage1.permissions-and-availability` |
| 30 | `ml-en.stage1.ask-about-clothing-size-colour` | Ask about clothing sizes and colours | `ml-en.stage1.shopping-and-prices`, `ml-en.stage1.polite-requests` |
| 31 | `ml-en.stage1.ask-about-payment-methods-receipt` | Ask about payment methods and request a receipt | `ml-en.stage1.shopping-and-prices`, `ml-en.stage1.polite-requests` |
| 32 | `ml-en.stage1.train-ticket-and-platform` | Buy a train ticket and find the platform | `ml-en.stage1.transport-and-commuting`, `ml-en.stage1.shopping-and-prices`, `ml-en.stage1.polite-requests` |

## What is already in place

1. A coherent prerequisite graph with no missing references or cycles.
2. Three guided translation turns per lesson, each with a hint and feedback.
3. A quick check per lesson.
4. A learner-facing speaking prompt and sentence frame/evidence hints.
5. Vocabulary, examples, Malayalam explanations, and editorial metadata in the seed.

These are meaningful foundations. Independent retrieval, common-error guidance and spaced review have been authored separately for all 32 lessons, but remain outside the imported learner lesson content pending review and schema integration. Listening scripts also exist for every lesson, but they remain unrecorded. None of this establishes editorial approval or audio readiness.

## Gaps to close before release

### P0 — editorial review and answer quality

- Obtain native/fluent Kerala Malayalam editorial review for explanations, prompts, and translations.
- Obtain English-language review for naturalness, grammar, and accepted alternatives.
- Verify every guided answer, quick-check answer, hint, and feedback string; add tests for acceptable variants and ambiguous responses.
- Keep records in `draft` until reviews are genuinely completed and recorded. Do not infer or fabricate reviewer approval.

### P1 — integrate independent retrieval and retention

- Review the existing authoring-only enrichment batches; do not create duplicate lesson tasks before reviewing the existing 32-lesson coverage.
- Resolve the 13 repeated lesson entries across batches as explicit supplements/revisions during editorial review; preserve the intended latest/combined content rather than silently discarding either version.
- Define the learner-content schema and import mapping for independent tasks, common-error coaching and spaced-review prompts.
- Add contract and importer tests proving these authoring-only fields are not exposed as answer keys or incorrectly counted as assessment evidence.
- Ensure review prompts can be scheduled by the existing spaced-repetition system without implying mastery from one correct response.

### P1 — approve, record and QA listening assets

- Review all 33 existing scripts and their comprehension checks; each of the 32 lessons already has at least one linked script.
- Keep transcript reveal gated on a learner attempt and verify answer keys against the spoken turns.
- Record both planned profiles only after script/editorial approval; all 66 recording slots are currently blocked.
- Verify Malayalam and English device/recorded voice quality with human listening; installed TTS metadata is not pronunciation QA.
- Do not attach placeholder URLs or treat scripts as recorded audio.

### P2 — learner-flow acceptance

- Verify lesson → guided practice → independent retrieval → listen-first activity → learner-confirmed speaking practice → review scheduling on a physical Android device.
- Confirm progress/history records remain practice history unless a separate reviewed assessment flow explicitly accepts them.
- Test interrupted playback, unavailable voices, consent withdrawal, app backgrounding, and retry/reopen behavior.

## Recommended implementation order

1. Complete educator review of the 32 core lessons and the existing 10 enrichment batches; reconcile repeated lesson supplements.
2. Integrate the already-authored independent retrieval, common-error and spaced-review content through a reviewed learner-content schema and importer.
3. Complete educator and assessment-design review of the 33 existing listening scripts.
4. Record the 66 planned slow-clear/natural-paced assets and complete human audio QA.
5. Run end-to-end physical Android acceptance.
6. Only then consider marking lesson versions approved or eligible for publication.

## Release decision

**Not release-ready.** The prerequisite graph and basic guided lesson structure pass this audit. Independent-practice/common-error/spaced-review content exists in separate authoring-only batches for all 32 lessons, and 33 listening scripts cover the same lesson set. The remaining blockers are editorial approval, reconciliation and schema integration of enrichment, recording and audio QA for 66 planned slots, and physical Android acceptance. This document is an audit only; it changes no curriculum status, learner progress, assessment result, recording state, or publication state.
