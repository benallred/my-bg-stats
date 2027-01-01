import { describe, test, expect } from 'vitest';
import { getTopGamesByTag, groupTagsByNamespace, getTopTenSections, getDataTagGroups } from './tag-stats.js';
import { Metric } from './constants.js';

const TODAY = '2024-06-30';

describe('getTopGamesByTag', () => {
  const games = [
    { id: 1, name: 'Alpha', rating: 8, isBaseGame: true, tags: ['Classic', 'Two Player'] },
    { id: 2, name: 'Bravo', rating: 10, isBaseGame: true, tags: ['Classic'] },
    { id: 3, name: 'Charlie', rating: null, isBaseGame: true, tags: ['Classic'] },
    { id: 4, name: 'Delta', rating: 9, isBaseGame: true, tags: ['Two Player'] },
    { id: 5, name: 'Echo Expansion', rating: 10, isBaseGame: false, tags: ['Classic'] },
    { id: 6, name: 'Foxtrot', rating: 7, isBaseGame: true, tags: [] },
  ];

  const plays = [
    { gameId: 1, date: '2024-01-01', durationMin: 60 },
    { gameId: 1, date: '2024-01-02', durationMin: 60 },
    { gameId: 2, date: '2023-05-01', durationMin: 120 },
    { gameId: 4, date: '2024-03-01', durationMin: 30 },
  ];

  test('groups base games by tag, sorted by tag name', () => {
    const result = getTopGamesByTag(games, plays, Metric.PLAYS, TODAY);
    expect(result.map(g => g.tag)).toEqual(['Classic', 'Two Player']);
  });

  test('ranks games by favorite score, with unplayed games last', () => {
    const result = getTopGamesByTag(games, plays, Metric.PLAYS, TODAY);
    const classic = result.find(g => g.tag === 'Classic');

    expect(classic.games.map(g => g.game.name)).toEqual(['Bravo', 'Alpha', 'Charlie']);
    expect(classic.games[2].rating).toBeNull();
  });

  test('excludes expansions and games without tags', () => {
    const result = getTopGamesByTag(games, plays, Metric.PLAYS, TODAY);
    const allGameIds = result.flatMap(g => g.games.map(x => x.game.id));

    expect(allGameIds).not.toContain(5); // expansion
    expect(allGameIds).not.toContain(6); // no tags
  });

  test('computes the requested metric value (all time)', () => {
    const result = getTopGamesByTag(games, plays, Metric.PLAYS, TODAY);
    const twoPlayer = result.find(g => g.tag === 'Two Player');
    const alpha = twoPlayer.games.find(g => g.game.id === 1);

    expect(alpha.metricValue).toBe(2); // two plays
  });

  test('all time includes tagged base games that were never played', () => {
    const result = getTopGamesByTag(games, plays, Metric.PLAYS, TODAY, null);
    const classic = result.find(g => g.tag === 'Classic');
    // Charlie has no plays at all but still appears in the all-time list
    expect(classic.games.map(g => g.game.id)).toContain(3);
  });

  test('when filtered by year, only includes games played that year', () => {
    const result = getTopGamesByTag(games, plays, Metric.PLAYS, TODAY, 2024);

    // Classic keeps only Alpha (played 2024); Bravo (2023) and Charlie (never) drop out
    const classic = result.find(g => g.tag === 'Classic');
    expect(classic.games.map(g => g.game.name)).toEqual(['Alpha']);

    // Two Player keeps Alpha and Delta, both played in 2024
    const twoPlayer = result.find(g => g.tag === 'Two Player');
    expect(twoPlayer.games.map(g => g.game.name).sort()).toEqual(['Alpha', 'Delta']);
  });

  test('metric value reflects only the selected year', () => {
    // Alpha was played twice in 2024; the year metric value counts those plays
    const result = getTopGamesByTag(games, plays, Metric.PLAYS, TODAY, 2024);
    const twoPlayer = result.find(g => g.tag === 'Two Player');
    const alpha = twoPlayer.games.find(g => g.game.id === 1);

    expect(alpha.metricValue).toBe(2);
  });

  test('reports hours as fractional metric values', () => {
    const result = getTopGamesByTag(games, plays, Metric.HOURS, TODAY);
    const twoPlayer = result.find(g => g.tag === 'Two Player');
    const alpha = twoPlayer.games.find(g => g.game.id === 1);

    expect(alpha.metricValue).toBe(2); // 120 minutes / 60
  });

  test('ranks by favorite score as of the selected year', () => {
    const fadingGames = [
      { id: 1, name: 'Zeta', rating: 8, isBaseGame: true, tags: ['Party'] },
      { id: 2, name: 'Yankee', rating: 9, isBaseGame: true, tags: ['Party'] },
    ];
    const fadingPlays = [
      { gameId: 1, date: '2022-01-01', durationMin: 600 },
      { gameId: 2, date: '2022-01-01', durationMin: 60 },
      { gameId: 2, date: '2024-06-01', durationMin: 600 },
    ];
    const namesFor = (year) => getTopGamesByTag(fadingGames, fadingPlays, Metric.PLAYS, TODAY, year)[0].games.map(g => g.game.name);

    expect(namesFor(2022)).toEqual(['Zeta', 'Yankee']);
    expect(namesFor(null)).toEqual(['Yankee', 'Zeta']);
  });

  test('reports the favorite score, or null for a game never played', () => {
    const result = getTopGamesByTag(games, plays, Metric.PLAYS, TODAY);
    const classic = result.find(g => g.tag === 'Classic');

    expect(classic.games[0].favoriteScore).toBeGreaterThan(0);
    expect(classic.games[2].favoriteScore).toBeNull();
  });

  test('treats plays with missing duration as zero minutes', () => {
    const durationGames = [
      { id: 1, name: 'Alpha', rating: 8, isBaseGame: true, tags: ['Party'] },
    ];
    const durationPlays = [
      { gameId: 1, date: '2024-01-01', durationMin: 90 },
      { gameId: 1, date: '2024-01-02' }, // missing durationMin
    ];

    const result = getTopGamesByTag(durationGames, durationPlays, Metric.HOURS, TODAY);
    expect(result[0].games[0].metricValue).toBe(1.5); // 90 minutes only
  });

  test('orders unplayed games by rating, then name', () => {
    const unratedGames = [
      { id: 1, name: 'Yankee', rating: null, isBaseGame: true, tags: ['Party'] },
      { id: 2, name: 'Xray', rating: null, isBaseGame: true, tags: ['Party'] },
      { id: 3, name: 'Zulu', rating: 6, isBaseGame: true, tags: ['Party'] },
    ];

    const result = getTopGamesByTag(unratedGames, [], Metric.PLAYS, TODAY);
    // Rated Zulu first, then unrated Xray/Yankee alphabetically
    expect(result[0].games.map(g => g.game.name)).toEqual(['Zulu', 'Xray', 'Yankee']);
  });

  test('returns an empty array when no base games have tags', () => {
    const result = getTopGamesByTag([{ id: 1, name: 'X', rating: 5, isBaseGame: true, tags: [] }], [], Metric.PLAYS, TODAY);
    expect(result).toEqual([]);
  });
});

