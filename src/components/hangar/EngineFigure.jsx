import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowCounterClockwiseIcon, ArrowsOutLineHorizontalIcon, FlowerIcon, PauseIcon, PlayIcon, XIcon } from '@phosphor-icons/react';
import dict from '../../i18n/ui/engine';
import { localDigits, useLang, useT } from '../../i18n';
import { getState, useStore } from '../../lib/store';
import { useWorld } from '../../lib/world';
import { useWeather } from '../../lib/weather';
import { gsap, ScrollTrigger, reducedMotion } from '../../lib/motion';
import { noteJoke, toast } from '../../lib/eggs';
import './engine.css';

// Fig. 2: an interactive Rolls-Royce Trent XWB, drawn like an engineering
// figure. The Three.js scene (src/three/EngineScene.js) is loaded only when
// the figure comes near the viewport and renders only while it is on screen.
// Labels, leader lines and the readout are HTML on top of the canvas, moved
// every frame without React renders.

const STAGES = ['suck', 'squeeze', 'bang', 'blow'];
const OVERVIEW = ['fan', 'ipc', 'hpc', 'combustor', 'lpt', 'exhaust'];
const STAGE_PARTS = {
  suck: ['inlet', 'spinner', 'fan', 'ogv', 'bypass'],
  squeeze: ['ipc', 'hpc', 'shafts'],
  bang: ['injectors', 'combustor'],
  blow: ['hpt', 'ipt', 'lpt', 'reverser', 'exhaust'],
};
const ALL_PARTS = ['inlet', 'spinner', 'fan', 'ogv', 'bypass', 'ipc', 'hpc', 'shafts', 'injectors', 'combustor', 'hpt', 'ipt', 'lpt', 'reverser', 'exhaust', 'pylon'];
// How far the cutaway opens for each stage (0 closed, 1 fully open).
const STAGE_CUT = { suck: 0.34, squeeze: 0.56, bang: 0.63, blow: 1 };
const STAGE_THROTTLE = { suck: 0.3, squeeze: 0.55, bang: 0.8, blow: 1 };
const DEFAULT_CUT = 0.62;
const TOUR_STEP = 6;
const MAX_THRUST_KN = 374.5; // XWB-84 rating, about 84,200 lbf
const SPECS = ['fan', 'bpr', 'opr', 'shafts', 'comp', 'turb', 'thrust', 'where'];

const pad2 = (n) => String(n).padStart(2, '0');
const festiveParam = () => {
  try {
    const f = new URLSearchParams(window.location.search).get('festival');
    return f === 'dashain' || f === 'kites';
  } catch {
    return false;
  }
};

// Very quiet synthesised engine: a filtered noise rush plus a low fan buzz.
// Created only after a gesture inside the figure and only if sound is on.
function createEngineSound() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let b = 0;
  for (let i = 0; i < len; i++) {
    b = 0.97 * b + 0.03 * (Math.random() * 2 - 1);
    data[i] = b * 6;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 0.7;
  band.frequency.value = 300;
  const rushGain = ctx.createGain();
  rushGain.gain.value = 0.7;
  noise.connect(band).connect(rushGain).connect(master);
  const buzz = ctx.createOscillator();
  buzz.type = 'sawtooth';
  buzz.frequency.value = 60;
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 500;
  const buzzGain = ctx.createGain();
  buzzGain.gain.value = 0.12;
  buzz.connect(low).connect(buzzGain).connect(master);
  const whine = ctx.createOscillator();
  whine.type = 'sine';
  whine.frequency.value = 900;
  const whineGain = ctx.createGain();
  whineGain.gain.value = 0.025;
  whine.connect(whineGain).connect(master);
  noise.start();
  buzz.start();
  whine.start();
  let suspendTimer = 0;
  return {
    update(n1, on) {
      const t = ctx.currentTime;
      const level = on ? 0.05 * (0.25 + 0.75 * n1) * Math.min(1, n1 * 6) : 0;
      master.gain.setTargetAtTime(level, t, on ? 0.25 : 0.12);
      band.frequency.setTargetAtTime(260 + 1500 * n1, t, 0.3);
      buzz.frequency.setTargetAtTime(38 + 120 * n1, t, 0.3);
      whine.frequency.setTargetAtTime(700 + 2600 * n1, t, 0.4);
      if (on) {
        clearTimeout(suspendTimer);
        suspendTimer = 0;
        if (ctx.state === 'suspended') ctx.resume();
      } else if (!suspendTimer && ctx.state === 'running') {
        suspendTimer = setTimeout(() => {
          suspendTimer = 0;
          ctx.suspend().catch(() => {});
        }, 600);
      }
    },
    close() {
      clearTimeout(suspendTimer);
      ctx.close().catch(() => {});
    },
  };
}

