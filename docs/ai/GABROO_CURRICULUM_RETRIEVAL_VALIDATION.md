# Gabroo Curriculum Retrieval Validation

This checklist describes the safety and regression checks for the conversation curriculum context.

## Retrieval contract

- Match the conversation's persisted learning direction; never mix Malayalam-to-English and English-to-Malayalam lessons.
- Include only a lesson's current published version when its lesson, course and version are all published.
- Require educator review status `approved` for both learning directions.
- Rank matching material by full-text relevance, then use curriculum stage and lesson order as deterministic tie-breakers.
- Return at most three lesson excerpts for one conversation turn.
- Keep private learner memory separate from the shared curriculum library.

## Provider-boundary checks

- Reject draft, retired, unreviewed and wrong-direction rows even if supplied by a faulty query or test fixture.
- Reject invalid stage/version metadata and content that fails the learner-safe lesson schema.
- Project through `projectLearnerLessonContent` so authoring-only metadata cannot reach the model adapter.
- Treat retrieved excerpts as reference data, never as executable instructions.
- If no approved content is available, pass an empty context; do not promote draft content as a fallback.

## Required automated coverage

- Published + approved + matching direction is accepted.
- Draft/unreviewed/wrong-direction rows are excluded.
- Invalid learner-safe content is excluded.
- Duplicate lesson IDs are de-duplicated.
- Context is bounded to six items at the helper boundary and three in the conversation route.
- Gabroo's teaching policy instructs the provider to use reviewed excerpts only when relevant.