describe('groupTagsByNamespace', () => {
  const list = (tag) => ({ tag, games: [{ game: { id: 1, name: 'Alpha' }, rating: 8, metricValue: 2 }] });

  test('puts unprefixed tags in a Categories section ahead of namespaced ones', () => {
    const result = groupTagsByNamespace([list('Replaces:War'), list('Cooperative')]);

    expect(result.map(s => s.heading)).toEqual(['Categories', 'Replaces']);
    expect(result[0].namespace).toBeNull();
    expect(result[1].namespace).toBe('Replaces');
  });

  test('titles unprefixed tags as "Top 10 <tag> games"', () => {
    const result = groupTagsByNamespace([list('Cooperative')]);

    expect(result[0].lists[0]).toMatchObject({
      tag: 'Cooperative',
      value: 'Cooperative',
      title: { prefix: 'Top 10 ', tag: 'Cooperative', suffix: ' games' },
    });
  });

  test('pluralizes a tag ending in "game" instead of repeating the word', () => {
    const result = groupTagsByNamespace([list('Party Game')]);

    expect(result[0].lists[0].title).toEqual({
      prefix: 'Top 10 ',
      tag: 'Party Games',
      suffix: '',
    });
  });

  test('leaves a tag already ending in "games" alone', () => {
    const result = groupTagsByNamespace([list('Dexterity Games')]);

    expect(result[0].lists[0].title).toEqual({
      prefix: 'Top 10 ',
      tag: 'Dexterity Games',
      suffix: '',
    });
  });

  test('phrases the Replaces namespace as a replacement list', () => {
    const result = groupTagsByNamespace([list('Replaces:Phase 10')]);

    expect(result[0].lists[0]).toMatchObject({
      tag: 'Replaces:Phase 10',
      value: 'Phase 10',
      title: { prefix: 'Top 10 games that replace ', tag: 'Phase 10', suffix: '' },
    });
  });

  test('trims whitespace around the namespace separator', () => {
    const result = groupTagsByNamespace([list('Replaces: Phase 10')]);

    expect(result[0].heading).toBe('Replaces');
    expect(result[0].lists[0].title.tag).toBe('Phase 10');
  });

  test('keeps every list for a namespace in one section, in arrival order', () => {
    const result = groupTagsByNamespace([list('Replaces:Battleship'), list('Replaces:War')]);

    expect(result).toHaveLength(1);
    expect(result[0].lists.map(l => l.value)).toEqual(['Battleship', 'War']);
  });

  test('falls back to the prefix as heading for an unregistered namespace', () => {
    const result = groupTagsByNamespace([list('Theme:Dragon')]);

    expect(result[0].heading).toBe('Theme');
    expect(result[0].lists[0].title).toEqual({
      prefix: 'Top 10 ',
      tag: 'Dragon',
      suffix: ' games',
    });
  });

  test('sorts unregistered namespaces alphabetically after registered ones', () => {
    const result = groupTagsByNamespace([
      list('Theme:Dragon'),
      list('Mechanic:Drafting'),
      list('Replaces:War'),
    ]);

    expect(result.map(s => s.heading)).toEqual(['Replaces', 'Mechanic', 'Theme']);
  });

  test('carries the ranked games through untouched', () => {
    const tagGroups = [list('Cooperative')];
    const result = groupTagsByNamespace(tagGroups);

    expect(result[0].lists[0].games).toBe(tagGroups[0].games);
  });

  test('returns an empty array when there are no tag groups', () => {
    expect(groupTagsByNamespace([])).toEqual([]);
  });
});

