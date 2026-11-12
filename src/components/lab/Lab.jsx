import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowUpRightIcon } from '@phosphor-icons/react';
import Yap from '../ui/Yap';
import dict from '../../i18n/ui/lab';
import projectsOverlay from '../../i18n/content/projects';
import { localDigits, useLang, useLocalize, useT } from '../../i18n';
import { projects } from '../../data/projects';
import { setState } from '../../lib/store';
import { gsap, reducedMotion } from '../../lib/motion';
import { sound } from '../../lib/sound';
import './lab.css';

// The lab: four small working models of the ideas behind the research,
// framed like figures in a paper. Each figure has the live toy and a three
// step explainer in plain words (the problem, the trick, why it matters).
// Only the open figure's code is loaded.

const MemoryLab = lazy(() => import('./MemoryLab'));
const AirspaceLab = lazy(() => import('./AirspaceLab'));
const TokenLab = lazy(() => import('./TokenLab'));
const FlyLab = lazy(() => import('./FlyLab'));

const TABS = [
  { id: 'memory', key: 'Memory', idea: 'mem', project: 'bio-memory', C: MemoryLab },
  { id: 'airspace', key: 'Airspace', idea: 'air', project: 'evtol-atc', C: AirspaceLab },
  { id: 'tokens', key: 'Tokens', idea: 'tok', project: 'segmented-generation', C: TokenLab },
  { id: 'fly', key: 'Fly', idea: 'fly', project: 'evtol-atc', C: FlyLab },
];

