-- Store structured, model-generated coaching feedback separately from learner self-ratings
-- and heuristic vocabulary-use events. This is not independently verified assessment.
CREATE TABLE learner_vocabulary_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vocabulary_item_id uuid NOT NULL REFERENCES learner_vocabulary_items(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES gabroo_conversations(id) ON DELETE CASCADE,
  learner_message_id uuid NOT NULL REFERENCES gabroo_conversation_messages(id) ON DELETE CASCADE,
  assistant_message_id uuid NOT NULL REFERENCES gabroo_conversation_messages(id) ON DELETE CASCADE,
  meaning_fit text NOT NULL CHECK (meaning_fit IN ('appropriate', 'needs_work', 'unclear')),
  grammar text NOT NULL CHECK (grammar IN ('appropriate', 'needs_work', 'unclear')),
  context_naturalness text NOT NULL CHECK (context_naturalness IN ('appropriate', 'needs_work', 'unclear')),
  feedback text NOT NULL CHECK (length(btrim(feedback)) BETWEEN 1 AND 500),
  evaluator text NOT NULL DEFAULT 'gabroo_model' CHECK (evaluator = 'gabroo_model'),
  rubric_version text NOT NULL DEFAULT 'meaning-grammar-context-v1'
    CHECK (rubric_version = 'meaning-grammar-context-v1'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (vocabulary_item_id, learner_message_id),
  CHECK (learner_message_id <> assistant_message_id)
);

CREATE INDEX learner_vocabulary_feedback_owner_idx
  ON learner_vocabulary_feedback(user_id, vocabulary_item_id, created_at DESC);
CREATE INDEX learner_vocabulary_feedback_conversation_idx
  ON learner_vocabulary_feedback(conversation_id, created_at DESC);
