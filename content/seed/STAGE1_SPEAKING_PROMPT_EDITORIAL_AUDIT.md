# Stage 1 speaking-prompt editorial audit

## Scope

Audit of `content/seed/ml-en-stage1-starter-pack.json` (33 lessons). The companion seed change corrects one identified bilingual task mismatch; the report records remaining cases where prompt pairs and lesson outcomes should be checked together by a Malayalam/English curriculum editor before the pack is approved.

The mapper presents `speaking_prompt_ml` as the learner instruction and `speaking_prompt` as the speaking task. A language/script check alone cannot establish that the two prompts describe the same activity.

## Follow-up after bilingual field correction

The Stage 1 seed in the companion draft change now has English task text in all 33 `speaking_prompt` fields, with Malayalam learner guidance retained in `speaking_prompt_ml`. Thirteen task fields have proposed English draft translations. These translations have not received educator or Malayalam-editor sign-off; they must be checked for accuracy, naturalness and equivalence before use in an approved lesson.

The previously identified describing-people-and-things mismatch has been corrected in the current draft branch: both prompt fields now ask the learner to describe an object at home using two English adjectives. This is a wording-alignment correction only; a fluent Kerala Malayalam editor and English educator must still verify naturalness, accuracy and task equivalence. Keep the lesson pending human editorial review; do not treat the correction as approval.

## Priority review: apparent task mismatch

| Lesson | Malayalam learner guidance (`speaking_prompt_ml`) | Speaking task (`speaking_prompt`) | Review concern |
|---|---|---|---|
| `ml-en.stage1.describing-people-and-things` | Describe an object at home using two simple English adjectives. | Describe an object at home using two simple adjectives. | Subject and activity are now aligned in the draft; reviewer must confirm the Malayalam wording is natural and the two prompts are equivalent. |

## Additional alignment review

The following pairs are related at a broad topic level but differ in scope, role-play details, or expected learner output. An editor should confirm that the difference is intentional and that the task shown to the learner matches the lesson objective.

- `ml-en.stage1.places-and-weather` — both draft prompts now ask learners to name a familiar place, describe its location with a place word and describe today's weather; reviewer should verify Malayalam naturalness and Stage 1 suitability.
- `ml-en.stage1.feelings-and-simple-needs` — both prompts now require a current feeling, a simple need and a polite request for help or rest; reviewer should confirm Malayalam naturalness and Stage 1 workload.
- `ml-en.stage1.plans-and-invitations` — both prompts now require a simple future plan, a “Let's …” shared-activity suggestion and a “Would you like to …?” invitation; reviewer should confirm naturalness and stage fit.
- `ml-en.stage1.opinions-and-reasons` — both prompts use food/book/place; the completion evidence now explicitly checks the “I think …” opinion as well as the preference and reason. Reviewer should confirm the Malayalam wording and evidence are appropriate for Stage 1.
- `ml-en.stage1.transport-and-commuting` — both prompts now cover usual travel method, journey duration and a bus-stop enquiry; reviewer should confirm the Malayalam wording and Stage 1 suitability.
- `ml-en.stage1.work-and-study` — the draft task now offers three valid learner pathways: work, studies, or regular daily responsibilities. The sentence frame and completion evidence apply to the selected context; guided practice includes a simple home-responsibility example. Reviewer should confirm the Malayalam wording is natural, the alternatives are inclusive without assuming employment or enrolment, and the two-activity requirement remains manageable at Stage 1.
- `ml-en.stage1.phone-and-messages` — both prompt fields now require a phone opening, a hold request, leaving a short message and stating a callback time; reviewer should confirm naturalness and stage fit.
- `ml-en.stage1.permissions-and-availability` — both prompts now require a polite permission request, an availability question and an alternative meeting time; reviewer should confirm Malayalam naturalness and Stage 1 suitability.
- `ml-en.stage1.apologies-and-clarification` — both prompts now require an apology for missing information, a repetition request and a follow-up check of understanding; reviewer should confirm Malayalam naturalness and Stage 1 workload.
- `ml-en.stage1.make-appointments` — both prompt fields now ask the learner to book an available appointment and politely request a different time. Reviewer must still verify the Malayalam wording, role-play naturalness and alignment with the lesson evidence.
- `ml-en.stage1.restaurant-ordering` — both prompt fields require ordering one food item and one drink, in addition to requesting the menu and bill; the sentence frame names the bill request. The example and guided practice now model “a cup of tea” rather than “a tea”. Reviewer should confirm Malayalam naturalness and the order's suitability for Stage 1.
- `ml-en.stage1.train-ticket-and-platform` — both prompt fields now ask for a ticket to a destination chosen by the learner, the fare and the departure platform; the guided-practice examples use Kannur only as a sample. Reviewer should confirm the Malayalam wording is natural and equivalent.

## Cross-field alignment flags: objective, task and evidence

A second pass compared each lesson objective and teaching goal with its Malayalam learner instruction, English speaking task, sentence frame and completion evidence. These cases need explicit editorial reconciliation; this is not an automatic content correction.

