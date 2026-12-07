import { describe, expect, it } from 'vitest';
import { ALL_DECK, ALPHABET_DECK, answerOf, findDeck, getDecks } from './decks.js';
import { buildQuestions } from '../pages/learn/QuizSession.jsx';

const signs = [
  { id: '1', name: 'Mama', category: 'rodzina' },
  { id: '2', name: 'Tata', category: 'rodzina' },
  { id: '3', name: 'Brat', category: 'rodzina' },
  { id: '4', name: 'Siostra', category: 'rodzina' },
  { id: '5', name: 'Babcia', category: 'rodzina' },
  { id: '6', name: 'Radość', category: 'emocje' },
  { id: '7', name: 'Smutek', category: 'emocje' },
];
const alphabet = ['A', 'B', 'C', 'D', 'E'].map((l) => ({ id: `litera-${l}`, letter: l, name: `Litera ${l}`, category: 'alfabet' }));
const categories = [
  { id: 'rodzina', name: 'Rodzina', description: '' },
  { id: 'emocje', name: 'Emocje', description: '' },
  { id: 'puste', name: 'Pusta kategoria', description: '' },
];
const data = { categories, signs, alphabet };

describe('getDecks / findDeck — talie do nauki', () => {
  it('kolejność: wszystkie znaki → kategorie → alfabet', () => {
    expect(getDecks(data).map((d) => d.id)).toEqual([ALL_DECK, 'rodzina', 'emocje', ALPHABET_DECK]);
  });

  it('pomija kategorie bez znaków', () => {
    expect(findDeck(data, 'puste')).toBeNull();
  });

  it('talia kategorii zawiera tylko jej znaki', () => {
    expect(findDeck(data, 'emocje').items.map((s) => s.name)).toEqual(['Radość', 'Smutek']);
  });

  it('nieznana talia → null', () => {
    expect(findDeck(data, 'nie-istnieje')).toBeNull();
  });

  it('brak danych → brak talii', () => {
    expect(getDecks({ categories: [], signs: [], alphabet: [] })).toEqual([]);
  });

  it('answerOf: litera dla alfabetu, nazwa dla znaku', () => {
    expect(answerOf(alphabet[0])).toBe('A');
    expect(answerOf(signs[0])).toBe('Mama');
  });
});

describe('buildQuestions — generator pytań quizu', () => {
  it('każde pytanie ma 4 różne odpowiedzi, w tym poprawną', () => {
    const deck = findDeck(data, 'rodzina');
    const questions = buildQuestions(deck, signs, {});
    expect(questions.length).toBe(5);
    for (const q of questions) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.correct);
      expect(q.correct).toBe(answerOf(q.sign));
    }
  });

  it('odpowiedzi błędne pochodzą najpierw z tej samej talii', () => {
    const deck = findDeck(data, 'rodzina');
    const family = new Set(deck.items.map(answerOf));
    for (const q of buildQuestions(deck, signs, {})) {
      for (const opt of q.options) expect(family.has(opt)).toBe(true);
    }
  });

  it('mała talia dobiera brakujące odpowiedzi ze słownika', () => {
    const deck = findDeck(data, 'emocje'); // tylko 2 znaki
    const questions = buildQuestions(deck, signs, {});
    expect(questions).toHaveLength(2);
    for (const q of questions) expect(q.options).toHaveLength(4);
  });

  it('quiz z alfabetu używa wyłącznie liter', () => {
    const deck = findDeck(data, ALPHABET_DECK);
    for (const q of buildQuestions(deck, alphabet, {})) {
      for (const opt of q.options) expect(opt).toMatch(/^[A-E]$/);
    }
  });

  it('za mało materiału na 4 odpowiedzi → tyle, ile się da, bez duplikatów', () => {
    const tiny = { id: 't', title: 'T', items: signs.slice(0, 2) };
    const q = buildQuestions(tiny, signs.slice(0, 2), {})[0];
    expect(q.options).toHaveLength(2);
    expect(new Set(q.options).size).toBe(2);
  });

  it('maksymalnie 10 pytań, każdy znak co najwyżej raz', () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ id: String(i), name: `Znak ${i}`, category: 'x' }));
    const questions = buildQuestions({ id: 'x', title: 'X', items: many }, many, {});
    expect(questions).toHaveLength(10);
    expect(new Set(questions.map((q) => q.sign.id)).size).toBe(10);
  });
});
