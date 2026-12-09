import { useEffect, useRef, useState } from 'react';
import { AirplaneTiltIcon, BroadcastIcon, WarningCircleIcon } from '@phosphor-icons/react';
import Loader from '../layout/Loader';
import { gsap, reducedMotion, lockScroll } from '../../lib/motion';
import { getState, setState, useStore } from '../../lib/store';
import { findEgg } from '../../lib/eggs';
import { sound } from '../../lib/sound';
import { getWorld, formatNptClock24 } from '../../lib/world';
import { getWeather, useWeather } from '../../lib/weather';
import { skyColors, rgbToCss } from '../hero/sky';
import { planeBus, hidePlane, showPlane } from '../../three/planeBus';
import { useT, localDigits } from '../../i18n';
import dict from '../../i18n/ui/intro';
import './intro.css';
import { createWakeReveal } from './WakeReveal';

// Opening scene: Flight SUV-1478 lines up on runway 27 at Janakpur (JKR/VNJP).
// In Nepal winter (Hemanta/Shishir, Dec-Feb) or live fog, dense Terai sheetlahar
// super-fog drops RVR to 75 m and holds takeoff until the pilot engages
// ILS CAT IIIB Zero-Visibility Auto-Takeoff (or auto-arm completes), punching
// cleanly through the inversion layer into crisp Himalayan skies.

const SEEN_KEY = 'ss-takeoff';
const ATC_AT = [0.4, 2.5, 4.3];
const FOG_HOLD_AT = 2.68;
const AUTO_ARM_SECONDS = 6;
const TYPE_CPS = 46;
const SCENE_WAIT_MS = 5500;
const HARD_CAP_MS = 28000;
const WAKE_SECONDS = 3.2;

const devParam = (name) => {
  if (!import.meta.env.DEV) return null;
  try {
    return new URLSearchParams(window.location.search).get(name);
  } catch {
    return null;
  }
};

function initialMode() {
  const forced = devParam('intro');
  if (forced === 'cinema' || forced === 'calm' || forced === 'fallback') return forced;
  if (reducedMotion()) return 'calm';
  try {
    if (sessionStorage.getItem(SEEN_KEY) === '1') return 'calm';
  } catch {
    /* storage blocked */
  }
  return 'cinema';
}

function isWinterFogCondition(world, weather) {
  if (devParam('weather') === 'clear') return false;
  if (devParam('weather') === 'fog') return true;
  if (weather?.kind === 'fog') return true;
  const s = world?.season;
  return Boolean(s?.scene?.winter) || s?.id === 'hemanta' || s?.id === 'shishir';
}

function handoff() {
  setState({ loaded: true, intro: 'done' });
  planeBus.introDone = true;
  showPlane('intro');
  lockScroll(false, 'intro');
}

