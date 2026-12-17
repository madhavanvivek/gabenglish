export type NextLearningStepInput = {
 dueVocabularyCount: number;
 nextLesson: { id: string; title: string; kind: "resume" | "next" } | null;
};
export type NextLearningStep = {
 kind: "vocabulary" | "lesson" | "conversation";
 title: string;
 description: string;
 actionLabel: string;
 href: "/vocabulary" | `/lesson/${string}` | "/gabroo";
};
export function getNextLearningStep(input: NextLearningStepInput): NextLearningStep {
 const dueCount = Number.isFinite(input.dueVocabularyCount) ? Math.max(0, Math.floor(input.dueVocabularyCount)) : 0;
 if (dueCount > 0) {
  return {
   kind: "vocabulary",
   title: "Give your saved words a quick review",
   description: `${dueCount} saved ${dueCount === 1 ? "word is" : "words are"} due. A short review helps you revisit them at the right time.`,
   actionLabel: "Review saved words",
   href: "/vocabulary"
  };
 }
 const lesson = input.nextLesson;
 const hasValidLesson = lesson !== null &&
  typeof lesson.id === "string" && lesson.id.trim().length > 0 &&
  typeof lesson.title === "string" && lesson.title.trim().length > 0 &&
  (lesson.kind === "resume" || lesson.kind === "next");
 if (hasValidLesson) {
  return {
   kind: "lesson",
   title: lesson.kind === "resume" ? "Pick up your lesson" : "Continue your learning path",
   description: lesson.title.trim(),
   actionLabel: lesson.kind === "resume" ? "Resume lesson" : "Start next lesson",
   href: `/lesson/${encodeURIComponent(lesson.id.trim())}`
  };
 }
 return {
  kind: "conversation",
  title: "Keep your English moving",
  description: "No lesson is waiting right now. Have a relaxed speaking practice with Gabroo.",
  actionLabel: "Talk to Gabroo",
  href: "/gabroo"
 };
}
