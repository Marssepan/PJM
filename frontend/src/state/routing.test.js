import { describe, expect, it } from 'vitest';
import { buildHash, parseHash } from './AppContext.jsx';
import { resolve } from '../App.jsx';
import Category from '../pages/Category.jsx';
import Dictionary from '../pages/Dictionary.jsx';
import NotFound from '../pages/NotFound.jsx';
import FlashcardSession from '../pages/learn/FlashcardSession.jsx';
import QuizSession from '../pages/learn/QuizSession.jsx';

describe('parseHash — odczyt adresu z hash-routera', () => {
  it('pusty hash i sam „#” prowadzą na stronę główną', () => {
    expect(parseHash('').path).toBe('/');
    expect(parseHash('#').path).toBe('/');
    expect(parseHash('#/').path).toBe('/');
  });

  it('rozdziela ścieżkę i parametry zapytania', () => {
    const { path, params } = parseHash('#/kategoria/rodzina?znak=mama');
    expect(path).toBe('/kategoria/rodzina');
    expect(params.get('znak')).toBe('mama');
  });

  it('dekoduje polskie znaki i spacje w parametrach', () => {
    const { params } = parseHash('#/szukaj?q=dzie%C5%84+dobry');
    expect(params.get('q')).toBe('dzień dobry');
  });

  it('brak parametrów → pusty zbiór, brakujący parametr → null', () => {
    const { params } = parseHash('#/slownik');
    expect([...params]).toHaveLength(0);
    expect(params.get('znak')).toBeNull();
  });

  it('sam znak „?” bez ścieżki → strona główna', () => {
    expect(parseHash('#?znak=1').path).toBe('/');
    expect(parseHash('#?znak=1').params.get('znak')).toBe('1');
  });
});

describe('buildHash — budowanie adresu', () => {
  it('bez parametrów nie dokleja „?”', () => {
    expect(buildHash('/slownik')).toBe('#/slownik');
    expect(buildHash('/slownik', new URLSearchParams())).toBe('#/slownik');
  });

  it('koduje parametry', () => {
    expect(buildHash('/szukaj', new URLSearchParams({ q: 'żółw' }))).toBe('#/szukaj?q=%C5%BC%C3%B3%C5%82w');
  });

  it('jest odwracalne z parseHash (round-trip)', () => {
    const hash = buildHash('/kategoria/emocje', new URLSearchParams({ znak: 'radosc', q: 'a b' }));
    const { path, params } = parseHash(hash);
    expect(path).toBe('/kategoria/emocje');
    expect(params.get('znak')).toBe('radosc');
    expect(params.get('q')).toBe('a b');
  });
});

describe('resolve — tabela tras', () => {
  const ready = {
    status: 'ready',
    categoriesById: { rodzina: { id: 'rodzina', name: 'Rodzina' } },
  };
  const loading = { status: 'loading', categoriesById: {} };

  it('trasy statyczne mają klucz i tytuł', () => {
    expect(resolve('/', ready)).toMatchObject({ key: 'home', title: 'Start' });
    expect(resolve('/slownik', ready)).toMatchObject({ key: 'slownik', title: 'Słownik' });
    expect(resolve('/alfabet', ready)).toMatchObject({ key: 'alfabet' });
    expect(resolve('/nauka', ready)).toMatchObject({ key: 'learn', title: 'Nauka' });
    expect(resolve('/polityka-prywatnosci', ready)).toMatchObject({ key: 'privacy' });
    expect(resolve('/regulamin', ready)).toMatchObject({ key: 'terms' });
    expect(resolve('/slownik', ready).el.type).toBe(Dictionary);
  });

  it('istniejąca kategoria → strona kategorii z nazwą w tytule', () => {
    const page = resolve('/kategoria/rodzina', ready);
    expect(page.key).toBe('kat-rodzina');
    expect(page.title).toBe('Rodzina');
    expect(page.el.type).toBe(Category);
    expect(page.el.props.id).toBe('rodzina');
  });

  it('nieznana kategoria po załadowaniu danych → 404', () => {
    const page = resolve('/kategoria/nie-ma-takiej', ready);
    expect(page.key).toBe('404');
    expect(page.el.type).toBe(NotFound);
  });

  it('kategoria podczas ładowania danych → jeszcze nie 404 (decyduje strona kategorii)', () => {
    const page = resolve('/kategoria/cokolwiek', loading);
    expect(page.key).toBe('kat-cokolwiek');
    expect(page.title).toBe('Kategoria');
  });

  it('trasy nauki przekazują identyfikator talii', () => {
    const flash = resolve('/nauka/fiszki/emocje', ready);
    expect(flash.el.type).toBe(FlashcardSession);
    expect(flash.el.props.deckId).toBe('emocje');
    const quiz = resolve('/nauka/quiz/alfabet', ready);
    expect(quiz.el.type).toBe(QuizSession);
    expect(quiz.el.props.deckId).toBe('alfabet');
  });

  it('nieprawidłowe ścieżki → 404', () => {
    for (const bad of ['/nieznana', '/kategoria', '/kategoria/', '/nauka/test/emocje', '/nauka/fiszki', '/slownik/extra']) {
      expect(resolve(bad, ready).key).toBe('404');
    }
  });
});
