/**
 * Game suggestion algorithms
 */

import { Metric, Milestone, ValueClub, MIN_FAVORITE_RATING } from './constants.js';
import { isGameOwned } from './game-helpers.js';
import {
  calculateTraditionalHIndex,
  calculatePlaySessionHIndex,
  calculateHourHIndex,
} from './h-index.js';
import {
  calculateHourStaircaseLevel,
  calculateSessionStaircaseLevel,
  calculatePlayStaircaseLevel,
} from './staircase-level.js';
import { formatCostLabel } from '../formatting.js';

/**
 * Helper: Get metric value from game play data
 * Note: Uses uniqueDays (suggestions data structure) not uniqueDates (play-helpers structure)
 * @param {Object} data - Game play data with totalMinutes, uniqueDays, playCount
 * @param {string} metric - Metric type
 * @returns {number} Metric value
 */
function getMetricValue(data, metric) {
  switch (metric) {
    case Metric.SESSIONS:
      return data.uniqueDays.size;
    case Metric.PLAYS:
      return data.playCount;
    case Metric.HOURS:
    default:
      return data.totalMinutes / 60;
  }
}

/**
 * Helper: Get singular metric label
 * @param {string} metric - Metric type
 * @returns {string} Singular label ('hour', 'session', or 'play')
 */
function getMetricLabel(metric) {
  switch (metric) {
    case Metric.SESSIONS:
      return 'session';
    case Metric.PLAYS:
      return 'play';
    case Metric.HOURS:
    default:
      return 'hour';
  }
}

/**
 * Helper: Format a total metric stat string with proper pluralization
 * @param {number} value - Metric value
 * @param {string} metric - Metric type
 * @returns {string} Formatted stat (e.g., "9.5 total hours", "1 total session", "10 total plays")
 */
function formatTotalMetricStat(value, metric) {
  if (metric === Metric.HOURS) {
    return `${value.toFixed(1)} total hours`;
  }
  const intValue = Math.floor(value);
  const label = getMetricLabel(metric);
  const pluralLabel = intValue === 1 ? label : `${label}s`;
  return `${intValue} total ${pluralLabel}`;
}

/**
 * Helper: Calculate days since a date
 *
 * Both ends are local midnight. Handing the string to `new Date` would read it
 * as UTC midnight and count a day too many once local time crosses the UTC day
 * boundary — from 5pm onward in Mountain time.
 *
 * @param {string} dateString - Date in YYYY-MM-DD format
 * @returns {number} Days since the date
 */
function calculateDaysSince(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  // Rounded because a DST change leaves 23 or 25 hours between two midnights
  return Math.round((startOfToday - new Date(year, month - 1, day)) / (1000 * 60 * 60 * 24));
}

/**
 * Helper: Randomly select one item from an array
 * @param {Array} items - Array of items to select from
 * @returns {Object|null} Randomly selected item or null if array is empty
 */
function selectRandom(items) {
  if (items.length === 0) return null;
  const randomIndex = Math.floor(Math.random() * items.length);
  return items[randomIndex];
}

/**
 * Select a random item with sqrt rarity weighting.
 * Items in larger groups get lower weight to boost underrepresented groups.
 * @param {Array} items - Array of items to select from
 * @param {Function} getGroupKeyFn - Function that returns group key for an item
 * @returns {*} Selected item or null if items is empty
 */
function selectRandomWeightedBySqrtRarity(items, getGroupKeyFn) {
  if (items.length === 0) return null;

  // Count items per group
  const groupCounts = new Map();
  items.forEach(item => {
    const key = getGroupKeyFn(item);
    groupCounts.set(key, (groupCounts.get(key) || 0) + 1);
  });

  // Calculate weight for each item: 1 / sqrt(groupSize)
  const weights = items.map(item => {
    const groupSize = groupCounts.get(getGroupKeyFn(item));
    return 1 / Math.sqrt(groupSize);
  });

  // Calculate cumulative weights
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  const cumulativeWeights = [];
  let cumulative = 0;
  for (const weight of weights) {
    cumulative += weight;
    cumulativeWeights.push(cumulative);
  }

  // Select using weighted random
  const random = Math.random() * totalWeight;
  for (let i = 0; i < cumulativeWeights.length; i++) {
    if (random <= cumulativeWeights[i]) {
      return items[i];
    }
  }

  // Should never reach here due to cumulative weight math
  // If we do, return undefined and let the caller fail loudly (bug detection)
}

