import { describe, test, expect } from 'vitest';
import {
  isGameOwned,
  isCopyOnShelf,
  isGameOnShelf,
  getCopyArrivalDate,
  didCopyArriveInYear,
  didCopyArriveInOrBeforeYear,
  wasGameAcquiredInYear,
  wasGameAcquiredInOrBeforeYear,
  getGameAcquisitionDate,
  searchGames,
  getLinkedBaseGame,
} from './game-helpers.js';
import { processData } from '../scripts/transform-game-data.js';
import minimalFixture from '../tests/fixtures/minimal.json';

const minimalData = await processData(minimalFixture);

describe('isCopyOnShelf', () => {
  test('returns true for an owned copy that is not preordered', () => {
    expect(isCopyOnShelf({ status: { owned: true, preordered: false } })).toBe(true);
  });

  test('returns false for an owned copy still preordered', () => {
    expect(isCopyOnShelf({ status: { owned: true, preordered: true } })).toBe(false);
  });

  test('returns false for an unowned copy', () => {
    expect(isCopyOnShelf({ status: { owned: false, preordered: false } })).toBe(false);
  });
});

describe('isGameOnShelf', () => {
  test('returns true when any copy is on the shelf', () => {
    const game = {
      copies: [
        { status: { owned: true, preordered: true } },
        { status: { owned: true, preordered: false } },
      ],
    };
    expect(isGameOnShelf(game)).toBe(true);
  });

  test('returns false when every owned copy is preordered', () => {
    const game = { copies: [{ status: { owned: true, preordered: true } }] };
    expect(isGameOnShelf(game)).toBe(false);
  });

  test('returns false when game has no copies', () => {
    expect(isGameOnShelf({ copies: [] })).toBe(false);
  });
});

describe('getCopyArrivalDate', () => {
  test('prefers the inventory date', () => {
    const copy = { status: { preordered: false }, acquisitionDate: '2024-05-05', inventoryDate: '2025-03-05' };
    expect(getCopyArrivalDate(copy)).toBe('2025-03-05');
  });

  test('falls back to the acquisition date', () => {
    const copy = { status: { preordered: false }, acquisitionDate: '2024-05-05', inventoryDate: null };
    expect(getCopyArrivalDate(copy)).toBe('2024-05-05');
  });

  test('returns null while preordered', () => {
    const copy = { status: { preordered: true }, acquisitionDate: '2024-05-05', inventoryDate: null };
    expect(getCopyArrivalDate(copy)).toBeNull();
  });

  test('returns null when neither date is known', () => {
    const copy = { status: { preordered: false }, acquisitionDate: null, inventoryDate: null };
    expect(getCopyArrivalDate(copy)).toBeNull();
  });
});

describe('didCopyArriveInYear', () => {
  const copy = { status: { preordered: false }, acquisitionDate: '2024-05-05', inventoryDate: '2025-03-05' };

  test('matches the arrival year, not the acquisition year', () => {
    expect(didCopyArriveInYear(copy, 2025)).toBe(true);
    expect(didCopyArriveInYear(copy, 2024)).toBe(false);
  });

  test('returns false without an arrival date', () => {
    expect(didCopyArriveInYear({ status: { preordered: true }, acquisitionDate: '2024-05-05' }, 2024)).toBe(false);
  });
});

describe('didCopyArriveInOrBeforeYear', () => {
  const copy = { status: { preordered: false }, acquisitionDate: '2024-05-05', inventoryDate: '2025-03-05' };

  test('compares against the arrival year', () => {
    expect(didCopyArriveInOrBeforeYear(copy, 2024)).toBe(false);
    expect(didCopyArriveInOrBeforeYear(copy, 2025)).toBe(true);
    expect(didCopyArriveInOrBeforeYear(copy, 2026)).toBe(true);
  });

  test('returns false without an arrival date', () => {
    expect(didCopyArriveInOrBeforeYear({ status: { preordered: true }, acquisitionDate: '2024-05-05' }, 2026)).toBe(false);
  });
});

