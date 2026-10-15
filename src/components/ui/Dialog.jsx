import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { XIcon } from '@phosphor-icons/react';
import { gsap, lockScroll, reducedMotion } from '../../lib/motion';
import './dialog.css';
import { useCopy } from '../../i18n/Text';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';
const dialogs = [];
const restack = () => dialogs.forEach(({ root }, i) => { root.style.zIndex = `calc(var(--z-dialog) + ${i + 1})`; });
const focusableItems = (el) => [...(el?.querySelectorAll(FOCUSABLE) || [])].filter(item => item.getClientRects().length && item.getAttribute('aria-hidden') !== 'true');

export default function Dialog({ open, onClose, label, children, className = '', variant = 'sheet' }) {
  const c = useCopy();
  const panel = useRef(null);
  const backdrop = useRef(null);
  const lastFocus = useRef(null);
  const lockOwner = useRef(Symbol('dialog'));
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const panelNode = panel.current, backdropNode = backdrop.current;
    const instance = { root: panelNode.parentElement };
    dialogs.push(instance);
    // A command palette can open above another dialog. Only the top dialog
    // should trap focus or handle Escape, regardless of component mount order.
    restack();
    const isTop = () => dialogs.at(-1) === instance;
    lastFocus.current = document.activeElement;
    lockScroll(true, lockOwner.current);
    const reduce = reducedMotion();
    gsap.fromTo(backdrop.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: reduce ? 0 : 0.35 });
    gsap.fromTo(panel.current, { y: variant === 'sheet' ? 40 : 0, scale: 0.97, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: reduce ? 0 : 0.55, ease: 'power3.out' });
    const first = panel.current?.querySelector('[data-autofocus]') || focusableItems(panel.current)[0] || panel.current;
    const focusTimer = setTimeout(() => { if (isTop()) first?.focus({ preventScroll: true }); }, 30);

    const onKey = (e) => {
      if (!isTop()) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === 'Tab' && panel.current) {
        const items = focusableItems(panel.current);
        if (!items.length) { e.preventDefault(); panel.current.focus(); return; }
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (!panel.current.contains(document.activeElement)) {
          e.preventDefault();
          (e.shiftKey ? lastEl : firstEl).focus();
        } else if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    const onFocus = (e) => {
      if (isTop() && panel.current && !panel.current.contains(e.target)) {
        (focusableItems(panel.current)[0] || panel.current).focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('focusin', onFocus);
    return () => {
      const wasTop = isTop();
      dialogs.splice(dialogs.indexOf(instance), 1);
      restack();
      clearTimeout(focusTimer);
      gsap.killTweensOf([panelNode, backdropNode]);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('focusin', onFocus);
      lockScroll(false, lockOwner.current);
      if (wasTop && lastFocus.current?.isConnected) lastFocus.current.focus?.({ preventScroll: true });
    };
  }, [open, variant]);

  if (!open) return null;
  return createPortal(
    <div className={`dialog-root dialog-${variant}`}>
      <div ref={backdrop} className="dialog-backdrop" onClick={onClose} aria-hidden="true" />
      <div ref={panel} className={`dialog-panel ${className}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} data-lenis-prevent>
        <button type="button" className="dialog-close icon-btn" onClick={onClose} aria-label={c('Close')}>
          <XIcon size={18} weight="bold" />
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}
