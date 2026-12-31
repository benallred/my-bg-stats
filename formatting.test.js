import { describe, test, expect } from 'vitest';
import {
  formatApproximateHours,
  formatDurationHM,
  formatCostLabel,
  formatDateShort,
  formatDateWithWeekday,
  formatDateWithWeekdayAndYear,
  formatDateWithYear,
  formatLargeNumber,
  getRatingColor,
  renderRatingHexagon,
  renderInfoTooltip,
  renderExperimentalBadge,
  renderScopeIcons,
  escapeHtml,
  highlightMatches,
} from './formatting.js';
import { YearScope } from './stats/constants.js';

describe('formatApproximateHours', () => {
  test('returns "more than X" when decimal is less than 0.5', () => {
    expect(formatApproximateHours(180)).toBe('more than 3'); // exactly 3 hours
    expect(formatApproximateHours(190)).toBe('more than 3'); // 3.17 hours
    expect(formatApproximateHours(200)).toBe('more than 3'); // 3.33 hours
  });

  test('returns "almost X" when decimal is 0.5 or greater', () => {
    expect(formatApproximateHours(210)).toBe('almost 4'); // 3.5 hours
    expect(formatApproximateHours(220)).toBe('almost 4'); // 3.67 hours
    expect(formatApproximateHours(230)).toBe('almost 4'); // 3.83 hours
  });

  test('handles zero minutes', () => {
    expect(formatApproximateHours(0)).toBe('more than 0');
  });

  test('handles small values under 1 hour', () => {
    expect(formatApproximateHours(20)).toBe('more than 0'); // 0.33 hours
    expect(formatApproximateHours(35)).toBe('almost 1'); // 0.58 hours
  });

  test('handles large values', () => {
    expect(formatApproximateHours(600)).toBe('more than 10'); // exactly 10 hours
    expect(formatApproximateHours(630)).toBe('almost 11'); // 10.5 hours
  });
});

describe('formatDurationHM', () => {
  test('formats hours and minutes', () => {
    expect(formatDurationHM(200)).toBe('3h 20m');
    expect(formatDurationHM(180)).toBe('3h');
    expect(formatDurationHM(45)).toBe('45m');
  });

  test('returns "0" for zero or nullish', () => {
    expect(formatDurationHM(0)).toBe('0');
    expect(formatDurationHM(null)).toBe('0');
  });
});

describe('formatDateShort', () => {
  test('formats date as "Mon DD"', () => {
    expect(formatDateShort('2024-08-11')).toBe('Aug 11');
    expect(formatDateShort('2024-01-01')).toBe('Jan 1');
    expect(formatDateShort('2024-12-25')).toBe('Dec 25');
  });

  test('returns "-" for null or undefined', () => {
    expect(formatDateShort(null)).toBe('-');
    expect(formatDateShort(undefined)).toBe('-');
    expect(formatDateShort('')).toBe('-');
  });
});

describe('formatDateWithYear', () => {
  test('formats date as "Mon\u00A0DD, YYYY" with non-breaking space between month and day', () => {
    expect(formatDateWithYear('2024-08-11')).toBe('Aug\u00A011, 2024');
    expect(formatDateWithYear('2024-01-01')).toBe('Jan\u00A01, 2024');
    expect(formatDateWithYear('2020-12-25')).toBe('Dec\u00A025, 2020');
  });

  test('returns "-" for null or undefined', () => {
    expect(formatDateWithYear(null)).toBe('-');
    expect(formatDateWithYear(undefined)).toBe('-');
    expect(formatDateWithYear('')).toBe('-');
  });
});

describe('formatDateWithWeekday', () => {
  test('formats date as "Day, Mon DD"', () => {
    expect(formatDateWithWeekday('2024-08-11')).toBe('Sun, Aug 11');
    expect(formatDateWithWeekday('2024-01-01')).toBe('Mon, Jan 1');
    expect(formatDateWithWeekday('2024-12-25')).toBe('Wed, Dec 25');
  });

  test('returns "-" for null or undefined', () => {
    expect(formatDateWithWeekday(null)).toBe('-');
    expect(formatDateWithWeekday(undefined)).toBe('-');
    expect(formatDateWithWeekday('')).toBe('-');
  });
});

