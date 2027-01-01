-- Learner requests for manual subscription follow-up.
-- A request or an administrator's review never grants paid access; only verified payment entitlements do.

CREATE TABLE subscription_manual_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  checkout_quote_id uuid NOT NULL UNIQUE REFERENCES subscription_checkout_quotes(id) ON DELETE RESTRICT,
  plan_code text NOT NULL CHECK (plan_code IN ('monthly','yearly')),
  currency char(3) NOT NULL CHECK (currency = 'INR'),
  payable_amount_minor bigint NOT NULL CHECK (payable_amount_minor > 0),
  status text NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review','contacted','payment_reported','rejected','cancelled')),
  learner_note text,
  admin_note text,
  reviewed_by_admin_id uuid REFERENCES admin_accounts(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (learner_note IS NULL OR length(learner_note) <= 500),
  CHECK (admin_note IS NULL OR length(admin_note) <= 500),
  CHECK (
    (reviewed_by_admin_id IS NULL AND reviewed_at IS NULL)
    OR
    (reviewed_by_admin_id IS NOT NULL AND reviewed_at IS NOT NULL)
  )
);

CREATE UNIQUE INDEX subscription_manual_requests_one_open_per_user_uq
  ON subscription_manual_requests(user_id)
  WHERE status IN ('pending_review','contacted','payment_reported');

CREATE INDEX subscription_manual_requests_review_queue_idx
  ON subscription_manual_requests(status, created_at DESC);

COMMENT ON TABLE subscription_manual_requests IS
  'Manual subscription follow-up queue. These records never grant entitlements; paid access requires a verified payment transaction and subscription entitlement.';
