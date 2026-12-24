/**
 * Chart statistics - play totals and rating counts grouped into the columns of a chart
 */

import { isPlayInYear } from './play-helpers.js';

const MONTHS_PER_YEAR = 12;
const DAYS_PER_WEEK = 7;
const MAX_RATING = 10;

/**
 * Sum plays into one bucket per key, keeping keys that have no plays
 * @param {Array} plays - Array of play objects
 * @param {Array<number>} keys - Every bucket key, in chart order
 * @param {Function} getKey - play => key of the bucket it belongs to
 * @returns {Array} Array of { key, minutes, sessions, plays }
 */
function sumPlaysByKey(plays, keys, getKey) {
  const buckets = new Map(keys.map(key => [key, { minutes: 0, dates: new Set(), plays: 0 }]));

  plays.forEach(play => {
    const bucket = buckets.get(getKey(play));
    bucket.minutes += play.durationMin;
    bucket.dates.add(play.date);
    bucket.plays += 1;
  });

  return keys.map(key => {
    const bucket = buckets.get(key);
    return {
      key,
      minutes: bucket.minutes,
      sessions: bucket.dates.size,
      plays: bucket.plays,
    };
  });
}

/**
 * Get play totals for every year from the first logged play to the last
 * @param {Array} plays - Array of play objects
 * @returns {Array} Array of { key: year, minutes, sessions, plays }, oldest first
 */
function getPlayTotalsByYear(plays) {
  if (plays.length === 0) return [];

  const getYear = play => Number(play.date.slice(0, 4));
  const playYears = plays.map(getYear);
  const firstYear = Math.min(...playYears);
  const yearCount = Math.max(...playYears) - firstYear + 1;
  const years = Array.from({ length: yearCount }, (_, i) => firstYear + i);

  return sumPlaysByKey(plays, years, getYear);
}

/**
 * Get play totals for each month of a year
 * @param {Array} plays - Array of play objects
 * @param {number} year - Year to chart
 * @returns {Array} 12 entries of { key: month (1-12), minutes, sessions, plays }
 */
function getPlayTotalsByMonth(plays, year) {
  const months = Array.from({ length: MONTHS_PER_YEAR }, (_, i) => i + 1);

  return sumPlaysByKey(
    plays.filter(play => isPlayInYear(play, year)),
    months,
    play => Number(play.date.slice(5, 7)),
  );
}

/**
 * Get play totals for each day of the week
 * @param {Array} plays - Array of play objects
 * @param {number|null} year - Optional year filter
 * @returns {Array} 7 entries of { key: weekday (0 = Sunday), minutes, sessions, plays }
 */
function getPlayTotalsByWeekday(plays, year = null) {
  const weekdays = Array.from({ length: DAYS_PER_WEEK }, (_, i) => i);

  return sumPlaysByKey(
    plays.filter(play => isPlayInYear(play, year)),
    weekdays,
    // A date-only string parses as UTC, so the weekday must be read as UTC too
    play => new Date(play.date).getUTCDay(),
  );
}

/**
 * Count rated games per whole rating. A fractional rating counts toward its
 * integer floor, matching the bands getRatingColor uses.
 * @param {Array} gameRatings - Array of { game, rating } from a rating breakdown
 * @returns {Array} 10 entries of { rating, count }
 */
function getRatingDistribution(gameRatings) {
  return Array.from({ length: MAX_RATING }, (_, i) => {
    const rating = i + 1;
    return {
      rating,
      count: gameRatings.filter(item => Math.floor(item.rating) === rating).length,
    };
  });
}

export {
  getPlayTotalsByYear,
  getPlayTotalsByMonth,
  getPlayTotalsByWeekday,
  getRatingDistribution,
};
