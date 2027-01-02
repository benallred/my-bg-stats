# Agent Guidelines for my-bg-stats

## Board Game Statistics Terminology

### Base Game Definition

In board game statistics contexts, "base game" refers exclusively to standalone games that are neither expansions nor expandalones:

- **Base game**: A standalone game that is not an expansion and not an expandalone
- **Expansion**: Content that requires another game to play
- **Expandalone**: Standalone game that can be played independently but also functions as an expansion to another game

These categories are mutually exclusive. A game classified as an expandalone is NOT a base game, even though it can be played standalone.

### Session Definition

A "session" is approximated as a unique calendar day. Multiple plays may occur during separate sessions on the same day, but we have no way to distinguish them from our data. Therefore:

- **Session**: All plays that occur on the same calendar day
- Use the term "session" (not "day") when describing this concept in code and UI
- One session = one unique date, regardless of how many plays occurred

### Milestone vs. Logging Total

Do NOT use the word "milestone" for cumulative totals of hours, sessions, or plays. These two concepts are distinct:

- **Milestone**: A per-game play-count tier — fives (5+), dimes (10+), quarters (25+), centuries (100+). See `getMilestones` and the `Milestone` tier collection. "Milestone" refers only to these per-game tiers.
- **Logging total**: A cumulative all-time (or year) total of a metric crossing a round-number threshold (e.g. logging your 100th hour, 250th play). See `getLoggingTotals` (Year in Review) and `getCumulativeLoggingTotals` (Achievements). Never call these "milestones", and do not call them "logging achievements" (the word "achievement" is reserved for the Achievements feed as a whole; a logging total is one *type* of achievement in it).

### Affinity

**Affinity** is an attempt to calculate "favorite" using an equation. A game's affinity is `(rating − 4.5) × √(√(faded hours × faded months))`. Faded months counts each month the game was played in once, and an hour or a month halves in weight every two years. It lives in `stats/affinity.js` and orders the Top 10's and the Virtual Shelf.

- Call the number "affinity", never "score" or "ranking". A "ranking" is the order of games by any number (rating, hours, affinity). Games with the highest affinity are "favorites", as in the favorite achievements, the Favorites section of Year in Review, and the Virtual Shelf's Favorite sort.
- An unrated game is scored as if rated 5 but still shows as unrated.
- `rating − 4.5` counts as at least 0.1, so among games rated 4.5 or lower the more played one has the higher affinity.
- Keep the fade exponential and at one rate for hours and months, and keep both under a power such as the square root. Then time passing shrinks every affinity without reordering games; a logarithm would break that.
- Ratings have no history, so a past year's affinities use today's ratings.
- The formula is explained in words in `affinity-modal` in `index.html` and in `AFFINITY_EXPLANATION` in `app.js`. Update both when the formula or a constant changes.
- A "favorite" achievement is a play that puts a game in the top 10 or at #1, and a game that drops out and comes back earns it again (`isReturn`). Places are worked out with today's ratings, so rating a game can change past achievements.

### Tag Namespace

A tag name may carry a prefix: `Replaces:Phase 10`, `Data:Expandalone`. Call the prefix a **tag namespace** and the rest the **value** — not "tag type" (BG Stats tag objects already have a `type` field), "tag category", or "tag-tag".

- Namespaces that describe games are registered in `TAG_NAMESPACES` in `stats/tag-stats.js`, which sets each one's section heading in the Top 10's detail and how its list titles read (`Replaces` → "Top 10 games that replace Phase 10").
- Unprefixed tags fall under `DEFAULT_TAG_NAMESPACE` — heading "Categories", title "Top 10 <tag>".
- The "All games" list ignores tags and holds every base game that is rated or played. `getTopTenSections` puts it first in Categories, under the stand-in tag `*`. It is the list shown when the Top 10's opens.
- A namespace found in the data with no registry entry falls back to its own prefix as the heading and the default title phrasing, so adding `Theme:` or `Mechanic:` tags in BG Stats works before any code change. Register it to control the wording.
- `Data:` is a source-data mapping namespace, not a descriptive one. `buildTagLookups` in `scripts/transform-game-data.js` splits it off into each game's `dataTags` field, so it never reaches `tags` and never appears in the Top 10's. `getDataTagGroups` in `stats/tag-stats.js` groups games by data tag, and `renderDataTagCards` in `app.js` gives each one a Diagnostics card. A tag promoted to a game property (`Data:Expandalone` → `isExpandalone`) still lands in `dataTags` so diagnostics can report on it.

## Metric Ordering Convention

