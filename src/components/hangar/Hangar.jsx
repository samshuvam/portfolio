import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useT, useLang, localDigits } from '../../i18n';
import dict from '../../i18n/ui/hangar';
import { gsap, SplitText, reducedMotion } from '../../lib/motion';
import { toast } from '../../lib/eggs';
import { sound } from '../../lib/sound';
import AircraftFigure from './AircraftFigure';
import './hangar.css';

// The hangar: a pre-flight walk-around of SUV-1478. Fig. 1 is the A350 on a
// turntable; Fig. 2, the turbofan explorer, loads only when the visitor
// scrolls near it.
const EngineFigure = lazy(() => import('./EngineFigure'));

const CHECKS = [
  { id: 'turn', key: '←→' },
  { id: 'start', key: '2' },
  { id: 'drawing', key: 'D' },
  { id: 'inspect', key: 'I' },
  { id: 'ten', key: '7' },
];

// "text <b>bold</b> text" to React nodes, without innerHTML.
function Bold({ text }) {
  return text.split(/<\/?b>/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}

export default function Hangar() {
  const t = useT(dict);
  const lang = useLang();
  const rootRef = useRef(null);
  const fig2Ref = useRef(null);
  const [done, setDone] = useState(() => new Set());
  const [fig2Near, setFig2Near] = useState(false);
  const complete = done.size === CHECKS.length;
  const completeRef = useRef(false);

  const onCheck = useCallback((id) => {
    setDone((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!complete || completeRef.current) return;
    completeRef.current = true;
    sound.stamp();
    toast(t('checkToastT'), t('checkToastX'));
  }, [complete, t]);

  // Fig. 2 mounts (and fetches its code) only when it comes near.
  useEffect(() => {
    const el = fig2Ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setFig2Near(true);
        io.disconnect();
      },
      { rootMargin: '900px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Heading reveal: lines rise in quickly; text is readable without it.
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const root = rootRef.current;
    let split;
    const ctx = gsap.context(() => {
      const title = root.querySelector('.hangar-title');
      split = SplitText.create(title, { type: 'lines,words', mask: 'lines' });
      const tl = gsap.timeline({
        scrollTrigger: { trigger: root.querySelector('.hangar-head'), start: 'top 82%', once: true },
        defaults: { ease: 'power3.out' },
      });
      tl.from(split.words, { yPercent: 110, duration: 0.7, stagger: 0.035 })
        .from(root.querySelectorAll('.hangar-reveal'), { autoAlpha: 0, y: 14, duration: 0.55, stagger: 0.07 }, 0.15)
        .from(root.querySelectorAll('.hangar-check li'), { autoAlpha: 0, x: -8, duration: 0.4, stagger: 0.05 }, 0.3);
      gsap.from(root.querySelector('.hfig-plate'), {
        clipPath: 'inset(0 0 100% 0)',
        duration: 0.85,
        ease: 'power3.inOut',
        clearProps: 'clipPath',
        scrollTrigger: { trigger: root.querySelector('.hfig'), start: 'top 85%', once: true },
      });
    }, root);
    return () => {
      ctx.revert();
      split?.revert();
    };
  }, [lang]);

  const count = t('checkCount', { n: localDigits(done.size, lang), total: localDigits(CHECKS.length, lang) });

  return (
    <section id="hangar" ref={rootRef} className="section hangar" aria-labelledby="hangar-title">
      <div className="wrap">
        <div className="hangar-head">
          <header className="sec-head">
            <p className="sec-kicker hangar-reveal">{t('kicker')}</p>
            <h2 id="hangar-title" className="t-display hangar-title" key={lang}>
              {t('title')}
            </h2>
            <p className="t-lede hangar-reveal">{t('lede')}</p>
            <p className="hangar-joke hangar-reveal">
              <Bold text={t('joke')} />
            </p>
          </header>

          <aside className={`hangar-check${complete ? ' is-complete' : ''}`} aria-labelledby="hangar-check-title">
            <p className="hangar-check-head">
              <span id="hangar-check-title">{t('checkTitle')}</span>
              <b aria-live="polite">{count}</b>
            </p>
            <ol>
              {CHECKS.map((c) => (
                <li key={c.id} className={done.has(c.id) ? 'is-done' : undefined}>
                  <span>
                    {t(`check_${c.id}`)}
                    <span className="sr-only">{done.has(c.id) ? ' ✓' : ''}</span>
                  </span>
                  <kbd aria-hidden="true">{/\d/.test(c.key) ? localDigits(c.key, lang) : c.key}</kbd>
                </li>
              ))}
            </ol>
            <p className="hangar-check-foot" aria-live="polite">
              {complete ? t('checkDone') : t('checkHint')}
            </p>
            <span className="hangar-stamp" aria-hidden="true">
              {t('stamp')}
            </span>
          </aside>
        </div>

        <AircraftFigure onCheck={onCheck} />

        <p className="hangar-sheet-break" aria-hidden="true">
          <span>{t('sheet2')}</span>
        </p>
        <div ref={fig2Ref}>
          {fig2Near ? (
            <Suspense fallback={<div className="hangar-fig2-wait">{t('fig2Loading')}</div>}>
              <EngineFigure />
            </Suspense>
          ) : (
            <div className="hangar-fig2-wait">{t('fig2Loading')}</div>
          )}
        </div>
      </div>
    </section>
  );
}
