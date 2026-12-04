# Vocabulary use in Gabroo conversations

Gabenglish records a lightweight practice signal when a learner-authored Gabroo message contains one of the learner's active saved vocabulary items in the target language.

## Detection and storage

- Detection is performed against the learner's submitted message, never Gabroo's generated reply.
- The detector normalizes Unicode text, matches the saved target-language term as a whole token or phrase, and avoids substring matches inside longer words.
- Each matching vocabulary item is recorded at most once per learner message.
- Usage evidence is stored with the vocabulary item, learner, conversation, and learner message. Deleting the related vocabulary item, conversation, or message cascades the evidence.
- The vocabulary screen reports total detected uses and recent uses; saved-word cards show per-word counts.

## Interpretation limits

A match means the target-language text appeared in the learner's message. It does not prove the learner used the word with the intended meaning, used it grammatically, or mastered it. It is not an assessment score and must not change a learner's level or spaced-repetition schedule automatically. Gabroo should use it only as a gentle practice signal and ask for another example when meaning is unclear.
