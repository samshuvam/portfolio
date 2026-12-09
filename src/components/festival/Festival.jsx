import { useEffect, useMemo, useRef, useState } from 'react';
import { AirplaneTakeoffIcon, CloudFogIcon, FlameIcon, SnowflakeIcon, SparkleIcon, SunHorizonIcon, WindIcon } from '@phosphor-icons/react';
import { FESTIVALS } from '../../data/festivals';
import { useWorld, daysBetween } from '../../lib/world';
import { useWeather } from '../../lib/weather';
import { findEgg } from '../../lib/eggs';
import { sound } from '../../lib/sound';
import { reducedMotion } from '../../lib/motion';
import { useLang, useLocalize, localDigits } from '../../i18n';
import festivalOverlay from '../../i18n/content/festivals';
import { MdxCharText } from '../ui/MdxButton';
import './festival.css';

const WINTER_BANDS = [
  {
    id: 'janakpur',
    elev: '78 m',
    place: 'Janakpur Dham · Terai',
    tag: 'SHEETLAHAR SUPER-FOG',
    temp: '07–21°C',
    dew: '07°C · 96% RH',
    vis: 'RVR 75–350 m',
    sky: 'Dense morning radiation fog; CAT IIIB low-vis departures till ~11:00 NPT.',
    tone: '#78b7e6',
    snow: '0% (Plains inversion)',
  },
  {
    id: 'lalitpur',
    elev: '1,350 m',
    place: 'Lalitpur & Kathmandu Valley',
    tag: 'FROST MORNINGS · CRISP SUN',
    temp: '02–19°C',
    dew: '01°C · Ground Frost',
    vis: '1.2 km AM → 18 km PM',
    sky: 'Rime frost on Patan rooftops at 06:00, clearing by 10:00 into crystalline Himalayan cobalt skies.',
    tone: '#9bcfff',
    snow: 'Morning ground frost',
  },
  {
    id: 'phulchowki',
    elev: '2,762 m',
    place: 'Phulchowki & Chandragiri Rim',
    tag: 'VALLEY SNOWLINE',
    temp: '-02–08°C',
    dew: '-03°C · Freezing Level',
    vis: 'Cloud-capped ridges',
    sky: 'Western disturbance clouds brush Lalitpur’s southern rim with fresh winter snow dustings.',
    tone: '#d4ecff',
    snow: 'Intermittent Jan–Feb dusting',
  },
  {
    id: 'sagarmatha',
    elev: '8,848.86 m',
    place: 'Sagarmatha · FL290 Jet Stream',
    tag: '140 KT SUBTROPICAL JET',
    temp: '-36°C',
    dew: 'Sub-zero dry air',
    vis: 'CAVOK · 200+ km',
    sky: 'Peak winter clarity from the valley floor; roaring westerly jet carves snow plumes off the summit.',
    tone: '#63a4ff',
    snow: 'Permanent glacial snowpack',
  },
];

const WINTER_TIMELINE = [
  { date: 'DEC 14', label: 'Vivah Panchami', place: 'Janakpur · 72 Sarovars lit in mist' },
  { date: 'DEC 24', label: 'Yomari Punhi', place: 'Lalitpur · Warm chaku-sesame solstice feast' },
  { date: 'DEC 30', label: 'Tamu Lhosar', place: 'Poush 15 · Longest winter nights turn' },
  { date: 'JAN 05–20', label: 'Peak Valley Frost', place: 'Lalitpur 2°C dawn · Terai Sheetlahar' },
  { date: 'JAN 15', label: 'Maghe Sankranti', place: 'Magh 1 · Til ko laddu, chaku & sun' },
  { date: 'JAN–FEB', label: 'Western Disturbances', place: 'Phulchowki snow dustings & crisp vistas' },
];

