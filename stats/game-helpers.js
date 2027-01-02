/**
 * Game helper functions for ownership and acquisition checks
 */

import { getMetricValuesThroughYear } from './play-helpers.js';

/**
 * Helper: Check if a game is currently owned
 * @param {Object} game - Game object
 * @returns {boolean} true if any copy is currently owned
 */
function isGameOwned(game) {
  if (!game.copies || game.copies.length === 0) return false;
  return game.copies.some(copy => copy.status.owned === true);
}

/**
 * Helper: Check if a copy is on the shelf (owned and no longer awaiting delivery)
 * @param {Object} copy - Copy object
 * @returns {boolean} true if the copy is owned and not preordered
 */
function isCopyOnShelf(copy) {
  return copy.status.owned === true && !copy.status.preordered;
}

/**
 * Helper: Check if a game has a copy on the shelf
 * @param {Object} game - Game object
 * @returns {boolean} true if any copy is owned and not preordered
 */
function isGameOnShelf(game) {
  return game.copies.some(isCopyOnShelf);
}

/**
 * Helper: Check if a copy was acquired in a specific year
 * @param {Object} copy - Copy object
 * @param {number} year - Year to check
 * @returns {boolean} true if the copy was acquired in the year
 */
function wasCopyAcquiredInYear(copy, year) {
  return copy.acquisitionDate && copy.acquisitionDate.startsWith(year.toString());
}

/**
 * Helper: Check if a copy was acquired in or before a specific year
 * @param {Object} copy - Copy object
 * @param {number} year - Year to check
 * @returns {boolean} true if the copy was acquired in or before the year
 */
function wasCopyAcquiredInOrBeforeYear(copy, year) {
  if (!copy.acquisitionDate) return false;
  const acquisitionYear = parseInt(copy.acquisitionDate.substring(0, 4));
  return acquisitionYear <= year;
}

/**
 * Helper: Get the date a copy arrived in the collection
 * @param {Object} copy - Copy object
 * @returns {string|null} inventory date, else acquisition date; null while preordered or if neither is known
 */
function getCopyArrivalDate(copy) {
  if (copy.status.preordered) return null;
  return copy.inventoryDate || copy.acquisitionDate || null;
}

/**
 * Helper: Check if a copy arrived in a specific year
 * @param {Object} copy - Copy object
 * @param {number} year - Year to check
 * @returns {boolean} true if the copy arrived in the year
 */
function didCopyArriveInYear(copy, year) {
  const arrivalDate = getCopyArrivalDate(copy);
  return arrivalDate !== null && arrivalDate.startsWith(year.toString());
}

/**
 * Helper: Check if a copy arrived in or before a specific year
 * @param {Object} copy - Copy object
 * @param {number} year - Year to check
 * @returns {boolean} true if the copy arrived in or before the year
 */
function didCopyArriveInOrBeforeYear(copy, year) {
  const arrivalDate = getCopyArrivalDate(copy);
  return arrivalDate !== null && parseInt(arrivalDate.substring(0, 4)) <= year;
}

/**
 * Helper: Check if a game was acquired in a specific year
 * @param {Object} game - Game object
 * @param {number} year - Year to check
 * @returns {boolean} true if any copy was acquired in the year
 */
function wasGameAcquiredInYear(game, year) {
  if (!game.copies || game.copies.length === 0) return false;
  return game.copies.some(copy => wasCopyAcquiredInYear(copy, year));
}

/**
 * Helper: Check if a game was acquired in or before a specific year
 * @param {Object} game - Game object
 * @param {number} year - Year to check
 * @returns {boolean} true if any copy was acquired in or before the year
 */
function wasGameAcquiredInOrBeforeYear(game, year) {
  if (!game.copies || game.copies.length === 0) return false;
  return game.copies.some(copy => wasCopyAcquiredInOrBeforeYear(copy, year));
}

/**
 * Helper: Get the earliest acquisition date of a game
 * @param {Object} game - Game object
 * @returns {string|null} The earliest acquisition date, or null if none
 */
function getGameAcquisitionDate(game) {
  if (!game.copies || game.copies.length === 0) return null;
  const dates = game.copies
    .map(c => c.acquisitionDate)
    .filter(d => d);
  if (dates.length === 0) return null;
  dates.sort();
  return dates[0];
}

