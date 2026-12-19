import fs from 'fs';
import readline from 'readline';
import { calculateMedian } from '../utils.js';
import { fromZonedTime } from 'date-fns-tz';

/**
 * Timezone used for BG Stats timestamp data.
 * BG Stats stores timestamps in Mountain Time (America/Denver).
 * This timezone handles DST transitions automatically.
 * @constant {string}
 */
const BGSTATS_TIMEZONE = 'America/Denver';

/**
 * Namespace prefix marking a tag as source-data mapping rather than descriptive.
 * @constant {string}
 */
const DATA_TAG_PREFIX = 'Data:';

/**
 * Enum representing the playUsedGameCopy field values from BG Stats.
 * @readonly
 * @enum {number}
 */
const PlayUsedGameCopyType = {
  NOT_SET: 0,
  MY_COPY: 1,
  OTHER_PLAYER_COPY: 2
};

/**
 * Gets the earliest acquired owned copy from a game's copies array.
 * @param {Array} copies - Array of copy objects
 * @returns {string|null} copyId of the earliest acquired owned copy, or null if none found
 */
function getEarliestOwnedCopy(copies) {
  if (!copies || copies.length === 0) {
    return null;
  }

  // Filter to owned copies with acquisition dates
  const ownedCopies = copies.filter(copy =>
    copy.status.owned && copy.acquisitionDate
  );

  if (ownedCopies.length === 0) {
    // No owned copies with dates - try owned copies without dates
    const ownedWithoutDates = copies.filter(copy => copy.status.owned);
    return ownedWithoutDates.length > 0 ? ownedWithoutDates[0].copyId : null;
  }

  // Sort by acquisition date (earliest first)
  ownedCopies.sort((a, b) => a.acquisitionDate.localeCompare(b.acquisitionDate));

  return ownedCopies[0].copyId;
}

/**
 * Selects the rating to use for a game from its copies.
 * Priority: owned copies (latest acquired) > unowned copies with rating.
 * If only one copy has a rating, uses that regardless of ownership.
 * @param {Array} copies - Array of processed copy objects (with rating field)
 * @returns {number|null} The selected rating or null if none
 */
function selectGameRating(copies) {
  if (!copies || copies.length === 0) {
    return null;
  }

  // Filter to copies with ratings
  const copiesWithRating = copies.filter(copy => copy.rating !== null);

  if (copiesWithRating.length === 0) {
    return null;
  }

  // If only one copy has a rating, use it
  if (copiesWithRating.length === 1) {
    return copiesWithRating[0].rating;
  }

  // Multiple copies with ratings - prefer owned copies
  const ownedWithRating = copiesWithRating.filter(copy => copy.status.owned);

  // Choose from owned if any, otherwise from all with rating
  const candidates = ownedWithRating.length > 0 ? ownedWithRating : copiesWithRating;

  // Sort by acquisition date descending (latest first), nulls last
  candidates.sort((a, b) => {
    if (!a.acquisitionDate && !b.acquisitionDate) return 0;
    if (!a.acquisitionDate) return 1;
    if (!b.acquisitionDate) return -1;
    return b.acquisitionDate.localeCompare(a.acquisitionDate);
  });

  return candidates[0].rating;
}

/**
 * Extracts copy metadata from a game's copies array.
 * @param {Array} copies - Array of copy objects from BG Stats
 * @returns {Array} Array of copy objects with dates, source, and status
 */
