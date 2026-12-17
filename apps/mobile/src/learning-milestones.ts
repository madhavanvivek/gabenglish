export type LearningMilestoneInput = {
 completedLessons: number;
 courses: Array<{ totalLessons: number; completedLessons: number }>;
 vocabularyReviewsLast7Days: number;
 vocabularyPracticeDaysLast7Days: number;
};
export type LearningMilestone = {
 id: "first-lesson" | "course-complete" | "vocabulary-reviews" | "practice-rhythm";
 title: string;
 description: string;
 achieved: boolean;
 progressLabel: string;
};
function safeCount(value: number, maximum = Number.MAX_SAFE_INTEGER): number {
 if (!Number.isFinite(value)) return 0;
 return Math.max(0, Math.min(maximum, Math.floor(value)));
}
export function getLearningMilestones(input: LearningMilestoneInput): LearningMilestone[] {
 const completedLessons = safeCount(input.completedLessons);
 const reviews = safeCount(input.vocabularyReviewsLast7Days);
 const practiceDays = safeCount(input.vocabularyPracticeDaysLast7Days, 7);
 const completedCourse = input.courses.some(course =>
  Number.isFinite(course.totalLessons) && Number.isFinite(course.completedLessons) &&
  course.totalLessons > 0 && course.completedLessons >= course.totalLessons
 );
 return [
  { id: "first-lesson", title: "First lesson completed", description: "You finished a published lesson.", achieved: completedLessons >= 1, progressLabel: completedLessons >= 1 ? "Achieved" : "Complete your first lesson" },
  { id: "course-complete", title: "Course completed", description: "Every published lesson in a course is complete.", achieved: completedCourse, progressLabel: completedCourse ? "Achieved" : "Finish all lessons in one course" },
  { id: "vocabulary-reviews", title: "10 vocabulary reviews", description: "Build recall with ten recorded reviews in a rolling seven-day period.", achieved: reviews >= 10, progressLabel: reviews >= 10 ? "Achieved" : `${reviews}/10 reviews in the last 7 days` },
  { id: "practice-rhythm", title: "Practice on 3 days", description: "Return to vocabulary review on three different days in the last seven days.", achieved: practiceDays >= 3, progressLabel: practiceDays >= 3 ? "Achieved" : `${practiceDays}/3 practice days in the last 7 days` }
 ];
}
