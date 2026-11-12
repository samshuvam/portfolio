import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowCounterClockwiseIcon, MoonIcon, PauseIcon, PlayIcon, PlusIcon } from '@phosphor-icons/react';
import dict from '../../i18n/ui/lab';
import { localDigits, useLang, useT } from '../../i18n';
import { Term } from '../ui/Term';
import { sound } from '../../lib/sound';
import { reducedMotion } from '../../lib/motion';

// Illustrative model of the bio-memory idea: retention decays as
// R = e^(-dt / S). Each recall resets it and makes it sturdier (S grows);
// each night of "sleep" consolidates (S grows a little more).

const HOURS = 168;
const W = 560;
const H = 240;
const S0 = 14;
const VECTORS = 1024;

function simulate({ sleep, recalls }) {
  const events = [
    ...recalls.map((t) => ({ t, kind: 'recall' })),
    ...(sleep ? Array.from({ length: 7 }, (_, d) => ({ t: 22 + d * 24, kind: 'sleep' })) : []),
  ].sort((a, b) => a.t - b.t);
  const pts = [];
  let S = S0;
  let last = 0;
  let base = 1;
  let e = 0;
  for (let t = 0; t <= HOURS; t += 0.5) {
    while (e < events.length && events[e].t <= t) {
      const ev = events[e];
      const r = base * Math.exp(-(ev.t - last) / S);
      if (ev.kind === 'recall') {
        S *= 1.9;
        base = 1;
      } else {
        S *= 1.35;
        base = r;
      }
      last = ev.t;
      e++;
    }
    pts.push([t, base * Math.exp(-(t - last) / S)]);
  }
  return { pts, events };
}

const x = (t) => (t / HOURS) * W;
const y = (r) => H - r * (H - 16) - 8;