function extractCopyMetadata(copies) {
  const result = [];

  if (copies && copies.length > 0) {
    copies.forEach(copy => {
      let copyAcquisitionDate = null;
      let inventoryDate = null;
      let acquiredFrom = null;
      let pricePaid = null;
      let currency = null;
      let rating = null;
      let publicComment = null;

      if (copy.metaData) {
        try {
          const metadata = JSON.parse(copy.metaData);
          if (metadata.AcquisitionDate) {
            copyAcquisitionDate = metadata.AcquisitionDate; // Already in YYYY-MM-DD format
          }
          if (metadata.InventoryDate) {
            inventoryDate = metadata.InventoryDate;
          }
          if (metadata.AcquiredFrom) {
            const trimmed = metadata.AcquiredFrom.trim();
            if (trimmed) {
              acquiredFrom = trimmed;
            }
          }
          if (metadata.PricePaid) {
            const price = parseFloat(metadata.PricePaid);
            if (!isNaN(price)) {
              pricePaid = price;
            }
          }
          if (metadata.PricePaidCurrency) {
            currency = metadata.PricePaidCurrency;
          }
          if (metadata.Rating) {
            const parsedRating = parseFloat(metadata.Rating);
            if (!isNaN(parsedRating)) {
              rating = parsedRating;
            }
          }
          if (metadata.PublicComment) {
            const trimmed = metadata.PublicComment.trim();
            if (trimmed) {
              publicComment = trimmed;
            }
          }
        } catch (e) {
          // Invalid JSON in metaData, skip
        }
      }

      result.push({
        copyId: copy.uuid || null,
        versionName: copy.versionName || null,
        acquisitionDate: copyAcquisitionDate,
        inventoryDate: inventoryDate,
        acquiredFrom: acquiredFrom,
        status: {
          owned: copy.statusOwned === true,
          preordered: copy.statusPreordered === true,
        },
        pricePaid: pricePaid,
        currency: currency,
        publicComment: publicComment,
        rating: rating,
      });
    });
  }

  return result;
}

/**
 * Finds the expandalone tag ID from the tags array. The tag is named
 * "Data:Expandalone" in BG Stats (a data-mapping tag, not a descriptive one).
 * @param {Array} tags - Array of tag objects from BG Stats
 * @returns {number|undefined} Tag ID if found, undefined otherwise
 */
function findExpandaloneTagId(tags) {
  return tags.find(t => t.name.toLowerCase() === 'data:expandalone')?.id;
}

/**
 * Finds the "One Time" tag ID from the tags array.
 * @param {Array} tags - Array of tag objects from BG Stats
 * @returns {number|undefined} Tag ID if found, undefined otherwise
 */
function findOneTimeTagId(tags) {
  return tags.find(t => t.name.toLowerCase() === 'one time')?.id;
}

/**
 * Splits "Personal" tags into the two lookups a game needs, keyed by tag ID.
 *
 * Game-descriptive tags exclude any tag promoted to a dedicated game property
 * (e.g. Expandalone, One Time), since those are surfaced as booleans. Data tags
 * are the "Data:"-prefixed ones, which drive source-data mapping rather than
 * describe the game; a promoted tag still lands here so diagnostics can report
 * on it.
 *
 * @param {Array} tags - Array of tag objects from BG Stats
 * @param {Array<number|undefined>} promotedTagIds - Tag IDs promoted to properties
 * @returns {{gameTags: Map<number, string>, dataTags: Map<number, string>}} Tag ID to tag name
 */
function buildTagLookups(tags, promotedTagIds) {
  const promoted = new Set(promotedTagIds.filter(id => id !== undefined));
  const gameTags = new Map();
  const dataTags = new Map();

  tags.forEach(tag => {
    if (tag.type !== 'Personal') return;

    if (tag.name.startsWith(DATA_TAG_PREFIX)) {
      dataTags.set(tag.id, tag.name);
    } else if (!promoted.has(tag.id)) {
      gameTags.set(tag.id, tag.name);
    }
  });

  return { gameTags, dataTags };
}

/**
 * Resolves a game's tag references to sorted tag names through a lookup.
 * @param {Array} gameTags - Array of { tagRefId } from a BG Stats game
 * @param {Map<number, string>} lookup - Map of tag ID to tag name
 * @returns {Array<string>} Sorted tag names present in the lookup
 */
function resolveTagNames(gameTags, lookup) {
  return (gameTags || [])
    .map(tag => lookup.get(tag.tagRefId))
    .filter(name => name !== undefined)
    .sort((a, b) => a.localeCompare(b));
}

/**
 * Extracts players from players array.
 * @param {Array} players - Array of player objects from BG Stats
 * @returns {Array} Array of player objects with playerId and name
 */
function extractPlayers(players) {
  return players
    .map(player => ({
      playerId: player.id,
      name: player.name
    }))
    .sort((a, b) => a.playerId - b.playerId);
}

/**
 * Extracts locations from locations array.
 * @param {Array} locations - Array of location objects from BG Stats
 * @returns {Array} Array of location objects with locationId and name
 */
