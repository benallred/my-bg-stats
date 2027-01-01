/**
 * Tag statistics - group base games by descriptive tag ranked by favorite score, and
 * group games by source-data mapping tag for diagnostics
 */

import { getMetricValuesInYear, getMetricValueFromPlayData } from './play-helpers.js';
import { getFavoriteScores, createFavoriteComparator } from './favorite-score.js';

const TAG_NAMESPACE_SEPARATOR = ':';

/**
 * Stands in for a tag name on the list that ignores tags, so it can be selected
 * and linked to like the others.
 */
const ALL_CATEGORIES_TAG = '*';

/**
 * Close a title with "games" so it reads as a noun phrase. A tag that already
 * ends in "game" is pluralized instead of doubled up, so "Party Game" titles as
 * "Party Games" rather than "Party Game games".
 *
 * @param {string} value - Tag value
 * @returns {{tag: string, suffix: string}} Tag text to display and the text after it
 */
function withGamesSuffix(value) {
  if (/games$/i.test(value)) {
    return { tag: value, suffix: '' };
  }

  if (/game$/i.test(value)) {
    return { tag: `${value}s`, suffix: '' };
  }

  return { tag: value, suffix: ' games' };
}

/**
 * Section heading and list phrasing for tags with no namespace prefix.
 *
 * A title splits into the tag itself and the fixed text around it so the UI can
 * highlight the tag.
 */
const DEFAULT_TAG_NAMESPACE = {
  heading: 'Categories',
  getTitleParts: (value) => ({ prefix: 'Top 10 ', ...withGamesSuffix(value) }),
};

/**
 * Registered tag namespaces, keyed by the prefix of a `Prefix:Value` tag name.
 * Declaration order sets the order their sections appear in. A namespace found
 * in the data with no entry here falls back to its own prefix as the heading
 * and to the default title phrasing.
 */
const TAG_NAMESPACES = {
  Replaces: {
    heading: 'Replaces',
    getTitleParts: (value) => ({ prefix: 'Top 10 games that replace ', tag: value, suffix: '' }),
  },
};

/**
 * Split a tag name into its namespace prefix and value.
 *
 * @param {string} tag - Tag name, optionally `Prefix:Value`
 * @returns {{namespace: string|null, value: string}} Namespace (null when unprefixed) and value
 */
function parseTagName(tag) {
  const separatorIndex = tag.indexOf(TAG_NAMESPACE_SEPARATOR);
  if (separatorIndex === -1) {
    return { namespace: null, value: tag };
  }

  return {
    namespace: tag.slice(0, separatorIndex).trim(),
    value: tag.slice(separatorIndex + 1).trim(),
  };
}

function getTagNamespaceMeta(namespace) {
  if (namespace === null) {
    return DEFAULT_TAG_NAMESPACE;
  }

  return TAG_NAMESPACES[namespace] || {
    heading: namespace,
    getTitleParts: DEFAULT_TAG_NAMESPACE.getTitleParts,
  };
}

/**
 * Group ranked tag lists into one section per tag namespace.
 *
 * Unprefixed tags come first, then registered namespaces in TAG_NAMESPACES
 * declaration order, then unregistered namespaces alphabetically. Lists keep
 * the order they arrive in.
 *
 * @param {Array} tagGroups - Output of getTopGamesByTag
 * @returns {Array} Array of { namespace, heading, lists: [{ tag, value, title: { prefix, tag, suffix }, games }] }
 */
function groupTagsByNamespace(tagGroups) {
  const sections = new Map();

  tagGroups.forEach(({ tag, games }) => {
    const { namespace, value } = parseTagName(tag);
    const meta = getTagNamespaceMeta(namespace);

    if (!sections.has(namespace)) {
      sections.set(namespace, { namespace, heading: meta.heading, lists: [] });
    }

    sections.get(namespace).lists.push({
      tag,
      value,
      title: meta.getTitleParts(value),
      games,
    });
  });

  const registeredOrder = Object.keys(TAG_NAMESPACES);
  const sectionRank = (namespace) => {
    if (namespace === null) return -1;
    const index = registeredOrder.indexOf(namespace);
    return index === -1 ? registeredOrder.length : index;
  };

  return Array.from(sections.values()).sort((a, b) => {
    const rankDiff = sectionRank(a.namespace) - sectionRank(b.namespace);
    if (rankDiff !== 0) return rankDiff;
    return a.namespace.localeCompare(b.namespace);
  });
}