| Lesson | Cross-field finding | Suggested reviewer check |
|---|---|---|
| `ml-en.stage1.daily-routine` | The Malayalam and English prompts now ask the learner to describe a usual morning routine and state how they are today. The sentence frame includes a current-state sentence, and completion evidence checks both routine actions and a current condition. | The draft fields are aligned with the revised objective. Reviewer should confirm the current-state wording is natural and suitable for Stage 1. |
| `ml-en.stage1.simple-questions` | Both draft prompts now ask where someone lives, check how they are, and ask the price of an item. The sentence frame and completion evidence model/check all three question types. | Confirm that the combined conversation is natural for Stage 1 and that the Malayalam wording matches the intended English task. |
| `ml-en.stage1.train-ticket-and-platform` | Both draft prompts, the sentence frame and completion evidence cover requesting a ticket to a learner-selected destination, checking the fare and asking which platform the train leaves from. Train time is not part of the current stated objective. | Confirm the Malayalam wording and railway terminology are natural and equivalent, and verify the learner-selected destination works naturally in the role-play. |


| `ml-en.stage1.transport-and-commuting` | Both prompt fields now ask the learner to describe their usual travel mode and journey duration, then ask where the bus stop is. The sentence frame and completion evidence include the same bus-stop question. | The draft task now covers all three objective elements. Reviewer should confirm the Malayalam wording and whether the bus-stop enquiry is an appropriate Stage 1 outcome. |
| `ml-en.stage1.phone-and-messages` | The draft objective and both prompts now require a short callback message; the sentence frame and completion evidence include the message content, and guided practice models the callback message explicitly. | Confirm the Malayalam instruction is natural, and that the message wording and role-play sequence are suitable for Stage 1. |
| `ml-en.stage1.permissions-and-availability` | Both prompt fields, the sentence frame and completion evidence now require asking permission to borrow a book, checking meeting availability and suggesting an alternative time. | Confirm that the example is natural and appropriate for Stage 1, and that the Malayalam instruction is equivalent. |



| `ml-en.stage1.polite-requests` | Both speaking prompts and the sentence frame include asking for slower speech, repetition and a minute to think; completion evidence now checks only the slower-speech/repetition request and the time request. | Confirm the Malayalam wording is natural and equivalent, and that the combined requests remain manageable at Stage 1. |
| `ml-en.stage1.feelings-and-simple-needs` | Both draft prompts now ask learners to describe a current feeling using “I feel” or “I am”, state a simple need, and politely request help or rest. The frame and evidence cover all three outcomes; guided practice includes a rest request. | Confirm the Malayalam instruction is natural and equivalent, and that the combined feeling/need/request task is manageable at Stage 1. |
| `ml-en.stage1.apologies-and-clarification` | Both draft prompts now ask the learner to apologise for missing information, request repetition and check what the speaker means. The sentence frame and completion evidence include all three actions; guided practice now models an apology for not hearing. | Confirm the revised Malayalam instruction is natural and equivalent, and that the three-turn clarification sequence is suitable for Stage 1. |



| `ml-en.stage1.plans-and-invitations` | Both prompt fields, the sentence frame and completion evidence now require a simple future plan, a “Let's …” suggestion and a polite invitation. | Confirm that the three-turn sequence is manageable at Stage 1 and that the Malayalam wording is equivalent. |
| `ml-en.stage1.opinions-and-reasons` | Both speaking prompts require an opinion with “I think …” and a reason with “because …”; the sentence frame models both forms, and completion evidence checks the explicit opinion alongside preference and reason. | Reviewer should confirm the Malayalam instruction is natural and equivalent, and that the three evidence points are manageable at Stage 1. |
| `ml-en.stage1.make-appointments` | Both prompt fields now ask the learner to book an available appointment and politely request a different time. The frame and evidence remain aligned; a Malayalam editor should verify the revised instruction's naturalness and equivalence. | Confirm that the revised Malayalam instruction naturally expresses both booking an available appointment and politely requesting a different time, and that the role-play evidence captures both actions. |
| `ml-en.stage1.return-or-exchange-item` | Both draft prompts now ask learners to explain an item problem and choose either a return for a refund or an exchange. The sentence frame, completion evidence, examples and guided practice now model both options. | Confirm the Malayalam wording and whether presenting both options is manageable at Stage 1; verify the return/refund wording is natural and locally appropriate. |
| `ml-en.stage1.ask-about-clothing-size-colour` | The draft sentence frame now explicitly models asking for a different shirt size, checking another colour, and requesting to try it on. | Confirm the revised Malayalam/English task equivalence and that the additional colour question is natural and appropriate for Stage 1. |

These flags concern internal lesson coherence in addition to Malayalam/English prompt equivalence. They do not establish which version is pedagogically preferred; the curriculum editor must decide and record the approved outcome.

## Recommended editorial disposition

1. Keep all affected lessons in draft/pending review.
2. Have the assigned Malayalam-language and English-teaching reviewers confirm task equivalence and lesson-objective alignment.
3. Where a mismatch is confirmed, revise both prompt fields together and update the speaking sentence frame if needed.
4. Re-run the curriculum validator and review the mapped learner block before any publication decision.

This report is an audit aid, not an approval or an instruction to auto-rewrite curriculum content. No reviewer sign-off, recording evidence, staging import, publication, or deployment is implied.

## Automated Stage 1 structural sweep