function foldCaseAndAccents(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Fold case and accents, collapse whitespace runs to one space, and trim.
 * Records, for each character of the result, the index of the character in
 * Array.from(text) it came from, so match positions can be mapped back to the
 * original text for highlighting.
 * @param {string} text - Original text
 * @returns {{normalized: string, sourceIndices: number[]}}
 */
function normalizeForSearch(text) {
  let normalized = '';
  const sourceIndices = [];
  let pendingSpaceIndex = null;
  Array.from(text).forEach((char, i) => {
    if (/\s/.test(char)) {
      if (normalized && pendingSpaceIndex === null) pendingSpaceIndex = i;
      return;
    }
    if (pendingSpaceIndex !== null) {
      normalized += ' ';
      sourceIndices.push(pendingSpaceIndex);
      pendingSpaceIndex = null;
    }
    const folded = foldCaseAndAccents(char);
    for (let k = 0; k < folded.length; k++) {
      normalized += folded[k];
      sourceIndices.push(i);
    }
  });
  return { normalized, sourceIndices };
}

const SearchMatchRank = {
  NAME_PREFIX: 0,
  WORD_PREFIX: 1,
  SUBSTRING: 2,
  FUZZY: 3,
};

const FUZZY_NAME_START_BONUS = 4;
const FUZZY_WORD_START_BONUS = 6;
const FUZZY_CONSECUTIVE_BONUS = 6;
const FUZZY_GAP_PENALTY_PER_CHAR = 0.5;

function isWordStart(name, index) {
  return index === 0 || !/[a-z0-9]/.test(name[index - 1]);
}

function getSubstringMatch(name, needle, firstIndex) {
  let rank = SearchMatchRank.SUBSTRING;
  let start = firstIndex;
  if (firstIndex === 0) {
    rank = SearchMatchRank.NAME_PREFIX;
  } else {
    for (let i = firstIndex; i !== -1; i = name.indexOf(needle, i + 1)) {
      if (isWordStart(name, i)) {
        rank = SearchMatchRank.WORD_PREFIX;
        start = i;
        break;
      }
    }
  }
  const positions = Array.from({ length: needle.length }, (_, k) => start + k);
  return { rank, positions };
}

/**
 * Score the best way to find the needle's characters in order within the name,
 * rewarding characters that start a word or follow the previous match, and
 * charging for each character skipped between matches so that "trd" prefers
 * "Trudvang Legends" over "The Lord of the Rings: Duel…".
 * Dynamic programming rather than greedy: a greedy scan of "trd" against
 * "the red dragon" would take the "d" ending "red" and miss the word-start
 * "d" in "dragon".
 * @returns {{score: number, positions: number[]}|null} Higher score is better;
 *   positions are the matched indices in name. Null when the characters don't all appear in order.
 */
function getFuzzyMatch(name, needle) {
  const predecessorRows = [];
  let previous = null;
  for (let i = 0; i < needle.length; i++) {
    const scores = new Array(name.length).fill(-Infinity);
    const predecessors = new Array(name.length).fill(-1);
    // max over k <= j-2 of previous[k] + penalty*k; subtracting penalty*(j-1)
    // turns it into the best predecessor score net of the j-k-1 skipped characters.
    let bestGapBase = -Infinity;
    let bestGapIndex = -1;
    for (let j = i; j < name.length; j++) {
      if (previous && j >= 2) {
        const gapBase = previous[j - 2] + FUZZY_GAP_PENALTY_PER_CHAR * (j - 2);
        if (gapBase > bestGapBase) {
          bestGapBase = gapBase;
          bestGapIndex = j - 2;
        }
      }
      if (name[j] !== needle[i]) continue;

      let charScore = 1;
      if (j === 0) charScore += FUZZY_NAME_START_BONUS;
      if (isWordStart(name, j)) charScore += FUZZY_WORD_START_BONUS;

      if (!previous) {
        scores[j] = charScore;
        continue;
      }
      const adjacentScore = previous[j - 1] + FUZZY_CONSECUTIVE_BONUS;
      const gapScore = bestGapBase - FUZZY_GAP_PENALTY_PER_CHAR * (j - 1);
      if (adjacentScore >= gapScore) {
        scores[j] = adjacentScore + charScore;
        predecessors[j] = j - 1;
      } else {
        scores[j] = gapScore + charScore;
        predecessors[j] = bestGapIndex;
      }
    }
    predecessorRows.push(predecessors);
    previous = scores;
  }

  const score = Math.max(...previous);
  if (score === -Infinity) return null;

  const positions = [];
  for (let i = needle.length - 1, j = previous.indexOf(score); i >= 0; i--) {
    positions.unshift(j);
    j = predecessorRows[i][j];
  }
  return { score, positions };
}

// Substring matches are scored with the fuzzy scorer too, so that summing
// per-word scores in a multi-word query compares like with like.
function matchTerm(name, term) {
  const fuzzy = getFuzzyMatch(name, term);
  if (!fuzzy) return null;
  const index = name.indexOf(term);
  if (index === -1) return { rank: SearchMatchRank.FUZZY, score: fuzzy.score, positions: fuzzy.positions };
  return { ...getSubstringMatch(name, term, index), score: fuzzy.score };
}

function matchGameName(name, needle) {
  if (!needle.includes(' ') || name.includes(needle)) return matchTerm(name, needle);

  const termMatches = [];
  for (const term of needle.split(' ')) {
    const match = matchTerm(name, term);
    if (!match) return null;
    termMatches.push(match);
  }
  return {
    rank: Math.max(...termMatches.map(m => m.rank)),
    score: termMatches.reduce((sum, m) => sum + m.score, 0),
    positions: termMatches.flatMap(m => m.positions),
  };
}

/**
 * Find games whose name matches the query, ignoring case and accents.
 * Name-prefix matches rank first, then word-prefix matches, then any other
 * substring match, then fuzzy matches (the query's characters appear in
 * order but not together, e.g. "trd" for "Trudvang Legends").
 * A multi-word query that doesn't appear as typed matches when each word
 * matches somewhere in the name, in any order ("tokyo king" finds
 * "King of Tokyo"); its rank is that of its weakest word.
 * Within a rank, higher score first, then the most-played game (by hours,
 * then sessions, then plays), then alphabetical.
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {string} query - Text typed by the user
 * @param {number} limit - Maximum number of results
 * @returns {Array<{game: Object, matchedIndices: number[]}>} Best match first.
 *   matchedIndices are the matched characters' indices in Array.from(game.name).
 */
function searchGames(games, plays, query, limit) {
  const needle = normalizeForSearch(query).normalized;
  if (!needle) return [];

  const matches = [];
  for (const game of games) {
    const { normalized, sourceIndices } = normalizeForSearch(game.name);
    const match = matchGameName(normalized, needle);
    if (!match) continue;
    const matchedIndices = [...new Set(match.positions.map(p => sourceIndices[p]))];
    matches.push({ game, rank: match.rank, score: match.score, matchedIndices });
  }

  const compareMetrics = createMostPlayedComparator(plays);
  matches.sort((a, b) =>
    a.rank - b.rank ||
    b.score - a.score ||
    compareMetrics(a.game, b.game),
  );

  return matches.slice(0, limit).map(({ game, matchedIndices }) => ({ game, matchedIndices }));
}

const NO_PLAYS = { totalMinutes: 0, uniqueDates: new Set(), playCount: 0 };

/**
 * Build a comparator that orders games most-played first: by hours, then
 * sessions, then plays, then alphabetically by name.
 * @param {Array} plays - Array of play objects
 * @returns {function(Object, Object): number}
 */
function createMostPlayedComparator(plays) {
  const metricValues = getMetricValuesThroughYear(plays, null);
  return (a, b) => {
    const aValues = metricValues.get(a.id) || NO_PLAYS;
    const bValues = metricValues.get(b.id) || NO_PLAYS;
    return bValues.totalMinutes - aValues.totalMinutes ||
      bValues.uniqueDates.size - aValues.uniqueDates.size ||
      bValues.playCount - aValues.playCount ||
      a.name.localeCompare(b.name);
  };
}

/**
 * Find the base game an expansion or expandalone is linked to through the
 * base game's expansionIds. When several base games list it, the most-played
 * one wins (by hours, then sessions, then plays), then alphabetical.
 * @param {Array} games - Array of game objects
 * @param {Array} plays - Array of play objects
 * @param {Object} game - Expansion or expandalone game object
 * @returns {Object|null} The base game, or null if no base game lists it
 */
function getLinkedBaseGame(games, plays, game) {
  const [baseGame = null] = games
    .filter(g => g.expansionIds?.includes(game.id))
    .sort(createMostPlayedComparator(plays));
  return baseGame;
}

export {
  isGameOwned,
  isCopyOnShelf,
  isGameOnShelf,
  wasCopyAcquiredInYear,
  wasCopyAcquiredInOrBeforeYear,
  getCopyArrivalDate,
  didCopyArriveInYear,
  didCopyArriveInOrBeforeYear,
  wasGameAcquiredInYear,
  wasGameAcquiredInOrBeforeYear,
  getGameAcquisitionDate,
  searchGames,
  createMostPlayedComparator,
  getLinkedBaseGame,
};
