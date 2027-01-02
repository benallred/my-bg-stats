import { describe, test, expect } from 'vitest';
import { getAffinities, createAffinityComparator, getAffinityRank, getFavoriteChanges } from './affinity.js';

// The first of a month, so a month played today has not decayed
const TODAY = '2026-06-01';
const TWO_YEARS_EARLIER = '2024-06-01';

const baseGame = (id, rating) => ({ id, name: `Game ${id}`, isBaseGame: true, rating });
const play = (gameId, date, durationMin) => ({ gameId, date, durationMin });

describe('getAffinities', () => {
  test('multiplies the rating above the baseline by the fourth root of hours times months', () => {
    const affinities = getAffinities([baseGame(1, 10)], [play(1, TODAY, 960)], TODAY);
    expect(affinities.get(1)).toBeCloseTo(5.5 * 2);
  });

  test('counts hours and months from two years ago for half', () => {
    const affinities = getAffinities([baseGame(1, 10)], [play(1, TWO_YEARS_EARLIER, 3840)], TODAY);
    expect(affinities.get(1)).toBeCloseTo(5.5 * 2, 2);
  });

  test('puts a game played in more months above one with the same hours in one month', () => {
    const plays = [play(1, TODAY, 120), play(1, TODAY, 120), play(2, TODAY, 120), play(2, '2026-05-31', 120)];
    const affinities = getAffinities([baseGame(1, 10), baseGame(2, 10)], plays, TODAY);
    expect(affinities.get(1)).toBeCloseTo(5.5 * 4 ** 0.25);
    expect(affinities.get(2)).toBeGreaterThan(affinities.get(1));
  });

  test('puts a recently played game above one with more, older hours', () => {
    const games = [baseGame(1, 10), baseGame(2, 10)];
    const plays = [play(1, '2022-06-30', 1200), play(2, TODAY, 600)];
    const affinities = getAffinities(games, plays, TODAY);
    expect(affinities.get(2)).toBeGreaterThan(affinities.get(1));
  });

  test('gives an unrated game the affinity of a 5', () => {
    const affinities = getAffinities([baseGame(1, null), baseGame(2, 5)], [play(1, TODAY, 60), play(2, TODAY, 60)], TODAY);
    expect(affinities.get(1)).toBe(affinities.get(2));
  });

  test('keeps disliked games above zero and under a 5, with the more played one higher', () => {
    const games = [baseGame(1, 4), baseGame(2, 4), baseGame(3, 5)];
    const plays = [play(1, TODAY, 60), play(2, TODAY, 120), play(3, TODAY, 60)];
    const affinities = getAffinities(games, plays, TODAY);
    expect(affinities.get(1)).toBeCloseTo(0.1);
    expect(affinities.get(2)).toBeGreaterThan(affinities.get(1));
    expect(affinities.get(3)).toBeGreaterThan(affinities.get(2));
  });

  test('leaves out unplayed games and games that are not base games', () => {
    const games = [baseGame(1, 10), { ...baseGame(2, 10), isBaseGame: false }];
    expect(getAffinities(games, [play(2, TODAY, 60)], TODAY).size).toBe(0);
  });

  test('counts a past year as of its last day, ignoring later plays', () => {
    const plays = [play(1, '2024-12-31', 60), play(1, TODAY, 600)];
    const affinities = getAffinities([baseGame(1, 10)], plays, TODAY, 2024);
    expect(affinities.get(1)).toBeCloseTo(5.5 * 0.5 ** (30 / 730.5 / 4));
  });

  test('counts the year in progress as of today', () => {
    const affinities = getAffinities([baseGame(1, 10)], [play(1, TODAY, 60)], TODAY, 2026);
    expect(affinities.get(1)).toBeCloseTo(5.5);
  });

  test('keeps the same order as time passes without plays', () => {
    const games = [baseGame(1, 10), baseGame(2, 8), baseGame(3, 9)];
    const plays = [play(1, '2022-01-01', 900), play(2, '2026-05-20', 300), play(3, '2025-03-01', 200)];
    const orderOn = (date) => [...games]
      .sort(createAffinityComparator(getAffinities(games, plays, date), plays))
      .map(game => game.id);
    expect(orderOn('2036-06-30')).toEqual(orderOn(TODAY));
  });
});

describe('createAffinityComparator', () => {
  const order = (games, plays) => [...games]
    .sort(createAffinityComparator(getAffinities(games, plays, TODAY), plays))
    .map(game => game.id);

  test('orders by affinity, with unplayed games last', () => {
    const games = [baseGame(1, 3), baseGame(2, 9), baseGame(3, 10)];
    expect(order(games, [play(1, TODAY, 60), play(3, TODAY, 60)])).toEqual([3, 1, 2]);
  });

  test('orders unplayed games by rating, unrated as a 5, then by name', () => {
    const games = [baseGame(4, null), baseGame(3, null), baseGame(2, 4), baseGame(1, 8)];
    expect(order(games, [])).toEqual([1, 3, 4, 2]);
  });
});

describe('getAffinityRank', () => {
  const games = [baseGame(1, 7), baseGame(2, 10), baseGame(3, 10)];
  const plays = [play(1, TODAY, 60), play(2, TODAY, 60)];
  const affinities = getAffinities(games, plays, TODAY);

  test('ranks among played games', () => {
    expect(getAffinityRank(games, plays, affinities, 2)).toBe(1);
    expect(getAffinityRank(games, plays, affinities, 1)).toBe(2);
  });

  test('returns 0 for a game never played', () => {
    expect(getAffinityRank(games, plays, affinities, 3)).toBe(0);
  });
});

describe('getFavoriteChanges', () => {
  const games = [baseGame(1, 10), baseGame(2, 10), baseGame(3, 10)];
  const plays = [play(1, '2024-03-01', 300), play(2, '2024-03-01', 200), play(2, '2025-03-01', 120), play(3, '2025-03-01', 600)];

  test('compares the top favorites with the end of the year before', () => {
    expect(getFavoriteChanges(games, plays, TODAY, 2025, 2)).toEqual({
      favorites: [
        { game: games[2], rank: 1, previousRank: null },
        { game: games[1], rank: 2, previousRank: 2 },
      ],
      dropped: [{ game: games[0], rank: 3, previousRank: 1 }],
      hasPreviousYear: true,
    });
  });

  test('has no previous year in the first year with plays', () => {
    const result = getFavoriteChanges(games, plays, TODAY, 2024, 2);
    expect(result.hasPreviousYear).toBe(false);
    expect(result.favorites.map(({ game }) => game.id)).toEqual([1, 2]);
    expect(result.dropped).toEqual([]);
  });
});
