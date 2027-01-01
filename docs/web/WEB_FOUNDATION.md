# Gabenglish web foundation

## First increment

The public marketing landing page lives at `apps/web/index.html`. It is a dependency-free static page so it can be reviewed and previewed without introducing a second package manager or changing the mobile/API dependency graph.

Included:
- Responsive public landing page with Gabenglish/Gabroo positioning.
- Accessible navigation and reduced-motion handling.
- Feature, learning-journey, plans and get-started sections.
- Live monthly/yearly pricing from the public subscription API; no fabricated fallback prices.
- Passwordless learner OTP signup/sign-in using existing auth APIs.
- Account profile and learning-direction preferences, API-backed subscription status, progress summary, next published lesson recommendation and a published course/module/lesson catalogue and interactive lesson view with text, vocabulary, examples, ordered exercises, saved attempt history and progress persistence, independent progress/recommendation loading, bounded API request timeouts and retry actions for transient catalogue and lesson-history failures, plus navigation-safe exercise submission and progress updates. If saved exercise history cannot be retrieved, the lesson content stays visible, new answers are temporarily blocked to avoid repeating completed work, and the learner can retry history retrieval without reloading the lesson. Lesson progress is monotonic: saving a lower percentage cannot erase previously recorded progress.
- Restricted superadmin console at `apps/web/admin/index.html` using existing administrator login and role enforcement, masked learner directory search, manual subscription request review, subscription-offer controls, administrator session revocation and audit-event review. Review actions are audited and never grant paid access. It does not expose public administrator registration or learner account mutations.\n- No fabricated contact address or claims that browser voice practice is available.

## Preview

From the repository root:

```bash
python3 -m http.server 8080 --directory apps/web
```

Open `http://localhost:8080`.

## Hosting boundary

This page is a static-site candidate for the dedicated Gabenglish Render environment. Before creating a Render service, confirm the intended service and domain ownership, configure the exact API origin only if the page later needs public API data, and set production headers/CSP. No service, domain, DNS record, or deployment is created by this change.

## Next implementation increments

1. Add a proper shared web application shell and design tokens.
2. Learners can request manual payment instructions using a server-generated price quote; administrators can mark requests contacted or rejected. Payment verification and entitlement activation remain separate and are not implemented by these request actions.
3. Complete account settings parity with Android preferences and improve session expiry/recovery behaviour.
4. Add lesson audio playback and richer learner feedback only when approved audio assets and supported APIs are available.
5. Add carefully scoped, audited learner account actions only after the required server-side lifecycle rules and permission checks are specified.

Browser voice practice remains Phase 2. The web client must share existing learner identity, learning direction and entitlement state with Android; it must not create a separate account or subscription source of truth.
