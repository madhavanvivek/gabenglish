# Stage 1 speaking-prompt editorial audit

## Scope

Audit of `content/seed/ml-en-stage1-starter-pack.json` (32 lessons). The companion seed change corrects one identified bilingual task mismatch; the report records remaining cases where prompt pairs and lesson outcomes should be checked together by a Malayalam/English curriculum editor before the pack is approved.

The mapper presents `speaking_prompt_ml` as the learner instruction and `speaking_prompt` as the speaking task. A language/script check alone cannot establish that the two prompts describe the same activity.

## Follow-up after bilingual field correction

The Stage 1 seed in the companion draft change now has English task text in all 32 `speaking_prompt` fields, with Malayalam learner guidance retained in `speaking_prompt_ml`. Thirteen task fields have proposed English draft translations. These translations have not received educator or Malayalam-editor sign-off; they must be checked for accuracy, naturalness and equivalence before use in an approved lesson.

The previously identified describing-people-and-things mismatch has been corrected in the current draft branch: both prompt fields now ask the learner to describe an object at home using two English adjectives. This is a wording-alignment correction only; a fluent Kerala Malayalam editor and English educator must still verify naturalness, accuracy and task equivalence. Keep the lesson pending human editorial review; do not treat the correction as approval.

## Priority review: apparent task mismatch

| Lesson | Malayalam learner guidance (`speaking_prompt_ml`) | Speaking task (`speaking_prompt`) | Review concern |
|---|---|---|---|
| `ml-en.stage1.describing-people-and-things` | Describe an object at home using two simple English adjectives. | Describe an object at home using two simple adjectives. | Subject and activity are now aligned in the draft; reviewer must confirm the Malayalam wording is natural and the two prompts are equivalent. |

## Additional alignment review

The following pairs are related at a broad topic level but differ in scope, role-play details, or expected learner output. An editor should confirm that the difference is intentional and that the task shown to the learner matches the lesson objective.

- `ml-en.stage1.places-and-weather` — nearby place and today's weather vs. where the learner lives and local weather.
- `ml-en.stage1.feelings-and-simple-needs` — current feeling plus one simple need vs. explaining a need if one exists.
- `ml-en.stage1.plans-and-invitations` — invite a friend to something tomorrow vs. discuss tomorrow/weekend plans and practise inviting a friend.
- `ml-en.stage1.opinions-and-reasons` — food/book/place vs. food/movie/place.
- `ml-en.stage1.transport-and-commuting` — both prompts now cover usual travel method, journey duration and a bus-stop enquiry; reviewer should confirm the Malayalam wording and Stage 1 suitability.
- `ml-en.stage1.work-and-study` — describe work/study in two sentences vs. describe two daily activities.
- `ml-en.stage1.phone-and-messages` — start a call, ask someone to wait, promise to call back vs. practise a message or call to a friend.
- `ml-en.stage1.permissions-and-availability` — ask a friend about meeting this evening and suggest tomorrow vs. ask permission or check availability in a place.
- `ml-en.stage1.apologies-and-clarification` — ask for repetition after not hearing vs. apologise for being late and ask for clarification.
- `ml-en.stage1.make-appointments` — both prompt fields now ask the learner to book an available appointment and politely request a different time. Reviewer must still verify the Malayalam wording, role-play naturalness and alignment with the lesson evidence.
- `ml-en.stage1.restaurant-ordering` — order food, ask about the menu and bill vs. order one food and one drink and ask for the bill.
- `ml-en.stage1.train-ticket-and-platform` — both prompt fields now ask for a ticket to Kannur, the fare and the departure platform; reviewer should confirm the Malayalam wording is natural and equivalent.

## Cross-field alignment flags: objective, task and evidence

A second pass compared each lesson objective and teaching goal with its Malayalam learner instruction, English speaking task, sentence frame and completion evidence. These cases need explicit editorial reconciliation; this is not an automatic content correction.

| Lesson | Cross-field finding | Suggested reviewer check |
|---|---|---|
| `ml-en.stage1.daily-routine` | The Malayalam and English prompts now ask the learner to describe a usual morning routine and state how they are today. The sentence frame includes a current-state sentence, and completion evidence checks both routine actions and a current condition. | The draft fields are aligned with the revised objective. Reviewer should confirm the current-state wording is natural and suitable for Stage 1. |
| `ml-en.stage1.simple-questions` | The objective names questions about a person's home, wellbeing and a price. The English task asks for an item price and a follow-up question, while the evidence includes a where-question and a price-question. The Malayalam task similarly focuses on a shop exchange. | Align the objective, both prompts, sentence frame and evidence around the intended question types; confirm whether home/wellbeing are still in scope. |
| `ml-en.stage1.train-ticket-and-platform` | The Malayalam instruction asks about destination, train time and platform. The English task asks for a ticket to Kannur, fare and platform; the evidence checks destination, fare and platform but not train time. | Decide whether train-time questions are a required outcome. If yes, include them consistently in the English task, frame and completion evidence. |


