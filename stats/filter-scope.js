/**
 * Filter Scope Module
 * Records which dashboard filters each stat follows
 */

import { YearScope } from './constants.js';

/**
 * Build a filter scope
 * @param {string} yearScope - How the stat uses the year filter (YearScope value)
 * @param {boolean} followsMetric - Whether the stat changes with the base metric (hours, sessions, or plays)
 * @returns {{yearScope: string, followsMetric: boolean}}
 */
function filterScope(yearScope, followsMetric) {
  return { yearScope, followsMetric };
}

/**
 * Filter scope of every dashboard card, keyed by card id.
 * A base metric that only picks a table's default sort column does not count as following it.
 */
const FILTER_SCOPES = {
  // Index Metrics
  'h-index': filterScope(YearScope.SELECTED, true),
  'people-h-index': filterScope(YearScope.SELECTED, false),
  'staircase-level': filterScope(YearScope.SELECTED, true),
  // Collection
  'total-games-owned': filterScope(YearScope.SELECTED, false),
  'total-expansions': filterScope(YearScope.SELECTED, false),
  'total-bgg-entries': filterScope(YearScope.SELECTED, false),
  // Play Activity
  'total-plays': filterScope(YearScope.SELECTED, false),
  'unique-games-played': filterScope(YearScope.SELECTED, true),
  'total-days-played': filterScope(YearScope.SELECTED, false),
  'total-play-time': filterScope(YearScope.SELECTED, false),
  // Milestones
  'fives': filterScope(YearScope.SELECTED, true),
  'dimes': filterScope(YearScope.SELECTED, true),
  'quarters': filterScope(YearScope.SELECTED, true),
  'centuries': filterScope(YearScope.SELECTED, true),
  // Social & Locations
  'players-card': filterScope(YearScope.SELECTED, false),
  'solo-card': filterScope(YearScope.SELECTED, true),
  'locations-card': filterScope(YearScope.SELECTED, false),
  // Ratings
  'collection-rating': filterScope(YearScope.SELECTED, false),
  'played-rating': filterScope(YearScope.SELECTED, true),
  'top-tens': filterScope(YearScope.SELECTED, true),
  // Cost Analysis
  'total-cost': filterScope(YearScope.SELECTED, false),
  'avg-cost-per-metric': filterScope(YearScope.THROUGH, true),
  'shelf-of-shame': filterScope(YearScope.THROUGH, false),
  // Value Clubs
  'five-dollar-club': filterScope(YearScope.THROUGH, true),
  'two-fifty-club': filterScope(YearScope.THROUGH, true),
  'one-dollar-club': filterScope(YearScope.THROUGH, true),
  'fifty-cent-club': filterScope(YearScope.THROUGH, true),
  // Explore
  'play-next-suggestions': filterScope(YearScope.IGNORED, false),
  'shelf-gallery': filterScope(YearScope.IGNORED, false),
  'virtual-shelf': filterScope(YearScope.IGNORED, false),
  'year-review-card': filterScope(YearScope.SELECTED, true),
  'achievements-card': filterScope(YearScope.IGNORED, true),
  // Diagnostics
  'unknown-acquisition-dates': filterScope(YearScope.IGNORED, false),
  'never-played': filterScope(YearScope.SELECTED, false),
  'missing-price-paid': filterScope(YearScope.IGNORED, false),
  'unrated-games': filterScope(YearScope.IGNORED, false),
  'preorders': filterScope(YearScope.IGNORED, false),
};

/** Filter scope of the diagnostics cards built from `Data:` tags */
const DATA_TAG_FILTER_SCOPE = filterScope(YearScope.IGNORED, false);

export { FILTER_SCOPES, DATA_TAG_FILTER_SCOPE };
