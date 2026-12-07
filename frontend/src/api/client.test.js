import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_BASE, ApiError, VIDEO_BASE, api, toCategory, toLetter, toSign, videoUrl } from './client.js';

describe('videoUrl — budowanie adresu nagrania z nazwy pliku w bazie', () => {
  it('dokleja nazwę pliku do adresu nagrań', () => {
    expect(videoUrl('rodzina_mama.mp4')).toBe(`${VIDEO_BASE}/rodzina_mama.mp4`);
  });

  it('koduje polskie znaki w nazwie pliku', () => {
    expect(videoUrl('alfabet_ą.mp4')).toBe(`${VIDEO_BASE}/alfabet_%C4%85.mp4`);
  });

  it('usuwa wiodący ukośnik i prefiks „videos/”', () => {
    expect(videoUrl('/videos/podstawy_tak.mp4')).toBe(`${VIDEO_BASE}/podstawy_tak.mp4`);
  });

  it('zachowuje podfoldery, kodując każdy segment osobno', () => {
    expect(videoUrl('alfabet/a b.mp4')).toBe(`${VIDEO_BASE}/alfabet/a%20b.mp4`);
  });

  it('pełny adres http(s) zostaje bez zmian', () => {
    expect(videoUrl('https://cdn.example.com/x.mp4')).toBe('https://cdn.example.com/x.mp4');
  });

  it('brak pliku → null (odtwarzacz pokazuje „Nagranie niedostępne”)', () => {
    expect(videoUrl(null)).toBeNull();
    expect(videoUrl(undefined)).toBeNull();
    expect(videoUrl('')).toBeNull();
  });
});

describe('mappery rekordów API → model UI', () => {
  it('toCategory: slug staje się identyfikatorem w UI', () => {
    expect(toCategory({ id: 'uuid-1', name: 'Rodzina', slug: 'rodzina', description: 'Najbliżsi' })).toEqual({
      id: 'rodzina',
      dbId: 'uuid-1',
      name: 'Rodzina',
      description: 'Najbliżsi',
    });
  });

  it('toCategory: brak sluga i opisu → id z bazy, pusty opis', () => {
    const c = toCategory({ id: 7, name: 'X' });
    expect(c.id).toBe('7');
    expect(c.description).toBe('');
  });

  it('toSign: snake_case z bazy, kategoria z mapy id → slug', () => {
    const map = new Map([['uuid-cat', 'rodzina']]);
    const s = toSign({ id: 'u1', slug: 'mama', name: 'Mama', video_url: 'rodzina_mama.mp4', category_id: 'uuid-cat' }, map);
    expect(s).toMatchObject({ id: 'u1', slug: 'mama', kind: 'WORD', name: 'Mama', category: 'rodzina', videoFile: 'rodzina_mama.mp4' });
    expect(s.video).toBe(videoUrl('rodzina_mama.mp4'));
  });

  it('toSign: obsługuje też camelCase i zagnieżdżoną kategorię (odpowiedź wyszukiwarki)', () => {
    const s = toSign({ id: 2, name: 'Kot', videoUrl: 'k.mp4', kind: 'PHRASE', category: { id: 'c', slug: 'zwierzeta' } }, new Map());
    expect(s.id).toBe('2');
    expect(s.kind).toBe('PHRASE');
    expect(s.category).toBe('zwierzeta');
    expect(s.videoFile).toBe('k.mp4');
  });

  it('toSign: brak nagrania i nieznana kategoria → bezpieczne wartości domyślne', () => {
    const s = toSign({ id: 3, name: 'X', category_id: 'brak' }, new Map());
    expect(s.video).toBeNull();
    expect(s.videoFile).toBeNull();
    expect(s.category).toBe('');
    expect(s.slug).toBeNull();
  });

  it('toLetter: wielka litera, flaga ruchu i opis dłoni z bazy', () => {
    const l = toLetter({ id: 'x1', letter: 'ł', video_url: 'alfabet_ł.mp4', requiresMovement: true, handshape: 'Opis' });
    expect(l).toMatchObject({
      id: 'litera-x1',
      letter: 'Ł',
      name: 'Litera Ł',
      dynamic: true,
      handshape: 'Opis',
      movement: null,
      category: 'alfabet',
    });
  });

  it('toLetter: brak flagi ruchu → znak statyczny; snake_case też działa', () => {
    expect(toLetter({ id: 1, letter: 'A' }).dynamic).toBe(false);
    expect(toLetter({ id: 2, letter: 'Z', requires_movement: true }).dynamic).toBe(true);
    expect(toLetter({ id: 3, letter: 'B' }).handshape).toBeNull();
  });
});

describe('api — obsługa odpowiedzi i błędów sieci', () => {
  afterEach(() => vi.unstubAllGlobals());

  const respond = (status, body, { json = true } = {}) =>
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      json: json ? () => Promise.resolve(body) : () => Promise.reject(new SyntaxError('bad json')),
    });

  it('zwraca JSON i woła poprawny adres', async () => {
    const fetchMock = respond(200, [{ id: 1 }]);
    vi.stubGlobal('fetch', fetchMock);
    await expect(api.categories()).resolves.toEqual([{ id: 1 }]);
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE}/api/categories`);
  });

  it('koduje frazę wyszukiwania w adresie', async () => {
    const fetchMock = respond(200, []);
    vi.stubGlobal('fetch', fetchMock);
    await api.searchSigns('dzień dobry & co?');
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE}/api/signs/search?q=dzie%C5%84%20dobry%20%26%20co%3F`);
  });

  it('błąd HTTP → ApiError z komunikatem z serwera i kodem statusu', async () => {
    vi.stubGlobal('fetch', respond(429, { error: 'Przekroczono limit zapytań.' }));
    const err = await api.alphabet().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ kind: 'http', status: 429, message: 'Przekroczono limit zapytań.' });
  });

  it('błąd HTTP bez treści JSON → komunikat ogólny', async () => {
    vi.stubGlobal('fetch', respond(500, null, { json: false }));
    const err = await api.alphabet().catch((e) => e);
    expect(err).toMatchObject({ kind: 'http', status: 500, message: 'Błąd serwera (500).' });
  });

  it('brak połączenia → ApiError typu „network”', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const err = await api.categories().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.kind).toBe('network');
  });

  it('niepoprawny JSON przy statusie 200 → ApiError typu „parse”', async () => {
    vi.stubGlobal('fetch', respond(200, null, { json: false }));
    const err = await api.categories().catch((e) => e);
    expect(err.kind).toBe('parse');
  });

  it('anulowanie przez komponent (AbortSignal) nie jest zamieniane na błąd UI', async () => {
    const controller = new AbortController();
    const abortError = new DOMException('aborted', 'AbortError');
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => {
      controller.abort();
      return Promise.reject(abortError);
    }));
    const err = await api.categories({ signal: controller.signal }).catch((e) => e);
    expect(err).toBe(abortError);
  });
});
