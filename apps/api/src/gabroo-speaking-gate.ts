import type {GabrooConversationMode} from "./gabroo-conversations.js";

/** Lesson role-play is the spoken-transfer path; ordinary lesson support remains text-capable. */
export function requiresVerifiedSpeakingAttempt(input:{
 mode:GabrooConversationMode;
 currentLessonId:string|null;
 currentExerciseId:string|null;
}):boolean {
 return input.mode==="role_play"&&input.currentLessonId!==null&&input.currentExerciseId===null;
}

/** Prevent changing a lesson-transfer conversation into a text-capable mode. */
export function canChangeLessonTransferMode(input:{currentMode:GabrooConversationMode;nextMode:GabrooConversationMode|undefined;currentLessonId:string|null;currentExerciseId:string|null}):boolean {
 if(!input.nextMode)return true;
 return !requiresVerifiedSpeakingAttempt({mode:input.currentMode,currentLessonId:input.currentLessonId,currentExerciseId:input.currentExerciseId})||input.nextMode==="role_play";
}
