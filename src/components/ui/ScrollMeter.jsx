import { useEffect, useRef, useState } from 'react';
import { waypoints } from '../../data/waypoints';
import { ScrollTrigger, gsap, reducedMotion, scrollState } from '../../lib/motion';
import { useLang, localDigits } from '../../i18n';
import { flightProfile, formatAltitude, phaseFor } from '../layout/flightPhases';
import { onFlightProgress, useActiveWaypoint } from './flightTracker';
import './scroll-meter.css';

// The altitude tape: a hairline instrument on the right edge of wide screens,
// like the altitude strip on a primary flight display. Every waypoint is a
// tick at its real position in the page, the aircraft index rides the scroll,
// and the readout shows the current waypoint code and flight level. When the
// flight crosses into a new waypoint the code scrambles to the new one.
// Decorative (aria-hidden): the flight map carries the same information.

export default function ScrollMeter() {
  const lang = useLang();
  const active = useActiveWaypoint();
  const [ticks, setTicks] = useState([]);
  const index = useRef(null);
  const alt = useRef(null);
  const code = useRef(null);
  const firstCode = useRef(true);

  // Tick positions (fraction of the scrollable page), measured on layout
  // changes only.
  useEffect(() => {
    const main = document.getElementById('main');
    let raf = 0;
    const measure = () => {
      raf = 0;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const y0 = window.scrollY;
      const next = waypoints.flatMap((w) => {
        const el = document.getElementById(w.id);
        if (!el) return [];
        const at = Math.min(1, Math.max(0, (el.getBoundingClientRect().top + y0 - window.innerHeight * 0.45) / max));
        return [{ id: w.id, at, phase: phaseFor(w.id).n }];
      });
      setTicks((prev) => (prev.length === next.length && prev.every((t, i) => t.id === next[i].id && Math.abs(t.at - next[i].at) < 0.002) ? prev : next));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    ScrollTrigger.addEventListener('refresh', schedule);
    const ro = new ResizeObserver(schedule);
    if (main) ro.observe(main);
    schedule();
    return () => {
      cancelAnimationFrame(raf);
      ScrollTrigger.removeEventListener('refresh', schedule);
      ro.disconnect();
    };
  }, []);

  // The index and the flight level follow the scroll (DOM writes only).
  useEffect(() => {
    let last = -1;
    return onFlightProgress((p) => {
      if (index.current) index.current.style.setProperty('--p', p.toFixed(4));
      const f = flightProfile(p, Math.min(1, Math.abs(scrollState.velocity) / 2400));
      if (f.altitude === last || !alt.current) return;
      last = f.altitude;
      alt.current.textContent = localDigits(formatAltitude(f.altitude, 'GND'), lang);
    });
  }, [lang]);

  // A short scramble when the waypoint changes.
  const wp = waypoints.find((w) => w.id === active) || waypoints[0];
  useEffect(() => {
    const el = code.current;
    if (!el) return undefined;
    if (firstCode.current || reducedMotion()) {
      firstCode.current = false;
      el.textContent = wp.code;
      return undefined;
    }
    const tween = gsap.to(el, { duration: 0.5, ease: 'none', scrambleText: { text: wp.code, chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', speed: 0.6 } });
    return () => tween.kill();
  }, [wp.code]);

  const activeIndex = waypoints.indexOf(wp);

  return (
    <div className="scroll-meter" aria-hidden="true">
      <div className="sm-tape">
        {ticks.map((t) => {
          const i = waypoints.findIndex((w) => w.id === t.id);
          return <i key={t.id} className="sm-tick" style={{ '--at': t.at }} data-state={i < activeIndex ? 'passed' : i === activeIndex ? 'here' : undefined} data-phase={t.phase} />;
        })}
        <span ref={index} className="sm-index">
          <svg viewBox="0 0 12 12" width="12" height="12">
            <path d="M12 6 2 0.8v10.4Z" fill="currentColor" />
          </svg>
          <span className="sm-read">
            <b ref={code}>{wp.code}</b>
            <span ref={alt}>GND</span>
          </span>
        </span>
      </div>
    </div>
  );
}
