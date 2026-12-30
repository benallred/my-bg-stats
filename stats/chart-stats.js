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
 * @param {Function} getValue - (games, plays) => value of the stat
 * @returns {Array} Array of { month, value }
 */
function getValueByMonth(games, plays, months, getCopyDate, getValue) {
  return months.map(month => {
    const isByMonth = date => date.slice(0, 7) <= month;
    const gamesByMonth = games.map(game => ({
      ...game,
      copies: game.copies.filter(copy => {
        const date = getCopyDate(copy);
        return !date || isByMonth(date);
      }),
    }));

    return {
      month,
      value: getValue(gamesByMonth, plays.filter(play => isByMonth(play.date))),
    };
  });
}

/**
 * Pick round axis ticks from zero to at least a maximum
 * @param {number} max - Largest value on the chart, above zero
 * @returns {Array<number>} Ticks in ascending order, starting at 0
 */
function getAxisTicks(max) {
  const roughStep = Math.max(1, max / MAX_AXIS_STEPS);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = [1, 2, 5, 10].map(factor => factor * magnitude).find(candidate => candidate >= roughStep);
  const stepCount = Math.ceil(max / step);

  return Array.from({ length: stepCount + 1 }, (_, i) => i * step);
}

export {
  getMonthRange,
  getValueByMonth,
  getAxisTicks,
};