/**
 * Select a random item with explicit weights.
 * @param {Array} items - Array of items to select from
 * @param {Function} getWeightFn - Function that returns weight for an item (must be > 0)
 * @returns {*} Selected item or null if items is empty
 */
function selectRandomWeighted(items, getWeightFn) {
  if (items.length === 0) return null;

  const weights = items.map(item => getWeightFn(item));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  const random = Math.random() * totalWeight;
  let cumulative = 0;
  for (let i = 0; i < items.length; i++) {
    cumulative += weights[i];
    if (random <= cumulative) {
      return items[i];
    }
  }

  // Should never reach here due to cumulative weight math
  // If we do, return undefined and let the caller fail loudly (bug detection)
}

/**
 * Suggestion Algorithm 1: Recent games with lowest play session counts
 * @param {Map} gamePlayData - Map of game play data
 * @returns {Object|null} Suggestion object or null
 */
function suggestRecentlyPlayedWithLowSessions(gamePlayData) {
  const oneMonthAgo = new Date();
  oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
  const oneMonthAgoStr = oneMonthAgo.toISOString().split('T')[0];

  const recentlyPlayedGames = Array.from(gamePlayData.values())
    .filter(data => {
      // Skip non-replayable games (legacy games, escape rooms, etc.)
      if (data.game.isNonReplayable) return false;
      return data.lastPlayDate && data.lastPlayDate >= oneMonthAgoStr && data.uniqueDays.size > 0;
    })
    .sort((a, b) => a.uniqueDays.size - b.uniqueDays.size);

  if (recentlyPlayedGames.length === 0) return null;

  // Select randomly from games with the minimum session count
  const minSessions = recentlyPlayedGames[0].uniqueDays.size;
  const tiedGames = recentlyPlayedGames.filter(data => data.uniqueDays.size === minSessions);
  const candidate = selectRandom(tiedGames);
  return {
    game: candidate.game,
    reason: 'Fresh and recent',
    stat: formatTotalMetricStat(candidate.uniqueDays.size, Metric.SESSIONS),
  };
}

/**
 * Suggestion Algorithm 2: Game not played the longest
 * @param {Map} gamePlayData - Map of game play data
 * @returns {Object|null} Suggestion object or null
 */
function suggestLongestUnplayed(gamePlayData) {
  const playedGames = Array.from(gamePlayData.values())
    .filter(data => {
      // Skip non-replayable games (legacy games, escape rooms, etc.)
      if (data.game.isNonReplayable) return false;
      return data.lastPlayDate !== null;
    });

  if (playedGames.length === 0) return null;

  playedGames.sort((a, b) => a.lastPlayDate.localeCompare(b.lastPlayDate));

  // Select randomly from games with the oldest last play date
  const oldestDate = playedGames[0].lastPlayDate;
  const tiedGames = playedGames.filter(data => data.lastPlayDate === oldestDate);
  const candidate = selectRandom(tiedGames);

  // Format date as "Last played Month Year"
  const date = new Date(candidate.lastPlayDate);
  const monthYear = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

  return {
    game: candidate.game,
    reason: 'Gathering dust',
    stat: `Last played ${monthYear}`,
  };
}

