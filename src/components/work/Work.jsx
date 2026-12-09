import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRightIcon, ArrowUpRightIcon, PlayIcon } from '@phosphor-icons/react';
import ProjectVisual, { useVisualCaption } from './ProjectVisual';
import NeuralSphereStage from './NeuralSphereStage';
import ArchitectureAtelier from './ArchitectureAtelier';
import { countUp } from './countUp';
import { Term } from '../ui/Term';
import Yap from '../ui/Yap';
import { MdxArrow, MdxCharText } from '../ui/MdxButton';
import { projects, featuredProjects, archiveProjects } from '../../data/projects';
import { setState } from '../../lib/store';
import { gsap, ScrollTrigger, SplitText, reducedMotion, scrollToTarget, onScrollVelocity } from '../../lib/motion';
import { sound } from '../../lib/sound';
import { useT, useLocalize, localDigits, useLang } from '../../i18n';
import dict from '../../i18n/ui/work';
import overlay from '../../i18n/content/projects';
import './work.css';

const TONES = ['tone-a', 'tone-b', 'tone-c'];
const DECK_MQ = '(min-width: 1024px) and (min-height: 700px)';
const pad = (n) => String(n).padStart(2, '0');

function open(id) {
  sound.click();
  setState({ project: id });
}

function categoryBucket(p) {
  if (p.id === 'elser' || p.id === 'gesture-attendance') return 'arch';
  if (p.category === 'Aerospace and autonomy') return 'aero';
  if (p.category === 'Systems and ERP') return 'sys';
  return 'ai';
}

// A soft foil sheen + 3D perspective tilt that follows the mouse across a card.
function sheen(e) {
  if (e.pointerType !== 'mouse') return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const px = (e.clientX - r.left) / r.width;
  const py = (e.clientY - r.top) / r.height;
  el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
  el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  el.style.setProperty('--rx', `${((0.5 - py) * 7).toFixed(2)}deg`);
  el.style.setProperty('--ry', `${((px - 0.5) * 9).toFixed(2)}deg`);
}

function resetTilt(e) {
  const el = e.currentTarget;
  el.style.setProperty('--rx', '0deg');
  el.style.setProperty('--ry', '0deg');
}

function MdxProjectCard({ p, index, lang, t }) {
  const d = (v) => localDigits(v, lang);
  const primaryMetric = p.metrics?.[0];

  return (
    <article
      className={`wk-mdx-item ${index % 2 === 1 ? 'wk-mdx-item--offset' : ''}`}
      data-filter-status="active"
    >
      <div
        className="wk-mdx-card mdx-hover-target"
        onPointerMove={sheen}
        onPointerLeave={resetTilt}
        onClick={() => open(p.id)}
        role="button"
        tabIndex={0}
        aria-label={t('readCaseAria', { title: p.title })}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open(p.id);
          }
        }}
      >
        <div className="wk-mdx-visual-wrap">
          <div className="wk-mdx-visual-top">
            <span className="wk-mdx-chip">
              <i aria-hidden="true" />
              {d(pad(index + 1))} · {p.status}
            </span>
            <span className="wk-mdx-highlight">{d(p.highlight)}</span>
          </div>

          <div className="wk-mdx-visual-stage">
            <ProjectVisual kind={p.visual} />
          </div>

          <div className="wk-mdx-visual-bottom">
            <div className="wk-mdx-tags">
              {p.tags.slice(0, 3).map((tag) => (
                <span key={tag} className="wk-mdx-tag">
                  {tag}
                </span>
              ))}
            </div>
            {primaryMetric && (
              <span className="wk-mdx-metric-pill">
                <b>{d(primaryMetric.value)}</b> {primaryMetric.label}
              </span>
            )}
          </div>
          <span className="wk-mdx-glare" aria-hidden="true" />
        </div>

        <div className="wk-mdx-info">
          <div className="wk-mdx-info-main">
            <p className="wk-mdx-cat">
              <span>{p.category}</span>
              <span className="wk-mdx-dot" aria-hidden="true">
                /
              </span>
              <span>{d(p.date || p.year)}</span>
            </p>
            <h3 className="wk-mdx-title">
              <MdxCharText text={p.short || p.title} stepMs={9} />
            </h3>
            <p className="wk-mdx-sub">{p.subtitle}</p>
          </div>

          <span className="wk-mdx-arrow-btn" data-btn-hover="" aria-hidden="true">
            <MdxArrow size={22} />
          </span>
        </div>
      </div>
    </article>
  );
}

