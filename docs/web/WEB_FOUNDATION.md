# Gabenglish web foundation

## First increment

The public marketing landing page lives at `apps/web/index.html`. It is a dependency-free static page so it can be reviewed and previewed without introducing a second package manager or changing the mobile/API dependency graph.

Included:
- Responsive public landing page with Gabenglish/Gabroo positioning.
- Accessible navigation and reduced-motion handling.
- Feature, learning-journey, plans and get-started sections.
- No fabricated subscription prices, signup flow, contact address, or claims that browser voice practice is available.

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
2. Pricing now reads from the existing public subscription API; next add a learner-safe plan selection and manual subscription request flow.
3. Expand learner signup/sign-in and verification coverage, add robust expiry/recovery handling, and complete account settings using the existing API contracts and session model.
4. Add learner dashboard, lesson and progress views using existing API endpoints.
5. Build the separate Superadmin route group on the existing admin authentication and authorization APIs; never rely on client-only role checks.

Browser voice practice remains Phase 2. The web client must share existing learner identity, learning direction and entitlement state with Android; it must not create a separate account or subscription source of truth.
