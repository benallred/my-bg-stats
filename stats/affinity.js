import { isPlayInOrBeforeYear } from './play-helpers.js';
import { createMostPlayedComparator } from './game-helpers.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// One rate for all play, so time passing never changes the order of games
const HALF_LIFE_DAYS = 2 * 365.25;

// Above 0 to widen the gap between a 10 and a 7
const BASELINE_RATING = 4.5;

// Above 0 so more play never lowers an affinity, and below the 0.5 of a 5
const MIN_RATING_WEIGHT = 0.1;

const DEFAULT_RATING = 5;

function getRatingOrDefault(game) {
  return game.rating ?? DEFAULT_RATING;
}

function getDecay(date, asOfTime) {
  const daysAgo = (asOfTime - Date.parse(date)) / MS_PER_DAY;
  return 0.5 ** (daysAgo / HALF_LIFE_DAYS);
}

function addDecayedPlay(decayedPlay, play, asOfTime) {
  if (!decayedPlay.has(play.gameId)) {
    decayedPlay.set(play.gameId, { minutes: 0, months: 0, monthsPlayed: new Set() });
  }
  const totals = decayedPlay.get(play.gameId);
  totals.minutes += play.durationMin * getDecay(play.date, asOfTime);

  const month = play.date.slice(0, 7);
  if (!totals.monthsPlayed.has(month)) {
    totals.monthsPlayed.add(month);
    // From the 1st, because an age from the last day would be negative until the month ends
    totals.months += getDecay(`${month}-01`, asOfTime);
  }
}

function calculateAffinity(game, { minutes, months }) {
  const ratingWeight = Math.max(getRatingOrDefault(game) - BASELINE_RATING, MIN_RATING_WEIGHT);
  return ratingWeight * Math.sqrt(Math.sqrt((minutes / 60) * months));
}

function getDecayedPlayPerGame(plays, today, year) {
  const yearEnd = `${year}-12-31`;
  const asOfDate = year !== null && yearEnd < today ? yearEnd : today;
  const asOfTime = Date.parse(asOfDate);

  const decayedPlay = new Map();
  plays.forEach(play => {
    if (isPlayInOrBeforeYear(play, year)) addDecayedPlay(decayedPlay, play, asOfTime);
  });
  return decayedPlay;
}

function getAffinities(games, plays, today, year = null) {
  const decayedPlay = getDecayedPlayPerGame(plays, today, year);

  return new Map(games
    .filter(game => game.isBaseGame && decayedPlay.has(game.id))
    .map(game => [game.id, calculateAffinity(game, decayedPlay.get(game.id))]));
}

function createAffinityComparator(affinities, plays) {
  const compareMostPlayed = createMostPlayedComparator(plays);
  return (a, b) =>
    (affinities.get(b.id) ?? 0) - (affinities.get(a.id) ?? 0) ||
    getRatingOrDefault(b) - getRatingOrDefault(a) ||
    compareMostPlayed(a, b);
}

function rankByAffinity(games, plays, affinities) {
  return games
    .filter(game => affinities.has(game.id))
    .sort(createAffinityComparator(affinities, plays));
}

function getAffinityRank(games, plays, affinities, gameId) {
  return rankByAffinity(games, plays, affinities).findIndex(game => game.id === gameId) + 1;
}

function getFavoriteChanges(games, plays, today, year, count) {
  const rankThrough = (throughYear) =>
    rankByAffinity(games, plays, getAffinities(games, plays, today, throughYear));
  const current = rankThrough(year);
  const previous = rankThrough(year - 1);
  const currentRanks = new Map(current.map((game, index) => [game.id, index + 1]));
  const previousRanks = new Map(previous.map((game, index) => [game.id, index + 1]));

  const withRanks = (game) => ({
    game,
    rank: currentRanks.get(game.id),
    previousRank: previousRanks.get(game.id) ?? null,
  });

  return {
    favorites: current.slice(0, count).map(withRanks),
    dropped: previous.slice(0, count).map(withRanks).filter(({ rank }) => rank > count),
    hasPreviousYear: previous.length > 0,
  };
}

export {
  HALF_LIFE_DAYS,
  MS_PER_DAY,
  addDecayedPlay,
  calculateAffinity,
  getAffinities,
  createAffinityComparator,
  rankByAffinity,
  getAffinityRank,
  getFavoriteChanges,
};