describe('isGameOwned', () => {
  test('returns true when game has owned copy', () => {
    const ownedGame = minimalData.games.find(g => g.name === 'Test Base Game');
    expect(isGameOwned(ownedGame)).toBe(true);
  });

  test('returns false when game has no owned copies', () => {
    const unownedGame = minimalData.games.find(g => g.name === 'Test Expandalone');
    expect(isGameOwned(unownedGame)).toBe(false);
  });

  test('returns false when game has empty copies array', () => {
    const game = { copies: [] };
    expect(isGameOwned(game)).toBe(false);
  });

  test('returns false when game has no copies property', () => {
    const game = {};
    expect(isGameOwned(game)).toBe(false);
  });
});

describe('wasGameAcquiredInYear', () => {
  test('returns true when game acquired in specified year', () => {
    const game = minimalData.games[0];
    expect(wasGameAcquiredInYear(game, 2021)).toBe(true);
  });

  test('returns false when game acquired in different year', () => {
    const game = minimalData.games[0];
    expect(wasGameAcquiredInYear(game, 2020)).toBe(false);
  });

  test('returns false when game has no acquisition date', () => {
    const game = minimalData.games[1];
    expect(wasGameAcquiredInYear(game, 2021)).toBe(false);
  });

  test('returns false when game has empty copies array', () => {
    const game = { copies: [] };
    expect(wasGameAcquiredInYear(game, 2021)).toBe(false);
  });

  test('returns false when game has no copies property', () => {
    const game = {};
    expect(wasGameAcquiredInYear(game, 2021)).toBe(false);
  });
});

describe('wasGameAcquiredInOrBeforeYear', () => {
  test('returns true when game acquired in specified year', () => {
    const game = { copies: [{ acquisitionDate: '2021-06-15' }] };
    expect(wasGameAcquiredInOrBeforeYear(game, 2021)).toBe(true);
  });

  test('returns true when game acquired before specified year', () => {
    const game = { copies: [{ acquisitionDate: '2020-03-10' }] };
    expect(wasGameAcquiredInOrBeforeYear(game, 2021)).toBe(true);
  });

  test('returns false when game acquired after specified year', () => {
    const game = { copies: [{ acquisitionDate: '2022-01-01' }] };
    expect(wasGameAcquiredInOrBeforeYear(game, 2021)).toBe(false);
  });

  test('returns false when game has no acquisition date', () => {
    const game = { copies: [{ status: { owned: true } }] };
    expect(wasGameAcquiredInOrBeforeYear(game, 2021)).toBe(false);
  });

  test('returns false when game has empty copies array', () => {
    const game = { copies: [] };
    expect(wasGameAcquiredInOrBeforeYear(game, 2021)).toBe(false);
  });

  test('returns false when game has no copies property', () => {
    const game = {};
    expect(wasGameAcquiredInOrBeforeYear(game, 2021)).toBe(false);
  });

  test('returns true if any copy was acquired in or before year', () => {
    const game = {
      copies: [
        { acquisitionDate: '2023-01-01' },
        { acquisitionDate: '2020-05-01' },
      ],
    };
    expect(wasGameAcquiredInOrBeforeYear(game, 2021)).toBe(true);
  });
});

describe('getGameAcquisitionDate', () => {
  test('returns earliest acquisition date from copies', () => {
    const game = {
      copies: [
        { acquisitionDate: '2022-06-15' },
        { acquisitionDate: '2021-03-10' },
        { acquisitionDate: '2023-01-01' },
      ],
    };
    expect(getGameAcquisitionDate(game)).toBe('2021-03-10');
  });

  test('returns single acquisition date when one copy', () => {
    const game = { copies: [{ acquisitionDate: '2021-06-15' }] };
    expect(getGameAcquisitionDate(game)).toBe('2021-06-15');
  });

  test('returns null when no copies have acquisition date', () => {
    const game = { copies: [{ status: { owned: true } }, { status: { owned: false } }] };
    expect(getGameAcquisitionDate(game)).toBeNull();
  });

  test('returns null when copies array is empty', () => {
    const game = { copies: [] };
    expect(getGameAcquisitionDate(game)).toBeNull();
  });

  test('returns null when game has no copies property', () => {
    const game = {};
    expect(getGameAcquisitionDate(game)).toBeNull();
  });

  test('ignores copies without acquisition dates', () => {
    const game = {
      copies: [
        { status: { owned: true } },
        { acquisitionDate: '2021-06-15' },
        { status: { owned: false } },
      ],
    };
    expect(getGameAcquisitionDate(game)).toBe('2021-06-15');
  });
});

