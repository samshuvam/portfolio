import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CircleHalfIcon, CommandIcon, MoonIcon, SpeakerHighIcon, SpeakerSlashIcon, SunIcon, XIcon } from '@phosphor-icons/react';
import { waypoints } from '../../data/waypoints';
import { profile } from '../../data/profile';
import { setState, useStore } from '../../lib/store';
import { useNow, useWorld, formatNptClock } from '../../lib/world';
import { useWeather } from '../../lib/weather';
import { ScrollTrigger, scrollToTarget, lockScroll, reducedMotion } from '../../lib/motion';
import { findEgg } from '../../lib/eggs';
import { sound } from '../../lib/sound';
import LangSwitch from './LangSwitch';
import Appearance from './Appearance';
import { useT, useLocalize, useLang, localDigits } from '../../i18n';
import dict from '../../i18n/ui/core';
import chrome from '../../i18n/ui/chrome';
import overlay from '../../i18n/content/waypoints';
import festivalOverlay from '../../i18n/content/festivals';
import { appearanceLabels } from '../../lib/appearance';
import { PHASES, phaseFor } from './flightPhases';
import { useActiveWaypoint, onFlightProgress } from '../ui/flightTracker';
import { useFestival } from '../ThemeSync';
import './nav.css';

const links = waypoints.filter((w) => w.nav);
const order = new Map(waypoints.map((w, i) => [w.id, i]));
const pad = (n) => String(n).padStart(2, '0');