A source-level structural check was run across all 33 lessons in the current draft seed. It confirmed 33 unique lesson IDs; every lesson remains `draft` with editorial status `pending`; every lesson has English and Malayalam speaking prompts, a sentence frame and non-empty completion evidence; and the English/Malayalam prompt fields use the expected scripts. The editorial reviewer-role metadata on all 33 lessons is now aligned with the publication gate: `kerala_malayalam_editor`, `english_language_editor` and `learning_designer`.

This is a structural check only. It does not verify translation accuracy, Malayalam naturalness, pedagogical quality, audio quality, or semantic equivalence. It does not record reviewer identities or approvals. The separate speaking-alignment register still contains 27 pending findings and remains a mandatory publication gate.


## Additional sentence-frame alignment correction

- `ml-en.stage1.hotel-check-in` — the sentence frame now spells out the check-out and Wi-Fi questions rather than leaving the learner to infer what belongs in generic blanks. The frame aligns with the English and Malayalam speaking prompts, examples and completion evidence. Reviewer should confirm the phrasing and Malayalam equivalence before approval.


## Additional shopping-task alignment correction

- `ml-en.stage1.shopping-and-prices` — the speaking task and Malayalam instruction now focus on the lesson objective: ask the price of one item and politely state the intention to buy it. The sentence frame and completion evidence check those two actions; the unrelated optional size request was removed. The guided-practice accepted answers no longer repeat an answer already listed as a primary answer. Reviewer should confirm Malayalam naturalness and that the revised prompt remains suitable for Stage 1.


- Follow-up cleanup for `ml-en.stage1.shopping-and-prices`: removed the leftover smaller-size guided-practice item as well, so all guided practice now stays within the lesson's price-and-purchase objective. Primary and accepted answers are separated without duplicate entries. This supersedes the earlier note that described the size request as removed from the speaking task only.


## Individual-speaker frame consistency

- `ml-en.stage1.restaurant-ordering` — changed the sentence frame from plural “we” to singular “I” so the learner can consistently role-play as one customer throughout the prompt and frame. The menu request, food-and-drink order and bill request remain intact.
- `ml-en.stage1.ask-about-delivery` — replaced the ambiguous final blank with “my order” so the closing sentence directly expresses the stated outcome: the learner is still waiting for the order. The two status and arrival questions remain unchanged.

These are draft clarity corrections only. Malayalam-language and English-teaching reviewers must confirm naturalness and suitability before approval.

## Additional past-tense speaking-frame alignment correction

- `ml-en.stage1.yesterday-and-past` — the learner task and Malayalam instruction request three simple actions from yesterday, but the previous sentence frame only scaffolded two. Extended the frame to three linked past-tense clauses (`Yesterday`, `Then`, `After that`) so the scaffold supports the full requested output. This is a structural alignment correction only; an English educator and Kerala Malayalam editor must still verify naturalness, learner load and accepted alternatives.


- `ml-en.stage1.places-and-weather` — added the missing `opposite` / `across from` teaching point so the explanation now explicitly teaches the place relationship already assessed in guided practice and the speaking objective. This is a content-completeness correction; Malayalam phrasing and pedagogical suitability still require educator review.

- Follow-up validator correction: restored the minimum three guided-practice turns with a fresh item-purchase sentence (`I would like to buy this apple.`). The additional turn reinforces the existing price-and-purchase objective; it does not reintroduce the unrelated clothing-size request. Malayalam naturalness and answer alternatives remain subject to editor review.


- `ml-en.stage1.restaurant-ordering` — aligned the restaurant role-play to one learner speaking for themselves. The speaking prompt was singular, but menu and bill examples/practice used `we`/`ഞങ്ങൾക്ക്`, while the food order used `I`/`എനിക്ക്`. Menu and bill prompts, examples, teaching points, guided-practice answers and English explanation now consistently use `I`/`എനിക്ക്`; the food order remains first-person singular. Educator review should confirm the Malayalam register and intended learner scenario.

## Guided-practice answer-key cleanup

- Removed 38 entries where a guided-practice `accepted_answers` value repeated an answer already present in that same exercise's primary `answers` list. Kept distinct accepted alternatives and removed any repeated alternatives within an exercise.
- Added a regression test to ensure accepted answers add distinct alternatives rather than duplicate primary answers, and remain unique after Unicode normalization, whitespace normalization and case folding.
- This is answer-key deduplication only; it does not change the intended learner task or constitute language/editorial approval. All 32 lessons remain draft/pending review.

## Restaurant first-person consistency verification

- `ml-en.stage1.restaurant-ordering` — reconciled the remaining singular/plural inconsistency across the explanation, vocabulary examples and Malayalam equivalents. Menu and bill examples now consistently use `Could I ...?` / `എനിക്ക് ...`; the task, sentence frame, teaching points and guided-practice already model one learner speaking as one customer. No learning objective or task scope changed. Malayalam editor should confirm the register before approval.

## Shopping example scope consistency

- `ml-en.stage1.shopping-and-prices` — replaced the unrelated clothing-size example (`Do you have a smaller size?`) with a purchase-intent example (`I would like to buy this notebook, please.` / `എനിക്ക് ഈ നോട്ട്ബുക്ക് വാങ്ങണം, ദയവായി.`). The lesson objective and speaking task focus on asking a price and saying what the learner wants to buy; the example set now reinforces that scope. Malayalam naturalness and suitability remain pending educator review.


