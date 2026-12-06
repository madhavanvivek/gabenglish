# Vocabulary use in Gabroo conversations

Gabenglish records a lightweight practice signal when a learner-authored Gabroo message contains one of the learner's active saved vocabulary items in the target language.

## Detection and storage

- Detection is performed against the learner's submitted message, never Gabroo's generated reply.
- The detector normalizes Unicode text, matches the saved target-language term as a whole token or phrase, and avoids substring matches inside longer words.
- Each matching vocabulary item is recorded at most once per learner message.
- Usage evidence is stored with the vocabulary item, learner, conversation, and learner message. Deleting the related vocabulary item, conversation, or message cascades the evidence.
- The vocabulary screen reports total detected uses and recent uses; saved-word cards show per-word counts and the number of distinct Gabroo conversations in which each word appeared.
- Repeated appearances in one conversation count as multiple uses but only one conversation context. A word used in three separate conversations is therefore shown as three contexts.
- Each detected message is heuristically labeled `mention` or `sentence_attempt`. A sentence attempt requires at least five word tokens in the sentence containing the matched term and at least three tokens outside that term. When a message contains multiple sentences, each term is classified using its own containing sentence, so an unrelated long sentence does not turn a short question into a sentence attempt. Saved-word cards show the number of sentence-context attempts separately from total mentions.

## Gabroo follow-up coaching

- When the latest learner message contains a saved-word mention but not enough surrounding words for a sentence-context attempt, Gabroo receives guidance to answer the learner's actual question first, then optionally invite a short original sentence in a familiar situation.
- When the message meets the sentence-context heuristic, Gabroo is guided to acknowledge the attempt, assess the meaning in context, and offer at most one useful correction or a natural follow-up in a different context.
- These are turn-specific coaching hints, not a forced quiz, score, or change to the learner's proficiency level. Gabroo should ask one question at a time and follow the learner's conversational intent.

## Conversation continuity

- Before generating a reply, Gabroo loads saved-word usage events from the six most recent learner-authored messages in the same conversation.
- If the current message mentions a word already detected in that recent window, the coaching policy tells Gabroo not to repeat the same sentence prompt or restart the word explanation. It should answer the current question or engage with the learner's new sentence and move the conversation forward.
- Fresh saved words can still receive the normal gentle invitation. The recent-use window is conversation-specific; it does not suppress practice in a different conversation.
- Only words detected and persisted by the vocabulary usage tracker count as recently practised. This is a repetition-reduction signal, not a mastery or correctness judgement.

## Cross-conversation coaching context

- Alongside the six-message continuity window, Gabroo checks the learner's saved vocabulary usage from the previous 30 days in other conversations, limited to currently active saved-word candidates.
- The aggregate includes detected uses, distinct conversation count, and sentence-context attempts. It is used only as a coarse prior-exposure signal; Gabroo is encouraged to offer a new personal or contrasting context rather than automatically repeating a basic introduction.
- Recent use in the current conversation takes priority over cross-conversation history, so a just-practised word is not prompted again merely because older history also exists.
- This history never establishes correctness, retention, or mastery. It does not change review scheduling, proficiency level, or vocabulary status.

## Graduated vocabulary transfer prompts

- For a saved word with prior detected use but no earlier sentence-context attempt, Gabroo can invite the learner to create an original short sentence rather than repeat a definition.
- If sentence-context attempts exist in prior conversations, Gabroo can ask for a new personal or everyday context and use the learner's actual response to judge whether the meaning and phrasing fit.
- When the usage history spans at least two earlier conversations and contains at least three sentence-context attempts, Gabroo can offer a more demanding transfer opportunity, such as a genuinely different situation or a contrast with a related expression.
- These thresholds select a teaching prompt only. They are not mastery thresholds, learner scores, or evidence that previous uses were correct. Any judgement about the current attempt must come from the learner's actual response and remain separate from spaced repetition.

## Three-dimension transfer feedback

When a learner's latest message meets the sentence-context heuristic, Gabroo receives a response-time review rubric that considers:

1. **Meaning fit:** whether the vocabulary expresses the learner's apparent intended meaning
2. **Grammar:** whether the form and position fit the sentence
3. **Context and naturalness:** whether the expression plausibly fits the situation

These dimensions are considered independently. Feedback should preserve the learner's intended meaning, focus on the most useful issue, and ask for clarification rather than guessing when intent is ambiguous. If the use appears appropriate across all dimensions, Gabroo should acknowledge the specific success without manufacturing an error.