export default function Nav() {
  const t = useT(dict);
  const tc = useT(chrome);
  const lang = useLang();
  const loc = useLocalize(overlay);
  const active = useActiveWaypoint();
  const [hidden, setHidden] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const appearanceLabel = (appearanceLabels[lang] || appearanceLabels.en).title;
  const themePref = useStore((s) => s.themePref);
  const yap = useStore((s) => s.yap);
  const soundOn = useStore((s) => s.sound);
  const menu = useStore((s) => s.menu);
  const now = useNow();
  const pill = useRef(null);
  const progress = useRef(null);
  const sheetRef = useRef(null);
  const menuButton = useRef(null);

  // Hide while reading downward, return on any upward scroll.
  useEffect(() => {
    const st = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        const next = self.direction === 1 && self.scroll() > window.innerHeight * 0.6;
        setHidden((prev) => (prev === next ? prev : next));
      },
    });
    return () => st.kill();
  }, []);

  // Reading progress along the bottom edge of the pill.
  useEffect(
    () =>
      onFlightProgress((p) => {
        if (progress.current) progress.current.style.transform = `scaleX(${p})`;
      }),
    [],
  );

  // The nav link for the current stretch of the flight: the last nav link at
  // or before the active waypoint (none while still at the top).
  const activeIndex = order.get(active) ?? 0;
  const activeLink = links.reduce((acc, l) => (order.get(l.id) <= activeIndex ? l.id : acc), null);

  // Slide the highlight under the active link.
  useLayoutEffect(() => {
    const el = pill.current;
    if (!el) return undefined;
    const place = () => {
      const link = activeLink && el.querySelector(`a[href="#${activeLink}"]`);
      if (!link || !link.offsetWidth) {
        el.style.setProperty('--ind-o', '0');
        return;
      }
      el.style.setProperty('--ind-x', `${link.offsetLeft}px`);
      el.style.setProperty('--ind-w', `${link.offsetWidth}px`);
      el.style.setProperty('--ind-o', '1');
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeLink, lang]);

  useEffect(() => {
    lockScroll(menu, 'menu');
    if (!menu) return () => lockScroll(false, 'menu');
    const focusTimer = setTimeout(() => sheetRef.current?.querySelector('a[aria-current], a')?.focus({ preventScroll: true }), 60);
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setState({ menu: false });
      menuButton.current?.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKey);
      lockScroll(false, 'menu');
    };
  }, [menu]);

  const go = (id) => (e) => {
    e.preventDefault();
    setState({ menu: false });
    lockScroll(false, 'menu');
    sound.click();
    scrollToTarget(`#${id}`, reducedMotion() ? { duration: 0 } : undefined);
  };

  const setYap = (next) => {
    if (next === yap) return;
    setState({ yap: next });
    if (next) findEgg('yap');
    sound.click();
  };
  const toggleSound = () => {
    setState({ sound: !soundOn });
    if (!soundOn) setTimeout(() => sound.bowl(1.5), 30);
  };

  const ThemeIcon = themePref === 'day' ? SunIcon : themePref === 'night' ? MoonIcon : CircleHalfIcon;
  const clock = localDigits(formatNptClock(now), lang);

  return (
    <>
      <header className={`nav ${hidden && !menu ? 'is-hidden' : ''} ${menu ? 'is-menu' : ''}`}>
        <a href="#top" className="nav-logo" onClick={go('top')} aria-label={t('nav.logo')} title={profile.name}>
          <span className="font-tirhuta" aria-hidden="true">
            {'\u{114AC}\u{114B3}'}
          </span>
        </a>

        <nav ref={pill} className="nav-pill" aria-label={t('nav.sections')}>
          <span className="nav-pill-ind" aria-hidden="true" />
          {links.map((l) => (
            <a key={l.id} href={`#${l.id}`} onClick={go(l.id)} aria-current={activeLink === l.id ? 'true' : undefined}>
              {loc(l).label}
            </a>
          ))}
          <span className="nav-progress" aria-hidden="true">
            <i ref={progress} />
          </span>
        </nav>

        <div className="nav-tools">
          <LangSwitch />
          <span className="nav-clock" title={t('nav.clockTitle')}>
            <i aria-hidden="true" />
            {clock} <span>NPT</span>
          </span>
          <div className="nav-yap" role="group" aria-label={t('nav.yapGroup')}>
            <button type="button" aria-pressed={!yap} onClick={() => setYap(false)}>
              {t('nav.tldr')}
            </button>
            <button type="button" aria-pressed={yap} onClick={() => setYap(true)}>
              {t('nav.yap')}
            </button>
          </div>
          <button type="button" className="icon-btn" onClick={() => setAppearanceOpen(true)} aria-label={appearanceLabel} aria-haspopup="dialog" title={appearanceLabel}>
            <ThemeIcon size={17} weight="bold" />
          </button>
          <button type="button" className="icon-btn nav-sound-btn nav-hide-sm" aria-pressed={soundOn} aria-label={soundOn ? t('nav.mute') : t('nav.unmute')} title={soundOn ? t('nav.mute') : t('nav.unmute')} onClick={toggleSound}>
            <SoundWaveIcon active={soundOn} />
          </button>
          <button type="button" className="nav-k nav-hide-sm" onClick={() => setState({ palette: true })} aria-label={t('nav.palette')} title={t('nav.palette')}>
            <CommandIcon size={15} weight="bold" />K
          </button>
          <button ref={menuButton} type="button" className="nav-menu-btn" onClick={() => setState({ menu: !menu })} aria-expanded={menu} aria-controls="nav-sheet" aria-label={menu ? t('nav.close') : t('nav.open')}>
            <span className="nav-burger" aria-hidden="true">
              <i />
              <i />
            </span>
          </button>
        </div>
      </header>

      <Sheet
        sheetRef={sheetRef}
        open={menu}
        active={active}
        go={go}
        t={t}
        tc={tc}
        lang={lang}
        loc={loc}
        clock={clock}
        yap={yap}
        setYap={setYap}
        soundOn={soundOn}
        toggleSound={toggleSound}
        appearanceLabel={appearanceLabel}
        openAppearance={() => {
          setState({ menu: false });
          setAppearanceOpen(true);
        }}
      />
      <Appearance open={appearanceOpen} onClose={() => setAppearanceOpen(false)} />
    </>
  );
}

