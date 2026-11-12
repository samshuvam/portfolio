import { useEffect, useRef, useState } from 'react';
import {
  AirplaneLandingIcon,
  AirplaneTakeoffIcon,
  ArrowsOutSimpleIcon,
  ArrowsInSimpleIcon,
  BroadcastIcon,
  ChatCircleDotsIcon,
  CompassIcon,
  DownloadSimpleIcon,
  DropIcon,
  MagnifyingGlassPlusIcon,
  MoonStarsIcon,
  SunHorizonIcon,
  SunIcon,
  VideoCameraIcon,
} from '@phosphor-icons/react';
import { reducedMotion, scrollToTarget } from '../../lib/motion';
import { hidePlane, showPlane } from '../../three/planeBus';
import { TRAFFIC } from '../../three/trafficSchedule';
import { findEgg } from '../../lib/eggs';
import { sound } from '../../lib/sound';
import Footer from '../layout/Footer';
import { MdxArrow, MdxCharText } from '../ui/MdxButton';
import { useT, useLang, localDigits } from '../../i18n';
import dict from '../../i18n/ui/finale';
import release from '../../data/release.generated.json';
import './finale.css';

const FLEET_SHOWCASE = [
  { call: 'SUV-1478', badge: 'A350-900 Flagship' },
  { call: '9N-CARGO', badge: '747-8F Freighter' },
  { call: 'G-SUVM', badge: 'Supersonic Delta' },
  { call: '9N-ANL', badge: 'A350-1000 09R' },
  { call: '9N-JKR', badge: 'ATR 72-600 Prop' },
  { call: '9N-LUK', badge: 'Twin Otter STOL' },
  { call: '9N-VIP', badge: 'Global 7500 VIP' },
  { call: 'EV-4D01', badge: '4D eVTOL Taxi' },
  { call: '9N-RESQ', badge: 'H145 SAR Heli' },
  { call: '9N-KTM', badge: 'Gate A2 A350' },
  { call: '9N-PTN', badge: 'Gate A4 A350' },
];

