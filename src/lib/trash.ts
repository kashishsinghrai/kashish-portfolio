export const TRASH_RETENTION_DAYS = 30;

export function getTrashCutoffDate(days = TRASH_RETENTION_DAYS): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

export function getRemainingTrashDays(
  deletedAt: Date,
  days = TRASH_RETENTION_DAYS,
): number {
  const purgeAt = deletedAt.getTime() + days * 24 * 60 * 60 * 1000;
  return Math.max(0, Math.ceil((purgeAt - Date.now()) / (24 * 60 * 60 * 1000)));
}
