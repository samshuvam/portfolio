import { useState } from 'react';
import dict from '../../i18n/ui/lab';
import { localDigits, useLang, useT } from '../../i18n';
import { Term } from '../ui/Term';
import { sound } from '../../lib/sound';

// An illustration of why segmented generation beats one big prompt on a
// small model. Evidence chunks arrive in retrieval order; the naive pipeline
// stuffs one window until it overflows, the segmented one gives each section
// of the template its own window. The +203% is the measured result.

const SECTIONS = [
  { key: 'secBackground', need: [520, 380, 300] },
  { key: 'secMethod', need: [640, 420] },
  { key: 'secResults', need: [560, 480, 360] },
  { key: 'secLimits', need: [300, 260] },
];
const ALL = SECTIONS.flatMap((s, si) => s.need.map((n, ci) => ({ n, si, ci })));
const TOTAL = ALL.reduce((a, c) => a + c.n, 0);
// Retrieval order interleaves sections: the first chunk of each, then the second...
const ORDER = [...ALL].sort((a, b) => a.ci - b.ci || a.si - b.si);
const PRESETS = [1024, 2048, 4096];

function run(budget) {
  let used = 0;
  const naive = ORDER.map((c) => {
    const fits = used + c.n <= budget;
    if (fits) used += c.n;
    return { ...c, fits };
  });
  const seg = SECTIONS.map((s) => {
    let u = 0;
    return s.need.map((n) => {
      const fits = u + n <= budget;
      if (fits) u += n;
      return { n, fits };
    });
  });
  const kept = (list) => list.filter((c) => c.fits).reduce((a, c) => a + c.n, 0);
  return { naive, seg, used, naiveKept: kept(naive), segKept: kept(seg.flat()) };
}

export default function TokenLab() {
  const t = useT(dict);
  const lang = useLang();
  const [budget, setBudget] = useState(2048);
  const { naive, seg, used, naiveKept, segKept } = run(budget);
  const d = (n) => localDigits(Number(n).toLocaleString('en-US'), lang);
  const naivePct = Math.round((naiveKept / TOTAL) * 100);
  const segPct = Math.round((segKept / TOTAL) * 100);

  return (
    <div className="lab-demo">
      <div className="lab-controls">
        <label className="lab-slider">
          <span>
            {t('tokWindowPre')} <Term id="context-window">{t('tokWindowTerm')}</Term> <b>{t('tokens', { n: d(budget) })}</b>
          </span>
          <input type="range" min="512" max="4096" step="128" value={budget} aria-valuetext={t('tokens', { n: d(budget) })} onChange={(e) => setBudget(+e.target.value)} />
        </label>
        <div className="lab-buttons" role="group" aria-label={t('tokPresets')}>
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className={`chip lab-toggle ${budget === p ? 'is-on' : ''}`}
              aria-pressed={budget === p}
              onClick={() => {
                sound.click();
                setBudget(p);
              }}
            >
              {localDigits(`${p / 1024}K`, lang)}
            </button>
          ))}
        </div>
      </div>
      <p className="lab-need t-mono">{t('tokNeed', { n: d(TOTAL) })}</p>

      <div className="token-grid">
        <div className="token-col">
          <p className="token-head">
            {t('naiveHead')}
            <span>{t('used', { p: d(naivePct) })}</span>
          </p>
          <div className="token-meter" aria-hidden="true">
            <i style={{ transform: `scaleX(${naivePct / 100})` }} />
          </div>
          <div className="token-window" style={{ '--fill': Math.min(1, used / budget) }}>
            {naive.map((c, i) => (
              <span key={i} className={`token-chunk s${c.si} ${c.fits ? '' : 'is-cut'}`} style={{ flexGrow: c.n }} title={t('chunkTitle', { s: t(SECTIONS[c.si].key), n: d(c.n) })} />
            ))}
          </div>
          <p className="token-cut">{naiveKept < TOTAL ? t('tokCut', { n: d(TOTAL - naiveKept) }) : t('tokNoneCut')}</p>
          <p className="token-caption">{t('naiveCap')}</p>
        </div>

        <div className="token-col" data-win={segPct > naivePct || undefined}>
          <p className="token-head">
            {t('segHead')}
            <span>{t('used', { p: d(segPct) })}</span>
          </p>
          <div className="token-meter" aria-hidden="true">
            <i style={{ transform: `scaleX(${segPct / 100})` }} />
          </div>
          {SECTIONS.map((s, si) => (
            <div key={s.key} className="token-seg">
              <span className="token-seg-name">{t(s.key)}</span>
              <div className="token-window small">
                {seg[si].map((c, i) => (
                  <span key={i} className={`token-chunk s${si} ${c.fits ? '' : 'is-cut'}`} style={{ flexGrow: c.n }} title={t('chunkTitle', { s: t(s.key), n: d(c.n) })} />
                ))}
              </div>
            </div>
          ))}
          <p className="token-cut">{segKept < TOTAL ? t('tokCut', { n: d(TOTAL - segKept) }) : t('tokNoneCut')}</p>
          <p className="token-caption">{t('segCap')}</p>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {t('naiveHead')}: {t('used', { p: d(naivePct) })}. {t('segHead')}: {t('used', { p: d(segPct) })}.
      </p>
      {budget <= 640 && <p className="lab-tip">{t('tokJoke')}</p>}
      <p className="lab-note">
        {t('tokNotePre')} <b>+{localDigits(203, lang)}%</b> {t('tokNoteMid')} <Term id="rag">RAG</Term> {t('tokNotePost')}
      </p>
    </div>
  );
}