describe('formatDateWithWeekdayAndYear', () => {
  test('formats date as "Day, Mon DD, YYYY"', () => {
    expect(formatDateWithWeekdayAndYear('2024-08-11')).toBe('Sun, Aug 11, 2024');
    expect(formatDateWithWeekdayAndYear('2024-01-01')).toBe('Mon, Jan 1, 2024');
    expect(formatDateWithWeekdayAndYear('2020-12-25')).toBe('Fri, Dec 25, 2020');
  });

  test('accepts a timestamp and ignores the time portion', () => {
    expect(formatDateWithWeekdayAndYear('2024-08-11 14:30:00')).toBe('Sun, Aug 11, 2024');
  });

  test('returns "-" for null or undefined', () => {
    expect(formatDateWithWeekdayAndYear(null)).toBe('-');
    expect(formatDateWithWeekdayAndYear(undefined)).toBe('-');
    expect(formatDateWithWeekdayAndYear('')).toBe('-');
  });
});

describe('formatLargeNumber', () => {
  test('rounds to whole number with commas for values >= 1000', () => {
    expect(formatLargeNumber(1000)).toBe('1,000');
    expect(formatLargeNumber(1037.8)).toBe('1,038');
    expect(formatLargeNumber(1037.2)).toBe('1,037');
    expect(formatLargeNumber(12345.6)).toBe('12,346');
  });

  test('shows 1 decimal place for values < 1000', () => {
    expect(formatLargeNumber(999.9)).toBe('999.9');
    expect(formatLargeNumber(500)).toBe('500.0');
    expect(formatLargeNumber(43.25)).toBe('43.3');
    expect(formatLargeNumber(0.5)).toBe('0.5');
  });

  test('handles zero', () => {
    expect(formatLargeNumber(0)).toBe('0.0');
  });
});

describe('formatCostLabel', () => {
  test('formats integer dollar values without decimals', () => {
    expect(formatCostLabel(5)).toBe('$5');
    expect(formatCostLabel(1)).toBe('$1');
    expect(formatCostLabel(10)).toBe('$10');
  });

  test('formats decimal dollar values with two decimal places', () => {
    expect(formatCostLabel(2.5)).toBe('$2.50');
    expect(formatCostLabel(1.99)).toBe('$1.99');
    expect(formatCostLabel(3.1)).toBe('$3.10');
  });

  test('formats sub-dollar values as cents', () => {
    expect(formatCostLabel(0.5)).toBe('50¢');
    expect(formatCostLabel(0.25)).toBe('25¢');
    expect(formatCostLabel(0.99)).toBe('99¢');
    expect(formatCostLabel(0.0654)).toBe('7¢');
  });

  test('handles edge case at $1 boundary', () => {
    expect(formatCostLabel(1)).toBe('$1');
    expect(formatCostLabel(0.99)).toBe('99¢');
  });
});

describe('getRatingColor', () => {
  test('returns BGG green for 9-10', () => {
    expect(getRatingColor(10)).toBe('#249563');
    expect(getRatingColor(9)).toBe('#249563');
  });

  test('returns BGG green for 8 band', () => {
    expect(getRatingColor(8)).toBe('#2fc482');
    expect(getRatingColor(8.5)).toBe('#2fc482');
  });

  test('returns BGG blue for 7 band', () => {
    expect(getRatingColor(7)).toBe('#1d8acd');
    expect(getRatingColor(7.3)).toBe('#1d8acd');
    expect(getRatingColor(7.9)).toBe('#1d8acd');
  });

  test('returns BGG slate blue for 5-6 band', () => {
    expect(getRatingColor(6.5)).toBe('#5369a2');
    expect(getRatingColor(5)).toBe('#5369a2');
  });

  test('returns BGG red for 3-4 band', () => {
    expect(getRatingColor(4.5)).toBe('#df4751');
    expect(getRatingColor(3)).toBe('#df4751');
  });

  test('returns BGG dark red for 1-2 band', () => {
    expect(getRatingColor(2)).toBe('#db303b');
    expect(getRatingColor(1)).toBe('#db303b');
  });

  test('returns gray for null, undefined, or below 1', () => {
    expect(getRatingColor(null)).toBe('#6b7785');
    expect(getRatingColor(undefined)).toBe('#6b7785');
    expect(getRatingColor(0)).toBe('#6b7785');
  });
});

describe('renderRatingHexagon', () => {
  test('renders a hexagon span with the band color and rating value', () => {
    const html = renderRatingHexagon(8.5);
    expect(html).toContain('class="rating-hex"');
    expect(html).toContain('background-color: #2fc482;');
    expect(html).toContain('>8.5</span>');
  });

  test('appends an extra class when provided', () => {
    const html = renderRatingHexagon(10, 'rating-hex--lg');
    expect(html).toContain('class="rating-hex rating-hex--lg"');
    expect(html).toContain('background-color: #249563;');
  });

  test('renders a muted gray "no rating" hexagon for null or undefined', () => {
    const html = renderRatingHexagon(null);
    expect(html).toContain('class="rating-hex rating-hex--none"');
    expect(html).toContain('background-color: #6b7785;');
    expect(html).toContain('title="No rating"');
    expect(html).toContain('></span>');
    expect(renderRatingHexagon(undefined)).toContain('rating-hex--none');
  });

  test('combines the no-rating and extra classes', () => {
    const html = renderRatingHexagon(null, 'rating-hex--lg');
    expect(html).toContain('class="rating-hex rating-hex--none rating-hex--lg"');
  });
});

