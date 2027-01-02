# Agent Guidelines for my-bg-stats

## Maintaining This File

Add a rule here only if an agent would otherwise break it and couldn't learn it from the code. How a feature works belongs in the code. If a code change makes a line here wrong without changing a rule, delete the line instead of updating it.

## Terminology

### Base Game

These categories are mutually exclusive. An expandalone is NOT a base game, even though it can be played standalone.

- **Base game**: A standalone game that is not an expansion and not an expandalone
- **Expansion**: Content that requires another game to play
- **Expandalone**: Standalone game that also functions as an expansion to another game

### Session

A **session** is all plays on the same calendar day: one unique date is one session, regardless of how many plays occurred. Say "session", not "day", in code and UI.

### Milestone vs. Logging Total

- **Milestone**: A per-game play-count tier — fives (5+), dimes (10+), quarters (25+), centuries (100+). Use the word only for these.
- **Logging total**: A cumulative all-time or year total of hours, sessions, or plays crossing a round number (e.g. your 100th hour). Never call it a "milestone" or a "logging achievement". "Achievement" is reserved for the Achievements feed, where a logging total is one type of entry.

### Tag Namespace

In a tag name like `Replaces:Phase 10`, call the prefix the **tag namespace** and the rest the **value** — not "tag type" (BG Stats tag objects already have a `type` field), "tag category", or "tag-tag".

`Data:` tags map source data and do not describe a game. Show them only in Diagnostics, never in the Top 10's.

## Metrics

### Ordering

When hours, sessions, and plays appear together anywhere (UI, declarations, parameters, docs, tests), the order is always:

1. **Hours**
2. **Sessions**
3. **Plays**

The one exception is a switch where hours is the default. Hours comes last there:

```javascript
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

### "Most Played" Means All Three

When games are ranked or tie-broken by how much they've been played, and the user chose no single metric, compare hours, then sessions, then plays — never one metric alone. Compute the values from the plays. See `createMostPlayedComparator` in `stats/game-helpers.js`.

### Durations Are Minutes

The data layer (`stats/`) calculates, stores, and returns durations in **minutes**, never hours. The display layer (`app.js`) converts to hours only when rendering.

### Keyword Highlighting

In Year in Review and Achievements, wrap the words hours, sessions, and plays in a `metric-name` span:

```html
<span class="metric-name hours">hours</span>
<span class="metric-name sessions">sessions</span>
<span class="metric-name plays">plays</span>
```

## Code Style

### Function Parameter Defaults

Do NOT use default parameter values, except `= null` where `null` is meaningful.

```javascript
// CORRECT - metric must be passed; a null year means "all time"
function calculateHIndex(games, plays, metric, year = null) {}

// INCORRECT - arbitrary default for a required parameter
function calculateHIndex(games, plays, metric = Metric.PLAYS) {}
```

### Comments

Make names self-explanatory instead of adding a comment. If a constant or function needs a comment to say what it is, rename it.

This project isn't in TypeScript, so give every new function in a module, such as those in `stats/`, a doc block that states the types of its arguments. In `app.js` this is optional. Don't add them to existing functions unless asked, and don't write a doc block with only a description.

### Trailing Commas

Use trailing commas in every multi-line array, object, parameter list, argument list, import, and export.

### No Defensive Code for Impossible Cases

Do not add null checks, fallback values, or try/catch for conditions the logic already rules out. If the code path guarantees a value exists, access it directly.

### No Backward Compatibility

Assume every link, permalink parameter, data file, and stored value is current. Rename or delete the old thing outright and let stale references break. Unless explicitly asked, never add:

- A redirect or rewrite for a renamed permalink parameter or `stat` value
- A reader for a previous `data.json` shape
- An alias for a renamed field, function, or CSS class
- A fallback for a localStorage key that changed name

## New Features and Stats

### Ask Where It Appears

Every new feature or stat needs an explicit decision for each of these. If the user hasn't said, **ask**, separately for each. Not every stat belongs in both, or either.

1. **Year in Review** (a specific year is selected). When something is added here, also ask whether the Summary section should mention it, and how.
2. **Achievements** (the All Time filter)

### Achievement Sentences

Each achievement is a single sentence that includes the game whose play triggered it.

- **The game itself reached something** → game first.
- **The game only pushed an overall stat over** → game last, after "while playing".

```javascript
`${gameHtml} reached a dime — 10 <span class="metric-name plays">plays</span>`
`Raised your <span class="metric-name hours">hours</span> h-index to 25 while playing ${gameHtml}`
```

### Play Next Suggestions

Suggestions do not respond to the base metric filter. A metric-based suggestion must generate one suggestion each for hours, sessions, and plays.

### Dashboard Cards

- **Plays**: Give a card whose value comes from plays the `requires-plays` class in `index.html`, or it shows zeros in years before the first logged play. Give a group heading the same class when every card under it has it. Do not hide these cards with per-card JavaScript checks.
- **Charts**: A clickable card whose value changes over time needs an entry in `statCharts` in `app.js`. Charts show change over time, not the makeup of the current number. On All Time, a chart is a line of the running value, never one column per year.
- **Filter scope**: Each card's entry in `FILTER_SCOPES` (`stats/filter-scope.js`) says which filters it uses:
  - `SELECTED` counts only the selected year. `THROUGH` counts everything up to and including it, and the detail title says "(through 2025)", not "(2025)". `IGNORED` means nothing on the card or in its detail changes with the year.
  - A card follows the base metric when its values, titles, or listed rows change with it. Picking only a table's default sort column does not count.

## Testing

**CRITICAL: Run `npm run test:coverage` before every commit.** Never commit with a failing test or with coverage below the configured thresholds.

Tests must NEVER make real HTTP requests to the BGG API (`api.geekdo.com`). Mock `globalThis.fetch`. `processData` fetches from BGG only when given `bggCachePath`, so a test of fetching passes that and `forceRefreshBggCache: true` along with the mock.

In Git Bash on Windows, `cd` to an uppercase drive path first, even if already in the project. `cd /c/...` is not enough:

```bash
cd C:/path/to/project && npm run test:coverage
```

Otherwise every test file fails with "No test suite found" or `Cannot read properties of undefined (reading 'config')`.
