export function formatVocabularyNextReview(dueAt: string, now = new Date()): string {
  const due = new Date(dueAt);
  if (!Number.isFinite(due.getTime())) return "at the next scheduled review";
  const remaining = Math.max(1, Math.ceil((due.getTime() - now.getTime()) / 60_000));
  if (remaining < 60) return `in about ${remaining} minute${remaining === 1 ? "" : "s"}`;
  const hours = Math.ceil(remaining / 60);
  if (hours < 24) return `in about ${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.ceil(hours / 24);
  return `in about ${days} day${days === 1 ? "" : "s"}`;
}