describe('searchGames', () => {
  // A symbol, not a playCount field, so searchGames can't lean on stored
  // per-game totals; it has to work from the plays.
  const TIMES_PLAYED = Symbol('timesPlayed');
  const game = (id, name, timesPlayed) => ({ id, name, [TIMES_PLAYED]: timesPlayed });
  // One 30-minute play per session, so hours, sessions and plays all follow timesPlayed.
  const playsFor = (gs) => gs.flatMap(g => Array.from({ length: g[TIMES_PLAYED] }, (_, i) => ({
    gameId: g.id,
    date: `2024-01-${String(i + 1).padStart(2, '0')}`,
    durationMin: 30,
  })));
  const search = (gs, query, limit) => searchGames(gs, playsFor(gs), query, limit);
  const games = [
    game(1, 'Wingspan', 10),
    game(2, 'Spirit Island', 20),
    game(3, 'Azul', 5),
    game(4, 'Azul: Summer Pavilion', 8),
    game(5, 'Codenames', 3),
    game(6, 'Die Macher', 1),
  ];
  const names = (results) => results.map(r => r.game.name);

  test('returns no results for an empty or whitespace query', () => {
    expect(search(games, '', 10)).toEqual([]);
    expect(search(games, '   ', 10)).toEqual([]);
  });

  test('matches case-insensitively anywhere in the name', () => {
    expect(names(search(games, 'NGSP', 10))).toEqual(['Wingspan']);
  });

  test('ignores accents in names and queries', () => {
    const accented = [game(7, 'Café International', 2)];
    expect(names(search(accented, 'cafe', 10))).toEqual(['Café International']);
    expect(names(search(games, 'wíngspan', 10))).toEqual(['Wingspan']);
  });

  test('collapses repeated whitespace in the query', () => {
    expect(names(search(games, 'spirit   island', 10))).toEqual(['Spirit Island']);
  });

  test('ranks name prefix, then word prefix, then substring', () => {
    const ranked = [
      game(10, 'Dramaturge', 1),
      game(11, 'The Ma Game', 1),
      game(12, 'Mage Knight', 1),
    ];
    expect(names(search(ranked, 'ma', 10))).toEqual(['Mage Knight', 'The Ma Game', 'Dramaturge']);
  });

  test('finds a word prefix that appears after an earlier substring match', () => {
    const ranked = [
      game(20, 'Gamma Ma', 1),
      game(21, 'Llama', 1),
    ];
    expect(names(search(ranked, 'ma', 10))).toEqual(['Gamma Ma', 'Llama']);
  });

  test('breaks ties by the most-played game, then name', () => {
    const tied = [
      game(30, 'Zeta', 1),
      game(31, 'Beta', 1),
      game(32, 'Theta', 5),
    ];
    expect(names(search(tied, 'eta', 10))).toEqual(['Theta', 'Beta', 'Zeta']);
  });

  test('fuzzy-matches characters that appear in order but not together', () => {
    const fuzzy = [game(40, 'Trudvang Legends', 1), game(41, 'Catan', 1)];
    expect(names(search(fuzzy, 'trd', 10))).toEqual(['Trudvang Legends']);
  });

  test('ranks substring matches ahead of fuzzy matches', () => {
    const mixed = [game(50, 'Trudvang Legends', 99), game(51, 'Castle Trd', 1)];
    expect(names(search(mixed, 'trd', 10))).toEqual(['Castle Trd', 'Trudvang Legends']);
  });

  test('prefers compact fuzzy matches over ones spread across a long name', () => {
    const spread = [
      game(60, 'The Lord of the Rings: Duel for Middle-earth', 50),
      game(61, 'Trudvang Legends', 1),
    ];
    expect(names(search(spread, 'trd', 10))).toEqual(['Trudvang Legends', 'The Lord of the Rings: Duel for Middle-earth']);
  });

  test('prefers fuzzy matches on word starts', () => {
    const acronyms = [
      game(70, 'Arkham Horror', 1),
      game(71, 'Lord of the Rings', 1),
    ];
    expect(names(search(acronyms, 'lotr', 10))).toEqual(['Lord of the Rings']);
    const starts = [
      game(72, 'Krown Knight', 9),
      game(73, 'King of Tokyo', 1),
    ];
    expect(names(search(starts, 'kot', 10))).toEqual(['King of Tokyo', 'Krown Knight']);
  });

  test('finds the word-start alignment a greedy scan would miss', () => {
    const tricky = [
      game(80, 'Tired Dwarves', 9),
      game(81, 'The Red Dragon', 1),
    ];
    expect(names(search(tricky, 'trd', 10))).toEqual(['The Red Dragon', 'Tired Dwarves']);
  });

  test('prefers an adjacent character over a nearby word start', () => {
    const indices = search([game(1, 'King of Tokyo: Origins', 1)], 'tkyo', 10)[0].matchedIndices;
    expect(indices).toEqual([8, 10, 11, 12]);
  });

  test('ranks an acronym across many word starts above a name-start match with scattered letters', () => {
    const acronyms = [
      game(1, 'Lost Cities: Roll & Write', 9),
      game(2, 'The Lord of the Rings: The Confrontation', 1),
    ];
    expect(names(search(acronyms, 'lotr', 10))[0]).toBe('The Lord of the Rings: The Confrontation');
  });

  test('returns no fuzzy match when a character is missing or out of order', () => {
    expect(search(games, 'zzz', 10)).toEqual([]);
    expect(search(games, 'lzua', 10)).toEqual([]);
    expect(search([game(90, 'Go', 1)], 'gox', 10)).toEqual([]);
  });

  describe('multi-word queries', () => {
    test('match words in any order', () => {
      const tokyo = [game(1, 'King of Tokyo: Origins', 1), game(2, 'Tokyo Highway', 1)];
      expect(names(search(tokyo, 'tokyo king', 10))).toEqual(['King of Tokyo: Origins']);
    });

    test('require every word to match', () => {
      expect(search([game(1, 'Trudvang Legends', 1)], 'trud zzz', 10)).toEqual([]);
    });

    test('fuzzy-match each word', () => {
      expect(names(search([game(1, 'Trudvang Legends', 1)], 'lgnd trd', 10))).toEqual(['Trudvang Legends']);
    });

    test('rank a name containing the whole query as typed by that match', () => {
      const phrase = [
        game(1, 'Island Spirit Tiles', 9),
        game(2, 'Spirit Island', 1),
      ];
      expect(names(search(phrase, 'spirit island', 10))).toEqual(['Spirit Island', 'Island Spirit Tiles']);
    });

    test('rank by the weakest word', () => {
      const weakest = [
        game(1, 'Tokyo Kxing', 9),
        game(2, 'Tokyo King', 1),
      ];
      expect(names(search(weakest, 'king tokyo', 10))).toEqual(['Tokyo King', 'Tokyo Kxing']);
    });
  });

  describe('matchedIndices', () => {
    const indicesFor = (name, query) => search([game(1, name, 1)], query, 10)[0].matchedIndices;

    test('marks a contiguous substring match', () => {
      expect(indicesFor('Wingspan', 'span')).toEqual([4, 5, 6, 7]);
    });

    test('marks the word-start occurrence rather than the first occurrence', () => {
      expect(indicesFor('Gamma Ma', 'ma')).toEqual([6, 7]);
    });

    test('marks the best fuzzy alignment', () => {
      expect(indicesFor('Trudvang Legends', 'trd')).toEqual([0, 1, 3]);
      expect(indicesFor('The Red Dragon', 'trd')).toEqual([0, 4, 8]);
    });

    test('marks each word of a multi-word query', () => {
      expect(indicesFor('King of Tokyo', 'tokyo king')).toEqual([8, 9, 10, 11, 12, 0, 1, 2, 3]);
    });

    test('maps accented characters back to the original name', () => {
      expect(indicesFor('Café Noir', 'cafe n')).toEqual([0, 1, 2, 3, 4, 5]);
    });

    test('maps collapsed and trimmed whitespace back to the original name', () => {
      expect(indicesFor('  Go   Fish  ', 'go f')).toEqual([2, 3, 4, 7]);
    });
  });

  test('breaks ties by hours, then sessions, then plays', () => {
    const tied = [
      { id: 1, name: 'Plays Eta' },
      { id: 2, name: 'Sessions Eta' },
      { id: 3, name: 'Hours Eta' },
    ];
    const plays = [
      { gameId: 1, date: '2024-01-01', durationMin: 60 },
      { gameId: 1, date: '2024-01-01', durationMin: 60 },
      { gameId: 1, date: '2024-01-01', durationMin: 60 },
      { gameId: 2, date: '2024-01-01', durationMin: 90 },
      { gameId: 2, date: '2024-01-02', durationMin: 90 },
      { gameId: 3, date: '2024-01-01', durationMin: 200 },
    ];
    expect(searchGames(tied, plays, 'eta', 10).map(r => r.game.name)).toEqual(['Hours Eta', 'Sessions Eta', 'Plays Eta']);
  });

  test('ranks unplayed games after played ones', () => {
    const mixed = [{ id: 1, name: 'Aaa Eta' }, { id: 2, name: 'Zzz Eta' }];
    const plays = [{ gameId: 2, date: '2024-01-01', durationMin: 0 }];
    expect(searchGames(mixed, plays, 'eta', 10).map(r => r.game.name)).toEqual(['Zzz Eta', 'Aaa Eta']);
  });

  test('limits the number of results', () => {
    expect(search(games, 'a', 2)).toHaveLength(2);
  });
});

