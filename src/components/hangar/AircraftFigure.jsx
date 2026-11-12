import { useCallback, useEffect, useRef, useState } from 'react';
import { useT, useLang, localDigits } from '../../i18n';
import dict from '../../i18n/ui/hangar';
import { useWorld, formatNptClock24 } from '../../lib/world';
import { useWeather } from '../../lib/weather';
import { useStore } from '../../lib/store';
import { useResolvedTheme } from '../ThemeSync';
import { findEgg, toast } from '../../lib/eggs';
import { sound } from '../../lib/sound';
import { reducedMotion } from '../../lib/motion';
import './hangar.css';

// Fig. 1: the A350 SUV-1478 as an interactive engineering figure. The WebGL
// scene (src/three/HangarScene.js) loads only when the figure comes near the
// viewport and renders only while it is on screen. Values that change many
// times a second (readout, labels, phase progress) are written straight to
// the DOM; React state only holds what the controls show.

const PHASES = ['gate', 'push', 'taxi', 'lineup', 'takeoff', 'climb', 'ten'];
const VIEWS = ['nose', 'engine', 'wing', 'tail', 'gear'];
const LIGHTS = ['beacon', 'strobe', 'nav', 'landing', 'taxi'];
const DIMS = [
  { id: 'length', key: 'dimLength', value: '66.80' },
  { id: 'span', key: 'dimSpan', value: '64.75' },
  { id: 'height', key: 'dimHeight', value: '17.05' },
];
const LICENSE = 'https://creativecommons.org/licenses/by/4.0/';

const isCoarse = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
const isPhone = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches;

function Key({ k, label, pressed, current, onClick, className = '', title, refCb }) {
  return (
    <button
      type="button"
      ref={refCb}
      className={`hfig-key ${className}`}
      aria-pressed={pressed === undefined ? undefined : pressed}
      aria-current={current ? 'step' : undefined}
      aria-keyshortcuts={k && k.length === 1 ? k : undefined}
      title={title}
      onClick={onClick}
    >
      {k && <kbd>{k}</kbd>}
      <span>{label}</span>
    </button>
  );
}

