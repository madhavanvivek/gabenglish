# Gabenglish Curriculum Framework

Version 1.1 — curriculum architecture; Malayalam-to-English Stage 1 authoring in progress.

## 1. Learning philosophy
Teach usable English from a Malayalam support base. Start with meaning and practical use, build sentence patterns and confidence, then reduce Malayalam assistance as evidence of comprehension and independent expression improves. Learners can request Malayalam at every stage.

## 2. Five stages
1. Malayalam Mode: words, meanings, pronunciation and basic sentences.
2. Malayalam + English Mix: everyday grammar and sentence formation.
3. English Practice Mode: conversation, listening and expression.
4. English Immersion: natural social and workplace English.
5. Expert Communication: advanced, professional and spontaneous communication.

## 3. Learning outcomes
Stage 1: recognise/use common words, introduce self, form basic statements/questions and short supported exchanges.
Stage 2: construct everyday sentences, describe routines and past/future events, ask questions and translate common expressions naturally.
Stage 3: sustain simple conversations, narrate events, understand common spoken exchanges and self-correct frequent errors.
Stage 4: participate in longer social/workplace interactions, express opinions, understand natural expressions and adapt register.
Stage 5: communicate nuanced ideas, present, persuade, debate, interview and handle professional communication clearly.

## 4. Curriculum domains
Sounds/pronunciation foundations; vocabulary/collocations; sentence construction; parts of speech; tenses/aspect; questions/negatives; articles/prepositions; modals/conditionals; active/passive; reported speech; complex sentences; listening; everyday conversation; storytelling; social/workplace communication; interviews/presentations; idioms, phrasal verbs and register.

## 5. Word-first teaching pattern
English word; part of speech; Malayalam meaning; pronunciation audio; simple Malayalam explanation; example sentences; collocations; similar/confused words; common mistakes; learner-generated sentence; retrieval/revision.

## 6. Lesson schema
Stable content ID/version; stage/prerequisites; title/objective; target vocabulary/grammar; Malayalam explanation; English examples; audio/transcripts; exercises/hints; accepted answers/evaluation rubric; common errors/feedback; completion criteria; author/reviewer; publication status.

## 7. Assessment/progression
Assess recognition, recall, sentence construction, listening, guided speaking, independent speaking and retention separately. Stage advancement requires multiple evidence points and confidence check; explain why next stage is recommended.

## 8. Spaced repetition
Schedule vocabulary/concepts based on recall and time since review. Allow manual review. Do not punish missed days or make streak loss a learning barrier.

## 9. Editorial QA
Malayalam reviewed by fluent Kerala Malayalam editors; English reviewed for grammar/naturalness; alternative answers documented; audio checked; age/cultural suitability reviewed; content versioned; exercises tested before release.

## 10. Delivery status and priority

The Malayalam-to-English direction (`ml_to_en`) is the first curriculum delivery priority. The dedicated Stage 1 starter seed is now version 1.3.0 and contains 32 draft lessons, 96 guided exercises and 96 vocabulary entries. Its practical scenarios include introductions, daily routines, needs and wants, questions, polite requests, food and restaurant ordering, shopping and payments, directions, family, past actions, descriptions, places and weather, feelings, plans and invitations, opinions, transport and commuting, work and study, phone messages, permissions and availability, apologies and clarification, appointments, hotel check-in, reporting a simple problem, returns and exchanges, lost items, delayed buses, deliveries, opening hours, clothing sizes/colours, and buying train tickets/finding platforms. The additional everyday-speaking pack adds focused lessons for polite help requests, simple shop purchases, and asking for and understanding directions (`content/seed/stage-one-everyday-speaking-pack.json`). The core vocabulary pack adds action verbs, places around town, and time/frequency expressions (`content/seed/stage-one-core-vocabulary-pack.json`). All dedicated starter-seed lessons remain `draft` with editorial review `pending`; this is an authoring inventory, not a claim of course completeness or publication readiness. Pronunciation lessons contain approximate Malayalam cues and IPA targets that require specialist review; listening dialogues are scripts only until recorded and checked.

The next work is to verify the learner journey end-to-end rather than simply add disconnected topics. Audit the prerequisite graph for a sensible beginner sequence; confirm each lesson's independent practice, common-error feedback and spaced-review prompt; then complete the missing audio-backed listening and pronunciation assets. The current seed has three guided translation turns and a speaking handoff per lesson, but those do not replace independent retrieval, reviewed listening comprehension or recorded pronunciation QA. Every lesson must have explicit prerequisites that resolve to existing lesson IDs, an observable outcome, contextual examples, guided and independent practice, useful feedback, common learner errors, and a review prompt.

After the Stage 1 path is coherent, author Stage 2 sentence-building and everyday independence, then Stage 3 sustained conversation and narration, Stage 4 social/workplace communication, and Stage 5 advanced/professional communication. The English-to-Malayalam outline remains a separate draft workstream and must not displace the first `ml_to_en` release milestone.

### Release gates
- Content inventory and prerequisite graph are complete and internally consistent.
- English naturalness and Kerala Malayalam explanations are reviewed by qualified educators.
- Exercise answers and accepted alternatives are tested; ambiguous responses have a safe fallback.
- Audio scripts and pronunciation targets are checked before audio production.
- Only reviewed, approved versions may be published; draft content remains excluded from learner retrieval.


### Stage 1 assessment implementation note

The API now contains a review-gated Stage 1 evidence evaluator for the `ml_to_en` direction. It expects educator-reviewed rubric evidence in five domains: functional vocabulary, grammar and sentence patterns, listening comprehension, sentence construction, and guided conversation. The draft threshold requires at least two reviewed samples across at least two sessions per domain, a domain average of 3/4 or higher, and an explicit learner confidence check. The result can only recommend educator review; it does not assign a proficiency level or advance a learner automatically. Unreviewed and invalid evidence is ignored. This is an API-side decision aid only: no assessment endpoint, mobile assessment flow, automated speaking score, or production scoring has been enabled. Listening and guided-conversation tasks still require valid audio/task design and educator review before they can count as evidence.
