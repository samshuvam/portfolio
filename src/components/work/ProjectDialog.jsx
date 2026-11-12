import { useCallback, useEffect, useRef } from 'react';
import { ArrowLeftIcon, ArrowRightIcon } from '@phosphor-icons/react';
import Dialog from '../ui/Dialog';
import ProjectVisual, { useVisualCaption } from './ProjectVisual';
import { Term } from '../ui/Term';
import { projects, projectById } from '../../data/projects';
import { setState, useStore } from '../../lib/store';
import { sound } from '../../lib/sound';
import { useT, useLocalize, useLang, localDigits } from '../../i18n';
import dict from '../../i18n/ui/work';
import overlay from '../../i18n/content/projects';
import './project-dialog.css';

const STEP_MARKS = ['क', 'ख', 'ग', 'घ', 'ङ', 'च', 'छ', 'ज'];

export default function ProjectDialog() {
  const id = useStore((s) => s.project);
  const t = useT(dict);
  const lang = useLang();
  const loc = useLocalize(overlay);
  const raw = id ? projectById(id) : null;
  const close = useCallback(() => setState({ project: null }), []);
  const idx = raw ? projects.indexOf(raw) : -1;
  const prev = idx >= 0 ? loc(projects[(idx - 1 + projects.length) % projects.length]) : null;
  const next = idx >= 0 ? loc(projects[(idx + 1) % projects.length]) : null;
  const p = raw ? loc(raw) : null;
  const caption = useVisualCaption(raw?.visual || 'segments');
  const d = (v) => localDigits(v, lang);
  const title = useRef(null);
  const switched = useRef(false);
  const go = (target) => {
    sound.click();
    switched.current = true;
    setState({ project: target });
  };

  // Moving between projects inside the open sheet: start the new one at the
  // top and put focus on its title (the old nav button no longer exists).
  useEffect(() => {
    if (!switched.current || !title.current) return;
    switched.current = false;
    const panel = title.current.closest('.dialog-panel');
    if (panel) panel.scrollTop = 0;
    title.current.focus({ preventScroll: true });
  }, [id]);

  return (
    <Dialog open={!!p} onClose={close} label={p ? t('dialogLabel', { title: p.title }) : t('dialogFallback')} className="pd-panel">
      {p && (
        <article className="pd" key={p.id}>
          <span className="pd-grip" aria-hidden="true" />
          <p className="pd-label">
            <span className="pd-label-call">SUV-1478</span>
            <span>{t('counter', { n: d(String(idx + 1).padStart(2, '0')), total: d(String(projects.length).padStart(2, '0')) })}</span>
            <span className="pd-status">{p.status}</span>
          </p>
          <header className="pd-head">
            <p className="pd-meta">
              <span>{p.category}</span>
              <span>{d(p.date)}</span>
            </p>
            <h2 className="pd-title" ref={title} tabIndex={-1}>
              {p.title}
            </h2>
            <p className="pd-sub">{p.subtitle}</p>
            <p className="pd-hl">{d(p.highlight)}</p>
          </header>

          <figure className="pd-visual">
            <span className="pd-fig-tag" aria-hidden="true">
              {t('fig', { n: d(`${idx + 1}.1`) })}
            </span>
            <div className="pd-visual-art">
              <ProjectVisual kind={p.visual} />
            </div>
            <figcaption>
              <b>{t('fig', { n: d(`${idx + 1}.1`) })}</b> {caption}
            </figcaption>
          </figure>

          <div className="pd-body">
            <div className="pd-main">
              <p className="pd-intro">{p.intro}</p>
              <h3 className="pd-h">{t('pdKey')}</h3>
              <ol className="pd-points">
                {p.points.map((pt, i) => (
                  <li key={i}>
                    <span className="pd-point-no" aria-hidden="true">
                      {d(String(i + 1).padStart(2, '0'))}
                    </span>
                    <div>
                      <h4>{pt.title}</h4>
                      <p>{pt.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <section className="pd-case" aria-label={t('caseAria')}>
                <p className="pd-case-label">{t('pdChallenge')}</p>
                <p className="pd-case-q">{p.caseStudy.challenge}</p>
                <p className="pd-case-label">{t('pdPlan')}</p>
                <ol className="pd-flow">
                  {p.caseStudy.steps.map((s, i) => (
                    <li key={i}>
                      <span aria-hidden="true">{STEP_MARKS[i] ?? d(i + 1)}</span>
                      {s}
                    </li>
                  ))}
                </ol>
              </section>
            </div>
            <aside className="pd-side">
              <p className="pd-case-label">{t('pdNumbers')}</p>
              <dl className="pd-metrics">
                {p.metrics.map((m, i) => (
                  <div key={i}>
                    <dt>{m.label}</dt>
                    <dd>{d(m.value)}</dd>
                  </div>
                ))}
              </dl>
              <div className="pd-block">
                <p className="t-label">{t('builtWith')}</p>
                <ul className="pd-tags">
                  {p.tags.map((tag) => (
                    <li key={tag} className="chip">
                      {tag}
                    </li>
                  ))}
                </ul>
              </div>
              {p.terms?.length > 0 && (
                <div className="pd-block">
                  <p className="t-label">{t('jargonExplained')}</p>
                  <p className="pd-terms">
                    {p.terms.map((term) => (
                      <Term key={term} id={term} />
                    ))}
                  </p>
                </div>
              )}
            </aside>
          </div>

          <footer className="pd-nav">
            <p className="pd-joke">{t('navJoke')}</p>
            <div className="pd-nav-row">
              {prev && (
                <button type="button" className="btn btn-ghost btn-sm pd-nav-btn" onClick={() => go(prev.id)} aria-label={t('prevAria', { title: prev.short })}>
                  <ArrowLeftIcon size={16} weight="bold" aria-hidden="true" />
                  <span className="pd-nav-label">{prev.short}</span>
                </button>
              )}
              <span className="pd-count t-mono" aria-hidden="true">
                {t('counter', { n: d(idx + 1), total: d(projects.length) })}
              </span>
              {next && (
                <button type="button" className="btn btn-ghost btn-sm pd-nav-btn pd-nav-next" onClick={() => go(next.id)} aria-label={t('nextAria', { title: next.short })}>
                  <span className="pd-nav-label">{next.short}</span>
                  <ArrowRightIcon size={16} weight="bold" aria-hidden="true" />
                </button>
              )}
            </div>
          </footer>
        </article>
      )}
    </Dialog>
  );
}
