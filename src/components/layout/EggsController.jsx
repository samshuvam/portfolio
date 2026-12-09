import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { setState } from '../../lib/store';
import { findEgg, toast } from '../../lib/eggs';
import { toggleGrid } from '../../lib/grid';
import { getWorld } from '../../lib/world';
import { sound } from '../../lib/sound';
import { reducedMotion } from '../../lib/motion';
import './easter-fx.css';

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

export default function EggsController() {
  const [jarvis, setJarvis] = useState(false);
  const [fps, setFps] = useState(60);
  const [drsOpen, setDrsOpen] = useState(false);
  const [portalKey, setPortalKey] = useState(0);

  // Live lightweight FPS counter ONLY while J.A.R.V.I.S. Mk-85 HUD is active.
  useEffect(() => {
    if (!jarvis) return undefined;
    let frames = 0;
    let last = performance.now();
    let raf = 0;
    const loop = (now) => {
      frames += 1;
      if (now - last >= 500) {
        setFps(Math.min(120, Math.round((frames * 1000) / (now - last))));
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [jarvis]);

  useEffect(() => {
    let sequence = [];
    let typed = '';
    let drsTimer = 0;
    let portalTimer = 0;

    const triggerJarvis = () => {
      findEgg('jarvis');
      sound.chime?.();
      setJarvis((on) => {
        const next = !on;
        if (next) toast('J.A.R.V.I.S. Mk-85 Online', 'Welcome back, Mr. Singh. All flight & 4D corridors nominal. Press Shift+J or Esc to stand down.', 'egg');
        return next;
      });
    };

    const triggerDrs = (customMsg) => {
      findEgg('drs');
      sound.whoosh?.(0.5);
      setDrsOpen(true);
      clearTimeout(drsTimer);
      drsTimer = window.setTimeout(() => setDrsOpen(false), 6200);
      if (!reducedMotion()) confetti({ particleCount: 38, spread: 70, origin: { x: 0.82, y: 0.75 }, disableForReducedMotion: true });
      toast('DRS 4D Ball-Tracking Locked', customMsg || '144.2 km/h · 108 m maximum over long-on! 4D trajectory meets cricket.', 'egg');
    };

    const triggerKamarTaj = () => {
      findEgg('kamartaj');
      sound.bowl?.(1.3);
      setPortalKey((k) => k + 1);
      clearTimeout(portalTimer);
      portalTimer = window.setTimeout(() => setPortalKey(0), 2950);
      toast('Kamar-Taj · Earth-616', 'Reminder: Kamar-Taj is literally in Kathmandu. Sling-ring portal opened.', 'egg');
    };

    const onJarvisEvt = () => triggerJarvis();
    const onDrsEvt = () => triggerDrs();
    const onPortalEvt = () => triggerKamarTaj();
    window.addEventListener('ss-egg-jarvis', onJarvisEvt);
    window.addEventListener('ss-egg-drs', onDrsEvt);
    window.addEventListener('ss-egg-kamartaj', onPortalEvt);

    const key = (e) => {
      if (e.target.closest?.('input,textarea,select,[contenteditable="true"],[data-game],.arcade-console,.sos-device,[role="dialog"]') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        setState({ menu: false, retro: false });
        setJarvis(false);
        setDrsOpen(false);
        return;
      }
      if (e.shiftKey && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        triggerJarvis();
        return;
      }
      if (e.key.toLowerCase() === 'g' && !e.shiftKey) toggleGrid();
      sequence = [...sequence, e.key].slice(-10);
      if (sequence.every((k, i) => k === KONAMI[i]) && sequence.length === 10) {
        findEgg('konami');
        setState((s) => ({ retro: !s.retro }));
      }
      if (e.key.length !== 1) return;
      typed = (typed + e.key.toLowerCase()).slice(-30);

      // Marvel Easter eggs
      for (const word of ['jarvis', 'stark', 'ironman', 'avengers']) {
        if (typed.endsWith(word)) {
          triggerJarvis();
          typed = '';
          return;
        }
      }
      for (const word of ['strange', 'multiverse', 'kamartaj', 'wakanda']) {
        if (typed.endsWith(word)) {
          triggerKamarTaj();
          typed = '';
          return;
        }
      }
      if (typed.endsWith('thanos')) {
        findEgg('kamartaj');
        sound.click();
        toast('Snap Intercepted', 'SENTRIX Bio-Memory retained 100% of synaptic nodes. Not today, Thanos.', 'egg');
        typed = '';
        return;
      }

      // Cricket Easter eggs
      for (const word of ['cricket', 'drs', 'six', 'kohli', 'dhoni', 'rohit', 'superover']) {
        if (typed.endsWith(word)) {
          const msg =
            word === 'dhoni'
              ? 'Finishes off in style! 108 m helicopter six into the Lalitpur winter night.'
              : word === 'kohli'
                ? 'Chase master mode engaged — 4D trajectory straight down the ground.'
                : word === 'superover'
                  ? '6 needed off 1 ball · SUV-1478 XI sends it over long-on!'
                  : null;
          triggerDrs(msg);
          typed = '';
          return;
        }
      }

      // Winter 2083 & ILS CAT IIIB Easter eggs
      for (const word of ['freeze', 'blizzard', 'snow', 'winter', '2083']) {
        if (typed.endsWith(word)) {
          window.dispatchEvent(new CustomEvent('ss-toggle-freeze', { detail: { deep: true } }));
          typed = '';
          return;
        }
      }
      if (typed.endsWith('thaw')) {
        window.dispatchEvent(new CustomEvent('ss-toggle-freeze', { detail: { deep: false } }));
        typed = '';
        return;
      }
      if (typed.endsWith('ils') || typed.endsWith('cat3')) {
        window.dispatchEvent(new CustomEvent('ss-replay-takeoff'));
        typed = '';
        return;
      }

      // Heritage Easter eggs
      for (const word of ['sita', 'chiya', 'everest']) {
        if (typed.endsWith(word)) {
          findEgg(word);
          if (word === 'sita' || word === 'chiya') sound.bowl();
          toast(
            { sita: 'Jai Siya Ram', chiya: 'Ilam Orthodox Break', everest: '8,848.86 m' }[word],
            {
              sita: 'A little piece of Janakpur & Mithila, wherever you are.',
              chiya: 'First-flush eastern hill tea steeping in Lalitpur.',
              everest: 'Sagarmatha — FL290 jet-stream summit.',
            }[word],
          );
          typed = '';
          return;
        }
      }
    };

    if (getWorld().npt.hour >= 1 && getWorld().npt.hour < 5) findEgg('owl');
    const previous = window.stamp;
    window.stamp = () => findEgg('devtools');
    console.info('SUV-1478: welcome aboard. Try typing "jarvis", "strange", "cricket", or call stamp(). Ctrl/Cmd+K opens the flight desk.');
    document.addEventListener('keydown', key);
    return () => {
      clearTimeout(drsTimer);
      clearTimeout(portalTimer);
      window.removeEventListener('ss-egg-jarvis', onJarvisEvt);
      window.removeEventListener('ss-egg-drs', onDrsEvt);
      window.removeEventListener('ss-egg-kamartaj', onPortalEvt);
      document.removeEventListener('keydown', key);
      if (previous === undefined) delete window.stamp;
      else window.stamp = previous;
    };
  }, []);

  return (
    <>
      {jarvis && (
        <div className="egg-jarvis" role="status" aria-label="J.A.R.V.I.S. Mark 85 tactical overlay">
          <div className="egg-jarvis-frame" aria-hidden="true" />
          <span className="egg-jarvis-corner tl" aria-hidden="true" />
          <span className="egg-jarvis-corner tr" aria-hidden="true" />
          <span className="egg-jarvis-corner bl" aria-hidden="true" />
          <span className="egg-jarvis-corner br" aria-hidden="true" />
          <div className="egg-jarvis-bar">
            <span className="egg-jarvis-reactor" aria-hidden="true" />
            <span>J.A.R.V.I.S. MK-85 · SUV-1478</span>
            <span>{fps} FPS LOCK</span>
            <span>27.66°N 85.32°E · LALITPUR</span>
            <button type="button" className="egg-jarvis-close" onClick={() => setJarvis(false)}>
              STAND DOWN [ESC]
            </button>
          </div>
          <div className="egg-jarvis-telemetry" aria-hidden="true">
            <span>ARC CORE: <b>99.4% NOMINAL</b></span>
            <span>BIO-MEMORY: <b>94.2% RETENTION</b></span>
            <span>4D SOLVER: <b>&lt; 250 ms</b></span>
          </div>
        </div>
      )}

      {drsOpen && (
        <aside className="egg-drs" role="status" aria-label="Cricket DRS 4D Hawk-Eye Ball Tracker">
          <div className="egg-drs-head">
            <span>HAWK-EYE · DRS 4D TRAJECTORY</span>
            <button type="button" onClick={() => setDrsOpen(false)}>
              CLOSE ×
            </button>
          </div>
          <svg viewBox="0 0 320 120" className="egg-drs-svg" aria-hidden="true">
            <polygon points="56,108 264,108 214,22 106,22" fill="#c7ad78" opacity="0.28" />
            <line x1="112" y1="30" x2="208" y2="30" stroke="#ffffff" strokeWidth="1.2" opacity="0.55" />
            <line x1="68" y1="98" x2="252" y2="98" stroke="#ffffff" strokeWidth="1.2" opacity="0.55" />
            {/* Stumps */}
            <g stroke="#ffe08a" strokeWidth="2">
              <line x1="154" y1="14" x2="154" y2="30" />
              <line x1="160" y1="14" x2="160" y2="30" />
              <line x1="166" y1="14" x2="166" y2="30" />
            </g>
            {/* 4D Projected Cricket Ball Trajectory */}
            <path
              className="egg-drs-arc"
              d="M 40 88 Q 130 98 164 78 Q 225 40 296 16"
              fill="none"
              stroke="#ff4b4b"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <circle cx="164" cy="78" r="5" fill="#ffd166" />
            <circle cx="296" cy="16" r="5.5" fill="#ff4b4b" stroke="#ffffff" strokeWidth="1.5" />
          </svg>
          <div className="egg-drs-verdicts">
            <div>
              <span>SPEED</span>
              <b>144.2 KPH</b>
            </div>
            <div>
              <span>4D IMPACT</span>
              <b>IN LINE</b>
            </div>
            <div className="is-six">
              <span>VERDICT</span>
              <b>108M SIX!</b>
            </div>
          </div>
        </aside>
      )}

      {portalKey > 0 && (
        <div key={portalKey} className="egg-portal" aria-hidden="true">
          <div className="egg-portal-ring" />
          <p className="egg-portal-caption">KAMAR-TAJ · KATHMANDU VALLEY · EARTH-616</p>
        </div>
      )}
    </>
  );
}