- `ml-en.stage1.opinions-and-reasons` — reordered the speaking sentence frame to follow the learner instruction: first state an opinion with `I think ...`, then state the preference and give its reason with `I like ... because ...`. Updated both English and Malayalam speaking prompts to make that sequence explicit. The completion evidence already checks opinion, preference and reason; educator review should confirm that the combined frame remains accessible at Stage 1.


- `ml-en.stage1.work-and-study` — added separate guided-practice examples for two regular workplace activities and two regular study activities, plus a teaching point for joining two routine actions with `and`. This gives learners concrete practice for the existing objective and speaking frame, while retaining both employed and studying learner pathways. Educator review should check the examples' inclusiveness and Malayalam naturalness.


- `ml-en.stage1.plans-and-invitations` — removed `We can have tea together` from accepted answers for the `Let's ...` suggestion exercise because it expresses a possibility rather than the requested direct suggestion. Added natural `Let's ...` alternatives and a missing teaching point for the polite `Would you like to ...?` invitation pattern. Reviewer should confirm Malayalam equivalence and beginner-level progression.


## Work, study and daily-responsibility inclusion correction

- `ml-en.stage1.work-and-study` — broadened the learner's choice from work or studies to work, studies, or regular daily responsibilities. Added a simple household-responsibility example (`I help at home and water the plants.`) and a matching teaching point, while retaining the existing work and study examples. The objective, bilingual speaking prompt, sentence frame and completion evidence now refer to the selected context. This remains draft wording; a fluent Kerala Malayalam editor and English educator must verify naturalness, equivalence and Stage 1 suitability. All lessons remain draft/pending review.


- `ml-en.stage1.train-ticket-and-platform` — changed the main speaking scenario from a fixed ticket to Kannur to a destination chosen by the learner, matching the blank destination slot in the sentence frame and the objective's general destination wording. Guided-practice examples and the quick-check translation exercise retain Kannur as a concrete worked example; they do not change the open-ended speaking task. Reviewer should verify that the Malayalam instruction is natural and that the prompt/frame provide enough context for the fare question.

## Objective, practice and speaking-evidence alignment follow-up

- `ml-en.stage1.simple-questions` — corrected the first guided-practice prompt from asking where someone works to asking where they live, matching the lesson objective, speaking prompt and example. The answer key and hint now teach `Where do you live?`.
- `ml-en.stage1.family-and-people` — narrowed the speaking task to stating the family size and introducing one family member, matching the sentence frame and taught examples. Completion evidence now checks those two observable outcomes.
- `ml-en.stage1.describing-people-and-things` — aligned the learning objectives and explanations to the existing object-description task and adjective practice; removed the unsupported person-description teaching point. This keeps the lesson's current Stage 1 task coherent rather than expanding it.
- These are structural/content-alignment corrections only. Malayalam and English naturalness, pedagogy and Stage 1 suitability remain subject to human editorial review; lessons remain draft/pending.


- Follow-up for `ml-en.stage1.train-ticket-and-platform`: generalized the lesson-level `accepted_alternatives` list to use `[destination]` rather than hard-coding Kannur. The speaking prompt permits learner-selected destinations, so reusable accepted-answer metadata does not imply that every learner must travel to Kannur. Guided-practice and quick-check items retain Kannur as explicit sample answers.


- `ml-en.stage1.ask-about-opening-hours` — clarified the distinction between recurring Sunday opening (`Are you open on Sundays?`) and asking about one specific Sunday (`Are you open on Sunday?`). Added the singular form to guided-practice and lesson-level accepted alternatives, and expanded the Malayalam teaching note to explain the distinction. Educator review should confirm the Malayalam wording and whether both forms suit the intended scenario.

## Permission-practice alignment follow-up

- `ml-en.stage1.permissions-and-availability` — replaced the unrelated `May I sit here?` guided-practice turn with the three actions in the actual role-play: ask to borrow a friend's book, check evening availability, and suggest meeting tomorrow. The answer keys, accepted alternatives and Malayalam hints now rehearse the speaking prompt and completion evidence. Language naturalness remains subject to editor review.


- `ml-en.stage1.asking-directions` — aligned the speaking task with the lesson's location-question and route-language teaching: learners now ask where a familiar place is, then give a simple route using `go straight` and `turn left` or `turn right`. Replaced generic completion evidence with those observable speaking outcomes. Educator review should verify that the Malayalam instruction is natural and the task remains beginner-appropriate.

- `ml-en.stage1.work-and-study` — adjusted the Malayalam speaking instruction to retain the exact phrase `ദിവസേനയുള്ള ഉത്തരവാദിത്തങ്ങൾ` while keeping the three learner choices (work, studies, daily responsibilities) and the two-activity follow-up. This also satisfies the API seed projection's explicit wording assertion; editorial naturalness remains pending human review.


- `ml-en.stage1.food-and-drinks` — expanded the speaking prompt and sentence frame to assess all three taught/practised outcomes: a food or drink preference, a polite order, and a food the learner does not eat. Replaced generic completion evidence with one observable criterion per outcome. Educator review should confirm that the Malayalam instruction is natural and that the dietary-preference task is inclusive.

- `ml-en.stage1.make-appointments` — made the booking step explicit between checking availability and requesting a time change. The sentence frame now models asking to book the available time and then asking to change it; added a matching Malayalam guided-practice turn and teaching point for `Could I book that time, please?`. This closes the missing booking action in the practice sequence; wording remains subject to human language review.


