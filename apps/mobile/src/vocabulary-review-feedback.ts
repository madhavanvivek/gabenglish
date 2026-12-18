export function formatVocabularyNextReview(dueAt: string, now = new Date()): string {
  const due = new Date(dueAt);
  if (!Number.isFinite(due.getTime())) return "at the next scheduled review";

  const difference = due.getTime() - now.getTime();
  if (difference === 0) return "due now";

  const absoluteDifference = Math.abs(difference);
  if (absoluteDifference < 60_000) {
    return difference < 0 ? "just overdue" : "in less than a minute";
  }

  const minutes = Math.ceil(absoluteDifference / 60_000);
  const prefix = difference < 0 ? "overdue by about " : "in about ";

  if (minutes < 60) return prefix + minutes + " minute" + (minutes === 1 ? "" : "s");

  const hours = Math.ceil(minutes / 60);
  if (hours < 24) return prefix + hours + " hour" + (hours === 1 ? "" : "s");

  const days = Math.ceil(hours / 24);
  return prefix + days + " day" + (days === 1 ? "" : "s");
}