This is model-guided conversational feedback, not a separately verified assessment engine. It produces no numeric score, mastery label, CEFR claim, proficiency update, or spaced-repetition change. The sentence-length detector only decides when to offer the rubric; it does not establish correctness.

## Persistent vocabulary evidence record

The learner-facing API exposes a per-word evidence projection at `GET /api/v1/vocabulary/evidence`. It reads the existing persisted review, conversation-usage, and structured Gabroo feedback records and keeps their evidence classes separate:

- **Learner self-ratings:** review count, counts for Again/Hard/Good/Easy, latest rating, and latest review time. These are learner-reported recall signals.
- **Detected usage:** total learner-authored occurrences, mentions, sentence-context attempts, distinct conversations, and latest detected use. These are text-occurrence/context signals.
- **Contextual feedback:** explicitly reports that structured feedback is not yet persisted. Gabroo's conversational response-time rubric must not be represented as a saved assessment result.
- **Mastery status:** remains `not_assessed`; no aggregate score or mastery claim is derived from these signals.

The mobile saved-word cards display the review and detected-use evidence separately and disclose that contextual feedback is not yet stored as structured assessment evidence. The projection is derived from durable source events rather than copying them into a second mutable ledger, avoiding duplicate or contradictory evidence.

## Structured contextual feedback persistence

Migration `0035_learner_vocabulary_feedback.sql` adds one feedback record per saved vocabulary item and learner-authored message. For eligible `sentence_attempt` messages, the provider is asked for a JSON response containing the learner-facing reply plus separate `meaning_fit`, `grammar`, and `context_naturalness` dimensions. At most five matched vocabulary items are sent for structured evaluation per turn to keep the response bounded; ordinary usage detection can still record other matches. Each dimension is constrained to `appropriate`, `needs_work`, or `unclear`, with one bounded feedback note.

The API validates the response shape, rejects malformed payloads, ignores vocabulary IDs that were not detected in the current learner message, and prevents duplicate records for the same vocabulary item/message. Persistence is in the same database transaction as the learner and assistant conversation messages. If the provider rejects the optional JSON response mode, the API retries the same turn without that constraint. If the provider then returns ordinary conversational text or omits valid evaluations, the conversational reply is still saved and no feedback record is created.

These records are **model-generated coaching feedback**, not independent assessment. Validation confirms schema and linkage only; it does not establish that the model's judgement is correct. The evidence endpoint exposes the latest dimensions and feedback note while keeping the source distinct from learner self-ratings and detected usage. Mastery remains `not_assessed`, and these records do not change proficiency or spaced-repetition scheduling.

## Per-word learning timeline

The authenticated `GET /api/v1/vocabulary/:id/history` endpoint returns up to the latest 50 events for an active vocabulary item owned by the learner. It combines review ratings, detected chat mentions/sentence-context attempts, and structured Gabroo feedback in timestamp order. The route first verifies item ownership, learning direction, and active status; each event query is then scoped to that learner and item.

The mobile vocabulary collection exposes this as an on-demand timeline. Events remain explicitly labelled by source: self-ratings are learner reports, usage events are text-detection signals, and contextual feedback is model-generated. The timeline does not collapse these sources into a score, infer mastery, or alter spaced repetition.

## Cross-conversation vocabulary transfer report

The per-word history response also includes a descriptive coaching summary built from the latest 30 persisted `learner_vocabulary_feedback` records for that item. It counts `appropriate`, `needs_work`, and `unclear` model feedback separately for meaning fit, grammar, and contextual naturalness, and reports how many distinct conversations contained a `needs_work` note for each dimension.

A dimension is labelled a **repeated coaching focus** only when `needs_work` appears in at least two distinct conversations within that latest-30 sample. Repeated notes in one conversation do not qualify. This is a prompt for Gabroo to vary or revisit practice, not proof of a persistent learner weakness, a learning trend, or a transfer failure. The report includes no combined score, mastery label, proficiency change, or scheduling change. When no structured feedback exists, the report explicitly returns `insufficient_feedback`.

The mobile timeline displays this report alongside the underlying event history and labels it as model-generated coaching. Counts describe only the latest 30 available feedback records, not necessarily the learner's full history.

## Adaptive vocabulary practice launch

The saved-word collection offers an adaptive practice action that fetches the per-word transfer report before opening Gabroo. Dimensions marked as repeated coaching focus in at least two distinct conversations are passed as bounded practice hints (maximum two dimensions). The prompt asks Gabroo to choose a fresh everyday speaking activity around those dimensions, while explicitly treating prior model feedback as tentative and listening to the learner's current answer rather than repeating an old correction.