const devWeather = () => {
  const kind = devParam('weather');
  if (!kind) return null;
  const wet = kind === 'rain' || kind === 'storm' || kind === 'drizzle';
  return { kind, label: kind, temp: kind === 'fog' ? 7 : 20, cloud: kind === 'clear' ? 0.05 : wet || kind === 'cloudy' ? 0.85 : 0.4, wind: 6 };
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function skyGradient() {
  const w = getWorld();
  const c = skyColors(w?.sun?.elevation ?? 30, { season: w?.season, weather: getWeather() });
  return `linear-gradient(180deg, ${rgbToCss(c.top)} 0%, ${rgbToCss(c.mid)} 55%, ${rgbToCss(c.horizon)} 100%)`;
}

export default function Intro() {
  const [mode, setMode] = useState(initialMode);
  const [gone, setGone] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [fogHold, setFogHold] = useState(false);
  const [cat3Engaged, setCat3Engaged] = useState(false);
  const [autoArmLeft, setAutoArmLeft] = useState(AUTO_ARM_SECONDS);

  const t = useT(dict);
  const weather = useWeather();
  const loaded = useStore((s) => s.loaded);

  const root = useRef(null);
  const canvasRef = useRef(null);
  const barRef = useRef(null);
  const pctRef = useRef(null);
  const loadRef = useRef(null);
  const whoRef = useRef(null);
  const lineRef = useRef(null);
  const subRef = useRef(null);
  const liveRef = useRef(null);
  const dialRef = useRef(null);
  const hudPitchRef = useRef(null);
  const hudRvrRef = useRef(null);
  const skipRef = useRef(() => {});
  const engageRef = useRef(() => {});
  const [bg] = useState(skyGradient);

  // Allow any button on the site to replay the Janakpur Super-Fog CAT IIIB takeoff!
  useEffect(() => {
    const onReplay = () => {
      setFogHold(false);
      setCat3Engaged(false);
      setAutoArmLeft(AUTO_ARM_SECONDS);
      setGone(false);
      setMode('cinema');
      setRunKey((k) => k + 1);
    };
    window.addEventListener('ss-replay-takeoff', onReplay);
    return () => window.removeEventListener('ss-replay-takeoff', onReplay);
  }, []);

  const knots = weather && weather.wind >= 6 ? Math.round(weather.wind / 1.852) : 0;
  const wind = knots ? t('windKnots', { n: knots }) : t('windCalm');
  const windSub = knots ? t('windKnotsSub', { n: localDigits(knots) }) : t('windCalmSub');

  const normalRadio = [
    { who: `JANAKPUR ${t('tower').toUpperCase()}`, text: t('atcClear', { wind }), sub: t('subClear', { wind: windSub }) },
    { who: 'SUV-1478', text: t('atcReadback'), sub: t('subReadback') },
    { who: t('cabin').toUpperCase(), text: t('cabinLine'), sub: t('subCabin') },
  ];
  const fogRadio = [
    { who: `JANAKPUR ${t('tower').toUpperCase()}`, text: t('fogDelay'), sub: t('subFogDelay') },
    { who: 'SUV-1478', text: t('fogRequest'), sub: t('subFogRequest') },
    { who: `JANAKPUR ${t('tower').toUpperCase()}`, text: t('cat3Clear'), sub: t('subCat3Clear') },
    { who: 'SUV-1478 · ILS CAT IIIB', text: t('cat3Auto'), sub: t('subCat3Auto') },
  ];
  const lines = useRef({ normal: normalRadio, fog: fogRadio });
  useEffect(() => {
    lines.current = { normal: normalRadio, fog: fogRadio };
  });

  // Auto-arm countdown while holding in Janakpur super-fog so passive visitors are never stuck.
  useEffect(() => {
    if (!fogHold || cat3Engaged) return undefined;
    setAutoArmLeft(AUTO_ARM_SECONDS);
    let left = AUTO_ARM_SECONDS;
    const iv = window.setInterval(() => {
      left -= 1;
      setAutoArmLeft(Math.max(0, left));
      if (left <= 0) {
        clearInterval(iv);
        engageRef.current();
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [fogHold, cat3Engaged]);

  // ---- cinematic -------------------------------------------------------------
  useEffect(() => {
    if (mode !== 'cinema' || gone) return undefined;
    let alive = true;
    let finished = false;
    let scene = null;
    let raf = 0;
    let time = 0;
    let clock = 0;
    let last = 0;
    let fontsReady = false;
    let lineIdx = -1;
    let lineStartClock = 0;
    let removeTimer = 0;
    let shown = '';
    const tweens = [];
    const freeze = devParam('freeze');
    const frozen = freeze !== null && !Number.isNaN(parseFloat(freeze)) ? parseFloat(freeze) : null;
    const progress = { scene: false, fonts: false };

    const worldSnap = getWorld();
    const wxSnap = devWeather() ?? getWeather();
    const superFog = isWinterFogCondition(worldSnap, wxSnap);
    let holding = false;
    let cat3 = false;
    let cat3AtClock = -1;

    setFogHold(false);
    setCat3Engaged(false);

    try {
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* ignore */
    }
    setState({ intro: 'playing' });
    hidePlane('intro');
    lockScroll(true, 'intro');

    const paintProgress = () => {
      const pct = 15 + (progress.scene ? 50 : 0) + (progress.fonts ? 35 : 0);
      if (barRef.current) barRef.current.style.transform = `scaleX(${pct / 100})`;
      if (pctRef.current) pctRef.current.textContent = `${localDigits(pct)}%`;
      loadRef.current?.setAttribute('aria-valuenow', String(pct));
      if (pct >= 100 && loadRef.current) tweens.push(gsap.to(loadRef.current, { autoAlpha: 0, duration: 0.5, delay: 0.35 }));
    };
    paintProgress();

    (document.fonts?.ready ?? Promise.resolve()).then(() => {
      if (!alive) return;
      fontsReady = true;
      progress.fonts = true;
      paintProgress();
    });

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (scene) {
        scene.dispose();
        scene = null;
        if (import.meta.env.DEV) delete window.__ssTakeoff;
      }
    };

    const finish = (skipped) => {
      if (finished || !alive) return;
      finished = true;
      clearTimeout(slowTimer);
      clearTimeout(hardTimer);
      setFogHold(false);
      if (!skipped) {
        findEgg('takeoff');
        if (superFog && cat3) findEgg('cat3b');
      }
      const el = root.current;
      if (!el) {
        handoff();
        stop();
        setGone(true);
        return;
      }
      const remove = () => {
        clearTimeout(removeTimer);
        planeBus.introSweep = null;
        handoff();
        stop();
        if (alive) setGone(true);
      };
      let dur = 0.45;
      if (skipped) {
        handoff();
        tweens.push(gsap.to(el, { autoAlpha: 0, duration: dur, onComplete: remove }));
      } else {
        dur = WAKE_SECONDS;
        setState({ loaded: true, intro: 'clearing' });
        el.classList.add('is-handoff');
        const wakeCanvas = el.querySelector('.intro-wake');
        const wake = createWakeReveal(wakeCanvas, scene?.cloudTint?.());
        const state = { p: 0 };
        wake.draw(0);
        wakeCanvas.style.opacity = '0';
        let unlocked = false;
        tweens.push(
          gsap.to(state, {
            p: 1,
            duration: dur,
            ease: 'none',
            onUpdate: () => {
              const p = state.p;
              wake.draw(Math.max(0, Math.min(1, (p - 0.18) / 0.82)));
              if (p < 0.18) wakeCanvas.style.opacity = String(Math.min(1, p / 0.1));
              if (!unlocked && p >= 0.28) {
                unlocked = true;
                lockScroll(false, 'intro');
              }
              if (p >= 0.18 && p < 0.86) {
                const k = (p - 0.18) / 0.68;
                planeBus.introSweep = { progress: k, y: 0.58 - 0.15 * k };
                showPlane('intro');
              } else {
                planeBus.introSweep = null;
                if (p < 0.18) hidePlane('intro');
                else showPlane('intro');
              }
            },
            onComplete: () => {
              wake.dispose();
              remove();
            },
          }),
        );
        tweens.push(gsap.to(el, { autoAlpha: 0, duration: 0.5, delay: dur - 0.5, ease: 'power2.in' }));
        if (canvasRef.current) tweens.push(gsap.to(canvasRef.current, { opacity: 0, filter: 'blur(8px)', duration: 0.45, delay: 0.22, ease: 'power1.inOut' }));
      }
      removeTimer = setTimeout(remove, dur * 1000 + 600);
    };

    skipRef.current = () => finish(true);
    engageRef.current = () => {
      if (cat3 || finished) return;
      cat3 = true;
      holding = false;
      cat3AtClock = clock;
      setFogHold(false);
      setCat3Engaged(true);
      sound.chime?.();
      sound.whoosh?.(0.7);
    };

    const slowTimer =
      frozen === null
        ? setTimeout(() => {
            if (!scene) finish(true);
          }, SCENE_WAIT_MS)
        : 0;
    const hardTimer = frozen === null ? setTimeout(() => finish(true), HARD_CAP_MS) : 0;

    const onKey = (e) => {
      if (e.key === 'Escape') finish(true);
      else if (holding && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        engageRef.current();
      }
    };
    window.addEventListener('keydown', onKey);

    const size = () => {
      const c = canvasRef.current;
      if (scene && c) scene.resize(c.clientWidth || window.innerWidth, c.clientHeight || window.innerHeight);
    };
    window.addEventListener('resize', size);

    const updateRadio = (tt, cc) => {
      let idx = -1;
      let activeLines = lines.current.normal;
      if (superFog) {
        activeLines = lines.current.fog;
        if (cat3) {
          idx = cc - cat3AtClock >= 2.15 ? 3 : 2;
        } else if (cc >= 1.75) {
          idx = 1;
        } else if (cc >= 0.25) {
          idx = 0;
        }
      } else {
        for (let i = 0; i < ATC_AT.length; i++) if (tt >= ATC_AT[i]) idx = i;
      }

      const line = activeLines[idx];
      if (idx !== lineIdx) {
        lineIdx = idx;
        lineStartClock = superFog ? cc : ATC_AT[idx] ?? cc;
        shown = '';
        if (whoRef.current) whoRef.current.textContent = line ? line.who : '';
        if (subRef.current) {
          subRef.current.textContent = line?.sub || '';
          subRef.current.classList.remove('is-on');
        }
        if (liveRef.current && line) liveRef.current.textContent = `${line.who}: ${line.text}${line.sub ? ` ${line.sub}` : ''}`;
        root.current?.querySelector('.intro-radio')?.classList.toggle('is-on', !!line);
      }
      if (!line) return;
      const elapsed = superFog ? cc - lineStartClock : tt - ATC_AT[idx];
      const n = Math.max(0, Math.floor(elapsed * TYPE_CPS));
      const text = line.text.slice(0, n);
      if (text !== shown && lineRef.current) {
        shown = text;
        lineRef.current.textContent = text;
      }
      if (n >= line.text.length && subRef.current && !subRef.current.classList.contains('is-on')) subRef.current.classList.add('is-on');
    };

    const dialShown = { kt: -1, ft: -1, hdg: -1, gear: -1, rvr: '' };
    const updateDial = (tt) => {
      const d = scene?.telemetry?.(tt);
      const el = dialRef.current;
      if (!d || !el) return;
      for (const key of ['kt', 'ft', 'hdg']) {
        if (d[key] === dialShown[key]) continue;
        dialShown[key] = d[key];
        const out = el.querySelector(`[data-v="${key}"]`);
        if (out) out.textContent = localDigits(key === 'hdg' ? String(d[key]).padStart(3, '0') : String(d[key]));
      }
      if (d.rvr && d.rvr !== dialShown.rvr) {
        dialShown.rvr = d.rvr;
        const rvrOut = el.querySelector('[data-v="rvr"]');
        if (rvrOut) rvrOut.textContent = d.rvr;
        if (hudRvrRef.current) hudRvrRef.current.textContent = d.rvr;
      }
      if (hudPitchRef.current && typeof d.pitchDeg === 'number') {
        hudPitchRef.current.style.transform = `translateY(${(d.pitchDeg * 3.4).toFixed(1)}px)`;
      }
      const gear = d.gear > 0.98 ? 'down' : d.gear < 0.02 ? 'up' : 'moving';
      if (gear !== dialShown.gear) {
        dialShown.gear = gear;
        el.dataset.gear = gear;
      }
    };

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      last = now;
      clock += dt;

      if (frozen !== null) {
        time = frozen;
      } else if (superFog && !cat3 && time >= FOG_HOLD_AT) {
        time = FOG_HOLD_AT;
        if (!holding) {
          holding = true;
          setFogHold(true);
        }
      } else {
        time += dt;
      }

      if (!scene) return;
      scene.frame(time, dt, { clock, holding, cat3 });
      updateRadio(time, clock);
      updateDial(time);
      if (!finished && frozen === null && time >= scene.timeline.dissolve && fontsReady) finish(false);
    };

    const mobile = window.matchMedia?.('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 700;

    import('../../three/TakeoffScene.js')
      .then(async (mod) => {
        await (await import('../../three/airliner.js')).preloadAirliner();
        if (!alive || finished) return;
        const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#285b86';
        try {
          const s = mod.createTakeoffScene({
            canvas: canvasRef.current,
            accent,
            world: worldSnap,
            weather: wxSnap,
            kites: worldSnap?.festivals?.active?.mode === 'kites',
            superFog,
            mobile,
            onContextLost: () => finish(true),
          });
          scene = { ...s, timeline: mod.TIMELINE };
        } catch {
          clearTimeout(slowTimer);
          clearTimeout(hardTimer);
          finished = true;
          if (alive) setMode('fallback');
          return;
        }
        if (import.meta.env.DEV) window.__ssTakeoff = scene;
        progress.scene = true;
        paintProgress();
        size();
        canvasRef.current?.classList.add('is-ready');
        raf = requestAnimationFrame(loop);
      })
      .catch(() => {
        if (alive && !finished) {
          clearTimeout(slowTimer);
          clearTimeout(hardTimer);
          finished = true;
          setMode('fallback');
        }
      });

    return () => {
      alive = false;
      clearTimeout(removeTimer);
      clearTimeout(slowTimer);
      clearTimeout(hardTimer);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', size);
      tweens.forEach((tw) => tw.kill());
      stop();
      planeBus.introSweep = null;
      skipRef.current = () => {};
      engageRef.current = () => {};
      if (!finished) {
        lockScroll(false, 'intro');
        showPlane('intro');
      }
    };
  }, [mode, gone, runKey]);

  // ---- calm: return visits and reduced motion --------------------------------
  useEffect(() => {
    if (mode !== 'calm' || gone) return undefined;
    let alive = true;
    let tween = null;
    setState({ intro: 'playing' });
    hidePlane('intro');
    lockScroll(true, 'intro');
    const fonts = document.fonts?.ready ?? Promise.resolve();
    Promise.race([Promise.all([fonts, wait(420)]), wait(1100)]).then(() => {
      if (!alive) return;
      handoff();
      if (!root.current) return setGone(true);
      tween = gsap.to(root.current, { autoAlpha: 0, duration: 0.4, ease: 'power1.out', onComplete: () => alive && setGone(true) });
    });
    return () => {
      alive = false;
      tween?.kill();
      if (!getState().loaded) {
        lockScroll(false, 'intro');
        showPlane('intro');
      }
    };
  }, [mode, gone]);

  // ---- fallback --------------------------------------------------------------
  useEffect(() => {
    if (mode !== 'fallback') return;
    lockScroll(false, 'intro');
    hidePlane('intro');
    if (loaded) {
      setState({ intro: 'done' });
      planeBus.introDone = true;
      showPlane('intro');
    } else {
      setState({ intro: 'playing' });
    }
  }, [mode, loaded]);

  if (mode === 'fallback') return <Loader />;
  if (gone) return null;

  if (mode === 'calm') {
    return (
      <div ref={root} className="intro intro-calm" role="status" aria-live="polite">
        <p className="intro-calm-mark">
          <AirplaneTiltIcon size={20} weight="duotone" aria-hidden="true" />
          <span>{t('boardingFlight')}</span>
        </p>
      </div>
    );
  }

  const clock = formatNptClock24(getWorld()?.date ?? new Date());

  return (
    <div
      ref={root}
      className={`intro intro-cinema ${fogHold ? 'is-fog-hold' : ''} ${cat3Engaged ? 'is-cat3' : ''}`}
      style={{ background: bg }}
      role="region"
      aria-label={t('region')}
    >
      <canvas ref={canvasRef} className="intro-canvas" aria-hidden="true" />
      <div className="intro-scrim" aria-hidden="true" />
      <canvas className="intro-wake" aria-hidden="true" />

      {/* ILS CAT IIIB Translucent Cockpit HUD Overlay */}
      {cat3Engaged && (
        <div className="intro-hud" aria-hidden="true">
          <div className="intro-hud-fma">
            <span className="is-hot">FLX / TOGA</span>
            <span>ILS CAT IIIB</span>
            <span className="is-hot">LOC ◆ LOCKED</span>
            <span>
              RVR <b ref={hudRvrRef}>75m</b>
            </span>
          </div>
          <div className="intro-hud-reticle">
            <div className="intro-hud-ladder" ref={hudPitchRef}>
              <span>+15°</span>
              <span>+10°</span>
              <span>+05°</span>
              <i className="intro-hud-horizon" />
            </div>
            <div className="intro-hud-bore" />
            <div className="intro-hud-loc">
              <i />
              <b />
              <i />
            </div>
          </div>
        </div>
      )}

      {/* Interactive Janakpur Super-Fog Hold Prompt */}
      {fogHold && !cat3Engaged && (
        <div className="intro-fog-prompt" role="alertdialog" aria-labelledby="fog-prompt-title">
          <p className="intro-fog-alert">
            <WarningCircleIcon size={15} weight="fill" aria-hidden="true" />
            <span>{t('fogBanner')}</span>
          </p>
          <h2 id="fog-prompt-title" className="intro-fog-title">
            {t('fogPromptTitle')}
          </h2>
          <p className="intro-fog-body">{t('fogPromptBody')}</p>
          <div className="intro-fog-actions">
            <button type="button" className="intro-cat3-btn" onClick={() => engageRef.current()} autoFocus>
              <BroadcastIcon size={18} weight="bold" aria-hidden="true" />
              <span>{t('cat3Btn')}</span>
              <kbd aria-hidden="true">Space</kbd>
            </button>
            <span className="intro-fog-auto">
              {t('cat3AutoArm', { s: localDigits(autoArmLeft) })}
            </span>
          </div>
          <span className="intro-fog-meter" aria-hidden="true">
            <i style={{ transform: `scaleX(${autoArmLeft / AUTO_ARM_SECONDS})` }} />
          </span>
        </div>
      )}

      <header className="intro-strip">
        <p className="intro-flight">
          <span>SUV-1478</span>
          <span className="intro-tirhuta font-tirhuta" aria-hidden="true">
            {'\u{114AC}\u{114B3}\u{114A6}\u{114A7}\u{114C2}'}
          </span>
          {cat3Engaged && <span className="intro-cat3-badge">CAT IIIB AUTO</span>}
        </p>
        <p className="intro-meta">
          <span>JKR / VNJP</span>
          <span>{t('runway')} 27</span>
          <span>{t('elevation')} 78 m / 256 ft</span>
        </p>
        <p className="intro-meta intro-meta-soft">
          <span>{t('airport')}</span>
          <span>NPT {localDigits(clock)}</span>
          <span>
            {t('dest')}: {t('destValue')}
          </span>
        </p>
        <div className="intro-dial" ref={dialRef} data-gear="down" aria-hidden="true">
          <p>
            <span>GS</span>
            <b data-v="kt">0</b>
            <small>kt</small>
          </p>
          <p>
            <span>ALT</span>
            <b data-v="ft">0</b>
            <small>ft</small>
          </p>
          <p>
            <span>HDG</span>
            <b data-v="hdg">270</b>
            <small>°</small>
          </p>
          <p>
            <span>RVR</span>
            <b data-v="rvr">75m</b>
            <small>VIS</small>
          </p>
          <p className="intro-dial-gear">
            <span>{t('gear')}</span>
            <i />
            <i />
            <i />
          </p>
        </div>
      </header>

      <div className="intro-radio" aria-hidden="true">
        <p className="intro-radio-who" ref={whoRef} />
        <p className="intro-radio-line" ref={lineRef} />
        <p className="intro-radio-sub" ref={subRef} />
      </div>
      <p className="sr-only" aria-live="polite" ref={liveRef} />

      <button type="button" className="intro-skip" onClick={() => skipRef.current()} aria-label={t('skipLabel')}>
        <span>{t('skip')}</span>
        <kbd aria-hidden="true">Esc</kbd>
      </button>

      <div className="intro-load" ref={loadRef} role="progressbar" aria-label={t('boarding')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={15}>
        <span className="intro-load-label">
          {t('boarding')} <span ref={pctRef}>15%</span>
        </span>
        <span className="intro-load-track">
          <span className="intro-load-bar" ref={barRef} />
        </span>
      </div>
    </div>
  );
}