/**
 * Helper: Generic h-index suggestion algorithm
 * @param {Map} gamePlayData - Map of game play data
 * @param {number} currentHIndex - Current h-index value
 * @param {Function} getValue - Function to get the metric value from game data
 * @param {string} metricName - Name of the metric ('Hours', 'Sessions', or 'Plays')
 * @returns {Object|null} Suggestion object or null
 */
function suggestForNextHIndex(gamePlayData, currentHIndex, getValue, metricName) {
  const nextHIndex = currentHIndex + 1;

  // Count how many games already have nextHIndex or more of the metric
  const gamesAtOrAboveNext = Array.from(gamePlayData.values())
    .filter(data => getValue(data) >= nextHIndex).length;

  // How many more games need to reach nextHIndex to achieve h-index of nextHIndex
  // Note: gamesNeeded is always > 0 here because:
  // - If gamesAtOrAboveNext >= nextHIndex, then by h-index definition, currentHIndex >= nextHIndex
  // - But nextHIndex = currentHIndex + 1, so this is impossible
  const gamesNeeded = nextHIndex - gamesAtOrAboveNext;

  // Get all candidates with metric below nextHIndex, sorted by highest metric first
  const candidates = Array.from(gamePlayData.values())
    .filter(data => {
      // Skip non-replayable games (legacy games, escape rooms, etc.)
      if (data.game.isNonReplayable) return false;
      const value = getValue(data);
      return value > 0 && value < nextHIndex;
    })
    .sort((a, b) => getValue(b) - getValue(a));

  if (candidates.length === 0) return null;

  // Find the metric value of the Nth candidate (where N = gamesNeeded)
  // Then select randomly from ALL games at that value or higher
  const cutoffValue = getValue(candidates[Math.min(gamesNeeded - 1, candidates.length - 1)]);
  const qualifyingCandidates = candidates.filter(data => getValue(data) >= cutoffValue);

  // Select randomly from all qualifying candidates (not just those tied at max)
  const candidate = selectRandom(qualifyingCandidates);

  // Generate stat description based on the metric value
  const metricValue = getValue(candidate);
  let statText;
  let reasonText;
  if (metricName === 'Hours') {
    statText = `${metricValue.toFixed(1)} hours`;
    reasonText = `Squaring up: ${nextHIndex} hours`;
  } else if (metricName === 'Sessions') {
    const sessionText = metricValue === 1 ? 'session' : 'sessions';
    statText = `${metricValue} ${sessionText}`;
    // Note: nextHIndex is always >= 2 here because candidates require value > 0 && value < nextHIndex,
    // which is impossible when nextHIndex === 1 for integer metrics
    reasonText = `Squaring up: ${nextHIndex} sessions`;
  } else {
    // Default case handles 'Plays' metric
    const playText = metricValue === 1 ? 'play' : 'plays';
    statText = `${metricValue} ${playText}`;
    // Note: nextHIndex is always >= 2 here for the same reason as sessions
    reasonText = `Squaring up: ${nextHIndex} plays`;
  }

  return {
    game: candidate.game,
    reason: reasonText,
    stat: statText,
  };
}

/**
 * Suggestion Algorithm 3: Games needed for next play session h-index
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {Map} gamePlayData - Map of game play data
 * @returns {Object|null} Suggestion object or null
 */
function suggestForNextSessionHIndex(games, plays, gamePlayData) {
  const currentHIndex = calculatePlaySessionHIndex(games, plays);
  return suggestForNextHIndex(
    gamePlayData,
    currentHIndex,
    data => data.uniqueDays.size,
    'Sessions'
  );
}

/**
 * Suggestion Algorithm 4: Games needed for next traditional h-index (play count)
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {Map} gamePlayData - Map of game play data
 * @returns {Object|null} Suggestion object or null
 */
function suggestForNextTraditionalHIndex(games, plays, gamePlayData) {
  const currentHIndex = calculateTraditionalHIndex(games, plays);
  return suggestForNextHIndex(
    gamePlayData,
    currentHIndex,
    data => data.playCount,
    'Plays'
  );
}

