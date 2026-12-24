/**
 * Filter Scope Module
 * Records which dashboard filters each stat follows
 */

/**
 * Build a filter scope
 * @param {boolean} followsYear - Whether the stat changes with the year filter
 * @param {boolean} followsMetric - Whether the stat changes with the base metric (hours, sessions, or plays)
 * @returns {{followsYear: boolean, followsMetric: boolean}}
 */
function filterScope(followsYear, followsMetric) {
  return { followsYear, followsMetric };
}

/**
 * Filter scope of every dashboard card, keyed by card id.
 * A base metric that only picks a table's default sort column does not count as following it.
 */
const FILTER_SCOPES = {
  // Index Metrics
  'h-index': filterScope(true, true),
  'people-h-index': filterScope(true, false),
  'staircase-level': filterScope(true, true),
  // Collection
  'total-games-owned': filterScope(true, false),
  'total-expansions': filterScope(true, false),
  'total-bgg-entries': filterScope(true, false),
  // Play Activity
  'total-plays': filterScope(true, false),
  'unique-games-played': filterScope(true, false),
  'total-days-played': filterScope(true, false),
  'total-play-time': filterScope(true, false),
  // Milestones
  'fives': filterScope(true, true),
  'dimes': filterScope(true, true),
  'quarters': filterScope(true, true),
  'centuries': filterScope(true, true),
  // Social & Locations
  'players-card': filterScope(true, false),
  'solo-card': filterScope(true, true),
  'locations-card': filterScope(true, false),
  // Ratings
  'collection-rating': filterScope(true, false),
  'played-rating': filterScope(true, true),
  'top-tens': filterScope(true, true),
  // Cost Analysis
  'total-cost': filterScope(true, false),
  'avg-cost-per-metric': filterScope(true, true),
  'shelf-of-shame': filterScope(true, false),
  // Value Clubs
  'five-dollar-club': filterScope(true, true),
  'two-fifty-club': filterScope(true, true),
  'one-dollar-club': filterScope(true, true),
  'fifty-cent-club': filterScope(true, true),
  // Explore
  'play-next-suggestions': filterScope(false, false),
  'shelf-gallery': filterScope(false, false),
  'virtual-shelf': filterScope(false, false),
  'year-review-card': filterScope(true, true),
  'achievements-card': filterScope(false, true),
  // Diagnostics
  'unknown-acquisition-dates': filterScope(false, false),
  'never-played': filterScope(true, false),
  'missing-price-paid': filterScope(false, false),
  'unrated-games': filterScope(false, false),
  'preorders': filterScope(false, false),
};

/** Filter scope of the diagnostics cards built from `Data:` tags */
const DATA_TAG_FILTER_SCOPE = filterScope(false, false);

export { FILTER_SCOPES, DATA_TAG_FILTER_SCOPE };