describe('escapeHtml', () => {
  test('escapes ampersands, less-than, and greater-than', () => {
    expect(escapeHtml('Tom & Jerry')).toBe('Tom &amp; Jerry');
    expect(escapeHtml('a < b > c')).toBe('a &lt; b &gt; c');
    expect(escapeHtml('<script>')).toBe('&lt;script&gt;');
  });

  test('escapes ampersands before entities to avoid double-escaping issues', () => {
    expect(escapeHtml('&lt;')).toBe('&amp;lt;');
  });

  test('leaves plain text and newlines untouched', () => {
    expect(escapeHtml('Line one\nLine two')).toBe('Line one\nLine two');
    expect(escapeHtml("Player's choice")).toBe("Player's choice");
  });
});

describe('highlightMatches', () => {
  test('wraps each run of matched characters in strong', () => {
    expect(highlightMatches('Trudvang', [0, 1, 3])).toBe('<strong>Tr</strong>u<strong>d</strong>vang');
  });

  test('returns escaped text when nothing matches', () => {
    expect(highlightMatches('Tom & Jerry', [])).toBe('Tom &amp; Jerry');
  });

  test('escapes matched and unmatched text', () => {
    expect(highlightMatches('<A&B>', [1, 2])).toBe('&lt;<strong>A&amp;</strong>B&gt;');
  });

  test('indexes by code point so astral characters stay intact', () => {
    expect(highlightMatches('🎲 Go', [0])).toBe('<strong>🎲</strong> Go');
  });
});

describe('renderInfoTooltip', () => {
  test('puts the text in the tooltip of an info icon', () => {
    const html = renderInfoTooltip('Some explanation');
    expect(html).toContain('class="info-tooltip"');
    expect(html).toContain('data-tooltip="Some explanation"');
    expect(html).toContain('class="info-tooltip-icon"');
  });
});

describe('renderExperimentalBadge', () => {
  test('renders the experimental badge with its tooltip', () => {
    const html = renderExperimentalBadge();
    expect(html).toContain('class="experimental-badge"');
    expect(html).toContain('data-tooltip="Experimental:');
  });
});

describe('renderScopeIcons', () => {
  const yearTooltip = 'data-tooltip="Always all time: ignores the year filter"';
  const metricTooltip = 'data-tooltip="Ignores the base metric (hours, sessions, or plays)"';
  const throughTooltip = 'data-tooltip="Counts everything through the selected year"';

  test('shows nothing when the stat follows the base metric and counts only the selected year', () => {
    expect(renderScopeIcons({ yearScope: YearScope.SELECTED, followsMetric: true })).toBe('');
  });

  test('shows only the base metric icon when the stat ignores only the base metric', () => {
    const html = renderScopeIcons({ yearScope: YearScope.SELECTED, followsMetric: false });
    expect(html).toContain(metricTooltip);
    expect(html).not.toContain(yearTooltip);
  });

  test('shows only the year icon when the stat ignores only the year filter', () => {
    const html = renderScopeIcons({ yearScope: YearScope.IGNORED, followsMetric: true });
    expect(html).toContain(yearTooltip);
    expect(html).not.toContain(metricTooltip);
  });

  test('shows only the through-year icon when the stat counts everything through the selected year', () => {
    const html = renderScopeIcons({ yearScope: YearScope.THROUGH, followsMetric: true });
    expect(html).toContain(throughTooltip);
    expect(html).not.toContain(yearTooltip);
    expect(html).not.toContain(metricTooltip);
  });

  test('marks only the year icons, so they can be hidden on All Time', () => {
    const throughHtml = renderScopeIcons({ yearScope: YearScope.THROUGH, followsMetric: true });
    const ignoredHtml = renderScopeIcons({ yearScope: YearScope.IGNORED, followsMetric: true });
    const metricHtml = renderScopeIcons({ yearScope: YearScope.SELECTED, followsMetric: false });
    expect(throughHtml).toContain('scope-icon--year');
    expect(ignoredHtml).toContain('scope-icon--year');
    expect(metricHtml).not.toContain('scope-icon--year');
  });

  test('shows both icons when the stat ignores both filters', () => {
    const html = renderScopeIcons({ yearScope: YearScope.IGNORED, followsMetric: false });
    expect(html).toContain(yearTooltip);
    expect(html).toContain(metricTooltip);
  });
});
