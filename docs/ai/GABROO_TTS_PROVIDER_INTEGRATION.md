# Gabroo text-to-speech provider integration

Status: provider-neutral contract implemented; Google Cloud adapter and account configuration pending.

## Runtime boundary

- The mobile client requests speech through the authenticated Gabroo API; it must never hold a Google Cloud service-account key or call a privileged synthesis API directly.
- The API owns the provider adapter and credentials. The adapter implements `GabrooSpeechSynthesisProvider` from `@gabenglish/contracts`.
- The adapter receives validated text, locale, speaking rate, output encoding and an abort signal. It returns audio bytes plus a supported MIME type.
- The API streams the audio response to the mobile client. Do not persist generated audio by default; if caching is later introduced, define retention, access control and deletion rules first.
- The current `expo-speech` device playback remains a fallback and is not evidence that Google Cloud TTS is configured.

## Authenticated API boundary

The API now exposes:
- `GET /api/v1/gabroo/speech/status` — requires a verified learner account and active subscription; reports whether a synthesis provider is injected.
- `POST /api/v1/gabroo/speech` — accepts validated text, locale, speaking rate and output encoding, then returns audio bytes with `Cache-Control: no-store`.

Both routes require learner authentication and an active subscription. The synthesis route propagates request cancellation, applies the shared timeout, validates provider audio, and does not persist text or audio. Until a provider is configured, status reports unavailable and synthesis fails closed with `PROVIDER_UNAVAILABLE`.

## Google Cloud setup gate

Before enabling the Google adapter:

1. Confirm access to the designated `gabrooenglish@gmail.com` Google Cloud account with the project owner.
2. Select or create the Gabenglish Google Cloud project and enable Cloud Text-to-Speech.
3. Configure server-side authentication using workload identity where supported, otherwise a restricted service account. Never commit credentials or place them in mobile app configuration.
4. Restrict the identity to the minimum required synthesis permissions and keep credentials in the deployment secret manager.
5. Confirm billing, quotas, region/service availability and current commercial terms.
6. Record the exact voice name, locale and model selected after listening tests; do not guess a voice identifier or lock a voice based on marketing descriptions.

## Voice acceptance

The target remains a friendly, energetic male tutor. Evaluate Malayalam pronunciation, English intelligibility, code-switching, warmth, expressiveness, long-session comfort and latency with Kerala Malayalam-fluent reviewers. Test `ml-IN` and `en-IN` segments separately before deciding how mixed-language utterances should be segmented and queued.

Do not ship a default voice until a real sample has been auditioned and accepted. Speaking-rate requests must remain within the shared Gabroo range and should be tested on actual devices.

## Privacy and reliability

- Synthesis input is learner conversation text, so send only the text needed for the requested reply.
- Do not log full text or audio payloads in provider errors or request logs.
- Propagate caller cancellation and enforce a server-side timeout.
- Return a generic, user-safe error when the provider fails; do not leak provider credentials or raw SDK errors.
- Keep provider availability visible to the client and fail closed when no provider is configured.
- Measure median/p95 synthesis latency, failure rate and cost per speaking minute before enabling broadly.

## Current completion boundary

The shared request validation, provider interface, timeout/cancellation behavior and audio response validation are covered by contract tests. This is not a live Google Cloud integration: account access, project setup, credentials, concrete adapter, API route, voice audition and device playback QA remain outstanding.