| `ml-en.stage1.transport-and-commuting` | Both prompt fields now ask the learner to describe their usual travel mode and journey duration, then ask where the bus stop is. The sentence frame and completion evidence include the same bus-stop question. | The draft task now covers all three objective elements. Reviewer should confirm the Malayalam wording and whether the bus-stop enquiry is an appropriate Stage 1 outcome. |
| `ml-en.stage1.phone-and-messages` | The objective includes leaving a message, while the English task and sentence frame focus on asking someone to wait and promising to call back. The Malayalam prompt permits a call or message but does not require a message-taking/leave-a-message exchange. | Decide whether leaving a message is essential. If yes, require the learner to leave a short message and include evidence for the message content; otherwise narrow the objective. |
| `ml-en.stage1.permissions-and-availability` | The objective includes asking permission, but the English task and sentence frame assess whether a friend is free and proposing another time. The Malayalam instruction presents permission and availability as alternatives. | Confirm whether this lesson teaches permission, availability, or both. Make both prompt languages, the frame and completion evidence assess the same intended speech act(s). |



| `ml-en.stage1.polite-requests` | The objective includes asking someone to give time, but the Malayalam/English tasks, sentence frame and evidence focus on slower repetition and clarification. | Confirm whether asking someone to wait/give time is a required outcome. If yes, add a matching request and evidence; otherwise narrow the objective. |
| `ml-en.stage1.feelings-and-simple-needs` | The objective includes using both “I feel” and “I am” and politely asking for help or rest. The task and frame focus on “I feel” plus “I need”; the evidence checks a feeling and a need, not a polite request. | Decide whether “I am” and a polite help/rest request are required. Align both prompts, sentence frame and completion evidence with that decision. |
| `ml-en.stage1.apologies-and-clarification` | The objective includes checking that the learner understood, but the task and evidence only ask for an apology and repetition. The Malayalam prompt additionally asks the learner to explain why they were late. | Confirm whether the target is clarification after missing information, apologising for lateness, or both. Add a check-back/confirmation turn and matching evidence if understanding-checking remains an objective. |



| `ml-en.stage1.plans-and-invitations` | The objective explicitly teaches suggesting a plan with “Let's”, but the speaking frame and completion evidence only require an invitation and shared activity. | Confirm whether learners must produce a “Let's …” suggestion. If so, include it in both prompts, the frame and evidence; otherwise narrow the objective. |
| `ml-en.stage1.opinions-and-reasons` | The objective includes giving an opinion with “I think”, but completion evidence checks only a preference and a reason. The frame contains “I think”, while the learner task does not explicitly require that form. | Decide whether “I think” is a target form or merely a model. If it is assessed, require it in the task and add matching evidence. |
| `ml-en.stage1.make-appointments` | Both prompt fields now ask the learner to book an available appointment and politely request a different time. The frame and evidence remain aligned; a Malayalam editor should verify the revised instruction's naturalness and equivalence. | Confirm that the revised Malayalam instruction naturally expresses both booking an available appointment and politely requesting a different time, and that the role-play evidence captures both actions. |
| `ml-en.stage1.return-or-exchange-item` | The objective and completion evidence allow either a return or an exchange, but both speaking prompts and the sentence frame only ask for an exchange. | Confirm whether learners should practise both options or exchange only. Align the objective/evidence or add a return request to both prompts and the frame. |
| `ml-en.stage1.ask-about-clothing-size-colour` | The draft sentence frame now explicitly models asking for a size and checking whether the item is available in another colour, followed by a try-on request. | Confirm the revised Malayalam/English task equivalence and that the additional colour question is natural and appropriate for Stage 1. |

These flags concern internal lesson coherence in addition to Malayalam/English prompt equivalence. They do not establish which version is pedagogically preferred; the curriculum editor must decide and record the approved outcome.

## Recommended editorial disposition

1. Keep all affected lessons in draft/pending review.
2. Have the assigned Malayalam-language and English-teaching reviewers confirm task equivalence and lesson-objective alignment.
3. Where a mismatch is confirmed, revise both prompt fields together and update the speaking sentence frame if needed.
4. Re-run the curriculum validator and review the mapped learner block before any publication decision.

This report is an audit aid, not an approval or an instruction to auto-rewrite curriculum content. No reviewer sign-off, recording evidence, staging import, publication, or deployment is implied.
