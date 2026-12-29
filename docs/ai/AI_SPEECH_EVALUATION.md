# AI and Speech Evaluation Plan

Version 1.0 — provider-neutral benchmark.

## 1. Objective
Select AI and speech services using measured performance for Malayalam-speaking English learners, not marketing claims alone.

## 2. Required capabilities
### Language model
Natural Kerala Malayalam explanations; Malayalam-English code-switching; accurate English correction; natural rather than literal translation; valid alternative acceptance; correctness/naturalness distinction; level adaptation; structured output; respectful humour.

### Speech recognition
Malayalam, mixed Malayalam-English, Malayalam-accented English, hesitant beginner speech, varied speed and realistic noise.

### Speech synthesis
Male voice direction; friendly, energetic expressive delivery; clear Malayalam and English; speed control; conversational latency; suitable commercial terms/licensing.

## 3. Benchmark corpus
Build a consented or appropriately licensed set with at least 100 Malayalam utterances, 100 mixed-language utterances, 100 Malayalam-accented English utterances, beginner/intermediate attempts, common grammar errors, multiple valid translations and varied device/noise/speed conditions. Document consent, collection source, variety, device and annotation rules.

## 4. Metrics
STT: word error rate where suitable, Malayalam character error rate, semantic preservation, code-switch recognition, subgroup failure rate.
Tutor: grammar accuracy, Malayalam explanation quality, naturalness, alternative acceptance, level fit, personality consistency, safe humour and structured-output validity.
TTS: human-rated naturalness, clarity, Malayalam pronunciation, English intelligibility, prosody, speed control, latency and reliability.
Operations: median/p95 latency, availability, cost per speaking minute/session, streaming support, mobile integration and data-processing terms.

## 5. Suggested weighted comparison
Malayalam/code-switch recognition 25%; English learner speech recognition 15%; tutor accuracy/explanation 20%; TTS quality 15%; latency/reliability 10%; cost 10%; integration/privacy fit 5%. Apply minimum quality, safety, privacy and licensing gates; price cannot compensate for failure. Review weights after pilot scoring. Kerala Malayalam-fluent evaluators must review samples.

## 6. Voice selection
Benchmark several male candidates using actual samples. Assess warmth, energy, clarity, Malayalam quality, English pronunciation and long-session comfort. The male/funny/energetic/friendly direction is locked; exact provider and voice identity are not.

## 7. Tutor scenario tests
Stage 1 Malayalam-first; Stage 2 mixed; Stage 3 English-first with support; Stage 4/5 advanced; Malayalam help on demand; correction modes; frustrated learner; insult/stereotype bait; multiple valid answers; context retention and session recovery.

## 8. Process
Freeze examples and reference annotations; run candidates with equivalent settings; blind-review where practical; record metrics/cost/failures; repeat regression tests; select with documented trade-offs; retain provider adapters.

## 9. Privacy
Obtain recording consent; use synthetic/consented data; minimise raw audio retention; do not permit provider training without separate explicit authorisation; review processing/retention terms; do not infer sensitive traits from voice; never treat accent similarity as intelligence or learner worth.


## 10. Gabroo response-evaluation contract

Evaluate the learner's intended meaning before judging surface form. A response can be grammatically different from the model answer and still be correct. Never require exact-string matching for open-ended speaking or translation.

### Independent evaluation dimensions

Return these dimensions separately; do not collapse them into one opaque score:

- **meaning**: `preserved`, `partially_preserved`, `not_preserved`, or `uncertain`.
- **grammar**: `correct`, `minor_issue`, `needs_correction`, or `uncertain`.
- **naturalness**: `natural`, `understandable_but_unnatural`, `context_mismatch`, or `uncertain`.
- **task_completion**: `complete`, `partial`, `missing`, or `uncertain`.
- **pronunciation**: only evaluate when an audio/transcription signal and a validated pronunciation rubric are available; otherwise return `not_assessed`. Do not infer pronunciation quality from typed text.

### Feedback policy

1. If meaning is preserved and the response is acceptable, affirm it even when it differs from the reference answer.
2. If the response is understandable but unnatural, show one more natural version and explain the register/context difference without calling the learner's meaning wrong.
3. If there is a grammar issue, correct the smallest useful part first; show the full corrected sentence after it.
4. If meaning is partially preserved, identify the missing or changed idea and ask the learner to try again.
5. If meaning is uncertain, ask a short clarification instead of guessing or marking the answer incorrect.
6. Stage 1 explanations should default to natural Kerala Malayalam with a short English example. Reduce Malayalam support only in line with the learner's stage and preferences.
7. Give one primary improvement per turn unless the learner explicitly asks for detailed correction. Preserve confidence; no ridicule, shame or accent stereotyping.

### Structured tutor result

The tutor service should produce a validated object with:

- `intent_summary`: short internal semantic summary, not a hidden chain-of-thought.
- `dimensions`: the independent labels above.
- `accepted`: boolean, true only when meaning and task requirements are sufficiently met.
- `feedback.original`, `feedback.corrected`, `feedback.category`, `feedback.explanation_ml`, `feedback.explanation_en`.
- `natural_alternatives`: zero or more context-appropriate alternatives, each preserving the intended meaning.
- `next_action`: `continue`, `retry`, `clarify`, or `offer_hint`.
- `confidence`: `high`, `medium`, or `low`; low confidence must not produce a definitive failure judgment.

Do not expose private reasoning, prompts, provider output or unvalidated numeric proficiency scores. Validate structured output server-side and use a safe clarification fallback if parsing or policy validation fails.

### Minimum regression scenarios

Cover: correct paraphrase; contraction vs full form; valid regional vocabulary; grammatical but contextually wrong response; understandable grammar error; missing task element; ambiguous short answer; Malayalam-English code-switch; learner asks for Malayalam help; audio unavailable; and low-confidence speech recognition. Each scenario needs a human-reviewed expected label and feedback.