## Past-tense speaking evidence alignment

- `ml-en.stage1.yesterday-and-past` — replaced generic speaking evidence tags with observable checks for three activities from yesterday, simple past tense across the activities, and clear sequencing. The speaking task already asks for three actions and the sentence frame scaffolds them with `Yesterday`, `Then` and `After that`; this aligns assessment evidence with that intended output. This is a structural assessment correction only. English and Malayalam educators should still verify the examples, task load and naturalness before approval. The lesson remains draft/pending review.


- `ml-en.stage1.daily-routine` — made the speaking prompt explicitly request the wake-up time already represented in the sentence frame. Clarified the three outcomes as a usual wake-up time, one usual morning activity and the learner's current condition. Updated the Malayalam prompt and teaching goal; educator review should confirm the wording and beginner progression.


- `ml-en.stage1.family-and-people` — removed the unrelated occupation sentence (`My father works in a bank`) from examples, guided practice and teaching points. The speaking task and frame assess only the number of people in the learner's family and introducing one family member; the extra occupation grammar was not part of the objective or assessment. Educator review should confirm the resulting two-outcome scope and inclusive family wording.


- `ml-en.stage1.yesterday-and-past` — the prior assessment expected learners to sequence three past actions, but the speaking instruction did not teach or request sequencing explicitly. Added an ordered narration instruction, a First/Then/After that sentence frame, and bilingual teaching guidance for those connectors. The three completion criteria now match the explicit speaking task; educator review should verify natural Malayalam and beginner load.


- `ml-en.stage1.opinions-and-reasons` — removed the unassessed promise to teach both likes and dislikes. The speaking prompt, sentence frame and guided practice only elicit a positive preference with an opinion and reason, so the objective and bilingual explanation now describe that narrower scope accurately. Educator review should confirm the intended progression before publication.


- `ml-en.stage1.ask-about-delivery` — tightened accepted answers for the final speaking outcome. The previous alternative `I am waiting for my order` omitted the explicit `still`/not-yet-arrived meaning in the prompt. Replaced it with `I am still waiting for my order to arrive` and `My order has not arrived yet` across guided practice, teaching points and lesson-level accepted alternatives. Educator review should confirm both retain the intended beginner-level meaning.


- `ml-en.stage1.ask-about-lost-item` — corrected a pronoun mismatch: the task used plural `keys` alongside singular `it`. Added explicit singular `it` / plural `them` guidance, a plural keys example, and a teaching point. Updated the speaking prompt, sentence frame and completion evidence so learners practise pronoun agreement across the missing-item question and last-known-location statement. Educator review should confirm Malayalam phrasing and beginner suitability.

- `ml-en.stage1.make-appointments` — aligned the English and Malayalam speaking scenarios: both now ask learners to check available days and times, book an available slot, and politely request a change. Previously the Malayalam scenario mentioned days while the English version mentioned only times. Lesson remains draft and requires editorial review.

- `ml-en.stage1.family-and-people` — removed an unrelated parents' residence example and its guided-practice/teaching-point entries. The speaking objective assesses family size and introducing one family member, not describing where parents live; the extra item expanded the assessed scope without corresponding prompt or completion evidence. Removed the associated standalone `parents` vocabulary entry as well. Lesson remains draft for educator review.

- `ml-en.stage1.yesterday-and-past` — guided practice now includes a three-action narration using `First`, `Then` and `After that`, with simple past-tense verbs, plus a matching teaching point. The quick check was also expanded from two unsequenced actions to three ordered actions, so both practice and the check rehearse the full speaking-task outcome. This is a practice/assessment-alignment correction only; lesson remains draft for educator review.

- `ml-en.stage1.ask-about-lost-item` — corrected a remaining Malayalam/English number mismatch: English examples and practice used plural `keys`, while the Malayalam prompts/examples used singular `താക്കോൽ`. Updated the Malayalam example, guided-practice prompt, teaching point and vocabulary example to plural `താക്കോലുകൾ`; made the follow-up question consistently ask about keys and accept `them`/`the keys`. This preserves the lesson's singular `it` versus plural `them` teaching distinction.

- `ml-en.stage1.ask-about-lost-item` — made the singular/plural contrast concrete in parallel examples: `my bag` → `it` and `my keys` → `them`, each with a matching Malayalam translation. Removed a stale teaching-point prompt about a bag that no longer matched the plural-keys guided-practice item. The remaining keys teaching point now carries the plural form. Lesson remains draft for educator review.

- `ml-en.stage1.opinions-and-reasons` — added an integrated guided-practice item requiring a learner to combine an `I think ...` opinion with an `I like it because ...` reason in one response. Previously the guided-practice items rehearsed these components separately while the speaking task assessed them together. Added accepted alternatives that preserve both speech acts and the reason clause. Lesson remains draft pending educator review.

- `ml-en.stage1.work-and-study` — added guided practice for the study-context teaching point `I attend classes and take notes`. Learners already had paired-activity practice for workplace and home responsibilities, but the parallel study example existed only as a teaching point. This makes the work/study/home pathways more evenly practised for learners choosing the study context.

