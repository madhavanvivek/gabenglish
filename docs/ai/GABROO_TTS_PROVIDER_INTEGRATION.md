# Gabroo text-to-speech provider integration

Status: provider-neutral contract, Google Cloud Node SDK dependency, adapter and opt-in server wiring implemented; Google Cloud account authentication and voice approval pending.

## Runtime boundary

- The mobile client requests speech through the authenticated Gabroo API; it must never hold a Google Cloud service-account key or call a privileged synthesis API directly.
- The API owns the provider adapter and credentials. The adapter implements `GabrooSpeechSynthesisProvider` from `@gabenglish/contracts`.
- The adapter receives validated text, locale, speaking rate, output encoding and an abort signal. It returns audio bytes plus a supported MIME type. It invokes the SDK call's cancellation method when the installed client exposes one; it always discards results after caller cancellation.
- The API streams the audio response to the mobile client. Do not persist generated audio by default; if caching is later introduced, define retention, access control and deletion rules first.
- The current `expo-speech` device playback remains a fallback and is not evidence that Google Cloud TTS is configured.

## Authenticated API boundary

The API now exposes:
- `GET /api/v1/gabroo/speech/status` — requires a verified learner account and active subscription; reports whether a synthesis provider is injected.
- `POST /api/v1/gabroo/speech` — accepts validated text, locale, speaking rate and output encoding, then returns audio bytes with `Cache-Control: no-store`.

Both routes require learner authentication and an active subscription. The synthesis route applies the shared timeout, validates provider audio, and does not persist text or audio. Client disconnects stop delivery and abort the contract-level wait; the adapter forwards cancellation to the SDK call when supported.

## Google Cloud setup gate

Before enabling the Google adapter:

1. Confirm access to the designated `gabrooenglish@gmail.com` Google Cloud account with the project owner.
2. Select or create the Gabenglish Google Cloud project and enable Cloud Text-to-Speech.
3. Configure server-side Application Default Credentials (ADC). For local development, sign in to `gcloud` as `gabrooenglish@gmail.com` and run `gcloud auth application-default login`; in production, use the hosting platform's workload identity/service account. Never commit credentials or place them in mobile app configuration.
4. Restrict the identity to the minimum required synthesis permissions and keep credentials in the deployment secret manager.
5. Confirm billing, quotas, region/service availability and current commercial terms.
6. Record the exact voice name, locale and model selected after listening tests; do not guess a voice identifier or lock a voice based on marketing descriptions.

## Local setup and voice discovery

1. Set `GABROO_TTS_PROVIDER=google` and `GOOGLE_CLOUD_PROJECT` in the API environment.
2. Authenticate locally with the approved Google account using `gcloud auth application-default login`.
3. Run `pnpm --filter @gabenglish/api gabroo:tts:voices` to list the actual `ml-IN` and `en-IN` voices available to that project.
4. Audition candidates before setting `GABROO_TTS_ML_VOICE_NAME` or `GABROO_TTS_EN_VOICE_NAME`. Leave both unset until a voice is approved; configuring only one locale is not sufficient to enable the provider.

The Google SDK is initialized only when the provider is explicitly set to `google`; the default remains `none`. Project ID and both explicitly approved locale voice names are required to enable it. The adapter also rejects synthesis if the selected locale has no approved voice name, preventing Google from silently selecting a default voice.

## Mobile playback integration

The mobile Gabroo screen now checks the authenticated speech-status endpoint for paid learners. When the API reports a configured provider, it splits a reply into Malayalam and English segments and requests each segment using the matching locale. The MP3 response is fetched with the learner's bearer token, decoded into a temporary cache file and played through Expo AV at the learner's selected speech rate.

Temporary MP3 files are deleted after each segment and when playback is stopped, the conversation is left, the screen loses focus or the app backgrounds. If cloud synthesis or playback fails, the screen disables cloud voice for the current loaded session and falls back to the existing device TTS path. Device playback remains available when Google TTS is disabled or not configured.

The mobile path is covered by TypeScript checks and a focused unit test for binary-to-base64 audio file encoding. Actual Android/iOS playback with a live Google project remains an external QA gate.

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

The shared request validation, bounded audio output, provider interface, Google adapter, authenticated API route, opt-in configuration, voice-discovery command and mocked adapter/API tests are implemented. CI validates the installed SDK integration and application wiring. This is not yet a live Google Cloud test: account ADC, project setup/API enablement, real voice listing/audition and device playback QA remain outstanding.
