# Stage 1 speaking-prompt editorial audit

## Scope

Read-only audit of `content/seed/ml-en-stage1-starter-pack.json` (32 lessons). No learner-facing wording was changed. This report records cases where the two speaking-prompt fields should be checked together by a Malayalam/English curriculum editor before the pack is approved.

The mapper presents `speaking_prompt_ml` as the learner instruction and `speaking_prompt` as the speaking task. A language/script check alone cannot establish that the two prompts describe the same activity.

## Follow-up after bilingual field correction

The Stage 1 seed now has English task text in all 32 `speaking_prompt` fields, with Malayalam learner guidance retained in `speaking_prompt_ml`. Thirteen task fields were translated from Malayalam into English without changing their task intent.

The alignment concerns below remain open: matching scripts do not prove that the two fields describe the same activity. In particular, the describing-people-and-things lesson still asks the learner to describe a friend in Malayalam guidance while the English task asks for an object at home. Keep this lesson pending human editorial review; do not treat the language correction as approval.

## Priority review: apparent task mismatch

| Lesson | Malayalam learner guidance (`speaking_prompt_ml`) | Speaking task (`speaking_prompt`) | Review concern |
|---|---|---|---|
| `ml-en.stage1.describing-people-and-things` | Describe a friend/acquaintance, including appearance and personality. | Describe an object at home using two adjectives. | Different subject and target vocabulary; likely a genuine task mismatch. |

## Additional alignment review

The following pairs are related at a broad topic level but differ in scope, role-play details, or expected learner output. An editor should confirm that the difference is intentional and that the task shown to the learner matches the lesson objective.

- `ml-en.stage1.places-and-weather` — nearby place and today's weather vs. where the learner lives and local weather.
- `ml-en.stage1.feelings-and-simple-needs` — current feeling plus one simple need vs. explaining a need if one exists.
- `ml-en.stage1.plans-and-invitations` — invite a friend to something tomorrow vs. discuss tomorrow/weekend plans and practise inviting a friend.
- `ml-en.stage1.opinions-and-reasons` — food/book/place vs. food/movie/place.
- `ml-en.stage1.transport-and-commuting` — usual travel method and duration vs. commute to work/study and vehicle.
- `ml-en.stage1.work-and-study` — describe work/study in two sentences vs. describe two daily activities.
- `ml-en.stage1.phone-and-messages` — start a call, ask someone to wait, promise to call back vs. practise a message or call to a friend.
- `ml-en.stage1.permissions-and-availability` — ask a friend about meeting this evening and suggest tomorrow vs. ask permission or check availability in a place.
- `ml-en.stage1.apologies-and-clarification` — ask for repetition after not hearing vs. apologise for being late and ask for clarification.
- `ml-en.stage1.make-appointments` — book, confirm, and reschedule a service appointment vs. set a suitable day/time with a doctor or service provider.
- `ml-en.stage1.restaurant-ordering` — order food, ask about the menu and bill vs. order one food and one drink and ask for the bill.
- `ml-en.stage1.train-ticket-and-platform` — ask destination, train time and platform vs. buy a ticket to Kannur, ask price and platform.

## Recommended editorial disposition

1. Keep all affected lessons in draft/pending review.
2. Have the assigned Malayalam-language and English-teaching reviewers confirm task equivalence and lesson-objective alignment.
3. Where a mismatch is confirmed, revise both prompt fields together and update the speaking sentence frame if needed.
4. Re-run the curriculum validator and review the mapped learner block before any publication decision.

This report is an audit aid, not an approval or an instruction to auto-rewrite curriculum content. No reviewer sign-off, recording evidence, staging import, publication, or deployment is implied.
