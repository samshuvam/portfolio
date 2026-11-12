import { useEffect, useId, useRef, useState } from 'react';
import {
  AirplaneTiltIcon,
  ArrowsClockwiseIcon,
  BowlSteamIcon,
  ChatCircleDotsIcon,
  CoffeeIcon,
  CpuIcon,
  ScanIcon,
  SparkleIcon,
  StarIcon,
  TimerIcon,
  WifiSlashIcon,
} from '@phosphor-icons/react';
import { portrait } from '../../lib/photos';
import { profile } from '../../data/profile';
import { getLenis, reducedMotion, scrollState } from '../../lib/motion';
import { useWorld } from '../../lib/world';
import { useWeather } from '../../lib/weather';
import { sound } from '../../lib/sound';
import { findEgg, noteJoke, toast } from '../../lib/eggs';
import { useT, useLang, useLocalize, localDigits } from '../../i18n';
import dict from '../../i18n/ui/about';
import festivalOverlay from '../../i18n/content/festivals';
import './tradingcard.css';

// Shuvam's collectible ID card in a clear graded slab, hanging from a Verlet
// lanyard. Drag it, swing it in Lalitpur's real wind, inspect it under humorous
// X-Ray & UV blacklight, feed it momos, or pour masala chiya.

const BASE = { w: 300, h: 488, hole: 10 };
const ROPE_SEGMENTS = 9;
const GRAVITY = 1900;
const STEP = 1 / 60;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const XRAY_JOKES = {
  en: [
    {
      zone: 'CRANIUM SCAN',
      line1: '98% OVERTHINKING "HI" · 47 OPEN TABS',
      line2: 'PLANE RADAR: ALWAYS ON · SLEEP: LoRA MODE',
    },
    {
      zone: 'THORAX SCAN',
      line1: 'CORE REACTOR: 100% MASALA CHIYA ☕',
      line2: 'SEAT 1B STATUS: STILL OPEN (SUBTLE)',
    },
    {
      zone: 'CARGO BAY SCAN',
      line1: '14 STEAMED MOMOS DETECTED 🥟',
      line2: 'SPICY ACHAR RESERVES: CRITICAL · CAP: ∞',
    },
  ],
  ne: [
    {
      zone: 'दिमाग स्क्यान',
      line1: '९८% "हाई" मा अति-सोचाइ · ४७ खुला ट्याब',
      line2: 'प्लेन राडार: सधैँ अन · निद्रा: LoRA मोड',
    },
    {
      zone: 'मुटु स्क्यान',
      line1: 'मुख्य इन्जिन: १००% मसला चिया ☕',
      line2: 'सिट 1B: अझै खाली छ (सूक्ष्म सूचना)',
    },
    {
      zone: 'पेट स्क्यान',
      line1: '१४ वटा तातो मम भेटियो 🥟',
      line2: 'पिरो अचार स्तर: उच्च · क्षमता: ∞',
    },
  ],
  mai: [
    {
      zone: 'मस्तिष्क स्क्यान',
      line1: '९८% "प्रणाम" पर अति-सोच · ४७ टा ट्याब',
      line2: 'प्लेन राडार: सदिखन चालू · नीन: LoRA मोड',
    },
    {
      zone: 'हृदय स्क्यान',
      line1: 'मुख्य इन्जिन: १००% मसाला चाह ☕',
      line2: 'सीट 1B: एखनो खाली अछि',
    },
    {
      zone: 'उदर स्क्यान',
      line1: '१४ टा गरम मम भेटल 🥟',
      line2: 'तीख अचार भण्डार: भरपूर · क्षमता: ∞',
    },
  ],
};

const QR_SCANS = {
  en: [
    'Boarding code. Tap QR to scan.',
    'TSA SCAN: 0 BUGS, 14 STEAMED MOMOS 🥟',
    'GATE JKR-27: CLEARED FOR TRILINGUAL YAP',
    'BAGGAGE: 1 GPU, 2 IEEE PAPERS, EXTRA ACHAR',
    'SEAT 1B MANIFEST: RESERVED · AWAITING CO-PILOT',
  ],
  ne: [
    'बोर्डिङ कोड। स्क्यान गर्न QR थिच्नुहोस्।',
    'सुरक्षा जाँच: ० बग, १४ तातो मम भेटियो 🥟',
    'गेट JKR-27: तीन भाषामा गफ गर्न अनुमति',
    'झोला: १ ल्यापटप, २ शोधपत्र र पिरो अचार',
    'सिट 1B विवरण: सह-यात्रीको प्रतीक्षामा',
  ],
  mai: [
    'बोर्डिंग कोड। स्क्यान लेल QR दबाउ।',
    'जाँच रिपोर्ट: ० बग, १४ गरम मम भेटल 🥟',
    'गेट JKR-27: तीन भाषामे गप्प करबाक अनुमति',
    'सामान: १ ल्यापटप, २ शोधपत्र आ अचार',
    'सीट 1B विवरण: सह-यात्रीक प्रतीक्षामे',
  ],
};

const GRADES = [
  ['GEM MINT', '10'],
  ['PRISTINE', '10+'],
  ['MOMO FOIL', '11'],
  ['MYTHIC', '∞'],
];

const DOCK_LABELS = {
  en: { flip: 'Flip ID', uv: 'UV X-Ray', momo: 'Feed Momo', chiya: 'Sip Chiya' },
  ne: { flip: 'पल्टाउनुहोस्', uv: 'एक्स-रे / UV', momo: 'मम खुवाउनुहोस्', chiya: 'चिया पिलाउनुहोस्' },
  mai: { flip: 'पलटू', uv: 'एक्स-रे / UV', momo: 'मम खुआउ', chiya: 'चाह पियाउ' },
};