function extractLocations(locations) {
  return locations
    .map(location => ({
      locationId: location.id,
      name: location.name
    }))
    .sort((a, b) => a.locationId - b.locationId);
}

/**
 * Classifies a game based on mutually exclusive rules.
 * Priority: expandalone > base game > expansion
 * @param {Object} game - Game object from BG Stats
 * @param {boolean} isExpandalone - Whether game has expandalone tag
 * @returns {Object} Classification result with isBaseGame, isExpansion, isExpandalone
 */
function classifyGame(game, isExpandalone) {
  let finalIsBaseGame = false;
  let finalIsExpansion = false;
  let finalIsExpandalone = false;

  if (isExpandalone) {
    // Has expandalone tag - classify as expandalone
    finalIsExpandalone = true;
  } else if (game.isBaseGame === 1) {
    // Is base game (with or without expansion flag) - classify as base game
    finalIsBaseGame = true;
  } else if (game.isExpansion === 1) {
    // Pure expansion only
    finalIsExpansion = true;
  }
  // If none are set, all remain false (unknown type)

  return {
    isBaseGame: finalIsBaseGame,
    isExpansion: finalIsExpansion,
    isExpandalone: finalIsExpandalone
  };
}

/**
 * Builds a map of games with metadata and classification.
 * Modifies map in place by adding games.
 * @param {Array} games - Array of game objects from BG Stats
 * @param {number|undefined} expandaloneTagId - ID of the expandalone tag
 * @param {number|undefined} oneTimeTagId - ID of the "One Time" tag
 * @param {{gameTags: Map<number, string>, dataTags: Map<number, string>}} tagLookups - Tag ID to name lookups
 * @returns {Map} Map of game ID to enhanced game object
 */
function buildGamesMap(games, expandaloneTagId, oneTimeTagId, tagLookups) {
  const gamesMap = new Map();

  games.forEach(game => {
    // Check if game has expandalone tag
    const isExpandalone = expandaloneTagId && game.tags?.some(tag => tag.tagRefId === expandaloneTagId) || false;
    // Check if game has "One Time" tag (legacy games, escape rooms, etc.)
    const isNonReplayable = oneTimeTagId && game.tags?.some(tag => tag.tagRefId === oneTimeTagId) || false;

    // Extract copies metadata
    const copies = extractCopyMetadata(game.copies);

    // Select game-level rating from copies
    const rating = selectGameRating(copies);

    // Classify game based on mutually exclusive rules
    const classification = classifyGame(game, isExpandalone);

    const tags = resolveTagNames(game.tags, tagLookups.gameTags);
    const dataTags = resolveTagNames(game.tags, tagLookups.dataTags);

    // Extract image URLs: prefer game-level, then earliest owned copy, then null
    let thumbnailUrl = game.urlThumb || null;
    let coverUrl = game.urlImage || null;

    // Fall back to earliest owned copy if game doesn't have them
    if ((!thumbnailUrl || !coverUrl) && game.copies && game.copies.length > 0) {
      const earliestCopyId = getEarliestOwnedCopy(copies);
      if (earliestCopyId) {
        const earliestCopy = game.copies.find(copy => copy.uuid === earliestCopyId);
        if (earliestCopy) {
          if (!thumbnailUrl) {
            thumbnailUrl = earliestCopy.urlThumb || null;
          }
          if (!coverUrl) {
            coverUrl = earliestCopy.urlImage || null;
          }
        }
      }
    }

    // Strip rating from copies for output (rating is stored at game level only)
    const outputCopies = copies.map(({ rating: _rating, ...rest }) => rest);

    gamesMap.set(game.id, {
      id: game.id,
      name: game.name,
      bggId: game.bggId,
      year: game.bggYear || null,
      rating: rating,
      isBaseGame: classification.isBaseGame,
      isExpansion: classification.isExpansion,
      isExpandalone: classification.isExpandalone,
      isNonReplayable: isNonReplayable,
      tags: tags,
      dataTags: dataTags,
      copies: outputCopies,
      thumbnailUrl: thumbnailUrl,
      coverUrl: coverUrl,
    });
  });

  return gamesMap;
}

/**
 * Collects durations per game from plays array.
 * Filters out zero durations.
 * @param {Array} plays - Array of play objects from BG Stats
 * @returns {Map} Map of game ID to array of durations
 */
