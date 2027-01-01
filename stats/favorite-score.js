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
  const yearEnd = `${year}-12-31`;
  const asOfDate = year !== null && yearEnd < today ? yearEnd : today;
  const asOfTime = Date.parse(asOfDate);

  const fadedMinutesPerGame = new Map();
  plays.forEach(play => {
    if (!isPlayInOrBeforeYear(play, year)) return;
    const daysAgo = (asOfTime - Date.parse(play.date)) / MS_PER_DAY;
    const fadedMinutes = play.durationMin * 0.5 ** (daysAgo / HALF_LIFE_DAYS);
    fadedMinutesPerGame.set(play.gameId, (fadedMinutesPerGame.get(play.gameId) || 0) + fadedMinutes);
  });

  return new Map(games
    .filter(game => game.isBaseGame && fadedMinutesPerGame.has(game.id))
    .map(game => [
      game.id,
      (getScoringRating(game) - NEUTRAL_RATING) * Math.sqrt(fadedMinutesPerGame.get(game.id) / 60),
    ]));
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
 * Get a game's place among played base games by favorite score.
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {Map} favoriteScores - Scores from getFavoriteScores
 * @param {number} gameId - ID of the game to rank
 * @returns {number} 1-based rank, or 0 when the game has no score
 */
function getFavoriteRank(games, plays, favoriteScores, gameId) {
  return games
    .filter(game => favoriteScores.has(game.id))
    .sort(createFavoriteComparator(favoriteScores, plays))
    .findIndex(game => game.id === gameId) + 1;
}

export {
  getFavoriteScores,
  createFavoriteComparator,
  getFavoriteRank,
};
