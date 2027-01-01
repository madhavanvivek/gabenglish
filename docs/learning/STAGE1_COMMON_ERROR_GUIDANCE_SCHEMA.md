# Stage 1 common-error guidance schema

## Purpose

Provide educators with a consistent way to document a likely beginner misconception and a supportive retry. This is an **optional authoring-only field** for Stage 1 seed lessons. It does not change learner-facing feedback or Gabroo runtime behaviour.

## Shape

Add `body.common_error_guidance` only when an educator can identify a useful, observable learner pattern. When present, it must contain 1–5 entries:

| Field | Requirement | Purpose |
|---|---|---|
| `id` | Unique lowercase identifier | Stable reference within the lesson |
| `learner_response_pattern` | Non-empty, max 240 characters | A plausible observable learner response, not a diagnosis |
| `likely_issue` | Non-empty, max 240 characters | Brief authoring explanation of the possible misconception |
| `explanation_ml` | Malayalam-script text, max 500 characters | Supportive explanation in Malayalam |
| `retry_prompt_ml` | Malayalam-script text, max 500 characters | A short prompt inviting a fresh attempt |
| `accepted_repairs` | 1–5 unique English examples, max 240 characters each | Valid ways to repair the target response |

Example structure (illustrative only; the wording is not approved curriculum):

```json
{
  "common_error_guidance": [
    {
      "id": "missing_be_verb",
      "learner_response_pattern": "[observable learner response]",
      "likely_issue": "[possible misconception; do not assume intent]",
      "explanation_ml": "[educator-reviewed Malayalam explanation]",
      "retry_prompt_ml": "[educator-reviewed Malayalam retry prompt]",
      "accepted_repairs": [
        "[valid English repair]"
      ]
    }
  ]
}
```

## Teaching and safety rules

- Treat the pattern as a possible explanation, never a diagnosis of the learner's ability or intent.
- Accept contextually valid alternatives; do not force an exact sample sentence where meaning is preserved.
- Distinguish meaning, grammar and naturalness. A less natural but understandable sentence is not automatically grammatically wrong.
- Explain one high-value issue at a time, acknowledge intended meaning first, then invite a new attempt.
- Do not infer pronunciation quality from typed text or a transcript.
- Do not use these entries to score mastery, assign a CEFR level or advance a learner's stage.
- Do not feed unreviewed authoring fields into Gabroo prompts or learner-visible feedback.

## Validation and rollout

The seed validator checks entry count, identifiers, required fields, Malayalam-script explanation and retry text, English repair examples, and normalized duplicate repairs. Each repair must contain at least one Latin-script letter; Latin-script diacritics, numbers, punctuation and spaces are allowed, while non-Latin letters and emoji are rejected. This is a script-integrity check, not a language-quality or grammaticality assessment. The field remains optional so existing draft lessons continue to validate.

The current 39-lesson Stage 1 seed pack now contains one authoring-only common-error guidance entry per lesson. These entries are draft editorial material, not approved learner content. Each Malayalam explanation, learner-response pattern, correction and repair set must receive Kerala Malayalam editor, English language editor and learning-design review through the Stage 1 review register. Runtime projection/integration remains deliberately out of scope until the editorial content and learner-feedback mapping are approved.