function collectGameDurations(plays) {
  const gameDurationsMap = new Map();

  plays.forEach(play => {
    const gameId = play.gameRefId;
    const duration = play.durationMin || 0;

    if (duration > 0) {
      if (!gameDurationsMap.has(gameId)) {
        gameDurationsMap.set(gameId, []);
      }
      gameDurationsMap.get(gameId).push(duration);
    }
  });

  return gameDurationsMap;
}

/**
 * Calculates typical play times for all games.
 * Modifies gamesMap in place by setting typicalPlayTimeMinutes property.
 * @param {Map} gamesMap - Map of game ID to game object
 * @param {Map} gameDurationsMap - Map of game ID to array of durations
 * @param {Array} plays - Array of play objects from BG Stats
 */
function calculateTypicalPlayTimes(gamesMap, gameDurationsMap, plays) {
  // Calculate median for each game
  gameDurationsMap.forEach((durations, gameId) => {
    if (gamesMap.has(gameId)) {
      const median = calculateMedian(durations);
      gamesMap.get(gameId).typicalPlayTimeMinutes = median;
    }
  });

  // Ensure all games have typicalPlayTimeMinutes property (null if no data yet)
  gamesMap.forEach(game => {
    if (!game.hasOwnProperty('typicalPlayTimeMinutes')) {
      game.typicalPlayTimeMinutes = null;
    }
  });

  // Count plays per game to identify games that need 30-minute default
  const gamePlayCounts = new Map();
  plays.forEach(play => {
    const gameId = play.gameRefId;
    gamePlayCounts.set(gameId, (gamePlayCounts.get(gameId) || 0) + 1);
  });

  // Apply 30-minute default to games with plays but no duration data
  gamesMap.forEach(game => {
    if (game.typicalPlayTimeMinutes === null && gamePlayCounts.has(game.id)) {
      game.typicalPlayTimeMinutes = 30;
    }
  });
}

/**
 * Processes play records, extracting dates and denormalizing durations.
 * @param {Array} plays - Array of play objects from BG Stats
 * @param {Map} gamesMap - Map of game ID to game object
 * @returns {Array} Array of processed play objects
 */
function processPlays(plays, gamesMap) {
  const processedPlays = [];

  plays.forEach(play => {
    const gameId = play.gameRefId;
    const playDate = play.playDate.split(' ')[0]; // Just the date part (YYYY-MM-DD)
    const originalDuration = play.durationMin || 0;

    let finalDuration = originalDuration;
    let isEstimated = false;

    // If duration is missing (0), use game's typical play time
    if (originalDuration === 0 && gamesMap.has(gameId)) {
      const gameTypicalTime = gamesMap.get(gameId).typicalPlayTimeMinutes;
      if (gameTypicalTime !== null) {
        finalDuration = gameTypicalTime;
        isEstimated = true;
      }
    }

    // Extract copy ID based on playUsedGameCopy enum
    let copyId = null;
    if (gamesMap.has(gameId)) {
      const game = gamesMap.get(gameId);
      let playUsedGameCopyType = PlayUsedGameCopyType.NOT_SET;

      // Parse playUsedGameCopy from metaData
      if (play.metaData) {
        try {
          const metadata = JSON.parse(play.metaData);
          if (metadata.playUsedGameCopy !== undefined) {
            playUsedGameCopyType = metadata.playUsedGameCopy;
          }
        } catch (e) {
          // Invalid JSON in metaData, treat as NOT_SET
        }
      }

      // Handle enum cases
      if (playUsedGameCopyType === PlayUsedGameCopyType.MY_COPY) {
        // My copy - check for explicit UUID, otherwise use earliest owned copy
        if (play.playGameCopyUuid) {
          // Find copy by UUID
          const matchingCopy = game.copies.find(copy => copy.copyId === play.playGameCopyUuid);
          copyId = matchingCopy ? matchingCopy.copyId : getEarliestOwnedCopy(game.copies);
        } else {
          // No explicit UUID - use earliest owned copy
          copyId = getEarliestOwnedCopy(game.copies);
        }
      } else if (playUsedGameCopyType === PlayUsedGameCopyType.NOT_SET) {
        // Not set - assume my copy if I own the game
        copyId = getEarliestOwnedCopy(game.copies);
      }
      // playUsedGameCopyType === OTHER_PLAYER_COPY: copyId remains null
    }

    // Extract player IDs from playerScores, excluding NPCs
    const players = play.playerScores && Array.isArray(play.playerScores)
      ? play.playerScores
          .filter(ps => {
            if (!ps.metaData) return true;
            try {
              const metadata = JSON.parse(ps.metaData);
              return metadata.isNpc !== 1;
            } catch (e) {
              return true;
            }
          })
          .map(ps => ps.playerRefId)
      : [];

    // Extract location ID
    const locationId = play.locationRefId;

    processedPlays.push({
      gameId: gameId,
      copyId: copyId,
      date: playDate,
      timestamp: play.playDate,
      durationMin: finalDuration,
      durationEstimated: isEstimated,
      players: players,
      locationId: locationId
    });
  });

  return processedPlays;
}