/**
 * Suggestion Algorithm 5: Games needed for next hour h-index
 * @param {Array} plays - Array of play objects
 * @param {Map} gamePlayData - Map of game play data
 * @returns {Object|null} Suggestion object or null
 */
function suggestForNextHourHIndex(plays, gamePlayData) {
  const currentHourHIndex = calculateHourHIndex(plays);
  return suggestForNextHIndex(
    gamePlayData,
    currentHourHIndex,
    data => data.totalMinutes / 60,
    'Hours'
  );
}

/**
 * Helper: Generic staircase level suggestion algorithm
 * Unlike h-index (flat threshold), staircase level has position-dependent thresholds:
 * position i (0-indexed) needs nextLevel - i of the metric.
 * Suggests a game at a bottleneck position that doesn't meet its new threshold.
 * @param {Map} gamePlayData - Map of game play data
 * @param {number} currentLevel - Current staircase level value
 * @param {Function} getValue - Function to get the metric value from game data
 * @param {string} metricName - Name of the metric ('Hours', 'Sessions', or 'Plays')
 * @returns {Object|null} Suggestion object or null
 */
function suggestForNextStaircaseLevel(gamePlayData, currentLevel, getValue, metricName) {
  const nextLevel = currentLevel + 1;

  // Sort all played games by metric value descending
  const sortedGames = Array.from(gamePlayData.values())
    .filter(data => getValue(data) > 0)
    .sort((a, b) => getValue(b) - getValue(a));

  // Find bottleneck games: positions where value < threshold for next level
  // Store threshold alongside each bottleneck for use in stat text
  const bottlenecks = [];
  for (let i = 0; i < nextLevel && i < sortedGames.length; i++) {
    const threshold = nextLevel - i;
    const value = getValue(sortedGames[i]);
    if (value < threshold) {
      bottlenecks.push({ data: sortedGames[i], threshold });
    }
  }

  // If we don't have enough games to fill all positions, we need a brand new game
  // which is handled by other suggestions (shelf of shame, gathering dust)
  if (bottlenecks.length === 0) return null;

  // Filter out non-replayable games
  const eligibleBottlenecks = bottlenecks.filter(b => !b.data.game.isNonReplayable);
  if (eligibleBottlenecks.length === 0) return null;

  const selected = selectRandom(eligibleBottlenecks);
  const candidate = selected.data;
  const threshold = selected.threshold;

  // Generate stat description showing current value and threshold
  const metricValue = getValue(candidate);
  let statText;
  let reasonText;
  if (metricName === 'Hours') {
    statText = `${metricValue.toFixed(1)} of ${threshold} hours`;
    reasonText = `Another step: ${nextLevel} hours`;
  } else if (metricName === 'Sessions') {
    statText = `${metricValue} of ${threshold} sessions`;
    reasonText = `Another step: ${nextLevel} sessions`;
  } else {
    // Default case handles 'Plays' metric
    statText = `${metricValue} of ${threshold} plays`;
    reasonText = `Another step: ${nextLevel} plays`;
  }

  return {
    game: candidate.game,
    reason: reasonText,
    stat: statText,
  };
}

/**
 * Suggestion: Games needed for next hour staircase level
 * @param {Array} plays - Array of play objects
 * @param {Map} gamePlayData - Map of game play data
 * @returns {Object|null} Suggestion object or null
 */
function suggestForNextHourStaircaseLevel(plays, gamePlayData) {
  const currentLevel = calculateHourStaircaseLevel(plays);
  return suggestForNextStaircaseLevel(
    gamePlayData,
    currentLevel,
    data => data.totalMinutes / 60,
    'Hours',
  );
}

/**
 * Suggestion: Games needed for next session staircase level
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {Map} gamePlayData - Map of game play data
 * @returns {Object|null} Suggestion object or null
 */