// Deterministic decorative QR path.
function qrPath(seed = 'SUV-1478', n = 21) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 1000) / 1000;
  };
  const finder = (x, y) => {
    for (const [fx, fy] of [
      [0, 0],
      [n - 7, 0],
      [0, n - 7],
    ]) {
      const dx = x - fx;
      const dy = y - fy;
      if (dx >= 0 && dx < 7 && dy >= 0 && dy < 7) {
        const ring = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        return ring === 3 || ring <= 1 ? 1 : 0;
      }
      if (dx >= -1 && dx <= 7 && dy >= -1 && dy <= 7) return 0;
    }
    return null;
  };
  let d = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const f = finder(x, y);
      if (f === 1 || (f === null && rand() > 0.52)) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  return d;
}
const QR = qrPath();

const BARCODE = (() => {
  let x = 0;
  let d = '';
  const digits = '2504200314781478';
  for (let i = 0; i < 46; i++) {
    const w = 1 + ((+digits[i % digits.length] + i) % 3);
    if (i % 2 === 0) d += `M${x} 0h${w}v10h-${w}z`;
    x += w;
  }
  return { d, w: x };
})();

function Fish({ flip = false }) {
  return (
    <g transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
      <path d="M8 20C16 9 31 8 42 16L49 10V30L42 24C31 32 16 31 8 20Z" className="tc-mi-fill" />
      <path d="M14 20C20 14 30 13 38 18M14 20C20 26 30 27 38 22" className="tc-mi-line" />
      <path d="M22 16q3 4 0 8M28 15q3 5 0 10M34 16q3 4 0 8" className="tc-mi-line" />
      <circle cx="13.5" cy="18.5" r="1.6" className="tc-mi-eye" />
    </g>
  );
}

function MithilaFrame() {
  return (
    <svg className="tc-mithila" viewBox="0 0 276 386" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id="tc-kachni" width="12" height="10" patternUnits="userSpaceOnUse">
          <path d="M0 10L6 0L12 10Z" className="tc-mi-fill" />
          <path d="M6 10L9 5" className="tc-mi-line" />
        </pattern>
      </defs>
      <rect x="5" y="5" width="266" height="376" rx="10" className="tc-mi-frame" />
      <rect x="11" y="11" width="254" height="10" fill="url(#tc-kachni)" />
      <rect x="11" y="365" width="254" height="10" fill="url(#tc-kachni)" transform="rotate(180 138 370)" />
      <rect x="15" y="25" width="246" height="336" rx="6" className="tc-mi-inner" />
    </svg>
  );
}

function Energy({ children, tone = 'a' }) {
  return (
    <span className={`tc-energy tc-energy-${tone}`} aria-hidden="true">
      {children}
    </span>
  );
}

