/**
 * Affinity Module
 * Works out each game's affinity from its rating, play time and months played, counting older play for less
 */

import { isPlayInOrBeforeYear } from './play-helpers.js';
import { createMostPlayedComparator } from './game-helpers.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const PLAY_HALF_LIFE_DAYS = 2 * 365.25;
const BASELINE_RATING = 4.5;
const MIN_RATING_WEIGHT = 0.1;
const DEFAULT_RATING = 5;

/**
 * @param {Object} game - Game object
 * @returns {number} Rating from 1 to 10
 */
function getRatingOrDefault(game) {
  return game.rating ?? DEFAULT_RATING;
}

/**
 * @param {string} date - Date played (YYYY-MM-DD)
 * @param {number} asOfTime - Date the age is counted from, in ms since the epoch
 * @returns {number} Share of its weight a play on that date keeps, 1 when played on asOfTime
 */
function getDecay(date, asOfTime) {
  const daysAgo = (asOfTime - Date.parse(date)) / MS_PER_DAY;
  return 0.5 ** (daysAgo / PLAY_HALF_LIFE_DAYS);
}

/**
 * Add a play to its game's decayed totals. A month counts once however often the game
 * was played in it, and ages from its first day. Ages from its last day would be
 * negative during the month, and holding them at zero would let time passing
 * reorder games.
 * @param {Map} decayedPlay - Map of gameId -> { minutes, months, monthsPlayed }, changed in place
 * @param {Object} play - Play object
 * @param {number} asOfTime - Date the age is counted from, in ms since the epoch
 */
function addDecayedPlay(decayedPlay, play, asOfTime) {
  if (!decayedPlay.has(play.gameId)) {
    decayedPlay.set(play.gameId, { minutes: 0, months: 0, monthsPlayed: new Set() });
  }
  const totals = decayedPlay.get(play.gameId);
  totals.minutes += play.durationMin * getDecay(play.date, asOfTime);

  const month = play.date.slice(0, 7);
  if (!totals.monthsPlayed.has(month)) {
    totals.monthsPlayed.add(month);
    totals.months += getDecay(`${month}-01`, asOfTime);
  }
}

/**
 * @param {Object} game - Game object
 * @param {{ minutes: number, months: number }} decayedTotals - The game's entry from addDecayedPlay
 * @returns {number}
 */
function calculateAffinity(game, { minutes, months }) {
  const ratingWeight = Math.max(getRatingOrDefault(game) - BASELINE_RATING, MIN_RATING_WEIGHT);
  return ratingWeight * Math.sqrt(Math.sqrt((minutes / 60) * months));
}

/**
 * @param {Array} plays - Array of play objects
 * @param {string} today - Today's date (YYYY-MM-DD)
 * @param {number|null} year - Decay to the end of this year and skip later plays, or null for today
 * @returns {Map} Map of gameId -> { minutes, months, monthsPlayed }
 */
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

/**
 * Get the affinity of every base game played through a given year.
 *
 * Affinity = (rating - 4.5) x sqrt(sqrt(decayed hours x decayed months)), where hours and
 * months played halve in weight every two years. Everything decays at the same rate,
 * so time passing shrinks every affinity but never reorders them: only a play or a new
 * rating does.
 *
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {string} today - Today's date (YYYY-MM-DD)
 * @param {number|null} year - Affinity as of the end of this year, or null for today
 * @returns {Map} Map of gameId -> affinity; games never played by then are absent
 */
function getAffinities(games, plays, today, year = null) {
  const decayedPlay = getDecayedPlayPerGame(plays, today, year);

  return new Map(games
    .filter(game => game.isBaseGame && decayedPlay.has(game.id))
    .map(game => [game.id, calculateAffinity(game, decayedPlay.get(game.id))]));
}

/**
 * Build a comparator that orders games by affinity, highest first. Ties,
 * such as games never played, break by rating, then by most played.
 * @param {Map} affinities - Affinities from getAffinities
 * @param {Array} plays - Array of play objects
 * @returns {function(Object, Object): number}
 */
function createAffinityComparator(affinities, plays) {
  const compareMostPlayed = createMostPlayedComparator(plays);
  return (a, b) =>
    (affinities.get(b.id) ?? 0) - (affinities.get(a.id) ?? 0) ||
    getRatingOrDefault(b) - getRatingOrDefault(a) ||
    compareMostPlayed(a, b);
}

/**
 * List every played game by affinity, highest first.
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {Map} affinities - Affinities from getAffinities
 * @returns {Array} Game objects
 */
function rankByAffinity(games, plays, affinities) {
  return games
    .filter(game => affinities.has(game.id))
    .sort(createAffinityComparator(affinities, plays));
}

/**
 * Get a game's place among played base games by affinity.
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {Map} affinities - Affinities from getAffinities
 * @param {number} gameId - ID of the game to rank
 * @returns {number} 1-based rank, or 0 when the game was never played
 */
function getAffinityRank(games, plays, affinities, gameId) {
  return rankByAffinity(games, plays, affinities).findIndex(game => game.id === gameId) + 1;
}

/**
 * Compare the top favorites at the end of a year with the end of the year before.
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {string} today - Today's date (YYYY-MM-DD)
 * @param {number} year - Year to review
 * @param {number} count - Number of top favorites
 * @returns {{ favorites: Array, dropped: Array, hasPreviousYear: boolean }}
 *   favorites and dropped hold { game, rank, previousRank }; previousRank is null
 *   for a game not played before this year
 */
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
  PLAY_HALF_LIFE_DAYS,
  MS_PER_DAY,
  addDecayedPlay,
  calculateAffinity,
  getAffinities,
  createAffinityComparator,
  rankByAffinity,
  getAffinityRank,
  getFavoriteChanges,
};