function suggestForNextSessionStaircaseLevel(games, plays, gamePlayData) {
  const currentLevel = calculateSessionStaircaseLevel(games, plays);
  return suggestForNextStaircaseLevel(
    gamePlayData,
    currentLevel,
    data => data.uniqueDays.size,
    'Sessions',
  );
}

/**
 * Suggestion: Games needed for next play staircase level
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {Map} gamePlayData - Map of game play data
 * @returns {Object|null} Suggestion object or null
 */
function suggestForNextPlayStaircaseLevel(games, plays, gamePlayData) {
  const currentLevel = calculatePlayStaircaseLevel(games, plays);
  return suggestForNextStaircaseLevel(
    gamePlayData,
    currentLevel,
    data => data.playCount,
    'Plays',
  );
}

/**
 * Suggestion Algorithm 6: Games needed for next milestone (metric-aware)
 * @param {Map} gamePlayData - Map of game play data
 * @param {string} metric - Metric type: 'plays', 'sessions', or 'hours'
 * @returns {Object|null} Suggestion object or null
 */
function suggestForNextMilestone(gamePlayData, metric) {
  const allPlayedGames = Array.from(gamePlayData.values())
    .filter(data => {
      // Skip non-replayable games (legacy games, escape rooms, etc.)
      if (data.game.isNonReplayable) return false;
      return getMetricValue(data, metric) > 0;
    });

  // Find games approaching each milestone
  const milestoneChaseGames = allPlayedGames
    .map(data => {
      const currentValue = getMetricValue(data, metric);
      const target = Milestone.getNextTarget(currentValue);
      if (!target) return null;
      return {
        ...data,
        currentValue,
        target,
        needed: target - currentValue,
      };
    })
    .filter(item => item !== null);

  if (milestoneChaseGames.length === 0) return null;

  // Find the highest value below each milestone
  const closestToEachMilestone = [];

  Milestone.values.forEach(milestone => {
    const gamesUnderThisMilestone = milestoneChaseGames.filter(data => data.target === milestone);
    if (gamesUnderThisMilestone.length > 0) {
      // Find the highest value for this milestone
      const maxValue = Math.max(...gamesUnderThisMilestone.map(data => data.currentValue));
      closestToEachMilestone.push(maxValue);
    }
  });

  // Note: closestToEachMilestone cannot be empty here because:
  // 1. milestoneChaseGames is non-empty (checked above)
  // 2. Each game in milestoneChaseGames has a target from Milestone.values
  // So at least one milestone will match at least one game

  // Filter to games at these "closest" values, then select one with sqrt rarity weighting
  const closestGames = milestoneChaseGames.filter(data => closestToEachMilestone.includes(data.currentValue));
  const candidate = selectRandomWeightedBySqrtRarity(closestGames, game => game.target);

  // Create pithy reason based on milestone target
  const milestoneName = Milestone.getLabel(candidate.target).toLowerCase();

  // Determine if within 90% of target (rounded down)
  const prefix = candidate.currentValue >= Math.floor(candidate.target * 0.9) ? 'Almost a' : 'Closest to a';

  return {
    game: candidate.game,
    reason: `${prefix} ${milestoneName}`,
    stat: formatTotalMetricStat(candidate.currentValue, metric),
  };
}

/**
 * Suggestion Algorithm: Game closest to joining their next value club tier
 * @param {Map} gamePlayData - Map of game play data (enriched with pricePaid)
 * @param {string} metric - Metric type: 'hours', 'sessions', or 'plays'
 * @returns {Object|null} Suggestion object or null
 */
