import type {GabrooConversationMode} from "./gabroo-conversations.js";

/** Lesson role-play is the spoken-transfer path; ordinary lesson support remains text-capable. */
export function requiresVerifiedSpeakingAttempt(input:{
 mode:GabrooConversationMode;
 currentLessonId:string|null;
 currentExerciseId:string|null;
}):boolean {
 return input.mode==="role_play"&&input.currentLessonId!==null&&input.currentExerciseId===null;
}
