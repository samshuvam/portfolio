import { useEffect, useMemo, useRef, useState } from 'react';
import { FlameIcon, SparkleIcon, SunHorizonIcon, WindIcon } from '@phosphor-icons/react';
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
    kicker: 'PARVA · LIVING NEPAL CALENDAR 2083 BS',
    titleA: 'Festivals of',
    titleB: 'home & sky.',
    lede: 'In Janakpur and Lalitpur, the year is measured by kites on the roof, clay diyos on the steps, and offerings to the sun in the pond. Explore all three interactive pavilions live.',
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
    kicker: 'पर्व · जीवित नेपाली पात्रो २०८३ बि.सं.',
    titleA: 'घर र आकाशका',
    titleB: 'पर्वहरू।',
    lede: 'जनकपुर र ललितपुरमा वर्षको मापन छतको चङ्गा, खुड्किलाको दियो र पोखरीको अर्घ्यले गरिन्छ। तीनवटै पर्व प्रत्यक्ष अनुभव गर्नुहोस्।',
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
    kicker: 'पाबनि · जीवित नेपाली पतरा २०८३ वि.सं.',
    titleA: 'गाम आ आकाशक',
    titleB: 'पाबनि सभ।',
    lede: 'जनकपुर आ ललितपुर मे बरखक गिनती छत परक गुड्डी, सीढ़ी परक दीया आ पोखरिक अर्घ्य सँ होइत अछि। तीनू पाबनि प्रत्यक्ष अनुभव करू।',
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
    const activeId = world.festivals?.active?.id;
    if (activeId === 'dashain' || activeId === 'tihar' || activeId === 'chhath') return activeId;
    const next = world.festivals?.upcoming?.find((f) => ['dashain', 'tihar', 'chhath'].includes(f.id) && f.days >= 0);
    return next ? next.id : 'tihar';
  }, [world.festivals]);

  const [tab, setTab] = useState(initialTab);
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
          <div className="fest-tabs" role="tablist" aria-label="Nepal Festival Pavilions">
            {[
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
