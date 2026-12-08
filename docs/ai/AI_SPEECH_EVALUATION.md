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

### Dated public pricing and language findings (checked 8 December 2026)
The following are published self-serve/list prices and must be rechecked before launch. Sarvam prices exclude GST. Prices below are not a quality ranking.

| Provider/model | Malayalam availability in current docs | Published TTS price | Implementation implication |
|---|---|---:|---|
| Sarvam Bulbul v3 | Malayalam is included in the v3 11-language set | ₹3 / 1,000 characters (Pay as you go) | First Sarvam candidate for Malayalam; validate exact voice behaviour |
| Sarvam Bulbul v4 Flash | Malayalam is supported by language_code ml-IN using any v4 persona, but the dedicated persona catalogue does not contain Malayalam-specific personas | ₹2 / 1,000 characters (Pay as you go) | Can be tested for Malayalam using a non-Malayalam-specific persona; verify whether one persona remains natural across Malayalam and English |
| Google Chirp 3 HD | ml-IN male voices are listed | US$30 / 1M characters after free tier | Candidate for Malayalam voice; test code-switching and a consistent English character |
| Google WaveNet | ml-IN male voices are listed | US$4 / 1M characters after free tier | Lower-cost comparison; compare naturalness and latency |
| ElevenLabs v4 | Provider advertises 90+ languages, including Malayalam in its current language information | US$0.08 / 1,000 characters | Candidate; confirm model-specific Malayalam output and voice rights in a real test |
| ElevenLabs v4 Turbo | Provider advertises 90+ languages | US$0.04 / 1,000 characters | Low-latency candidate; confirm Malayalam pronunciation and quality |

Sarvam's current Model API pricing page lists Bulbul v3/v4 Flash per 1,000 characters, with rates varying by plan. It also documents REST, HTTP streaming and WebSocket streaming, and a 2,500-character request maximum. Its current v4 Flash voice catalogue has no Malayalam-specific personas, but the model documentation explicitly says Malayalam and Odia work with any v4 persona when language_code is set accordingly. Therefore test a single consistent male persona across Malayalam and English against Bulbul v3's Malayalam-recommended Shubh and English-recommended Ratan before choosing.

Google's current voice list includes male ml-IN Chirp 3 HD and WaveNet voices. Google's pricing counts spaces and newline characters in the input; check the current SKU and free-tier threshold for the chosen voice family. ElevenLabs publishes different prices by model and plan; do not apply a generic per-minute estimate when character pricing is available.

### Illustrative one-hour TTS cost scenarios
For a rough comparison only, assume:
- Session duration: 60 minutes.
- Gabroo speaks at 120 words/minute while speaking.
- Average billable text length: 6 characters per Gabroo word, including spaces and punctuation.
- Learner talk share is 25%, 40% or 60%; the remaining session time is Gabroo speech.
- All Gabroo text uses one provider/model at the listed public pay-as-you-go rate; no retries, taxes, subscription fees, discounts or free-tier deductions are included.

| Learner talk share | Gabroo talk time | Gabroo words | Estimated billable characters |
|---:|---:|---:|---:|
| 25% | 45 min | 5,400 | 32,400 |
| 40% | 36 min | 4,320 | 25,920 |
| 60% | 24 min | 2,880 | 17,280 |

Indicative TTS-only spend from those assumptions:

| Provider/model | 25% learner talk | 40% learner talk | 60% learner talk |
|---|---:|---:|---:|
| Sarvam Bulbul v3 | ₹97.20 | ₹77.76 | ₹51.84 |
| Sarvam Bulbul v4 Flash (Malayalam supported; persona not Malayalam-specific) | ₹64.80 | ₹51.84 | ₹34.56 |
| Google Chirp 3 HD | US$0.972 | US$0.778 | US$0.518 |
| Google WaveNet | US$0.130 | US$0.104 | US$0.069 |
| ElevenLabs v4 | US$2.592 | US$2.074 | US$1.382 |
| ElevenLabs v4 Turbo | US$1.296 | US$1.037 | US$0.691 |

At a 40% learner talk share, the illustrative 60-minute session contains about 4,320 Gabroo words and 25,920 billable characters. At Sarvam Bulbul v3's listed pay-as-you-go rate, that is approximately ₹77.76 before GST. This is a TTS-only scenario, not a complete AI-session cost: learner STT, LLM tokens, network, storage and retries are separate. Replace the six-character assumption with measured provider usage from actual Gabroo replies before pricing subscriptions.

### Provider selection status
Sarvam Bulbul v3, Google ml-IN male voices and ElevenLabs v4/Turbo remain benchmark candidates only. No provider is selected or wired into production by this research. The next implementation step is to build a repeatable sample runner that sends the same consented Malayalam, English and code-mixed corpus to each eligible voice, records request IDs, exact billable input counts and latency, and stores evaluator scores without retaining learner audio.

### Initial synthetic smoke-test corpus
A first text-only smoke-test pack is available at content/seed/gabroo-tts-benchmark-synthetic-v1.json. It contains 24 synthetic utterances (8 Malayalam, 8 Indian English and 8 code-mixed Malayalam-English). It is a smoke-test starting point, not the full 300-utterance evaluation corpus and not production lesson content. No audio is included. Expand it with consented/licensed examples and evaluator annotations before final provider selection.

### Official source references
- Sarvam model comparison and Malayalam support: https://docs.sarvam.ai/api/api-guides-tutorials/models/bulbul
- Sarvam TTS language codes: https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/how-to/set-the-language
- Sarvam TTS pricing and rate limits: https://docs.sarvam.ai/api/getting-started/pricing
- Sarvam TTS speaker recommendations: https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/bulbul-v3-best-practices
- Sarvam TTS REST request details: https://docs.sarvam.ai/api-reference/text-to-speech/convert
- Google Cloud supported voices: https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types
- Google Cloud TTS pricing: https://cloud.google.com/text-to-speech/pricing
- ElevenLabs API pricing: https://elevenlabs.io/pricing/api
- ElevenLabs supported TTS languages: https://elevenlabs.io/text-to-speech