- `ml-en.stage1.plans-and-invitations` — removed `We could have tea together` from accepted answers to the Malayalam prompt asking for a `Let's ...` suggestion. That response expresses a possibility rather than the requested direct shared suggestion. Replaced it with alternatives that retain the `Let's + base verb` speech act. Lesson remains draft pending language and learning-design review.

- `ml-en.stage1.describing-people-and-things` — aligned the lesson's title, summary, examples and guided practice with its home-object speaking task. Replaced unrelated room/possession examples with a chair description and a phone described using two adjectives; added a matching two-adjective teaching point. Lesson remains draft pending Malayalam, English and learning-design review.

- `ml-en.stage1.describing-people-and-things` — aligned the quick check with the revised speaking objective by asking learners to identify both adjectives in `My phone is new and black`, rather than identifying a single adjective in an unrelated sentence. Lesson remains draft pending human editorial review.

- `ml-en.stage1.permissions-and-availability` — expanded the quick check to include the conditional alternative meeting suggestion (`If not, could we meet tomorrow?`), so the assessment rehearses the full permission, availability and fallback sequence in the speaking task. Malayalam wording remains pending fluent-editor review.
- `ml-en.stage1.make-appointments` — expanded the quick check to ask which days and times are available, identify a sample available slot, explicitly book it, and politely request a change. This brings the assessment into line with the full four-step role-play; the sample wording remains pending editor review.
- `ml-en.stage1.ask-about-payment-methods-receipt` — added the missing cash-payment question to the quick check, alongside card acceptance and receipt request, so it covers all three task outcomes.
- `ml-en.stage1.restaurant-ordering` — changed the quick-check order from the less natural `a tea` to `a cup of tea`, consistent with the lesson's existing example and guided-practice wording.

- `ml-en.stage1.describing-people-and-things` — aligned the quick check to the actual one-object speaking task. The previous check combined a two-adjective phone description with a second, unrelated bag-identification sentence, which could encourage a two-object response. It now asks for one familiar object described with two adjectives; the reference and accepted answer model that exact outcome. Lesson remains draft/pending review.

- `ml-en.stage1.transport-and-commuting` — corrected the quick-check prompt so it states a journey duration (`അരമണിക്കൂർ`) rather than asking how long the journey takes, matching the task's requirement to say how long travel takes. The reference answer now includes travel mode, duration and the bus-stop question.
- `ml-en.stage1.places-and-weather` — removed an extra bus-stop location statement from the quick check. The remaining two sentences assess the stated task outcomes: locate one familiar place and describe today's weather. Both changes remain draft wording for Malayalam, English and learning-design review.

- `ml-en.stage1.phone-and-messages` — expanded the quick check to cover the complete phone task: opening the call, asking the other person to hold, asking to leave a message, and specifying a callback time. The earlier check only covered waiting and calling back.
- `ml-en.stage1.report-a-problem` — changed the quick-check example from a laptop problem to the phone-not-charging scenario already specified in the speaking prompt and guided practice.
- `ml-en.stage1.ask-about-lost-item` — corrected the plural-key pronoun mismatch in the final guided-practice item and quick check. The Malayalam prompt now uses plural reference, and the English answers use `them` consistently rather than singular `it`. Human language review remains required.

## Phone dialogue, problem scenario and plural-pronoun follow-up

- `ml-en.stage1.phone-and-messages` — the quick check now exercises the complete speaking task: opening a call, asking the other person to hold, asking to leave a message, and specifying a callback time. The previous check omitted the greeting and explicit message request.
- `ml-en.stage1.report-a-problem` — changed the quick-check scenario to the phone-not-charging example used by the speaking prompt and guided practice, rather than introducing an unrelated laptop.
- `ml-en.stage1.ask-about-lost-item` — aligned the final guided-practice item and quick check with the plural `keys` scenario. Malayalam prompts and English answers now use plural reference consistently (`അവ` / `them`), avoiding the prior singular `it` mismatch.
- Regression tests now assert the complete phone-message sequence, the matching phone problem, and plural-key reference. The object-description test was also updated to assert its corrected one-object quick check, and duplicate test variable names were renamed where found.
- All wording remains draft pending qualified Malayalam, English and learning-design review.

## Explicit need in the feelings quick check

- `ml-en.stage1.feelings-and-simple-needs` — corrected the quick check so it now explicitly states a simple need (`I need some water`) before asking politely for help. The previous example said `I am busy` but did not express the required need, despite the lesson objective and speaking prompt asking learners to state one. A regression assertion checks both the need and the polite request. Draft status and human editorial review requirements are unchanged.

## Opinion referent and directions destination alignment

- `ml-en.stage1.opinions-and-reasons` — aligned the quick check so both the `I think ...` opinion and the `I like ... because ...` reason refer to the same place. The prior example switched from “this place” to “this book”, which did not model the single chosen subject in the speaking task or the `I like it because ...` sentence frame.
- `ml-en.stage1.asking-directions` — made the destination explicit in the route-giving quick check (`To get to the bank ...`) while retaining the railway-station location question, straight-ahead instruction and right turn. This better demonstrates the task's request to explain how to reach another familiar place.
- Added regression assertions for the shared opinion referent and explicit directions destination. Both lessons remain draft pending qualified language and learning-design review.

## Train-ticket fare follow-up wording

