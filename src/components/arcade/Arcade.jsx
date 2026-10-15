import { Component, Suspense, lazy, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowClockwiseIcon, ArrowUpRightIcon, CheckIcon, EjectIcon, SparkleIcon, TrophyIcon, WindIcon, XIcon } from '@phosphor-icons/react';
import { GAMES } from './registry';
import CartArt from './CartArt';
import Attract from './Attract';
import { colorVars } from './cartColors';
import { addRun, bestOf, readBoard, readPlayed, writePlayed } from './scores';
import { sfx } from './sfx';
import dict from '../../i18n/ui/arcade';
import projectsOverlay from '../../i18n/content/projects';
import { localDigits, useLang, useLocalize, useT } from '../../i18n';
import { projects } from '../../data/projects';
import { setState, useStore } from '../../lib/store';
import { findEgg } from '../../lib/eggs';
import { useWorld, formatNptClock } from '../../lib/world';
import { useWeather } from '../../lib/weather';
import { gsap, reducedMotion, scrollToTarget } from '../../lib/motion';
import Yap from '../ui/Yap';
import './arcade.css';

// The arcade: a handheld console and a shelf of eight cartridges. Choosing a
// cartridge flies it into the slot, boots the screen and lazy-loads that
// game; only one runs at a time and it pauses whenever the console is off
// screen, the high-score card is open or a dialog covers it. With no
// cartridge in, the screen runs an attract mode. Scores stay on this device;
// playing all eight stamps the passport ('arcade'). During Dashain the kite
// fight is "in season" and starts with a bonus kite.

const PLAYED_AFTER = 8000; // ms of active play that counts as "played"
const SEASONAL = { dashain: 'kite-fight' };

// One React.lazy per game, created on first use. A failed load is dropped
// so "Try again" fetches it afresh.
const lazyCache = new Map();
function getLazy(id) {
  if (!lazyCache.has(id)) {
    const game = GAMES.find((g) => g.id === id);
    lazyCache.set(
      id,
      lazy(() =>
        game.load().catch((err) => {
          lazyCache.delete(id);
          throw err;
        }),
      ),
    );
  }
  return lazyCache.get(id);
}
const preload = (id) => {
  GAMES.find((g) => g.id === id)
    ?.load()
    .catch(() => {});
};

const GameSlot = memo(function GameSlot({ id, active, onScore, onOver, onEgg, festive }) {
  const Game = getLazy(id);
  return <Game active={active} onScore={onScore} onOver={onOver} onEgg={onEgg} festive={festive} />;
});

class LoadBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    if (import.meta.env.DEV) console.warn('[arcade] cartridge failed', err);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="arcade-msg" role="alert">
        <p>{this.props.failText}</p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={this.props.onRetry}>
          <ArrowClockwiseIcon size={16} weight="bold" aria-hidden="true" />
          {this.props.retryText}
        </button>
      </div>
    );
  }
}