function Front({ t, lang, hp, yapDmg, momoDmg, xrayZone, uvMode }) {
  const d = (v) => localDigits(v, lang);
  const jokes = XRAY_JOKES[lang] || XRAY_JOKES.en;
  const activeJoke = jokes[xrayZone] || jokes[0];

  return (
    <div className="tc-face tc-front">
      <div className="tc-front-inner">
        <header className="tc-head">
          <div className="tc-head-name">
            <span className="tc-stage-tag">{t('cStage')}</span>
            <strong className="tc-name">{t('cName')}</strong>
          </div>
          <div className={`tc-hp ${hp > 120 ? 'is-boosted' : ''}`}>
            <small>HP</small>
            <b>{hp >= 999 ? '999+' : d(hp)}</b>
            <span className="tc-type-orb" title={t('cType')}>
              <AirplaneTiltIcon weight="fill" aria-hidden="true" />
            </span>
          </div>
        </header>

        <div className="tc-art">
          <img
            src={portrait.src}
            srcSet={portrait.srcsetAttr}
            sizes="300px"
            alt=""
            width={portrait.width || 960}
            height={portrait.height || 960}
            draggable="false"
            loading="lazy"
            decoding="async"
          />

          {/* Humorous Multi-Zone Airport-Security X-Ray Blueprint Lens */}
          <div className="tc-xray" aria-hidden="true">
            <img
              src={portrait.src}
              alt=""
              className="tc-xray-img"
              draggable="false"
              loading="lazy"
              decoding="async"
            />
            <svg className="tc-xray-hud" viewBox="0 0 240 160" preserveAspectRatio="none">
              {/* Ribcage / comical anatomy blueprint lines */}
              <g stroke="#7ee8d2" fill="none" opacity="0.58">
                {/* Brain thought-gears & tiny airplane */}
                <ellipse cx="120" cy="40" rx="26" ry="18" strokeWidth="0.9" strokeDasharray="3 2" />
                <path d="M111 38l16-4-7 9-2-4-7-1z" fill="#7ee8d2" opacity="0.75" />
                {/* Spine & rib arcs */}
                <path d="M120 60v52" strokeWidth="1.1" strokeDasharray="2 2" />
                <path d="M96 74q24-8 48 0M93 85q27-8 54 0M97 96q23-7 46 0" strokeWidth="0.9" />
                {/* Heart masala chiya cup */}
                <rect x="125" y="73" width="12" height="11" rx="2" stroke="#ffd166" strokeWidth="1.1" />
                <path d="M137 75h3a2.5 2.5 0 0 1 0 5h-3M128 70q1-4 3-2M133 70q1-4 3-2" stroke="#ffd166" strokeWidth="0.9" />
                {/* Stomach momo stash */}
                <ellipse cx="120" cy="116" rx="28" ry="12" stroke="#9ef08a" strokeWidth="0.95" strokeDasharray="3 2" />
                <circle cx="109" cy="116" r="4.2" fill="#9ef08a" opacity="0.65" />
                <circle cx="120" cy="117" r="4.2" fill="#9ef08a" opacity="0.65" />
                <circle cx="131" cy="116" r="4.2" fill="#9ef08a" opacity="0.65" />
              </g>

              {/* Active target reticle */}
              <circle
                cx="120"
                cy={xrayZone === 0 ? 40 : xrayZone === 1 ? 80 : 116}
                r="22"
                fill="none"
                stroke="#ffe07d"
                strokeWidth="1.1"
                strokeDasharray="4 2.5"
              />

              {/* Top scanner header */}
              <rect x="0" y="0" width="240" height="20" fill="rgb(5 16 24 / 0.78)" />
              <text x="8" y="13.5" fill="#7ee8d2" fontSize="7.6" fontFamily="var(--font-mono)" fontWeight="700">
                XRAY // {activeJoke.zone}
              </text>
              <text x="232" y="13.5" textAnchor="end" fill="#ffe07d" fontSize="7.2" fontFamily="var(--font-mono)">
                SUV-1478
              </text>

              {/* Bottom comical diagnostic readout */}
              <rect x="0" y="128" width="240" height="32" fill="rgb(5 16 24 / 0.86)" />
              <text x="8" y="140.5" fill="#ffffff" fontSize="7.3" fontFamily="var(--font-mono)" fontWeight="700">
                {activeJoke.line1}
              </text>
              <text x="8" y="152.5" fill="#9ef08a" fontSize="6.7" fontFamily="var(--font-mono)">
                {activeJoke.line2}
              </text>
            </svg>
          </div>

          <span className="tc-holo" aria-hidden="true" />
          <span className="tc-sparkle" aria-hidden="true" />
          <span className="tc-art-type">{t('cType')}</span>
        </div>

        <p className="tc-strip">{d(t('cNo'))}</p>

        <p className="tc-ability">
          <span className="tc-ability-tag">{t('abilityTag')}</span>
          <strong>{t('abilityName')}</strong>
          <small>{t('abilityText')}</small>
        </p>

        <ul className="tc-moves">
          <li>
            <span className="tc-cost">
              <Energy tone="a">
                <ChatCircleDotsIcon weight="fill" />
              </Energy>
              <Energy tone="b">
                <CpuIcon weight="fill" />
              </Energy>
            </span>
            <span className="tc-move-body">
              <strong>{t('m1Name')}</strong>
              <small>{d(t('m1Text'))}</small>
            </span>
            <b className="tc-dmg">{yapDmg >= 999 ? '∞' : d(yapDmg)}</b>
          </li>
          <li>
            <span className="tc-cost">
              <Energy tone="c">
                <BowlSteamIcon weight="fill" />
              </Energy>
            </span>
            <span className="tc-move-body">
              <strong>{t('m2Name')}</strong>
              <small>{t('m2Text')}</small>
            </span>
            <b className="tc-dmg">{d(momoDmg)}</b>
          </li>
        </ul>

        <dl className="tc-wrr">
          <div>
            <dt>{t('weak')}</dt>
            <dd>
              <WifiSlashIcon weight="bold" aria-hidden="true" /> {t('weakVal')} ×{d(2)}
            </dd>
          </div>
          <div>
            <dt>{t('resist')}</dt>
            <dd>
              <TimerIcon weight="bold" aria-hidden="true" /> {t('resistVal')} -{d(20)}
            </dd>
          </div>
          <div>
            <dt>{t('retreat')}</dt>
            <dd>
              <CoffeeIcon weight="bold" aria-hidden="true" /> {d(t('retreatVal'))}
            </dd>
          </div>
        </dl>

        <p className="tc-flavour">{t('flavour')}</p>

        <footer className="tc-foot">
          <span className="tc-set" lang="mai-Tirh" aria-hidden="true">
            {profile.tirhuta}
          </span>
          <span className="tc-setno">
            {d('1478/2003')} <StarIcon weight="fill" aria-hidden="true" />
          </span>
          <span className="tc-first" aria-hidden="true">
            {d(1)}
          </span>
          <span className="tc-edition">{d(t('edition'))}</span>
        </footer>

        {/* UV Blacklight Secret Invisible-Ink Layer */}
        {uvMode && (
          <div className="tc-uv-ink" aria-hidden="true">
            <span className="tc-uv-note tc-uv-top">★ KANYA (VIRGO) SEAL · 1PX OFF = ILLEGAL</span>
            <span className="tc-uv-note tc-uv-mid">✈ DO NOT DISTURB IF EATING MOMOS</span>
            <span className="tc-uv-note tc-uv-bot">⚡ FUELED BY CHIYA &amp; 2AM COMMITS</span>
          </div>
        )}
      </div>
      <span className="tc-glare" aria-hidden="true" />
    </div>
  );
}