- `ml-en.stage1.train-ticket-and-platform` — changed the fare question in the quick check from repeating “How much is a ticket to Kannur?” immediately after asking for a ticket to the more natural conversational follow-up “How much is it?”, matching the lesson's sentence frame. The Malayalam prompt now uses the corresponding referential question. Regression assertions cover both the English and Malayalam wording. The lesson remains draft/pending human editorial review.

## Daily routine sequencing and natural phrasing

- `ml-en.stage1.daily-routine` — removed the repeated “in the morning” phrase from the second sentence. The quick check now models the sequence naturally: wake-up time, `Then I go for a walk`, and current condition. The Malayalam prompt uses the corresponding `തുടർന്ന്` transition. Regression checks cover the English transition and Malayalam prompt. Draft and human-review status are unchanged.

## Food and drink: explicit polite order

- `ml-en.stage1.food-and-drinks` — changed the water request from a plain statement of wanting water to a natural service interaction: `Could I have a glass of water, please?` The Malayalam prompt now explicitly asks politely for the water. Added regression assertions for both language strings. Lesson remains draft and pending human review.

## Plans and invitations: align the invitation target

- `ml-en.stage1.plans-and-invitations` — aligned the Malayalam prompt, English reference, teaching point and guided-practice answer around `Would you like to join us?` / `ഞങ്ങളോടൊപ്പം ചേരാൻ താൽപര്യമുണ്ടോ?`. `Would you like to come with us?` remains an accepted equivalent. This avoids switching between “join us” and “come with us” in the same practice sequence. Regression assertions cover the reference answer, guided-practice target and Malayalam prompt. Draft status and human-review requirements are unchanged.

## Plans and invitations: accept equivalent natural phrasing

- `ml-en.stage1.plans-and-invitations` — added accepted final-answer variants for `Would you like to come with us?` and a contraction in `I'll call you tomorrow`, while retaining the canonical reference answer. This gives the speaking checker room to accept natural equivalents without changing the target skill. A regression assertion covers the invitation alternative. Lesson remains draft and pending human review.

## Opening hours: accept equivalent question forms

- `ml-en.stage1.ask-about-opening-hours` — added complete accepted-answer alternatives for the same three communicative goals: opening time, closing time and Sunday availability. Alternatives cover direct questions to staff (`When do you open?`) and third-person shop phrasing (`What time does the shop open?`). The canonical answer remains unchanged; a regression assertion covers the complete third-person variant. Lesson remains draft and pending human review.

## Payment methods: natural cash-payment wording

- `ml-en.stage1.ask-about-payment-methods-receipt` — corrected the accepted alternative `May I pay by cash?` to the natural `May I pay in cash?`. Added complete alternatives that preserve all three task intents: ask about cards, ask to pay in cash, and request a receipt. Added regression assertions for the natural phrase and to reject the incorrect preposition in accepted answers. Canonical answer unchanged; lesson remains draft and pending human review.

## Hotel check-in: accept natural booking and amenity phrasing

- `ml-en.stage1.hotel-check-in` — added complete accepted-answer alternatives for the three task requirements: identify the booking name, ask the check-out time, and check room Wi-Fi. Alternatives include `My booking is under Anu Nair` and `Do you have Wi-Fi in the room?`, while retaining the canonical reference. Added a regression assertion. Lesson remains draft and pending human review.

## Delayed bus: accept natural arrival and delay questions

- `ml-en.stage1.ask-about-bus-delay` — added complete accepted-answer variants for asking when the next bus is due, checking whether it is running late, and stating the railway-station destination. Alternatives preserve all three task intents and keep the canonical answer unchanged. Added a regression assertion for the complete variant. Lesson remains draft and pending human review.

## Delivery support: natural order-status alternatives

- `ml-en.stage1.ask-about-delivery` — added complete accepted-answer variants for asking where an order is, checking its expected arrival, and explaining that it has not arrived. Alternatives include `When is it coming?`, `When is it due to arrive?`, and `I am still waiting for it.` All three task intents remain represented; canonical reference unchanged. Added a regression assertion. Lesson remains draft and pending human review.

## Train ticket counter: complete natural alternative

- `ml-en.stage1.train-ticket-and-platform` — added `May I have a ticket to Kannur, please? What is the fare? Which platform does the train depart from?` as a complete quick-check alternative. It preserves all three objectives: request the ticket politely, ask the fare, and ask the departure platform. Canonical reference unchanged; regression assertion added. Lesson remains draft and pending human review.

## Introductions: complete quick-check alternative

- `ml-en.stage1.introductions` — added `I'm Meera. I'm from Kerala. I'm learning English.` as a complete accepted quick-check alternative. This preserves all three objectives (name, origin and current learning activity); the earlier partial contraction-only variant omitted the learning activity and was not retained. Canonical reference unchanged. Added learner-content mapping and exact-answer regression assertions. Lesson remains draft and pending human review.


## Food and drinks: accept natural polite water requests

- `ml-en.stage1.food-and-drinks` — added `I'd like some water, please.` and `Could I have some water, please?` as accepted guided-practice alternatives for the Malayalam water-request prompt. Both preserve the lesson's polite-request objective and match its existing teaching point; canonical answer unchanged. Added a regression assertion. Lesson remains draft and pending human review.


## Directions, family and past-tense practice: natural answer variants

