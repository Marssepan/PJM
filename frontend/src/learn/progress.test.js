import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MASTERED_BOX,
  MAX_BOX,
  clearProgress,
  deckStats,
  entryOf,
  grade,
  itemKey,
  pickSession,
  readProgress,
  shuffle,
  writeProgress,
} from './progress.js';

const sign = (name, extra = {}) => ({ id: name, name, category: 'rodzina', ...extra });

describe('itemKey — stabilny klucz postępu', () => {
  it('preferuje slug (przetrwa ponowny seed bazy)', () => {
    expect(itemKey(sign('Mama', { slug: 'mama' }))).toBe('mama');
  });
  it('bez sluga: kategoria + nazwa', () => {
    expect(itemKey(sign('Mama'))).toBe('rodzina:Mama');
  });
  it('litery alfabetu: „alfabet:<litera>”', () => {
    expect(itemKey({ letter: 'Ą', category: 'alfabet', name: 'Litera Ą' })).toBe('alfabet:Ą');
  });
});

describe('grade — system Leitnera (5 pudełek)', () => {
  it('nowa karta zaczyna w pudełku 1', () => {
    expect(entryOf({}, 'x')).toEqual({ box: 1, seen: 0, correct: 0, last: 0 });
  });

  it('„Wiem” przenosi o pudełko wyżej i liczy poprawną odpowiedź', () => {
    const p = grade({}, 'x', 'good');
    expect(p.x).toMatchObject({ box: 2, seen: 1, correct: 1 });
    expect(p.x.last).toBeGreaterThan(0);
  });

  it('„Prawie” nie zmienia pudełka', () => {
    const p = grade({ x: { box: 3, seen: 4, correct: 2, last: 1 } }, 'x', 'hard');
    expect(p.x).toMatchObject({ box: 3, seen: 5, correct: 2 });
  });

  it('„Nie wiem” cofa do pudełka 1', () => {
    const p = grade({ x: { box: 4, seen: 9, correct: 7, last: 1 } }, 'x', 'again');
    expect(p.x).toMatchObject({ box: 1, seen: 10, correct: 7 });
  });

  it('pudełko nie przekracza maksimum', () => {
    let p = {};
    for (let i = 0; i < MAX_BOX + 3; i += 1) p = grade(p, 'x', 'good');
    expect(p.x.box).toBe(MAX_BOX);
  });

  it('nie modyfikuje poprzedniego stanu (niemutowalność — wymagane przez React)', () => {
    const before = { x: { box: 2, seen: 1, correct: 1, last: 1 } };
    const snapshot = JSON.stringify(before);
    const after = grade(before, 'x', 'good');
    expect(JSON.stringify(before)).toBe(snapshot);
    expect(after).not.toBe(before);
  });
});

describe('pickSession — wybór kart do sesji', () => {
  const items = ['A', 'B', 'C', 'D', 'E'].map((n) => sign(n));

  it('zwraca maksymalnie „size” kart, bez duplikatów', () => {
    const picked = pickSession(items, {}, 3);
    expect(picked).toHaveLength(3);
    expect(new Set(picked.map((s) => s.name)).size).toBe(3);
  });

  it('talia mniejsza niż rozmiar sesji → wszystkie karty', () => {
    expect(pickSession(items, {}, 50)).toHaveLength(5);
  });

  it('pusta talia → pusta sesja', () => {
    expect(pickSession([], {}, 10)).toEqual([]);
  });

  it('pierwszeństwo mają karty z niższych pudełek (słabiej opanowane)', () => {
    const progress = {
      'rodzina:A': { box: 5, seen: 9, correct: 9, last: 100 },
      'rodzina:B': { box: 5, seen: 9, correct: 9, last: 100 },
      'rodzina:C': { box: 4, seen: 5, correct: 4, last: 100 },
      // D, E — nowe (pudełko 1)
    };
    const picked = pickSession(items, progress, 2).map((s) => s.name).sort();
    expect(picked).toEqual(['D', 'E']);
  });

  it('w tym samym pudełku wcześniej widziane karty idą pierwsze', () => {
    const progress = {
      'rodzina:A': { box: 2, seen: 1, correct: 1, last: 5000 },
      'rodzina:B': { box: 2, seen: 1, correct: 1, last: 1000 },
      'rodzina:C': { box: 3, seen: 1, correct: 1, last: 1 },
      'rodzina:D': { box: 3, seen: 1, correct: 1, last: 1 },
      'rodzina:E': { box: 3, seen: 1, correct: 1, last: 1 },
    };
    expect(pickSession(items, progress, 1)[0].name).toBe('B');
  });
});

describe('shuffle', () => {
  it('zwraca permutację i nie zmienia wejścia', () => {
    const input = [1, 2, 3, 4, 5];
    const out = shuffle(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it('pusta tablica → pusta tablica', () => {
    expect(shuffle([])).toEqual([]);
  });
});

describe('deckStats — statystyki talii', () => {
  it('liczy wszystkie, ćwiczone i opanowane', () => {
    const items = ['A', 'B', 'C'].map((n) => sign(n));
    const progress = {
      'rodzina:A': { box: MASTERED_BOX, seen: 4, correct: 4, last: 1 },
      'rodzina:B': { box: 2, seen: 1, correct: 1, last: 1 },
      'inna:Z': { box: 5, seen: 9, correct: 9, last: 1 }, // spoza talii — ignorowane
    };
    expect(deckStats(items, progress)).toEqual({ total: 3, seen: 2, mastered: 1 });
  });
  it('pusta talia', () => {
    expect(deckStats([], {})).toEqual({ total: 0, seen: 0, mastered: 0 });
  });
});

describe('zapis w localStorage', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('zapis i odczyt (round-trip)', () => {
    writeProgress({ x: { box: 2, seen: 1, correct: 1, last: 1 } });
    expect(readProgress()).toEqual({ x: { box: 2, seen: 1, correct: 1, last: 1 } });
  });

  it('brak zapisu → pusty obiekt', () => {
    expect(readProgress()).toEqual({});
  });

  it('uszkodzony JSON → pusty obiekt zamiast awarii aplikacji', () => {
    window.localStorage.setItem('pjm.progress.v1', '{to nie jest json');
    expect(readProgress()).toEqual({});
  });

  it('wartość niebędąca obiektem → pusty obiekt', () => {
    window.localStorage.setItem('pjm.progress.v1', '42');
    expect(readProgress()).toEqual({});
  });

  it('clearProgress usuwa zapis', () => {
    writeProgress({ x: { box: 1, seen: 1, correct: 0, last: 1 } });
    clearProgress();
    expect(readProgress()).toEqual({});
  });

  it('zablokowany localStorage (tryb prywatny / brak miejsca) nie rzuca wyjątku', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => writeProgress({ x: {} })).not.toThrow();
  });
});