function suggestForNextValueClub(gamePlayData, metric) {
  // Find games approaching their next value club tier
  const valueClubChaseGames = Array.from(gamePlayData.values())
    .map(data => {
      // Skip non-replayable games (legacy games, escape rooms, etc.)
      if (data.game.isNonReplayable) return null;

      // Must have price data
      if (data.pricePaid === null || data.pricePaid === undefined) return null;

      const metricValue = getMetricValue(data, metric);

      // Must have at least some play data
      if (metricValue === 0) return null;

      const costPerMetric = Math.min(data.pricePaid / metricValue, data.pricePaid);
      const target = ValueClub.getNextTarget(costPerMetric);

      // Skip games that have achieved all tiers
      if (!target) return null;

      // Calculate how much more metric is needed to reach target tier
      const neededMetricForClub = data.pricePaid / target;
      const additionalNeeded = neededMetricForClub - metricValue;

      return {
        game: data.game,
        costPerMetric,
        metricValue,
        target,
        additionalNeeded,
        pricePaid: data.pricePaid,
      };
    })
    .filter(item => item !== null);

  if (valueClubChaseGames.length === 0) return null;

  // Find the minimum floored additionalNeeded for each tier (closest to joining)
  const closestToEachTier = [];

  ValueClub.values.forEach(tier => {
    const gamesTargetingThisTier = valueClubChaseGames.filter(data => data.target === tier);
    if (gamesTargetingThisTier.length > 0) {
      // Find the minimum additionalNeeded for this tier (closest to joining)
      const minNeeded = Math.min(...gamesTargetingThisTier.map(data => Math.floor(data.additionalNeeded)));
      closestToEachTier.push(minNeeded);
    }
  });

  // Filter to games at these "closest" values, then select one with sqrt rarity weighting
  const closestGames = valueClubChaseGames.filter(data =>
    closestToEachTier.includes(Math.floor(data.additionalNeeded)),
  );
  const selected = selectRandomWeightedBySqrtRarity(closestGames, game => game.target);

  const metricLabel = getMetricLabel(metric);

  return {
    game: selected.game,
    reason: `Join the ${formatCostLabel(selected.target)}/${metricLabel} club`,
    stat: `$${selected.costPerMetric.toFixed(2)}/${metricLabel}`,
  };
}

/**
 * Suggestion Algorithm: Game with highest cost per metric (justify the cost)
 * Finds the highest cost/metric game for each metric type and randomly selects one.
 * @param {Map} gamePlayData - Map of game play data (enriched with pricePaid)
 * @returns {Object|null} Suggestion object or null
 */
function suggestHighestCostPerMetric(gamePlayData) {
  // Find highest cost/metric game for each metric type
  const candidates = [];

  [Metric.HOURS, Metric.SESSIONS, Metric.PLAYS].forEach(metric => {
    // Filter to games with price data and at least some play time
    const eligibleGames = Array.from(gamePlayData.values())
      .filter(data => {
        // Skip non-replayable games (legacy games, escape rooms, etc.)
        if (data.game.isNonReplayable) return false;
        if (data.pricePaid === null || data.pricePaid === undefined) return false;
        const metricValue = getMetricValue(data, metric);
        return metricValue > 0;
      })
      .map(data => {
        const metricValue = getMetricValue(data, metric);
        // Cap at pricePaid (consistent with value-stats.js)
        const costPerMetric = Math.min(data.pricePaid / metricValue, data.pricePaid);
        return { ...data, metric, metricValue, costPerMetric };
      });

    if (eligibleGames.length === 0) return;

    // Find highest cost/metric
    eligibleGames.sort((a, b) => b.costPerMetric - a.costPerMetric);
    const highest = eligibleGames[0];

    // If tied, add all tied games
    const maxCost = highest.costPerMetric;
    const tied = eligibleGames.filter(g => g.costPerMetric === maxCost);
    candidates.push(...tied);
  });

  if (candidates.length === 0) return null;

  // Randomly select one candidate
  const selected = selectRandom(candidates);
  const metricLabel = getMetricLabel(selected.metric);

  return {
    game: selected.game,
    reason: 'Justify the cost',
    stat: `$${selected.costPerMetric.toFixed(2)}/${metricLabel}`,
  };
}

/**
 * Suggestion Algorithm 7: Add never-played game as suggestion
 * @param {Map} gamePlayData - Map of game play data
 * @returns {Object|null} Suggestion object or null
 */