export default function AircraftFigure({ onCheck }) {
  const t = useT(dict);
  const lang = useLang();
  const world = useWorld();
  const weather = useWeather();
  const theme = useResolvedTheme();
  const palette = useStore((s) => s.palettePref);

  const figureRef = useRef(null);
  const plateRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const readoutRef = useRef(null);
  const phaseRowRef = useRef(null);
  const calloutRef = useRef(null);
  const lineRef = useRef(null);
  const dotRef = useRef(null);
  const labelRefs = useRef({});
  const sceneRef = useRef(null);
  const tRef = useRef(t);
  const langRef = useRef(lang);
  const activeRef = useRef(false);
  const statsRef = useRef(null);

  const [near, setNear] = useState(false);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState('idle'); // idle | loading | ready | error
  const [phase, setPhase] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const [drawing, setDrawing] = useState(() => !reducedMotion());
  const [scanning, setScanning] = useState(false);
  const [view, setView] = useState(null);
  const [autoTurn, setAutoTurn] = useState(() => !reducedMotion());
  const [active, setActive] = useState(false);
  const [coarse, setCoarse] = useState(isCoarse);
  const [lights, setLights] = useState({ nav: 1, beacon: 0, strobe: 0, landing: 0, taxi: 0 });
  const [lightsManual, setLightsManual] = useState(false);
  const [gear, setGear] = useState('down');
  const [enginesOn, setEnginesOn] = useState(false);
  const [announce, setAnnounce] = useState('');

  const checkRef = useRef(onCheck);
  checkRef.current = onCheck;
  const check = useCallback((id) => checkRef.current?.(id), []);

  tRef.current = t;
  langRef.current = lang;
  activeRef.current = active;

  const num = useCallback((n, digits = 0) => localDigits(Number(n).toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits }), langRef.current), []);

  // ---- readout, written to the DOM from the scene's tick ------------------
  const writeReadout = useCallback(
    (s) => {
      const el = readoutRef.current;
      if (!el || !s) return;
      const tt = tRef.current;
      const parts = [tt(`phase_${PHASES[s.phase]}`), tt('roConf', { v: s.flaps })];
      parts.push(s.enginesOn ? tt('roN1', { v: num(s.n1) }) : tt('roEngOff'));
      parts.push(tt('roKt', { v: num(Math.abs(s.speed)) }));
      parts.push(tt('roFt', { v: num(Math.round(s.alt / 10) * 10) }));
      parts.push(tt(s.gear === 'down' ? 'roGearDown' : s.gear === 'up' ? 'roGearUp' : 'roGearMove'));
      parts.push(tt('roHdg', { v: localDigits(String(s.heading).padStart(3, '0'), langRef.current) }));
      if (!s.playing && !s.finished && s.phase > 0) parts.push(tt('roPaused'));
      const text = parts.join(' · ');
      if (el.textContent !== text) el.textContent = text;
      phaseRowRef.current?.style.setProperty('--p', s.progress.toFixed(3));
    },
    [num]
  );

  const onTick = useCallback(
    (s) => {
      statsRef.current = s;
      writeReadout(s);
      setPlaying((v) => (v === s.playing ? v : s.playing));
      setFinished((v) => (v === s.finished ? v : s.finished));
      setGear((v) => (v === s.gear ? v : s.gear));
      setEnginesOn((v) => (v === s.enginesOn ? v : s.enginesOn));
      if (s.enginesOn) check('start');
      setLights((v) => (LIGHTS.every((id) => v[id] === s.lights[id]) ? v : s.lights));
    },
    [writeReadout, check]
  );

  useEffect(() => {
    writeReadout(statsRef.current);
  }, [lang, writeReadout]);

  // ---- load when near, note pointer type -----------------------------------
  useEffect(() => {
    const el = figureRef.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: '700px 0px' }
    );
    io.observe(el);
    const mq = window.matchMedia('(pointer: coarse)');
    const onMq = () => setCoarse(mq.matches);
    mq.addEventListener('change', onMq);
    return () => {
      io.disconnect();
      mq.removeEventListener('change', onMq);
    };
  }, []);

  // Release the figure when it scrolls away.
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !active) return undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setActive(false);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [active]);

  // ---- create the scene ------------------------------------------------------
  useEffect(() => {
    if (!near) return undefined;
    let cancelled = false;
    let scene = null;
    setStatus('loading');
    import('../../three/HangarScene')
      .then(({ createHangarScene }) => {
        if (cancelled || !canvasRef.current) return;
        scene = createHangarScene({
          canvas: canvasRef.current,
          dom: {
            labels: labelRefs.current,
            callout: {
              get line() {
                return lineRef.current;
              },
              get dot() {
                return dotRef.current;
              },
              get box() {
                return calloutRef.current;
              },
            },
          },
          mobile: isPhone() || isCoarse(),
          reduced: reducedMotion(),
          isActive: () => activeRef.current || (!isCoarse() && document.activeElement === stageRef.current),
          onTick,
          onPhase: (i, auto) => {
            setPhase(i);
            if (i === PHASES.length - 1) check('ten');
            setAnnounce(tRef.current('announce', { n: localDigits(i + 1, langRef.current), name: tRef.current(`phase_${PHASES[i]}`) }));
            if (auto && i === 4) sound.click();
          },
          onReady: () => !cancelled && setStatus('ready'),
          onError: () => !cancelled && setStatus('error'),
          onTap: (type) => {
            if (type !== 'mouse') setActive(true);
          },
          onRoll: () => findEgg('roll'),
          onLiftoff: () => sound.whoosh(0.7),
          onTurn: () => check('turn'),
        });
        if (!scene) {
          setStatus('error');
          return;
        }
        sceneRef.current = scene;
        scene.setDrawing(drawingRef.current);
        scene.setAutoTurn(autoTurnRef.current);
        applyTheme();
        applyWorld();
      })
      .catch(() => !cancelled && setStatus('error'));
    return () => {
      cancelled = true;
      scene?.dispose();
      sceneRef.current = null;
    };
    // The scene is created once per retry; callbacks read refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, retry]);

  const drawingRef = useRef(drawing);
  drawingRef.current = drawing;
  const autoTurnRef = useRef(autoTurn);
  autoTurnRef.current = autoTurn;

  // ---- theme and the real sky ------------------------------------------------
  const applyTheme = useCallback(() => {
    const plate = plateRef.current;
    const scene = sceneRef.current;
    if (!plate || !scene) return;
    const cs = getComputedStyle(plate);
    const v = (name) => cs.getPropertyValue(name).trim();
    scene.setTheme({ night: document.documentElement.dataset.theme === 'night', ink: v('--hf-ink'), paper: v('--hf-paper'), deck: v('--hf-deck'), accent: v('--hf-accent'), taxi: v('--hf-taxi') });
  }, []);
  useEffect(() => {
    const id = requestAnimationFrame(applyTheme);
    return () => cancelAnimationFrame(id);
  }, [theme, palette, status, applyTheme]);

  const worldRef = useRef(world);
  worldRef.current = world;
  const festive = ['dashain', 'tihar'].includes(world.festivals.active?.id) ? world.festivals.active.id : null;
  const applyWorld = useCallback(() => {
    const scene = sceneRef.current;
    const w = worldRef.current;
    if (!scene) return;
    scene.setSun({ sunAz: w.sun.azimuth, sunEl: w.sun.elevation, moonAz: w.moon.azimuth, moonEl: w.moon.elevation, moonLight: w.moon.illumination });
    const f = w.festivals.active?.id;
    scene.setFestive(f === 'dashain' || f === 'tihar' ? f : null);
  }, []);
  useEffect(() => {
    applyWorld();
  }, [world, status, applyWorld]);

  // ---- the ink-in: the figure appears as a drawing, then takes its paint ----
  const switchDrawing = useCallback((next) => {
    if (reducedMotion()) {
      setDrawing(next);
      sceneRef.current?.setDrawing(next);
      return;
    }
    setScanning(true);
    setTimeout(() => {
      setDrawing(next);
      sceneRef.current?.setDrawing(next);
    }, 280);
    setTimeout(() => setScanning(false), 760);
  }, []);
  const inkedRef = useRef(false);
  useEffect(() => {
    if (status !== 'ready' || inkedRef.current) return undefined;
    const el = stageRef.current;
    let timer;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || inkedRef.current) return;
        inkedRef.current = true;
        io.disconnect();
        if (drawingRef.current && !reducedMotion()) timer = setTimeout(() => switchDrawing(false), 1500);
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, [status, switchDrawing]);

  // ---- actions ---------------------------------------------------------------
  const goPhase = (i) => {
    sound.click();
    sceneRef.current?.setPhase(i);
    setPhase(i);
  };
  const togglePlay = () => {
    sound.click();
    sceneRef.current?.togglePlay();
  };
  const toggleGear = () => {
    const ok = sceneRef.current?.toggleGear();
    if (ok === false) toast(t('noGearT'), t('noGearX'));
    else sound.click();
  };
  const toggleEngines = () => {
    const ok = sceneRef.current?.toggleEngines();
    if (ok === false) toast(t('noEngT'), t('noEngX'));
    else sound.click();
  };
  const toggleDrawing = () => {
    sound.click();
    check('drawing');
    inkedRef.current = true;
    switchDrawing(!drawing);
  };
  const chooseView = (id) => {
    sound.click();
    const next = id === view ? null : id;
    if (next) check('inspect');
    setView(next);
    sceneRef.current?.setView(next);
  };
  const cycleInspect = () => {
    const i = view ? VIEWS.indexOf(view) : -1;
    const next = i + 1 < VIEWS.length ? VIEWS[i + 1] : null;
    if (next) check('inspect');
    sound.click();
    setView(next);
    sceneRef.current?.setView(next);
  };
  const toggleInspect = () => chooseView(view ? null : VIEWS[0]);
  const toggleTurn = () => {
    sound.click();
    setAutoTurn((v) => {
      sceneRef.current?.setAutoTurn(!v);
      return !v;
    });
  };
  const resetView = () => {
    sound.click();
    setView(null);
    sceneRef.current?.resetView();
  };
  const toggleLight = (id) => {
    sound.click();
    sceneRef.current?.setLight(id, !lights[id]);
    setLightsManual(true);
  };
  const lightsAuto = () => {
    sound.click();
    sceneRef.current?.lightsAuto();
    setLightsManual(false);
  };

  const onKeyDown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const scene = sceneRef.current;
    const k = e.key;
    let handled = true;
    if (k >= '1' && k <= '7') goPhase(Number(k) - 1);
    else if (k === ' ') {
      if (tag === 'BUTTON') return;
      togglePlay();
    } else if (k === 'ArrowLeft') scene?.turn(-12);
    else if (k === 'ArrowRight') scene?.turn(12);
    else if (k === 'ArrowUp') scene?.tilt(4);
    else if (k === 'ArrowDown') scene?.tilt(-4);
    else if (k === '+' || k === '=') scene?.zoomBy(0.88);
    else if (k === '-' || k === '_') scene?.zoomBy(1.14);
    else if (k === 'g' || k === 'G') toggleGear();
    else if (k === 'e' || k === 'E') toggleEngines();
    else if (k === 'd' || k === 'D') toggleDrawing();
    else if (k === 'i' || k === 'I') cycleInspect();
    else if (k === 't' || k === 'T') toggleTurn();
    else if (k === 'l' || k === 'L') lightsAuto();
    else if (k === '0') resetView();
    else if (k === 'Escape') {
      if (view) chooseView(null);
      else if (active || document.activeElement === stageRef.current) {
        setActive(false);
        stageRef.current?.blur();
      } else handled = false;
    } else handled = false;
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // ---- derived text ----------------------------------------------------------
  const clock = formatNptClock24(world.date).slice(0, 5);
  const sunUp = world.sun.elevation > -1;
  const az = Math.round(sunUp ? world.sun.azimuth : world.moon.azimuth);
  const dashain = world.festivals.upcoming.find((f) => f.id === 'dashain');
  const tikaLine = festive === 'dashain' && dashain ? (dashain.days === 0 ? t('dashainToday') : dashain.days === 1 ? t('dashainTomorrow') : dashain.days > 1 ? t('dashainDays', { n: localDigits(dashain.days, lang) }) : '') : '';
  const bsDate = lang === 'en' ? world.bs.en : world.bs.np;
  const viewLabel = view ? t(`view_${view}`) : '';
  const hint = active ? (coarse ? t('hintActiveTouch') : t('hintActive')) : coarse ? t('hintTouch') : t('hintMouse');
  const playLabel = finished ? t('replay') : playing ? t('pause') : t('play');

  return (
    <figure ref={figureRef} className="hfig" onKeyDown={onKeyDown} aria-labelledby="hfig-title">
      <div
        ref={plateRef}
        className={`hfig-plate${drawing ? ' is-drawing' : ''}${scanning ? ' is-scanning' : ''}${active ? ' is-active' : ''}${festive ? ` is-${festive}` : ''}`}
      >
        <span className="hfig-tick hfig-tick-tl" aria-hidden="true" />
        <span className="hfig-tick hfig-tick-tr" aria-hidden="true" />
        <span className="hfig-tick hfig-tick-bl" aria-hidden="true" />
        <span className="hfig-tick hfig-tick-br" aria-hidden="true" />
        <span className="hfig-reg hfig-reg-t" aria-hidden="true" />
        <span className="hfig-reg hfig-reg-b" aria-hidden="true" />
        <span className="hfig-reg hfig-reg-l" aria-hidden="true" />
        <span className="hfig-reg hfig-reg-r" aria-hidden="true" />

        <header className="hfig-corner hfig-tl">
          <span className="hfig-fig">{t('figLabel')}</span>
          <span id="hfig-title" className="hfig-name">
            Airbus A350-900
          </span>
          <span className="hfig-reg-mark">SUV-1478 / Suvmith Air</span>
        </header>
        <div className="hfig-corner hfig-tr">
          <span className="hfig-live">
            <span className="hfig-live-dot" aria-hidden="true" />
            {t('liveClock', { time: localDigits(clock, lang) })}
          </span>
          {weather && <span>{t('liveWx', { temp: localDigits(weather.temp, lang), wind: localDigits(Math.round(weather.wind), lang) })}</span>}
          {festive && (
            <span className="hfig-festive-tag">
              <span className="hfig-marigold" aria-hidden="true" />
              {t(festive === 'dashain' ? 'dashainTag' : 'tiharTag')}
              {tikaLine && <b>{tikaLine}</b>}
            </span>
          )}
        </div>

        <div
          ref={stageRef}
          className="hfig-stage"
          tabIndex={0}
          role="group"
          aria-roledescription="3D figure"
          aria-label={t('ariaFigure')}
          aria-describedby="hfig-desc"
          data-lenis-prevent={active ? 'true' : undefined}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse') stageRef.current?.focus({ preventScroll: true });
          }}
          onFocus={(e) => {
            if (e.target === stageRef.current && !isCoarse()) setActive(true);
          }}
          onBlur={(e) => {
            if (!isCoarse() && !stageRef.current?.contains(e.relatedTarget)) setActive(false);
          }}
        >
          <canvas ref={canvasRef} className="hfig-canvas" aria-hidden="true" />
          <p id="hfig-desc" className="sr-only">
            {t('srDesc')}
          </p>

          <div className="hfig-labels" aria-hidden="true">
            {DIMS.map((d) => (
              <span key={d.id} ref={(el) => (labelRefs.current[d.id] = el)} className={`hfig-dim hfig-dim-${d.id}`}>
                <small>{t(d.key)}</small>
                {localDigits(d.value, lang)} m
              </span>
            ))}
            {['N', 'E', 'S', 'W'].map((c) => (
              <span key={c} ref={(el) => (labelRefs.current[c] = el)} className={`hfig-compass${c === 'N' ? ' is-north' : ''}`}>
                {c}
              </span>
            ))}
            <span ref={(el) => (labelRefs.current.sun = el)} className={`hfig-sun${sunUp ? '' : ' is-moon'}`} title={sunUp ? t('sunTitle') : t('moonTitle')}>
              <i aria-hidden="true" />
              {t(sunUp ? 'sun' : 'moon', { az: localDigits(az, lang) })}
            </span>
          </div>

          <svg className="hfig-leader" aria-hidden="true" data-on={view ? 'true' : 'false'}>
            <line ref={lineRef} x1="0" y1="0" x2="0" y2="0" />
            <circle ref={dotRef} r="4" cx="-20" cy="-20" />
          </svg>

          <div className="hfig-callout-slot" aria-live="polite">
            {view && (
              <div ref={calloutRef} key={`${view}-${lang}`} className="hfig-callout">
                <p className="hfig-callout-k">
                  {t('rowInspect')} · {localDigits(VIEWS.indexOf(view) + 1, lang)}/{localDigits(VIEWS.length, lang)}
                </p>
                <h3>{t(`${view}T`)}</h3>
                <p>{t(`${view}X`)}</p>
                {view === 'gear' && gear !== 'down' && <p className="hfig-callout-note">{t('gearUpNote')}</p>}
              </div>
            )}
          </div>

          {status !== 'ready' && (
            <div className="hfig-loading" role="status">
              {status === 'error' ? (
                <>
                  <p>{t('unavailable')}</p>
                  <button type="button" className="hfig-key" onClick={() => setRetry((n) => n + 1)}>
                    <span>{t('retry')}</span>
                  </button>
                </>
              ) : (
                <p>
                  <span className="hfig-loading-bar" aria-hidden="true" />
                  {t('loading')}
                </p>
              )}
            </div>
          )}

          <div className="hfig-hint" aria-hidden="true">
            {hint}
          </div>
          {active && coarse && (
            <button type="button" className="hfig-done" onClick={() => setActive(false)}>
              {t('done')}
            </button>
          )}
          <div className="hfig-scan" aria-hidden="true" />
        </div>

        <div className="hfig-foot">
          <p ref={readoutRef} className="hfig-readout" aria-hidden="true">
            {t('phase_gate')}
          </p>
          <dl className="hfig-block">
            <div>
              <dt>{t('tbDrawn')}</dt>
              <dd>{t('tbBy')}</dd>
            </div>
            <div>
              <dt>{t('tbScale')}</dt>
              <dd>
                <abbr title={t('tbNtsLong')}>{t('tbNts')}</abbr>
              </dd>
            </div>
            <div>
              <dt>{t('tbSheet')}</dt>
              <dd>{t('tbSheetV')}</dd>
            </div>
            <div>
              <dt>{t('tbDate')}</dt>
              <dd>{bsDate}</dd>
            </div>
          </dl>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      <div className="hfig-controls">
        <div className="hfig-row hfig-row-phases" ref={phaseRowRef}>
          <span className="hfig-row-name">{t('rowPhases')}</span>
          <div className="hfig-row-keys">
            {PHASES.map((id, i) => (
              <Key key={id} k={localDigits(i + 1, lang)} label={t(`phase_${id}`)} current={phase === i} className={phase === i ? 'is-current' : i < phase ? 'is-done' : ''} onClick={() => goPhase(i)} />
            ))}
            <Key k="Space" label={playLabel} pressed={playing} className="hfig-key-play" onClick={togglePlay} />
          </div>
        </div>
        <div className="hfig-row">
          <span className="hfig-row-name">{t('rowSystems')}</span>
          <div className="hfig-row-keys">
            <Key k="G" label={t('gear')} pressed={gear !== 'up'} onClick={toggleGear} />
            <Key k="E" label={t('engines')} pressed={enginesOn} onClick={toggleEngines} />
            <Key k="D" label={t('drawing')} pressed={drawing} onClick={toggleDrawing} />
            <Key k="I" label={t('inspect')} pressed={!!view} onClick={toggleInspect} />
            <Key k="T" label={t('turntable')} pressed={autoTurn} onClick={toggleTurn} />
            <Key k="0" label={t('reset')} onClick={resetView} />
          </div>
        </div>
        {view && (
          <div className="hfig-row hfig-row-inspect">
            <span className="hfig-row-name">{t('rowInspect')}</span>
            <div className="hfig-row-keys">
              {VIEWS.map((id) => (
                <Key key={id} label={t(`view_${id}`)} pressed={view === id} onClick={() => chooseView(id)} />
              ))}
            </div>
          </div>
        )}
        <div className="hfig-row">
          <span className="hfig-row-name">{t('rowLights')}</span>
          <div className="hfig-row-keys">
            <Key k="L" label={t('lightsAuto')} pressed={!lightsManual} onClick={lightsAuto} />
            {LIGHTS.map((id) => (
              <Key key={id} label={t(`light_${id}`)} pressed={!!lights[id]} className={`hfig-light hfig-light-${id}`} onClick={() => toggleLight(id)} />
            ))}
          </div>
        </div>
      </div>

      <figcaption className="hfig-caption">
        {festive && (
          <p className="hfig-festive-note">
            <span className="hfig-marigold" aria-hidden="true" />
            {t(festive === 'dashain' ? 'dashainNote' : 'tiharNote')}
          </p>
        )}
        <p>
          <span className="hfig-caption-lead">{t('captionLead')}</span>
          {t('caption')} {t(sunUp ? 'captionSun' : 'captionMoon')}
        </p>
        <p className="hfig-credit">
          {t('credit', { license: '\u0000' })
            .split('\u0000')
            .flatMap((part, i) =>
              i === 0
                ? [part]
                : [
                    <a key="lic" href={LICENSE} target="_blank" rel="noreferrer">
                      CC BY 4.0
                    </a>,
                    part,
                  ]
            )}
        </p>
        {viewLabel && <span className="sr-only">{viewLabel}</span>}
      </figcaption>
    </figure>
  );
}
