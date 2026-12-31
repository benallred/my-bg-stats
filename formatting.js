/**
 * Display Formatting Module
 * Functions for formatting data for UI display
 */

import { YearScope } from './stats/constants.js';

/**
 * Format minutes as "more than X" or "almost X" hours based on decimal
 * @param {number} minutes - Duration in minutes
 * @returns {string} Formatted hours string (e.g., "more than 3" or "almost 4")
 */
export function formatApproximateHours(minutes) {
    const hoursExact = minutes / 60;
    const hoursFloor = Math.floor(hoursExact);
    const decimal = hoursExact - hoursFloor;
    return decimal < 0.5
        ? `more than ${hoursFloor}`
        : `almost ${hoursFloor + 1}`;
}

/**
 * Format a minute count as "Xh Ym" (or "Xh" / "Ym"). Returns "0" for zero/nullish.
 * @param {number} minutes - Duration in minutes
 * @returns {string} Formatted duration string
 */
export function formatDurationHM(minutes) {
    if (!minutes) return '0';
    const hrs = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    if (hrs === 0) return `${mins}m`;
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

/**
 * Format a YYYY-MM-DD date string as "Aug 11"
 * @param {string} dateString - Date in YYYY-MM-DD format
 * @returns {string} Formatted date string or '-' if invalid
 */
export function formatDateShort(dateString) {
    if (!dateString) return '-';
    const [year, month, day] = dateString.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Format a YYYY-MM-DD date string as "Aug 11, 2024"
 * @param {string} dateString - Date in YYYY-MM-DD format
 * @returns {string} Formatted date string or '-' if invalid
 */
export function formatDateWithYear(dateString) {
    if (!dateString) return '-';
    const [year, month, day] = dateString.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    const formatted = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    // Replace "Mon D" space with non-breaking space; keep space after comma breakable
    return formatted.replace(/^(\w+)\s/, '$1\u00A0');
}

/**
 * Format a YYYY-MM-DD date string as "Mon, Aug 11"
 * @param {string} dateString - Date in YYYY-MM-DD format
 * @returns {string} Formatted date string or '-' if invalid
 */
export function formatDateWithWeekday(dateString) {
    if (!dateString) return '-';
    const [year, month, day] = dateString.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

/**
 * Format a date as "Sun, Aug 11, 2024"
 * @param {string} dateString - Date in YYYY-MM-DD format, or a timestamp with a
 *   leading YYYY-MM-DD (e.g. "2024-08-11 14:30:00"); the time portion is ignored
 * @returns {string} Formatted date string or '-' if invalid
 */
export function formatDateWithWeekdayAndYear(dateString) {
    if (!dateString) return '-';
    const [year, month, day] = dateString.slice(0, 10).split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Format a number with commas. If >= 1000, rounds to whole number; otherwise shows 1 decimal.
 * @param {number} num - The number to format
 * @returns {string} Formatted number string (e.g., "1,038" or "937.8")
 */
export function formatLargeNumber(num) {
    if (num >= 1000) {
        return Math.round(num).toLocaleString();
    }
    return num.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/**
 * Escape HTML-significant characters for safe insertion as element text content.
 * @param {string} str - Raw text
 * @returns {string} Escaped text
 */
export function escapeHtml(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

/**
 * Escape text and wrap each run of matched characters in <strong>.
 * @param {string} text - Raw text
 * @param {number[]} matchedIndices - Indices into Array.from(text) to highlight
 * @returns {string} HTML string
 */
export function highlightMatches(text, matchedIndices) {
    const matched = new Set(matchedIndices);
    const runs = [];
    Array.from(text).forEach((char, i) => {
        const isMatch = matched.has(i);
        const last = runs[runs.length - 1];
        if (last && last.isMatch === isMatch) {
            last.text += char;
        } else {
            runs.push({ isMatch, text: char });
        }
    });
    return runs
        .map(run => (run.isMatch ? `<strong>${escapeHtml(run.text)}</strong>` : escapeHtml(run.text)))
        .join('');
}

/**
 * Get the BGG rating color for a given rating value.
 * Uses BoardGameGeek's rating color bands (floor-banded, so decimals take the
 * color of their integer floor — e.g. 7.3 is blue like 7, 4.5 is red like 4).
 * @param {number|null} rating - Rating value (1-10) or null
 * @returns {string} Hex color string
 */
export function getRatingColor(rating) {
    if (rating === null || rating === undefined) return '#6b7785';
    if (rating >= 9) return '#249563'; // 9-10 dark green
    if (rating >= 8) return '#2fc482'; // 8 green
    if (rating >= 7) return '#1d8acd'; // 7 blue
    if (rating >= 5) return '#5369a2'; // 5-6 slate blue
    if (rating >= 3) return '#df4751'; // 3-4 red
    if (rating >= 1) return '#db303b'; // 1-2 dark red
    return '#6b7785'; // below 1 / unrated
}

/**
 * Render a BGG-style rating hexagon as an HTML string, colored by rating band.
 * Unrated games (null/undefined) render a muted gray "no rating" hexagon.
 * @param {number|null} rating - Rating value (1-10) or null
 * @param {string|null} extraClass - Optional extra CSS class (e.g. 'rating-hex--lg')
 * @returns {string} HTML string
 */
export function renderRatingHexagon(rating, extraClass = null) {
    const isRated = rating !== null && rating !== undefined;
    const color = getRatingColor(rating);
    const classes = ['rating-hex'];
    if (!isRated) classes.push('rating-hex--none');
    if (extraClass) classes.push(extraClass);
    const cls = classes.join(' ');
    const title = isRated ? '' : ' title="No rating"';
    const label = isRated ? rating : '';
    return `<span class="${cls}" style="background-color: ${color};"${title}>${label}</span>`;
}

/**
 * Format a cost value as a currency label
 * - Integer dollar values: "$5", "$1"
 * - Decimal dollar values: "$2.50"
 * - Sub-dollar values: "50¢"
 * @param {number} value - Cost value in dollars
 * @returns {string} Formatted cost label
 */
export function formatCostLabel(value) {
    if (value >= 1) {
        return Number.isInteger(value) ? `$${value}` : `$${value.toFixed(2)}`;
    }
    return `${Math.round(value * 100)}¢`;
}

/**
 * Render an "i" icon that shows text in the shared tooltip on hover
 * @param {string} text - Tooltip text
 * @returns {string} HTML string
 */
export function renderInfoTooltip(text) {
    return `<span class="info-tooltip" data-tooltip="${text}"><svg class="info-tooltip-icon" width="12" height="12" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/><text x="8" y="11.5" font-size="10" font-weight="bold" text-anchor="middle" fill="currentColor">i</text></svg></span>`;
}

/**
 * Render the flask badge that marks a metric as experimental
 * @returns {string} HTML string
 */
export function renderExperimentalBadge() {
    return '<span class="experimental-badge" data-tooltip="Experimental: This metric is under evaluation and may be modified or removed." onclick="event.stopPropagation();"><svg class="experimental-icon" width="16" height="16" viewBox="0 0 16 16" aria-label="Experimental feature"><path d="M6 2.5V6L3.5 12.5C3.2 13.3 3.8 14 4.5 14H11.5C12.2 14 12.8 13.3 12.5 12.5L10 6V2.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 2.5H11" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><circle cx="6.5" cy="10.5" r="1" fill="currentColor"/><circle cx="9" cy="11.5" r="0.7" fill="currentColor"/></svg></span>';
}

/**
 * Render an icon that tells how a stat uses a filter
 * @param {string} glyph - SVG markup of the icon
 * @param {string} text - Tooltip text
 * @param {string} className - CSS class of the filter the icon is about
 * @returns {string} HTML string
 */
function renderScopeIcon(glyph, text, className) {
    return `<span class="scope-icon ${className}" role="img" aria-label="${text}" data-tooltip="${text}" onclick="event.stopPropagation();"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyph}</svg></span>`;
}

/**
 * Render an icon for each filter (year, base metric) that a stat ignores, and for
 * a stat that counts everything through the selected year
 * @param {{yearScope: string, followsMetric: boolean}} scope - Filter scope, as in FILTER_SCOPES
 * @returns {string} HTML string, empty when the stat follows the base metric and counts only the selected year
 */
export function renderScopeIcons({ yearScope, followsMetric }) {
    const slash = '<path d="M2 14L14 2"/>';
    const calendar = '<rect x="2" y="3" width="12" height="11" rx="1.5"/><path d="M5 1.5V4M11 1.5V4"/>';
    const calendarHeader = '<path d="M2 6.5H14"/>';
    const arrow = '<path d="M4.8 8.7H11M8.5 6.2L11 8.7L8.5 11.2"/>';
    const ruler = '<rect x="1.5" y="5" width="13" height="6" rx="1"/><path d="M4.5 5V7.5M8 5V8.5M11.5 5V7.5"/>';
    const yearIcons = {
        [YearScope.SELECTED]: '',
        [YearScope.THROUGH]: renderScopeIcon(calendar + arrow, 'Counts everything through the selected year', 'scope-icon--year'),
        [YearScope.IGNORED]: renderScopeIcon(calendar + calendarHeader + slash, 'Always all time: ignores the year filter', 'scope-icon--year'),
    };
    const metricIcon = followsMetric ? '' : renderScopeIcon(ruler + slash, 'Ignores the base metric (hours, sessions, or plays)', 'scope-icon--metric');
    return yearIcons[yearScope] + metricIcon;
}