function suggestNeverPlayedGame(gamePlayData) {
  const neverPlayedGames = Array.from(gamePlayData.values())
    .filter(data => data.playCount === 0);

  if (neverPlayedGames.length === 0) return null;

  // Select random never-played game
  const candidate = selectRandom(neverPlayedGames);

  return {
    game: candidate.game,
    reason: 'Shelf of shame',
    stat: 'Never played',
  };
}

/**
 * Suggestion Algorithm: Favorite game (weighted by rating)
 * Higher-rated games are more likely to be selected, using quadratic weighting.
 * @param {Map} gamePlayData - Map of game play data
 * @returns {Object|null} Suggestion object or null
 */
function suggestFavoriteGame(gamePlayData) {
  const ratedPlayedGames = Array.from(gamePlayData.values())
    .filter(data => {
      if (data.game.isNonReplayable) return false;
      if (data.game.rating === null || data.game.rating === undefined) return false;
      if (data.game.rating < MIN_FAVORITE_RATING) return false;
      return data.playCount > 0;
    });

  if (ratedPlayedGames.length === 0) return null;

  // Count games per rating to normalize group sizes
  const ratingCounts = new Map();
  ratedPlayedGames.forEach(data => {
    const rating = data.game.rating;
    ratingCounts.set(rating, (ratingCounts.get(rating) || 0) + 1);
  });

  const candidate = selectRandomWeighted(
    ratedPlayedGames,
    data => data.game.rating ** 2 / ratingCounts.get(data.game.rating),
  );

  return {
    game: candidate.game,
    reason: 'Old faithful',
    stat: `Rated ${candidate.game.rating}/10`,
  };
}

/**
 * Suggestion Algorithm: Owned but unrated game
 * @param {Map} gamePlayData - Map of game play data
 * @returns {Object|null} Suggestion object or null
 */
function suggestOwnedUnratedGame(gamePlayData) {
  const unratedGames = Array.from(gamePlayData.values())
    .filter(data => {
      if (data.game.isNonReplayable) return false;
      if (data.game.rating !== null && data.game.rating !== undefined) return false;
      return data.playCount > 0;
    });

  if (unratedGames.length === 0) return null;

  const candidate = selectRandom(unratedGames);

  return {
    game: candidate.game,
    reason: 'Rate me',
    stat: `Awaiting verdict after ${candidate.playCount} ${candidate.playCount === 1 ? 'play' : 'plays'}`,
  };
}

/**
 * Get suggested games to play next based on play patterns
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @returns {Array} Array of {game, reasons, stats} in priority order
 */
