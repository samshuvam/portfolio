import { useCallback, useEffect, useRef, useState } from 'react';
import { CommandIcon, MapPinIcon, AirplaneInFlightIcon, SunHorizonIcon } from '@phosphor-icons/react';
import SkyCanvas from './SkyCanvas';
import { Term } from '../ui/Term';
import { MdxArrow, MdxCharText } from '../ui/MdxButton';
import { profile } from '../../data/profile';
import { useWorld, useNow, formatNptClock, daysBetween } from '../../lib/world';
import { useWeather } from '../../lib/weather';
import { setState, useStore } from '../../lib/store';
import { gsap, SplitText, reducedMotion, scrollToTarget } from '../../lib/motion';
import { useSeason } from '../ThemeSync';
import { useT, useLocalize, localDigits, rich } from '../../i18n';
import dict from '../../i18n/ui/core';
import heroDict from '../../i18n/ui/hero';
import seasonOverlay from '../../i18n/content/seasons';
import festivalOverlay from '../../i18n/content/festivals';
import './hero.css';

// The first screen: a painting of the sky over Lalitpur right now (sun, moon,
// stars, weather, the Himalaya, Dashain kites), the name in two lines with
// the page's A350 climbing between them (PlaneLayer measures the lines), a
// live greeting, the festival of the day and a live panel.

const greetingFor = (hour) => (hour >= 4 && hour < 12 ? 'morning' : hour < 17 && hour >= 12 ? 'afternoon' : hour >= 17 && hour < 21 ? 'evening' : 'night');

// Dashain, day by day, from its dates in src/data/festivals.js: Ghatasthapana
// is day 1, Phulpati day 7, Maha Ashtami day 8, Vijaya Dashami the peak and
// Kojagrat Purnima the last day. The tika sait (10:26) is the Nepal Panchanga
// Nirnayak Samiti's auspicious time for 2083.
const TIKA_SAIT = 10 * 60 + 26;
function dashainLine(f, npt, t) {
  const n = daysBetween(f.start, npt.iso) + 1;
  const total = daysBetween(f.start, f.end) + 1;
  const toTika = daysBetween(npt.iso, f.peak);
  let detail = null;
  if (toTika === 0) {
    const mins = TIKA_SAIT - (npt.hour * 60 + npt.minute);
    if (mins > 0) detail = t('dashain.saitIn', { h: localDigits(Math.floor(mins / 60)), m: localDigits(mins % 60) });
    else detail = mins > -20 ? t('dashain.saitNow') : t('dashain.saitDone');
    return { title: t('dashain.tikaToday'), detail, n, total, tika: n - 1 };
  }
  const named = { 1: 'ghatasthapana', 7: 'phulpati', 8: 'ashtami' }[n] || (npt.iso === f.end ? 'kojagrat' : null);
  if (named) detail = t(`dashain.${named}`);
  else if (toTika === 1) detail = t('dashain.tikaTomorrow');
  else if (toTika > 1) detail = t('dashain.tikaIn', { n: localDigits(toTika) });
  return { title: t('dashain.day', { n: localDigits(n), total: localDigits(total) }), detail, n, total, tika: n - 1 + toTika };
}

function FestivalChip({ world, t, tc, lf }) {
  const active = world.festivals.active;
  if (world.festivals.isBirthday) return <p className="hero-chip hero-reveal">{tc('hero.birthday')}</p>;
  if (active?.id === 'dashain') {
    const line = dashainLine(active, world.npt, t);
    return (
      <p className="hero-chip hero-chip-dashain hero-reveal">
        <span className="hero-chip-kite" aria-hidden="true" />
        <span>
          <Term id="dashain">{line.title}</Term>
          {line.detail && <span className="hero-chip-detail">{line.detail}</span>}
        </span>
        <span className="hero-chip-days" aria-hidden="true">
          {Array.from({ length: line.total }, (_, i) => (
            <i key={i} className={i < line.n ? 'is-past' : i === line.tika ? 'is-tika' : ''} />
          ))}
        </span>
      </p>
    );
  }
  if (active) {
    const f = lf(active);
    return (
      <p className="hero-chip hero-reveal">
        <span className="font-deva">{f.np}</span> {tc('hero.festivalOn', { name: f.name })}
        <span className="hero-chip-detail">{f.peakLabel}</span>
      </p>
    );
  }
  const next = world.festivals.upcoming.find((f) => f.id !== 'birthday' && f.days > 0 && f.days <= 21);
  const winterOn = Boolean(world.season?.scene?.winter) || world.season?.id === 'hemanta' || world.season?.id === 'shishir';
  if (winterOn) {
    const f = next ? lf(next) : null;
    return (
      <p className="hero-chip hero-chip-winter hero-reveal">
        <span className="hero-winter-dot" aria-hidden="true" />
        <span>
          WINTER {localDigits(world.bs.year)} BS · LALITPUR FROST &amp; JKR FOG
          {f && (
            <span className="hero-chip-detail">
              {next.days === 1 ? t('festivalTomorrow', { name: f.name }) : t('festivalIn', { name: f.name, n: localDigits(next.days) })}
            </span>
          )}
        </span>
      </p>
    );
  }
  if (!next) return null;
  const f = lf(next);
  return <p className="hero-chip hero-chip-soft hero-reveal">{next.days === 1 ? t('festivalTomorrow', { name: f.name }) : t('festivalIn', { name: f.name, n: localDigits(next.days) })}</p>;
}

