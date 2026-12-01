# Gabenglish automated development handover

Last updated: 2026-12-01

## Current verified state

- The learner lesson API already has published-content retrieval, learner-safe projection, progress saving, exercise answer submission and learner-owned attempt history.
- Exercise answer evaluation is provider-independent. The API checks the authored answer key on the server and returns only correctness plus feedback; the lesson response omits answer keys.
- The initial Gabroo beginner teaching pack remains draft with educator review pending. It must not be published or surfaced as approved curriculum until a fluent Kerala Malayalam editor, English educator and learning designer have reviewed it.
- Conversation curriculum retrieval is restricted to the current published version, matching learning direction, published course/lesson/version and educator-approved content. Draft content has no fallback path.
- Provider selection, paid model calls and voice approval remain explicit user decisions. No provider credentials or paid calls are assumed.

## Recent work

- PR #138 adds learner-trust evaluation cases for a learner challenging a correction and a learner expressing frustration. CI run 46702898037 passed API and mobile jobs.
- PR #139 hardens evaluation scoring against malformed payloads, unknown dimensions, invalid policy flags and duplicate case IDs. Latest CI run 46705653403 passed API and mobile jobs.
- PR #134 expands accepted alternatives and common-error guidance in the draft beginner teaching pack.
- On the PR #134 branch, exercise text matching now tolerates harmless sentence-final punctuation and rejects non-string runtime responses; regression tests cover both behaviours. The first test run exposed an incomplete fixture missing required lesson fields; the fixture was corrected.
- Added an API integration test covering a correct and incorrect learner answer, server-side grading, learner-scoped persistence and the absence of answer-key data in the response.

## Next implementation priorities

1. Inspect and test the end-to-end lesson exercise flow: published lesson retrieval, answer submission, private attempt persistence, feedback response and attempt history.
2. Ensure the exercise player submits one response at a time and never receives answer keys or editorial metadata.
3. Connect reviewed beginner content to the lesson schema/import path only after editorial approval; keep all pending content draft and learner-invisible.
4. Validate lesson completion/progress updates against actual exercise completion semantics without allowing client-supplied owner IDs or progress inflation.
5. Continue Gabroo conversation integration only with approved curriculum context; keep provider adapter replaceable until a provider and credentials are explicitly approved.
6. Add device/browser acceptance checks for Malayalam script shaping, audio controls and the beginner lesson flow.

## Approval and safety gates

- Do not merge PRs, deploy production, change production data, select a voice/provider or incur paid service usage without explicit user approval.
- Do not infer educator approval from authored draft content or passing CI.
- Report the exact CI run/head SHA. A successful earlier commit does not validate a later branch head.
- Prefer extending a coherent existing PR over creating another stacked PR. Keep PRs focused and draft until review gates are satisfied.