function Board({ t, traffic, onSelectFlight }) {
  const suvRow = traffic?.find((r) => r.call === 'SUV-1478');
  const depRow = traffic?.find((r) => r.call === '9N-ANL');
  const cargoRow = traffic?.find((r) => r.call === '9N-CARGO');
  const evRow = traffic?.find((r) => r.call === 'EV-4D01');
  const suvStatus = suvRow?.status || 'FINAL APP 27L';

  return (
    <div className="fin-board" role="group" aria-label={t('boardTitle')}>
      <div className="fin-board-top">
        <b>{t('boardTitle')}</b>
        <span>{t('airport')}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col" style={{ width: '24%' }}>
              {t('colFlight')}
            </th>
            <th scope="col" style={{ width: '28%' }}>
              {t('colFrom')}
            </th>
            <th scope="col" style={{ width: '29%' }}>
              {t('colStatus')}
            </th>
            <th scope="col">{t('colGate')}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            className="fin-board-row-interactive"
            onClick={() => onSelectFlight?.('SUV-1478')}
            title="Click to inspect Flagship SUV-1478"
          >
            <td>SUV-1478</td>
            <td>
              {t('fromJkr')}
              <small className="traffic-destination">→ KTM</small>
            </td>
            <td className="is-live" aria-live="polite">
              <span key={suvStatus} className="fin-flip">
                {suvStatus}
              </span>
            </td>
            <td className="is-live">VIP A1</td>
          </tr>
          {TRAFFIC.map((f) => {
            const liveRow = traffic?.find((r) => r.call === f.call && r.visible);
            return (
              <tr
                key={f.call}
                className="fin-board-row-interactive"
                onClick={() => onSelectFlight?.(f.call)}
              >
                <td>{f.call}</td>
                <td>
                  {f.from}
                  <small className="traffic-destination">→ {f.to}</small>
                </td>
                <td className={liveRow ? 'is-live' : 'is-dim'}>{liveRow?.status || 'EXPECTED'}</td>
                <td className="is-dim">{f.call === 'SHUV-ACB' ? '09R' : '27L'}</td>
              </tr>
            );
          })}
          <tr className="fin-board-row-interactive" onClick={() => onSelectFlight?.('9N-ANL')}>
            <td>9N-ANL</td>
            <td>
              Kathmandu
              <small className="traffic-destination">→ Narita</small>
            </td>
            <td className="is-live">{depRow?.status || 'LINEUP RWY 09R'}</td>
            <td className="is-live">09R</td>
          </tr>
          <tr className="fin-board-row-interactive" onClick={() => onSelectFlight?.('9N-CARGO')}>
            <td>9N-CARGO</td>
            <td>
              Frankfurt
              <small className="traffic-destination">→ 747-8F Cargo</small>
            </td>
            <td className="is-live">{cargoRow?.status || 'NOSE CARGO OPEN'}</td>
            <td className="is-live">C1</td>
          </tr>
          <tr className="fin-board-row-interactive" onClick={() => onSelectFlight?.('EV-4D01')}>
            <td>EV-4D01</td>
            <td>
              Patan 4D
              <small className="traffic-destination">→ Vertiport</small>
            </td>
            <td className="is-live">{evRow?.status || '4D CORRIDOR'}</td>
            <td className="is-live">PAD V-01</td>
          </tr>
          <tr>
            <td>9N-KLY</td>
            <td className="is-dim">TBF</td>
            <td className="is-dim">{t('kalyaniStatus')}</td>
            <td className="is-dim">TBF</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Card({ t, className = '', onFocus }) {
  const toContact = (e) => {
    e.preventDefault();
    scrollToTarget('#contact');
  };
  return (
    <div className={`fin-note fin-card ${className}`} onFocus={onFocus}>
      <p className="t-label fin-kicker">{t('cardKicker')}</p>
      <h3>{t('cardTitle')}</h3>
      <p>{t('cardText')}</p>
      <ul className="fin-chips">
        <li className="chip">{t('chip1', { cgpa: localDigits('8.61') })}</li>
        <li className="chip">{t('chip2', { n: localDigits(2) })}</li>
        <li className="chip">{t('chip3')}</li>
      </ul>
      <div className="fin-actions">
        <a
          data-btn-hover=""
          className="btn btn-accent mdx-hover-target"
          href="/CV.pdf"
          download="Shuvam-Singh-CV.pdf"
        >
          <DownloadSimpleIcon size={18} weight="bold" aria-hidden="true" />
          <MdxCharText text={t('cv')} />
          <MdxArrow size={17} />
        </a>
        <a
          data-btn-hover=""
          className="btn btn-ghost mdx-hover-target"
          href="#contact"
          onClick={toContact}
        >
          <ChatCircleDotsIcon size={18} weight="bold" aria-hidden="true" />
          <MdxCharText text={t('contact')} />
        </a>
      </div>
    </div>
  );
}

function CockpitHudOverlay({ suv }) {
  const speed = suv?.speed ?? 142;
  const alt = suv?.altitude ?? 320;
  const pitch = suv?.pitchDeg ?? 2.5;
  const n1 = suv?.n1 ?? 54;
  const status = suv?.status || 'FINAL APP 27L';

  return (
    <div className="airport-cockpit-hud" aria-hidden="true">
      <div className="cockpit-hud-top">
        <span>A350-900 · SUV-1478 CAPTAIN HUD</span>
        <span>ILS RWY 27L · 109.50 MHz · CRS 270°</span>
        <span>THRUST N1 {n1}%</span>
      </div>

      <div className="cockpit-hud-center">
        <div className="cockpit-tape">
          <small>IAS / GS</small>
          <strong>{speed}</strong>
          <span>KT</span>
        </div>

        <svg className="cockpit-reticle" viewBox="0 0 220 160">
          <line x1="20" y1="80" x2="82" y2="80" stroke="currentColor" strokeWidth="1.6" />
          <line x1="138" y1="80" x2="200" y2="80" stroke="currentColor" strokeWidth="1.6" />
          <path d="M92 80 L104 80 L110 87 L116 80 L128 80" fill="none" stroke="#ffcf6b" strokeWidth="2.2" />
          <g transform={`translate(0, ${Math.max(-28, Math.min(28, pitch * 2.5))})`}>
            <line x1="68" y1="52" x2="94" y2="52" stroke="currentColor" strokeWidth="1.3" />
            <line x1="126" y1="52" x2="152" y2="52" stroke="currentColor" strokeWidth="1.3" />
            <text x="54" y="55" fill="currentColor" fontSize="8">
              +5
            </text>
            <line x1="68" y1="108" x2="94" y2="108" stroke="currentColor" strokeWidth="1.3" strokeDasharray="4 3" />
            <line x1="126" y1="108" x2="152" y2="108" stroke="currentColor" strokeWidth="1.3" strokeDasharray="4 3" />
            <text x="52" y="111" fill="currentColor" fontSize="8">
              -5
            </text>
          </g>
        </svg>

        <div className="cockpit-tape cockpit-tape--right">
          <small>RA / AGL</small>
          <strong>{alt}</strong>
          <span>FT</span>
        </div>
      </div>

      <div className="cockpit-hud-bottom">
        <span>AUTOLAND CAT IIIB · {status}</span>
      </div>
    </div>
  );
}

function AirportRadarScope({ traffic, selected, onSelect }) {
  const visibleFlights = (traffic || []).filter((r) => r.visible);
  const toRadarXY = (x = 0, z = 0) => {
    const rx = Math.max(8, Math.min(92, ((x + 150) / 340) * 84 + 8));
    const ry = Math.max(10, Math.min(90, ((z + 45) / 205) * 80 + 10));
    return { rx, ry };
  };

  return (
    <div className="airport-radar" role="region" aria-label="VNKT Live Surface and Approach Radar">
      <div className="airport-radar-head">
        <span>VNKT ASR-11 RADAR</span>
        <span>CLICK BLIP TO INSPECT</span>
      </div>
      <div className="airport-radar-screen">
        <span className="airport-radar-sweep" aria-hidden="true" />
        <span className="airport-radar-ring" aria-hidden="true" />
        <span className="airport-radar-rwy" title="Runway 27L" />
        {visibleFlights.map((f) => {
          const { rx, ry } = toRadarXY(f.x, f.z);
          const isSel = selected === f.call;
          return (
            <button
              key={f.call}
              type="button"
              className={`airport-radar-blip ${f.call === 'SUV-1478' ? 'is-suv' : ''} ${f.call === 'EV-4D01' ? 'is-evtol' : ''} ${isSel ? 'is-selected' : ''}`}
              style={{ left: `${rx}%`, top: `${ry}%` }}
              onClick={() => {
                sound.tick();
                onSelect?.(f.call);
              }}
              title={`${f.call} · ${f.model || ''} · ${f.status}`}
            >
              <span>{f.call}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function Finale() {
  const t = useT(dict);
  const lang = useLang();
  const reduced = useRef(reducedMotion()).current;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [traffic, setTraffic] = useState([]);
  const [suvTelemetry, setSuvTelemetry] = useState(null);
  const [exploring, setExploring] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [paused, setPaused] = useState(reduced);
  const [selected, setSelected] = useState('SUV-1478');
  const [hovered, setHovered] = useState(null);
  const [activeCam, setActiveCam] = useState('overview');
  const [timeMood, setTimeMood] = useState('auto');
  const [zoomDist, setZoomDist] = useState(180);
  const [retry, setRetry] = useState(0);

  const trackRef = useRef(null);
  const panoramaRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const exploreRef = useRef(null);

  useEffect(() => {
    const onFs = () => {
      const isFs = document.fullscreenElement === panoramaRef.current;
      setFullscreen(isFs);
      if (isFs) setExploring(true);
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    let alive = true;
    let scene;
    let resize;
    let inView = false;
    let loading = false;
    let viewportFrame = 0;
    const canvas = canvasRef.current;
    setReady(false);
    setFailed(false);
    const visibility = () => scene?.setActive(inView && !document.hidden);
    const fail = () => {
      if (alive) {
        setFailed(true);
        setReady(false);
        setExploring(false);
        scene?.setActive(false);
      }
    };
    const contextLost = (e) => {
      e.preventDefault();
      fail();
    };
    const load = () =>
      import('../../three/AirportScene')
        .then(({ createAirportScene }) => {
          if (!alive) return;
          try {
            scene = createAirportScene(canvas, {
              reducedMotion: reduced,
              onTraffic: (rows) => {
                if (alive) setTraffic(rows);
              },
              onSelect: (call) => {
                if (!alive) return;
                sound.click();
                setSelected(call);
                setActiveCam('focus');
                setExploring(true);
              },
              onHover: (call) => {
                if (alive) setHovered(call);
              },
              onZoomChange: (dist) => {
                if (alive) setZoomDist(Math.round(dist));
              },
              onSuvUpdate: (suv) => {
                if (!alive) return;
                setSuvTelemetry(suv);
                if (suv.phase === 'touchdown' || suv.phase === 'parked') {
                  findEgg('kalyani');
                }
              },
            });
            sceneRef.current = scene;
            resize = new ResizeObserver(() => {
              const r = canvas.getBoundingClientRect();
              scene.resize(r.width, r.height);
            });
            resize.observe(canvas);
            scene.ready
              .then(() => {
                if (alive) setReady(true);
              })
              .catch(fail);
            visibility();
          } catch {
            fail();
          }
        })
        .catch(fail);

    const checkViewport = () => {
      viewportFrame = 0;
      if (!alive || !trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      if (!loading && rect.top < innerHeight + 900 && rect.bottom > -900) {
        loading = true;
        load();
      }
      const visible = rect.top < innerHeight && rect.bottom > 0;
      if (visible !== inView) {
        inView = visible;
        visibility();
        if (inView) hidePlane('airport-observation');
        else {
          showPlane('airport-observation');
          setExploring(false);
        }
      }
    };
    const scheduleViewport = () => {
      if (!viewportFrame) viewportFrame = requestAnimationFrame(checkViewport);
    };
    const layout = new ResizeObserver(scheduleViewport);
    layout.observe(document.getElementById('main'));
    window.addEventListener('scroll', scheduleViewport, { passive: true });
    window.addEventListener('resize', scheduleViewport);
    checkViewport();
    document.addEventListener('visibilitychange', visibility);
    canvas.addEventListener('webglcontextlost', contextLost);
    return () => {
      alive = false;
      cancelAnimationFrame(viewportFrame);
      layout.disconnect();
      resize?.disconnect();
      window.removeEventListener('scroll', scheduleViewport);
      window.removeEventListener('resize', scheduleViewport);
      document.removeEventListener('visibilitychange', visibility);
      canvas.removeEventListener('webglcontextlost', contextLost);
      scene?.dispose();
      sceneRef.current = null;
      showPlane('airport-observation');
    };
  }, [reduced, retry]);

  useEffect(() => {
    sceneRef.current?.setExploring(exploring);
  }, [exploring, ready]);

  useEffect(() => {
    sceneRef.current?.setPaused(paused);
  }, [paused, ready]);

  const toggleExplore = () => {
    sound.click();
    const next = !exploring;
    setExploring(next);
    if (next) canvasRef.current?.focus({ preventScroll: true });
  };

  const toggleFullscreen = () => {
    sound.click();
    if (!panoramaRef.current) return;
    if (document.fullscreenElement === panoramaRef.current) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      panoramaRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  const view = (name) => {
    sound.click();
    setActiveCam(name);
    setExploring(true);
    sceneRef.current?.setView(name);
  };

  const handleMood = (mood) => {
    sound.tick();
    setTimeMood(mood);
    sceneRef.current?.setTimeMood(mood);
  };

  const commandSuv = (action) => {
    sound.click();
    setPaused(false);
    setSelected('SUV-1478');
    setExploring(true);
    if (action === 'land' || action === 'goAround' || action === 'takeoff') {
      if (activeCam !== 'cockpit' && activeCam !== 'wing') {
        setActiveCam('suv');
      }
    } else if (action === 'gate') {
      setActiveCam('focus');
      findEgg('kalyani');
    }
    sceneRef.current?.commandSuv(action);
  };

  const inspectAircraft = (call, closeDist) => {
    sound.click();
    setSelected(call);
    setActiveCam('focus');
    setExploring(true);
    trackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    sceneRef.current?.focusAircraft(call, closeDist);
  };

  const keyDown = (e) => {
    if (e.key === 'Escape' && exploring && !fullscreen) {
      e.preventDefault();
      setExploring(false);
      exploreRef.current?.focus({ preventScroll: true });
    } else if (exploring && ['+', '=', '-', '0'].includes(e.key)) {
      e.preventDefault();
      if (e.key === '0') view('overview');
      else sceneRef.current?.zoom(e.key === '-' ? 1.25 : 0.8);
    }
  };

  const text = {
    en: [
      'SHUVAM INTERNATIONAL AIRPORT / VNKT · JKR',
      'Flagship SUV-1478 lands here.',
      'Explore an interactive 3D International Airport & Fleet Showcase: zoom right up to spinning 22-blade Trent XWB turbofans, inspect 11+ aircraft across 8 distinct classes—from Flagship A350 SUV-1478, a Nose-Loading Boeing 747-8F Freighter, and a Droop-Nose Supersonic Delta to ATR 72-600, Twin Otter STOL, Global 7500 VIP, H145 SAR Helicopter, and 8-Rotor 4D eVTOL.',
      'Drag to orbit · Click any aircraft in 3D or the Fleet Dock to fly close & inspect · Zoom down to 2.2m',
      'LIVE TOWER 118.1 MHz · 11 INTERACTIVE AIRCRAFT · RWY 27L + 09R + VERTIPORT V-01',
    ],
    ne: [
      'शुभम् अन्तर्राष्ट्रिय विमानस्थल / VNKT · JKR',
      'प्रमुख विमान SUV-1478 यहाँ अवतरण गर्छ।',
      'अन्तरक्रियात्मक ३डी विमानस्थल: कुनै पनि विमानमा क्लिक गरी नजिकैबाट ३६०° घुमाएर हेर्नुहोस्—A350, 747-8F कार्गो, सुपरसोनिक डेल्टा, ATR-72, ट्विन अटर, हेलिकप्टर र 4D eVTOL।',
      'कुनै पनि विमानमा क्लिक गरी नजिकैबाट हेर्नुहोस् र जुम गर्नुहोस्',
      'प्रत्यक्ष टावर 118.1 MHz / ११ अन्तरक्रियात्मक विमानहरू',
    ],
    mai: [
      'शुभम् अन्तर्राष्ट्रिय विमानस्थल / VNKT · JKR',
      'प्रमुख विमान SUV-1478 एतय उतरैत अछि।',
      'अन्तरक्रियात्मक ३डी विमानस्थल: कोनो विमान पर क्लिक कऽ नजदीकसँ ३६०° घुमा कऽ देखू—A350, 747-8F कार्गो, सुपरसोनिक, ATR-72, ट्विन अटर, हेलिकॉप्टर आ 4D eVTOL।',
      'कोनो विमान पर क्लिक कऽ लग सँ देखू आ जुम करू',
      'प्रत्यक्ष टावर 118.1 MHz / ११ अन्तरक्रियात्मक विमान',
    ],
  }[lang];

  const ui = {
    en: {
      explore: 'Enable Wheel Zoom',
      exit: 'Wheel Zoom ON (Esc to unlock scroll)',
      pause: 'Pause',
      play: 'Resume',
      overview: 'Overview',
      suv: 'Chase SUV-1478',
      cockpit: 'Cockpit HUD',
      wing: 'Wing 25A',
      runway: 'Runway 27L',
      departure: 'Departures 09R',
      terminal: 'VIP Gate A1',
      tower: 'ATC Tower',
      cmdLand: 'Land 27L',
      cmdTakeoff: 'Takeoff 27L',
      cmdGoAround: 'TOGA Go-Around',
      cmdGate: 'VIP Water Salute',
      moodAuto: 'Live Sky',
      moodDay: 'Day',
      moodSunset: 'Sunset',
      moodNight: 'Night Ops',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      help: 'Drag anywhere to orbit 360° · Scroll/pinch or slide Zoom to inspect right up to engines & cockpits · Click any plane to lock & follow · Double-click plane for ultra-close view',
      idle: 'Drag to orbit immediately · Click any plane in 3D or in the Fleet Dock below to fly close & orbit around it · Click canvas to enable mouse-wheel zoom',
      hint: 'Click any 3D aircraft, Fleet Dock card, or radar blip to fly close & inspect.',
      close: 'Close flight details',
      retry: 'Reload airport',
      hold: 'TRAFFIC PAUSED',
      unit: '3D AIRCRAFT INSPECTOR',
      choose: 'Inspect aircraft',
    },
    ne: {
      explore: 'माउस जुम अन',
      exit: 'माउस जुम अन छ',
      pause: 'रोक्नुहोस्',
      play: 'चलाउनुहोस्',
      overview: 'समग्र',
      suv: 'SUV-1478',
      cockpit: 'ककपिट HUD',
      wing: 'पखेटा 25A',
      runway: '27L अवतरण',
      departure: '09R प्रस्थान',
      terminal: 'VIP गेट A1',
      tower: 'टावर',
      cmdLand: 'अवतरण 27L',
      cmdTakeoff: 'उडान 27L',
      cmdGoAround: 'पुनः उडान',
      cmdGate: 'VIP सलामी',
      moodAuto: 'प्रत्यक्ष',
      moodDay: 'दिउँसो',
      moodSunset: 'सूर्यास्त',
      moodNight: 'रात्री',
      zoomIn: 'नजिक हेर्नुहोस्',
      zoomOut: 'टाढा हेर्नुहोस्',
      help: 'घुमाउन तान्नुहोस् · जुम गर्न स्क्रोल · कुनै पनि विमानमा क्लिक गर्नुहोस्',
      idle: 'घुमाउन तान्नुहोस् · नजिकबाट हेर्न कुनै पनि विमान छान्नुहोस्',
      hint: 'नजिकबाट हेर्न विमान वा राडार छान्नुहोस्।',
      close: 'विवरण बन्द गर्नुहोस्',
      retry: 'फेरि लोड गर्नुहोस्',
      hold: 'उडान रोकिएको',
      unit: '३डी विमान निरीक्षक',
      choose: 'विमान हेर्नुहोस्',
    },
    mai: {
      explore: 'माउस जुम अन',
      exit: 'माउस जुम अन अछि',
      pause: 'रोकू',
      play: 'चलाउ',
      overview: 'सम्पूर्ण',
      suv: 'SUV-1478',
      cockpit: 'कॉकपिट HUD',
      wing: 'पाँखि 25A',
      runway: '27L अवतरण',
      departure: '09R प्रस्थान',
      terminal: 'VIP गेट A1',
      tower: 'टावर',
      cmdLand: 'अवतरण 27L',
      cmdTakeoff: 'उड़ान 27L',
      cmdGoAround: 'पुनः उड़ान',
      cmdGate: 'VIP सलामी',
      moodAuto: 'प्रत्यक्ष',
      moodDay: 'दिन',
      moodSunset: 'सूर्यास्त',
      moodNight: 'राति',
      zoomIn: 'लग सँ देखू',
      zoomOut: 'दूर सँ देखू',
      help: 'घुमेबाक लेल तानू · जुम लेल स्क्रोल · कोनो विमान पर क्लिक करू',
      idle: 'घुमेबाक लेल तानू · लग सँ देखबाक लेल कोनो विमान चुनू',
      hint: 'लग सँ देखबाक लेल विमान वा राडार चुनू।',
      close: 'विवरण बन्द करू',
      retry: 'फेर लोड करू',
      hold: 'उड़ान रोकल',
      unit: '३डी विमान निरीक्षक',
      choose: 'विमान देखू',
    },
  }[lang];

  const flight = traffic.find((r) => r.call === selected);
  const suvRow = traffic.find((r) => r.call === 'SUV-1478');
  const atcMessage =
    suvRow?.atc ||
    suvTelemetry?.atc ||
    'SUV-1478 cleared ILS Runway 27L approach, surface wind 270 at 6 kt, VIP Gate A1 ready.';

  return (
    <>
      <section id="airport" className="fin airport-finale" aria-labelledby="fin-title">
        <div className="airport-concourse wrap">
          <header className="fin-head">
            <p className="t-label fin-kicker">
              <AirplaneLandingIcon size={18} />
              {text[0]}
            </p>
            <h2 id="fin-title" className="t-display fin-title mdx-aura-title">
              {text[1]}
            </h2>
            <p className="t-lede">{text[2]}</p>
          </header>
          <div className="airport-gate-grid" data-portal-reveal="">
            <Card t={t} />
            <Board t={t} traffic={traffic} onSelectFlight={(call) => inspectAircraft(call)} />
          </div>
          <div className="arrival-boarding">
            <p className="t-label">FLAGSHIP ARRIVAL & NEXT CHAPTER / VIP GATE A1</p>
            <div>
              <span>
                CAPTAIN / PASSENGER<b>SHUVAM SINGH</b>
              </span>
              <span>
                ROUTE<b>JKR → KTM (RWY 27L)</b>
                <small>{t('gateFuture')}</small>
              </span>
              <span>
                STAND<b>VIP GATE A1 · 25A</b>
              </span>
              <strong>
                SUV-1478<small>{suvRow?.status || 'FINAL APP 27L'}</small>
              </strong>
            </div>
            <span className="boarding-barcode" aria-hidden="true" />
          </div>
        </div>
        <Footer airport />
      </section>

      <section
        id="landing"
        className="airport-observation"
        aria-label="Airport observation deck"
        ref={trackRef}
        onKeyDown={keyDown}
      >
        <div className="airport-deck-heading">
          <span className="t-label">{text[4]}</span>
          <span>{text[3]}</span>
        </div>

        {/* Row 1: Camera Presets + Sky Mood + Continuous Zoom Slider + Fullscreen */}
        <div className="airport-controls" aria-label="Airport camera and zoom controls">
          <button
            type="button"
            ref={exploreRef}
            className="airport-explore"
            disabled={!ready}
            aria-pressed={exploring}
            aria-controls="airport-canvas"
            onClick={toggleExplore}
          >
            {exploring ? ui.exit : ui.explore}
          </button>

          <div className="airport-view-presets" role="group" aria-label="Camera views">
            {['overview', 'suv', 'cockpit', 'wing', 'runway', 'departure', 'terminal', 'tower'].map((name) => (
              <button
                type="button"
                disabled={!ready}
                key={name}
                className={activeCam === name ? 'is-active-cam' : ''}
                onClick={() => view(name)}
              >
                {(name === 'suv' || name === 'cockpit') && (
                  <VideoCameraIcon size={13} weight="fill" aria-hidden="true" />
                )}{' '}
                {ui[name]}
              </button>
            ))}
          </div>

          <div className="airport-mood-presets" role="group" aria-label="Airport lighting time of day">
            {[
              { id: 'auto', label: ui.moodAuto, Icon: CompassIcon },
              { id: 'day', label: ui.moodDay, Icon: SunIcon },
              { id: 'sunset', label: ui.moodSunset, Icon: SunHorizonIcon },
              { id: 'night', label: ui.moodNight, Icon: MoonStarsIcon },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                disabled={!ready}
                className={timeMood === id ? 'is-active-mood' : ''}
                onClick={() => handleMood(id)}
              >
                <Icon size={13} weight="fill" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>

          <div className="airport-zoom-controls">
            <button type="button" disabled={!ready} aria-label={ui.zoomIn} onClick={() => sceneRef.current?.zoom(0.72)}>
              ＋
            </button>
            <input
              type="range"
              className="airport-zoom-slider"
              min="3"
              max="280"
              value={Math.min(280, Math.max(3, zoomDist))}
              disabled={!ready}
              aria-label="Camera zoom distance"
              onChange={(e) => {
                setExploring(true);
                sceneRef.current?.setZoomDistance(Number(e.target.value));
              }}
            />
            <button type="button" disabled={!ready} aria-label={ui.zoomOut} onClick={() => sceneRef.current?.zoom(1.35)}>
              −
            </button>
          </div>

          <button type="button" disabled={!ready} aria-pressed={paused} onClick={() => setPaused(!paused)}>
            {paused ? ui.play : ui.pause}
          </button>

          <button
            type="button"
            disabled={!ready}
            onClick={toggleFullscreen}
            title="Toggle Fullscreen 3D Airport"
          >
            {fullscreen ? <ArrowsInSimpleIcon size={15} weight="bold" /> : <ArrowsOutSimpleIcon size={15} weight="bold" />}
          </button>
        </div>

        {/* Row 2: Interactive 11-Aircraft Fleet Dock — Click Any Plane to Fly Close & Orbit! */}
        <div className="airport-fleet-dock" role="group" aria-label="Interactive 3D Aircraft Fleet Selector">
          <span className="airport-director-label">FLEET DOCK (CLICK TO ZOOM TO PLANE):</span>
          <div className="airport-fleet-pills">
            {FLEET_SHOWCASE.map((item) => {
              const isSel = selected === item.call;
              return (
                <button
                  key={item.call}
                  type="button"
                  disabled={!ready}
                  className={`airport-fleet-pill ${isSel ? 'is-selected' : ''}`}
                  onClick={() => inspectAircraft(item.call)}
                >
                  <b>{item.call}</b>
                  <small>{item.badge}</small>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 3: Flagship SUV-1478 Flight Director + Live ATC Radio */}
        <div className="airport-director-strip">
          <div className="airport-suv-director" role="group" aria-label="Flagship SUV-1478 Flight Director">
            <span className="airport-director-label">SUV-1478 DIRECTOR:</span>
            <button
              type="button"
              disabled={!ready}
              className="airport-cmd-btn airport-cmd-btn--land"
              onClick={() => commandSuv('land')}
            >
              <AirplaneLandingIcon size={14} weight="bold" aria-hidden="true" />
              <span>{ui.cmdLand}</span>
            </button>
            <button
              type="button"
              disabled={!ready}
              className="airport-cmd-btn airport-cmd-btn--takeoff"
              onClick={() => commandSuv('takeoff')}
            >
              <AirplaneTakeoffIcon size={14} weight="bold" aria-hidden="true" />
              <span>{ui.cmdTakeoff}</span>
            </button>
            <button type="button" disabled={!ready} className="airport-cmd-btn" onClick={() => commandSuv('gate')}>
              <DropIcon size={14} weight="fill" aria-hidden="true" />
              <span>{ui.cmdGate}</span>
            </button>
            <button
              type="button"
              disabled={!ready}
              className="airport-cmd-btn"
              onClick={() => commandSuv('goAround')}
            >
              <span>{ui.cmdGoAround}</span>
            </button>
          </div>

          <div className="airport-atc-bar" role="status" aria-live="polite">
            <span className="airport-atc-freq">
              <BroadcastIcon size={14} weight="bold" aria-hidden="true" />
              VNKT 118.1
            </span>
            <span className="airport-atc-msg">{atcMessage}</span>
          </div>
        </div>

        <p className="airport-control-help" id="airport-instructions">
          {exploring ? ui.help : ui.idle}
        </p>

        <div
          ref={panoramaRef}
          className={`airport-panorama${exploring ? ' is-exploring' : ''}${fullscreen ? ' is-fullscreen' : ''}`}
          onPointerDown={() => {
            if (!exploring) setExploring(true);
          }}
        >
          <canvas
            id="airport-canvas"
            ref={canvasRef}
            tabIndex={0}
            data-lenis-prevent={exploring ? 'true' : undefined}
            aria-describedby="airport-instructions"
            aria-label="Interactive 3D Shuvam International Airport with 11+ inspectable aircraft models, deep zoom, 360 orbit, landings, takeoffs, and water salute"
          />
          {!ready && (
            <div className="fin-loading" role="status">
              <p>{failed ? t('unavailable') : t('loading')}</p>
              {failed && (
                <button type="button" className="btn btn-ghost" onClick={() => setRetry((n) => n + 1)}>
                  {ui.retry}
                </button>
              )}
            </div>
          )}

          {activeCam === 'cockpit' && <CockpitHudOverlay suv={suvRow} />}

          {/* Hover Tooltip Badge */}
          {hovered && (
            <div className="airport-hover-badge" aria-hidden="true">
              CLICK TO ZOOM & INSPECT · <b>{hovered}</b>
            </div>
          )}

          {/* Top Live Telemetry Pill Bar */}
          <div className={`airport-deck-live${paused ? ' is-paused' : ''}`}>
            <span className="airport-status-dot" />
            {paused && <span>{ui.hold}</span>}{' '}
            {traffic
              .filter((r) => r.visible)
              .slice(0, 8)
              .map((r) => (
                <button
                  type="button"
                  key={r.call}
                  className={
                    r.call === 'SUV-1478'
                      ? 'is-flagship-pill'
                      : r.call === 'EV-4D01'
                        ? 'is-evtol-pill'
                        : ''
                  }
                  aria-label={`${ui.choose}: ${r.call}`}
                  aria-pressed={selected === r.call}
                  onClick={() => inspectAircraft(r.call)}
                >
                  {r.call} · {r.status}
                </button>
              ))}
          </div>

          <AirportRadarScope
            traffic={traffic}
            selected={selected}
            onSelect={(call) => inspectAircraft(call)}
          />

          {/* Selected Aircraft Close-Up Inspector & Interactive Action Card */}
          {flight && (
            <aside className="airport-flight-detail" aria-label={`${ui.choose}: ${flight.call}`}>
              <button
                className="airport-detail-close"
                type="button"
                aria-label={ui.close}
                onClick={() => setSelected(null)}
              >
                ×
              </button>
              <small>{flight.category || ui.unit}</small>
              <strong>{flight.call}</strong>
              {flight.model && <div className="airport-detail-model">{flight.model}</div>}
              <p>
                {flight.from} → {flight.to}
              </p>
              <dl>
                <div>
                  <dt>GS</dt>
                  <dd>{flight.speed} kt</dd>
                </div>
                <div>
                  <dt>AGL</dt>
                  <dd>{flight.altitude} ft</dd>
                </div>
                <div>
                  <dt>STAND</dt>
                  <dd>{flight.sector || '27L'}</dd>
                </div>
              </dl>
              <span>{flight.status}</span>

              <div className="airport-detail-actions">
                <button
                  type="button"
                  className="airport-detail-btn"
                  onClick={() => inspectAircraft(flight.call, 5.2)}
                >
                  <MagnifyingGlassPlusIcon size={13} weight="bold" />
                  <span>Ultra-Close (5m)</span>
                </button>
                {flight.specialAction && (
                  <button
                    type="button"
                    className="airport-detail-btn is-accent"
                    onClick={() => {
                      sound.click();
                      sceneRef.current?.triggerAircraftAction(flight.call, flight.specialAction);
                    }}
                  >
                    <span>{flight.specialLabel}</span>
                  </button>
                )}
              </div>
            </aside>
          )}

          <span className="airport-deck-caption">
            SHUVAM INTERNATIONAL · 11 INTERACTIVE 3D AIRCRAFT · ZOOM {zoomDist}M <small>{ui.hint}</small>
          </span>
        </div>

        <div className="airport-deployment">
          {release.code} · {release.npt} · {release.shortCommit}
        </div>
      </section>
    </>
  );
}