// The clock ticks every second; keep that re-render inside this one line.
function LiveClock() {
  const now = useNow();
  return (
    <Term id="npt">
      <span className="hero-clock">{localDigits(formatNptClock(now))}</span> NPT
    </Term>
  );
}

function Magnetic({ children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || window.matchMedia?.('(pointer: coarse)').matches) return undefined;
    const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
    const y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
    const move = (e) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - (r.left + r.width / 2)) * 0.22);
      y((e.clientY - (r.top + r.height / 2)) * 0.3);
    };
    const leave = () => {
      x(0);
      y(0);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      gsap.killTweensOf(el);
    };
  }, []);
  return (
    <span ref={ref} className="hero-magnet">
      {children}
    </span>
  );
}

export default function Hero() {
  const tc = useT(dict);
  const t = useT(heroDict);
  const ls = useLocalize(seasonOverlay);
  const lf = useLocalize(festivalOverlay);
  const root = useRef(null);
  const [tone, setTone] = useState('dark');
  const onTone = useCallback((next) => setTone(next), []);
  const loaded = useStore((s) => s.loaded);
  const world = useWorld();
  const weather = useWeather();
  const season = ls(useSeason());
  const kites = world.festivals.active?.mode === 'kites';
  const sunTime = world.isDaylight && world.date < world.times.sunset ? t('sunset', { time: localDigits(formatNptClock(world.times.sunset)) }) : t('sunrise', { time: localDigits(formatNptClock(new Date(world.times.sunrise.getTime() + (world.date > world.times.sunrise ? 86400000 : 0)))) });

  useEffect(() => {
    if (!loaded) return undefined;
    let safety = 0;
    const ctx = gsap.context(() => {
      if (reducedMotion()) return;
      const split = new SplitText('.hero-line-text', { type: 'chars', charsClass: 'hero-char' });
      const intro = gsap.timeline({ defaults: { ease: 'power4.out' } });
      intro
        .from(split.chars, { yPercent: 110, rotate: 6, duration: 0.75, stagger: 0.028 }, 0.1)
        .from('.hero-reveal', { y: 18, autoAlpha: 0, duration: 0.6, stagger: 0.06, ease: 'power3.out' }, 0.3);
      // Whatever happens to the ticker, the name is never left hidden.
      safety = window.setTimeout(() => intro.progress(1), 2600);

      const st = { trigger: root.current, start: 'top top', end: 'bottom top', scrub: 0.6 };
      gsap.to('.hero-line-1', { xPercent: -9, ease: 'none', scrollTrigger: st });
      gsap.to('.hero-line-2', { xPercent: 8, ease: 'none', scrollTrigger: { ...st } });
      gsap.to('.hero-scripts', { xPercent: 14, autoAlpha: 0, ease: 'none', scrollTrigger: { ...st, end: '45% top' } });
      gsap.to('.hero-bottom', { y: -70, autoAlpha: 0.15, ease: 'none', scrollTrigger: { ...st, end: '70% top' } });
      gsap.to('.sky-canvas', { yPercent: 12, ease: 'none', scrollTrigger: { ...st } });
    }, root);
    return () => {
      clearTimeout(safety);
      ctx.revert();
    };
  }, [loaded]);

  return (
    <section id="top" ref={root} className="hero" data-sky={tone} aria-label={tc('hero.label')}>
      <SkyCanvas onTone={onTone} />
      <div className="hero-fade" aria-hidden="true" />

      <div className="wrap hero-inner">
        <div className="hero-top">
          <p className="hero-greet hero-reveal">
            <Term id="pranam" className="font-deva">
              प्रणाम
            </Term>
            <span aria-hidden="true">/</span>
            <Term id="namaste" className="font-deva">
              नमस्ते
            </Term>
            <span aria-hidden="true">/</span>
            <span>hello.</span>
            <span className="hero-greet-live">{t(`greet.${greetingFor(world.npt.hour)}`)}</span>
          </p>
          <FestivalChip world={world} t={t} tc={tc} lf={lf} />
        </div>

        <div className="hero-title">
          <h1 className="hero-name" aria-label={profile.name}>
            <span className="hero-line hero-line-1" aria-hidden="true">
              <span className="hero-line-text">Shuvam</span>
            </span>
            <span className="hero-line hero-line-2" aria-hidden="true">
              <span className="hero-line-text">Singh.</span>
            </span>
          </h1>
          <p className="hero-scripts hero-reveal" title={t('scripts')}>
            <span className="font-deva" lang="ne">
              शुभम् सिंह
            </span>
            <span aria-hidden="true" className="hero-scripts-dot" />
            <span className="hero-tirhuta" title={tc('hero.tirhutaTitle')}>
              <Term id="tirhuta">{profile.tirhuta}</Term>
            </span>
          </p>
        </div>

        <div className="hero-bottom">
          <div className="hero-copy">
            <p className="hero-sub hero-reveal">
              {rich(tc('hero.sub'), { remembers: <Term id="continual-learning">{tc('hero.remembers')}</Term>, thinks: <Term id="4d-trajectory">{tc('hero.thinks')}</Term> })}
            </p>
            <div className="hero-ctas hero-reveal">
              <Magnetic>
                <a
                  data-btn-hover=""
                  className="btn btn-accent mdx-hover-target"
                  href="#work"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToTarget('#work');
                  }}
                >
                  <MdxCharText text={tc('hero.seeWork')} />
                  <MdxArrow size={18} />
                </a>
              </Magnetic>
              <Magnetic>
                <a
                  data-btn-hover=""
                  className="btn btn-ghost hero-ghost mdx-hover-target"
                  href="#hangar"
                  aria-label={t('hangarLabel')}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToTarget('#hangar');
                  }}
                >
                  <AirplaneInFlightIcon size={18} aria-hidden="true" />
                  <MdxCharText text={t('hangar')} />
                </a>
              </Magnetic>
              <button
                type="button"
                data-btn-hover=""
                className="btn btn-ghost hero-ghost hero-ask mdx-hover-target"
                onClick={() => window.dispatchEvent(new CustomEvent('ss-replay-takeoff'))}
                title="Replay Janakpur Super-Fog ILS CAT IIIB Auto-Takeoff"
              >
                <AirplaneInFlightIcon size={17} aria-hidden="true" />
                <MdxCharText text="CAT IIIB Takeoff" />
              </button>
              <button
                type="button"
                data-btn-hover=""
                className="btn btn-ghost hero-ghost hero-ask mdx-hover-target"
                onClick={() => setState({ palette: true })}
              >
                <CommandIcon size={17} aria-hidden="true" />
                <MdxCharText text={tc('hero.ask')} />
              </button>
            </div>
          </div>

          <aside className="hero-live hero-reveal" aria-label={tc('hero.live')}>
            <p className="hero-live-head">
              <span className="hero-live-dot" aria-hidden="true" />
              {t('live')}
              <span className="hero-live-place">
                <MapPinIcon size={13} weight="fill" aria-hidden="true" /> {tc('hero.place')}
              </span>
            </p>
            <dl className="hero-live-grid">
              <div>
                <dt>{t('now')}</dt>
                <dd>
                  <LiveClock />
                </dd>
              </div>
              <div>
                <dt>{t('sky')}</dt>
                <dd>
                  {weather ? tc('hero.weather', { temp: localDigits(weather.temp), label: tc(`wx.${weather.kind}`) }) : tc('hero.checking')}
                  <span className="hero-live-sun">
                    <SunHorizonIcon size={14} aria-hidden="true" /> {sunTime}
                  </span>
                </dd>
              </div>
              <div>
                <dt>{t('calendar')}</dt>
                <dd>
                  <Term id="bikram-sambat">
                    <span className="font-deva hero-bs">{world.bs.np}</span>
                  </Term>
                  <span className="hero-live-sun">
                    <Term id="ritu">{tc('hero.ritu', { name: season.name, english: season.english.toLowerCase(), np: season.np })}</Term>
                  </span>
                </dd>
              </div>
            </dl>
            {kites && <p className="hero-live-hint">{t('kitesHint')}</p>}
            {!kites && (Boolean(world.season?.scene?.winter) || world.season?.id === 'hemanta' || world.season?.id === 'shishir') && (
              <p className="hero-live-hint">❄ Move cursor through the snowfall · click sky for a gust</p>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