/**
 * Finalizes output by converting maps to arrays, sorting, and adding metadata.
 * @param {Map} gamesMap - Map of game ID to game object
 * @param {Array} plays - Array of processed play objects
 * @param {Array} players - Array of player objects
 * @param {Array} locations - Array of location objects
 * @param {number} selfPlayerId - Player ID of the owner
 * @param {number|null} anonymousPlayerId - Player ID for anonymous players
 * @param {number|null} homeLocationId - Location ID for home
 * @returns {Object} Final output object with games, plays, players, locations, and metadata
 */
function finalizeOutput(gamesMap, plays, players, locations, selfPlayerId, anonymousPlayerId, homeLocationId) {
  const games = Array.from(gamesMap.values());

  // Sort games by name for easier browsing
  games.sort((a, b) => a.name.localeCompare(b.name));

  // Sort plays by timestamp (most recent first)
  plays.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  // Use latest play timestamp for generatedAt
  let generatedAt;
  if (plays.length > 0) {
    // Parse timestamp as Mountain Time and convert to UTC
    // plays[0].timestamp format: "YYYY-MM-DD HH:MM:SS"
    // Example: "2024-01-15 14:30:00" in Mountain Time
    const timestamp = plays[0].timestamp.replace(' ', 'T'); // Convert to ISO-like format
    const utcDate = fromZonedTime(timestamp, BGSTATS_TIMEZONE);
    generatedAt = utcDate.toISOString();
  } else {
    // Fallback to current time if no plays exist
    generatedAt = new Date().toISOString();
  }

  // Create output data
  return {
    selfPlayerId: selfPlayerId,
    anonymousPlayerId: anonymousPlayerId,
    homeLocationId: homeLocationId,
    games: games,
    plays: plays,
    players: players,
    locations: locations,
    generatedAt: generatedAt,
  };
}

/**
 * Delay helper for rate limiting BGG API requests.
 * @param {number} ms - Milliseconds to wait
 * @returns {Promise<void>}
 */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Prompts the user interactively for a base game BGG ID. 
 * Only works when stdin is a TTY (local terminal).
 * @param {string} expansionName - Name of the expansion needing a base game
 * @param {Map} gamesMap - Map of game ID to game object (for validation)
 * @returns {Promise<number|null>} The internal game ID of the base game, or null if skipped
 */
async function promptForBaseGameId(expansionName, gamesMap) {
  if (!process.stdin.isTTY) return null;

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise(resolve => {
    rl.question(`No base game found for "${expansionName}". Enter base game BGG ID (or press Enter to skip): `, resolve);
  });
  rl.close();

  const bggId = parseInt(answer.trim(), 10);
  if (isNaN(bggId)) return null;

  let game = null;
  for (const [, g] of gamesMap) {
    if (g.bggId === bggId) { game = g; break; }
  }

  if (!game) {
    console.log(`  BGG ID ${bggId} not found in collection, skipping.`);
    return null;
  }
  if (!game.isBaseGame) {
    console.log(`  Game "${game.name}" (BGG ID ${bggId}) is not a base game, skipping.`);
    return null;
  }

  console.log(`  Linked to "${game.name}"`);
  return game.id;
}

/**
 * Fetches linked base game BGG IDs from the BGG API.
 * @param {number} bggId - BGG ID of the expansion/expandalone
 * @param {string} linkDataIndex - 'expandsboardgame' for expansions, 'boardgameintegration' for expandalones
 * @returns {Promise<number[]>} Array of BGG IDs for linked base games
 */
