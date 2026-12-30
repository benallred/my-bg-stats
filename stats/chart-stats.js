/**
 * Chart statistics - a stat's value over time, month by month or year by year
 */

const MONTHS_PER_YEAR = 12;
const MAX_AXIS_STEPS = 4;

/**
 * List every month from one date's month to another's
 * @param {string} startDate - Date starting YYYY-MM
 * @param {string} endDate - Date starting YYYY-MM
 * @returns {Array<string>} Months as YYYY-MM, oldest first, including both ends
 */
function getMonthRange(startDate, endDate) {
  const toIndex = date => Number(date.slice(0, 4)) * MONTHS_PER_YEAR + Number(date.slice(5, 7)) - 1;
  const first = toIndex(startDate);
  const count = toIndex(endDate) - first + 1;

  return Array.from({ length: count }, (_, i) => {
    const index = first + i;
    const month = String(index % MONTHS_PER_YEAR + 1).padStart(2, '0');
    return `${Math.floor(index / MONTHS_PER_YEAR)}-${month}`;
  });
}

/**
 * Get the all-time value a stat had at the end of each month, by recalculating
 * it from only the plays and copies that existed by then. A copy with no date
 * counts from the start, so the last month matches the stat's current value.
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {Array<string>} months - Months as YYYY-MM
 * @param {Function} getCopyDate - copy => date it joined the collection, or null if unknown
 * @param {Function} calculateValue - (games, plays) => value of the stat
 * @returns {Array} Array of { month, value }
 */
function calculateValueAsOfEachMonth(games, plays, months, getCopyDate, calculateValue) {
  return months.map(month => {
    const isOnOrBeforeMonth = date => date.slice(0, 7) <= month;
    const gamesAsOfMonth = games.map(game => ({
      ...game,
      copies: game.copies.filter(copy => {
        const date = getCopyDate(copy);
        return !date || isOnOrBeforeMonth(date);
      }),
    }));

    return {
      month,
      value: calculateValue(gamesAsOfMonth, plays.filter(play => isOnOrBeforeMonth(play.date))),
    };
  });
}

/**
 * Pick round axis ticks that cover a range
 * @param {number} min - Lowest value the axis has to reach
 * @param {number} max - Highest value the axis has to reach
 * @returns {Array<number>} At least two ticks in ascending order
 */
function getAxisTicks(min, max) {
  const roughStep = Math.max(1, (max - min) / MAX_AXIS_STEPS);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = [1, 2, 5, 10].map(factor => factor * magnitude).find(candidate => candidate >= roughStep);
  const start = Math.floor(min / step) * step;
  const stepCount = Math.max(1, Math.ceil((max - start) / step));

  return Array.from({ length: stepCount + 1 }, (_, i) => start + i * step);
}

export {
  getMonthRange,
  calculateValueAsOfEachMonth,
  getAxisTicks,
};
