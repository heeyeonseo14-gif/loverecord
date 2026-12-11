'use strict';

const MIN_INTERVAL_MINUTES = 15;
const MAX_INTERVAL_MINUTES = 720;

function clampIntervalMinutes(value) {
  const number = Number(value);
  const safe = Number.isFinite(number) && number > 0 ? Math.round(number) : MIN_INTERVAL_MINUTES;
  return Math.max(MIN_INTERVAL_MINUTES, Math.min(MAX_INTERVAL_MINUTES, safe));
}

/**
 * Resolve the next fixed cadence slot.
 * - Keep nextDueAt as the schedule anchor while the interval is unchanged.
 * - When the interval changes, start a new cadence from lastGeneratedAt.
 * - A failed generation must not call the advancement helper, so the overdue
 *   slot remains due and can be retried on the next worker poll.
 */
function resolveDueSlot(data = {}, intervalMinutes, now = Date.now()) {
  const interval = clampIntervalMinutes(intervalMinutes);
  const intervalMs = interval * 60_000;
  const lastGeneratedAt = Number(data.lastGeneratedAt) || 0;
  const storedNextDueAt = Number(data.nextDueAt) || 0;
  const previousInterval = Number(data.scheduledIntervalMinutes) || 0;
  const sameSchedule = storedNextDueAt > 0 && previousInterval === interval;
  const dueAt = sameSchedule
    ? storedNextDueAt
    : (lastGeneratedAt > 0 ? lastGeneratedAt + intervalMs : 0);

  return {
    intervalMinutes: interval,
    sameSchedule,
    dueAt: dueAt || now,
    isDue: !dueAt || dueAt <= now,
    intervalMs
  };
}

/**
 * Advance from the intended schedule slot, not the actual completion time.
 * Missed slots are skipped (never burst-replayed), preserving the cadence grid.
 */
function calculateNextFixedDueAt(scheduledAt, intervalMinutes, completedAt = Date.now()) {
  const interval = clampIntervalMinutes(intervalMinutes);
  const intervalMs = interval * 60_000;
  const base = Number(scheduledAt);
  if (!Number.isFinite(base) || base <= 0) throw new TypeError('scheduledAt must be a positive timestamp.');

  let nextDueAt = base + intervalMs;
  let skippedSlots = 0;
  if (nextDueAt <= completedAt) {
    skippedSlots = Math.floor((completedAt - nextDueAt) / intervalMs) + 1;
    nextDueAt += skippedSlots * intervalMs;
  }
  return { nextDueAt, skippedSlots, intervalMinutes: interval };
}

module.exports = { MIN_INTERVAL_MINUTES, MAX_INTERVAL_MINUTES, clampIntervalMinutes, resolveDueSlot, calculateNextFixedDueAt };
