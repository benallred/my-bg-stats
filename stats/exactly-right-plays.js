/**
 * Exactly Right Plays (ERP): the fewest additional units of a metric needed to
 * reach the next level of an index, if every unit goes to exactly the right game.
 */

import { Metric } from './constants.js';
import { getMetricValuesInYear, getMetricValueFromPlayData } from './play-helpers.js';
import { calculateHIndexFromSortedValues, getPeopleHIndexBreakdown } from './h-index.js';
import { calculateStaircaseLevelFromSortedValues } from './staircase-level.js';

/**
 * Sum how far each of the top `target` games falls short of its rank's threshold.
 * Ranks past the end of `sortedValues` are games not yet played, so they fall short by the full threshold.
 * @param {Array} sortedValues - Per-game values sorted in descending order
 * @param {number} target - Number of ranks to fill
 * @param {Function} thresholdAtRank - (0-based rank) => required value at that rank
 * @returns {number} Total shortfall
 */
function sumShortfalls(sortedValues, target, thresholdAtRank) {
  let total = 0;
  for (let i = 0; i < target; i++) {
    const value = i < sortedValues.length ? sortedValues[i] : 0;
    total += Math.max(0, thresholdAtRank(i) - value);
  }
  return total;
}

/**
 * Get per-game values for a metric, sorted descending. Hours are returned as minutes.
 * @param {Array} plays - Array of play objects
 * @param {number|null} year - Optional year filter
 * @param {string} metric - Metric type
 * @returns {Array} Sorted per-game values
 */
function getSortedGameValues(plays, year, metric) {
  return Array.from(getMetricValuesInYear(plays, year).values())
    .map(playData => metric === Metric.HOURS ? playData.totalMinutes : getMetricValueFromPlayData(playData, metric))
    .sort((a, b) => b - a);
}

/**
 * Calculate ERP to the next h-index level
 * @param {Array} plays - Array of play objects
 * @param {number|null} year - Optional year filter
 * @param {string} metric - Metric type
 * @returns {{target: number, exactlyRightPlays: number}} Next h-index and the shortfall (minutes for hours)
 */
function calculateHIndexExactlyRightPlays(plays, year, metric) {
  const unit = metric === Metric.HOURS ? 60 : 1;
  const sortedValues = getSortedGameValues(plays, year, metric);
  const target = calculateHIndexFromSortedValues(sortedValues.map(value => value / unit)) + 1;
  return {
    target,
    exactlyRightPlays: sumShortfalls(sortedValues, target, () => target * unit),
  };
}

/**
 * Calculate ERP to the next staircase level
 * @param {Array} plays - Array of play objects
 * @param {number|null} year - Optional year filter
 * @param {string} metric - Metric type
 * @returns {{target: number, exactlyRightPlays: number}} Next staircase level and the shortfall (minutes for hours)
 */
function calculateStaircaseLevelExactlyRightPlays(plays, year, metric) {
  const unit = metric === Metric.HOURS ? 60 : 1;
  const sortedValues = getSortedGameValues(plays, year, metric);
  const target = calculateStaircaseLevelFromSortedValues(sortedValues.map(value => value / unit)) + 1;
  return {
    target,
    exactlyRightPlays: sumShortfalls(sortedValues, target, rank => (target - rank) * unit),
  };
}

/**
 * Calculate ERP to the next People H-Index level, counted in new players rather than plays
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {number} selfPlayerId - Player ID to exclude
 * @param {number} anonymousPlayerId - Player ID for anonymous players
 * @param {number|null} year - Optional year filter
 * @returns {{target: number, exactlyRightPlays: number}} Next People H-Index and the number of new players needed
 */
function calculatePeopleHIndexExactlyRightPlays(games, plays, selfPlayerId, anonymousPlayerId, year = null) {
  const sortedValues = getPeopleHIndexBreakdown(games, plays, selfPlayerId, anonymousPlayerId, year)
    .map(item => item.uniquePlayers);
  const target = calculateHIndexFromSortedValues(sortedValues) + 1;
  return {
    target,
    exactlyRightPlays: sumShortfalls(sortedValues, target, () => target),
  };
}

export {
  calculateHIndexExactlyRightPlays,
  calculateStaircaseLevelExactlyRightPlays,
  calculatePeopleHIndexExactlyRightPlays,
};
