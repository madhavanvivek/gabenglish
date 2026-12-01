# Gabroo Google Cloud Text-to-Speech Integration Plan

Status: **Google Cloud TTS selected as the active development provider; adapter implemented with bounded timeout/cancellation; credentials, live audition and final voice approval pending**
Decision scope (2026-11-25): Use Google Cloud Text-to-Speech as Gabroo's active provider for the current development phase, behind the Gabenglish-owned API. Keep the voice ID replaceable. This does not approve a canonical Gabroo voice, avatar, or unrestricted production spend.

Last reviewed: 2026-11-25

## 1. Decision

- Use Google Cloud Text-to-Speech as the active speech-generation provider for current development and the first end-to-end voice integration.
- Keep provider selection behind a Gabenglish-owned server-side Speech Gateway.
- Keep the provider adapter replaceable so self-hosted Gabroo models or another provider can be added without changing mobile clients.
- Benchmark Standard, WaveNet and Chirp 3 HD voices using the canonical audition script.
- Do not select or lock a voice until the owner explicitly approves audition evidence.
- Do not enable paid production traffic or create/modify a Google Cloud project, billing account, API key or service account without explicit authorization and access.

Official references:
- Voice catalogue: https://cloud.google.com/text-to-speech/docs/list-voices-and-types
- Pricing: https://cloud.google.com/text-to-speech/pricing
- Chirp 3 HD capabilities: https://cloud.google.com/text-to-speech/docs/chirp3-hd
- Authentication: https://cloud.google.com/docs/authentication

## 2. Candidate voices

Initial Malayalam locale: `ml-IN`.

### Standard baseline
- `ml-IN-Standard-B` — male
- `ml-IN-Standard-D` — male

### WaveNet comparison
- `ml-IN-Wavenet-B` — male
- `ml-IN-Wavenet-D` — male

### Chirp 3 HD comparison
Test a small male subset first:
- `ml-IN-Chirp3-HD-Charon`
- `ml-IN-Chirp3-HD-Fenrir`
- `ml-IN-Chirp3-HD-Orus`
- `ml-IN-Chirp3-HD-Puck`

The live Google voice catalogue is the source of truth for availability, voice gender, locale and model status. Do not assume that a voice name or model remains available indefinitely.

### Capability differences to account for
- Standard and WaveNet support SSML controls and speaking-rate/pitch parameters, subject to voice/API support.
- Chirp 3 HD does not support SSML input or speaking-rate/pitch-audio parameters. It has its own streaming and audio-control capabilities.
- Do not apply one shared settings profile to every voice family. The adapter must validate and map supported controls per model. The current implementation intentionally accepts Standard and WaveNet IDs only because it sends `speakingRate`; Chirp 3 HD remains excluded until a separate adapter supports its control contract. For this development phase, configure one explicit Standard/WaveNet Malayalam voice and use Google as the preferred provider.

## 3. Speech Gateway architecture

Mobile application -> Gabenglish API -> Speech Gateway -> provider adapter -> Google Cloud TTS.

The mobile client must never call Google TTS directly and must never contain a Google credential.

Gateway responsibilities:
- Provider-neutral synthesis request/response contract.
- Server-side Google authentication. The audition adapter sends the restricted API key in the `x-goog-api-key` header rather than the URL query string.
- A 15-second provider request timeout combined with caller cancellation; learner interruption can abort an in-flight request.
- Voice/model allow-list.
- Input validation, text length limits and request timeouts.
- Streaming response where supported; otherwise bounded response delivery.
- Audio format normalization and metadata.
- Durable per-user character reservations in PostgreSQL, partitioned by India-local day and month.
- Configurable daily/monthly character quotas, enforced transactionally before provider requests; provider failures are conservatively counted because upstream processing may already have occurred.
- Continue to add subscription-tier policy mapping and a separate operational cost kill switch before production.
- Request IDs, structured logs and latency/error metrics.
- Provider fallback only when it does not silently change an owner-approved voice; otherwise return a controlled error.
- Optional caching for approved, non-personalized repeated lesson content. Do not cache learner-specific or sensitive text by default.
- No raw audio or learner text in application logs by default.

## 4. Proposed internal contract

A provider-neutral request should contain:
- `text`
- `locale` (initially `ml-IN`)
- `voiceId`
- `modelFamily` (`standard`, `wavenet`, `chirp3-hd`)
- `speakingRate` and `pitch` only when supported
- `audioEncoding`
- optional `stream` preference
- correlation/request ID

The response should expose:
- audio stream or audio payload
- content type and sample-rate metadata
- provider/model/voice metadata for internal diagnostics
- measured first-audio and total latency where available
- usage characters and estimated billable units
- request ID and normalized error code

Do not expose provider credentials or raw provider errors to the mobile client.

## 5. Audition plan

Use the exact script and scoring rubric in `docs/ai/GABROO_VOICE_AUDITION_PROTOCOL.md`.

Minimum initial comparison:
1. Standard B
2. Standard D
3. WaveNet B
4. WaveNet D
5. Chirp 3 HD Charon
6. Chirp 3 HD Fenrir
7. Chirp 3 HD Orus
8. Chirp 3 HD Puck

