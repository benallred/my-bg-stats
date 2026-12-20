import { describe, test, expect } from 'vitest';
import {
  calculateHIndexExactlyRightPlays,
  calculateStaircaseLevelExactlyRightPlays,
  calculatePeopleHIndexExactlyRightPlays,
} from './exactly-right-plays.js';
import { Metric } from './constants.js';

function makePlays(gameId, count, { durationMin = 60, sameDay = false, year = 2024 } = {}) {
  return Array.from({ length: count }, (_, i) => ({
    gameId,
    date: sameDay ? `${year}-01-01` : `${year}-01-${String(i + 1).padStart(2, '0')}`,
    durationMin,
    players: [],
  }));
}

describe('calculateHIndexExactlyRightPlays', () => {
  test('sums the shortfall of the top games against the next h-index', () => {
    // Play counts [5, 3, 2, 1] -> h-index 2, target 3; shortfalls 0 + 0 + 1 = 1
    const plays = [
      ...makePlays(1, 5),
      ...makePlays(2, 3),
      ...makePlays(3, 2),
      ...makePlays(4, 1),
    ];
    expect(calculateHIndexExactlyRightPlays(plays, null, Metric.PLAYS)).toEqual({
      target: 3,
      exactlyRightPlays: 1,
    });
  });

  test('counts unplayed ranks at the full target', () => {
    // Play counts [4] -> h-index 1, target 2; shortfalls 0 + 2 = 2
    expect(calculateHIndexExactlyRightPlays(makePlays(1, 4), null, Metric.PLAYS)).toEqual({
      target: 2,
      exactlyRightPlays: 2,
    });
  });

  test('returns target 1 with shortfall 1 for no plays', () => {
    expect(calculateHIndexExactlyRightPlays([], null, Metric.PLAYS)).toEqual({
      target: 1,
      exactlyRightPlays: 1,
    });
  });

  test('returns the hours shortfall in minutes', () => {
    // Hours [3, 1.5] -> h-index 1, target 2; shortfalls 0 + 30 minutes
    const plays = [
      ...makePlays(1, 3, { durationMin: 60 }),
      ...makePlays(2, 1, { durationMin: 90 }),
    ];
    expect(calculateHIndexExactlyRightPlays(plays, null, Metric.HOURS)).toEqual({
      target: 2,
      exactlyRightPlays: 30,
    });
  });

  test('counts sessions as unique days', () => {
    // Game 1: 4 plays on one day -> 1 session; h-index 1, target 2; shortfall 1 + 2 = 3
    const plays = makePlays(1, 4, { sameDay: true });
    expect(calculateHIndexExactlyRightPlays(plays, null, Metric.SESSIONS)).toEqual({
      target: 2,
      exactlyRightPlays: 3,
    });
  });

  test('only counts plays in the selected year', () => {
    const plays = [
      ...makePlays(1, 5, { year: 2023 }),
      ...makePlays(2, 1, { year: 2024 }),
    ];
    // 2024 counts [1] -> h-index 1, target 2; shortfalls 1 + 2 = 3
    expect(calculateHIndexExactlyRightPlays(plays, 2024, Metric.PLAYS)).toEqual({
      target: 2,
      exactlyRightPlays: 3,
    });
  });
});

describe('calculateStaircaseLevelExactlyRightPlays', () => {
  test('sums the shortfall against a descending staircase for the next level', () => {
    // Play counts [3, 1, 1] -> level 2, target 3; thresholds [3, 2, 1]; shortfalls 0 + 1 + 0 = 1
    const plays = [
      ...makePlays(1, 3),
      ...makePlays(2, 1),
      ...makePlays(3, 1),
    ];
    expect(calculateStaircaseLevelExactlyRightPlays(plays, null, Metric.PLAYS)).toEqual({
      target: 3,
      exactlyRightPlays: 1,
    });
  });

  test('counts unplayed ranks at their full threshold', () => {
    // Play counts [2] -> level 1, target 2; thresholds [2, 1]; shortfalls 0 + 1 = 1
    expect(calculateStaircaseLevelExactlyRightPlays(makePlays(1, 2), null, Metric.PLAYS)).toEqual({
      target: 2,
      exactlyRightPlays: 1,
    });
  });

  test('returns the hours shortfall in minutes', () => {
    // Hours [1.5] -> level 1, target 2; thresholds [120, 60] minutes; shortfalls 30 + 60
    expect(calculateStaircaseLevelExactlyRightPlays(makePlays(1, 1, { durationMin: 90 }), null, Metric.HOURS)).toEqual({
      target: 2,
      exactlyRightPlays: 90,
    });
  });

  test('counts sessions as unique days', () => {
    // Game 1: 3 plays on one day -> 1 session; level 1, target 2; shortfalls 1 + 1 = 2
    expect(calculateStaircaseLevelExactlyRightPlays(makePlays(1, 3, { sameDay: true }), null, Metric.SESSIONS)).toEqual({
      target: 2,
      exactlyRightPlays: 2,
    });
  });
});

describe('calculatePeopleHIndexExactlyRightPlays', () => {
  const SELF_ID = 1;
  const ANON_ID = 99;
  const games = [
    { id: 1, name: 'Game A' },
    { id: 2, name: 'Game B' },
  ];

  test('counts new players needed per game for the next level', () => {
    // Unique players [3, 1] -> People H-Index 1, target 2; shortfalls 0 + 1 = 1
    const plays = [
      { gameId: 1, date: '2024-01-01', durationMin: 60, players: [SELF_ID, 2, 3, 4] },
      { gameId: 2, date: '2024-01-02', durationMin: 60, players: [SELF_ID, 2] },
    ];
    expect(calculatePeopleHIndexExactlyRightPlays(games, plays, SELF_ID, ANON_ID)).toEqual({
      target: 2,
      exactlyRightPlays: 1,
    });
  });

  test('counts anonymous players per occurrence', () => {
    // Game 1: 2 anonymous occurrences -> People H-Index 1, target 2; shortfalls 0 + 2 = 2
    const plays = [
      { gameId: 1, date: '2024-01-01', durationMin: 60, players: [SELF_ID, ANON_ID] },
      { gameId: 1, date: '2024-01-02', durationMin: 60, players: [SELF_ID, ANON_ID] },
    ];
    expect(calculatePeopleHIndexExactlyRightPlays(games, plays, SELF_ID, ANON_ID)).toEqual({
      target: 2,
      exactlyRightPlays: 2,
    });
  });

  test('only counts plays in the selected year', () => {
    const plays = [
      { gameId: 1, date: '2023-01-01', durationMin: 60, players: [SELF_ID, 2, 3] },
      { gameId: 2, date: '2024-01-01', durationMin: 60, players: [SELF_ID] },
    ];
    // 2024 counts [0] -> People H-Index 0, target 1; shortfall 1
    expect(calculatePeopleHIndexExactlyRightPlays(games, plays, SELF_ID, ANON_ID, 2024)).toEqual({
      target: 1,
      exactlyRightPlays: 1,
    });
  });
});
