import { Component, lazy, Suspense, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { ScrollTrigger, getLenis, setScrollPrep } from '../../lib/motion';
import { useT } from '../../i18n';
import chrome from '../../i18n/ui/chrome';

// Below-the-fold sections load on demand. Each one is declared once with
// defer(key, loader) and rendered with <Deferred entry={...} ids={...} />.
// Until its code arrives the page holds a placeholder <section> carrying the
// section's id and a sensible height, so the nav, hash links, the route line
// and the flight tracker already know where it is.
//
// A section mounts when it comes within about two screens of the viewport,
// when the idle preloader reaches it (started after the intro), or when
// something scrolls to a target (scrollToTarget waits for every section so
// the landing point is exact).

const entries = [];
const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const emit = () => listeners.forEach((fn) => fn());

const once = (load) => {
  let promise = null;
  return () => (promise ||= load());
};

export function defer(key, load) {
  const entry = { key, wanted: false, present: false, mounted: false, prefetched: false };
  entry.load = once(load);
  entry.Component = lazy(entry.load);
  entries.push(entry);
  return entry;
}

function want(entry) {
  if (entry.wanted) return;
  entry.wanted = true;
  emit();
}
// Fetch first, then mount, so the swap never flashes the fallback.
const fetchThenMount = (entry) =>
  entry
    .load()
    .catch(() => null)
    .then(() => {
      entry.prefetched = true;
      want(entry);
    });

// ---- refresh scroll-driven layout after a section mounts -----------------

let refreshTimer = 0;
// Lenis caches the scroll limit; ScrollTrigger caches every start and end.
function relayout() {
  getLenis()?.resize();
  ScrollTrigger.refresh();
}
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(relayout, 380);
}

const waiters = new Set();
function settle() {
  const pending = entries.some((e) => e.present && !e.mounted);
  if (pending) return;
  waiters.forEach((resolve) => resolve());
  waiters.clear();
}

// Mount every section that is still a placeholder. Resolves once all of them
// are in the page and laid out; null when there is nothing to wait for.
export function mountAllDeferred() {
  const pending = entries.filter((e) => e.present && !e.mounted);
  if (!pending.length) return null;
  pending.forEach(want);
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timeout);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          clearTimeout(refreshTimer);
          relayout();
          resolve();
        }),
      );
    };
    const timeout = window.setTimeout(() => {
      waiters.delete(done);
      done();
    }, 6000);
    waiters.add(done);
    settle();
  });
}
setScrollPrep(mountAllDeferred);

// ---- idle preloader --------------------------------------------------------
// Prefetch section code chunks in idle slices without mounting all 19 DOM +
// WebGL trees at once; sections mount smoothly via IntersectionObserver as
// they come within 1.5 viewports of the reader (or immediately on anchor jump).

let preloading = false;
export function preloadDeferred() {
  if (preloading || typeof window === 'undefined') return;
  preloading = true;
  const idle = window.requestIdleCallback || ((fn) => window.setTimeout(fn, 240));
  const step = () => {
    const next = entries.find((e) => e.present && !e.prefetched && !e.wanted);
    if (!next) {
      preloading = false;
      return;
    }
    idle(
      () => {
        next.prefetched = true;
        next
          .load()
          .catch(() => null)
          .then(() => window.setTimeout(step, 140));
      },
      { timeout: 1500 },
    );
  };
  step();
}

// ---- components ------------------------------------------------------------

class SlotBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Mounted({ entry }) {
  useLayoutEffect(() => {
    entry.mounted = true;
    settle();
    scheduleRefresh();
    return () => {
      entry.mounted = false;
    };
  }, [entry]);
  return null;
}

function Slot({ ids, height, label, slotRef }) {
  return (
    <section ref={slotRef} id={ids[0]} className="lazy-slot" style={{ '--slot-h': height }} aria-busy={label ? 'true' : undefined}>
      {label && (
        <span className="lazy-slot-mark">
          <i aria-hidden="true" />
          {label}
        </span>
      )}
      {ids.slice(1).map((id) => (
        <span key={id} id={id} className="lazy-slot-anchor" />
      ))}
    </section>
  );
}

export function Deferred({ entry, ids, height = '120vh', props }) {
  const t = useT(chrome);
  const wanted = useSyncExternalStore(subscribe, () => entry.wanted, () => false);
  const slot = useRef(null);

  useEffect(() => {
    entry.present = true;
    return () => {
      entry.present = false;
    };
  }, [entry]);

  // Mount when the placeholder comes within reach of the viewport.
  useEffect(() => {
    if (wanted || !slot.current) return undefined;
    const io = new IntersectionObserver(
      ([hit]) => {
        if (!hit.isIntersecting) return;
        io.disconnect();
        fetchThenMount(entry);
      },
      { rootMargin: '110% 0px 110% 0px' },
    );
    io.observe(slot.current);
    return () => io.disconnect();
  }, [entry, wanted]);

  const placeholder = <Slot ids={ids} height={height} label={t('lazy.loading')} slotRef={slot} />;
  if (!wanted) return placeholder;
  const Section = entry.Component;
  const fail = () => {
    entry.mounted = true;
    settle();
  };
  return (
    <SlotBoundary fallback={<Slot ids={ids} height="40vh" />} onFail={fail}>
      <Suspense fallback={placeholder}>
        <Section {...props} />
        <Mounted entry={entry} />
      </Suspense>
    </SlotBoundary>
  );
}
