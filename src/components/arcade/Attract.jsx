import { useEffect, useRef, useState } from 'react';
import { CaretLeftIcon, CaretRightIcon, PauseIcon, PlayIcon, ShuffleIcon, WindIcon } from '@phosphor-icons/react';
import { GAMES } from './registry';
import CartArt from './CartArt';
import { colorVars } from './cartColors';
import { bestOf } from './scores';
import { localDigits } from '../../i18n';
import { reducedMotion } from '../../lib/motion';

// Attract mode: what the console shows with no cartridge in, like an
// arcade cabinet waiting for a coin. Slides rotate (title, the festival
// pick, the high scores, then each game) and stop on hover, focus, the
// pause button, off screen, or with reduced motion.

const HOLD = 4600;

export default function Attract({ t, lang, board, season, wind, running, onPlay, onRandom }) {
  const slides = ['title', ...(season ? ['season'] : []), 'scores', ...GAMES.map((g) => g.id)];
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(() => reducedMotion());
  const [hold, setHold] = useState(false);
  const rootRef = useRef(null);
  const n = slides.length;
  const idx = i % n;
  const slide = slides[idx];

  useEffect(() => {
    if (!running || paused || hold) return undefined;
    const id = setTimeout(() => setI((v) => (v + 1) % n), HOLD);
    return () => clearTimeout(id);
  }, [running, paused, hold, idx, n]);

  const fmt = (v) => localDigits(Number(v).toLocaleString('en-US'), lang);
  const title = (id) => t(`g.${id}.title`);
  const scored = GAMES.filter((g) => bestOf(board, g.id) > 0).sort((a, b) => bestOf(board, b.id) - bestOf(board, a.id));

  return (
    <div
      ref={rootRef}
      className="attract"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHold(true)}
      onPointerLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={(e) => {
        if (!rootRef.current?.contains(e.relatedTarget)) setHold(false);
      }}
    >
      <div className="attract-slides" aria-roledescription={t('sh.carousel')}>
        <div key={slide} className="attract-slide" data-kind={slide === 'title' || slide === 'season' || slide === 'scores' ? slide : 'game'}>
          {slide === 'title' && (
            <div className="at-title">
              <p className="at-brand" aria-hidden="true">
                <span>SUVMITH</span>
                <span>ARCADE</span>
              </p>
              <p className="at-sub">{t('sh.tag')}</p>
              <p className="at-blink">{t('sec.insert')}</p>
            </div>
          )}
          {slide === 'season' && (
            <div className="at-feature" style={colorVars('kite-fight')}>
              <div className="at-art">
                <CartArt id="kite-fight" />
                <span className="at-badge">{t('sh.inSeason')}</span>
              </div>
              <div className="at-copy">
                <p className="at-kicker">{t('sh.seasonKicker')}</p>
                <p className="at-name">{title('kite-fight')}</p>
                <p className="at-text">{t('sh.seasonText')}</p>
                <p className="at-wind">
                  <WindIcon size={14} weight="bold" aria-hidden="true" />
                  {wind == null ? t('sh.windChecking') : t('sh.windLive', { n: localDigits(Math.round(wind), lang) })}
                </p>
              </div>
            </div>
          )}
          {slide === 'scores' && (
            <div className="at-scores">
              <p className="at-kicker">{t('sh.scoresTitle')}</p>
              {scored.length ? (
                <ol>
                  {scored.slice(0, 5).map((g, r) => (
                    <li key={g.id}>
                      <span className="at-rank">{localDigits(r + 1, lang)}</span>
                      <span className="at-game">{title(g.id)}</span>
                      <span className="at-dots" aria-hidden="true" />
                      <b>{fmt(bestOf(board, g.id))}</b>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="at-text">{t('sh.scoresEmpty')}</p>
              )}
            </div>
          )}
          {slide !== 'title' && slide !== 'season' && slide !== 'scores' && (
            <div className="at-feature" style={colorVars(slide)}>
              <div className="at-art">
                <CartArt id={slide} />
                {season && slide === 'kite-fight' && <span className="at-badge">{t('sh.inSeason')}</span>}
              </div>
              <div className="at-copy">
                <p className="at-kicker">{t('sh.cartNo', { n: localDigits(String(GAMES.findIndex((g) => g.id === slide) + 1).padStart(2, '0'), lang) })}</p>
                <p className="at-name">{title(slide)}</p>
                <p className="at-text">{t(`g.${slide}.blurb`)}</p>
                <p className="at-hi">{bestOf(board, slide) ? t('sh.hi', { n: fmt(bestOf(board, slide)) }) : t('sh.noHi')}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="attract-actions">
        {slides[idx] !== 'title' && slides[idx] !== 'scores' ? (
          <button type="button" className="btn btn-accent btn-sm" onClick={() => onPlay(slide === 'season' ? 'kite-fight' : slide)}>
            <PlayIcon size={15} weight="fill" aria-hidden="true" />
            {t('sh.playThis', { title: title(slide === 'season' ? 'kite-fight' : slide) })}
          </button>
        ) : (
          <button type="button" className="btn btn-accent btn-sm" onClick={onRandom}>
            <ShuffleIcon size={15} weight="bold" aria-hidden="true" />
            {t('sec.random')}
          </button>
        )}
        <div className="attract-nav">
          <button type="button" className="attract-pause" onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? t('sh.resumeShow') : t('sh.pauseShow')}>
            {paused ? <PlayIcon size={13} weight="fill" aria-hidden="true" /> : <PauseIcon size={13} weight="fill" aria-hidden="true" />}
          </button>
          <button type="button" className="attract-step" onClick={() => setI((v) => (v - 1 + n) % n)} aria-label={t('sh.prev')}>
            <CaretLeftIcon size={14} weight="bold" aria-hidden="true" />
          </button>
          <span className="attract-count" aria-live={paused || hold ? 'polite' : 'off'}>
            {t('sh.slide', { n: localDigits(idx + 1, lang), m: localDigits(n, lang) })}
          </span>
          <button type="button" className="attract-step" onClick={() => setI((v) => (v + 1) % n)} aria-label={t('sh.next')}>
            <CaretRightIcon size={14} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
