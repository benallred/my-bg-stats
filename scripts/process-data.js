import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { processData } from './transform-game-data.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// File paths
const BG_STATS_FILE = path.join(__dirname, '..', 'BGStatsExport.json');
const OUTPUT_FILE = path.join(__dirname, '..', 'data.json');
const BGG_CACHE_FILE = path.join(__dirname, '..', 'bgg-base-game-cache.json');

// CLI args
const forceRefreshBggCache = process.argv.includes('--force-refresh-bgg-cache');

console.log('Starting data preprocessing...');
if (forceRefreshBggCache) {
  console.log('Force refreshing BGG cache...');
}

// Read BG Stats JSON
console.log('Reading BGStatsExport.json...');
const bgStatsData = JSON.parse(fs.readFileSync(BG_STATS_FILE, 'utf-8'));

// Process data
console.log('Processing data...');
const outputData = await processData(bgStatsData, {
  bggCachePath: BGG_CACHE_FILE,
  forceRefreshBggCache,
});

// Write output file
console.log('Writing data.json...');
fs.writeFileSync(OUTPUT_FILE, JSON.stringify(outputData, null, 2));

// Helper functions for statistics
function isGameOwned(game) {
  return game.copies && game.copies.length > 0 && game.copies.some(copy => copy.status.owned === true);
}

function hasUnknownAcquisitionDate(game) {
  if (!game.copies || game.copies.length === 0) return false;
  const ownedCopies = game.copies.filter(copy => copy.status.owned === true);
  if (ownedCopies.length === 0) return false;
  return ownedCopies.some(copy => !copy.acquisitionDate);
}

// Print statistics
const { games, plays } = outputData;
console.log('\n=== Processing Complete ===');
console.log(`Total games: ${games.length}`);
console.log(`Games currently owned: ${games.filter(isGameOwned).length}`);
console.log(`Total plays: ${plays.length}`);
console.log(`Base games: ${games.filter(g => g.isBaseGame).length}`);
console.log(`  - Owned: ${games.filter(g => g.isBaseGame && isGameOwned(g)).length}`);
console.log(`Expandalones: ${games.filter(g => g.isExpandalone).length}`);
console.log(`  - Owned: ${games.filter(g => g.isExpandalone && isGameOwned(g)).length}`);
console.log(`Expansions: ${games.filter(g => g.isExpansion).length}`);
console.log(`  - Owned: ${games.filter(g => g.isExpansion && isGameOwned(g)).length}`);
console.log(`Games with unknown acquisition date: ${games.filter(hasUnknownAcquisitionDate).length}`);
const withExpansions = games.filter(g => g.expansionIds !== null && g.expansionIds.length > 0);
console.log(`Base games with linked expansions: ${withExpansions.length}`);
console.log(`\nOutput written to: ${OUTPUT_FILE}`);