// Tiny line drawings for the tabs, in the hairline figure style.
function Glyph({ id }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
  return (
    <svg className="lab-glyph" viewBox="0 0 48 32" aria-hidden="true">
      {id === 'memory' && (
        <>
          <path {...common} d="M3 5C9 20 12 22 15 22V7c4 10 7 12 10 12V9c4 8 8 10 20 10" />
          <path {...common} strokeDasharray="2 3" opacity="0.5" d="M3 5c6 18 14 22 42 24" />
        </>
      )}
      {id === 'airspace' && (
        <>
          <circle {...common} cx="24" cy="16" r="13" opacity="0.4" />
          <path {...common} d="M6 26 40 8" strokeDasharray="3 3" />
          <path {...common} d="M8 6l32 20" />
          <circle cx="24" cy="16.5" r="3" fill="currentColor" />
        </>
      )}
      {id === 'tokens' && (
        <>
          <rect {...common} x="3" y="5" width="42" height="9" rx="2" />
          <path d="M6 8h10v3H6zM18 8h8v3h-8z" fill="currentColor" />
          <rect {...common} x="3" y="19" width="19" height="8" rx="2" />
          <rect {...common} x="26" y="19" width="19" height="8" rx="2" />
          <path d="M6 22h12v2H6zM29 22h13v2H29z" fill="currentColor" />
        </>
      )}
      {id === 'fly' && (
        <>
          <path {...common} d="M3 28h8V18h6v10h6V12h6v16h16" opacity="0.5" />
          <ellipse {...common} cx="36" cy="9" rx="2.5" ry="6" />
          <path {...common} d="M10 10c3 0 9-1 12-3M12 7h8" />
          <ellipse cx="16" cy="12" rx="5" ry="2.4" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

export default function Lab() {
  const t = useT(dict);
  const lang = useLang();
  const loc = useLocalize(projectsOverlay);
  const [tab, setTab] = useState('memory');
  const root = useRef(null);
  const stage = useRef(null);
  const first = useRef(true);
  const active = TABS.find((x) => x.id === tab);
  const index = TABS.indexOf(active);
  const project = projects.find((p) => p.id === active.project);
  const projectShort = project ? loc(project)?.short || project.short : null;
  const fig = (i) => t('fig', { n: localDigits(i + 1, lang) });

  // Tabs and the figure slide in once, quickly, the first time the lab
  // scrolls into view. Content is visible without it.
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('.lab-tab', {
        x: -24,
        opacity: 0,
        stagger: 0.06,
        duration: 0.55,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: root.current, start: 'top 75%', once: true },
      });
      gsap.from('.lab-panel', {
        y: 32,
        opacity: 0,
        duration: 0.7,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: root.current, start: 'top 75%', once: true },
      });
    }, root);
    return () => ctx.revert();
  }, []);

  // A short cross-fade when the figure changes.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    if (reducedMotion() || !stage.current) return undefined;
    const tw = gsap.fromTo(stage.current, { opacity: 0.2, y: 10 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out', clearProps: 'transform,opacity' });
    return () => tw.kill();
  }, [tab]);

  const choose = (id) => {
    if (id === tab) return;
    sound.click();
    setTab(id);
  };

  const onKey = (e) => {
    const i = TABS.findIndex((x) => x.id === tab);
    let next = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = TABS[(i + 1) % TABS.length];
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = TABS[(i - 1 + TABS.length) % TABS.length];
    else if (e.key === 'Home') next = TABS[0];
    else if (e.key === 'End') next = TABS[TABS.length - 1];
    if (!next) return;
    e.preventDefault();
    choose(next.id);
    document.getElementById(`lab-tab-${next.id}`)?.focus();
  };

  return (
    <section id="lab" ref={root} className="section lab" aria-labelledby="lab-title">
      <div className="wrap">
        <header className="sec-head">
          <p className="sec-kicker">
            <b>{t('kicker')}</b>
            <span>{t('kickerNote')}</span>
          </p>
          <h2 id="lab-title" className="t-display">
            {t('titleA')} <span className="light">{t('titleB')}</span>
          </h2>
          <p className="t-lede">{t('lede')}</p>
          <Yap>{t('yap')}</Yap>
        </header>

        <div className="lab-grid">
          <div className="lab-tabs" role="tablist" aria-label={t('tabsLabel')} aria-orientation="vertical" onKeyDown={onKey}>
            {TABS.map((x, i) => (
              <button
                key={x.id}
                id={`lab-tab-${x.id}`}
                type="button"
                role="tab"
                aria-selected={tab === x.id}
                aria-controls="lab-panel"
                tabIndex={tab === x.id ? 0 : -1}
                className="lab-tab"
                onClick={() => choose(x.id)}
              >
                <span className="lab-tab-top">
                  <span className="lab-tab-n">{fig(i)}</span>
                  <Glyph id={x.id} />
                </span>
                <span className="lab-tab-title">{t(`tab${x.key}Title`)}</span>
                <span className="lab-tab-text">{t(`tab${x.key}Text`)}</span>
              </button>
            ))}
          </div>

          <div id="lab-panel" className="lab-panel" role="tabpanel" aria-labelledby={`lab-tab-${tab}`}>
            <span className="lab-tick" data-c="tl" aria-hidden="true" />
            <span className="lab-tick" data-c="tr" aria-hidden="true" />
            <span className="lab-tick" data-c="bl" aria-hidden="true" />
            <span className="lab-tick" data-c="br" aria-hidden="true" />
            <div className="lab-fig-head">
              <p className="lab-fig-n">{fig(index)}</p>
              <h3 className="lab-fig-title" data-motion-title="own">
                {t(`tab${active.key}Title`)}
              </h3>
              <p className="lab-fig-tag">{t('illustrative')}</p>
              {project && (
                <button type="button" className="lab-fig-proj" onClick={() => setState({ project: project.id })} aria-label={`${t('openCase')}: ${projectShort}`}>
                  <span className="lab-fig-proj-k">{t('basedOn')}</span>
                  <span className="lab-fig-proj-v">{projectShort}</span>
                  <ArrowUpRightIcon size={13} weight="bold" aria-hidden="true" />
                </button>
              )}
            </div>

            <div ref={stage} className="lab-stage">
              <Suspense
                fallback={
                  <div className="lab-skeleton" role="status">
                    <span className="sr-only">{t('loading')}</span>
                  </div>
                }
              >
                <active.C />
              </Suspense>
            </div>

            <section className="lab-plain" aria-labelledby="lab-plain-title">
              <h4 id="lab-plain-title" className="lab-plain-title">
                {t('plainHead')}
              </h4>
              <ol className="lab-steps">
                {['Problem', 'Trick', 'Why'].map((s, i) => (
                  <li key={`${tab}-${s}`} className="lab-step" style={{ '--i': i }}>
                    <span className="lab-step-n" aria-hidden="true">
                      {localDigits(i + 1, lang)}
                    </span>
                    <span className="lab-step-k">{t(`step${s}`)}</span>
                    <p>{t(`${active.idea}${s}`)}</p>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </div>
    </section>
  );
}