For each candidate:
- Same script, punctuation and locale.
- Include Malayalam-only, English-only and code-switched segments.
- Record at least three repeated latency trials under comparable network conditions.
- Evaluate natural Kerala Malayalam, English clarity, code-switching, warmth, expressiveness and long-session comfort.
- Test learner speed controls only where the selected model supports them; separately test client-side playback-rate changes and document any quality degradation.
- Blind-review samples with Malayalam-fluent listeners.
- Record the exact voice/model ID and date of retrieval.

No candidate is automatically selected because it is the default or cheapest.

## 6. Cost and quota controls

- Confirm current pricing and free-tier eligibility in the Google Cloud pricing page before enabling billing or traffic.
- Treat free usage allowances as quota budgets, not a reason to leave unbounded billing enabled.
- Configure budget alerts and application-level hard usage limits.
- Track generated characters by learner, day, month, voice family and environment.
- Add a kill switch to disable provider synthesis immediately.
- Separate development/audition usage from production usage.
- Never promise that budget alerts themselves stop charges; enforce hard limits in the application.

## 7. Security and privacy

- The current audition adapter uses a server-side API key in the `x-goog-api-key` request header for the native REST endpoint. Restrict that key to the Cloud Text-to-Speech API and, where practical, restrict its source/network use. Treat it as a secret; never place it in Expo public configuration or source control. Before production, replace the API-key approach with a service identity and short-lived credentials supported by the deployment environment.
- Before production, prefer a service identity and short-lived credentials supported by the deployment environment; do not rely on an unrestricted API key.
- Store secrets only in the deployment secret manager.
- Send only the text required for synthesis.
- Review Google's current data processing, retention and service terms before production.
- Do not send passwords, authentication tokens, private profile details or unrelated personal data to TTS.
- Define retention and deletion rules for any generated audio stored by Gabenglish.

## 8. Implementation sequence

1. Inspect current API structure, environment conventions, auth and subscription/usage contracts. **Done.**
2. Add a native Google TTS adapter behind the existing provider interface. **Done.**
3. Add explicit server-side configuration, mutually exclusive provider selection and test doubles. **Done.**
4. Reuse the existing authenticated speech API and one-time playback-ticket flow. **Already present; Google adapter is wired into server startup.**
5. Add durable usage metering, quotas and timeout policy. **Initial implementation done:** PostgreSQL day/month buckets, atomic reservations, configurable 10,000 daily / 100,000 monthly character defaults, and quota rejection responses. Subscription-plan-specific quota mapping, retention cleanup and a separate operational cost kill switch remain pending.
6. Add a restricted audition command for candidate voice IDs. **Implemented:** `pnpm --filter @gabenglish/api audition:google-tts -- --confirm-provider-usage` generates 56 identical-script MP3 samples across four Standard/WaveNet voices and two input modes (plain text and bilingual SSML), with randomized blind codes, a reviewer manifest and a separate private voice/mode mapping. The command requires explicit confirmation and a server-side API key; output is git-ignored.
7. Add/verify mobile playback integration through Gabenglish API, never direct Google calls. **Pending verification.**
8. Run staging tests only after credentials and billing are separately authorized.
9. Capture audition samples and technical scorecard for owner review.
10. After explicit voice approval, lock canonical voice/model/settings in the voice protocol.

## 9. Acceptance criteria

- Mobile app contains no Google credential and no direct Google TTS request.
- Provider can be replaced through server configuration/adapter without mobile changes.
- Authentication and subscription entitlement checks are enforced by the existing speech routes.
- Durable per-user character metering and atomic daily/monthly quotas are implemented. Subscription-plan-specific policy mapping, request-rate controls, retention cleanup and a separate operational cost kill switch remain required before production use.
- Tests cover invalid input, provider failure, malformed/empty/oversized audio, successful audio response and caller cancellation. The provider enforces a 15-second request timeout; durable quota tests remain pending.
- The Google adapter uses synchronous synthesis and buffers the returned MP3. It does **not** claim provider streaming.
- Standard/WaveNet controls and Chirp 3 HD limitations must be handled separately before broad voice auditions.
- No production voice is selected without explicit owner approval.
- No paid production deployment is enabled without explicit authorization.

## 10. Current status

- Architecture decision: approved.
- Google Cloud TTS as active development provider: selected by the product owner on 2026-11-25; voice/model selection remains pending.
- Native Google REST adapter: implemented; not yet live-tested. It now rejects oversized base64 payloads before decoded-buffer allocation and requires canonical base64 encoding.
- Existing API auth, active-subscription checks and single-use playback tickets: present.
- Google Cloud project/API credentials: not configured.
- Billing: not enabled by this change.
- Usage metering and atomic daily/monthly character quotas: implemented in migration 0026; defaults are 10,000/day and 100,000/month and are configurable. Subscription-specific quota policy, request-rate controls, usage retention cleanup and cost kill switch: pending.
- Blind audition generator: implemented; it is not run automatically. Actual samples still require an authorized server-side Google Cloud key and confirmed provider usage.
- Final Gabroo voice: **not approved**. The four Google voice IDs and both synthesis modes remain audition candidates only; owner approval is still required.
- Production use: **not authorized yet**.


