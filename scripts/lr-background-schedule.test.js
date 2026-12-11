'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveDueSlot, calculateNextFixedDueAt } = require('./lr-background-schedule');

const MIN = 60_000;

test('first run is immediately due and establishes a schedule slot', () => {
  const now = 1_000_000;
  const result = resolveDueSlot({}, 15, now);
  assert.equal(result.isDue, true);
  assert.equal(result.dueAt, now);
  assert.equal(result.sameSchedule, false);
});

test('unchanged interval preserves the existing fixed nextDueAt', () => {
  const due = 2_000_000;
  const result = resolveDueSlot({ nextDueAt: due, scheduledIntervalMinutes: 15, lastGeneratedAt: due - 15 * MIN }, 15, due - 2 * MIN);
  assert.equal(result.isDue, false);
  assert.equal(result.dueAt, due);
  assert.equal(result.sameSchedule, true);
});

test('a late worker still claims the original due slot', () => {
  const due = 2_000_000;
  const result = resolveDueSlot({ nextDueAt: due, scheduledIntervalMinutes: 15 }, 15, due + 20 * MIN);
  assert.equal(result.isDue, true);
  assert.equal(result.dueAt, due);
});

test('changing interval starts a new schedule from last successful generation', () => {
  const last = 2_000_000;
  const result = resolveDueSlot({ nextDueAt: last + 15 * MIN, scheduledIntervalMinutes: 15, lastGeneratedAt: last }, 30, last + 20 * MIN);
  assert.equal(result.dueAt, last + 30 * MIN);
  assert.equal(result.isDue, false);
  assert.equal(result.sameSchedule, false);
});

test('next slot remains on the original 15-minute grid after a delayed run', () => {
  const scheduledAt = Date.UTC(2026, 11, 11, 5, 15, 0);
  const completedAt = Date.UTC(2026, 11, 11, 5, 35, 0);
  const result = calculateNextFixedDueAt(scheduledAt, 15, completedAt);
  assert.equal(result.nextDueAt, Date.UTC(2026, 11, 11, 5, 45, 0));
  assert.equal(result.skippedSlots, 1);
});

test('missed slots are skipped instead of producing a catch-up burst', () => {
  const scheduledAt = Date.UTC(2026, 11, 11, 5, 0, 0);
  const completedAt = Date.UTC(2026, 11, 11, 5, 49, 0);
  const result = calculateNextFixedDueAt(scheduledAt, 15, completedAt);
  assert.equal(result.nextDueAt, Date.UTC(2026, 11, 11, 6, 0, 0));
  assert.equal(result.skippedSlots, 3);
});

test('invalid intervals are safely clamped to the supported range', () => {
  assert.equal(resolveDueSlot({}, 1, 10).intervalMinutes, 15);
  assert.equal(resolveDueSlot({}, 9999, 10).intervalMinutes, 720);
});
