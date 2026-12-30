import { describe, test, expect } from 'vitest';
import { getMonthRange, calculateValueAsOfEachMonth, getAxisTicks } from './chart-stats.js';

describe('getMonthRange', () => {
  test('lists every month across a year boundary, including both ends', () => {
    expect(getMonthRange('2023-11-20', '2024-02-01')).toEqual(['2023-11', '2023-12', '2024-01', '2024-02']);
  });

  test('returns one month when both dates share it', () => {
    expect(getMonthRange('2024-12-01', '2024-12-31')).toEqual(['2024-12']);
  });
});

describe('calculateValueAsOfEachMonth', () => {
  const months = ['2024-01', '2024-02', '2024-03'];
  const getAcquisitionDate = copy => copy.acquisitionDate;

  test('recalculates from the plays logged by the end of each month', () => {
    const plays = [{ date: '2024-01-31' }, { date: '2024-03-01' }, { date: '2024-03-15' }];

    expect(calculateValueAsOfEachMonth([], plays, months, getAcquisitionDate, (_, playsAsOfMonth) => playsAsOfMonth.length)).toEqual([
      { month: '2024-01', value: 1 },
      { month: '2024-02', value: 1 },
      { month: '2024-03', value: 3 },
    ]);
  });

  test('recalculates from the copies held by the end of each month, counting undated copies throughout', () => {
    const games = [
      { id: 1, copies: [{ acquisitionDate: '2024-02-10' }, { acquisitionDate: '2024-03-10' }] },
      { id: 2, copies: [{ acquisitionDate: null }] },
    ];
    const countCopies = gamesAsOfMonth => gamesAsOfMonth.reduce((total, game) => total + game.copies.length, 0);

    const result = calculateValueAsOfEachMonth(games, [], months, getAcquisitionDate, countCopies);

    expect(result.map(point => point.value)).toEqual([1, 2, 3]);
    expect(games[0].copies).toHaveLength(2);
  });
});

describe('getAxisTicks', () => {
  test.each([
    [1, [0, 1]],
    [3, [0, 1, 2, 3]],
    [16, [0, 5, 10, 15, 20]],
    [298, [0, 100, 200, 300]],
    [2426, [0, 1000, 2000, 3000]],
  ])('covers zero to %s with round steps', (max, ticks) => {
    expect(getAxisTicks(0, max)).toEqual(ticks);
  });

  test('never steps by less than one', () => {
    expect(getAxisTicks(0, 0.4)).toEqual([0, 1]);
  });

  test('starts at the round step below a minimum above zero', () => {
    expect(getAxisTicks(6.4, 8.1)).toEqual([6, 7, 8, 9]);
  });

  test('returns two ticks when every value is the same whole number', () => {
    expect(getAxisTicks(7, 7)).toEqual([7, 8]);
  });
});
