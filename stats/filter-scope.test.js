import { readFileSync } from 'node:fs';
import { describe, test, expect } from 'vitest';
import { YearScope } from './constants.js';
import { FILTER_SCOPES, DATA_TAG_FILTER_SCOPE } from './filter-scope.js';

const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

describe('FILTER_SCOPES', () => {
  test('covers exactly the dashboard cards in index.html', () => {
    const cardIds = [...indexHtml.matchAll(/<article class="widget [^>]*?id="([^"]+)"/g)].map(match => match[1]);

    expect(cardIds.length).toBeGreaterThan(0);
    expect(Object.keys(FILTER_SCOPES).sort()).toEqual(cardIds.sort());
  });

  test('records a scope for each combination of filters', () => {
    expect(FILTER_SCOPES['h-index']).toEqual({ yearScope: YearScope.SELECTED, followsMetric: true });
    expect(FILTER_SCOPES['people-h-index']).toEqual({ yearScope: YearScope.SELECTED, followsMetric: false });
    expect(FILTER_SCOPES['five-dollar-club']).toEqual({ yearScope: YearScope.THROUGH, followsMetric: true });
    expect(FILTER_SCOPES['shelf-of-shame']).toEqual({ yearScope: YearScope.THROUGH, followsMetric: false });
    expect(FILTER_SCOPES['achievements-card']).toEqual({ yearScope: YearScope.IGNORED, followsMetric: true });
    expect(FILTER_SCOPES['play-next-suggestions']).toEqual({ yearScope: YearScope.IGNORED, followsMetric: false });
  });
});

describe('DATA_TAG_FILTER_SCOPE', () => {
  test('follows neither filter', () => {
    expect(DATA_TAG_FILTER_SCOPE).toEqual({ yearScope: YearScope.IGNORED, followsMetric: false });
  });
});