export default function MemoryLab() {
  const t = useT(dict);
  const lang = useLang();
  const [time, setTime] = useState(48);
  const [sleep, setSleep] = useState(true);
  const [recalls, setRecalls] = useState([30]);
  const [playing, setPlaying] = useState(false);
  const timeRef = useRef(time);
  timeRef.current = time;

  const { pts, events } = useMemo(() => simulate({ sleep, recalls }), [sleep, recalls]);
  const path = pts.map(([pt, r], i) => `${i ? 'L' : 'M'}${x(pt).toFixed(1)} ${y(r).toFixed(1)}`).join('');
  const area = `${path}L${W} ${H}L0 ${H}Z`;
  const naive = useMemo(
    () =>
      Array.from({ length: 80 }, (_, i) => {
        const pt = (i / 79) * HOURS;
        return `${i ? 'L' : 'M'}${x(pt).toFixed(1)} ${y(Math.exp(-pt / S0)).toFixed(1)}`;
      }).join(''),
    [],
  );
  const now = pts[Math.min(pts.length - 1, Math.round(time * 2))][1];
  const pct = Math.round(now * 100);
  const kept = Math.round(VECTORS * Math.max(now, 0.04));
  const pruned = VECTORS - kept;
  const d = (n) => localDigits(n, lang);
  const timeLabel = time < 48 ? t('hours', { n: d(time) }) : t('days', { n: d((time / 24).toFixed(1)) });

  // "Play the week": time runs forward at a day per second.
  useEffect(() => {
    if (!playing) return undefined;
    if (reducedMotion()) {
      setTime(HOURS);
      setPlaying(false);
      return undefined;
    }
    let raf = 0;
    let last = performance.now();
    let clock = timeRef.current >= HOURS ? 0 : timeRef.current;
    const tick = (ts) => {
      const dt = Math.min(0.1, (ts - last) / 1000);
      last = ts;
      if (!document.hidden) {
        clock = Math.min(HOURS, clock + dt * 24);
        const next = Math.floor(clock);
        setTime(next);
        if (next >= HOURS) {
          setPlaying(false);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const addRecall = () => {
    setRecalls((r) => [...new Set([...r, time])].sort((a, b) => a - b));
    sound.click();
  };

  return (
    <div className="lab-demo">
      <div className="lab-controls">
        <label className="lab-slider">
          <span>
            {t('memTime')} <b>{timeLabel}</b>
          </span>
          <input type="range" min="0" max={HOURS} value={time} aria-valuetext={timeLabel} onChange={(e) => (setPlaying(false), setTime(+e.target.value))} />
        </label>
        <div className="lab-buttons">
          <button type="button" className="chip lab-toggle" aria-pressed={playing} onClick={() => setPlaying((p) => !p)}>
            {playing ? <PauseIcon size={13} weight="fill" aria-hidden="true" /> : <PlayIcon size={13} weight="fill" aria-hidden="true" />}
            {playing ? t('memPause') : t('memPlay')}
          </button>
          <button type="button" className={`chip lab-toggle ${sleep ? 'is-on' : ''}`} aria-pressed={sleep} onClick={() => setSleep(!sleep)}>
            <MoonIcon size={13} weight="fill" aria-hidden="true" />
            {t('sleep')}
          </button>
          <button type="button" className="chip lab-toggle" onClick={addRecall}>
            <PlusIcon size={13} weight="bold" aria-hidden="true" />
            {t('recallAt', { n: d(time) })}
          </button>
          <button type="button" className="chip lab-toggle" onClick={() => setRecalls([])} disabled={!recalls.length}>
            <ArrowCounterClockwiseIcon size={13} weight="bold" aria-hidden="true" />
            {t('clear')}
          </button>
        </div>
      </div>

      <figure className="lab-figure">
        <svg viewBox={`-30 -10 ${W + 44} ${H + 42}`} className="lab-chart" role="img" aria-label={t('memAria', { n: d(time), p: d(pct) })}>
          <defs>
            <linearGradient id="mem-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--accent)" stopOpacity="0.32" />
              <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {Array.from({ length: 7 }, (_, n) => (
            <rect key={n} x={x(n * 24 + 22)} y="0" width={x(8)} height={H} className="lab-night" />
          ))}
          {[0.25, 0.5, 0.75, 1].map((r) => (
            <g key={r}>
              <path d={`M0 ${y(r)}H${W}`} className="lab-gridline" />
              <text x="-8" y={y(r) + 4} textAnchor="end" className="lab-axis">
                {d(Math.round(r * 100))}
              </text>
            </g>
          ))}
          {Array.from({ length: 8 }, (_, n) => (
            <text key={n} x={x(n * 24)} y={H + 22} textAnchor="middle" className="lab-axis">
              {n === 0 ? t('axisLearn') : t('axisDay', { n: d(n) })}
            </text>
          ))}
          <path d={area} fill="url(#mem-area)" />
          <path d={naive} className="lab-naive" />
          <path d={path} className="lab-curve" />
          {events.map((ev) => (
            <path key={`${ev.kind}-${ev.t}`} d={`M${x(ev.t)} 0V${H}`} className={ev.kind === 'recall' ? 'lab-recall' : 'lab-sleep'} />
          ))}
          {recalls.map((r) => (
            <circle key={r} cx={x(r)} cy={y(1)} r="4.5" className="lab-recall-dot" />
          ))}
          <path d={`M${x(time)} 0V${H}`} className="lab-now" />
          <circle cx={x(time)} cy={y(now)} r="7" className="lab-now-dot" />
        </svg>
      </figure>

      <div className="lab-readout">
        <div>
          <p className="lab-big">{d(pct)}%</p>
          <p className="t-small text-ink-3">{t('retained')}</p>
        </div>
        <div className="lab-dots" aria-hidden="true">
          {Array.from({ length: 128 }, (_, i) => (
            <i key={i} className={i < Math.round(kept / 8) ? 'on' : ''} />
          ))}
        </div>
        <div>
          <p className="lab-mid">{t('keptPruned', { k: d(kept), p: d(pruned) })}</p>
          <p className="t-small text-ink-3">{t('ofVectors', { n: d('1,024') })}</p>
        </div>
      </div>
      <p className="lab-tip">{recalls.length >= 5 ? t('memJoke') : t('memTip')}</p>
      <p className="lab-note">
        {t('memNotePre')} <Term id="ebbinghaus">{t('memNoteTerm')}</Term>
        {t('memNotePost')}
      </p>
    </div>
  );
}