Learner usage endpoint: `GET /api/v1/gabroo/speech/usage` returns authenticated India-local daily/monthly character usage and remaining allowance. It does not expose speech content.


## 11. Blind audition command (implemented 2026-11-25)

Run only after confirming the Google Cloud project, billing/quota and permitted use:

```bash
GABROO_GOOGLE_TTS_API_KEY=... pnpm --filter @gabenglish/api audition:google-tts -- --confirm-provider-usage
```

The command generates eight randomized blind sample folders (`SAMPLE-01` through `SAMPLE-08`), seven matching script segments per variant (56 MP3 files total). Every one of the four voices is synthesized once as plain text and once as bilingual SSML. `reviewer-manifest.json` contains blind codes only; `mapping.private.json` records the corresponding voice and input mode and must remain restricted. The reviewer manifest contains no provider or voice IDs. Keep the private mapping restricted and share only the blind-coded audio plus reviewer manifest with the independent listeners. The output directory defaults to `.local/gabroo-voice-auditions` and is excluded from Git; `GABROO_AUDITION_OUTPUT_DIR` may select a different local directory.

The generator does not run during CI, application startup or deployment. The Google adapter regression tests cover malformed padding and over-limit encoded payload rejection. No samples were generated as part of this code change, no provider credentials were accessed, and no voice was selected or approved.


## 12. Malayalam-English SSML handling and matched A/B auditions (2026-11-25)

The Google Standard/WaveNet adapter now sends SSML rather than plain text. It preserves the configured Malayalam voice as the default and wraps contiguous Latin-script phrases in an English `<lang>` span (`en-US`). XML-reserved characters are escaped before insertion, and the locale is validated. The provider does not switch to a second English voice.

Google describes `<lang>` support as best-effort and notes that mixed-language quality can vary. This implementation is a controlled pronunciation experiment, not a claim that code-switching is solved. The audition generator now produces a matched plain-text control for every Standard/WaveNet voice, with identical text, speed and script segments. It randomizes eight blind sample codes and stores the voice/mode key separately in the restricted mapping. Compare samples blind before retaining SSML for production. Chirp 3 HD remains excluded because it does not support SSML or the speaking-rate parameter used by this adapter.


### English locale and XML escaping hardening (2026-11-25)

The adapter now accepts an optional server-side `GABROO_GOOGLE_TTS_ENGLISH_LANGUAGE_CODE` setting (default `en-US`) so English pronunciation can be evaluated with a locale such as `en-GB` without changing the primary Malayalam voice. `GABROO_GOOGLE_TTS_INPUT_MODE` selects `ssml` (default) or `text`; the audition generator uses both modes to create matched blind samples for each candidate. Both locale values and the input mode are validated before synthesis. Regression coverage checks XML validity, escaping, plain-text request shape and configurable locale. These are markup-safety and evaluation controls only; they do not establish that one English locale is best for Kerala learners. Compare real samples before choosing a default.

### Measured MP3 metadata and alignment identity (2026-11-25)

The buffered Google Cloud TTS adapter now parses MPEG Layer III frame headers after decoding the provider response and rejects malformed, truncated, inconsistent or overlong MP3 streams. Duration is calculated from frame sample counts (including variable-bitrate streams and MPEG-1/2/2.5), not estimated from byte length. The API returns `x-gabroo-audio-duration-ms`, `x-gabroo-audio-sha256`, `x-gabroo-text-sha256` and `x-gabroo-audio-id` headers when the synthesis provider supplies measured duration. For this buffered adapter, the audio ID is the SHA-256 fingerprint of the exact MP3 bytes; the one-time playback ticket ID remains a separate transport identity. Streaming providers do not receive fabricated duration or alignment metadata.

This is an identity/metadata foundation only. The mobile player does not yet consume these response headers, no phoneme aligner is configured, and no viseme timeline is attached to native playback. Real phoneme timestamps, audio-to-avatar synchronization and physical Android validation remain outstanding. No Google request or audition sample was generated by this implementation; credentials and explicit provider-use authorization remain required.

### Mobile playback metadata handoff (2026-11-25)

The Android/iOS client now consumes the one-time playback URL through its authenticated API workflow, reads the bounded MP3 response and its HTTP metadata in JavaScript, and writes the validated bytes into the app cache before native playback. This is necessary because Expo AV's native URL loader does not expose response headers to the JS runtime. The mobile layer validates optional content-addressed audio identity, source-text SHA-256 and measured duration when all headers are present; generic streaming providers may omit them and do not receive synthetic timing values. The ticket token remains the native callback identity and is deliberately not confused with the content SHA-256.

The active mobile playback callback now records the actual native position and duration alongside the measured provider duration for the matching ticket ID. This is a handoff foundation only: no phoneme alignment is yet delivered to the client, and the clock is not yet driving a production avatar renderer. API and mobile CI passed on commit `6ea7b3f`; physical Android device QA remains outstanding.

### Exact-audio mobile avatar playback bridge (2026-11-25)