When hours, sessions, and plays are used together for any reason, they MUST always appear in this order:

1. **Hours** (first)
2. **Sessions** (second)
3. **Plays** (third)

This ordering applies to:
- UI display elements
- Code variable declarations
- Function parameter documentation
- Test cases
- Any other context where multiple metrics appear together

**Special case for switch statements with defaults:**
When using switch statements where hours is the default/fallthrough case, the order should be:
1. Sessions (explicit case)
2. Plays (explicit case)
3. Hours (default case, comes last)

This allows hours to be the default while maintaining logical grouping of explicit cases.

**"Most played" means all three metrics, in order:**
Whenever games are ranked or tie-broken by how much they've been played (and no single metric was chosen by the user), compare hours, then sessions, then plays — never one metric alone. Compute the values from the plays (e.g. `getMetricValuesThroughYear`). See `metricTiebreak` in `app.js` and `createMostPlayedComparator` in `stats/game-helpers.js`.

**Examples:**
```javascript
// Correct ordering - variable declarations
hoursHIndexIncrease: calculateHIndexIncrease(..., Metric.HOURS),
sessionsHIndexIncrease: calculateHIndexIncrease(..., Metric.SESSIONS),
playsHIndexIncrease: calculateHIndexIncrease(..., Metric.PLAYS),

// Correct ordering - switch with hours as default
switch (metric) {
  case Metric.SESSIONS:
    return calculateSessionValue();
  case Metric.PLAYS:
    return calculatePlaysValue();
  case Metric.HOURS:
  default:
    return calculateHoursValue();
}
```

## Function Parameter Defaults

Do NOT use default parameter values in function signatures except when `null` is meaningful.

**Rules:**
- Required parameters that should always be explicitly passed: **no default value**
- Optional parameters where `null` is a valid/meaningful value: **use `= null`**

**Examples:**

```javascript
// CORRECT - metric is required, must be explicitly passed
function calculateHIndexIncrease(games, plays, year, metric) {
  // ...
}

// CORRECT - year is optional, null means "all time"
function calculateTraditionalHIndex(games, plays, year = null) {
  // ...
}

// INCORRECT - don't use arbitrary defaults for required parameters
function calculateHIndexIncrease(games, plays, year, metric = Metric.PLAYS) {
  // ...
}
```

This ensures function calls are explicit and self-documenting about required vs optional parameters.

## Time Duration Data Storage

Always aggregate and store time durations in **minutes**, never hours.

**Rules:**
- Data layer (stats.js): Always work with minutes for calculations and return values
- Display layer (app.js): Convert minutes to hours/formatted strings only when rendering

**Rationale:**
- Minutes provide integer precision for most play durations
- Consistent unit throughout data calculations prevents conversion errors
- Display concerns remain separate from data concerns

**Examples:**

```javascript
// CORRECT - data layer stores minutes
function getDaysPlayedByGame(games, plays, year = null) {
  // ...
  gameDays.minutesPerDay.set(play.date, currentMinutes + play.durationMin);
  // ...
  return {
    minMinutes: Math.min(...minutesPerDayArray),
    maxMinutes: Math.max(...minutesPerDayArray),
    // ...
  };
}

// CORRECT - display layer converts to hours
function showDaysPlayedBreakdown(container) {
  const formatMinutes = (minutes) => {
    const hrs = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  };
  // ...
}

// INCORRECT - data layer converts to hours
function getDaysPlayedByGame(games, plays, year = null) {
  // ...
  gameDays.hoursPerDay.set(play.date, currentHours + (play.durationMin / 60));
  // ...
}
```

## Metric Keyword Highlighting in Year in Review

When displaying metric keywords (hours, sessions, plays) in Year in Review UI, always wrap them with the `metric-name` span for consistent highlighting:

```html
<span class="metric-name hours">hours</span>
<span class="metric-name sessions">sessions</span>
<span class="metric-name plays">plays</span>
```

**Example:**
```javascript
// CORRECT - metric keywords highlighted
`Solo <span class="metric-name hours">hours</span>:`
`Solo <span class="metric-name sessions">sessions</span>:`
`Solo <span class="metric-name plays">plays</span>:`

// INCORRECT - plain text
`Solo hours:`
`Solo sessions:`
`Solo plays:`
```

## Achievement Sentence Structure

Each achievement in the Achievements list renders as a single sentence that includes the game whose play triggered it. Where the game goes in that sentence depends on the game's role in the achievement:

- **The game is the subject** — the game itself reached something → **game first**.
- **The game is only the trigger** — an overall/collection stat advanced and this play happened to push it over → **game last** (after "while playing").