function FeaturedCard({ p, i, total, t, lang }) {
  const d = (v) => localDigits(v, lang);
  const caption = useVisualCaption(p.visual);
  return (
    <article className={`wk-slot ${TONES[i % 3]}`} style={{ '--i': i }} aria-labelledby={`p-${p.id}`}>
      <div className="wk-card" onPointerMove={sheen} onPointerLeave={resetTilt}>
        <header className="wk-label">
          <span className="wk-label-call">SUV-1478</span>
          <span className="wk-label-no">{t('flightNo', { n: d(pad(i + 1)), total: d(pad(total)) })}</span>
          <span className="wk-pips" aria-hidden="true">
            {Array.from({ length: total }, (_, k) => (
              <i key={k} className={k === i ? 'is-on' : k < i ? 'is-past' : ''} />
            ))}
          </span>
          <span className="wk-label-status">{p.status}</span>
        </header>

        <div className="wk-body">
          <div className="wk-copy">
            <p className="wk-meta">
              <span>{p.category}</span>
              <span>{d(p.date)}</span>
            </p>
            <h3 id={`p-${p.id}`} className="wk-title">
              {p.title}
            </h3>
            <p className="wk-sub">{p.subtitle}</p>
            <p className="wk-highlight">{d(p.highlight)}</p>
            <p className="wk-summary">{p.summary}</p>
            <dl className="wk-metrics">
              {p.metrics.map((m) => (
                <div key={m.label}>
                  <dt>{m.label}</dt>
                  <dd>
                    <span data-count={m.value} key={`${lang}-${m.value}`}>
                      {d(m.value)}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="wk-terms">
              <span>{t('jargon')}</span>
              {p.terms.slice(0, 4).map((term) => (
                <Term key={term} id={term} />
              ))}
            </p>
            <div className="wk-actions">
              <button
                type="button"
                data-btn-hover=""
                className="btn btn-accent wk-cta mdx-hover-target"
                onClick={() => open(p.id)}
                aria-label={t('readCaseAria', { title: p.title })}
              >
                <MdxCharText text={t('readCase')} />
                <MdxArrow size={17} />
              </button>
              {p.video && (
                <button
                  type="button"
                  data-btn-hover=""
                  className="btn btn-ghost mdx-hover-target"
                  onClick={() => scrollToTarget('#watch')}
                >
                  <PlayIcon size={16} weight="fill" aria-hidden="true" />
                  <MdxCharText text={t('watch')} />
                </button>
              )}
            </div>
          </div>

          <figure className="wk-figure">
            <button type="button" className="wk-figure-btn" onClick={() => open(p.id)} aria-label={t('figOpen', { title: p.title })}>
              <span className="wk-figure-tag" aria-hidden="true">
                {t('fig', { n: d(`${i + 1}.1`) })}
              </span>
              <span className="wk-ticks" aria-hidden="true" />
              <ProjectVisual kind={p.visual} />
            </button>
            <figcaption>
              <b>{t('fig', { n: d(`${i + 1}.1`) })}</b> {caption}
            </figcaption>
          </figure>
        </div>
        <span className="wk-foil" aria-hidden="true" />
        <span className="wk-dim" aria-hidden="true" />
      </div>
    </article>
  );
}

function Archive({ t, lang, loc }) {
  const preview = useRef(null);
  const [hover, setHover] = useState(null);
  const pos = useRef(null);

  useEffect(() => {
    const el = preview.current;
    if (!el) return undefined;
    const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' });
    pos.current = { xTo, yTo };
    return () => {
      pos.current = null;
      gsap.killTweensOf(el);
    };
  }, []);

  const move = (e) => {
    if (!pos.current || e.pointerType !== 'mouse') return;
    const w = 300;
    const x = Math.min(window.innerWidth - w - 16, e.clientX + 28);
    const y = Math.min(window.innerHeight - 330, Math.max(80, e.clientY - 150));
    pos.current.xTo(x);
    pos.current.yTo(y);
  };

  const raw = archiveProjects.find((a) => a.id === hover);
  const p = raw ? loc(raw) : null;
  const pIndex = raw ? archiveProjects.indexOf(raw) : 0;
  const offset = featuredProjects.length;

  return (
    <div className="archive" onPointerMove={move} onPointerLeave={() => setHover(null)}>
      <h3 className="archive-title">
        {t('archiveA')} <span className="light">{t('archiveB')}</span>
      </h3>
      <ul className="archive-list">
        {archiveProjects.map((orig, k) => {
          const a = loc(orig);
          return (
            <li key={a.id}>
              <button
                type="button"
                className="archive-row mdx-hover-target"
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setHover(a.id);
                }}
                onFocus={() => setHover(null)}
                onClick={() => open(a.id)}
              >
                <span className="archive-no" aria-hidden="true">
                  {localDigits(pad(offset + k + 1), lang)}
                </span>
                <span className="archive-year">{localDigits(a.year, lang)}</span>
                <span className="archive-main">
                  <span className="archive-name">
                    <MdxCharText text={a.title} stepMs={7} />
                  </span>
                  <span className="archive-hl-sm">{localDigits(a.highlight, lang)}</span>
                </span>
                <span className="archive-cat">{a.category}</span>
                <span className="archive-hl">{localDigits(a.highlight, lang)}</span>
                <MdxArrow className="archive-arrow" size={20} />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="archive-joke">{t('archiveJoke')}</p>
      <div ref={preview} className={`archive-preview ${p ? 'is-on' : ''}`} aria-hidden="true">
        {p && (
          <>
            <p className="archive-preview-label">
              <span>SUV-1478</span>
              <span>{localDigits(`${pad(offset + pIndex + 1)}/${pad(offset + archiveProjects.length)}`, lang)}</span>
            </p>
            <div className="archive-preview-art">
              <ProjectVisual kind={p.visual} />
            </div>
            <p className="archive-preview-name">{p.title}</p>
            <p className="archive-preview-text">{p.summary}</p>
          </>
        )}
      </div>
    </div>
  );
}

export default function Work() {
  const root = useRef(null);
  const gridRef = useRef(null);
  const t = useT(dict);
  const lang = useLang();
  const loc = useLocalize(overlay);

  const [category, setCategory] = useState('all');
  const [viewMode, setViewMode] = useState('atelier');
  const [transitioning, setTransitioning] = useState(false);

  const categories = useMemo(
    () => [
      { id: 'all', label: t('catAll'), count: projects.length },
      { id: 'ai', label: t('catAi'), count: projects.filter((p) => categoryBucket(p) === 'ai').length },
      { id: 'aero', label: t('catAero'), count: projects.filter((p) => categoryBucket(p) === 'aero').length },
      { id: 'arch', label: t('catArch'), count: projects.filter((p) => categoryBucket(p) === 'arch').length },
      { id: 'sys', label: t('catSys'), count: projects.filter((p) => categoryBucket(p) === 'sys').length },
    ],
    [t],
  );

  const filteredProjects = useMemo(() => {
    const list = category === 'all' ? projects : projects.filter((p) => categoryBucket(p) === category);
    return list.map((p) => loc(p));
  }, [category, loc]);

  const handleCategoryChange = (nextCat) => {
    if (nextCat === category) return;
    sound.click();
    if (reducedMotion()) {
      setCategory(nextCat);
      return;
    }
    setTransitioning(true);
    window.setTimeout(() => {
      setCategory(nextCat);
      window.setTimeout(() => {
        setTransitioning(false);
        ScrollTrigger.refresh();
      }, 60);
    }, 220);
  };

  const handleViewChange = (nextView) => {
    if (nextView === viewMode) return;
    sound.click();
    setViewMode(nextView);
    window.setTimeout(() => ScrollTrigger.refresh(), 120);
  };

  // Apply scroll-velocity 3D bend scoped strictly to the MDX grid when in viewport (avoids root style reflow)
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || reducedMotion()) return undefined;
    let inView = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
      },
      { threshold: 0.01 },
    );
    io.observe(grid);

    const off = onScrollVelocity((s) => {
      if (!inView || !gridRef.current) return;
      const g = gridRef.current;
      g.style.setProperty('--scroll-intensity', s.intensity.toFixed(3));
      g.style.setProperty('--scroll-bend', `${(s.signedIntensity * 6.5).toFixed(2)}deg`);
      g.style.setProperty('--scroll-skew', `${(s.signedIntensity * -1.35).toFixed(2)}deg`);
    });

    return () => {
      io.disconnect();
      off();
    };
  }, [viewMode]);

  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    const reduce = reducedMotion();
    const mm = gsap.matchMedia();
    let split = null;

    const ctx = gsap.context(() => {
      gsap.utils.toArray('.wk-card').forEach((card, i) => {
        ScrollTrigger.create({
          trigger: card,
          start: 'top 80%',
          once: true,
          onEnter: () => {
            card.classList.add('is-in');
            if (reduce) return;
            card.querySelectorAll('[data-count]').forEach((n, k) => countUp(n, n.dataset.count, lang, { delay: 0.15 + k * 0.08, duration: 0.9 }));
          },
        });
        if (reduce) return;
        gsap.from(card.parentElement, {
          y: 64,
          scale: 0.97,
          transformOrigin: '50% 0%',
          duration: 0.8,
          ease: 'power3.out',
          delay: i === 0 ? 0.05 : 0,
          scrollTrigger: { trigger: card, start: 'top 92%', once: true },
        });
      });
      if (reduce) return;

      const title = el.querySelector('.work-title');
      if (title) {
        split = SplitText.create(title, { type: 'words', mask: 'words' });
        gsap.from(split.words, {
          yPercent: 110,
          duration: 0.85,
          ease: 'power4.out',
          stagger: 0.06,
          scrollTrigger: { trigger: title, start: 'top 88%', once: true },
        });
      }
      gsap.from('.work-head > :not(.work-title)', {
        y: 24,
        autoAlpha: 0,
        stagger: 0.08,
        duration: 0.75,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.work-head', start: 'top 85%', once: true },
      });

      mm.add(DECK_MQ, () => {
        const slots = gsap.utils.toArray('.wk-slot');
        slots.forEach((slot, i) => {
          if (i === slots.length - 1) return;
          const card = slot.querySelector('.wk-card');
          gsap.to(card, {
            scale: 0.9 + i * 0.006,
            '--dim': 0.62,
            ease: 'none',
            scrollTrigger: {
              trigger: slots[i + 1],
              start: 'top bottom',
              end: 'top 18%',
              scrub: 0.4,
            },
          });
        });
      });

      gsap.from('.archive-row', {
        y: 22,
        autoAlpha: 0,
        stagger: 0.05,
        duration: 0.6,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.archive-list', start: 'top 85%', once: true },
      });
    }, root);

    const refresh = setTimeout(() => ScrollTrigger.refresh(), 600);
    return () => {
      clearTimeout(refresh);
      mm.revert();
      ctx.revert();
      split?.revert();
    };
  }, [lang, viewMode]);

  const total = featuredProjects.length;
  const showAtelier = viewMode === 'atelier';
  const showSphere = viewMode === 'sphere' || viewMode === 'all';
  const showMdxGrid = viewMode === 'grid' || viewMode === 'all';
  const showDeck = viewMode === 'deck' || viewMode === 'all';

  return (
    <section id="work" ref={root} className="section work" aria-labelledby="work-title">
      {/* MDX /projects Atmospheric Horizon Arc & Radial Glow Orbs */}
      <div className="wk-mdx-atmo" aria-hidden="true">
        <div className="wk-mdx-blur-1" />
        <div className="wk-mdx-blur-2" />
        <div className="wk-mdx-horizon mdx-horizon-arc" />
        <span className="wk-mdx-watermark">PROJECTS</span>
      </div>

      <div className="wrap">
        <header className="work-head sec-head">
          <p className="work-kicker t-label">
            <span aria-hidden="true">{localDigits('02', lang)}</span> {t('kicker')}
          </p>
          <h2 id="work-title" className="t-display work-title" key={lang}>
            {t('titleA')} <span className="light">{t('titleB')}</span>
          </h2>
          <p className="t-lede">{t('lede')}</p>
          <p className="work-count">
            <span className="work-count-dot" aria-hidden="true" />
            {localDigits(t('deckCount', { n: total, m: archiveProjects.length }), lang)}
          </p>
          <Yap>{localDigits(t('yap'), lang)}</Yap>

          {/* MDX Category Filter Bar + View Switcher */}
          <div className="wk-mdx-controls">
            <div className="wk-mdx-filters" role="group" aria-label="Filter projects by domain">
              {categories.map((cat) => {
                const isActive = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    data-btn-hover=""
                    aria-pressed={isActive}
                    className={`wk-filter-pill mdx-hover-target ${isActive ? 'is-active' : ''}`}
                    onClick={() => handleCategoryChange(cat.id)}
                  >
                    <MdxCharText text={cat.label} stepMs={10} />
                    <span className="wk-filter-count">{localDigits(cat.count, lang)}</span>
                  </button>
                );
              })}
            </div>

            <div className="wk-mdx-views" role="group" aria-label="Switch showcase layout">
              {[
                { id: 'atelier', label: 'Color-World Studio' },
                { id: 'sphere', label: t('viewSphere') },
                { id: 'grid', label: t('viewGrid') },
                { id: 'deck', label: t('viewDeck') },
              ].map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={viewMode === v.id}
                  className={`wk-view-btn ${viewMode === v.id ? 'is-active' : ''}`}
                  onClick={() => handleViewChange(v.id)}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* 0. CHURN-Twisted Chromatic Color-World AI & 4D Architecture Atelier */}
        {showAtelier && (
          <>
            <ArchitectureAtelier onSelectProject={open} lang={lang} />
            <Archive t={t} lang={lang} loc={loc} />
          </>
        )}

        {/* 1. Instagram Reel 3D Bioluminescent Neural Point-Cloud & Telemetry Stage */}
        {showSphere && <NeuralSphereStage onSelectProject={open} />}

        {/* 2. MDX /projects 2-Column Scroll-Velocity 3D Showcase Grid */}
        {showMdxGrid && (
          <div className="wk-mdx-showcase">
            <div className="wk-mdx-showcase-head">
              <span className="t-fig">{t('mdxGridKicker')}</span>
              <p className="wk-mdx-showcase-sub">{t('mdxGridSub')}</p>
            </div>
            <div
              ref={gridRef}
              className={`wk-mdx-grid ${transitioning ? 'is-transitioning' : ''}`}
            >
              {filteredProjects.map((p, idx) => (
                <MdxProjectCard key={p.id} p={p} index={idx} lang={lang} t={t} />
              ))}
            </div>
          </div>
        )}

        {/* 3. Sticky Collectible Card Deck + Archive */}
        {showDeck && (
          <>
            <div className="wk-deck">
              {featuredProjects.map((p, i) => (
                <FeaturedCard key={p.id} p={loc(p)} i={i} total={total} t={t} lang={lang} />
              ))}
            </div>

            <Archive t={t} lang={lang} loc={loc} />
          </>
        )}
      </div>
    </section>
  );
}
