import { IconHand, IconMove } from './Icons.jsx';

/**
 * Szczegóły wykonania litery alfabetu: ułożenie dłoni, ruch, typ znaku (statyczny / dynamiczny).
 * Znaki słownika nie mają opisów tekstowych — komponent zwraca dla nich null.
 * Lista definicji (<dl>) — czytnik ekranu odczytuje pary „etykieta: treść”.
 */
export default function SignDetails({ sign }) {
  const isLetter = sign.category === 'alfabet';

  if (isLetter) {
    return (
      <div className="details">
        <p className={`details__badge${sign.dynamic ? ' details__badge--accent' : ''}`}>
          <span className="details__badge-dot" aria-hidden="true" />
          {sign.dynamic ? 'Znak dynamiczny — z ruchem dłoni' : 'Znak statyczny — bez ruchu'}
        </p>

        <dl className="details__list">
          <div className="details__item">
            <dt className="details__label">
              <IconHand aria-hidden="true" /> Ułożenie dłoni
            </dt>
            <dd className={sign.handshape ? 'details__text' : 'details__text details__text--pending'}>
              {sign.handshape ?? 'Opis w przygotowaniu — skorzystaj z nagrania.'}
            </dd>
          </div>

          {sign.movement && (
            <div className="details__item">
              <dt className="details__label">
                <IconMove aria-hidden="true" /> Ruch
              </dt>
              <dd className="details__text">{sign.movement}</dd>
            </div>
          )}
        </dl>
      </div>
    );
  }

  // Znaki słownika uczone są wyłącznie z nagrań — brak sekcji tekstowych.
  return null;
}