- `ml-en.stage1.asking-directions` — added `Where is the bus terminal?` as a natural alternative for the bus-station location question and `Take a left at the next street.` for the left-turn instruction.
- `ml-en.stage1.family-and-people` — added `This is my sister.` to the accepted-answer list alongside its canonical reference answer.
- `ml-en.stage1.yesterday-and-past` — added `I visited the market.` and `I made dinner at home.` as natural past-tense alternatives.
- Added regression assertions for all five alternatives. Canonical answers and task objectives unchanged; lessons remain draft and pending human review.


## Accepted-answer naturalness and meaning corrections

A targeted review found three alternatives that were awkward or subtly changed the Malayalam source meaning. Updated the guided-practice accepted answers:

- `ml-en.stage1.food-and-drinks`: replaced the unnatural `Tea is what I like.` with `I enjoy tea.`
- `ml-en.stage1.describing-people-and-things`: replaced `This chair is comfortable.` with `My chair feels comfortable.`, preserving the first-person possessive in the Malayalam prompt.
- `ml-en.stage1.ask-about-clothing-size-colour`: replaced the article-deficient `Do you have this in medium?` with `Is this available in a medium?`

Added regression assertions for the new answers and for removal of the two incorrect alternatives. Canonical reference answers and lesson objectives are unchanged. Lessons remain draft pending educator review.


## Exact-head CI corrections: accepted-answer duplication and evidence coverage

- Removed the duplicate `This is my sister.` from `family-and-people` accepted answers because it is already the primary answer. Updated the regression test to assert it remains the primary answer and is not duplicated as an alternative.
- Added `places_an_adjective_before_a_noun` to `describing-people-and-things` speaking completion evidence. This lesson has three learning objectives; the existing evidence covered object identification and describing words but did not explicitly cover adjective-before-noun placement.
- These are validation-alignment corrections only; no canonical answer or lesson objective changed. Draft status and human-review requirements remain unchanged.


## Accepted-answer fidelity and punctuation sweep

- `work-and-study`: corrected `I help at home and water the flowers.` to `I help at home and water the plants.` so the alternative preserves the Malayalam prompt's `ചെടികൾ` (plants), rather than narrowing it to flowers.
- `ask-about-clothing-size-colour`: corrected `Is this available in a medium.` to `Is this available in a medium?` so the accepted question has proper punctuation.
- These are accepted-answer-only edits; primary answers and lesson objectives are unchanged. Added regression assertions for both.


## Regression-suite follow-up

- Corrected the punctuation regression assertion to expect the question mark in `Is this available in a medium?` (the previous assertion still expected the old period).
- Added a focused test ensuring the object-description lesson's adjective-before-noun objective remains represented in its speaking completion evidence.


## Regression-test follow-up — accepted-answer uniqueness

- `ml-en.stage1.work-and-study` — the guided-practice accepted answer for the home-responsibilities prompt is now a distinct alternative (`I help around the house and water the plants.`), while the primary answer remains `I help at home and water the plants.`
- Updated the curriculum-validator regression assertion to expect the distinct accepted alternative. This resolves the stale test expectation identified in CI; the latest CI run must still pass before the branch is considered green.
- Structural verification on the latest audited seed found no accepted-answer duplicates against primary answers, no repeated accepted alternatives within an exercise, all 32 sentence frames with learner-fillable blanks, and evidence-tag counts covering learning-objective counts.
- All 32 lessons remain `draft` with editorial review `pending`. This update records a test/content consistency correction only; it is not Malayalam/English editorial approval or permission to publish.


## Exact-head automated verification — 2026-12-29

- Stage 1 PR head `333f301979a3a658fc30bf3aede08f7bb5f8493f` completed push workflow [#52454526208](https://github.com/madhavanvivek/gabenglish/actions/runs/52454526208) successfully: API and mobile jobs passed. The preceding incomplete-introduction quick-check assertion was corrected to require all three requested meaning elements; answer evaluation was not weakened.
- Re-audited the 32-lesson seed at this head: 106 guided-practice exercises, 97 vocabulary entries, all speaking sentence frames contain learner-fillable blanks, and all speaking prompts remain within the schema length limit.
- Automated structural checks do not establish Malayalam accuracy, English naturalness, age/stage suitability, audio quality, or pedagogical approval. Qualified Kerala Malayalam, English-language and learning-design review remains required.
- All 32 lessons remain `draft`, with editorial review `pending`. CI success is not authorization to import, publish, merge or deploy.


## Clinic-visit lesson and exact-head test follow-up — 2026-12-29

- Added `ml-en.stage1.clinic-visit` as the thirty-third Stage 1 lesson. Its speaking task asks the learner to check in for an appointment, say who they are there to see, and ask for simple directions. The Malayalam instruction, English task, sentence frame and completion-evidence tags describe the same reception scenario.
- Added the matching authoring-only listening script, with three comprehension checks, and a separate editorial enrichment entry. The script remains `script_only`; both recording profiles remain blocked pending script approval and audio QA.
- Updated the review register to include the new lesson, listening script and enrichment item. The register now tracks 33 lessons, 34 listening scripts and 46 enrichment entries. No item has been approved.
- Updated stale regression-test expectations to match the current draft inventory. This is a test-fixture/count correction, not a relaxation of curriculum validation.
- All 33 lessons remain draft and pending human review. The clinic scenario is a communication exercise only and does not provide medical advice. No audio generation, staging import, publication, merge or deployment is authorized by this audit update.