/**
 * Rank base games by favorite score, as createFavoriteComparator orders them.
 *
 * When a year is given, only games played that year are ranked, by their score
 * as of the end of that year; all time ranks every base game, whether or not it
 * has ever been played. The metric value reflects plays in the selected year
 * (or all time when year is null).
 *
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {string} metric - Base metric: 'hours', 'sessions', or 'plays'
 * @param {string} today - Today's date (YYYY-MM-DD)
 * @param {number|null} year - Optional year filter
 * @returns {Array} Array of { game, rating, favoriteScore, metricValue }; favoriteScore is null for a game never played
 */
function rankBaseGames(games, plays, metric, today, year = null) {
  const playDataPerGame = getMetricValuesInYear(plays, year);
  const emptyPlayData = { totalMinutes: 0, playCount: 0, uniqueDates: new Set() };
  const favoriteScores = getFavoriteScores(games, plays, today, year);

  return games
    .filter(game => game.isBaseGame && (year === null || playDataPerGame.has(game.id)))
    .sort(createFavoriteComparator(favoriteScores, plays))
    .map(game => ({
      game,
      rating: game.rating,
      favoriteScore: favoriteScores.get(game.id) ?? null,
      metricValue: getMetricValueFromPlayData(playDataPerGame.get(game.id) || emptyPlayData, metric),
    }));
}

/**
 * Get base games grouped by tag, each group in rankBaseGames order.
 *
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {string} metric - Base metric: 'hours', 'sessions', or 'plays'
 * @param {string} today - Today's date (YYYY-MM-DD)
 * @param {number|null} year - Optional year filter
 * @returns {Array} Array of { tag, games: [{ game, rating, favoriteScore, metricValue }] } sorted by tag name
 */
function getTopGamesByTag(games, plays, metric, today, year = null) {
  const tagGroups = new Map();

  rankBaseGames(games, plays, metric, today, year).forEach(rankedGame => {
    rankedGame.game.tags.forEach(tag => {
      if (!tagGroups.has(tag)) {
        tagGroups.set(tag, []);
      }
      tagGroups.get(tag).push(rankedGame);
    });
  });

  return Array.from(tagGroups.keys())
    .sort((a, b) => a.localeCompare(b))
    .map(tag => ({ tag, games: tagGroups.get(tag) }));
}

/**
 * Get every Top 10's section: one list across all categories, which ignores
 * tags and holds games rated or played, then the tag lists by namespace.
 *
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {string} metric - Base metric: 'hours', 'sessions', or 'plays'
 * @param {string} today - Today's date (YYYY-MM-DD)
 * @param {number|null} year - Optional year filter
 * @returns {Array} Sections shaped like groupTagsByNamespace's; the all categories section has a null heading and is left out when no game qualifies
 */
function getTopTenSections(games, plays, metric, today, year = null) {
  const tagSections = groupTagsByNamespace(getTopGamesByTag(games, plays, metric, today, year));
  const rankedGames = rankBaseGames(games, plays, metric, today, year)
    .filter(({ rating, favoriteScore }) => rating !== null || favoriteScore !== null);

  if (rankedGames.length === 0) {
    return tagSections;
  }

  return [
    {
      namespace: null,
      heading: null,
      lists: [{
        tag: ALL_CATEGORIES_TAG,
        value: 'Across all categories',
        title: { prefix: 'Top 10 games ', tag: 'across all categories', suffix: '' },
        games: rankedGames,
      }],
    },
    ...tagSections,
  ];
}

/**
 * Group games by `Data:` tag, one group per tag.
 *
 * Data tags map source data rather than describe a game, so they stay out of
 * the Top 10's and surface as diagnostics instead. Every game carrying the tag
 * counts, whatever its type.
 *
 * @param {Array} games - Array of game objects
 * @returns {Array} Array of { tag, value, games } sorted by tag name, each group's games sorted by name
 */
function getDataTagGroups(games) {
  const groups = new Map();

  games.forEach(game => {
    game.dataTags.forEach(tag => {
      if (!groups.has(tag)) {
        groups.set(tag, []);
      }
      groups.get(tag).push(game);
    });
  });

  return Array.from(groups.keys())
    .sort((a, b) => a.localeCompare(b))
    .map(tag => ({
      tag,
      value: parseTagName(tag).value,
      games: groups.get(tag).sort((a, b) => a.name.localeCompare(b.name)),
    }));
}

export { getTopGamesByTag, groupTagsByNamespace, getTopTenSections, getDataTagGroups };