Apply this rule to every new achievement type: lead with the game only when the game is what the achievement is about.

**Examples:**

```javascript
// CORRECT - milestone: the game reached the tier, so game leads
`${gameHtml} reached a dime — 10 <span class="metric-name plays">plays</span>`

// CORRECT - logging total / h-index / staircase: an overall stat advanced,
// the game is only the trigger, so game goes last
`Reached 1,200 total <span class="metric-name hours">hours</span> logged while playing ${gameHtml}`
`Raised your <span class="metric-name hours">hours</span> h-index to 25 while playing ${gameHtml}`

// INCORRECT - game leads even though it is only the trigger
`${gameHtml} pushed your hours h-index to 25`
```

## Trailing Commas

Always use trailing commas in multi-line constructs where they are syntactically valid:

- Array literals
- Object literals
- Function parameters and arguments
- Import/export statements

**Rationale:**
- Cleaner diffs when adding/removing items (only one line changes)
- Reduces merge conflicts
- Consistent style throughout codebase

**Examples:**

```javascript
// CORRECT - trailing commas
const stats = {
    hours: 100,
    sessions: 50,
    plays: 200,
};

const games = [
    'Catan',
    'Wingspan',
    'Azul',
];

calculateStats(
    gameData.games,
    gameData.plays,
    currentYear,
);

// INCORRECT - missing trailing commas
const stats = {
    hours: 100,
    sessions: 50,
    plays: 200
};
```

## New Feature & Stat Integration

Every new feature or stat must consider representation in **both** of these surfaces:

1. **Year in Review** — the per-year retrospective (shown when a specific year is selected).
2. **Achievements** — the all-time running list (shown on the All Time filter).

If the user has not specified how (or whether) the new feature/stat should appear in each, **prompt them** — separately for Year in Review and for Achievements. The decision must be explicit, never skipped silently: not every stat belongs in both (or either), but that should be a deliberate choice.

When a stat is added to Year in Review, also follow "Year in Review Summary Updates" below.

## Card Charts

A card's charts are registered in `statCharts` in `app.js`, keyed by stat type. A new clickable card whose value changes over time needs an entry; a card may have several charts or none.

- Charts show change over time, not the makeup of the current number.
- `calculateValue` returns the same number the card shows, so the chart always agrees with the card.
- On All Time, every chart is a line of the running value (total hours so far, h-index so far), never one column per year.
- A tier's chart (milestones, value clubs) can add a dashed line for that tier and higher, because a tier shrinks as its games move up. The line starts hidden, and tapping its legend entry shows it.
- With a year selected, every chart is columns that compare that year with the others.
- Above 768px charts sit above the details. At or below it, the header button flips between the charts and the table.

## Pre-Logging Years

A pre-logging year is a year before the first logged play (`isPreLogging` from `getAvailableYears`). It has acquisition data but no plays, so every stat built from plays would show zeros.

Give every dashboard card whose value comes from plays the `requires-plays` class in `index.html`, and give the same class to a group heading when every card under it has it. In a pre-logging year `updateSectionVisibility` puts `pre-logging` on `<body>`, and one CSS rule hides everything marked. `isPlayBasedStat` reads the same class to close an open detail when the user switches to a pre-logging year.

Do not hide play-based cards with per-card JavaScript checks. A card that only needs collection data (acquisitions, prices, ratings of owned games) stays unmarked.

```html
<!-- CORRECT - play-based card is marked -->
<article class="widget widget--1x1 clickable requires-plays" id="solo-card" data-stat="solo">

<!-- INCORRECT - play-based card left unmarked shows zeros in pre-logging years -->
<article class="widget widget--1x1 clickable" id="solo-card" data-stat="solo">
```

## Filter Scope Icons

A dashboard card shows a slashed icon for each filter its stat ignores: the year filter, the base metric, or both. A card that counts everything through the selected year shows a calendar with an arrow. A card that follows the base metric and counts only the selected year shows none. The calendar icons are hidden on All Time, where they say nothing. Give each new card in `index.html` an entry in `FILTER_SCOPES` (`stats/filter-scope.js`), keyed by the card's id. A test fails when a card has no entry or an entry has no card.

- **Year scope** (`YearScope`): `SELECTED` when the card counts only the selected year, `THROUGH` when it counts everything up to and including that year, `IGNORED` when nothing on the card or in its detail changes with the year. A `THROUGH` card's detail title says "(through 2025)", not "(2025)"
- **Follows the base metric**: the values, titles, or listed rows change with hours, sessions, or plays. Picking only a table's default sort column does not count.