async function fetchLinkedBaseGameBggIds(bggId, linkDataIndex) {
  const url = `https://api.geekdo.com/api/geekitem/linkeditems?ajax=1&linkdata_index=${linkDataIndex}&nosession=1&objectid=${bggId}&objecttype=thing&pageid=1&showcount=100&sort=name&subtype=boardgame`;
  const response = await fetch(url);
  const data = await response.json();
  return data.items.map(item => parseInt(item.objectid, 10));
}

/**
 * Loads the BGG base game cache from disk.
 * @param {string} cachePath - Path to the cache JSON file
 * @returns {Map<string, number[]>} Map of BGG ID string to array of internal base game IDs
 */
function loadBggCache(cachePath) {
  try {
    const data = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
    return new Map(Object.entries(data));
  } catch (e) {
    return new Map();
  }
}

/**
 * Saves the BGG base game cache to disk.
 * @param {string} cachePath - Path to the cache JSON file
 * @param {Map<string, number[]>} cache - Map of BGG ID string to array of internal base game IDs
 */
function saveBggCache(cachePath, cache) {
  const obj = Object.fromEntries(cache);
  fs.writeFileSync(cachePath, JSON.stringify(obj, null, 2) + '\n');
}

/**
 * Builds expansion links mapping base game IDs to their expansion/expandalone IDs.
 * Uses two data sources (both always consulted, results merged):
 * 1. expansionPlays from play records
 * 2. BGG API (cached)
 *
 * @param {Array} plays - Raw plays array from BGStatsExport
 * @param {Map} gamesMap - Map of game ID to game object (already classified)
 * @param {Map<string, number[]>} bggCache - BGG cache (mutated in place with new entries)
 * @param {boolean} forceRefreshBggCache - If true, re-fetch all BGG data ignoring cache
 * @param {boolean} bggFetchEnabled - If false, skip BGG API calls entirely (use only expansionPlays)
 * @returns {Promise<Map<number, number[]>>} Map of base game ID to sorted array of expansion/expandalone IDs
 */
async function buildExpansionLinks(plays, gamesMap, bggCache, forceRefreshBggCache, bggFetchEnabled) {
  const baseToExpansions = new Map(); // baseGameId -> Set<expansionId>

  // Build bggId -> gameId lookup
  const bggIdToGameId = new Map();
  gamesMap.forEach(game => {
    if (game.bggId) bggIdToGameId.set(game.bggId, game.id);
  });

  // Collect base game IDs for filtering BGG results
  const baseGameIds = new Set();
  gamesMap.forEach(game => {
    if (game.isBaseGame) baseGameIds.add(game.id);
  });

  // Helper to add an expansion to a base game's set
  function addLink(baseGameId, expansionId) {
    if (!baseToExpansions.has(baseGameId)) {
      baseToExpansions.set(baseGameId, new Set());
    }
    baseToExpansions.get(baseGameId).add(expansionId);
  }

  // Source 1: expansionPlays from play records
  plays.forEach(play => {
    if (play.expansionPlays && play.expansionPlays.length > 0) {
      play.expansionPlays.forEach(ep => {
        if (gamesMap.has(ep.gameRefId) && gamesMap.has(play.gameRefId)) {
          addLink(play.gameRefId, ep.gameRefId);
        }
      });
    }
  });

  // Source 2: BGG API (cached) — only when enabled
  let fetchCount = 0;
  if (bggFetchEnabled) {
    for (const [, game] of gamesMap) {
      if (!game.isExpansion && !game.isExpandalone) continue;
      if (!game.bggId) continue;

      const bggIdStr = String(game.bggId);

      if (!forceRefreshBggCache && bggCache.has(bggIdStr)) {
        // Use cached result
        const cachedBaseGameIds = bggCache.get(bggIdStr);
        cachedBaseGameIds.forEach(baseId => addLink(baseId, game.id));
        continue;
      }

      // Fetch from BGG API — try primary endpoint, then containedin as fallback
      const primaryIndex = game.isExpandalone ? 'boardgameintegration' : 'expandsboardgame';
      try {
        if (fetchCount > 0) await delay(200);
        let linkedBggIds = await fetchLinkedBaseGameBggIds(game.bggId, primaryIndex);
        fetchCount++;

        // Filter to in-collection base games and map BGG IDs to internal IDs
        let filteredBaseGameIds = linkedBggIds
          .map(bggId => bggIdToGameId.get(bggId))
          .filter(id => id !== undefined && baseGameIds.has(id));

        // Fallback: try containedin if primary yielded no results
        if (filteredBaseGameIds.length === 0) {
          await delay(200);
          linkedBggIds = await fetchLinkedBaseGameBggIds(game.bggId, 'containedin');
          fetchCount++;

          filteredBaseGameIds = linkedBggIds
            .map(bggId => bggIdToGameId.get(bggId))
            .filter(id => id !== undefined && baseGameIds.has(id));
        }

        // If no base game found, prompt user or warn
        if (filteredBaseGameIds.length === 0) {
          const manualId = await promptForBaseGameId(game.name, gamesMap);
          if (manualId !== null) {
            filteredBaseGameIds = [manualId];
          } else if (!process.stdin.isTTY) {
            console.warn(`Warning: No base game found for "${game.name}" (bggId: ${game.bggId})`);
          }
        }

        // Only cache non-empty results
        if (filteredBaseGameIds.length > 0) {
          bggCache.set(bggIdStr, filteredBaseGameIds);
          filteredBaseGameIds.forEach(baseId => addLink(baseId, game.id));
        }
      } catch (e) {
        // BGG fetch failed — skip this game, don't cache
      }
    }
  }

  if (fetchCount > 0) {
    console.log(`Fetched ${fetchCount} expansion links from BGG API`);
  }

  // Convert Sets to sorted arrays
  const result = new Map();
  baseToExpansions.forEach((expansionSet, baseGameId) => {
    result.set(baseGameId, [...expansionSet].sort((a, b) => a - b));
  });

  return result;
}