function FrostWindowPane({ onWiped }) {
  const bgCanvasRef = useRef(null);
  const canvasRef = useRef(null);
  const [clearedPct, setClearedPct] = useState(0);
  const wipedPixels = useRef(0);
  const stamped = useRef(false);

  // Live animated Lalitpur 06:00 AM snowy dawn behind the frosted glass!
  useEffect(() => {
    const bg = bgCanvasRef.current;
    if (!bg) return undefined;
    const ctx = bg.getContext('2d');
    const W = bg.width;
    const H = bg.height;
    const reduce = reducedMotion();
    let raf = 0;
    let visible = false;
    let t = 0;
    let last = 0;

    const flakes = Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 73) % W),
      y: ((i * 41) % H),
      r: 0.9 + (i % 3) * 0.7,
      vy: 14 + (i % 5) * 6,
      vx: -6 + (i % 4) * 3,
      ph: i * 0.9,
    }));

    const drawDawn = (now) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      t += dt;

      // Golden Himalayan dawn sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0f294d');
      sky.addColorStop(0.46, '#3b74b0');
      sky.addColorStop(0.78, '#d49d86');
      sky.addColorStop(1, '#f7d5b2');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Sun & warm atmospheric halo rising behind Machhapuchhre / Langtang
      const sunX = 322;
      const sunY = 66 + Math.sin(t * 0.4) * 2;
      const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 94);
      halo.addColorStop(0, 'rgba(255, 245, 206, 0.96)');
      halo.addColorStop(0.32, 'rgba(255, 196, 134, 0.44)');
      halo.addColorStop(1, 'rgba(255, 196, 134, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(sunX - 96, sunY - 96, 192, 192);
      ctx.fillStyle = '#fff8de';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 15, 0, Math.PI * 2);
      ctx.fill();

      // Alpenglow snow-capped Himalaya range
      ctx.fillStyle = '#edf6ff';
      ctx.beginPath();
      ctx.moveTo(0, 158);
      ctx.lineTo(52, 94);
      ctx.lineTo(94, 120);
      ctx.lineTo(152, 64);
      ctx.lineTo(208, 118);
      ctx.lineTo(266, 70);
      ctx.lineTo(320, 112);
      ctx.lineTo(374, 80);
      ctx.lineTo(420, 118);
      ctx.lineTo(420, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      // Blue alpine shadow facets
      ctx.fillStyle = 'rgba(116, 162, 208, 0.56)';
      ctx.beginPath();
      ctx.moveTo(52, 94); ctx.lineTo(94, 120); ctx.lineTo(74, 158); ctx.lineTo(20, 158); ctx.closePath();
      ctx.moveTo(152, 64); ctx.lineTo(208, 118); ctx.lineTo(176, 158); ctx.lineTo(118, 158); ctx.closePath();
      ctx.moveTo(266, 70); ctx.lineTo(320, 112); ctx.lineTo(290, 158); ctx.lineTo(240, 158); ctx.closePath();
      ctx.fill();

      // Drifting golden valley mist ribbon
      const mistX = Math.sin(t * 0.35) * 28;
      const mg = ctx.createRadialGradient(W * 0.5 + mistX, 168, 20, W * 0.5 + mistX, 168, 230);
      mg.addColorStop(0, 'rgba(248, 240, 234, 0.54)');
      mg.addColorStop(1, 'rgba(248, 240, 234, 0)');
      ctx.fillStyle = mg;
      ctx.fillRect(0, 120, W, 90);

      // Snow-dusted Phulchowki ridge + Patan pagoda silhouette
      ctx.fillStyle = '#253b52';
      ctx.beginPath();
      ctx.moveTo(0, 178);
      ctx.quadraticCurveTo(96, 140, 210, 162);
      ctx.quadraticCurveTo(320, 182, 420, 152);
      ctx.lineTo(420, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      // Patan multi-tiered pagoda with tiny glowing winter morning windows
      ctx.fillStyle = '#111d2b';
      ctx.fillRect(0, 198, W, H - 198);
      const px = 86;
      const py = 198;
      ctx.fillRect(px - 13, py - 24, 26, 24);
      [0, 1, 2].forEach((tier) => {
        const tw = 42 - tier * 9;
        const ty = py - 22 - tier * 12;
        ctx.beginPath();
        ctx.moveTo(px - tw / 2, ty + 2);
        ctx.lineTo(px - tw * 0.28, ty - 8);
        ctx.lineTo(px + tw * 0.28, ty - 8);
        ctx.lineTo(px + tw / 2, ty + 2);
        ctx.closePath();
        ctx.fill();
        // Snow dusting on pagoda tier!
        ctx.strokeStyle = 'rgba(236, 247, 255, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px - tw * 0.45, ty);
        ctx.lineTo(px - tw * 0.28, ty - 8);
        ctx.lineTo(px + tw * 0.28, ty - 8);
        ctx.lineTo(px + tw * 0.45, ty);
        ctx.stroke();
      });
      // Golden gajur finial & twinkling warm dawn windows
      ctx.fillStyle = '#ffd06b';
      ctx.beginPath();
      ctx.arc(px, py - 58, 2.2, 0, Math.PI * 2);
      ctx.fill();
      [42, 54, 128, 146, 260, 274, 352].forEach((wx, idx) => {
        const flicker = 0.65 + 0.35 * Math.sin(t * 3 + idx * 1.7);
        ctx.fillStyle = `rgba(255, 202, 114, ${flicker.toFixed(2)})`;
        ctx.fillRect(wx, 203 + (idx % 2) * 6, 4, 4);
      });

      // Live falling winter snow OUTSIDE the frosted window!
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (!reduce) {
          f.y += f.vy * dt;
          f.x += (f.vx + Math.sin(t * 1.3 + f.ph) * 7) * dt;
          if (f.y > H + 4) {
            f.y = -4;
            f.x = (f.x + 117) % W;
          }
          if (f.x < -4) f.x = W + 4;
          else if (f.x > W + 4) f.x = -4;
        }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(8, 16, 28, 0.72)';
      ctx.beginPath();
      ctx.roundRect(8, 206, 286, 19, 6);
      ctx.fill();
      ctx.fillStyle = '#e6f5ff';
      ctx.font = '600 9.5px ui-monospace, monospace';
      ctx.fillText('LALITPUR DAWN · 02°C · PHULCHOWKI RIM 2,762M', 15, 219);

      if (!reduce) raf = requestAnimationFrame(drawDawn);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !raf) {
          last = 0;
          raf = requestAnimationFrame(drawDawn);
        } else if (!visible && raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { threshold: 0.05 },
    );
    io.observe(bg);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  const seedFrost = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    const w = c.width;
    const h = c.height;
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(214, 235, 252, 0.94)');
    g.addColorStop(0.5, 'rgba(196, 222, 246, 0.91)');
    g.addColorStop(1, 'rgba(226, 242, 255, 0.95)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Procedural branching fractal frost ferns growing from glass frame edges!
    let s = 20835;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const fern = (x, y, a, len, depth) => {
      if (depth <= 0 || len < 4) return;
      const nx = x + Math.cos(a) * len;
      const ny = y + Math.sin(a) * len;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.28 + depth * 0.14).toFixed(2)})`;
      ctx.lineWidth = Math.max(0.6, depth * 0.42);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      fern(nx, ny, a - 0.52, len * 0.64, depth - 1);
      fern(nx, ny, a + 0.52, len * 0.64, depth - 1);
    };
    for (let i = 0; i < 16; i++) {
      const side = i % 4;
      const sx = side === 0 ? 0 : side === 1 ? w : rnd() * w;
      const sy = side === 2 ? 0 : side === 3 ? h : rnd() * h;
      const baseA = side === 0 ? (rnd() - 0.5) * 1.1 : side === 1 ? Math.PI + (rnd() - 0.5) * 1.1 : side === 2 ? Math.PI * 0.5 + (rnd() - 0.5) : -Math.PI * 0.5 + (rnd() - 0.5);
      fern(sx, sy, baseA, 24 + rnd() * 22, 4);
    }
    // Delicate 6-point ice crystal rosettes & misty condensation beads
    ctx.strokeStyle = 'rgba(255,255,255,0.58)';
    ctx.lineWidth = 0.9;
    for (let i = 0; i < 36; i++) {
      const cx = (i * 83) % w;
      const cy = (i * 59) % h;
      const r = 8 + (i % 5) * 4.5;
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 + i * 0.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(130, 174, 218, 0.18)';
    for (let i = 0; i < 180; i++) {
      ctx.beginPath();
      ctx.arc((i * 47) % w, (i * 31) % h, 0.9 + (i % 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    wipedPixels.current = 0;
    setClearedPct(0);
    sound.frost?.();
  };

  useEffect(() => {
    seedFrost();
  }, []);

  const wipeAt = (clientX, clientY) => {
    const c = canvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * c.width;
    const y = ((clientY - rect.top) / rect.height) * c.height;
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const rg = ctx.createRadialGradient(x, y, 4, x, y, 42);
    rg.addColorStop(0, 'rgba(0,0,0,0.96)');
    rg.addColorStop(0.62, 'rgba(0,0,0,0.58)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    wipedPixels.current = Math.min(100, wipedPixels.current + 3.0);
    const pct = Math.min(100, Math.round(wipedPixels.current));
    setClearedPct(pct);
    if (pct >= 35 && !stamped.current) {
      stamped.current = true;
      onWiped?.();
    }
  };

  return (
    <div className="fest-frost-wrap">
      <div className="fest-frost-stage">
        <canvas ref={bgCanvasRef} width={420} height={230} className="fest-frost-bg" aria-hidden="true" />
        <canvas
          ref={canvasRef}
          width={420}
          height={230}
          className="fest-frost-canvas"
          onPointerMove={(e) => {
            if (e.buttons === 1 || e.pointerType === 'mouse') wipeAt(e.clientX, e.clientY);
          }}
          onPointerDown={(e) => wipeAt(e.clientX, e.clientY)}
          aria-label="Drag across frosted Lalitpur window to wipe away morning ice crystals"
        />
        <span className="fest-frost-badge">
          {clearedPct > 10 ? `${clearedPct}% DEFROSTED · LIVE SNOW` : 'WIPE FROST WITH CURSOR'}
        </span>
      </div>
      <div className="fest-sky-actions">
        <button type="button" data-btn-hover="" className="btn btn-ghost btn-sm mdx-hover-target" onClick={seedFrost}>
          <SnowflakeIcon size={15} weight="bold" aria-hidden="true" />
          <MdxCharText text="Re-Frost Glass" />
        </button>
        <button
          type="button"
          data-btn-hover=""
          className="btn btn-ghost btn-sm mdx-hover-target"
          onClick={() => window.dispatchEvent(new CustomEvent('ss-toggle-freeze', { detail: { deep: true } }))}
        >
          <SnowflakeIcon size={15} weight="fill" aria-hidden="true" />
          <MdxCharText text="Deep Freeze Site" />
        </button>
        <button
          type="button"
          data-btn-hover=""
          className="btn btn-accent btn-sm mdx-hover-target"
          onClick={() => window.dispatchEvent(new CustomEvent('ss-replay-takeoff'))}
        >
          <AirplaneTakeoffIcon size={15} weight="bold" aria-hidden="true" />
          <MdxCharText text="Fly JKR Fog CAT IIIB" />
        </button>
      </div>
    </div>
  );
}

const DASHAIN_DAYS = [
  { day: 1, name: 'Ghatasthapana', np: 'घटस्थापना', goddess: 'Shailaputri', note: 'Sowing barley seeds in sacred river sand for jamara.' },
  { day: 2, name: 'Dwitiya', np: 'द्वितीया', goddess: 'Brahmacharini', note: 'Watering the dark altar vessel; first pale sprouts stir.' },
  { day: 3, name: 'Tritiya', np: 'तृतीया', goddess: 'Chandraghanta', note: 'Kite strings (manjha) fill the afternoon sky over Lalitpur.' },
  { day: 4, name: 'Chaturthi', np: 'चतुर्थी', goddess: 'Kushmanda', note: 'Bamboo Linge Ping swings rise at village crossroads.' },
  { day: 5, name: 'Panchami', np: 'पञ्चमी', goddess: 'Skandamata', note: 'Golden barley blades reach three inches in the shade.' },
  { day: 6, name: 'Shashthi', np: 'षष्ठी', goddess: 'Katyayani', note: 'Buses and flights pack as everyone travels home.' },
  { day: 7, name: 'Phulpati', np: 'फूलपाती', goddess: 'Kalaratri', note: 'Nine sacred plants enter the Dashain Ghar with brass bands.' },
  { day: 8, name: 'Maha Ashtami', np: 'महाअष्टमी', goddess: 'Mahagauri', note: 'Midnight Kalratri vigil and family feast preparations.' },
  { day: 9, name: 'Maha Navami', np: 'महानवमी', goddess: 'Siddhidatri', note: 'Vishwakarma & tools blessing: laptops, instruments, and aircraft.' },
  { day: 10, name: 'Vijaya Dashami', np: 'विजया दशमी', goddess: 'Aparajita', note: 'Tika Sait 10:26 AM NPT: crimson अक्षता tika and golden jamara.' },
  { day: 11, name: 'Ekadashi', np: 'एकादशी', goddess: 'Tika continues', note: 'Visiting maternal uncles (Mamalighar) for blessings.' },
  { day: 12, name: 'Dwadashi', np: 'द्वादशी', goddess: 'Tika continues', note: 'Red foreheads and marigold garlands across every road.' },
  { day: 13, name: 'Trayodashi', np: 'त्रयोदशी', goddess: 'Tika continues', note: 'Long afternoon card games, sel roti, and rooftop kites.' },
  { day: 14, name: 'Chaturdashi', np: 'चतुर्दशी', goddess: 'Tika continues', note: 'Final family gatherings before returning to the valley.' },
  { day: 15, name: 'Kojagrat Purnima', np: 'कोजाग्रत पूर्णिमा', goddess: 'Mahalaxmi', note: 'Full harvest moon oil lamps conclude the 15 days.' },
];

const TIHAR_DAYS = [
  { day: 1, name: 'Kaag Tihar', np: 'काग तिहार', sub: 'Day of the Crow: offerings on rooftops at dawn.' },
  { day: 2, name: 'Kukur Tihar', np: 'कुकुर तिहार', sub: 'Day of the Dog: marigold garlands and red tika for every loyal dog.' },
  { day: 3, name: 'Gai Tihar & Laxmi Puja', np: 'लक्ष्मी पूजा', sub: 'Hundreds of clay diyos line every window, step, and mandala.' },
  { day: 4, name: 'Govardhan & Mha Puja', np: 'गोवर्धन / म्ह पूजा', sub: 'Newa New Year (Nepal Sambat) and blessing of the self.' },
  { day: 5, name: 'Bhai Tika', np: 'भाइटीका', sub: 'Seven-color Saptarangi tika, walnuts, and Makhamali garlands.' },
];

const COPY = {
  en: {
    kicker: 'HIMADA & PARVA · NEPAL WINTER 2083 BS (DEC 2026 – FEB 2027)',
    titleA: 'Winter over',
    titleB: 'Lalitpur & Terai.',
    lede: 'December through February splits Nepal across 8.8 vertical kilometres: freezing 2–5°C frost mornings and crisp alpine sun in Lalitpur, snow dustings on Phulchowki rim, and dense sheetlahar fog holding Janakpur Runway 27 below minimums.',
    tabWinter: 'Winter · हिउँद 2083',
    tabDashain: 'Dashain · दशैं',
    tabTihar: 'Tihar · तिहार',
    tabChhath: 'Chhath · छठ',
    dashainDayLabel: 'Scrub the 15 days of Dashain',
    jamaraTitle: 'Sacred Jamara Pot (जमरा)',
    tikaBtn: 'Receive Tika & Jamara Blessing',
    tikaBlessed: 'Blessed with Tika & Jamara (शुभ दशैं)',
    swingBtn: 'Pump Linge Ping Swing',
    kiteCutBtn: 'Changa Chet! (Release Kite)',
    tiharHint: 'Click or drag across the 9 clay diyos to light the Laxmi Puja mandala',
    lightAllBtn: 'Light All 9 Diyos',
    resetDiyoBtn: 'Reset Lamps',
    chhathHint: 'Click anywhere on the Janakpur pond water to float an Arghya Diyo offering',
    sandhyaBtn: 'Sandhya Arghya (Sunset)',
    ushaBtn: 'Usha Arghya (Sunrise)',
    floatBtn: 'Float Arghya Offering',
    calendarTitle: '2083 BS Festival Flight Schedule',
    activeNow: 'ACTIVE NOW',
    inDays: 'in {n}d',
    passed: '2083 BS',
  },
  ne: {
    kicker: 'हिउँद र पर्व · नेपाल शीतलहर २०८३ बि.सं.',
    titleA: 'ललितपुर र तराईको',
    titleB: 'हिउँदे आकाश।',
    lede: 'मङ्सिर–माघमा ललितपुरमा बिहानको तुषारो र सफा घाम, फुलचोकीमा हल्का हिमपात र जनकपुरमा बाक्लो शीतलहर कुहिरो देखिन्छ।',
    tabWinter: 'हिउँद · शीतलहर २०८३',
    tabDashain: 'दशैं · १५ दिन',
    tabTihar: 'तिहार · उज्यालो',
    tabChhath: 'छठ · जनकपुर अर्घ्य',
    dashainDayLabel: 'दशैंका १५ दिन छान्नुहोस्',
    jamaraTitle: 'पवित्र जमरा पात्र (जमरा)',
    tikaBtn: 'टीका र जमरा आशीर्वाद लिनुहोस्',
    tikaBlessed: 'टीका र जमरा ग्रहण गरियो (शुभ दशैं)',
    swingBtn: 'लिङ्गे पिङ मच्चाउनुहोस्',
    kiteCutBtn: 'चङ्गा चेट!',
    tiharHint: 'लक्ष्मी पूजाको मण्डल उज्यालो बनाउन ९ माटाका दियोहरूमा क्लिक गर्नुहोस्',
    lightAllBtn: 'सबै ९ दियो बाल्नुहोस्',
    resetDiyoBtn: 'दियो निभाउनुहोस्',
    chhathHint: 'जनकपुरको पोखरीमा अर्घ्य दियो बगाउन पानीमा क्लिक गर्नुहोस्',
    sandhyaBtn: 'सन्ध्या अर्घ्य (अस्ताउँदो सूर्य)',
    ushaBtn: 'उषा अर्घ्य (उदाउँदो सूर्य)',
    floatBtn: 'अर्घ्य दियो चढाउनुहोस्',
    calendarTitle: '२०८३ बि.सं. पर्व तालिका',
    activeNow: 'अहिले चलिरहेको',
    inDays: '{n} दिनमा',
    passed: '२०८३ बि.सं.',
  },
  mai: {
    kicker: 'शीतलहर आ पाबनि · नेपाल जाड़ २०८३ वि.सं.',
    titleA: 'ललितपुर आ तराईक',
    titleB: 'जाड़क मौसम।',
    lede: 'अगहन सँ माघ धरि ललितपुर मे भोरक तुषार आ साफ रौद, फुलचोकी मे हिमपात आ जनकपुर मे घना शीतलहर कुहेस रहैत अछि।',
    tabWinter: 'जाड़ · शीतलहर २०८३',
    tabDashain: 'दशमी · १५ दिन',
    tabTihar: 'तिहार · दीयाक इजोत',
    tabChhath: 'छठ · जनकपुर अर्घ्य',
    dashainDayLabel: 'दशमीक १५ दिन चुनू',
    jamaraTitle: 'पवित्र जयन्ती पात्र (जमरा)',
    tikaBtn: 'टीका आ जयन्ती आशीर्वाद लिअ',
    tikaBlessed: 'टीका आ जयन्ती प्राप्त भेल (शुभ विजया दशमी)',
    swingBtn: 'पिङ झुलाउ',
    kiteCutBtn: 'गुड्डी काटू!',
    tiharHint: 'लक्ष्मी पूजाक अरिपन इजोत करबाक लेल ९ माटिक दीया पर क्लिक करू',
    lightAllBtn: 'सभ ९ दीया बारू',
    resetDiyoBtn: 'दीया मिझाउ',
    chhathHint: 'जनकपुरक पोखरि मे अर्घ्य दीया बहेबाक लेल पानि पर क्लिक करू',
    sandhyaBtn: 'सन्ध्या अर्घ्य (डुबैत सूर्य)',
    ushaBtn: 'उषा अर्घ्य (उगैत सूर्य)',
    floatBtn: 'अर्घ्य दीया चढ़ाउ',
    calendarTitle: '२०८३ वि.सं. पाबनि सूची',
    activeNow: 'एखन चलि रहल',
    inDays: '{n} दिन मे',
    passed: '२०८३ वि.सं.',
  },
};

export default function Festival() {
  const lang = useLang();
  const world = useWorld();
  const weather = useWeather();
  const locFest = useLocalize(festivalOverlay);
  const t = COPY[lang] || COPY.en;

  const initialTab = useMemo(() => {
    const s = world.season?.id;
    if (s === 'hemanta' || s === 'shishir') return 'winter';
    const activeId = world.festivals?.active?.id;
    if (activeId === 'dashain' || activeId === 'tihar' || activeId === 'chhath') return activeId;
    return 'winter';
  }, [world.festivals, world.season]);

  const [tab, setTab] = useState(initialTab);
  const [winterBand, setWinterBand] = useState(1);
  const [dashainDay, setDashainDay] = useState(10);
  const [blessed, setBlessed] = useState(false);
  const [swingAngle, setSwingAngle] = useState(18);
  const [kiteCut, setKiteCut] = useState(false);

  // Tihar state: 9 clay diyos + selected Yamapanchak day
  const [litDiyos, setLitDiyos] = useState([true, false, true, false, true, false, true, false, true]);
  const [tiharDay, setTiharDay] = useState(3);

  // Chhath state: Sandhya (sunset) vs Usha (sunrise) + floating offerings on Janakpur pond
  const [chhathPhase, setChhathPhase] = useState('sandhya');
  const [offerings, setOfferings] = useState([
    { id: 1, x: 26, y: 68 },
    { id: 2, x: 48, y: 76 },
    { id: 3, x: 71, y: 65 },
  ]);
  const pondRef = useRef(null);

  const dayInfo = DASHAIN_DAYS[dashainDay - 1] || DASHAIN_DAYS[9];
  const litCount = litDiyos.filter(Boolean).length;
  const windSpeed = weather?.wind ?? 9;

  const handleBlessing = () => {
    sound.bowl(1.2);
    setBlessed(true);
    findEgg('festival');
  };

  const handlePumpSwing = () => {
    sound.whoosh(0.35);
    setSwingAngle((prev) => Math.min(46, prev + 10));
    window.setTimeout(() => setSwingAngle(16), 900);
  };

  const handleCutKite = () => {
    sound.click();
    setKiteCut(true);
    findEgg('festival');
    window.setTimeout(() => setKiteCut(false), 2600);
  };

  const toggleDiyo = (index) => {
    sound.click();
    setLitDiyos((prev) => {
      const next = [...prev];
      next[index] = !next[index];
      if (next.every(Boolean)) {
        sound.bowl(1.4);
        findEgg('festival');
      }
      return next;
    });
  };

  const lightAllDiyos = () => {
    sound.bowl(1.4);
    setLitDiyos(Array(9).fill(true));
    findEgg('festival');
  };

  const addPondOffering = (e) => {
    const rect = pondRef.current?.getBoundingClientRect();
    let x = 22 + Math.random() * 56;
    let y = 58 + Math.random() * 28;
    if (rect && e?.clientX) {
      x = Math.max(12, Math.min(88, ((e.clientX - rect.left) / rect.width) * 100));
      y = Math.max(54, Math.min(88, ((e.clientY - rect.top) / rect.height) * 100));
    }
    sound.bowl(0.9);
    findEgg('festival');
    setOfferings((prev) => [...prev.slice(-7), { id: Date.now() + Math.random(), x, y }]);
  };

  return (
    <section id="festival" className="section festival" aria-labelledby="festival-title">
      <div className="wrap">
        <header className="fest-head sec-head">
          <p className="t-label fest-kicker">
            <SparkleIcon size={14} weight="fill" aria-hidden="true" />
            <span>{t.kicker}</span>
          </p>
          <h2 id="festival-title" className="t-display fest-title">
            {t.titleA} <span className="light">{t.titleB}</span>
          </h2>
          <p className="t-lede">{t.lede}</p>

          {/* Pavilion Switcher Tabs */}
          <div className="fest-tabs" role="tablist" aria-label="Nepal Season and Festival Pavilions">
            {[
              { id: 'winter', label: t.tabWinter || 'Winter · हिउँद', badge: 'DEC–FEB LIVE' },
              { id: 'dashain', label: t.tabDashain, badge: '15 DAYS' },
              { id: 'tihar', label: t.tabTihar, badge: '9 DIYOS' },
              { id: 'chhath', label: t.tabChhath, badge: 'JANAKPUR' },
            ].map((item) => {
              const isSelected = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-btn-hover=""
                  className={`fest-tab mdx-hover-target ${isSelected ? 'is-active' : ''}`}
                  onClick={() => {
                    sound.click();
                    setTab(item.id);
                  }}
                >
                  <MdxCharText text={item.label} stepMs={10} />
                  <span className="fest-tab-badge">{localDigits(item.badge, lang)}</span>
                </button>
              );
            })}
          </div>
        </header>

        {/* ================================================================
            PAVILION 0: NEPAL WINTER 2083 (Dec 2026 - Feb 2027 Climate + Frost Lab)
           ================================================================ */}
        {tab === 'winter' && (() => {
          const band = WINTER_BANDS[winterBand] || WINTER_BANDS[1];
          return (
            <div className="fest-stage fest-stage--winter" data-portal-reveal="">
              <div className="fest-dashain-grid">
                {/* Left: 2-Month Elevation Microclimate Analyzer */}
                <div className="fest-card fest-winter-card">
                  <div className="fest-card-top">
                    <span className="t-fig">
                      <CloudFogIcon size={14} weight="fill" aria-hidden="true" /> DEC 2026 – FEB 2027 · NEPAL WINTER PROFILE
                    </span>
                    <span className="fest-sait-pill fest-winter-pill">
                      {weather ? `${localDigits(weather.temp, lang)}°C LIVE LALITPUR` : '02–19°C VALLEYS'}
                    </span>
                  </div>

                  <div className="fest-winter-bands" role="group" aria-label="Select Nepal winter elevation band">
                    {WINTER_BANDS.map((b, idx) => (
                      <button
                        key={b.id}
                        type="button"
                        className={`fest-winter-band ${winterBand === idx ? 'is-active' : ''}`}
                        onClick={() => {
                          sound.tick();
                          setWinterBand(idx);
                        }}
                      >
                        <span className="fest-wb-elev">{b.elev}</span>
                        <b>{b.place}</b>
                      </button>
                    ))}
                  </div>

                  <div className="fest-winter-readout" style={{ '--w-tone': band.tone }}>
                    <span className="fest-wb-tag">{band.tag}</span>
                    <h3>{band.place}</h3>
                    <p>{band.sky}</p>
                    <dl className="fest-winter-metrics">
                      <div>
                        <dt>DEC–FEB TEMP</dt>
                        <dd>{band.temp}</dd>
                      </div>
                      <div>
                        <dt>VISIBILITY / RVR</dt>
                        <dd>{band.vis}</dd>
                      </div>
                      <div>
                        <dt>DEW / FROST</dt>
                        <dd>{band.dew}</dd>
                      </div>
                      <div>
                        <dt>SNOW / ICE</dt>
                        <dd>{band.snow}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="fest-winter-strip">
                    {WINTER_TIMELINE.map((m) => (
                      <div key={m.date} className="fest-ws-item">
                        <span>{m.date}</span>
                        <b>{m.label}</b>
                        <small>{m.place}</small>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right: Interactive Defrosting Lalitpur Morning Window */}
                <div className="fest-card fest-winter-card">
                  <div className="fest-card-top">
                    <span className="t-fig">
                      <SnowflakeIcon size={14} weight="fill" aria-hidden="true" /> LALITPUR 06:00 AM FROST GLASS
                    </span>
                    <span className="fest-wind-pill">
                      <WindIcon size={13} aria-hidden="true" /> PHULCHOWKI 2,762M
                    </span>
                  </div>
                  <p className="fest-day-note">
                    Wipe across the frosted window pane to clear Lalitpur’s 3°C winter morning rime and reveal the snow-dusted southern rim and Himalayan sunrise.
                  </p>
                  <FrostWindowPane onWiped={() => { sound.chime?.(); findEgg('festival'); }} />
                </div>
              </div>
            </div>
          );
        })()}

        {/* ================================================================
            PAVILION 1: DASHAIN (Navadurga, Growing Jamara, Tika & Kites)
           ================================================================ */}
        {tab === 'dashain' && (
          <div className="fest-stage fest-stage--dashain" data-portal-reveal="">
            <div className="fest-dashain-grid">
              {/* Left Column: 15-Day Scrubber + Growing Jamara Pot + Blessing */}
              <div className="fest-card fest-dashain-left">
                <div className="fest-card-top">
                  <span className="t-fig">DAY {localDigits(dashainDay, lang)} OF {localDigits(15, lang)}</span>
                  <span className="fest-sait-pill">TIKA SAIT · {localDigits('10:26', lang)} NPT</span>
                </div>

                <div className="fest-day-banner">
                  <div>
                    <h3 className="fest-day-name">
                      {dayInfo.name} <span className="font-deva">({dayInfo.np})</span>
                    </h3>
                    <p className="fest-day-goddess">Navadurga: {dayInfo.goddess}</p>
                  </div>
                  <span className="fest-day-num">{localDigits(dashainDay, lang)}</span>
                </div>
                <p className="fest-day-note">{dayInfo.note}</p>

                <label className="fest-slider-wrap">
                  <span className="fest-slider-label">{t.dashainDayLabel}</span>
                  <input
                    type="range"
                    min="1"
                    max="15"
                    value={dashainDay}
                    onChange={(e) => setDashainDay(Number(e.target.value))}
                    className="fest-slider"
                  />
                  <div className="fest-day-pips" aria-hidden="true">
                    {DASHAIN_DAYS.map((d) => (
                      <span
                        key={d.day}
                        className={`fest-pip ${d.day <= dashainDay ? 'is-on' : ''} ${d.day === 10 ? 'is-tika' : ''}`}
                      />
                    ))}
                  </div>
                </label>

                {/* Growing Jamara Pot SVG + Tika Blessing */}
                <div className="fest-jamara-stage">
                  <svg viewBox="0 0 260 150" className="fest-jamara-svg" aria-label={t.jamaraTitle}>
                    <defs>
                      <linearGradient id="jamara-blade" x1="0" y1="1" x2="0" y2="0">
                        <stop offset="0%" stopColor="#3c8d2f" />
                        <stop offset="65%" stopColor="#b5d334" />
                        <stop offset="100%" stopColor="#f5d442" />
                      </linearGradient>
                    </defs>
                    {/* Growing barley shoots scaled by dashainDay */}
                    {Array.from({ length: 19 }, (_, i) => {
                      const x = 68 + i * 6.8;
                      const maxH = 26 + ((i * 17) % 28);
                      const grow = Math.min(1, dashainDay / 10);
                      const h = 6 + maxH * grow;
                      const lean = (i - 9) * (1.2 + grow * 1.1);
                      return (
                        <path
                          key={i}
                          d={`M ${x} 92 Q ${x + lean * 0.5} ${92 - h * 0.6} ${x + lean} ${92 - h}`}
                          stroke="url(#jamara-blade)"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                          fill="none"
                        />
                      );
                    })}
                    {/* Terracotta Dashain Kalash / Pot */}
                    <path d="M 56 90 H 204 L 188 138 Q 130 146 72 138 Z" fill="#b84a2c" />
                    <rect x="50" y="84" width="160" height="10" rx="5" fill="#d95f3b" />
                    <path d="M 66 106 H 194" stroke="#f0a020" strokeWidth="2" strokeDasharray="6 4" />
                    {/* Crimson Tika mark on the pot */}
                    <ellipse cx="130" cy="116" rx="7" ry="10" fill="#c4232f" />
                    {blessed && (
                      <g className="fest-blessed-aura">
                        <circle cx="130" cy="54" r="22" fill="rgb(196 35 47 / 0.18)" />
                        <text x="130" y="34" textAnchor="middle" fill="#f0a020" fontSize="11" fontFamily="var(--font-deva)" fontWeight="700">
                          आयुर्द्रोणसुते श्रियो दशरथे
                        </text>
                      </g>
                    )}
                  </svg>

                  <div className="fest-jamara-actions">
                    <button
                      type="button"
                      data-btn-hover=""
                      className={`btn ${blessed ? 'btn-ghost' : 'btn-accent'} mdx-hover-target`}
                      onClick={handleBlessing}
                    >
                      <MdxCharText text={blessed ? t.tikaBlessed : t.tikaBtn} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Interactive Linge Ping Bamboo Swing & Changa Kites */}
              <div className="fest-card fest-dashain-right">
                <div className="fest-card-top">
                  <span className="t-fig">ROOFTOP CHANGA & LINGE PING</span>
                  <span className="fest-wind-pill">
                    <WindIcon size={13} aria-hidden="true" /> {localDigits(Math.round(windSpeed), lang)} km/h NPT
                  </span>
                </div>

                <div className="fest-sky-stage">
                  <svg viewBox="0 0 420 260" className="fest-sky-svg" aria-hidden="true">
                    {/* Himalayan silhouette */}
                    <path
                      d="M0 210 L55 156 L95 182 L155 122 L215 172 L275 118 L340 168 L385 142 L420 175 L420 260 L0 260 Z"
                      fill="color-mix(in oklab, var(--accent) 18%, transparent)"
                    />
                    {/* Bamboo Linge Ping Frame */}
                    <line x1="78" y1="242" x2="118" y2="68" stroke="#8c6d3b" strokeWidth="4.5" strokeLinecap="round" />
                    <line x1="178" y1="242" x2="138" y2="68" stroke="#8c6d3b" strokeWidth="4.5" strokeLinecap="round" />
                    <line x1="108" y1="74" x2="148" y2="74" stroke="#b38b4d" strokeWidth="5" strokeLinecap="round" />

                    {/* Swinging rope & seat */}
                    <g
                      style={{
                        transform: `rotate(${ -swingAngle }deg)`,
                        transformOrigin: '128px 74px',
                        transition: 'transform 0.75s cubic-bezier(0.34, 1.56, 0.64, 1)',
                      }}
                    >
                      <line x1="124" y1="74" x2="124" y2="186" stroke="#d8c39e" strokeWidth="2" />
                      <line x1="132" y1="74" x2="132" y2="186" stroke="#d8c39e" strokeWidth="2" />
                      <rect x="114" y="186" width="28" height="6" rx="3" fill="#c4232f" />
                    </g>

                    {/* Flying Changa Kites */}
                    <g className={`fest-kite-main ${kiteCut ? 'is-cut' : ''}`}>
                      <path d="M 240 245 Q 275 165 310 88" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" fill="none" opacity="0.45" />
                      <g transform="translate(310 88) rotate(-14)">
                        <polygon points="0,-24 22,0 0,24 -22,0" fill="#e2492f" />
                        <polygon points="0,-24 22,0 0,0" fill="#f0a020" />
                        <polygon points="-6,24 6,24 10,36 -10,36" fill="#c4232f" />
                      </g>
                    </g>

                    <g transform="translate(366 56) rotate(12)">
                      <polygon points="0,-16 15,0 0,16 -15,0" fill="#285b86" />
                      <polygon points="0,-16 15,0 0,0" fill="#7ee8d2" />
                    </g>
                  </svg>
                </div>

                <div className="fest-sky-actions">
                  <button type="button" data-btn-hover="" className="btn btn-ghost btn-sm mdx-hover-target" onClick={handlePumpSwing}>
                    <MdxCharText text={t.swingBtn} />
                  </button>
                  <button type="button" data-btn-hover="" className="btn btn-accent btn-sm mdx-hover-target" onClick={handleCutKite}>
                    <MdxCharText text={t.kiteCutBtn} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================
            PAVILION 2: TIHAR (Interactive 9-Diyo Mandala & Yamapanchak)
           ================================================================ */}
        {tab === 'tihar' && (
          <div className="fest-stage fest-stage--tihar" data-portal-reveal="">
            <div className="fest-tihar-grid">
              {/* Left: Interactive 9-Diyo Saptarangi Mandala */}
              <div className="fest-card fest-tihar-mandala-card">
                <div className="fest-card-top">
                  <span className="t-fig">SAPTARANGI MANDALA · {localDigits(litCount, lang)}/{localDigits(9, lang)} LIT</span>
                  <span className="fest-sait-pill">
                    <FlameIcon size={13} weight="fill" aria-hidden="true" /> LAXMI PUJA
                  </span>
                </div>

                <p className="fest-stage-hint">{t.tiharHint}</p>

                <div className="fest-mandala-wrap">
                  <svg viewBox="0 0 320 320" className="fest-mandala-svg">
                    <defs>
                      <radialGradient id="mandala-glow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="rgb(240 160 32 / 0.36)" />
                        <stop offset="65%" stopColor="rgb(196 35 47 / 0.14)" />
                        <stop offset="100%" stopColor="transparent" />
                      </radialGradient>
                    </defs>
                    <circle cx="160" cy="160" r={85 + litCount * 7} fill="url(#mandala-glow)" />

                    {/* Geometric Newa/Mithila Lotus Rings */}
                    <circle cx="160" cy="160" r="112" fill="none" stroke="rgb(240 160 32 / 0.35)" strokeWidth="1.5" strokeDasharray="4 4" />
                    <circle cx="160" cy="160" r="76" fill="none" stroke="rgb(226 73 47 / 0.45)" strokeWidth="1.5" />
                    <circle cx="160" cy="160" r="42" fill="none" stroke="rgb(181 211 52 / 0.45)" strokeWidth="1.5" />

                    {/* 8 Lotus Petals */}
                    {Array.from({ length: 8 }, (_, i) => {
                      const a = i * 45;
                      return (
                        <g key={i} transform={`rotate(${a} 160 160)`}>
                          <path
                            d="M 160 84 Q 178 118 160 144 Q 142 118 160 84 Z"
                            fill="rgb(240 160 32 / 0.14)"
                            stroke="rgb(240 160 32 / 0.55)"
                            strokeWidth="1.2"
                          />
                        </g>
                      );
                    })}

                    {/* 9 Interactive Clay Diyos (1 center + 8 ring) */}
                    {litDiyos.map((isLit, idx) => {
                      const isCenter = idx === 0;
                      const angle = ((idx - 1) / 8) * Math.PI * 2 - Math.PI / 2;
                      const cx = isCenter ? 160 : 160 + Math.cos(angle) * 108;
                      const cy = isCenter ? 160 : 160 + Math.sin(angle) * 108;
                      return (
                        <g
                          key={idx}
                          transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`}
                          className={`fest-diyo-node ${isLit ? 'is-lit' : ''}`}
                          onClick={() => toggleDiyo(idx)}
                          onPointerEnter={(e) => {
                            if (e.buttons === 1 && !isLit) toggleDiyo(idx);
                          }}
                          role="button"
                          tabIndex={0}
                          aria-label={`Clay diyo lamp ${idx + 1}, ${isLit ? 'lit' : 'unlit'}`}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleDiyo(idx);
                            }
                          }}
                        >
                          {isLit && <circle cx="0" cy="-6" r="24" fill="rgb(255 190 60 / 0.25)" className="fest-diyo-halo" />}
                          {/* Terracotta bowl */}
                          <path d="M -14 2 Q 0 16 14 2 L 10 12 H -10 Z" fill="#c85232" stroke="#ffcf5a" strokeWidth="1" />
                          {/* Golden oil */}
                          <ellipse cx="0" cy="2" rx="12" ry="4" fill="#8f3922" />
                          {/* Flame */}
                          {isLit ? (
                            <g className="fest-diyo-flame">
                              <path d="M 0 -18 Q 8 -6 0 2 Q -8 -6 0 -18 Z" fill="#ff9e22" />
                              <path d="M 0 -13 Q 4 -5 0 1 Q -4 -5 0 -13 Z" fill="#fff3b0" />
                            </g>
                          ) : (
                            <line x1="0" y1="2" x2="0" y2="-5" stroke="#999" strokeWidth="1.5" />
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <div className="fest-sky-actions">
                  <button type="button" data-btn-hover="" className="btn btn-accent btn-sm mdx-hover-target" onClick={lightAllDiyos}>
                    <MdxCharText text={t.lightAllBtn} />
                  </button>
                  <button
                    type="button"
                    data-btn-hover=""
                    className="btn btn-ghost btn-sm mdx-hover-target"
                    onClick={() => setLitDiyos(Array(9).fill(false))}
                  >
                    <MdxCharText text={t.resetDiyoBtn} />
                  </button>
                </div>
              </div>

              {/* Right: 5 Days of Yamapanchak Explorer */}
              <div className="fest-card fest-tihar-days">
                <div className="fest-card-top">
                  <span className="t-fig">FIVE DAYS OF YAMAPANCHAK</span>
                  <span className="fest-sait-pill">DEUSI · BHAILO</span>
                </div>

                <ul className="fest-tihar-list">
                  {TIHAR_DAYS.map((d) => {
                    const active = tiharDay === d.day;
                    return (
                      <li key={d.day}>
                        <button
                          type="button"
                          className={`fest-tihar-row ${active ? 'is-active' : ''}`}
                          onClick={() => {
                            sound.click();
                            setTiharDay(d.day);
                          }}
                        >
                          <span className="fest-tihar-num">{localDigits(`0${d.day}`, lang)}</span>
                          <div className="fest-tihar-body">
                            <strong>
                              {d.name} <span className="font-deva">· {d.np}</span>
                            </strong>
                            <p>{d.sub}</p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================
            PAVILION 3: CHHATH (Janakpur Pond Arghya Sunset/Sunrise Reflection)
           ================================================================ */}
        {tab === 'chhath' && (
          <div className="fest-stage fest-stage--chhath" data-portal-reveal="">
            <div className="fest-card fest-chhath-card">
              <div className="fest-card-top">
                <span className="t-fig">JANAKPURDHAM · GANGA SAGAR GHAT</span>
                <div className="fest-chhath-modes">
                  <button
                    type="button"
                    aria-pressed={chhathPhase === 'sandhya'}
                    className={`wk-view-btn ${chhathPhase === 'sandhya' ? 'is-active' : ''}`}
                    onClick={() => {
                      sound.click();
                      setChhathPhase('sandhya');
                    }}
                  >
                    <SunHorizonIcon size={14} aria-hidden="true" /> {t.sandhyaBtn}
                  </button>
                  <button
                    type="button"
                    aria-pressed={chhathPhase === 'usha'}
                    className={`wk-view-btn ${chhathPhase === 'usha' ? 'is-active' : ''}`}
                    onClick={() => {
                      sound.click();
                      setChhathPhase('usha');
                    }}
                  >
                    <SunHorizonIcon size={14} aria-hidden="true" /> {t.ushaBtn}
                  </button>
                </div>
              </div>

              <p className="fest-stage-hint">{t.chhathHint}</p>

              <div
                ref={pondRef}
                className={`fest-pond-stage is-${chhathPhase}`}
                onClick={addPondOffering}
                role="button"
                tabIndex={0}
                aria-label={t.chhathHint}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    addPondOffering(null);
                  }
                }}
              >
                <svg viewBox="0 0 800 320" className="fest-pond-svg" preserveAspectRatio="xMidYMid slice">
                  <defs>
                    <linearGradient id="chhath-sky-sandhya" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1b102e" />
                      <stop offset="55%" stopColor="#8c2d38" />
                      <stop offset="100%" stopColor="#f08228" />
                    </linearGradient>
                    <linearGradient id="chhath-sky-usha" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#122544" />
                      <stop offset="55%" stopColor="#d96b27" />
                      <stop offset="100%" stopColor="#ffd452" />
                    </linearGradient>
                    <linearGradient id="chhath-water" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2a162d" />
                      <stop offset="100%" stopColor="#090d18" />
                    </linearGradient>
                  </defs>

                  {/* Sky */}
                  <rect
                    x="0"
                    y="0"
                    width="800"
                    height="170"
                    fill={chhathPhase === 'sandhya' ? 'url(#chhath-sky-sandhya)' : 'url(#chhath-sky-usha)'}
                  />

                  {/* Sun */}
                  <circle
                    cx="400"
                    cy={chhathPhase === 'sandhya' ? 142 : 118}
                    r="42"
                    fill={chhathPhase === 'sandhya' ? '#ff5e2b' : '#ffe066'}
                    opacity="0.92"
                  />

                  {/* Janakpur Temple Domes Silhouette on Horizon */}
                  <path
                    d="M0 170 H800 V156 H680 V142 Q665 122 650 142 V156 H520 V134 Q495 104 470 134 V156 H330 V134 Q305 104 280 134 V156 H150 V142 Q135 122 120 142 V156 H0 Z"
                    fill="#120b1d"
                  />

                  {/* Ghat Steps */}
                  <rect x="0" y="166" width="800" height="6" fill="#23152e" />
                  <rect x="0" y="172" width="800" height="6" fill="#180e22" />

                  {/* Pond Water */}
                  <rect x="0" y="178" width="800" height="142" fill="url(#chhath-water)" />

                  {/* Sun Water Shimmer */}
                  {Array.from({ length: 9 }, (_, i) => (
                    <rect
                      key={i}
                      x={365 - i * 4}
                      y={186 + i * 13}
                      width={70 + i * 8}
                      height="3"
                      rx="1.5"
                      fill={chhathPhase === 'sandhya' ? '#ff7b3d' : '#ffe066'}
                      opacity={0.55 - i * 0.05}
                    />
                  ))}

                  {/* Floating Arghya Offerings */}
                  {offerings.map((item) => {
                    const px = (item.x / 100) * 800;
                    const py = (item.y / 100) * 320;
                    return (
                      <g key={item.id} transform={`translate(${px.toFixed(1)} ${py.toFixed(1)})`}>
                        <ellipse cx="0" cy="6" rx="26" ry="7" fill="none" stroke="rgb(255 210 90 / 0.45)" strokeWidth="1.2" className="fest-pond-ripple" />
                        <path d="M -12 0 Q 0 10 12 0 Z" fill="#c85232" />
                        <path d="M 0 -12 Q 5 -4 0 1 Q -5 -4 0 -12 Z" fill="#ffd452" />
                        <ellipse cx="0" cy="12" rx="8" ry="3" fill="rgb(255 212 82 / 0.35)" />
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="fest-sky-actions">
                <button
                  type="button"
                  data-btn-hover=""
                  className="btn btn-accent btn-sm mdx-hover-target"
                  onClick={() => addPondOffering(null)}
                >
                  <MdxCharText text={t.floatBtn} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================
            2083 BS FESTIVAL TIMELINE STRIP
           ================================================================ */}
        <div className="fest-timeline">
          <h3 className="t-fig fest-timeline-title">{t.calendarTitle}</h3>
          <div className="fest-timeline-grid">
            {FESTIVALS.map((f) => {
              const localized = locFest(f, f.id);
              const isActive = world.festivals?.active?.id === f.id;
              const upcomingEntry = world.festivals?.upcoming?.find((u) => u.id === f.id);
              const daysAway = upcomingEntry?.days ?? daysBetween(world.npt.iso, f.start);
              return (
                <div
                  key={f.id}
                  className={`fest-cal-card ${isActive ? 'is-live' : ''}`}
                  onClick={() => {
                    if (['dashain', 'tihar', 'chhath'].includes(f.id)) {
                      sound.click();
                      setTab(f.id);
                    }
                  }}
                >
                  <div className="fest-cal-top">
                    <span className="font-deva fest-cal-np">{f.np}</span>
                    <span className="fest-cal-badge">
                      {isActive
                        ? t.activeNow
                        : daysAway > 0
                          ? localDigits(t.inDays.replace('{n}', String(daysAway)), lang)
                          : t.passed}
                    </span>
                  </div>
                  <strong className="fest-cal-name">{localized.name}</strong>
                  <p className="fest-cal-peak">{localized.peakLabel}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