## Year in Review Summary Updates

When adding new details or stats to the Year in Review feature, always ask the user if and how they want the Summary section updated to reflect the new information.

The Summary section provides a high-level overview, so not every detail needs to appear there. Ask the user:
1. Whether this new stat should be mentioned in the Summary
2. If yes, how they want it presented (e.g., as a standalone line, incorporated into existing text, etc.)

## Play Next Suggestion Metric Coverage

Play next suggestions are NOT metric-aware (they don't respond to the currentBaseMetric filter). When a suggestion algorithm is metric-based, it should generate separate suggestions for ALL THREE metric types (hours, sessions, plays), following the metric ordering convention.

**Example - Milestone suggestions:**
```javascript
suggestForNextMilestone(gamePlayData, Metric.HOURS),
suggestForNextMilestone(gamePlayData, Metric.SESSIONS),
suggestForNextMilestone(gamePlayData, Metric.PLAYS),
```

This ensures users see relevant suggestions regardless of which metric filter they have selected.

## No Defensive Code for Impossible Cases

Do not add defensive code (null checks, fallback values, try/catch) for conditions that cannot occur based on the logic flow.

**Rules:**
- If the code path guarantees a value exists, access it directly
- Do not add ternaries or null checks "just in case"
- Trust the logic that got you there

**Example:**
```javascript
// CORRECT - exited games must have play data (that's why they exited)
const exitedShameGames = previousShame.games
  .filter(g => !currentIds.has(g.game.id))
  .map(g => {
    const playData = metricValues.get(g.game.id);
    return {
      ...g,
      hours: playData.totalMinutes / 60,
    };
  });

// INCORRECT - unnecessary defensive check
const exitedShameGames = previousShame.games
  .filter(g => !currentIds.has(g.game.id))
  .map(g => {
    const playData = metricValues.get(g.game.id);
    return {
      ...g,
      hours: playData ? playData.totalMinutes / 60 : 0,  // playData always exists here
    };
  });
```

## No Backward Compatibility

Assume every link, permalink parameter, data file, and stored value is current. Do not write code whose only job is to keep an older form working.

**Never add, unless explicitly asked for it:**
- A redirect or rewrite for a renamed permalink parameter or `stat` value
- A reader for a previous `data.json` shape
- An alias for a renamed field, function, or CSS class
- A fallback for a localStorage key that changed name

Rename or delete the old thing outright and let stale references break. A link that stops working is cheaper than a compatibility path that lives forever.

## Pre-Commit Requirements

**CRITICAL: Always run the test suite before creating any commit.**

Before committing changes:

1. **Run tests with coverage**: Execute `npm run test:coverage` (see note below about Git Bash on Windows) to ensure all tests pass and coverage thresholds are met
2. **Verify output**: Confirm no test failures and coverage meets configured thresholds
3. **Fix issues**: If tests fail or coverage drops, resolve issues before committing

**Never commit code that:**
- Fails any test
- Reduces coverage below configured thresholds
- Has not been tested

This ensures the codebase remains stable and well-tested at all times.

### No Real BGG API Calls in Tests

Tests must NEVER make real HTTP requests to the BGG API (`api.geekdo.com`). Always mock `globalThis.fetch` when testing code that uses BGG fetching. To enable BGG fetching in tests, pass `bggCachePath` and `forceRefreshBggCache: true` to `processData` along with a mocked fetch. Without `bggCachePath`, BGG fetching is disabled entirely.

### Running Tests in Git Bash on Windows

**Important**: Vitest's path resolution on Windows is sensitive to drive letter capitalization. You MUST `cd` to the project using an uppercase Windows drive path before running Vitest:

```bash
# CORRECT - explicit cd with an uppercase drive letter
cd C:/path/to/project && npm run test:coverage

# INCORRECT - Node.js may still see a lowercase drive letter
cd /c/path/to/project && npm run test:coverage

# INCORRECT - no explicit cd
npm run test:coverage
```

Failures show up as "No test suite found" or `TypeError: Cannot read properties of undefined (reading 'config')` in every test file.

**Why this happens:**
- A shell started in `c:\path\to\project` passes the lowercase drive letter to Node.js
- `cd /c/...` does not always correct it: in Claude Code's Bash tool, `process.cwd()` stays `c:\...` afterward
- `cd C:/...` makes Node.js see the uppercase drive letter (`C:\path\to\project`)
- Vitest's path resolution fails when the drive letter case doesn't match expectations
- This is a known Vitest issue on Windows with path canonicalization
