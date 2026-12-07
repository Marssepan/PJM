import { describe, expect, it } from 'vitest';
import { plural } from '../components/SearchBox.jsx';
import { fmt } from '../components/VideoPlayer.jsx';
import { NUMBERS, groupOf } from '../pages/Dictionary.jsx';

describe('plural — polska odmiana „wynik”', () => {
  it.each([
    [1, 'wynik'],
    [2, 'wyniki'],
    [4, 'wyniki'],
    [5, 'wyników'],
    [0, 'wyników'],
    [11, 'wyników'],
    [12, 'wyników'],
    [14, 'wyników'],
    [22, 'wyniki'],
    [25, 'wyników'],
    [104, 'wyniki'],
    [112, 'wyników'],
  ])('%i → %s', (n, expected) => {
    expect(plural(n)).toBe(expected);
  });
});

describe('fmt — czas w odtwarzaczu (m:ss)', () => {
  it('formatuje sekundy', () => {
    expect(fmt(0)).toBe('0:00');
    expect(fmt(3.7)).toBe('0:03');
    expect(fmt(65)).toBe('1:05');
    expect(fmt(600)).toBe('10:00');
  });
  it('brak metadanych wideo (NaN / Infinity) → 0:00', () => {
    expect(fmt(Number.NaN)).toBe('0:00');
    expect(fmt(Number.POSITIVE_INFINITY)).toBe('0:00');
    expect(fmt(undefined)).toBe('0:00');
  });
});

describe('groupOf — grupowanie w słowniku A–Ż', () => {
  it('grupuje po pierwszej literze, z polskimi znakami', () => {
    expect(groupOf('mama')).toBe('M');
    expect(groupOf('Łazienka')).toBe('Ł');
    expect(groupOf('żona')).toBe('Ż');
  });
  it('liczby trafiają do wspólnej grupy', () => {
    expect(groupOf('1 (jeden)')).toBe(NUMBERS);
    expect(groupOf('20 (dwadzieścia)')).toBe(NUMBERS);
  });
  it('sortowanie z numeric:true układa liczby 1 → 20', () => {
    const collator = new Intl.Collator('pl', { numeric: true });
    const sorted = ['10 (dziesięć)', '2 (dwa)', '1 (jeden)', '20 (dwadzieścia)'].sort(collator.compare);
    expect(sorted).toEqual(['1 (jeden)', '2 (dwa)', '10 (dziesięć)', '20 (dwadzieścia)']);
  });
});
