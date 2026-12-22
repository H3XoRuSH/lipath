import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyDailyProgress, getDailyStreak } from './storage';

function savedDay(dateKey: string, expertCleared = true): string {
  const progress = createEmptyDailyProgress(dateKey);
  progress.blocks.normal.cleared = true;
  progress.blocks.expert.cleared = expertCleared;
  return JSON.stringify(progress);
}

function mockHistory(history: Record<string, string>) {
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => history[key.replace('lipath:daily:v3:', '')] ?? null,
    },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('Daily streak', () => {
  it('starts at zero and counts today as soon as both modes are cleared', () => {
    mockHistory({});
    expect(getDailyStreak('2027-01-01', false)).toBe(0);
    expect(getDailyStreak('2027-01-01', true)).toBe(1);
  });

  it('preserves consecutive saved clears until the current day is completed', () => {
    mockHistory({
      '2026-12-30': savedDay('2026-12-30'),
      '2026-12-31': savedDay('2026-12-31'),
    });
    expect(getDailyStreak('2027-01-01', false)).toBe(2);
    expect(getDailyStreak('2027-01-01', true)).toBe(3);
  });

  it('breaks the streak after a missing or partially cleared day', () => {
    mockHistory({
      '2026-12-29': savedDay('2026-12-29'),
      '2026-12-30': savedDay('2026-12-30', false),
    });
    expect(getDailyStreak('2026-12-31', false)).toBe(0);
    expect(getDailyStreak('2027-01-01', true)).toBe(1);
  });

  it('keeps the known streak if an older record is malformed', () => {
    mockHistory({
      '2026-12-30': 'invalid JSON',
      '2026-12-31': savedDay('2026-12-31'),
    });
    expect(getDailyStreak('2027-01-01', true)).toBe(2);
  });

  it('returns safely when given an invalid date key', () => {
    mockHistory({
      '2026-12-31': savedDay('2026-12-31'),
    });
    expect(getDailyStreak('not-a-date', false)).toBe(0);
    expect(getDailyStreak('not-a-date', true)).toBe(1);
  });
});
