import type {GabrooConversationMode} from "./auth-api";

/** Choose a teaching mode that matches the entry point before the learner starts a conversation. */
export function getInitialGabrooMode(input:{
 isLessonTransfer:boolean;
 hasLessonContext:boolean;
 hasVocabularyChallenge:boolean;
 hasVocabularyPracticePrompt:boolean;
}):GabrooConversationMode{
 if(input.isLessonTransfer)return "role_play";
 if(input.hasLessonContext)return "topic_practice";
 if(input.hasVocabularyChallenge||input.hasVocabularyPracticePrompt)return "vocabulary_building";
 return "gentle_correction";
}
