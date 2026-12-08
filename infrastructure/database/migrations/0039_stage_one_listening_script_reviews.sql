-- Persist the three independent editorial sign-offs for Stage 1 listening scripts.
-- Audio QA remains a separate post-recording process.
INSERT INTO admin_roles(code,name)
VALUES
 ('kerala_malayalam_editor','Kerala Malayalam Editor'),
 ('english_language_editor','English Language Editor'),
 ('listening_assessment_designer','Listening Assessment Designer')
ON CONFLICT(code) DO NOTHING;

CREATE TABLE stage_one_listening_scripts (
  id text PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 160),
  lesson_id text NOT NULL CHECK (length(lesson_id) BETWEEN 1 AND 160),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 240),
  source_version text NOT NULL,
  content jsonb NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE stage_one_listening_script_reviews (
  listening_script_id text NOT NULL REFERENCES stage_one_listening_scripts(id) ON DELETE RESTRICT,
  reviewer_role text NOT NULL CHECK (reviewer_role IN (
    'kerala_malayalam_editor',
    'english_language_editor',
    'listening_assessment_designer'
  )),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','in_review','changes_requested','approved')),
  reviewer_admin_account_id uuid REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  notes text CHECK (notes IS NULL OR length(notes) <= 2000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (listening_script_id, reviewer_role),
  CHECK (
    (status='pending' AND reviewer_admin_account_id IS NULL AND reviewed_at IS NULL)
    OR
    (status='in_review' AND reviewer_admin_account_id IS NULL AND reviewed_at IS NULL)
    OR
    (status IN ('changes_requested','approved') AND reviewer_admin_account_id IS NOT NULL AND reviewed_at IS NOT NULL)
  ),
  CHECK (status<>'changes_requested' OR (notes IS NOT NULL AND length(btrim(notes))>0))
);

CREATE INDEX stage_one_listening_script_review_queue_idx
  ON stage_one_listening_script_reviews(reviewer_role,status,updated_at,listening_script_id);
