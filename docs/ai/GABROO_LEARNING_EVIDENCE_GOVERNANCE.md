# Gabroo Learning Evidence Governance

Status: implementation gate — persistence is intentionally not enabled by this document.
Owner: Gabenglish product and privacy owners
Scope: private, learner-specific observations produced during Gabroo conversations and activities.

## 1. Purpose and boundary

Learning evidence may help Gabroo choose a useful explanation, practice activity or revision prompt. It is not a formal assessment, certification, diagnosis or proof of mastery. One observation must never advance a learner's stage or mark a skill as mastered.

The provider-neutral validation contract in `apps/api/src/gabroo-learning-evidence.ts` defines the allowed shape of a candidate observation. Passing validation means only that the payload is structurally acceptable; it does not authorise storage or learner profiling.

## 2. Data minimisation

Candidate fields are limited to:
- observation type and skill;
- evidence source and confidence;
- optional curriculum topic/content identifiers;
- optional short evidence excerpt (maximum 240 characters).

Do not store raw audio, full transcripts, complete prompts/responses, hidden reasoning, provider metadata, or unrelated personal details as learning evidence. Pronunciation observations require audio evidence; a speech-recognition transcript alone is not pronunciation evidence.

Before persistence is implemented, product/privacy owners must decide whether excerpts are necessary at all. The safer default is to omit excerpts and retain only the structured category plus a reference to the relevant learner-owned activity where feasible.

## 3. Learner notice and control decisions required

The product must explain in plain language:
- what an observation is and what Gabroo uses it for;
- which input modalities can produce observations;
- whether observations are created automatically or only after an explicit learner action;
- how learners can view, correct, export and delete their records;
- whether disabling personalisation stops new observations and how existing records are handled.

Do not treat acceptance of paid terms, a generic privacy notice, or use of voice chat as blanket consent for every secondary use. Do not reuse identifiable evidence for model training, provider evaluation, advertising or shared curriculum without a separate, reviewed lawful basis and clear permission where required.

## 4. Retention and deletion decisions required

No retention period is assumed here. Before a migration or write path is approved, specify:
1. a purpose-based retention period and deletion trigger;
2. whether records expire after inactivity or a fixed age;
3. deletion behaviour for account closure and learner-initiated clear-history requests;
4. backup expiry and operational deletion verification;
5. treatment of derived aggregates after source-record deletion.

Deletion must be enforceable by learner/account ownership and must not depend on an active subscription. Expired subscription access must not silently erase learner-owned records.

## 5. Access and isolation requirements

Any future persistence layer must:
- scope every read, insert, update and delete to the authenticated learner ID;
- prevent clients from choosing or overriding the owner ID;
- use database constraints and indexes that support owner-scoped access;
- avoid cross-learner retrieval, including through search, analytics and background jobs;
- expose only the minimum evidence needed for the current teaching decision;
- log operational access without copying evidence text into logs.

A foreign key to the conversation/activity may be nullable if deletion of a conversation should not destroy a separately retained learning record. That lifecycle choice must be made explicitly rather than inferred from a cascade.

## 6. Confidence and pedagogical safeguards

- Confidence is model/provider confidence, not a probability that the learner has mastered a skill.
- Do not turn a single observation into a persistent learner label.
- Repeated-error recommendations must require evidence across distinct turns or sessions and allow counter-evidence to reduce or clear the recommendation.
- Speech recognition uncertainty must not be classified as a learner language error.
- Valid regional, informal and alternative English forms must not be marked incorrect solely because they differ from a preferred example.
- Learner-facing feedback must be respectful, actionable and proportionate.
- A learner must be able to ask Gabroo to explain or disregard a disputed observation.

## 7. Open product/privacy decisions — blockers before persistence

The following decisions require explicit product/privacy review; this specification does not invent answers:
- Is evidence collection on by default, opt-in, or configurable per modality?
- Is a separate control needed for voice-derived observations?
- Are evidence excerpts ever necessary, and if so, under what rule?
- What retention periods apply to each evidence type?
- What export, correction, deletion and personalisation controls are exposed in the app?
- What age/minor-specific restrictions and guardian controls apply?
- What lawful basis, notices and cross-border/provider terms apply to the launch markets?
- May de-identified aggregates be retained, and what re-identification safeguards apply?

## 8. Implementation sequence after decisions

1. Record approved answers to the decisions above, including owner and review date.
2. Define migration constraints and deletion semantics from those answers.
3. Implement owner-scoped repository/service functions, with no client-supplied owner ID.
4. Add authenticated learner endpoints and tests for cross-account isolation, deletion and subscription-expiry behaviour.
5. Add explicit product controls and learner-facing notice before enabling collection.
6. Add integration tests proving no raw transcript/audio is persisted and no evidence is written when collection is disabled.
7. Keep evidence writes disabled by default until the privacy/product gate is signed off.

## 9. Current implementation status

- Structured observation schema and validation tests exist.
- No evidence persistence migration, write path, learner endpoint or automated extraction is authorised by this document.
- No provider is selected or connected.
- No paid model or speech API is called.
- No evidence is used to calculate proficiency, mastery or placement.