export default function EngineFigure() {
  const t = useT(dict);
  const lang = useLang();
  const world = useWorld();
  const weather = useWeather();
  const soundOn = useStore((s) => s.sound);

  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const svgRef = useRef(null);
  const labelEls = useRef(new Map());
  const leaderEls = useRef(new Map());
  const tabEls = useRef(new Map());
  const readout = useRef({});
  const visibleRef = useRef(false);
  const soundRef = useRef(null);
  const tourRef = useRef(null);
  const toastedRef = useRef(false);
  const hoverRef = useRef(null);

  const [status, setStatus] = useState('idle'); // idle | loading | ready | failed
  const [stage, setStage] = useState(null);
  const [cut, setCut] = useState(0);
  const [exploded, setExploded] = useState(false);
  const [throttle, setThrottle] = useState(0);
  const [touring, setTouring] = useState(false);
  const [hover, setHover] = useState(null);
  const [pinned, setPinned] = useState(null);
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches);
  const [reduced] = useState(() => reducedMotion());
  const festive = world.festivals.active?.id === 'dashain' || festiveParam();

  const labelIds = useMemo(() => {
    const base = stage ? STAGE_PARTS[stage] : OVERVIEW;
    return pinned && !base.includes(pinned) ? [...base, pinned] : base;
  }, [stage, pinned]);
  const labelIdsRef = useRef(labelIds);
  labelIdsRef.current = labelIds;
  const compactRef = useRef(compact);
  compactRef.current = compact;
  const tRef = useRef(t);
  tRef.current = t;
  const langRef = useRef(lang);
  langRef.current = lang;

  // ---- phone layout ----
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const on = () => setCompact(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // ---- per-frame overlay: labels, leaders, readout, sound ----
  const lastReadout = useRef(0);
  const onFrame = useCallback((scene) => {
    const { w, h } = scene.state.size;
    const small = compactRef.current;
    const anchors = scene.projectAnchors();
    const items = [];
    for (const a of anchors) {
      const el = labelEls.current.get(a.id);
      const line = leaderEls.current.get(a.id);
      if (!el || !line) continue;
      const onScreen = a.visible && a.x > -20 && a.x < w + 20 && a.y > -20 && a.y < h + 20;
      if (!onScreen) {
        el.style.opacity = '0';
        line.style.opacity = '0';
        continue;
      }
      let dx = a.x - a.ax;
      let dy = a.y - a.ay;
      const len = Math.hypot(dx, dy);
      if (len < 6) {
        dx = 0.3;
        dy = -1;
      } else {
        dx /= len;
        dy /= len;
      }
      const reach = small ? 26 : 58;
      const side = dx >= 0 ? 1 : -1;
      items.push({ a, el, line, side, lx: a.x + dx * reach + side * (small ? 4 : 14), ly: a.y + dy * reach });
    }
    // Keep labels on one side from overlapping.
    const gap = small ? 26 : 30;
    [-1, 1].forEach((side) => {
      const list = items.filter((i) => i.side === side).sort((p, q) => p.ly - q.ly);
      for (let i = 1; i < list.length; i++) if (list[i].ly - list[i - 1].ly < gap) list[i].ly = list[i - 1].ly + gap;
      for (let i = list.length - 1; i >= 0; i--) {
        const max = i === list.length - 1 ? h - 16 : list[i + 1].ly - gap;
        if (list[i].ly > max) list[i].ly = max;
        if (list[i].ly < 16) list[i].ly = 16;
      }
    });
    for (const it of items) {
      const width = it.el.offsetWidth;
      let x = it.side > 0 ? it.lx : it.lx - width;
      x = Math.max(6, Math.min(w - width - 6, x));
      it.el.style.transform = `translate3d(${x.toFixed(1)}px, ${(it.ly - 12).toFixed(1)}px, 0)`;
      it.el.style.opacity = '';
      const joinX = it.side > 0 ? x : x + width;
      it.line.setAttribute('points', `${it.a.x.toFixed(1)},${it.a.y.toFixed(1)} ${(joinX - it.side * 8).toFixed(1)},${it.ly.toFixed(1)} ${joinX.toFixed(1)},${it.ly.toFixed(1)}`);
      it.line.style.opacity = '';
      const dot = it.line.nextSibling;
      if (dot) {
        dot.setAttribute('cx', it.a.x.toFixed(1));
        dot.setAttribute('cy', it.a.y.toFixed(1));
      }
    }

    // Readout at ~12 Hz.
    const now = performance.now();
    if (now - lastReadout.current > 80) {
      lastReadout.current = now;
      const n1 = scene.n1;
      const st = scene.state;
      const r = readout.current;
      const L = langRef.current;
      const tt = tRef.current;
      const q = Math.max(0, Math.min(1, (n1 - 0.2) / 0.78));
      const thrust = st.started && n1 > 0.17 ? MAX_THRUST_KN * (0.04 + 0.96 * Math.pow(q, 1.7)) : 0;
      if (r.n1) r.n1.textContent = localDigits((n1 * 100).toFixed(1), L);
      if (r.n1bar) r.n1bar.style.transform = `scaleX(${n1.toFixed(3)})`;
      if (r.thrust) r.thrust.textContent = localDigits(Math.round(thrust).toLocaleString('en-US'), L);
      if (r.lbf) r.lbf.textContent = localDigits(Math.round(thrust * 224.809).toLocaleString('en-US'), L);
      const key = !st.started ? 'off' : n1 < 0.1 ? 'start' : n1 < 0.18 ? 'lightup' : n1 < 0.4 ? 'idle' : n1 < 0.85 ? 'climb' : 'takeoff';
      if (r.status && r.status.dataset.key !== key) {
        r.status.dataset.key = key;
        r.status.textContent = tt(`st.${key}`);
      }
      // Scale bar: a round length that lands between ~56 and ~130 px.
      const ppm = scene.pxPerMetre();
      const metres = [0.5, 1, 2].find((m) => m * ppm >= 56) || 2;
      if (r.scale) r.scale.style.width = `${Math.round(metres * ppm)}px`;
      if (r.scaleLabel) r.scaleLabel.textContent = `${localDigits(metres, L)} m`;
      soundRef.current?.update(n1, visibleRef.current && !document.hidden && getState().sound);
    }
  }, []);

  // ---- lazy scene ----
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return undefined;
    let cancelled = false;
    let scene = null;
    let ro = null;
    let visIO = null;
    const theme = () => (document.documentElement.dataset.theme === 'night' ? 'night' : 'day');
    const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#2f7a52';
    const mo = new MutationObserver(() => {
      scene?.setTheme(theme());
      scene?.setAccent(accent());
    });
    const onVisibility = () => scene?.setActive(visibleRef.current && !document.hidden);

    const boot = () => {
      setStatus('loading');
      import('../../three/EngineScene')
        .then(({ createEngineScene }) => {
          if (cancelled) return;
          const low = window.matchMedia('(max-width: 820px), (pointer: coarse)').matches;
          try {
            scene = createEngineScene(canvasRef.current, { low, reduced, onFrame });
          } catch {
            setStatus('failed');
            return;
          }
          sceneRef.current = scene;
          scene.setTheme(theme());
          scene.setAccent(accent());
          const rect = stageEl.getBoundingClientRect();
          scene.resize(rect.width, rect.height);
          ro = new ResizeObserver(([entry]) => {
            const { width, height } = entry.contentRect;
            scene.resize(width, height);
          });
          ro.observe(stageEl);
          mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style', 'data-palette'] });
          visIO = new IntersectionObserver(
            ([entry]) => {
              visibleRef.current = entry.isIntersecting;
              scene.setActive(entry.isIntersecting && !document.hidden);
              if (entry.isIntersecting && !scene.state.started) {
                // First sight: the engine starts and the nacelle opens.
                scene.start();
                setCut(DEFAULT_CUT);
              }
              if (!entry.isIntersecting) soundRef.current?.update(0, false);
            },
            { threshold: 0.08 },
          );
          visIO.observe(stageEl);
          document.addEventListener('visibilitychange', onVisibility);
          // Reduced motion: no start-up sequence, the static cutaway is the figure.
          if (reduced) {
            scene.start();
            setCut(DEFAULT_CUT);
          }
          setStatus('ready');
        })
        .catch(() => !cancelled && setStatus('failed'));
    };

    const nearIO = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        nearIO.disconnect();
        boot();
      },
      { rootMargin: '600px 0px' },
    );
    nearIO.observe(stageEl);

    return () => {
      cancelled = true;
      nearIO.disconnect();
      visIO?.disconnect();
      ro?.disconnect();
      mo.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      scene?.dispose();
      sceneRef.current = null;
      soundRef.current?.close();
      soundRef.current = null;
    };
  }, [onFrame, reduced]);

  // ---- push React state into the scene ----
  useEffect(() => sceneRef.current?.setStage(stage), [stage, status]);
  useEffect(() => sceneRef.current?.setCut(cut), [cut, status]);
  useEffect(() => sceneRef.current?.setExploded(exploded), [exploded, status]);
  useEffect(() => sceneRef.current?.setThrottle(throttle), [throttle, status]);
  useEffect(() => sceneRef.current?.setLabels(labelIds), [labelIds, status]);
  useEffect(() => sceneRef.current?.setHover(hover), [hover, status]);
  useEffect(() => sceneRef.current?.setSelected(pinned), [pinned, status]);
  useEffect(() => sceneRef.current?.setFestive(festive), [festive, status]);
  // Wide layouts keep the info card at the lower left: shift the drawing right.
  useEffect(() => sceneRef.current?.setShift(compact ? 0 : 0.1), [compact, status]);

  // Scroll: the engine turns a little on its turntable as the page passes it.
  useEffect(() => {
    if (status !== 'ready' || reduced) return undefined;
    const st = ScrollTrigger.create({
      trigger: stageRef.current,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (self) => sceneRef.current?.setScroll(self.progress),
    });
    return () => st.kill();
  }, [status, reduced]);

  // Sound off in the store: fade out now.
  useEffect(() => {
    if (!soundOn) soundRef.current?.update(0, false);
  }, [soundOn]);

  // A first gesture inside the figure may start the (very quiet) engine sound.
  const wakeSound = useCallback(() => {
    if (soundRef.current || !getState().sound) return;
    try {
      soundRef.current = createEngineSound();
    } catch {
      soundRef.current = null;
    }
  }, []);

  // Full take-off thrust: one toast per visit.
  useEffect(() => {
    if (throttle >= 0.99 && !toastedRef.current && status === 'ready') {
      toastedRef.current = true;
      toast(t('toast.to.title'), t('toast.to.body'));
    }
  }, [throttle, status, t]);

  useEffect(() => {
    if (stage === 'bang') noteJoke('engine-bang');
  }, [stage]);

  // ---- stage selection and the guided tour ----
  const chooseStage = useCallback((next, { fromTour = false } = {}) => {
    if (!fromTour) setTouring(false);
    setStage(next);
    setPinned(null);
    if (next) {
      setCut((c) => Math.max(c, STAGE_CUT[next]));
      if (fromTour) setThrottle(STAGE_THROTTLE[next]);
    }
  }, []);

  useEffect(() => {
    if (!touring) {
      tourRef.current?.kill();
      tourRef.current = null;
      tabEls.current.forEach((el) => el.style.setProperty('--p', '0'));
      return undefined;
    }
    const startAt = Math.max(0, STAGES.indexOf(stage));
    const tl = gsap.timeline({
      onComplete: () => {
        setTouring(false);
        setStage(null);
        setThrottle(0.3);
      },
    });
    STAGES.slice(startAt).forEach((s) => {
      const prog = { p: 0 };
      tl.call(() => chooseStage(s, { fromTour: true }));
      tl.to(prog, {
        p: 1,
        duration: TOUR_STEP,
        ease: 'none',
        onUpdate: () => tabEls.current.get(s)?.style.setProperty('--p', prog.p.toFixed(3)),
      });
      tl.call(() => tabEls.current.get(s)?.style.setProperty('--p', '0'));
    });
    tourRef.current = tl;
    return () => {
      tl.kill();
      tabEls.current.forEach((el) => el.style.setProperty('--p', '0'));
    };
    // The tour starts from wherever the visitor is; it must not restart on every stage change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [touring]);

  // ---- pointer: orbit inside the figure, tap or hover to pick ----
  const drag = useRef(null);
  const onPointerDown = (e) => {
    wakeSound();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), v: 0, moved: false, type: e.pointerType };
    sceneRef.current?.touch();
  };
  const onPointerMove = (e) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const d = drag.current;
    if (d && d.id === e.pointerId) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved) {
        if (Math.hypot(dx, dy) < 6) return;
        // On touch a mostly vertical swipe belongs to the page.
        if (d.type !== 'mouse' && Math.abs(dy) > Math.abs(dx)) {
          drag.current = null;
          return;
        }
        d.moved = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* capture is optional */
        }
      }
      const now = performance.now();
      const stepX = e.clientX - d.lx;
      scene.orbit(-stepX * 0.0065, d.type === 'mouse' ? (e.clientY - (d.ly ?? d.y)) * 0.0045 : 0);
      d.v = (-stepX * 0.0065) / Math.max(1, now - d.lt) * 16;
      d.lx = e.clientX;
      d.ly = e.clientY;
      d.lt = now;
      return;
    }
    if (e.pointerType === 'mouse') {
      const rect = e.currentTarget.getBoundingClientRect();
      const id = scene.pick(e.clientX - rect.left, e.clientY - rect.top);
      if (id !== hoverRef.current) {
        hoverRef.current = id;
        setHover(id);
      }
    }
  };
  const onPointerUp = (e) => {
    const d = drag.current;
    drag.current = null;
    const scene = sceneRef.current;
    if (!d || !scene) return;
    if (d.moved) {
      if (!reduced) scene.fling(d.v);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const id = scene.pick(e.clientX - rect.left, e.clientY - rect.top);
    setPinned((p) => (id && p !== id ? id : null));
  };
  const onPointerLeave = () => {
    if (hoverRef.current) {
      hoverRef.current = null;
      setHover(null);
    }
  };

  const onKeyDown = (e) => {
    const scene = sceneRef.current;
    wakeSound();
    const k = e.key;
    let handled = true;
    if (k >= '1' && k <= '4') chooseStage(STAGES[+k - 1]);
    else if (k === '0') chooseStage(null);
    else if (k === 'ArrowLeft') scene?.orbit(0.18, 0);
    else if (k === 'ArrowRight') scene?.orbit(-0.18, 0);
    else if (k === 'ArrowUp') scene?.orbit(0, -0.12);
    else if (k === 'ArrowDown') scene?.orbit(0, 0.12);
    else if (k === 'c' || k === 'C') setCut((c) => (c > 0.05 ? 0 : DEFAULT_CUT));
    else if (k === 'e' || k === 'E') setExploded((v) => !v);
    else if (k === 't' || k === 'T') setTouring((v) => !v);
    else if (k === '+' || k === '=') setThrottle((v) => Math.min(1, +(v + 0.1).toFixed(2)));
    else if (k === '-' || k === '_') setThrottle((v) => Math.max(0, +(v - 0.1).toFixed(2)));
    else if (k === 'r' || k === 'R') scene?.resetView();
    else if (k === 'Escape' && pinned) setPinned(null);
    else handled = false;
    if (handled) e.preventDefault();
  };

  // ---- copy for the info card ----
  const focus = hover || pinned;
  const stageIndex = stage ? STAGES.indexOf(stage) + 1 : 0;
  const card = focus
    ? { key: `p-${focus}`, kicker: t('card.part', { n: localDigits(pad2(ALL_PARTS.indexOf(focus) + 1), lang) }), title: t(`part.${focus}.name`), text: t(`part.${focus}.text`) }
    : stage
      ? { key: `s-${stage}`, kicker: t('card.stage', { n: localDigits(stageIndex, lang), total: localDigits(4, lang) }), title: t(`stage.${stage}.title`), text: t(`stage.${stage}.text`), joke: t(`stage.${stage}.joke`) }
      : { key: 'intro', kicker: t('card.intro'), title: t('intro.title'), text: t('intro.text') };

  const liveText = focus ? `${t(`part.${focus}.name`)}. ${t(`part.${focus}.text`)}` : stage ? `${t('card.stage', { n: stageIndex, total: 4 })}: ${t(`stage.${stage}.title`)}. ${t(`stage.${stage}.text`)}` : '';

  const throttlePct = Math.round(throttle * 100);
  const n1Target = 22 + 76 * throttle;
  const throttleLabel = throttle < 0.2 ? t('c.idle') : throttle < 0.85 ? t('c.climb') : t('c.to');
  const npt = `${pad2(world.npt.hour)}:${pad2(world.npt.minute)}`;
  const oat = weather?.temp ?? null;

  const cardInfo = (
    <div className="eng-card" key={card.key} aria-hidden="true">
      <p className="eng-card__kicker">{card.kicker}</p>
      <h4 className="eng-card__title">{card.title}</h4>
      <p className="eng-card__text">{card.text}</p>
      {card.joke ? (
        <p className="eng-card__joke">
          <span aria-hidden="true">*</span> {card.joke}
        </p>
      ) : null}
      {pinned && focus === pinned ? (
        <button type="button" className="eng-card__close" onClick={() => setPinned(null)} aria-label={t('c.close')}>
          <XIcon size={16} weight="bold" />
        </button>
      ) : null}
    </div>
  );

  return (
    <figure
      ref={rootRef}
      className={`eng ${status === 'ready' ? 'is-ready' : ''} ${exploded ? 'is-exploded' : ''} ${compact ? 'is-compact' : ''}`}
      data-stage={stage || 'all'}
      aria-labelledby="eng-title"
    >
      <header className="eng-head">
        <span className="eng-head__fig">{t('fig')}</span>
        <h3 className="eng-head__name" id="eng-title">
          {t('name')}
        </h3>
        <span className="eng-head__meta">
          <span>SUV-1478</span>
          <span>{t('head.engine')}</span>
          <span>
            {localDigits(npt, lang)} {t('ro.npt')}
          </span>
        </span>
      </header>

      <div
        ref={stageRef}
        className="eng-stage"
        tabIndex={0}
        role="group"
        aria-roledescription={t('aria.role')}
        aria-label={t('aria.stage')}
        aria-describedby="eng-keys"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
        onPointerLeave={onPointerLeave}
        onKeyDown={onKeyDown}
        data-hovering={hover ? '' : undefined}
      >
        <span className="eng-stage__word" aria-hidden="true" key={stage || 'all'}>
          {stage ? t(`stage.${stage}.word`) : t('stage.all.word')}
        </span>
        <canvas ref={canvasRef} className="eng-canvas" aria-hidden="true" />
        <span className="eng-ticks" aria-hidden="true" />

        <svg ref={svgRef} className="eng-leaders" aria-hidden="true">
          {labelIds.map((id) => (
            <g key={id} className={`eng-leader ${focus === id ? 'is-on' : ''}`}>
              <polyline
                ref={(el) => {
                  if (el) leaderEls.current.set(id, el);
                  else leaderEls.current.delete(id);
                }}
                style={{ opacity: 0 }}
              />
              <circle r={focus === id ? 4 : 2.6} />
            </g>
          ))}
        </svg>
        <div className="eng-labels">
          {labelIds.map((id) => (
            <button
              key={id}
              type="button"
              ref={(el) => {
                if (el) labelEls.current.set(id, el);
                else labelEls.current.delete(id);
              }}
              className={`eng-tag ${focus === id ? 'is-on' : ''}`}
              style={{ opacity: 0 }}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onClick={() => setPinned((p) => (p === id ? null : id))}
              onMouseEnter={() => setHover(id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(id)}
              onBlur={() => setHover(null)}
              aria-pressed={pinned === id}
              aria-label={t(`part.${id}.name`)}
            >
              <span className="eng-tag__n">{localDigits(pad2(ALL_PARTS.indexOf(id) + 1), lang)}</span>
              <span className="eng-tag__t">{t(`part.${id}.name`)}</span>
            </button>
          ))}
        </div>

        <div className="eng-readout" aria-hidden="true">
          <div className="eng-ro eng-ro--n1">
            <span className="eng-ro__k">{t('ro.n1')}</span>
            <span className="eng-ro__v">
              <b ref={(el) => (readout.current.n1 = el)}>0.0</b> %
            </span>
            <span className="eng-ro__bar">
              <i ref={(el) => (readout.current.n1bar = el)} />
            </span>
          </div>
          <div className="eng-ro">
            <span className="eng-ro__k">
              {t('ro.thrust')} <em>{t('ro.est')}</em>
            </span>
            <span className="eng-ro__v">
              <b ref={(el) => (readout.current.thrust = el)}>0</b> kN
            </span>
            <span className="eng-ro__sub">
              <span ref={(el) => (readout.current.lbf = el)}>0</span> lbf
            </span>
          </div>
          <div className="eng-ro">
            <span className="eng-ro__k">{t('ro.status')}</span>
            <span className="eng-ro__v eng-ro__status" ref={(el) => (readout.current.status = el)} data-key="off">
              {t('st.off')}
            </span>
          </div>
          {oat !== null ? (
            <div className="eng-ro" title={t('ro.oatTitle')}>
              <span className="eng-ro__k">{t('ro.oat')}</span>
              <span className="eng-ro__v">
                <b>{localDigits(oat, lang)}</b> °C
              </span>
              <span className="eng-ro__sub">{t('ro.oatWhere')}</span>
            </div>
          ) : null}
        </div>

        <div className="eng-scale" aria-hidden="true">
          <span className="eng-scale__bar" ref={(el) => (readout.current.scale = el)} />
          <span className="eng-scale__t" ref={(el) => (readout.current.scaleLabel = el)}>
            1 m
          </span>
        </div>

        {festive ? (
          <p className="eng-festive">
            <FlowerIcon size={14} weight="fill" aria-hidden="true" />
            <span>{t('dashain.tag')}</span>
          </p>
        ) : null}

        {!compact ? cardInfo : null}

        {status !== 'ready' && status !== 'failed' ? (
          <p className="eng-loading" role="status">
            <span className="eng-loading__spin" aria-hidden="true" />
            {t('loading')}
          </p>
        ) : null}
        {status === 'failed' ? <p className="eng-loading eng-loading--fail">{t('fallback')}</p> : null}

        <p className="eng-hint" aria-hidden="true">
          {compact ? t('hint.touch') : t('hint.drag')}
        </p>
      </div>

      {compact ? <div className="eng-card-wrap">{cardInfo}</div> : null}
      <p className="sr-only" aria-live="polite">
        {liveText}
      </p>

      <div className="eng-bar">
        <div className="eng-tabs" role="group" aria-label={t('c.stages')}>
          <button type="button" className={`eng-tab eng-tab--all ${!stage ? 'is-on' : ''}`} aria-pressed={!stage} onClick={() => chooseStage(null)}>
            <span className="eng-tab__n">{localDigits('00', lang)}</span>
            <span className="eng-tab__w">{t('c.overview')}</span>
          </button>
          {STAGES.map((s, i) => (
            <button
              key={s}
              type="button"
              ref={(el) => {
                if (el) tabEls.current.set(s, el);
                else tabEls.current.delete(s);
              }}
              className={`eng-tab ${stage === s ? 'is-on' : ''}`}
              aria-pressed={stage === s}
              onClick={() => chooseStage(s)}
            >
              <span className="eng-tab__n">{localDigits(pad2(i + 1), lang)}</span>
              <span className="eng-tab__w">{t(`stage.${s}.word`)}</span>
              <span className="eng-tab__p" aria-hidden="true" />
            </button>
          ))}
          <button type="button" className={`eng-play ${touring ? 'is-on' : ''}`} aria-pressed={touring} onClick={() => setTouring((v) => !v)}>
            {touring ? <PauseIcon size={16} weight="fill" aria-hidden="true" /> : <PlayIcon size={16} weight="fill" aria-hidden="true" />}
            <span>{touring ? t('c.pause') : t('c.tour')}</span>
          </button>
        </div>

        <div className="eng-controls">
          <label className="eng-slider eng-slider--throttle">
            <span className="eng-slider__head">
              <span className="eng-slider__k">{t('c.throttle')}</span>
              <span className="eng-slider__v">
                {throttleLabel} · N1 {localDigits(n1Target.toFixed(0), lang)} %
              </span>
            </span>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={throttlePct}
              onPointerDown={wakeSound}
              onChange={(e) => {
                setTouring(false);
                setThrottle(+e.target.value / 100);
              }}
              aria-valuetext={`${throttleLabel}, N1 ${n1Target.toFixed(0)} %`}
              style={{ '--v': `${throttlePct}%` }}
            />
            <span className="eng-slider__ticks" aria-hidden="true">
              <span>{t('c.idle')}</span>
              <span>{t('c.climb')}</span>
              <span>{t('c.to')}</span>
            </span>
          </label>

          <label className="eng-slider">
            <span className="eng-slider__head">
              <span className="eng-slider__k">{t('c.cut')}</span>
              <span className="eng-slider__v">{localDigits(Math.round(cut * 100), lang)} %</span>
            </span>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={Math.round(cut * 100)}
              onChange={(e) => setCut(+e.target.value / 100)}
              aria-valuetext={`${Math.round(cut * 100)} %`}
              style={{ '--v': `${Math.round(cut * 100)}%` }}
            />
            <span className="eng-slider__ticks" aria-hidden="true">
              <span>{t('c.closed')}</span>
              <span>{t('c.open')}</span>
            </span>
          </label>

          <div className="eng-buttons">
            <button type="button" className={`eng-btn ${exploded ? 'is-on' : ''}`} aria-pressed={exploded} onClick={() => setExploded((v) => !v)}>
              <ArrowsOutLineHorizontalIcon size={18} weight="bold" aria-hidden="true" />
              <span>{t('c.explode')}</span>
            </button>
            <button
              type="button"
              className="eng-btn"
              onClick={() => {
                sceneRef.current?.resetView();
                setPinned(null);
              }}
            >
              <ArrowCounterClockwiseIcon size={18} weight="bold" aria-hidden="true" />
              <span>{t('c.reset')}</span>
            </button>
          </div>
        </div>
        <p className="eng-keys" id="eng-keys">
          {compact ? t('hint.touch') : t('hint.keys')}
        </p>
      </div>

      <figcaption className="eng-cap">
        <dl className="eng-specs">
          {SPECS.map((k) => (
            <div key={k} className="eng-spec">
              <dt>{t(`spec.${k}.k`)}</dt>
              <dd>{t(`spec.${k}.v`)}</dd>
            </div>
          ))}
        </dl>
        {festive ? <p className="eng-cap__festive">{t('dashain.text')}</p> : null}
        <p className="eng-cap__note">
          <b>{t('fig')}</b> {t('note')}
        </p>
      </figcaption>
    </figure>
  );
}
