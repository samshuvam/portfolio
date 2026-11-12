import { useCallback, useEffect, useRef, useState } from 'react';
import { CaretLeftIcon, CaretRightIcon, PauseIcon, PlayIcon } from '@phosphor-icons/react';

import { randomJoke } from '../../data/jokes';
import { noteJoke } from '../../lib/eggs';
import { useLang, useLocalize } from '../../i18n';
import { reducedMotion } from '../../lib/motion';
import { sound } from '../../lib/sound';
import { hidePlane, planeBus, showPlane } from '../../three/planeBus';
import overlay from '../../i18n/content/jokes';
import { WINDOW_VIEWS } from '../../data/windowViews';
import './nepal.css';
import './window-flight.css';

const AUTO_CYCLE_MS = 5600;

export default function WindowView() {
  const lang = useLang();
  const loc = useLocalize(overlay);
  const [joke, setJoke] = useState(null);
  const [fallback, setFallback] = useState(() => reducedMotion());

  const root = useRef(null);
  const canvas = useRef(null);
  const stage = useRef(null);
  const sceneHandle = useRef(null);
  const basePanoramaRef = useRef(0);
  const withdrawRef = useRef(0);

  const [view, setView] = useState(0);
  const [shownView, setShownView] = useState(0);
  const [changing, setChanging] = useState(false);
  const [seated, setSeated] = useState(false);
  const [inViewport, setInViewport] = useState(false);
  const [autoTour, setAutoTour] = useState(true);
  const [fit, setFit] = useState(false);

  const syncPanoramaOpacity = useCallback(() => {
    if (!stage.current) return;
    const base = basePanoramaRef.current;
    const w = withdrawRef.current;
    // Dissolve the 2D high-res plate cleanly into the 3D cabin window as soon as the 3D camera withdraws
    const effective = base * Math.max(0, 1 - w * 2.75);
    stage.current.style.setProperty('--panorama', effective.toFixed(4));
    stage.current.style.setProperty('--window-zoom', (1 - w * 0.06).toFixed(4));
  }, []);

  const triggerWindowChange = useCallback(
    (nextIndex) => {
      const total = WINDOW_VIEWS.length;
      const target = ((nextIndex % total) + total) % total;
      if (fallback) {
        setView(target);
        setShownView(target);
        return;
      }
      if (sceneHandle.current) {
        sceneHandle.current.setView(target);
      } else {
        setView(target);
        setShownView(target);
      }
    },
    [fallback],
  );

  // Automatic window-to-window cabin tour when seated at the window
  useEffect(() => {
    if (fallback || !seated || !inViewport || !autoTour || changing) return undefined;
    const id = window.setTimeout(() => {
      triggerWindowChange(view + 1);
    }, AUTO_CYCLE_MS);
    return () => window.clearTimeout(id);
  }, [fallback, seated, inViewport, autoTour, changing, view, triggerWindowChange]);

  const l = {
    en: [
      'Take the window seat.',
      'Scroll into the A350 cabin, then glide from window to window across six aerial chapters of Nepal—from Sagarmatha and Janakpur sunrise to Pokhara, Panchthar, Mustang, and Kathmandu dusk.',
      'A word from your captain',
      'View from an aircraft window',
      'Auto Window Tour',
      'Paused',
      'Zooming out to cabin · gliding to Seat',
    ],
    ne: [
      'झ्यालको सिट लिनुहोस्।',
      'स्क्रोल गरी विमानभित्र जानुहोस् र नेपालका ६ हवाई दृश्यहरू झ्यालैपिच्छे घुम्नुहोस्।',
      'कप्तानको एउटा कुरा',
      'विमानको झ्यालबाट दृश्य',
      'स्वचालित झ्याल यात्रा',
      'रोकिएको',
      'अर्को झ्यालतर्फ जाँदै · सिट',
    ],
    mai: [
      'खिड़की लगक सीट लिअ।',
      'स्क्रोलसँ विमान भितर आउ आ नेपालक ६ हवाई दृश्य एक खिड़कीसँ दोसर खिड़की धरि देखू।',
      'कप्तानक एकटा बात',
      'विमानक खिड़की सँ दृश्य',
      'स्वचालित खिड़की यात्रा',
      'रोकल',
      'दोसर खिड़की दिस जा रहल · सीट',
    ],
  }[lang];

  useEffect(() => {
    if (fallback) return undefined;
    let alive = true;
    let scene;
    let bootIo;
    let activeIo;
    let ro;
    let raf = 0;
    let booted = false;

    const apply = (r) => {
      if (!root.current || !stage.current) return;
      const vh = window.innerHeight || 1;
      const rawProgress = -r.top / Math.max(1, r.height - vh);
      const q = Math.min(1, Math.max(0, rawProgress));

      // Approach phase before sticky lock (r.top: 0.95*vh -> 0):
      // Guide the global 3D scrolling plane (SUV-1478) right into this section's sky!
      const approaching = r.top > 0 && r.top < vh * 0.95;
      const exiting = r.bottom < vh * 0.88 && r.bottom > 0;

      if (approaching) {
        const b = Math.min(1, Math.max(0, 1 - r.top / (vh * 0.92)));
        const mobile = window.innerWidth < 768;
        planeBus.windowPose = {
          blend: b * b * (3 - 2 * b),
          x: -0.06 * (1 - b),
          y: 0.04,
          z: 2.8,
          povRx: 0.14,
          povRy: -0.05,
          s: mobile ? 0.66 : 0.46,
          yaw: -32,
          pitch: 0.03,
          above: b > 0.25,
        };
      } else if (exiting) {
        const b = Math.min(1, Math.max(0, (r.bottom - vh * 0.2) / (vh * 0.68)));
        const mobile = window.innerWidth < 768;
        planeBus.windowPose = {
          blend: b,
          x: 0.25 * (1 - b),
          y: 0.18,
          z: 2.2,
          povRx: 0.22,
          povRy: -0.08,
          s: mobile ? 0.48 : 0.3,
          yaw: -22,
          pitch: 0.06,
          above: false,
        };
      } else if (r.top >= vh * 0.95 || r.bottom <= 0) {
        planeBus.windowPose = null;
      }

      // Seamless baton handoff: WindowFlightScene's aircraft is hidden until
      // SUV-1478 arrives at sticky lock (q > 0.005) and hands back on exit!
      const localTakesOver = r.top <= vh * 0.04 && r.bottom >= vh * 0.84;
      const aircraftOpacity = localTakesOver ? Math.min(1, Math.max(0, (vh * 0.04 - r.top) / (vh * 0.09))) : 0;

      if (localTakesOver && aircraftOpacity > 0.55) {
        hidePlane('window-seat');
        planeBus.windowPose = null;
      } else {
        showPlane('window-seat');
      }

      root.current.style.setProperty('--seat-progress', q);
      stage.current.style.setProperty('--window-opacity', 1);
      stage.current.style.setProperty('--aircraft-opacity', aircraftOpacity.toFixed(3));
      stage.current.dataset.cabin = q > 0.46 ? 'inside' : 'outside';
      stage.current.dataset.seated = q > 0.86 ? 'true' : 'false';
      stage.current.style.setProperty('--shell-flash', Math.max(0, 1 - Math.abs(q - 0.46) / 0.055));
      basePanoramaRef.current = Math.min(1, Math.max(0, (q - 0.8) / 0.11));
      syncPanoramaOpacity();
      setSeated((prev) => {
        const next = q > 0.86;
        return prev === next ? prev : next;
      });
      scene?.setProgress(q);
    };

    const update = () => {
      raf = 0;
      if (!alive || !root.current) return;
      apply(root.current.getBoundingClientRect());
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);

    const bootScene = () => {
      if (booted || !alive) return;
      booted = true;
      import('../../three/WindowFlightScene')
        .then(({ createWindowFlightScene }) => {
          if (!alive || !canvas.current) return;
          try {
            scene = createWindowFlightScene(canvas.current, {
              onViewChange: (i, busy) => {
                if (!alive) return;
                setView(i);
                if (!busy) setShownView(i);
                setChanging(busy);
              },
              onTravelFrame: (withdraw, activeIdx) => {
                if (!alive) return;
                withdrawRef.current = withdraw;
                syncPanoramaOpacity();
                setShownView((prev) => (prev === activeIdx ? prev : activeIdx));
              },
            });
            sceneHandle.current = scene;
            ro = new ResizeObserver(() => {
              if (!canvas.current) return;
              const r = canvas.current.getBoundingClientRect();
              scene.resize(r.width, r.height);
              schedule();
            });
            ro.observe(canvas.current);
            update();
            scene.ready
              .then(() => {
                if (!alive || !stage.current) return;
                activeIo = new IntersectionObserver(
                  ([e]) => {
                    setInViewport(e.isIntersecting);
                    scene.setActive(e.isIntersecting);
                    if (!e.isIntersecting) {
                      showPlane('window-seat');
                      planeBus.windowPose = null;
                    }
                    schedule();
                  },
                  { threshold: 0 },
                );
                activeIo.observe(stage.current);
              })
              .catch(() => {
                if (alive) setFallback(true);
              });
          } catch {
            setFallback(true);
          }
        })
        .catch(() => {
          if (alive) setFallback(true);
        });
    };

    bootIo = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          bootIo.disconnect();
          bootScene();
        }
      },
      { rootMargin: '110% 0px 110% 0px' },
    );
    if (root.current) bootIo.observe(root.current);
    update();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      ro?.disconnect();
      bootIo?.disconnect();
      activeIo?.disconnect();
      scene?.dispose();
      sceneHandle.current = null;
      planeBus.windowPose = null;
      showPlane('window-seat');
    };
  }, [fallback, syncPanoramaOpacity]);

  const activeData = WINDOW_VIEWS[view] || WINDOW_VIEWS[0];

  return (
    <section id="window-seat" ref={root} className={`window-flight ${fallback ? 'is-static' : ''}`} aria-label={l[0]}>
      <div className="window-flight-sticky" ref={stage}>
        {!fallback && <canvas ref={canvas} className="window-flight-canvas" aria-hidden="true" />}
        <div className="window-flight-clouds" aria-hidden="true" />
        <div className="window-shell-flash" aria-hidden="true" />

        <div className="wrap window-flight-content">
          {fallback && (
            <div className={`window-frame ${fit ? 'is-fit' : ''}`}>
              <img src={activeData.src} alt={l[3]} loading="lazy" />
            </div>
          )}
          <div className="window-flight-copy">
            <p className="t-label">
              SUV-1478 · FIRST CLASS CABIN · SEAT {activeData.seat}
            </p>
            <h2 className="t-title">{l[0]}</h2>
            <p className="t-lede">{l[1]}</p>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                sound.tick();
                const j = randomJoke('aviation');
                setJoke(j);
                noteJoke(j.id);
              }}
            >
              {l[2]}
            </button>
            {joke && (
              <p className="window-joke" aria-live="polite">
                {loc(joke).text}
              </p>
            )}
          </div>
        </div>

        {!fallback && (
          <span className="window-flight-hint">
            {lang === 'en'
              ? 'SCROLL INTO YOUR WINDOW SEAT'
              : lang === 'ne'
                ? 'आफ्नो सिटतर्फ स्क्रोल गर्नुहोस्'
                : 'अपन सीट दिस स्क्रोल करू'}{' '}
            <span aria-hidden="true">↓</span>
          </span>
        )}

        <div
          className={`seat-panorama ${changing ? 'is-changing' : ''} ${fit ? 'is-fit' : ''}`}
          aria-hidden={!seated}
        >
          {WINDOW_VIEWS.map((v, i) => (
            <img key={v.seat} src={v.src} alt={v.caption} className={shownView === i ? 'is-current' : ''} />
          ))}
        </div>

        <div className="seat-view-controls" hidden={!seated && !fallback}>
          <div className="seat-view-topbar">
            <div className="seat-view-meta">
              <span className="seat-badge-pill">
                SUV-1478 · SEAT {activeData.seat} ({view + 1}/{WINDOW_VIEWS.length})
              </span>
              <span className="seat-caption-live" aria-live="polite">
                {changing ? `${l[6]} ${activeData.seat} — ${activeData.name}…` : activeData.caption}
              </span>
              <span className="seat-coords-tag">{activeData.coords}</span>
            </div>

            <div className="seat-view-actions">
              {!fallback && (
                <button
                  type="button"
                  className={`panorama-fit seat-autotour-btn ${autoTour ? 'is-on' : ''}`}
                  aria-pressed={autoTour}
                  onClick={() => {
                    sound.tick();
                    setAutoTour((v) => !v);
                  }}
                >
                  {autoTour ? <PauseIcon size={11} weight="fill" /> : <PlayIcon size={11} weight="fill" />}
                  <span>{autoTour ? l[4] : `${l[4]} (${l[5]})`}</span>
                </button>
              )}
              <div className="seat-step-btns">
                <button
                  type="button"
                  className="panorama-fit"
                  aria-label="Previous cabin window"
                  onClick={() => {
                    sound.click();
                    triggerWindowChange(view - 1);
                  }}
                >
                  <CaretLeftIcon size={12} weight="bold" />
                </button>
                <button
                  type="button"
                  className="panorama-fit"
                  aria-label="Next cabin window"
                  onClick={() => {
                    sound.click();
                    triggerWindowChange(view + 1);
                  }}
                >
                  <CaretRightIcon size={12} weight="bold" />
                </button>
              </div>
              <button
                type="button"
                className="panorama-fit"
                onClick={() => setFit(!fit)}
                aria-pressed={fit}
              >
                {fit ? (fallback ? 'Fill window' : 'Fill screen') : 'Fit full image'}
              </button>
            </div>
          </div>

          {/* Live progress bar for automatic window-to-window tour */}
          {!fallback && autoTour && seated && !changing && (
            <div className="seat-autotour-track" aria-hidden="true">
              <span key={`${view}-${inViewport}`} className="seat-autotour-fill" />
            </div>
          )}

          <div className="seat-view-grid" role="group" aria-label="Choose your cabin window view">
            {WINDOW_VIEWS.map((v, i) => (
              <button
                key={v.seat}
                type="button"
                className={`seat-view-button ${view === i ? 'is-selected' : ''}`}
                aria-pressed={view === i}
                onClick={() => {
                  sound.click();
                  triggerWindowChange(i);
                }}
              >
                <img src={v.src} alt="" loading="lazy" />
                <span>
                  <b>{v.name}</b>
                  <small>
                    SEAT {v.seat} · {v.region}
                  </small>
                </span>
              </button>
            ))}
          </div>
          <small className="seat-view-footnote">
            6 Aerial Nepal Cabin Windows · Camera zooms out to the 3D First Class aisle and glides to each window · Scroll down to continue
          </small>
        </div>
      </div>
    </section>
  );
}
