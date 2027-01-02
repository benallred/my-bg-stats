/**
 * Favorite Score Module
 * Scores each game by its rating and play time, counting older play time for less
 */

import { isPlayInOrBeforeYear } from './play-helpers.js';
import { createMostPlayedComparator } from './game-helpers.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Days for a minute of play to lose half its weight */
const HALF_LIFE_DAYS = 2 * 365.25;

/** Rating at which more play time neither raises nor lowers the score */
const NEUTRAL_RATING = 4.5;

/** Rating a game is scored with until it has one */
const UNRATED_STAND_IN_RATING = 5;

function getScoringRating(game) {
  return game.rating ?? UNRATED_STAND_IN_RATING;
}

/**
 * Get a play's minutes, faded by its age on a given date
 * @param {Object} play - Play object
 * @param {number} asOfTime - Date the age is counted from, in ms since the epoch
 * @returns {number} Faded minutes
 */
function getFadedMinutes(play, asOfTime) {
  const daysAgo = (asOfTime - Date.parse(play.date)) / MS_PER_DAY;
  return play.durationMin * 0.5 ** (daysAgo / HALF_LIFE_DAYS);
}

function calculateFavoriteScore(game, fadedMinutes) {
  return (getScoringRating(game) - NEUTRAL_RATING) * Math.sqrt(fadedMinutes / 60);
}

function getFadedMinutesPerGame(plays, today, year) {
  const yearEnd = `${year}-12-31`;
  const asOfDate = year !== null && yearEnd < today ? yearEnd : today;
  const asOfTime = Date.parse(asOfDate);

  const fadedMinutesPerGame = new Map();
  plays.forEach(play => {
    if (!isPlayInOrBeforeYear(play, year)) return;
    const fadedMinutes = getFadedMinutes(play, asOfTime);
    fadedMinutesPerGame.set(play.gameId, (fadedMinutesPerGame.get(play.gameId) || 0) + fadedMinutes);
  });
  return fadedMinutesPerGame;
}

/**
 * Score every base game played through a given year.
 *
 * Score = (rating - 4.5) x sqrt(faded hours), where play time halves in weight
 * every two years. All play time fades at the same rate, so time passing shrinks
 * the scores but never reorders them: only a play or a new rating does.
 *
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {string} today - Today's date (YYYY-MM-DD)
 * @param {number|null} year - Score as of the end of this year, or null for today
 * @returns {Map} Map of gameId -> score; games never played by then are absent
 */
function getFavoriteScores(games, plays, today, year = null) {
  const fadedMinutesPerGame = getFadedMinutesPerGame(plays, today, year);

  return new Map(games
    .filter(game => game.isBaseGame && fadedMinutesPerGame.has(game.id))
    .map(game => [game.id, calculateFavoriteScore(game, fadedMinutesPerGame.get(game.id))]));
}

/**
 * Build a comparator that orders games by favorite score, highest first. Ties,
 * such as games never played, break by rating, then by most played.
 * @param {Map} favoriteScores - Scores from getFavoriteScores
 * @param {Array} plays - Array of play objects
 * @returns {function(Object, Object): number}
 */
function createFavoriteComparator(favoriteScores, plays) {
  const compareMostPlayed = createMostPlayedComparator(plays);
  return (a, b) =>
    (favoriteScores.get(b.id) ?? 0) - (favoriteScores.get(a.id) ?? 0) ||
    getScoringRating(b) - getScoringRating(a) ||
    compareMostPlayed(a, b);
}

/**
 * List every scored game by favorite score, highest first.
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {Map} favoriteScores - Scores from getFavoriteScores
 * @returns {Array} Game objects
 */
function rankFavorites(games, plays, favoriteScores) {
  return games
    .filter(game => favoriteScores.has(game.id))
    .sort(createFavoriteComparator(favoriteScores, plays));
}

/**
 * Get the numbers behind the top favorite's score, for explaining the formula.
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {string} today - Today's date (YYYY-MM-DD)
 * @returns {{ game: Object, rating: number, totalMinutes: number, fadedMinutes: number, score: number }}
 *   rating is the stand-in rating when the game has none
 */
function getTopFavoriteBreakdown(games, plays, today) {
  const scores = getFavoriteScores(games, plays, today);
  const [game] = rankFavorites(games, plays, scores);
  return {
    game,
    rating: getScoringRating(game),
    totalMinutes: plays
      .filter(play => play.gameId === game.id)
      .reduce((sum, play) => sum + play.durationMin, 0),
    fadedMinutes: getFadedMinutesPerGame(plays, today, null).get(game.id),
    score: scores.get(game.id),
  };
}

/**
 * Get a game's place among played base games by favorite score.
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {Map} favoriteScores - Scores from getFavoriteScores
 * @param {number} gameId - ID of the game to rank
 * @returns {number} 1-based rank, or 0 when the game has no score
 */
function getFavoriteRank(games, plays, favoriteScores, gameId) {
  return rankFavorites(games, plays, favoriteScores).findIndex(game => game.id === gameId) + 1;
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
 *   for a game with no score the year before
 */
function getFavoriteChanges(games, plays, today, year, count) {
  const rankThrough = (throughYear) =>
    rankFavorites(games, plays, getFavoriteScores(games, plays, today, throughYear));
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
  getFadedMinutes,
  calculateFavoriteScore,
  getFavoriteScores,
  createFavoriteComparator,
  getFavoriteRank,
  getFavoriteChanges,
  getTopFavoriteBreakdown,
};