describe('getLinkedBaseGame', () => {
  const expansion = { id: 100, name: 'Promo Pack' };
  const otherExpansion = { id: 101, name: 'Other Promo', expansionIds: null };

  test('returns the base game that lists the expansion', () => {
    const base = { id: 1, name: 'Base', expansionIds: [100] };
    const unrelated = { id: 2, name: 'Unrelated', expansionIds: [200] };
    const plays = [{ gameId: 2, date: '2024-01-01', durationMin: 600 }];
    expect(getLinkedBaseGame([unrelated, otherExpansion, base], plays, expansion)).toBe(base);
  });

  test('returns the base game that lists an expandalone', () => {
    const expandalone = { id: 300, name: 'Dale of Merchants 2', isExpandalone: true, expansionIds: null };
    const base = { id: 3, name: 'Dale of Merchants', expansionIds: [100, 300] };
    expect(getLinkedBaseGame([expandalone, base], [], expandalone)).toBe(base);
  });

  test('prefers the base game with the most hours, then sessions, then plays', () => {
    const byPlays = { id: 1, name: 'By Plays', expansionIds: [100] };
    const bySessions = { id: 2, name: 'By Sessions', expansionIds: [100] };
    const byHours = { id: 3, name: 'By Hours', expansionIds: [100] };
    const candidates = [byPlays, bySessions, byHours];
    const sessionsAndPlays = [
      { gameId: 1, date: '2024-01-01', durationMin: 30 },
      { gameId: 1, date: '2024-01-01', durationMin: 30 },
      { gameId: 1, date: '2024-01-01', durationMin: 30 },
      { gameId: 2, date: '2024-01-01', durationMin: 45 },
      { gameId: 2, date: '2024-01-02', durationMin: 45 },
    ];
    expect(getLinkedBaseGame(candidates, sessionsAndPlays, expansion)).toBe(bySessions);
    const withHours = sessionsAndPlays.concat([{ gameId: 3, date: '2024-01-01', durationMin: 120 }]);
    expect(getLinkedBaseGame(candidates, withHours, expansion)).toBe(byHours);
    const playsOnly = [
      { gameId: 1, date: '2024-01-01', durationMin: 30 },
      { gameId: 1, date: '2024-01-01', durationMin: 30 },
      { gameId: 2, date: '2024-01-01', durationMin: 60 },
    ];
    expect(getLinkedBaseGame(candidates, playsOnly, expansion)).toBe(byPlays);
  });

  test('breaks ties alphabetically', () => {
    const zed = { id: 1, name: 'Zed', expansionIds: [100] };
    const abe = { id: 2, name: 'Abe', expansionIds: [100] };
    expect(getLinkedBaseGame([zed, abe], [], expansion)).toBe(abe);
  });

  test('returns null when no game lists the expansion', () => {
    expect(getLinkedBaseGame([otherExpansion], [], expansion)).toBeNull();
  });
});