The practice prompt still incorporates the learner's latest spaced-repetition rating and recall signal. The adaptive focus only shapes the conversational exercise; it does not modify ratings, vocabulary records, proficiency, or review scheduling. The ordinary practice link remains available when learners do not want the adaptive flow.

## Multi-word conversational challenges

From the saved-word collection, learners can select two or three active vocabulary items and start a multi-word Gabroo conversation challenge. Before launch, the app retrieves each selected word's transfer report and includes only recurring coaching dimensions as tentative guidance. The challenge prompt gives Gabroo the words and meanings, asks for one believable everyday role-play, and encourages the learner to use the words across separate turns rather than forcing them into one sentence.

Gabroo is instructed to respond to meaning first, keep feedback separate for each target word, offer at most one concise correction for a word in a turn, and create a later conversational opening if a selected word has not yet appeared. The challenge is conversational practice, not a checklist, score, proficiency assessment, or automatic spaced-repetition update. Saved-word text is normalized and bounded before it is included in the prompt; no more than three words are sent.

## Conversation-scoped multi-word challenge tracking

Each multi-word challenge carries the selected active vocabulary item IDs into Gabroo. Once a conversation exists, the mobile app requests a learner-authenticated report scoped to that exact conversation and those two or three selected words. The API verifies conversation ownership, current learning direction, active word ownership, and the paid learner entitlement before returning the report.

Challenge registration runs inside a database transaction and takes a conversation-scoped PostgreSQL advisory lock before checking or inserting the selected set. This serializes competing registrations for the same conversation: an identical retry is idempotent, while a different concurrent selection receives a conflict instead of mixing words from two challenges.

The selected-word association is persisted by migration 0037 in `learner_vocabulary_challenge_items`, linking the learner, conversation and selected saved words. The report itself is derived from existing durable events in `learner_vocabulary_usage` and `learner_vocabulary_feedback`; it does not create a duplicate event ledger. It reports detected occurrences, mentions, sentence-context attempts, and the latest structured Gabroo feedback independently for each selected word. Words not yet detected remain visible as “not yet detected”; they are not labelled failed or weak. The mobile challenge panel refreshes after each successful learner turn and can reload the selected-word report when the conversation is reopened.

Gabroo also derives a small next-speaking suggestion from the recent challenge history. A dimension is called a recurring practice opportunity only when model-generated `needs_work` feedback appears in at least two distinct role-plays that contain a sentence-context attempt. Selected words not detected in at least two sessions can be offered for another attempt, but this is not treated as evidence of inability. The resulting prompt is editable by the learner before sending; no proficiency score, mastery status, or automatic level change is created.

The authenticated `GET /api/v1/vocabulary/challenge-history` endpoint returns the learner's 20 most recently updated challenge conversations, grouped by conversation and selected word. It joins only conversations and vocabulary items owned by the authenticated learner; archived selected words remain visible as historical selections. Each word keeps detected occurrences, sentence-context attempts, and latest Gabroo feedback separate. The Gabroo screen shows the five most recent sessions and refreshes this history after a challenge turn. This is an activity history, not a score or mastery assessment.

The saved-word timeline also records each registered challenge selection separately from detected word-use events. When preparing a later multi-word challenge, the mobile app reads the latest timeline events for each selected word, counts distinct earlier challenge conversations and detected occurrences within those conversations, and passes those counts to Gabroo as limited activity context. Gabroo is asked to choose a fresh everyday setting and not infer correctness, improvement, or mastery from those counts. The timeline is limited to its latest 50 events, so these counts describe the available recent sample rather than a complete lifetime total.

A detected occurrence only means the saved term appeared in a learner-authored message. A sentence-context attempt is heuristic and does not verify meaning or grammar. Structured feedback is model-generated and not independently verified. The report does not assign scores, mastery labels, or proficiency levels, and it does not alter spaced-repetition schedules.

## Interpretation limits

A match means the target-language text appeared in the learner's message. It does not prove the learner used the word with the intended meaning, used it grammatically, or mastered it. It is not an assessment score and must not change a learner's level or spaced-repetition schedule automatically. Different conversations are only a coarse context signal; they do not prove the learner transferred the word correctly to a new real-world situation. A `sentence_attempt` is only a sentence-length/context heuristic: it does not assess grammar, intended meaning, originality, or correctness. Questions and short mentions remain mentions, while a longer message can still contain an incorrect use. Gabroo should use it only as a gentle practice signal and ask for another example when meaning is unclear.
