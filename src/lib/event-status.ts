/** The CMS stores a day as 12:00 UTC. A night runs into the next morning, so it ends a day later. */
export const RUNNING_HOURS = 24;

/**
 * "upcoming" and "past" follow from the date; "draft" and "cancelled" are decisions somebody
 * made and stay as they are.
 */
export function eventStatus<T>(
  status: T,
  date: unknown,
  now = Date.now(),
): T | "upcoming" | "past" {
  if (status !== "upcoming" && status !== "past") return status;
  const start = typeof date === "string" || date instanceof Date ? new Date(date).getTime() : NaN;
  if (Number.isNaN(start)) return status;
  return start + RUNNING_HOURS * 60 * 60 * 1000 < now ? "past" : "upcoming";
}
