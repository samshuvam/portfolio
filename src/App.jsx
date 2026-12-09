import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import ThemeSync from './components/ThemeSync';
import Intro from './components/intro/Intro';
import Nav from './components/layout/Nav';
import Toasts from './components/layout/Toasts';
import FlightMap from './components/layout/FlightMap';
import EggsController from './components/layout/EggsController';
import WinterAtmosphere from './components/fx/WinterAtmosphere';
import Hero from './components/hero/Hero';
import About from './components/sections/About';
import FlowPath from './components/fx/FlowPath';
import ScrollMeter from './components/ui/ScrollMeter';
import { TermCardHost } from './components/ui/Term';
import { Deferred, defer, mountAllDeferred, preloadDeferred } from './components/ui/Deferred';
import { startSmoothScroll, scrollToTarget } from './lib/motion';
import { setState, useStore } from './lib/store';
import { useAmbient } from './lib/ambient';
import './styles/term-art.css';
import './styles/layout.css';
import './components/layout/tools.css';

// The hero and About ship in the main bundle. Everything below them is code
// split: each section is a placeholder with its id until it nears the
// viewport or the idle preloader (started after the intro) mounts it.
const fog = (variant, loadInner) => () =>
  Promise.all([import('./components/fx/FogReveal'), loadInner()]).then(([{ default: FogReveal }, { default: Inner }]) => ({
    default: function FoggedSection() {
      return (
        <FogReveal variant={variant}>
          <Inner />
        </FogReveal>
      );
    },
  }));

// [key, ids that must exist before the section loads, placeholder height, loader]
const SECTIONS = [
  ['festival', ['festival'], '90vh', () => import('./components/festival/Festival')],
  ['work', ['work'], '170vh', () => import('./components/work/Work')],
  ['lab', ['lab'], '140vh', () => import('./components/lab/Lab')],
  ['world-model', ['world-model'], '480vh', () => import('./components/worldmodel/WorldModelContinuity')],
  ['arcade', ['arcade'], '240vh', () => import('./components/arcade/Arcade')],
  ['papers', ['papers'], '150vh', fog('smog', () => import('./components/sections/Papers'))],
  ['logbook', ['logbook'], '280vh', () => import('./components/sections/Logbook')],
  ['hangar', ['hangar'], '200vh', () => import('./components/hangar/Hangar')],
  ['window', ['window-seat'], '335vh', () => import('./components/fx/WindowView')],
  ['journey', ['journey'], '900vh', () => import('./components/journey/Journey')],
  ['panorama', ['himalaya'], '95vh', () => import('./components/fx/Panorama')],
  ['home', ['home'], '420vh', () => import('./components/home/Home')],
  ['mandir', ['mandir'], '80vh', () => import('./components/fx/JanakiMandir')],
  ['kanya', ['kanya'], '200vh', fog('cloud', () => import('./components/sections/Kanya'))],
  ['life', ['life'], '210vh', () => import('./components/life/Life')],
  ['frames', ['frames'], '160vh', () => import('./components/frames/Frames')],
  ['wow', ['wow'], '250vh', () => import('./components/wow/Wow')],
  ['now', ['now'], '200vh', () => import('./components/sections/Now')],
  ['contact', ['contact'], '240vh', () => import('./components/contact/Contact')],
  ['finale', ['airport', 'landing'], '450vh', () => import('./components/finale/Finale')],
].map(([key, ids, height, load]) => ({ entry: defer(key, load), ids, height }));

const PlaneLayer = lazy(() => import('./three/PlaneLayer'));
const ProjectDialog = lazy(() => import('./components/work/ProjectDialog'));
const CommandPalette = lazy(() => import('./components/layout/CommandPalette'));
const Passport = lazy(() => import('./components/layout/Passport'));

// True once the intro has finished and the browser has had a quiet moment.
function useIdleAfterIntro() {
  const loaded = useStore((s) => s.loaded);
  const intro = useStore((s) => s.intro);
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (idle || !loaded || intro !== 'done') return undefined;
    const ric = window.requestIdleCallback;
    const id = ric ? ric(() => setIdle(true), { timeout: 2000 }) : window.setTimeout(() => setIdle(true), 600);
    return () => (ric ? window.cancelIdleCallback(id) : clearTimeout(id));
  }, [idle, loaded, intro]);
  return idle;
}

export default function App() {
  useAmbient();
  const loaded = useStore((s) => s.loaded);
  const intro = useStore((s) => s.intro);
  const paletteOpen = useStore((s) => s.palette);
  const passportOpen = useStore((s) => s.passport);
  const project = useStore((s) => s.project);
  const idle = useIdleAfterIntro();
  const anchored = useRef(false);

  useEffect(() => {
    startSmoothScroll();
  }, []);

  useEffect(() => {
    if (idle) preloadDeferred();
  }, [idle]);

  // Cmd/Ctrl+K works before the palette's code has loaded.
  useEffect(() => {
    if (idle) return undefined;
    const key = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setState({ palette: true });
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [idle]);

  useEffect(() => {
    // The fog handoff sets loaded before it releases the scroll lock. Wait for
    // its completion so a deep link is not consumed while Lenis is stopped.
    if (!loaded || intro !== 'done') return undefined;
    let active = true;
    const followHash = () => {
      if (!active) return;
      let id;
      try {
        id = decodeURIComponent(location.hash.slice(1));
      } catch {
        return;
      }
      if (!id) return;
      const target = document.getElementById(id);
      if (target) {
        scrollToTarget(target, { duration: 0 });
        return;
      }
      // An anchor inside a section that has not loaded yet (#ritu, #kalyani):
      // mount every section, then look again.
      mountAllDeferred()?.then(() => {
        const late = document.getElementById(id);
        if (active && late) scrollToTarget(late, { duration: 0 });
      });
    };
    if (!anchored.current)
      document.fonts.ready.then(() => {
        if (!active) return;
        anchored.current = true;
        followHash();
      });
    window.addEventListener('hashchange', followHash);
    return () => {
      active = false;
      window.removeEventListener('hashchange', followHash);
    };
  }, [loaded, intro]);

  return (
    <>
      <ThemeSync />
      <EggsController />
      <WinterAtmosphere />
      <Intro />
      <Nav />
      <ScrollMeter />
      <Suspense fallback={null}>
        <PlaneLayer />
      </Suspense>
      <main id="main">
        <FlowPath />
        <Hero />
        <About />
        {SECTIONS.map(({ entry, ids, height }) => (
          <Deferred key={entry.key} entry={entry} ids={ids} height={height} />
        ))}
      </main>
      <FlightMap />
      <div className="grain" aria-hidden="true" />
      <Toasts />
      <TermCardHost />
      <Suspense fallback={null}>
        {(idle || project) && <ProjectDialog />}
        {(idle || paletteOpen) && <CommandPalette />}
        {(idle || passportOpen) && <Passport />}
      </Suspense>
    </>
  );
}
