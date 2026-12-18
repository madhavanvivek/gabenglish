/** Normalize untrusted progress counters before they reach learner-facing UI or recommendations. */
export function normalizeNonNegativeCount(value:unknown,maximum=Number.MAX_SAFE_INTEGER):number {
 if(typeof value!=="number"||!Number.isSafeInteger(value)||value<0)return 0;
 if(!Number.isSafeInteger(maximum)||maximum<0)return value;
 return Math.min(value,maximum);
}

/** Clamp a server-provided course progress percentage to a renderable finite value. */
export function normalizePercentage(value:unknown):number {
 return typeof value==="number"&&Number.isFinite(value)?Math.max(0,Math.min(100,value)):0;
}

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
 const dueCount = Number.isSafeInteger(input.dueVocabularyCount) && input.dueVocabularyCount > 0
  ? input.dueVocabularyCount
  : 0;
 if (dueCount > 0) {
  return {
   kind: "vocabulary",
   title: "Give your saved words a quick review",
   description: `${dueCount} saved ${dueCount === 1 ? "word is" : "words are"} due. A short review helps you revisit them at the right time.`,
   actionLabel: "Review saved words",
   href: "/vocabulary"
  };
 }
 const lessonId = typeof input.nextLesson?.id === "string" ? input.nextLesson.id.trim() : "";
 const lessonTitle = typeof input.nextLesson?.title === "string" ? input.nextLesson.title.trim() : "";
 const hasUsableLesson = lessonId.length > 0
  && lessonTitle.length > 0
  && (input.nextLesson?.kind === "resume" || input.nextLesson?.kind === "next");
 if (hasUsableLesson && input.nextLesson) {
  return {
   kind: "lesson",
   title: input.nextLesson.kind === "resume" ? "Pick up your lesson" : "Continue your learning path",
   description: lessonTitle,
   actionLabel: input.nextLesson.kind === "resume" ? "Resume lesson" : "Start next lesson",
   href: `/lesson/${encodeURIComponent(lessonId)}`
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

/** Convert two untrusted event counts into a bounded percentage. */
export function normalizeCountRatioPercentage(numerator:unknown,denominator:unknown):number {
 if(typeof numerator!=="number"||!Number.isSafeInteger(numerator)||numerator<0)return 0;
 if(typeof denominator!=="number"||!Number.isSafeInteger(denominator)||denominator<=0)return 0;
 return Math.round(Math.min(numerator,denominator)/denominator*100);
}
