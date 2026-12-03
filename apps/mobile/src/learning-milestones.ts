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
export function getLearningMilestones(input: LearningMilestoneInput): LearningMilestone[] {
 const completedLessons = Math.max(0, Math.floor(input.completedLessons));
 const reviews = Math.max(0, Math.floor(input.vocabularyReviewsLast7Days));
 const practiceDays = Math.max(0, Math.min(7, Math.floor(input.vocabularyPracticeDaysLast7Days)));
 const completedCourse = input.courses.some(course =>
  course.totalLessons > 0 && course.completedLessons >= course.totalLessons
 );
 return [
  { id: "first-lesson", title: "First lesson completed", description: "You finished a published lesson.", achieved: completedLessons >= 1, progressLabel: completedLessons >= 1 ? "Achieved" : "Complete your first lesson" },
  { id: "course-complete", title: "Course completed", description: "Every published lesson in a course is complete.", achieved: completedCourse, progressLabel: completedCourse ? "Achieved" : "Finish all lessons in one course" },
  { id: "vocabulary-reviews", title: "10 vocabulary reviews", description: "Build recall with ten recorded reviews in a rolling seven-day period.", achieved: reviews >= 10, progressLabel: reviews >= 10 ? "Achieved" : `${reviews}/10 reviews in the last 7 days` },
  { id: "practice-rhythm", title: "Practice on 3 days", description: "Return to vocabulary review on three different days in the last seven days.", achieved: practiceDays >= 3, progressLabel: practiceDays >= 3 ? "Achieved" : `${practiceDays}/3 practice days in the last 7 days` }
 ];
}
