# My Board Game Stats

A GitHub Pages site that displays statistics and visualizations from my board game collection and play history.

## Overview

This site processes data from:
- **BG Stats** app export (BGStatsExport.json)

And displays interactive statistics including:
- Traditional and Play Session H-Indexes
- Collection statistics (games owned, expansions, etc.)
- Play statistics (total plays, unique days, etc.)
- Milestone achievements (fives, dimes, quarters, centuries)
- Year-based filtering

## Project Structure

```
my-bg-stats/
├── scripts/              # Data preprocessing
│   ├── process-data.js
│   └── README.md
├── tests/                # Test suite
│   ├── fixtures/         # Test data
│   ├── stats.test.js
│   └── process-data.test.js
├── index.html           # Main page
├── styles.css           # Styling
├── app.js              # Application logic
├── stats.js            # Statistics calculations
├── data.json           # Generated data (committed)
├── BGStatsExport.json  # Source data (gitignored)
├── package.json        # Dependencies and scripts
├── vitest.config.js    # Test configuration
└── .gitignore
```

## Setup & Usage

### 1. Process Source Data

Place your source file in the project root:
- `BGStatsExport.json` - Export from BG Stats app

Run the preprocessing script:

```bash
npm run process-data
```

This generates `data.json` with the processed game and play data.

### 2. View the Site Locally

Open `index.html` in a web browser. You'll need a local server for the fetch API to work:

**Option 1: Using Python**
```bash
python -m http.server 8000
```

**Option 2: Using Node.js**
```bash
npx http-server
```

**Option 3: Using VS Code**
Install the "Live Server" extension and click "Go Live"

Then visit `http://localhost:8000` (or the appropriate port).

### 3. Deploy to GitHub Pages

1. Commit all files except the source data:
   ```bash
   git add .
   git commit -m "Initial board game stats site"
   git push
   ```

2. In your GitHub repository settings:
   - Go to Settings → Pages
   - Set Source to "Deploy from a branch"
   - Select the `main` branch and `/ (root)` folder
   - Click Save

Your site will be live at: `https://[username].github.io/my-bg-stats/`

## Features

### Statistics Displayed
- **Traditional H-Index**: All play entries counted
- **Play Session H-Index**: Unique game sessions per day
- **Total BGG Entries**: All games, expansions, and expandalones
- **Total Games Owned**: Base games only (excludes expandalones)
- **Total Expansions**: With breakdown of expandalones vs expansion-only
- **Total Plays Logged**: All recorded plays
- **Total Days Played**: Unique dates with plays
- **Total Games Played**: Unique games played (owned or not)
- **Milestone Achievements**: Fives (5+ plays), Dimes (10+), Quarters (25+), Centuries (100+)

### Interactive Features
- **Year Filtering**: View stats for specific years or all time
- **Clickable Stats**: Click on stat cards to see detailed breakdowns
- **Charts**: Each card's details include a line of its running value over time, or a comparison with every other year when one is selected. Hover, or hold and drag on a phone, to read any month. Phones flip between the chart and the table
- **New-to-Me Games**: Shows games played for the first time in a given year
- **Unknown Acquisition Dates**: Lists games missing acquisition data when filtering by year

## Updating Data

To update the statistics with new plays or collection changes:

1. Export fresh data from BG Stats
2. Replace `BGStatsExport.json` in the project root
3. Run the preprocessing script:
   ```bash
   npm run process-data
   ```
4. Commit and push the updated `data.json`:
   ```bash
   git add data.json
   git commit -m "Update stats data"
   git push
   ```

The GitHub Pages site will automatically update within a few minutes.

## Testing

The project includes a comprehensive test suite with excellent coverage:

### Running Tests

```bash
# Install dependencies (first time only)
npm install

# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage report
npm run test:coverage
```

### Test Coverage

The project has comprehensive test coverage. Run `npm run test:coverage` to see current metrics.

Tests are located in the `tests/` directory and use [Vitest](https://vitest.dev/) as the testing framework.

## Data Structure

### Game Objects

Each game in `data.json` includes:
- `id`: Game ID
- `name`: Game name
- `bggId`: BoardGameGeek ID
- `year`: Publication year
- `isBaseGame`, `isExpansion`, `isExpandalone`: Classification flags
- `copies`: Array of copy objects
- `playCount`: Total number of plays
- `uniquePlayDays`: Number of unique days played
- `typicalPlayTimeMinutes`: Median play duration

### Copy Objects

Each copy includes:
- `copyId`: Unique identifier for the copy
- `acquisitionDate`: Date acquired (YYYY-MM-DD)
- `inventoryDate`: Date the copy arrived (YYYY-MM-DD, null if not recorded)
- `acquiredFrom`: Where the copy was acquired (null if not recorded)
- `status`: Collection status flags
  - `owned`: Whether the copy is currently owned
  - `preordered`: Whether the copy is still awaiting delivery
- `pricePaid`: Purchase price (number, null if not recorded)
- `currency`: Currency code (e.g., "USD", "EUR", null if not recorded)

### Play Objects

Each play includes:
- `gameId`: Reference to game ID
- `copyId`: Reference to specific copy played (null if not recorded)
- `date`: Play date (YYYY-MM-DD)
- `timestamp`: Full timestamp
- `durationMin`: Duration in minutes
- `durationEstimated`: Boolean indicating if duration was estimated

## Technology Stack

- **Frontend**: Vanilla HTML, CSS, JavaScript
- **Data Processing**: Node.js
- **Testing**: Vitest with comprehensive test coverage
- **Hosting**: GitHub Pages