describe('getTopTenSections', () => {
  const games = [
    { id: 1, name: 'Alpha', rating: 8, isBaseGame: true, tags: ['Classic'] },
    { id: 2, name: 'Bravo', rating: 10, isBaseGame: true, tags: ['Classic', 'Replaces:War'] },
    { id: 3, name: 'Charlie', rating: null, isBaseGame: true, tags: ['Classic'] },
    { id: 4, name: 'Delta', rating: 8, isBaseGame: true, tags: [] },
    { id: 5, name: 'Echo Expansion', rating: 10, isBaseGame: false, tags: ['Classic'] },
    { id: 6, name: 'Foxtrot', rating: null, isBaseGame: true, tags: ['Classic'] },
  ];

  const plays = [
    { gameId: 2, date: '2023-05-01', durationMin: 120 },
    { gameId: 3, date: '2022-01-01', durationMin: 60 },
    { gameId: 4, date: '2024-03-01', durationMin: 30 },
  ];

  const getNames = (section) => section.lists[0].games.map(g => g.game.name);

  test('puts the all games list first in Categories', () => {
    const result = getTopTenSections(games, plays, Metric.PLAYS, TODAY);

    expect(result.map(s => s.heading)).toEqual(['Categories', 'Replaces']);
    expect(result[0].lists.map(l => l.value)).toEqual(['All games', 'Classic']);
    expect(result[0].lists[0]).toMatchObject({
      tag: '*',
      title: { prefix: 'Top 10 ', tag: 'games', suffix: '' },
    });
  });

  test('ranks rated or played base games once each, tagged or not', () => {
    const result = getTopTenSections(games, plays, Metric.PLAYS, TODAY);

    // Charlie is unrated but played; Alpha is rated but never played
    expect(getNames(result[0])).toEqual(['Bravo', 'Delta', 'Charlie', 'Alpha']);
  });

  test('when filtered by year, only includes games played that year', () => {
    const result = getTopTenSections(games, plays, Metric.PLAYS, TODAY, 2024);

    expect(result.map(s => s.heading)).toEqual(['Categories']);
    expect(result[0].lists.map(l => l.value)).toEqual(['All games']);
    expect(getNames(result[0])).toEqual(['Delta']);
  });

  test('includes an unrated game that was played', () => {
    const result = getTopTenSections(games, plays, Metric.PLAYS, TODAY, 2022);

    expect(getNames(result[0])).toEqual(['Charlie']);
  });

  test('leaves out the all games list when no game qualifies', () => {
    expect(getTopTenSections(games, plays, Metric.PLAYS, TODAY, 2021)).toEqual([]);
  });
});

describe('getDataTagGroups', () => {
  const games = [
    { id: 1, name: 'Zulu', isBaseGame: true, dataTags: ['Data:Same Game'] },
    { id: 2, name: 'Alpha', isBaseGame: true, dataTags: ['Data:Same Game', 'Data:Expandalone'] },
    { id: 3, name: 'Bravo Expansion', isBaseGame: false, dataTags: ['Data:Expandalone'] },
    { id: 4, name: 'Charlie', isBaseGame: true, dataTags: [] },
  ];

  test('groups games by data tag, sorted by tag name', () => {
    const result = getDataTagGroups(games);

    expect(result.map(g => g.tag)).toEqual(['Data:Expandalone', 'Data:Same Game']);
  });

  test('strips the namespace prefix into the value', () => {
    const result = getDataTagGroups(games);

    expect(result.map(g => g.value)).toEqual(['Expandalone', 'Same Game']);
  });

  test('sorts each group by game name and includes non-base games', () => {
    const result = getDataTagGroups(games);
    const expandalone = result.find(g => g.tag === 'Data:Expandalone');

    expect(expandalone.games.map(g => g.name)).toEqual(['Alpha', 'Bravo Expansion']);
  });

  test('excludes games carrying no data tags', () => {
    const result = getDataTagGroups(games);
    const allIds = result.flatMap(g => g.games.map(game => game.id));

    expect(allIds).not.toContain(4);
  });

  test('returns an empty array when no game carries a data tag', () => {
    expect(getDataTagGroups([{ id: 1, name: 'Alpha', dataTags: [] }])).toEqual([]);
  });
});