export default function Arcade() {
  const t = useT(dict);
  const lang = useLang();
  const loc = useLocalize(projectsOverlay);
  const world = useWorld();
  const weather = useWeather();
  const [current, setCurrent] = useState(null);
  const [retry, setRetry] = useState(0);
  const [board, setBoard] = useState(readBoard);
  const [played, setPlayed] = useState(readPlayed);
  const [inView, setInView] = useState(false);
  const [scoresOpen, setScoresOpen] = useState(false);
  const [boot, setBoot] = useState(0);
  const [record, setRecord] = useState(null);
  const [runBest, setRunBest] = useState(0);
  const boardRef = useRef(board);
  boardRef.current = board;
  const playedRef = useRef(played);
  const rootRef = useRef(null);
  const consoleRef = useRef(null);
  const screenRef = useRef(null);
  const slotRef = useRef(null);
  const cartBtns = useRef(new Map());

  const dialogOpen = useStore((s) => !!s.project || s.palette || s.passport || s.lightbox !== null);
  const active = !!current && inView && !dialogOpen && !scoresOpen;

  const festival = world.festivals.active?.id || null;
  const seasonGame = SEASONAL[festival] || null;
  const bsYear = world.bs?.year;
  const wind = weather?.wind ?? null;

  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), []);

  // The console counts as in view when a fifth of it shows.
  useEffect(() => {
    const el = consoleRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Cartridges slide onto the shelf and the console rises the first time
  // the arcade scrolls into view. Both finish well under a second.
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('.cart', {
        y: 28,
        rotateX: -18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.045,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: '.arcade-shelf', start: 'top 88%', once: true },
      });
      gsap.from('.cab', {
        y: 40,
        scale: 0.97,
        opacity: 0,
        duration: 0.8,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: '.cab', start: 'top 90%', once: true },
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const markPlayed = useCallback((id) => {
    if (playedRef.current.includes(id)) return;
    const next = [...playedRef.current, id];
    playedRef.current = next;
    setPlayed(next);
    writePlayed(next);
    if (GAMES.every((g) => next.includes(g.id))) findEgg('arcade');
  }, []);

  // A game counts as played after a few seconds of active play, even if it
  // never reports a score.
  useEffect(() => {
    if (!current || !active) return undefined;
    const id = setTimeout(() => markPlayed(current), PLAYED_AFTER);
    return () => clearTimeout(id);
  }, [current, active, markPlayed]);

  useEffect(() => {
    if (!record) return undefined;
    const id = setTimeout(() => setRecord(null), 5200);
    return () => clearTimeout(id);
  }, [record]);

  // Stable callbacks per game, so the memoised game never re-renders when a
  // score update re-renders the shelf.
  const callbacks = useMemo(() => {
    if (!current) return {};
    const id = current;
    const onScore = (n) => {
      const v = Math.floor(Number(n));
      if (!Number.isFinite(v)) return;
      if (v > 0) markPlayed(id);
      setRunBest((b) => (v > b ? v : b));
    };
    const onOver = (n) => {
      const v = Math.floor(Number(n));
      if (!Number.isFinite(v) || v <= 0) return;
      markPlayed(id);
      const before = bestOf(boardRef.current, id);
      const { board: next, rank } = addRun(boardRef.current, id, v);
      boardRef.current = next;
      setBoard(next);
      if (rank) {
        setRecord({ id, rank, score: v, kind: rank === 1 ? (before > 0 ? 'top' : 'first') : 'ranked', key: Date.now() });
        if (rank === 1) sfx.fanfare();
        else sfx.coin();
      }
    };
    return { onScore, onOver };
  }, [current, markPlayed]);
  const onEgg = useCallback((id) => findEgg(id), []);

  // Flies a copy of the cartridge from the shelf into the console slot.
  const flyCart = (id) => {
    if (reducedMotion()) return;
    const from = cartBtns.current.get(id)?.closest('.cart')?.querySelector('.cart-face');
    const slot = slotRef.current;
    if (!from || !slot) return;
    const a = from.getBoundingClientRect();
    const b = slot.getBoundingClientRect();
    if (b.top < 0 || b.bottom > window.innerHeight || a.bottom < 0 || a.top > window.innerHeight) return;
    const ghost = from.cloneNode(true);
    ghost.classList.add('cart-ghost');
    ghost.removeAttribute('id');
    ghost.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
    Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    document.body.appendChild(ghost);
    const scale = Math.min(1, (b.width * 0.9) / a.width);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top - a.height * scale * 0.55 - a.top - (a.height * (1 - scale)) / 2;
    gsap
      .timeline({ onComplete: () => ghost.remove() })
      .to(ghost, { x: dx, y: dy, scale, rotate: 0, duration: 0.5, ease: 'power3.inOut' })
      .to(ghost, { y: dy + a.height * scale * 0.5, opacity: 0, duration: 0.22, ease: 'power2.in' });
  };

  const choose = (id) => {
    sfx.insert();
    setScoresOpen(false);
    // Focus the screen first: the game's start panel then takes focus when
    // it mounts (it only does so when focus is already inside the console).
    screenRef.current?.focus({ preventScroll: true });
    if (id !== current) {
      flyCart(id);
      setRetry(0);
      setRunBest(0);
      setRecord(null);
      setCurrent(id);
      setBoot((b) => b + 1);
    }
    requestAnimationFrame(() => {
      const r = consoleRef.current?.getBoundingClientRect();
      if (r && (r.top < 0 || r.top > window.innerHeight * 0.35)) scrollToTarget(consoleRef.current, { offset: -76, duration: 1 });
    });
  };

  const eject = () => {
    const id = current;
    sfx.eject();
    setCurrent(null);
    setRecord(null);
    requestAnimationFrame(() => cartBtns.current.get(id)?.focus({ preventScroll: true }));
  };

  const randomGame = () => {
    const fresh = GAMES.filter((g) => !played.includes(g.id) && g.id !== current);
    const pool = fresh.length ? fresh : GAMES.filter((g) => g.id !== current);
    choose(pool[Math.floor(Math.random() * pool.length)].id);
  };

  const fmt = (n) => localDigits(Number(n).toLocaleString('en-US'), lang);
  const title = (id) => t(`g.${id}.title`);
  const allPlayed = played.length >= GAMES.length;
  const savedBest = current ? bestOf(board, current) : 0;
  const curBest = Math.max(savedBest, runBest);

  // The marquee over the screen: festival, live wind, Nepal time and the
  // best score on this device.
  const topGame = GAMES.map((g) => ({ id: g.id, s: bestOf(board, g.id) }))
    .filter((g) => g.s > 0)
    .sort((a, b) => b.s - a.s)[0];
  const marquee = [
    seasonGame ? t('sh.mqSeason', { y: localDigits(bsYear, lang), title: title(seasonGame) }) : null,
    wind == null ? null : t('sh.mqWind', { n: localDigits(Math.round(wind), lang) }),
    t('sh.mqTime', { t: localDigits(formatNptClock(world.date), lang) }),
    topGame ? t('sh.mqHi', { title: title(topGame.id), n: fmt(topGame.s) }) : t('sh.mqNoHi'),
    t('sh.mqPlayed', { n: localDigits(played.length, lang), m: localDigits(GAMES.length, lang) }),
  ].filter(Boolean);

  return (
    <section id="arcade" ref={rootRef} className="section arcade" aria-labelledby="arcade-title" data-season={festival || undefined}>
      <div className="wrap">
        <header className="sec-head">
          <p className="sec-kicker">
            <b>{t('sec.kicker')}</b>
            <span>{allPlayed ? t('sec.allPlayed') : t('sec.played', { n: localDigits(played.length, lang), m: localDigits(GAMES.length, lang) })}</span>
          </p>
          <h2 id="arcade-title" className="t-display">
            {t('sec.title')} <span className="light">{t('sec.titleLight')}</span>
          </h2>
          <p className="t-lede">{t('sec.lede')}</p>
          <Yap>{t('sec.yap')}</Yap>
        </header>

        <div className="arcade-grid">
          <div ref={consoleRef} className="arcade-console" role="region" aria-label={t('sec.stage')}>
            <div className="cab" data-on={active || undefined} data-game={current || undefined}>
              <div ref={slotRef} className="cab-slot" aria-hidden="true">
                {current && (
                  <span key={current} className="slot-cart" style={colorVars(current)}>
                    <span className="slot-cart-label">
                      <CartArt id={current} />
                    </span>
                  </span>
                )}
              </div>

              <div className="cab-head">
                <span className="cab-led" data-on={active || undefined} aria-hidden="true" />
                <span className="cab-brand" aria-hidden="true">
                  SUVMITH <i>{t('sh.cabin')}</i>
                </span>
                <span className="cab-now">
                  <span className="cab-title">{current ? title(current) : t('sec.insert')}</span>
                  {current && <span className="sr-only">, {active ? t('sec.on') : t('sec.paused')}</span>}
                </span>
                {current && (
                  <span className="cab-best">
                    <TrophyIcon size={14} weight="bold" aria-hidden="true" />
                    <span>
                      {t('sec.best')} {fmt(curBest)}
                    </span>
                  </span>
                )}
                {current && (
                  <button type="button" className="cab-eject" onClick={eject}>
                    <EjectIcon size={16} weight="bold" aria-hidden="true" />
                    <span>{t('sec.eject')}</span>
                  </button>
                )}
              </div>

              <div className="cab-marquee" data-run={(inView && !reducedMotion()) || undefined} aria-hidden="true">
                <div className="cab-marquee-track">
                  {[0, 1].map((copy) => (
                    <span key={copy} className="cab-marquee-run">
                      {marquee.map((m, i) => (
                        <span key={i}>
                          {m}
                          <i />
                        </span>
                      ))}
                    </span>
                  ))}
                </div>
              </div>

              <div className="cab-bezel">
                <span className="cab-power" aria-hidden="true">
                  <i data-on={!!current || undefined} />
                  {t('sh.power')}
                </span>
                <div
                  ref={screenRef}
                  className="arcade-screen"
                  tabIndex={-1}
                  data-empty={!current || undefined}
                  data-fit={current ? GAMES.find((g) => g.id === current)?.fit : undefined}
                >
                  {current ? (
                    <LoadBoundary key={`${current}:${retry}`} failText={t('sec.loadFail')} retryText={t('sec.retry')} onRetry={() => setRetry((r) => r + 1)}>
                      <Suspense
                        fallback={
                          <div className="arcade-msg" role="status">
                            <span className="arcade-spinner" aria-hidden="true" />
                            <p>{t('sec.loading')}</p>
                          </div>
                        }
                      >
                        <GameSlot id={current} active={active} onScore={callbacks.onScore} onOver={callbacks.onOver} onEgg={onEgg} festive={seasonGame === current ? festival : null} />
                      </Suspense>
                    </LoadBoundary>
                  ) : (
                    <Attract t={t} lang={lang} board={board} season={seasonGame ? festival : null} wind={wind} running={inView && !dialogOpen} onPlay={choose} onRandom={randomGame} />
                  )}

                  {current && boot > 0 && (
                    <div key={boot} className="scr-boot" aria-hidden="true" style={colorVars(current)}>
                      <span className="scr-boot-line" />
                      <span className="scr-boot-logo">SUVMITH</span>
                      <span className="scr-boot-game">{title(current)}</span>
                    </div>
                  )}

                  {record && record.id === current && (
                    <div key={record.key} className="scr-record" role="status">
                      <SparkleIcon size={16} weight="fill" aria-hidden="true" />
                      <span>{record.kind === 'top' ? t('sh.newTop') : record.kind === 'first' ? t('sh.firstRun') : t('sh.ranked', { n: localDigits(record.rank, lang) })}</span>
                      <b>{fmt(record.score)}</b>
                    </div>
                  )}

                  {scoresOpen && (
                    <Scores t={t} lang={lang} board={board} fmt={fmt} current={current} onClose={() => setScoresOpen(false)} />
                  )}
                </div>
              </div>

              <div className="cab-controls">
                <span className="cab-dpad" aria-hidden="true">
                  <i />
                </span>
                <span className="cab-pills">
                  <button type="button" className="cab-pill" aria-pressed={scoresOpen} onClick={() => (sfx.select(), setScoresOpen((v) => !v))}>
                    <span className="cab-pill-key" aria-hidden="true" />
                    {t('sh.scores')}
                  </button>
                  <button
                    type="button"
                    className="cab-pill"
                    onClick={() => {
                      if (scoresOpen) {
                        setScoresOpen(false);
                        screenRef.current?.focus({ preventScroll: true });
                      } else if (!current) randomGame();
                      else screenRef.current?.querySelector('[data-primary], .bx-root, .ag-root')?.focus({ preventScroll: true });
                    }}
                  >
                    <span className="cab-pill-key" aria-hidden="true" />
                    {t('sh.start')}
                  </button>
                </span>
                <span className="cab-ab" aria-hidden="true">
                  <i>B</i>
                  <i>A</i>
                </span>
                <span className="cab-grille" aria-hidden="true" />
              </div>
              <span className="cab-stripe" aria-hidden="true" />
              <span className="cab-reg" aria-hidden="true">
                SUV-1478
              </span>
            </div>
          </div>

          <div className="arcade-shelf-wrap">
            <div className="arcade-progress">
              <span className="t-label">{t('sec.shelf')}</span>
              <span className="arcade-dots" role="img" aria-label={t('sec.played', { n: localDigits(played.length, lang), m: localDigits(GAMES.length, lang) })}>
                {GAMES.map((g) => (
                  <i key={g.id} data-on={played.includes(g.id) || undefined} />
                ))}
              </span>
            </div>
            {seasonGame && (
              <button type="button" className="arcade-season" onClick={() => choose(seasonGame)} style={colorVars(seasonGame)}>
                <span className="arcade-season-art" aria-hidden="true">
                  <CartArt id={seasonGame} />
                </span>
                <span className="arcade-season-copy">
                  <b>{t('sh.seasonKicker')}</b>
                  <span>{t('sh.seasonText')}</span>
                  <small>
                    <WindIcon size={13} weight="bold" aria-hidden="true" />
                    {wind == null ? t('sh.windChecking') : t('sh.windLive', { n: localDigits(Math.round(wind), lang) })}
                  </small>
                </span>
              </button>
            )}
            <ul className="arcade-shelf">
              {GAMES.map((g, i) => (
                <Cart
                  key={g.id}
                  g={g}
                  i={i}
                  t={t}
                  lang={lang}
                  fmt={fmt}
                  isCur={current === g.id}
                  isPlayed={played.includes(g.id)}
                  score={bestOf(board, g.id)}
                  inSeason={seasonGame === g.id}
                  project={g.project ? projectById.get(g.project) : null}
                  loc={loc}
                  btnRef={(el) => {
                    if (el) cartBtns.current.set(g.id, el);
                    else cartBtns.current.delete(g.id);
                  }}
                  onChoose={choose}
                />
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function Cart({ g, i, t, lang, fmt, isCur, isPlayed, score, inSeason, project, loc, btnRef, onChoose }) {
  const faceRef = useRef(null);
  const short = project ? loc(project)?.short || project.short : null;

  // A gentle tilt toward the pointer, like turning a cartridge in your hand.
  const onMove = (e) => {
    if (e.pointerType !== 'mouse' || reducedMotion()) return;
    const el = faceRef.current;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', `${(-y * 10).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(x * 12).toFixed(2)}deg`);
    el.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`);
  };
  const onLeave = () => {
    const el = faceRef.current;
    el?.style.removeProperty('--rx');
    el?.style.removeProperty('--ry');
    el?.style.removeProperty('--gx');
  };

  return (
    <li className="cart" data-active={isCur || undefined} data-season={inSeason || undefined} style={colorVars(g.id)} onPointerMove={onMove} onPointerLeave={onLeave}>
      <div ref={faceRef} className="cart-face" aria-hidden="true">
        <span className="cart-grip" />
        <span className="cart-label">
          <CartArt id={g.id} />
          <span className="cart-no">{localDigits(String(i + 1).padStart(2, '0'), lang)}</span>
          {isPlayed && (
            <span className="cart-played">
              <CheckIcon size={11} weight="bold" />
            </span>
          )}
          <span className="cart-sheen" />
        </span>
        <span className="cart-name">{t(`g.${g.id}.title`)}</span>
        {inSeason && (
          <span className="cart-badge">
            <SparkleIcon size={11} weight="fill" />
            {t('sh.inSeason')}
          </span>
        )}
      </div>
      <h3 className="cart-title" data-motion-title="own">
        <button
          type="button"
          className="cart-play"
          ref={btnRef}
          aria-pressed={isCur}
          aria-describedby={`cart-blurb-${g.id}`}
          onClick={() => onChoose(g.id)}
          onPointerEnter={() => preload(g.id)}
          onFocus={() => preload(g.id)}
        >
          {t(`g.${g.id}.title`)}
          {inSeason && <span className="sr-only">, {t('sh.inSeason')}</span>}
        </button>
      </h3>
      {isCur && <span className="cart-now">{t('sec.playing')}</span>}
      <p id={`cart-blurb-${g.id}`} className="cart-blurb">
        {t(`g.${g.id}.blurb`)}
      </p>
      <div className="cart-foot">
        <span className="cart-best">
          <TrophyIcon size={14} weight="bold" aria-hidden="true" />
          {score ? (
            <span>
              <span className="sr-only">{t('sec.best')}: </span>
              {fmt(score)}
            </span>
          ) : (
            <span className="cart-muted">{t('sec.noBest')}</span>
          )}
        </span>
        {project ? (
          <button type="button" className="cart-proj" onClick={() => setState({ project: project.id })} aria-label={t('sec.caseStudy', { title: short })}>
            <span className="cart-proj-k">{t('sec.basedOn')}</span>
            <span className="cart-proj-v">{short}</span>
            <ArrowUpRightIcon size={13} weight="bold" aria-hidden="true" />
          </button>
        ) : (
          <span className="cart-fun">{t('sec.justForFun')}</span>
        )}
      </div>
    </li>
  );
}

// The hall of fame: the top five runs of every cartridge on this device.
function Scores({ t, lang, board, fmt, current, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el?.querySelector('button')?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    el?.addEventListener('keydown', onKey);
    return () => el?.removeEventListener('keydown', onKey);
  }, [onClose]);
  const order = current ? [GAMES.find((g) => g.id === current), ...GAMES.filter((g) => g.id !== current)] : GAMES;
  const dateFmt = (iso) => {
    if (!iso) return '';
    try {
      return localDigits(new Date(`${iso}T12:00:00`).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ne-NP', { day: 'numeric', month: 'short' }), lang);
    } catch {
      return iso;
    }
  };
  return (
    <div ref={ref} className="scr-scores" role="dialog" aria-modal="false" aria-labelledby="arcade-scores-title" data-lenis-prevent>
      <div className="scr-scores-head">
        <p id="arcade-scores-title" className="scr-scores-title">
          <TrophyIcon size={18} weight="duotone" aria-hidden="true" />
          {t('sh.scoresTitle')}
        </p>
        <button type="button" className="scr-close" onClick={onClose} aria-label={t('sh.close')}>
          <XIcon size={16} weight="bold" aria-hidden="true" />
        </button>
      </div>
      <p className="scr-scores-note">{t('sh.scoresNote')}</p>
      <ul className="scr-scores-list">
        {order.map((g) => {
          const list = board[g.id] || [];
          return (
            <li key={g.id} style={colorVars(g.id)} data-current={g.id === current || undefined}>
              <span className="scr-thumb" aria-hidden="true">
                <CartArt id={g.id} />
              </span>
              <span className="scr-game">{t(`g.${g.id}.title`)}</span>
              {list.length ? (
                <ol className="scr-runs">
                  {list.map((e, r) => (
                    <li key={`${e.s}-${r}`} data-top={r === 0 || undefined}>
                      <b>{fmt(e.s)}</b>
                      {e.at && <small>{dateFmt(e.at)}</small>}
                    </li>
                  ))}
                </ol>
              ) : (
                <span className="scr-none">{t('sec.noBest')}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