// Pure transformation function (testable)
async function processData(bgStatsData, { bggCachePath = null, forceRefreshBggCache = false } = {}) {
  // Extract players and locations
  const players = extractPlayers(bgStatsData.players);
  const locations = extractLocations(bgStatsData.locations);
  const selfPlayerId = bgStatsData.userInfo.meRefId;

  // Find anonymous player ID
  const anonymousPlayer = bgStatsData.players.find(p => p.isAnonymous);
  const anonymousPlayerId = anonymousPlayer ? anonymousPlayer.id : null;

  // Find home location ID (location named "🏡 Home")
  const homeLocation = bgStatsData.locations.find(loc => loc.name === '🏡 Home');
  const homeLocationId = homeLocation ? homeLocation.id : null;

  // Build games map from BG Stats
  const expandaloneTagId = findExpandaloneTagId(bgStatsData.tags);
  const oneTimeTagId = findOneTimeTagId(bgStatsData.tags);
  const tagLookups = buildTagLookups(bgStatsData.tags, [expandaloneTagId, oneTimeTagId]);
  const gamesMap = buildGamesMap(bgStatsData.games, expandaloneTagId, oneTimeTagId, tagLookups);

  // Build expansion links (expansionPlays + BGG API when cache path provided)
  const bggFetchEnabled = bggCachePath !== null;
  const bggCache = bggFetchEnabled ? loadBggCache(bggCachePath) : new Map();
  const expansionLinks = await buildExpansionLinks(bgStatsData.plays, gamesMap, bggCache, forceRefreshBggCache, bggFetchEnabled);
  if (bggFetchEnabled) saveBggCache(bggCachePath, bggCache);

  // Apply expansionIds to games
  gamesMap.forEach(game => {
    if (game.isBaseGame) {
      game.expansionIds = expansionLinks.get(game.id) || [];
    } else {
      game.expansionIds = null;
    }
  });

  // Calculate typical play times for all games
  const gameDurationsMap = collectGameDurations(bgStatsData.plays);
  calculateTypicalPlayTimes(gamesMap, gameDurationsMap, bgStatsData.plays);

  // Process plays (store date, game reference, duration data, players, and location)
  const plays = processPlays(bgStatsData.plays, gamesMap);

  // Finalize output (convert to arrays, sort, add metadata)
  return finalizeOutput(gamesMap, plays, players, locations, selfPlayerId, anonymousPlayerId, homeLocationId);
}

export { processData };
