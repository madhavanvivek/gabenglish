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

## 10. Provider-specific validation checklist (December 2026)
Do not treat advertised language support as proof of Kerala Malayalam quality. For every shortlisted provider, record the exact model/voice identifier, API version, date checked, billing unit, current India pricing, free-tier limits, streaming behaviour, concurrency limits, request size limits, voice commercial-use rights, data retention and model-training defaults.

### Sarvam
Evaluate Sarvam's Malayalam-capable speech synthesis as a first-class candidate. Verify Malayalam language code and supported model/voice combinations against the current official API reference before implementation. Test natural Kerala Malayalam, Malayalam-English code-switching, English words inside Malayalam sentences, numerals, names and punctuation. Record whether text normalization changes the words or pronunciation. Do not hard-code an assumed price or language code in the application; capture the official price page and API revision in the benchmark results.

### Google Cloud Text-to-Speech
Benchmark a Malayalam voice and an Indian-English voice separately, plus the mixed-language segmentation strategy used by the app. Confirm the exact voice availability, supported SSML features, quota and billing class from current Google documentation. Treat character billing as provider-defined and count the exact submitted text, not a word-count approximation.

### ElevenLabs
Benchmark multilingual voice quality and the ability to preserve a consistent character across Malayalam and English. Confirm Malayalam support for the specific model/voice, commercial-use terms, concurrency, streaming, and the current plan/API billing unit. Do not assume a voice that sounds natural in English will pronounce Malayalam correctly.

### One-hour session cost model
Use measured Gabroo output text from real lesson and roleplay sessions. For each provider:
- Sum provider-billable characters or other documented units across every TTS request, applying that provider's exact counting rule.
- Split the total by model/voice if Malayalam and English are sent to different voices.
- Multiply by the published unit price, then include applicable taxes, minimum request charges, plan fees and overage where relevant.
- Report learner speech recognition (STT), tutor text generation (LLM), and Gabroo synthesis (TTS) separately; never present TTS-only cost as total AI cost.
- Report at least three speaking-share scenarios (learner 25%, 40%, 60% of a 60-minute session). Use actual observed speech rates and character counts when available; until then label all results as estimates.

### Release gate
No provider selection until the benchmark contains official dated pricing evidence, privacy/commercial terms review, at least 100 consented/licensed Malayalam and mixed-language utterances, blind review by Kerala Malayalam-fluent evaluators, and latency/cost measurements from the same test corpus. Keep provider adapters replaceable and keep credentials server-side.
