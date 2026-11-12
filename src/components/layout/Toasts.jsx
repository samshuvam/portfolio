import { useEffect, useRef } from 'react';
import { AirplaneTiltIcon, StampIcon, XIcon } from '@phosphor-icons/react';
import { useCopy } from '../../i18n/Text';
import { useT } from '../../i18n';
import chrome from '../../i18n/ui/chrome';
import { useStore, setState } from '../../lib/store';
import { gsap, reducedMotion } from '../../lib/motion';

// One toast at a time, announced politely. Easter-egg stamps get the
// marigold stamp and a shortcut to the passport. The thin bar along the
// bottom counts down the 4.2 s that eggs.js keeps a toast up.
export default function Toasts() {
  const c = useCopy();
  const t = useT(chrome);
  const toast = useStore((s) => s.toast);
  const ref = useRef(null);

  useEffect(() => {
    if (!toast || !ref.current || reducedMotion()) return undefined;
    const tween = gsap.fromTo(ref.current, { y: 24, autoAlpha: 0, scale: 0.96 }, { y: 0, autoAlpha: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)' });
    return () => tween.kill();
  }, [toast]);

  const egg = toast?.tone === 'egg';
  const Icon = egg ? StampIcon : AirplaneTiltIcon;

  return (
    <div className="toast-region" aria-live="polite" aria-atomic="true">
      {toast && (
        <div ref={ref} key={toast.key} className={`toast ${egg ? 'toast-egg' : ''}`} role="status">
          <span className="toast-icon" aria-hidden="true">
            <Icon size={20} weight="duotone" />
          </span>
          <div className="toast-copy">
            <p className="toast-title">{toast.title}</p>
            {toast.body && <p className="toast-body">{toast.body}</p>}
          </div>
          <div className="toast-actions">
            {egg && (
              <button type="button" className="toast-link" onClick={() => setState({ passport: true, toast: null })}>
                {c('Passport')}
              </button>
            )}
            <button type="button" className="toast-close" onClick={() => setState({ toast: null })} aria-label={t('toast.close')}>
              <XIcon size={16} weight="bold" />
            </button>
          </div>
          <span className="toast-timer" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
