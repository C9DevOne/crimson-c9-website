/** A night that starts at 22:00 is still running at 4:00, so an event only ends after this. */
const RUNNING_HOURS = 12;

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