function Back({ t, lang, qrIndex, uvMode }) {
  const d = (v) => localDigits(v, lang);
  const rows = [
    ['bBorn', 'bBornVal'],
    ['bHome', 'bHomeVal'],
    ['bLangs', 'bLangsVal'],
    ['bRashi', 'bRashiVal'],
    ['bColour', 'bColourVal'],
  ];
  const scans = QR_SCANS[lang] || QR_SCANS.en;
  const qrLine = scans[qrIndex % scans.length];

  return (
    <div className="tc-face tc-back">
      <MithilaFrame />
      <div className="tc-back-inner">
        <svg className="tc-fish" viewBox="0 0 100 40" aria-hidden="true">
          <Fish />
          <Fish flip />
          <circle cx="50" cy="20" r="3.4" className="tc-mi-sun" />
        </svg>
        <p className="tc-back-kicker">{t('bTitle')}</p>
        <p className="tc-back-name">
          <span>{profile.devanagari}</span>
          <span className="tc-back-tirhuta" lang="mai-Tirh">
            {profile.tirhuta}
          </span>
        </p>
        <p className="tc-back-bio">{t('bBio')}</p>
        <dl className="tc-back-facts">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{t(k)}</dt>
              <dd>{d(t(v))}</dd>
            </div>
          ))}
        </dl>
        <div className={`tc-back-code ${qrIndex > 0 ? 'is-scanned' : ''}`}>
          <svg viewBox="-1 -1 23 23" className="tc-qr" aria-hidden="true">
            <path d={QR} />
          </svg>
          <p>
            <b>SUV-1478 · GATE JKR</b>
            <span>{qrLine}</span>
          </p>
        </div>
        {uvMode && (
          <div className="tc-uv-ink tc-uv-back" aria-hidden="true">
            <span className="tc-uv-stamp">VERIFIED AUTHENTIC HUMAN · NO HALLUCINATIONS</span>
          </div>
        )}
      </div>
      <span className="tc-glare" aria-hidden="true" />
    </div>
  );
}

function Kite() {
  return (
    <svg className="tc-kite" viewBox="0 0 120 200" aria-hidden="true">
      <path d="M60 64C70 110 40 140 70 200" className="tc-kite-string" />
      <g className="tc-kite-body">
        <path d="M60 4L92 34L60 64L28 34Z" className="tc-kite-a" />
        <path d="M60 4L92 34L60 34Z" className="tc-kite-b" />
        <path d="M28 34L60 64L60 34Z" className="tc-kite-b" />
        <path d="M60 4V64M28 34H92" className="tc-kite-ribs" />
        <path d="M60 64l-6 12 10 4-6 12" className="tc-kite-tail" />
      </g>
    </svg>
  );
}