function getSuggestedGames(games, plays) {
  // Filter to owned base games only, excluding games tagged Classic
  // (games the owner is content to leave unplayed)
  const ownedBaseGames = games.filter(game =>
    game.isBaseGame && isGameOwned(game) && !game.tags.includes('Classic'),
  );

  // Build play data for each game
  const gamePlayData = new Map();

  ownedBaseGames.forEach(game => {
    gamePlayData.set(game.id, {
      game,
      playCount: 0,
      uniqueDays: new Set(),
      totalMinutes: 0,
      lastPlayDate: null,
      pricePaid: null,
    });
  });

  // Populate play data
  plays.forEach(play => {
    if (gamePlayData.has(play.gameId)) {
      const data = gamePlayData.get(play.gameId);
      data.playCount++;
      data.uniqueDays.add(play.date);
      data.totalMinutes += play.durationMin;

      // Track most recent play date
      if (!data.lastPlayDate || play.date > data.lastPlayDate) {
        data.lastPlayDate = play.date;
      }
    }
  });

  // Enrich with pricePaid (needed for cost-based suggestions)
  gamePlayData.forEach((data) => {
    const game = data.game;
    // Note: game.copies is guaranteed to exist here because isGameOwned filters out games without copies
    const ownedCopies = game.copies.filter(c => c.status.owned === true);
    let totalPricePaid = 0;
    let hasPriceData = false;

    ownedCopies.forEach(copy => {
      if (copy.pricePaid !== null && copy.pricePaid !== undefined && copy.pricePaid !== '') {
        totalPricePaid += copy.pricePaid;
        hasPriceData = true;
      }
    });

    data.pricePaid = hasPriceData ? totalPricePaid : null;
  });

  // Collect suggestions from each algorithm (in priority order)
  const suggestions = [
    suggestRecentlyPlayedWithLowSessions(gamePlayData),        // Fresh and recent
    suggestForNextHourHIndex(plays, gamePlayData),             // Squaring up: Hours
    suggestForNextSessionHIndex(games, plays, gamePlayData),   // Squaring up: Sessions
    suggestForNextTraditionalHIndex(games, plays, gamePlayData), // Squaring up: Plays
    suggestForNextHourStaircaseLevel(plays, gamePlayData),     // Another step: Hours
    suggestForNextSessionStaircaseLevel(games, plays, gamePlayData), // Another step: Sessions
    suggestForNextPlayStaircaseLevel(games, plays, gamePlayData), // Another step: Plays
    suggestForNextMilestone(gamePlayData, Metric.HOURS),        // Almost a milestone (hours)
    suggestForNextMilestone(gamePlayData, Metric.SESSIONS),    // Almost a milestone (sessions)
    suggestForNextMilestone(gamePlayData, Metric.PLAYS),       // Almost a milestone (plays)
    suggestForNextValueClub(gamePlayData, Metric.HOURS),       // Join the club (hours)
    suggestForNextValueClub(gamePlayData, Metric.SESSIONS),    // Join the club (sessions)
    suggestForNextValueClub(gamePlayData, Metric.PLAYS),       // Join the club (plays)
    suggestHighestCostPerMetric(gamePlayData),                  // Justify the cost
    suggestFavoriteGame(gamePlayData),                          // Old faithful
    suggestOwnedUnratedGame(gamePlayData),                      // Rate me
    suggestLongestUnplayed(gamePlayData),                      // Gathering dust
    suggestNeverPlayedGame(gamePlayData),                       // Shelf of shame
  ].filter(suggestion => suggestion !== null);

  // Merge duplicates by collecting reasons and stats into arrays
  const gameMap = new Map();

  suggestions.forEach(suggestion => {
    if (!gameMap.has(suggestion.game.id)) {
      // Convert reason and stat to arrays for first occurrence
      suggestion.reasons = [suggestion.reason];
      suggestion.stats = [suggestion.stat];
      delete suggestion.reason;
      delete suggestion.stat;
      gameMap.set(suggestion.game.id, suggestion);
    } else {
      // Add reason and stat to existing arrays
      const existing = gameMap.get(suggestion.game.id);
      existing.reasons.push(suggestion.reason);
      existing.stats.push(suggestion.stat);
    }
  });

  // Convert map back to array (maintains priority order from first occurrence)
  return Array.from(gameMap.values());
}

export {
  calculateDaysSince,
  selectRandom,
  selectRandomWeighted,
  selectRandomWeightedBySqrtRarity,
  suggestRecentlyPlayedWithLowSessions,
  suggestLongestUnplayed,
  suggestForNextHIndex,
  suggestForNextSessionHIndex,
  suggestForNextTraditionalHIndex,
  suggestForNextHourHIndex,
  suggestForNextStaircaseLevel,
  suggestForNextHourStaircaseLevel,
  suggestForNextSessionStaircaseLevel,
  suggestForNextPlayStaircaseLevel,
  suggestForNextMilestone,
  suggestForNextValueClub,
  suggestHighestCostPerMetric,
  suggestFavoriteGame,
  suggestOwnedUnratedGame,
  suggestNeverPlayedGame,
  getSuggestedGames,
};