// Full-screen flight plan: every waypoint grouped by phase, plus live Nepal
// details and the tools that do not fit in the bar on small screens.
function Sheet({ sheetRef, open, active, go, t, tc, lang, loc, clock, yap, setYap, soundOn, toggleSound, appearanceLabel, openAppearance }) {
  const world = useWorld();
  const weather = useWeather();
  const festival = useFestival();
  const festivalLoc = useLocalize(festivalOverlay);
  const festivalData = festival && (festival.id === 'birthday' ? world.festivals.upcoming.find((f) => f.id === 'birthday') : world.festivals.upcoming.find((f) => f.id === festival.id) || world.festivals.active);
  const festivalName = festivalData ? festivalLoc(festivalData).name : null;
  const activePhase = phaseFor(active).n;
  let count = 0;

  return (
    <div id="nav-sheet" ref={sheetRef} className={`nav-sheet ${open ? 'is-open' : ''}`} role="dialog" aria-modal={open ? 'true' : undefined} aria-label={tc('sheet.title')} aria-hidden={!open} inert={!open} data-lenis-prevent>
      <div className="nav-sheet-inner">
        <aside className="nav-sheet-side">
          <p className="t-label">{tc('sheet.title')} · SUV-1478</p>
          <p className="nav-sheet-clock">
            {clock} <span>NPT</span>
          </p>
          <p className="nav-sheet-live">
            <i aria-hidden="true" />
            {tc('sheet.live')}
            {weather && ` · ${t('hero.weather', { temp: localDigits(weather.temp, lang), label: t(`wx.${weather.kind}`) })}`}
          </p>
          {festivalName && <p className="nav-sheet-fest">{tc('sheet.festival', { name: festivalName })}</p>}
          <p className="nav-sheet-dest">{tc('fm.dest')}</p>
        </aside>

        <nav className="nav-sheet-plan" aria-label={t('nav.all')}>
          {PHASES.map((phase) => (
            <section key={phase.n} className="nav-sheet-phase" data-now={phase.n === activePhase ? '' : undefined}>
              <h3>
                <span>{localDigits(pad(phase.n), lang)}</span>
                {tc(`phase.${phase.n}`)}
              </h3>
              <ul>
                {waypoints
                  .filter((w) => phaseFor(w.id).n === phase.n)
                  .map((w) => {
                    const i = order.get(w.id);
                    const delay = open ? `${0.12 + 0.025 * count++}s` : '0s';
                    return (
                      <li key={w.id} style={{ transitionDelay: delay }}>
                        <a href={`#${w.id}`} onClick={go(w.id)} aria-current={active === w.id ? 'location' : undefined}>
                          <span className="t-mono">
                            {localDigits(pad(i + 1), lang)} {w.code}
                          </span>
                          <b>{loc(w).label}</b>
                        </a>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </nav>

        <div className="nav-sheet-tools">
          <LangSwitch variant="sheet" />
          <div className="nav-yap" role="group" aria-label={tc('sheet.talk')}>
            <button type="button" aria-pressed={!yap} onClick={() => setYap(false)}>
              {t('nav.tldr')}
            </button>
            <button type="button" aria-pressed={yap} onClick={() => setYap(true)}>
              {t('nav.yap')}
            </button>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setState({ palette: true, menu: false })}>
            <CommandIcon size={15} /> {t('nav.askSearch')}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" aria-pressed={soundOn} onClick={toggleSound}>
            {soundOn ? <SpeakerHighIcon size={15} /> : <SpeakerSlashIcon size={15} />} {soundOn ? t('nav.soundOn') : t('nav.soundOff')}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" aria-haspopup="dialog" onClick={openAppearance}>
            <CircleHalfIcon size={15} /> {appearanceLabel}
          </button>
          <button type="button" className="icon-btn nav-sheet-close" onClick={() => setState({ menu: false })} aria-label={t('nav.close')}>
            <XIcon size={18} weight="bold" />
          </button>
        </div>
      </div>
    </div>
  );
}

// MDX-inspired live sine-wave audio polyline (sound-wave.Bk67aFaV.js).
function SoundWaveIcon({ active }) {
  const polyRef = useRef(null);

  useEffect(() => {
    const poly = polyRef.current;
    if (!poly) return undefined;
    const width = 22;
    const height = 14;
    const centerY = height / 2;
    const pointsCount = 24;

    if (!active || reducedMotion()) {
      const flat = Array.from({ length: pointsCount }, (_, i) => {
        const x = (i / (pointsCount - 1)) * width;
        return `${x.toFixed(1)},${centerY.toFixed(1)}`;
      }).join(' ');
      poly.setAttribute('points', flat);
      return undefined;
    }

    let raf = 0;
    let phase = 0;
    const tick = () => {
      phase += 0.14;
      const pts = [];
      for (let i = 0; i < pointsCount; i++) {
        const t = i / (pointsCount - 1);
        const x = t * width;
        // Envelope tapers at both ends so the wave stays anchored inside the pill
        const env = Math.sin(t * Math.PI);
        const y = centerY + Math.sin(t * Math.PI * 2.6 + phase) * 4.4 * env;
        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
      poly.setAttribute('points', pts.join(' '));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  return (
    <svg className="nav-sound-wave" width="22" height="14" viewBox="0 0 22 14" aria-hidden="true">
      <polyline
        ref={polyRef}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points="0,7 22,7"
      />
    </svg>
  );
}
