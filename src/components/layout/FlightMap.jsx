import { useEffect, useRef, useState } from 'react';
import { waypoints } from '../../data/waypoints';
import { scrollToTarget, scrollState, reducedMotion } from '../../lib/motion';
import { useNow, formatNptClock24 } from '../../lib/world';
import { useLocalize, useLang, useT, localDigits } from '../../i18n';
import overlay from '../../i18n/content/waypoints';
import dict from '../../i18n/ui/chrome';
import { PHASES, phaseFor, flightProfile, formatAltitude } from './flightPhases';
import { useActiveWaypoint, onFlightProgress, stepWaypoint } from '../ui/flightTracker';
import './flightmap.css';

// The in-flight map: a compact instrument in the corner that follows the
// scroll (waypoint, altitude, ground speed), and opens into the full flight
// plan with all seven phases. [ and ] hop between waypoints from anywhere.

const pad = (n) => String(n).padStart(2, '0');
const typing = (el) => el?.closest?.('input, textarea, select, [contenteditable="true"], [role="application"]');

export default function FlightMap() {
  const t = useT(dict);
  const lang = useLang();
  const loc = useLocalize(overlay);
  const active = useActiveWaypoint();
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const toggle = useRef(null);
  const altRef = useRef(null);
  const altPanelRef = useRef(null);
  const gsRef = useRef(null);
  const flownRef = useRef(null);
  const fillRef = useRef(null);
  const planeRef = useRef(null);

  const index = Math.max(0, waypoints.findIndex((w) => w.id === active));
  const phase = phaseFor(active);
  const ground = t('fm.ground');

  // Live instrument values, written straight to the DOM (no re-render).
  useEffect(() => {
    let last = 0;
    return onFlightProgress((p) => {
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${p})`;
      if (planeRef.current) planeRef.current.style.left = `${p * 100}%`;
      const now = performance.now();
      if (now - last < 90 && p > 0 && p < 1) return;
      last = now;
      const boost = Math.min(1, Math.abs(scrollState.velocity) / 2400);
      const f = flightProfile(p, boost);
      const alt = localDigits(formatAltitude(f.altitude, ground), lang);
      if (altRef.current) altRef.current.textContent = alt;
      if (altPanelRef.current) altPanelRef.current.textContent = alt;
      if (gsRef.current) gsRef.current.textContent = localDigits(`${f.speed} KT`, lang);
      if (flownRef.current) flownRef.current.textContent = localDigits(`${Math.round(p * 100)}%`, lang);
    });
  }, [lang, ground, open]);

  // Close on outside press and Escape.
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  // [ and ] step between waypoints (not while typing or inside a dialog).
  useEffect(() => {
    const key = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.key !== '[' && e.key !== ']')) return;
      if (typing(e.target) || document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      stepWaypoint(e.key === ']' ? 1 : -1, (sel) => scrollToTarget(sel, { duration: reducedMotion() ? 0 : 1.1 }));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const go = (id) => (e) => {
    e.preventDefault();
    setOpen(false);
    scrollToTarget(`#${id}`);
  };

  return (
    <aside ref={root} className={`flight-map ${open ? 'is-open' : ''}`} aria-label={t('fm.label')} data-phase={phase.n}>
      {open && (
        <div id="flight-map-panel" className="fm-panel" data-lenis-prevent>
          <header className="fm-head">
            <p className="fm-route">
              <span>SUV-1478</span>
              <span className="fm-route-line" aria-hidden="true">
                <i />
              </span>
              <span>JKR</span>
              <span aria-hidden="true">→</span>
              <span className="fm-tba">···</span>
            </p>
            <p className="fm-dest">{t('fm.dest')}</p>
          </header>

          <div className="fm-phase">
            <p className="t-label">{t('fm.phase', { n: localDigits(phase.n, lang), total: localDigits(PHASES.length, lang) })}</p>
            <p className="fm-phase-name">{t(`phase.${phase.n}`)}</p>
            <p className="fm-phase-line">{t(`phase.${phase.n}.line`)}</p>
            <ol className="fm-phases" aria-hidden="true">
              {PHASES.map((p) => (
                <li key={p.n} data-state={p.n < phase.n ? 'done' : p.n === phase.n ? 'now' : 'next'}>
                  <span>{p.code}</span>
                </li>
              ))}
            </ol>
          </div>

          <dl className="fm-stats">
            <div>
              <dt>{t('fm.alt')}</dt>
              <dd ref={altPanelRef}>FL350</dd>
            </div>
            <div>
              <dt>{t('fm.gs')}</dt>
              <dd ref={gsRef}>488 KT</dd>
            </div>
            <div>
              <dt>{t('fm.flown')}</dt>
              <dd ref={flownRef}>0%</dd>
            </div>
            <div>
              <dt>{t('fm.npt')}</dt>
              <dd>
                <Clock lang={lang} />
              </dd>
            </div>
          </dl>

          <nav className="fm-list" aria-label={t('fm.jump')}>
            <p className="t-label">{t('fm.jump')}</p>
            <ol>
              {waypoints.map((w, i) => {
                const state = i < index ? 'passed' : i === index ? 'here' : 'ahead';
                return (
                  <li key={w.id} data-state={state}>
                    <a href={`#${w.id}`} aria-current={i === index ? 'location' : undefined} onClick={go(w.id)}>
                      <span className="fm-num">{localDigits(pad(i + 1), lang)}</span>
                      <span className="fm-code">{w.code}</span>
                      <span className="fm-name">{loc(w).label}</span>
                      {i === index && <span className="fm-here">{t('fm.here')}</span>}
                    </a>
                  </li>
                );
              })}
            </ol>
          </nav>
          <p className="fm-tip">{t('fm.keys', { prev: '[', next: ']' })}</p>
        </div>
      )}

      <button
        ref={toggle}
        type="button"
        className="fm-toggle"
        aria-expanded={open}
        aria-controls={open ? 'flight-map-panel' : undefined}
        aria-label={`${open ? t('fm.close') : t('fm.open')}: ${waypoints[index].code}, ${t(`phase.${phase.n}`)}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="fm-glyph" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16">
            <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5Z" fill="currentColor" />
          </svg>
        </span>
        <span className="fm-now" aria-hidden="true">
          <span className="fm-now-num">{localDigits(pad(index + 1), lang)}</span>
          <span className="fm-now-code">{waypoints[index].code}</span>
        </span>
        <span className="fm-track" aria-hidden="true">
          {waypoints.map((w, i) => (
            <i key={w.id} style={{ left: `${(i / (waypoints.length - 1)) * 100}%` }} data-passed={i <= index ? '' : undefined} />
          ))}
          <b ref={fillRef} />
          <em ref={planeRef} />
        </span>
        <span ref={altRef} className="fm-alt" aria-hidden="true">
          FL350
        </span>
      </button>
    </aside>
  );
}

function Clock({ lang }) {
  const now = useNow();
  return localDigits(formatNptClock24(now).slice(0, 5), lang);
}