The mobile client now has a renderer-neutral bridge that samples a validated phoneme-to-viseme timeline against the native player's real position. It checks the active one-time playback ticket separately from the content-addressed audio identity, and confirms the timeline audio ID and measured duration match the downloaded MP3 metadata. Stale ticket IDs, missing timelines/metadata, paused or unloaded playback, and mismatched audio/duration all produce neutral rig controls. Tests cover these conditions.

This bridge is not a production avatar renderer and is not yet wired to a final 3D rig. No phoneme aligner is configured, so no live provider-generated phoneme timestamps currently reach it. The bridge is an integration boundary awaiting a genuine alignment provider and owner-approved character asset. CI for the latest bridge commits is running.

### Optional exact-audio alignment API (2026-11-25)

Added an authenticated, subscription-gated `POST /api/v1/gabroo/speech/alignment` integration boundary. It accepts the cached MP3 plus the exact source text and the measured content metadata. The API validates canonical base64, enforces a 12 MiB audio limit, independently parses/measures the MP3, recomputes audio and text SHA-256 identities, and only then invokes an injected `GabrooSpeechAlignmentProvider`. Provider results pass the existing strict phoneme/character schema and identity checks. The mobile client can submit its cached audio and parse only a validated phoneme timeline for the exact audio metadata.

The alignment provider remains optional and is not configured in the server bootstrap. Without one, the endpoint explicitly returns `503 ALIGNMENT_PROVIDER_UNAVAILABLE`; speech status reports alignment capabilities as unavailable. Google Cloud TTS is a synthesis provider, not a phoneme aligner. No external alignment vendor, credentials, or paid service has been selected or activated. The endpoint is an integration seam, not a claim of live lip-sync.

### Alignment capability discovery (2026-11-25)

The API readiness response now exposes `gabroo_alignment` separately from speech synthesis. Learner speech status returns boolean `character_alignment` and `phoneme_alignment` flags based on whether an alignment provider is actually injected; mobile validates and preserves these flags. The live avatar renderer remains explicitly unavailable. The server bootstrap still injects no alignment provider, so current production readiness remains unconfigured and mobile must not request alignment or claim lip-sync until a provider is deliberately configured and tested.

### Code-switched phrase boundary hardening (2026-11-30)

The SSML language-run matcher now keeps common English contractions and hyphenated compounds (for example, `well-being`, `check-in` and `mother-in-law`) within a single English `<lang>` span instead of switching back to the Malayalam default between word fragments. XML escaping remains applied to the full matched phrase. A regression test covers Malayalam text adjacent to hyphenated English phrases. The implementation and test passed API, contracts and mobile CI, including Android bundle export, on commit `3d2b24e`. This remains a text-markup improvement only; actual Malayalam pronunciation quality must still be evaluated using authorized blind voice samples.

### Mixed-script numeric phrases and native PCM callback bounds (2026-11-30)

The bilingual SSML matcher now treats ASCII numeric tokens (including decimal/comma-separated forms) as part of adjacent English language runs. For example, a Malayalam sentence containing `2 apples and 3 oranges` keeps the numbers and English nouns in the same `en-US` span. A focused regression test covers the mixed-script boundary. This is pronunciation markup behavior only; it still requires blind listening evaluation before production use.

The real-time mobile PCM normalizer now rejects a native callback containing more than two seconds of source audio before allocating its intermediate mono sample array or normalized output. This bounds per-callback work and memory even if an SDK callback violates the expected short-buffer cadence. The two-second limit is a defensive maximum, not a target callback duration; transport framing remains 100 ms. A regression test verifies oversized callback rejection.

Validation: the numeric SSML change passed API and mobile CI (run `46435346211`); the PCM callback bound passed API and mobile CI, including Android production bundle export (run `46435508024`). No device microphone session, Google Cloud request, voice audition or production deployment was performed by these changes.

### Anti-aliased native PCM downsampling (2026-11-30)

The mobile PCM normalizer now uses a windowed-sinc low-pass resampler when converting native microphone audio to the 16 kHz mono PCM transport format. Its cutoff is derived from the source/target sample-rate ratio, with a finite Hamming-windowed kernel and edge normalization. This reduces out-of-band energy folding into the audible passband during downsampling; it does not replace device-level audio quality testing.

A regression test synthesizes a 1 kHz passband tone and a 12 kHz stopband tone at 48 kHz, then verifies that the stopband RMS is strongly attenuated after conversion. The test is part of the mobile unit suite. The first implementation exposed three existing PCM expectations at the native 16 kHz rate; a follow-up fix bypasses filtering at the target sample rate to preserve those samples exactly. The corrected implementation passed API and mobile CI, including Android production bundle export, on run `46439551202`. Physical Android microphone QA remains pending.

### Native-to-realtime pipeline integration coverage (2026-11-30)

Added `apps/mobile/src/gabroo-native-audio-pipeline.test.ts` to exercise the native PCM callback through the Expo AudioStream structural adapter, foreground/consent capture controller, PCM normalization, 100 ms framing, bounded realtime sender, and turn completion after sender drain. A second test verifies callbacks are not forwarded before capture starts and that backgrounding stops capture and closes the sender.

