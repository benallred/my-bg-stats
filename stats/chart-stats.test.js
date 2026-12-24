import { describe, test, expect } from 'vitest';
import {
  getPlayTotalsByYear,
  getPlayTotalsByMonth,
  getPlayTotalsByWeekday,
  getRatingDistribution,
} from './chart-stats.js';

const plays = [
  { gameId: 1, date: '2022-12-31', durationMin: 90 }, // Saturday
  { gameId: 1, date: '2024-01-01', durationMin: 60 }, // Monday
  { gameId: 2, date: '2024-01-01', durationMin: 30 }, // Monday, same session
  { gameId: 2, date: '2024-01-08', durationMin: 45 }, // Monday
  { gameId: 1, date: '2024-12-01', durationMin: 20 }, // Sunday
];

describe('getPlayTotalsByYear', () => {
  test('totals each year and keeps years without plays', () => {
    expect(getPlayTotalsByYear(plays)).toEqual([
      { key: 2022, minutes: 90, sessions: 1, plays: 1 },
      { key: 2023, minutes: 0, sessions: 0, plays: 0 },
      { key: 2024, minutes: 155, sessions: 3, plays: 4 },
    ]);
  });

  test('returns nothing when there are no plays', () => {
    expect(getPlayTotalsByYear([])).toEqual([]);
  });
});

describe('getPlayTotalsByMonth', () => {
  test('returns all twelve months of the year, ignoring other years', () => {
    const result = getPlayTotalsByMonth(plays, 2024);

    expect(result.map(month => month.key)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(result[0]).toEqual({ key: 1, minutes: 135, sessions: 2, plays: 3 });
    expect(result[1]).toEqual({ key: 2, minutes: 0, sessions: 0, plays: 0 });
    expect(result[11]).toEqual({ key: 12, minutes: 20, sessions: 1, plays: 1 });
  });
});

describe('getPlayTotalsByWeekday', () => {
  test('totals all years from Sunday to Saturday', () => {
    const result = getPlayTotalsByWeekday(plays);

    expect(result.map(day => day.key)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(result[0]).toEqual({ key: 0, minutes: 20, sessions: 1, plays: 1 });
    expect(result[1]).toEqual({ key: 1, minutes: 135, sessions: 2, plays: 3 });
    expect(result[6]).toEqual({ key: 6, minutes: 90, sessions: 1, plays: 1 });
  });

  test('filters by year', () => {
    expect(getPlayTotalsByWeekday(plays, 2024)[6]).toEqual({
      key: 6,
      minutes: 0,
      sessions: 0,
      plays: 0,
    });
  });
});

describe('getRatingDistribution', () => {
  test('counts games per rating and floors fractional ratings', () => {
    const result = getRatingDistribution([
      { rating: 1 },
      { rating: 6 },
      { rating: 6.5 },
      { rating: 10 },
    ]);

    expect(result.map(item => item.rating)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(result.map(item => item.count)).toEqual([1, 0, 0, 0, 0, 2, 0, 0, 0, 1]);
  });

  test('ignores unrated games', () => {
    const result = getRatingDistribution([{ rating: null }, { rating: undefined }]);
    expect(result.every(item => item.count === 0)).toBe(true);
  });
});