export default function TradingCard() {
  const t = useT(dict);
  const lang = useLang();
  const world = useWorld();
  const weather = useWeather();
  const locFest = useLocalize(festivalOverlay);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ropeId = `tc-rope-${uid}`;

  const stageRef = useRef(null);
  const rigRef = useRef(null);
  const tiltRef = useRef(null);
  const strapRef = useRef(null);
  const edgeRef = useRef(null);
  const clipRef = useRef(null);
  const pegRef = useRef(null);
  const sim = useRef(null);
  const wake = useRef(() => {});

  const [flipped, setFlipped] = useState(false);
  const [announce, setAnnounce] = useState('');
  const [coarse, setCoarse] = useState(false);

  // Playful interactive state & easter eggs
  const [uvMode, setUvMode] = useState(false);
  const [xrayZone, setXrayZone] = useState(0);
  const [momoCount, setMomoCount] = useState(0);
  const [chiyaCount, setChiyaCount] = useState(0);
  const [gradeIdx, setGradeIdx] = useState(0);
  const [qrIndex, setQrIndex] = useState(0);
  const [bursts, setBursts] = useState([]);

  const uvRef = useRef(false);
  uvRef.current = uvMode;
  const zoneRef = useRef(0);
  zoneRef.current = xrayZone;

  const wind = weather?.wind ?? null;
  const windRef = useRef(0);
  windRef.current = wind ?? 0;

  const active = world.festivals?.active;
  const fest = active ? locFest(active, active.id) : null;

  const spawnBurst = (emoji) => {
    const id = Date.now() + Math.random();
    const items = Array.from({ length: 5 }, (_, i) => ({
      id: `${id}-${i}`,
      emoji,
      dx: (i - 2) * 28 + (Math.random() - 0.5) * 18,
      dy: -55 - Math.random() * 45,
      rot: (Math.random() - 0.5) * 45,
    }));
    setBursts((prev) => [...prev.slice(-10), ...items]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => !b.id.startsWith(`${id}-`)));
    }, 950);
  };

  const flippedRef = useRef(false);
  const flip = () => {
    const next = !flippedRef.current;
    flippedRef.current = next;
    setFlipped(next);
    setAnnounce(next ? t('showingBack') : t('showingFront'));
    sound.whoosh(0.3);
    const s = sim.current;
    if (s) {
      s.c.px += (Math.random() > 0.5 ? 1 : -1) * 3.5 * s.scale;
      wake.current();
    }
  };

  const tapSlabAt = (nx, ny) => {
    // Back QR tap zone -> cycle airport security scan joke!
    if (flippedRef.current && ny > 0.72) {
      sound.click();
      setQrIndex((q) => {
        const next = q + 1;
        noteJoke(`tc-qr-${next % 4}`);
        return next;
      });
      const s = sim.current;
      if (s) {
        s.c.py -= 2.5 * s.scale;
        wake.current();
      }
      return;
    }
    // Front top-right GEM MINT grade badge tap -> cycle mythic grades!
    if (!flippedRef.current && ny < 0.19 && nx > 0.62) {
      sound.click();
      setGradeIdx((g) => (g + 1) % GRADES.length);
      spawnBurst('✨');
      noteJoke('tc-grade');
      return;
    }
    // If UV X-Ray is locked on front, tapping the portrait cycles the body scan zone
    if (!flippedRef.current && uvRef.current && ny >= 0.22 && ny <= 0.54) {
      sound.click();
      setXrayZone((z) => (z + 1) % 3);
      return;
    }
    flip();
  };

  const tapSlabRef = useRef(tapSlabAt);
  tapSlabRef.current = tapSlabAt;

  const toggleUv = () => {
    sound.click();
    setUvMode((prev) => {
      const next = !prev;
      if (next) {
        noteJoke('tc-xray');
        setXrayZone((z) => (z + 1) % 3);
      }
      return next;
    });
    wake.current();
  };

  const feedMomo = () => {
    sound.click();
    spawnBurst('🥟');
    const s = sim.current;
    if (s) {
      s.c.py -= 6.5 * s.scale;
      s.c.px += (Math.random() - 0.5) * 8 * s.scale;
      wake.current();
    }
    setMomoCount((c) => {
      const next = c + 1;
      if (next === 3) setGradeIdx(2);
      if (next === 5) {
        if (!findEgg('momo')) {
          toast('Momo Overdrive! 🥟', 'HP maxed to 999+. Plate cleared in Lalitpur.', 'egg');
        }
      }
      return next;
    });
  };

  const sipChiya = () => {
    sound.click();
    spawnBurst('☕');
    const s = sim.current;
    if (s) {
      s.c.px -= 4.5 * s.scale;
      wake.current();
    }
    setChiyaCount((c) => {
      const next = c + 1;
      if (next === 3) {
        if (!findEgg('chiya')) {
          toast('Masala Chiya Boost ☕', 'Trilingual Yap output overclocked to ∞.', 'egg');
        }
      }
      return next;
    });
  };

  const nudge = (dir) => {
    const s = sim.current;
    if (!s) return;
    s.c.px -= dir * 9 * s.scale;
    wake.current();
  };

  useEffect(() => {
    const stage = stageRef.current;
    const rig = rigRef.current;
    const tilt = tiltRef.current;
    if (!stage || !rig || !tilt) return undefined;

    const reduce = reducedMotion();
    const coarseMq = window.matchMedia('(pointer: coarse)');
    let compact = false;
    let raf = 0;
    let visible = false;
    let calmFrames = 0;
    let last = 0;
    let acc = 0;
    let time = 0;
    let prevVel = 0;

    const s = {
      scale: 1,
      w: BASE.w,
      h: BASE.h,
      anchor: { x: 0, y: 0 },
      seg: 14,
      dc: BASE.h / 2 - BASE.hole,
      pts: [],
      c: { x: 0, y: 0, px: 0, py: 0 },
      drag: null,
      hover: null,
      tilt: { x: 0, y: 0, vx: 0 },
      started: false,
    };
    sim.current = s;

    const layout = () => {
      const rect = stage.getBoundingClientRect();
      compact = window.innerWidth < 900 || coarseMq.matches;
      setCoarse(coarseMq.matches);
      const scale = clamp((rect.width - 32) / BASE.w, 0.72, compact ? 1 : 1.06);
      const ropeLen = (compact ? 64 : 118) * scale;
      s.scale = scale;
      s.w = BASE.w * scale;
      s.h = BASE.h * scale;
      s.dc = s.h / 2 - BASE.hole * scale;
      s.seg = ropeLen / ROPE_SEGMENTS;
      s.anchor = { x: rect.width / 2, y: 10 * scale };
      s.limitX = compact ? Math.max(24, rect.width / 2 - s.w / 2 + 10) : 240 * scale;
      stage.style.setProperty('--tc-w', `${s.w}px`);
      stage.style.setProperty('--tc-h', `${s.h}px`);
      stage.style.setProperty('--tc-scale', scale);
      stage.style.height = `${s.anchor.y + ropeLen + s.h + 26 * scale}px`;
      pegRef.current?.setAttribute('cx', s.anchor.x);
      pegRef.current?.setAttribute('cy', s.anchor.y);
      pegRef.current?.setAttribute('r', 7 * scale);
      s.pts = Array.from({ length: ROPE_SEGMENTS + 1 }, (_, i) => {
        const y = s.anchor.y + i * s.seg;
        return { x: s.anchor.x, y, px: s.anchor.x, py: y };
      });
      const cy = s.anchor.y + ropeLen + s.dc;
      s.c = { x: s.anchor.x, y: cy, px: s.anchor.x, py: cy };
      render();
    };

    const integrate = (dt) => {
      time += dt;
      const g = GRAVITY * s.scale;
      const k = Math.min(30, windRef.current) / 30;
      const gust =
        (Math.sin(time * 0.9) * 0.55 + Math.sin(time * 2.3 + 1.3) * 0.25 + Math.sin(time * 0.37 + 2) * 0.5 + 0.25) *
        k *
        170 *
        s.scale;
      const pts = s.pts;
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i];
        const vx = (p.x - p.px) * 0.985;
        const vy = (p.y - p.py) * 0.985;
        p.px = p.x;
        p.py = p.y;
        p.x += vx + gust * 0.4 * dt * dt;
        p.y += vy + g * dt * dt;
      }
      const c = s.c;
      if (s.drag) {
        c.px = c.x;
        c.py = c.y;
        c.x += (s.drag.tx - c.x) * 0.45;
        c.y += (s.drag.ty - c.y) * 0.45;
      } else {
        const vx = (c.x - c.px) * 0.992;
        const vy = (c.y - c.py) * 0.992;
        c.px = c.x;
        c.py = c.y;
        c.x += vx + gust * dt * dt;
        c.y += vy + g * dt * dt;
      }
      for (let it = 0; it < 12; it++) {
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.0001;
          if (dist <= s.seg) continue;
          const diff = (dist - s.seg) / dist;
          if (i === 0) {
            b.x -= dx * diff;
            b.y -= dy * diff;
          } else {
            a.x += dx * diff * 0.5;
            a.y += dy * diff * 0.5;
            b.x -= dx * diff * 0.5;
            b.y -= dy * diff * 0.5;
          }
        }
        const end = pts[pts.length - 1];
        const dx = c.x - end.x;
        const dy = c.y - end.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - s.dc) / dist;
        const wc = s.drag ? 0 : 0.12;
        const we = 1;
        const sum = wc + we;
        end.x += dx * diff * (we / sum);
        end.y += dy * diff * (we / sum);
        c.x -= dx * diff * (wc / sum);
        c.y -= dy * diff * (wc / sum);
      }
    };

    const smoothPath = (pts) => {
      let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[i + 2] || p2;
        const c1x = p1.x + (p2.x - p0.x) / 6;
        const c1y = p1.y + (p2.y - p0.y) / 6;
        const c2x = p2.x - (p3.x - p1.x) / 6;
        const c2y = p2.y - (p3.y - p1.y) / 6;
        d += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
      }
      return d;
    };

    const render = () => {
      const c = s.c;
      const end = s.pts[s.pts.length - 1];
      if (!end) return;
      const angle = Math.atan2(-(c.x - end.x), c.y - end.y);
      rig.style.transform = `translate3d(${(c.x - s.w / 2).toFixed(2)}px, ${(c.y - s.h / 2).toFixed(2)}px, 0) rotate(${angle.toFixed(4)}rad)`;

      const vx = c.x - c.px;
      const vel = scrollState.velocity || 0;
      const scrollPitch = clamp(vel * 0.006, -10, 10);
      const hx = s.hover ? s.hover.y * -16 : 0;
      const hy = s.hover ? s.hover.x * 18 : 0;
      s.tilt.x += (hx + scrollPitch - s.tilt.x) * 0.12;
      s.tilt.y += (hy + clamp(vx * 1.6, -18, 18) - s.tilt.y) * 0.12;
      tilt.style.setProperty('--rx', `${s.tilt.x.toFixed(2)}deg`);
      tilt.style.setProperty('--ry', `${s.tilt.y.toFixed(2)}deg`);
      const holoX = 50 + s.tilt.y * 2.4 + angle * 60;
      const holoY = 50 - s.tilt.x * 2.4;
      tilt.style.setProperty('--hx', `${holoX.toFixed(1)}%`);
      tilt.style.setProperty('--hy', `${holoY.toFixed(1)}%`);
      tilt.style.setProperty('--glare', (0.25 + Math.min(0.55, Math.hypot(s.tilt.x, s.tilt.y) / 30)).toFixed(3));
      const mxPct = s.hover ? (s.hover.x + 1) * 50 : 50;
      const myPct = s.hover ? clamp((s.hover.y + 0.55) * 65, 10, 90) : 50;
      tilt.style.setProperty('--mx', `${mxPct.toFixed(1)}%`);
      tilt.style.setProperty('--my', `${myPct.toFixed(1)}%`);
      const showXray = uvRef.current || Boolean(s.hover);
      tilt.style.setProperty('--xray-r', uvRef.current ? '85%' : showXray ? '46%' : '0%');

      const d = smoothPath(s.pts);
      strapRef.current?.setAttribute('d', d);
      edgeRef.current?.setAttribute('d', d);
      clipRef.current?.setAttribute(
        'transform',
        `translate(${end.x.toFixed(2)} ${end.y.toFixed(2)}) rotate(${((angle * 180) / Math.PI).toFixed(2)}) scale(${s.scale.toFixed(3)})`,
      );
    };

    const energy = () => {
      const c = s.c;
      let e = Math.hypot(c.x - c.px, c.y - c.py);
      for (const p of s.pts) e += Math.hypot(p.x - p.px, p.y - p.py) * 0.2;
      return e + Math.abs(s.tilt.x) * 0.02 + Math.abs(s.tilt.y) * 0.02;
    };

    const frame = (now) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : STEP;
      last = now;
      acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 4) {
        integrate(STEP);
        acc -= STEP;
        steps += 1;
      }
      if (steps === 4) acc = 0;
      render();
      const vel = scrollState.velocity || 0;
      const busy = s.drag || s.hover || windRef.current > 2 || Math.abs(vel) > 5 || Math.abs(vel - prevVel) > 1;
      prevVel = vel;
      calmFrames = !busy && energy() < 0.04 ? calmFrames + 1 : 0;
      if (calmFrames > 90) {
        last = 0;
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (reduce) {
        render();
        return;
      }
      if (raf || !visible || document.hidden) return;
      calmFrames = 0;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    wake.current = start;

    layout();
    const ro = new ResizeObserver(() => {
      layout();
      start();
    });
    ro.observe(stage);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !s.started && !reduce) {
          s.started = true;
          s.c.px = s.c.x - 7 * s.scale;
        }
        if (visible) start();
        else if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { rootMargin: '80px' },
    );
    io.observe(stage);

    const onVisibility = () => {
      if (!document.hidden) start();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const lenis = getLenis();
    const offScroll = lenis ? lenis.on('scroll', start) : null;

    const local = (e) => {
      const r = stage.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onDown = (e) => {
      if (reduce || e.button > 0) return;
      const p = local(e);
      const r = rig.getBoundingClientRect();
      s.drag = {
        id: e.pointerId,
        ox: s.c.x - p.x,
        oy: s.c.y - p.y,
        sx: e.clientX,
        sy: e.clientY,
        nx: clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1),
        ny: clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1),
        at: performance.now(),
        moved: false,
        tx: s.c.x,
        ty: s.c.y,
        touch: e.pointerType !== 'mouse',
      };
      try {
        rig.setPointerCapture(e.pointerId);
      } catch {
        /* capture can fail on synthetic events */
      }
      rig.classList.add('is-grabbed');
      start();
    };
    const onMove = (e) => {
      if (e.pointerType === 'mouse' && !s.drag) {
        const r = rig.getBoundingClientRect();
        const relY = clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1);
        s.hover = {
          x: clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1),
          y: clamp(relY * 2 - 1, -1, 1),
        };
        // Update humorous anatomical X-ray zone based on vertical scan position across portrait
        const nextZone = relY < 0.34 ? 0 : relY < 0.44 ? 1 : 2;
        if (nextZone !== zoneRef.current) {
          zoneRef.current = nextZone;
          setXrayZone(nextZone);
          noteJoke('tc-xray-hover');
        }
        start();
      }
      const dr = s.drag;
      if (!dr || dr.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) > 6) dr.moved = true;
      const p = local(e);
      let tx = p.x + dr.ox;
      let ty = p.y + dr.oy;
      const restY = s.anchor.y + s.seg * ROPE_SEGMENTS + s.dc;
      if (compact || dr.touch) ty = clamp(ty, restY - 40 * s.scale, restY + 14 * s.scale);
      tx = clamp(tx, s.anchor.x - s.limitX, s.anchor.x + s.limitX);
      const reach = s.seg * ROPE_SEGMENTS + s.dc;
      const dx = tx - s.anchor.x;
      const dy = ty - s.anchor.y;
      const dist = Math.hypot(dx, dy);
      if (dist > reach) {
        tx = s.anchor.x + (dx / dist) * reach;
        ty = s.anchor.y + (dy / dist) * reach;
      }
      dr.tx = tx;
      dr.ty = Math.max(ty, s.anchor.y + s.dc * 0.4);
    };
    const release = (e, cancelled) => {
      const dr = s.drag;
      if (!dr || (e && dr.id !== e.pointerId)) return;
      s.drag = null;
      rig.classList.remove('is-grabbed');
      const c = s.c;
      const vx = clamp(c.x - c.px, -38, 38);
      const vy = clamp(c.y - c.py, -38, 38);
      c.px = c.x - vx;
      c.py = c.y - vy;
      const quick = performance.now() - dr.at < 450;
      if (!cancelled && !dr.moved && quick) tapSlabRef.current(dr.nx, dr.ny);
      else if (dr.moved) sound.flap();
      start();
    };
    const onUp = (e) => release(e, false);
    const onCancel = (e) => release(e, true);
    const onLeave = (e) => {
      if (e.pointerType === 'mouse') {
        s.hover = null;
        start();
      }
    };

    rig.addEventListener('pointerdown', onDown);
    rig.addEventListener('pointermove', onMove);
    rig.addEventListener('pointerup', onUp);
    rig.addEventListener('pointercancel', onCancel);
    rig.addEventListener('lostpointercapture', onCancel);
    rig.addEventListener('pointerleave', onLeave);
    const onMq = () => {
      layout();
      start();
    };
    coarseMq.addEventListener('change', onMq);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      offScroll?.();
      coarseMq.removeEventListener('change', onMq);
      rig.removeEventListener('pointerdown', onDown);
      rig.removeEventListener('pointermove', onMove);
      rig.removeEventListener('pointerup', onUp);
      rig.removeEventListener('pointercancel', onCancel);
      rig.removeEventListener('lostpointercapture', onCancel);
      rig.removeEventListener('pointerleave', onLeave);
      wake.current = () => {};
      sim.current = null;
    };
  }, []);

  useEffect(() => {
    wake.current();
  }, [wind, uvMode]);

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      nudge(e.key === 'ArrowLeft' ? -1 : 1);
    }
  };

  const hp = momoCount >= 5 ? 999 : 120 + momoCount * 40;
  const momoDmg = 100 + momoCount * 50;
  const yapDmg = chiyaCount >= 3 ? 999 : 203 + chiyaCount * 110;
  const [gradeTitle, gradeNum] = GRADES[gradeIdx];
  const dock = DOCK_LABELS[lang] || DOCK_LABELS.en;
  const windText = wind == null ? null : wind >= 2 ? t('wind', { n: localDigits(Math.round(wind), lang) }) : t('windCalm');

  return (
    <div className={`tc ${flipped ? 'is-flipped' : ''} ${uvMode ? 'is-uv' : ''}`}>
      <div ref={stageRef} className="tc-stage">
        {active?.id === 'dashain' && <Kite />}
        <svg className="tc-lanyard" aria-hidden="true">
          <defs>
            <path id={ropeId} ref={edgeRef} d="M0 0" />
          </defs>
          <circle ref={pegRef} className="tc-peg" cx="0" cy="0" r="7" />
          <path ref={strapRef} className="tc-strap" d="M0 0" />
          <text className="tc-strap-print" dy="0.34em">
            <textPath href={`#${ropeId}`} startOffset="4">
              SUV-1478 · SUVMITH AIR · KANYA (VIRGO) · SUV-1478 · SUVMITH AIR
            </textPath>
          </text>
          <g ref={clipRef} className="tc-clip">
            <rect x="-7" y="-26" width="14" height="12" rx="3" className="tc-clip-crimp" />
            <path d="M-4 -14v8a4 4 0 0 0 8 0v-8" className="tc-clip-hook" />
            <circle cx="0" cy="0" r="6.5" className="tc-clip-ring" />
          </g>
        </svg>

        {bursts.length > 0 && (
          <div className="tc-burst-layer" aria-hidden="true">
            {bursts.map((b) => (
              <span
                key={b.id}
                className="tc-burst-item"
                style={{ '--dx': `${b.dx}px`, '--dy': `${b.dy}px`, '--rot': `${b.rot}deg` }}
              >
                {b.emoji}
              </span>
            ))}
          </div>
        )}

        <div ref={rigRef} className="tc-rig" role="group" aria-roledescription="trading card" aria-label={t('cardAria')}>
          <div ref={tiltRef} className="tc-tilt">
            <div className="tc-flipper">
              <div className="tc-slab tc-slab-front" aria-hidden={flipped || undefined}>
                <span className="tc-hole" aria-hidden="true" />
                <div className="tc-label">
                  <div className="tc-label-main">
                    <b className="tc-label-co">SSG</b>
                    <span className="tc-label-name">{t('slabName')}</span>
                    <span>{localDigits(t('slabLine'), lang)}</span>
                    <span>{localDigits(t('slabType'), lang)}</span>
                  </div>
                  <div className={`tc-label-grade ${gradeIdx > 0 ? 'is-mythic' : ''}`} title="Tap to cycle grade">
                    <span>{gradeIdx === 0 ? t('grade') : gradeTitle}</span>
                    <b>{gradeNum === '∞' ? '∞' : localDigits(gradeNum, lang)}</b>
                  </div>
                  {fest && (
                    <span className={`tc-sticker tc-sticker-${active.id}`}>
                      {localDigits(t('print', { name: fest.name }), lang)}
                    </span>
                  )}
                </div>
                <div className="tc-well">
                  <Front
                    t={t}
                    lang={lang}
                    hp={hp}
                    yapDmg={yapDmg}
                    momoDmg={momoDmg}
                    xrayZone={xrayZone}
                    uvMode={uvMode}
                  />
                </div>
                <span className="tc-slab-shine" aria-hidden="true" />
              </div>

              <div className="tc-slab tc-slab-back" aria-hidden={!flipped || undefined}>
                <span className="tc-hole" aria-hidden="true" />
                <div className="tc-label tc-label-back" aria-hidden="true">
                  <span className="tc-seal">SSG</span>
                  <svg className="tc-barcode" viewBox={`0 0 ${BARCODE.w} 10`} preserveAspectRatio="none">
                    <path d={BARCODE.d} />
                  </svg>
                  <span className="tc-label-cert">
                    {t('cert')} {localDigits('2504 2003 1478', lang)}
                  </span>
                </div>
                <div className="tc-well">
                  <Back t={t} lang={lang} qrIndex={qrIndex} uvMode={uvMode} />
                </div>
                <span className="tc-slab-shine" aria-hidden="true" />
              </div>
            </div>
          </div>
          <button
            type="button"
            className="tc-hit"
            aria-label={flipped ? t('flipToFront') : t('flipToBack')}
            onClick={(e) => {
              if (e.detail === 0 || reducedMotion()) flip();
            }}
            onKeyDown={onKeyDown}
          />
        </div>
      </div>

      {/* Interactive Collector Dock: Flip, UV X-Ray, Feed Momo, Sip Chiya */}
      <div className="tc-dock" role="group" aria-label="ID Card gadgets">
        <button type="button" className="tc-dock-btn" onClick={flip}>
          <ArrowsClockwiseIcon size={14} weight="bold" aria-hidden="true" />
          <span>{dock.flip}</span>
        </button>
        <button type="button" className="tc-dock-btn" aria-pressed={uvMode} onClick={toggleUv}>
          <ScanIcon size={14} weight="bold" aria-hidden="true" />
          <span>{dock.uv}</span>
        </button>
        <button type="button" className="tc-dock-btn" onClick={feedMomo}>
          <span aria-hidden="true">🥟</span>
          <span>
            {dock.momo}
            {momoCount > 0 ? ` (${localDigits(momoCount, lang)})` : ''}
          </span>
        </button>
        <button type="button" className="tc-dock-btn" onClick={sipChiya}>
          <SparkleIcon size={14} weight="fill" aria-hidden="true" />
          <span>
            {dock.chiya}
            {chiyaCount > 0 ? ` (${localDigits(chiyaCount, lang)})` : ''}
          </span>
        </button>
      </div>

      <div className="tc-caption">
        <p className="tc-hint">
          <span className="tc-hint-pointer">{coarse ? t('hintTouch') : t('hintDrag')}</span>
          <span className="tc-hint-keys">{t('hintKeys')}</span>
        </p>
        {windText && (
          <p className="tc-wind">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="tc-sock">
              <path d="M3 4v17" />
              <path d="M3 5l16 2.5v5L3 14z" />
              <path d="M8 5.8v7.4M13 6.6v5.8" />
            </svg>
            {windText}
          </p>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