This is a simulated integration test, not proof of a live microphone integration in `app/gabroo.tsx`. The current screen still uses its existing `expo-av` local-recording path; the mobile package does not yet include the Expo AudioStream runtime dependency or hook. Do not mark live realtime voice as complete until the SDK version/API is selected, the hook is connected to the screen and WebSocket transport, and physical-device QA passes. CI run `46441170400` is validating the integration test and Android bundle.
### Expo AudioStream SDK compatibility decision (2026-11-30)

The app currently targets Expo SDK 53 (`expo: ~53.0.0`, React Native `0.79.2`) and its learner screen still uses `expo-av` for local recording and speech playback. Expo's SDK 53 release notes announce the stable `expo-audio` package and recommend migration from `expo-av`, but they do not announce the real-time PCM stream hook. Expo's current package changelog identifies `useAudioStream` support for real-time audio stream buffers as a feature added in SDK 56 (change #44902). The current Audio docs describe `useAudioStream`, `AudioStreamResult`, PCM callback buffers, and the stream start/stop lifecycle.

Sources:
- Expo SDK 53 release notes: https://expo.dev/changelog/sdk-53
- Expo Audio changelog (SDK 56 feature entry): https://github.com/expo/expo/blob/main/packages/expo-audio/CHANGELOG.md
- Expo Audio API reference: https://docs.expo.dev/versions/latest/sdk/audio/
- Expo SDK 56 release notes (SDK 56's Hermes regression and SDK 57 fix): https://expo.dev/changelog/sdk-56
- Expo SDK version compatibility table and current stable SDK: https://docs.expo.dev/versions/latest/

Decision: do not import `useAudioStream` into the SDK 53 app or add an unverified latest `expo-audio` version. SDK 56 is the minimum documented Expo SDK line with the hook; SDK 57 fixed a documented SDK 56 Hermes V1 memory regression affecting apps using Reanimated/worklets, and SDK 58 is the latest stable SDK as of this plan. Therefore, the migration spike should target SDK 58 rather than pinning a new feature onto SDK 53 or stopping at SDK 56. Upgrade one SDK at a time (53 → 54 → 55 → 56 → 57 → 58), with a clean typecheck, mobile tests, Expo Doctor, Android bundle build, and native development build at each checkpoint. Resolve all SDK-aligned native package versions using `npx expo install --fix`; inspect any breaking changes before proceeding. The existing adapter deliberately uses a structural type and remains SDK-independent. Keep the current local microphone test behavior intact until the upgrade is validated, then connect the real-time hook to `app/gabroo.tsx`.

A custom native audio module is an alternative, but would add native maintenance and platform-specific QA. Prefer the Expo-supported stream API after a staged SDK upgrade unless the upgrade is blocked by a verified compatibility issue. No package or SDK upgrade is included in this commit. The realtime pipeline test is simulated and must not be represented as live microphone capture.

### Shared realtime connection leases and deterministic shutdown (2026-12-01)

The realtime WebSocket lifecycle now uses a PostgreSQL-backed connection reservation so the one-active-session-per-learner rule holds across API replicas, not only within one Node.js process. Migration `0029_gabroo_realtime_connection_reservations.sql` creates one lease per learner, with a 16-minute expiry (the 15-minute session limit plus a one-minute cleanup grace period). Acquisition is a single insert-or-expired-reclaim statement; release matches the learner, reservation ID and session ID so a stale socket close cannot delete a newer connection's lease. Expired leases provide crash recovery if a process cannot run cleanup.

The API releases the lease on rejected authorization, WebSocket close/error and server shutdown. Shutdown uses Fastify's `preClose` hook so active WebSockets receive `session.closed` with `server_shutdown`, close with code 1012, abort in-flight recognition through its AbortSignal, and release their reservations before the WebSocket server is closed. Tests cover reconnect, concurrent-connection rejection, failed entitlement cleanup, close/shutdown release, and cancellation of in-flight speech recognition.

Validation: commit `e43f9bcb06fc4be88e221233d1f26798b7cfa2ea` passed API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests and Android production-bundle export in GitHub Actions run [`46578739436`](https://github.com/madhavanvivek/gabenglish/actions/runs/46578739436). This validates the server-side lifecycle and simulated mobile pipeline only. It does not establish physical-device microphone capture, a live avatar, phoneme alignment, or production Google TTS readiness.

PostgreSQL integration verification (2026-12-01)

Added `apps/api/src/gabroo-realtime-reservations.postgres.integration.test.ts`, which runs against the PostgreSQL 16 service in CI and uses two independent `pg.Pool` instances to model separate API replicas. It verifies that simultaneous acquisition yields exactly one owner, an expired lease can be reclaimed, a stale owner's release cannot remove the replacement lease, and a clean release permits another replica to acquire the slot.

The first database-backed run exposed a test-fixture issue: moving only `expires_at` into the past violated the migration's check constraint requiring expiry to follow acquisition. The fixture now moves `acquired_at` further into the past as well, preserving the intended expired state while respecting the production constraint. No production schema or lease behavior was weakened to make the test pass.

Validation: commit `eca9734f367cbf3395008ae064b2487f37fa4282` passed complete GitHub Actions run [`46579757773`](https://github.com/madhavanvivek/gabenglish/actions/runs/46579757773): API typecheck and all API tests including the live PostgreSQL integration suite, contracts typecheck/tests, mobile typecheck/unit tests and Android production-bundle export. This is CI verification, not physical-device validation.

### Expanded PostgreSQL lease race and expiry coverage (2026-12-01)

Extended the independent-pool PostgreSQL integration suite with three additional lifecycle assertions: only one replica can reclaim the same expired reservation under concurrent acquisition; a release is rejected when the stored session identity no longer matches the releasing connection; and a reservation with `expires_at` exactly equal to the database's current timestamp is reclaimable. Together with the existing tests, the suite now covers concurrent initial claims, expired-lease reclaim, stale-owner release protection, concurrent expired reclaim, exact-expiry boundary behavior, session-identity mismatch, and release followed by acquisition from another replica.

Validation: commit `59407fb57911fc3f957fc690b6c574f561b8f979` passed GitHub Actions run [`46580419687`](https://github.com/madhavanvivek/gabenglish/actions/runs/46580419687). Both jobs completed successfully: API typecheck and tests (including the PostgreSQL 16 integration suite), contracts typecheck/tests, mobile typecheck/unit tests, and Android production-bundle export. This remains CI-level database and simulated-client verification; it is not physical-device testing or proof of process-crash recovery beyond the documented expiry/reclaim mechanism.

The lease implementation uses a 16-minute TTL and atomically reclaims rows only when `expires_at <= now()`. A crashed API process therefore leaves a bounded stale reservation that another replica can reclaim after expiry; no separate background cleanup job is required for correctness of the single-active-lease rule. Operational cleanup/observability can still be added if production metrics justify it.


### Structured realtime lifecycle telemetry (2026-12-01)

Added privacy-conscious structured Fastify log events for the realtime WebSocket lifecycle: reservation acquisition and contention (including duration), connection establishment and closure (including close code and session duration), reservation release success or deferred-to-TTL cleanup, and shutdown start/completion (including active connection and pending upgrade counts). Events use stable `event` and `outcome` fields for log filtering and dashboards. They deliberately omit learner IDs, session IDs, tickets, audio, transcripts and close-reason payloads. Release failures are logged as warnings while the existing 16-minute lease expiry remains the recovery path.

The telemetry is an operational foundation, not a metrics backend or alert configuration. No new endpoint, database table, third-party monitoring integration or learner-facing behavior was added. Validation: telemetry implementation commit `be36465f161aad26e435b46ba775a3aa5d385620` passed run [`46580690146`](https://github.com/madhavanvivek/gabenglish/actions/runs/46580690146), documentation commit `dde2448ca75b697f92333ad39e08aad4de1e0ece` passed run [`46580713033`](https://github.com/madhavanvivek/gabenglish/actions/runs/46580713033), and the subsequent WebSocket callback typing commit `99ce0a1fda81b1b40efc76bc16fb1431ef2c0a36` passed run [`46580740303`](https://github.com/madhavanvivek/gabenglish/actions/runs/46580740303).


### Idempotent realtime cleanup (2026-12-01)

Hardened WebSocket lifecycle cleanup so close, error and Fastify shutdown paths share a single memoized reservation-release promise. Socket cleanup itself is now guarded against duplicate close/error notifications, preventing duplicate cleanup/log events and ensuring shutdown waits on the same in-flight release attempt. A failed database release remains bounded by the existing 16-minute lease expiry; the release is intentionally not retried from a stale socket callback because the reservation may already have been replaced.

Added unit coverage for concurrent cleanup callers sharing the same release promise and for a rejected release not triggering a second destructive attempt. Validation: implementation commit `1ac2f5c9f41e643c6b7592d3b7029691fcb3cfdb` passed run [`46580942088`](https://github.com/madhavanvivek/gabenglish/actions/runs/46580942088), test commit `4b012c3df85239d97eb5ed730bae00d58b6e2c7b` passed run [`46580955444`](https://github.com/madhavanvivek/gabenglish/actions/runs/46580955444), and documentation commit `19047e52ca80b0980263ff2bf96fb0ad86f94fb0` passed run [`46580971247`](https://github.com/madhavanvivek/gabenglish/actions/runs/46580971247). API, contracts and mobile checks, PostgreSQL-backed integration tests, and Android bundle export all completed successfully.


Next acceptance work:
- Configure operational dashboards and alerts for sustained reservation contention, repeated deferred releases and abnormal WebSocket shutdowns; the application emits privacy-conscious structured events but no alert thresholds or monitoring backend are configured yet.
- Validate crash recovery in a deployed multi-replica staging environment by terminating an API process during an active session, then verifying the lease becomes reclaimable after its 16-minute TTL. PostgreSQL integration tests already cover the underlying expired-lease reclaim and stale-owner protection, but not an actual process kill.
- Exercise the complete native audio path on physical Android after the staged Expo SDK 53-to-58 migration, including interruption, backgrounding, network loss and reconnect.
- Keep Google TTS credentials/billing, blind auditions and voice approval separate from this realtime transport work.


### Single-winner realtime timeout closure (2026-12-01)

Hardened the WebSocket timeout lifecycle so the absolute 15-minute session deadline and idle-heartbeat timeout share one idempotent close gate. Whichever timeout path wins first determines the close reason; later timeout callbacks cannot emit a second `session.closed` notification or attempt a competing socket close. The gate is still guarded by the socket's open-state check before sending the notification.

Validation: implementation commit `33e1ad42b6c84279823ed0144c8cefb2bdc55f5f` passed run [`46582150846`](https://github.com/madhavanvivek/gabenglish/actions/runs/46582150846). Unit tests in commit `72c85918ca18b7e77fb1e6c0715e85a9841d3567` cover both orderings of the session and idle timeout race and passed run [`46582164344`](https://github.com/madhavanvivek/gabenglish/actions/runs/46582164344). Both runs completed API, contracts and mobile checks, including the PostgreSQL integration suite and Android production-bundle export. This is automated CI validation; real network and physical-device interruption tests remain outstanding.


### Deterministic heartbeat timeout policy (2026-12-01)

Extracted the WebSocket heartbeat timeout decision into a pure policy helper. It checks the absolute session deadline first, then independently enforces idle expiry from the last pong and from the last learner activity. Exact 60-second idle boundaries expire; a recent pong does not mask prolonged learner inactivity, and learner traffic does not mask a dead connection. Five deterministic tests cover active traffic, each exact idle boundary, session-deadline precedence, and recent pong/activity.

Validation: implementation commit `6bc0956fa542a9b8a5a8bac7fdffbef892704d7c` passed run [`46582496764`](https://github.com/madhavanvivek/gabenglish/actions/runs/46582496764); test commit `6c954df18814e5f5768d3d48bd918609d5842bed` passed run [`46582511658`](https://github.com/madhavanvivek/gabenglish/actions/runs/46582511658). Both runs completed API, contracts, mobile and Android bundle checks.

### Unexpected mobile WebSocket closure state revocation (2026-12-01)

The mobile transport now clears its accepted-session flag and active-turn ID as soon as the WebSocket `close` event arrives, including abnormal network closure where no protocol-level `session.closed` message was delivered. This ensures queued or late UI actions cannot reuse stale session/turn permissions after a dropped connection. A transport test simulates an abnormal close while a turn is active and verifies that new turns and frames are rejected.

Validation is pending for implementation commit `30ba30acff8416c416af473d35af38ed5812a2f1` and test commit `b96f68f4c8d177c8aa56b6829f5f4d2cfb68aa61`. This test validates client state revocation; physical-device network-loss/reconnect behaviour remains a separate acceptance item.


### Mobile realtime audio sender cancellation (2026-12-01)

The mobile WebSocket transport now owns per-turn audio sender registrations. It cancels and clears queued microphone frames when the learner interrupts a turn, a turn completes/fails, the session is stopped/closed/interrupted, or the underlying socket closes unexpectedly. Each sender's open predicate also checks that its own turn remains active, preventing a stale sender from submitting additional frames after turn ownership changes.

Regression coverage verifies that learner interruption closes the registered sender and rejects subsequent microphone buffers. This complements the existing transport test for unexpected socket closure and the sender's own bounded-queue interruption tests.

Implementation commits `5241ea5568f243773a9cf61d594dd6cec900cc4d` and `689b151beade6ff73448acdd25f444ae5a97bd87` passed runs [`46582875717`](https://github.com/madhavanvivek/gabenglish/actions/runs/46582875717) and [`46582902504`](https://github.com/madhavanvivek/gabenglish/actions/runs/46582902504), respectively. Regression test commit `810359669e66cd1005128b262e1b5186036d2f65` is pending run [`46582979181`](https://github.com/madhavanvivek/gabenglish/actions/runs/46582979181). Physical-device microphone interruption and real network-loss/reconnect tests remain outstanding.


### Server terminal turn cleanup and sender ownership validation (2026-12-01)

Added regression coverage for both server terminal events, `turn.completed` and `turn.failed`: each must close the registered per-turn audio sender and reject any late microphone buffer callback. Tightened sender creation so a sender can only be created while its matching turn is active, the session is accepted, and the WebSocket is open; this prevents orphaned senders from being registered against stale or future turn IDs.

Validation is pending for terminal-event test commit `f25af4654925238438c3a9b907116cc075e37e44`, sender-ownership implementation `c8cd6b9d15507332df44d3c282a25c7d3a1a3670`, and its test `da391b3cff8d1d329935d91a15f4e39bc40e49da`. Existing audio-cancellation implementation and interruption regression were verified by green runs `46582875717`, `46582902504`, and `46582979181`. Real Android capture callbacks, OS audio interruptions and network transitions still require device testing.


### Reconnect ticket freshness validation (2026-12-01)

The API already issues 60-second, single-use connection tickets and consumes them atomically at WebSocket upgrade; replay attempts and concurrent duplicate consumption are covered by API tests. The mobile session opener now validates the complete ticket response before constructing a WebSocket: UUID session ID, 64-hex capability, canonical timestamp, single-use marker, expected transport, and an expiry strictly in the future within the 60-second TTL plus a small clock tolerance. Expired or implausibly long-lived tickets are rejected before any socket is opened. This deliberately does not auto-reconnect or reuse a consumed ticket: a caller must request a new authenticated ticket and establish a new session.

Validation is pending for parser guard `8064b294be43858afa7290233eafd29786923fc9` / `7ffe7325f39add0acb176e8caeedc0323521b06a`, ticket parser tests `71e4a4f58ffcd3cd34e2cc28892599581ee20f76`, session opener validation `c1618ce02c36e68d26cbbc1f53320e76f40cd603`, and transport tests `64d2412c6c88634ec089b6a41e6c0ef8f5968ad1` / `7302e610e2d5426c611f6288097e1c3cb6a6bd0b`. Device-level reconnect and network transition tests remain pending.


### Native app foreground gate (2026-12-01)

The Gabroo screen previously initialized its app-active ref to `true`, which could briefly permit a microphone action on a cold start before the first AppState change event if the native state was inactive or unknown. The screen now initializes from `AppState.currentState` and uses a fail-closed helper: only the exact `active` state permits capture. Background, inactive, null, and undefined states all block microphone start. The existing AppState listener continues to stop playback and discard temporary microphone/transcription recordings on background transitions.

Added unit coverage for all foreground-gate states. CI is pending for `bcd1a60d0c97161c048ee1960e19eb7c08e1b6ca`, `694c77bbe41dd6683fd2c71bbcfb146ffaf54f2c`, and `fcfcf23273d84eea3b5841ae4bf775e782ddc2a1`. Physical Android lifecycle/audio-route validation remains outstanding.


### Native audio interruption fail-closed contract (2026-12-01)

The native capture controller now exposes a typed `onAudioInterruption` entry point for four interruption classes: interruption began, audio route changed, noisy-route notification (for example, headset removal), and audio service loss. Every interruption while starting or capturing uses the same idempotent stop-and-drain path as learner stop/backgrounding. The controller becomes terminal, so capture cannot silently resume; a new capture controller and explicit learner action are required. Added parameterized tests for all four interruption classes.

This is a lifecycle contract and test seam, not yet a native event subscription: the current app remains on Expo SDK 53 / expo-av and does not wire platform route/interruption notifications into this method. Do not claim physical route-change handling until the Expo audio stream migration or a verified native event bridge supplies those events. CI is pending for implementation `9b763ee9f9b0fea7c252b8d4ecd16c31f4885002`, tests `4d0f7a81b05ba59faea51790953fe189558346dd`, and this documentation update.


Additional regression coverage `779ab179ba284311c164aae470fd1bc7abc7c578` verifies an interruption during a pending permission prompt cancels before native microphone start and closes the sender. This complements the four active-capture interruption cases.


### Unexpected recording-stop detection (2026-12-01)

The current SDK 53 `expo-av` recording status callbacks now fail closed when a capture that the screen still considers active reports `isRecording=false`. Both the microphone-test capture and the local transcription capture detach their listener, discard the unreviewed local file, and require the learner to start a fresh recording. Intentional stop paths detach listeners before stopping, so their status updates are not misclassified. The pure guard is covered by unit tests.

This is best-effort status-based interruption detection: `expo-av` does not expose a reasoned Android audio-focus / wired-headset / Bluetooth route-change event through this app's current API. A status callback is not proof that every OS interruption emits a timely update. Do not claim guaranteed phone-call or route-change detection until a verified native event bridge or migrated audio API provides those signals and physical-device tests confirm them. Expo's SDK 53 changelog identifies `expo-audio` as the replacement for the deprecated `expo-av` audio API; a separate migration should be scoped and validated rather than mixed into this safety patch.


### SDK 53 expo-audio playback migration (2026-12-01)

The mobile app now pins `expo-audio ~0.4.9`, the version published on Expo's SDK 53 branch, and Gabroo's segmented speech playback now uses `createAudioPlayer` through `gabroo-expo-audio-player.ts`. The adapter preserves the existing playback state machine's millisecond status contract while converting expo-audio's seconds-based timing, maps playback-rate/pitch correction, owns listener replacement/removal, waits for native player readiness (15-second fail-closed timeout), and maps play/pause/remove to the former sound lifecycle. Unit tests cover timing conversion, invalid timing values, listener cleanup, lifecycle mapping, and readiness.

This is deliberately a partial migration: microphone permission and recording still use `expo-av`, and audio-mode configuration still uses its existing Expo AV path. Do not remove `expo-av` or change the microphone config plugin until both recording workflows and shared audio-session behavior are migrated and validated. Physical Android/iOS playback and interruption tests remain required. Expo's SDK 53 changelog calls `expo-audio` stable and recommends migrating from `expo-av`; the SDK 53 source package version is `0.4.9`.


The follow-up commit `cda8681a8bf2d8df56efcbf1069bf5e43d0be255` also routes the existing serialized audio-mode transitions through `expo-audio`'s SDK 53 `setAudioModeAsync`, translating the legacy iOS/Android mode flags to the new shared mode shape. Recording and permission calls still use `expo-av`; removal of that package remains blocked on completing and testing the recorder migration.


Audio-mode translation is now isolated in `gabroo-expo-audio-mode.ts` with unit tests for recording/ducking, playback-only, and fail-closed defaults. The Gabroo screen uses this tested mapper before submitting mode changes to expo-audio.
