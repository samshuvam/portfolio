import { createElement, Fragment, useEffect, useRef, useState } from 'react';
import {
  BriefcaseIcon,
  ChatCircleDotsIcon,
  DownloadSimpleIcon,
  GraduationCapIcon,
  HandWavingIcon,
  HeartIcon,
  HouseIcon,
  MapPinIcon,
  PlantIcon,
  SparkleIcon,
  TranslateIcon,
} from '@phosphor-icons/react';
import { Term } from '../ui/Term';
import Yap from '../ui/Yap';
import { MdxArrow, MdxCharText } from '../ui/MdxButton';
import TradingCard from './TradingCard';
import { FrozenStatement } from '../fx/WinterAtmosphere';
import { countUp } from '../work/countUp';
import { profile, stats } from '../../data/profile';
import { gsap, ScrollTrigger, SplitText, reducedMotion, scrollToTarget } from '../../lib/motion';
import { sound } from '../../lib/sound';
import { daysBetween, useNow, useWorld, worldNow } from '../../lib/world';
import { useWeather } from '../../lib/weather';
import { useT, useLang, useLocalize, localDigits, rich } from '../../i18n';
import core from '../../i18n/ui/core';
import dict from '../../i18n/ui/about';
import overlay from '../../i18n/content/profile';
import miscOverlay from '../../i18n/content/misc';
import festivalOverlay from '../../i18n/content/festivals';
import './about.css';

// 25 April 2003, midnight in Nepal (UTC+5:45).
const BORN_MS = Date.UTC(2003, 3, 24, 18, 15);
const YEAR_MS = 365.2425 * 86400000;
const ageNow = () => (worldNow().getTime() - BORN_MS) / YEAR_MS;

const clockFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kathmandu',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/* ---- Reel 00:00-00:05 Kinetic Chat Hook + MDX Orbiting Capability Cloud ---- */

const CHAT_PROMPTS = [
  {
    id: 'world4d',
    q: {
      en: 'What is your 2027 research focus?',
      ne: '२०२७ को अनुसन्धान लक्ष्य के हो?',
      mai: '२०२७ क शोध लक्ष्य की अछि?',
    },
    a: {
      en: '4D Spatiotemporal World-Action Models + VLM failure verification for unstructured autonomy & urban air mobility — plus continual Bio-Memory.',
      ne: '४डी वर्ल्ड-एक्सन मोडेल, VLM त्रुटि पहिचान र बायो-मेमोरी — २०२७ MPhil / स्नातकोत्तर अनुसन्धान।',
      mai: '४डी वर्ल्ड-एक्शन मॉडल, VLM त्रुटि जाँच आ बायो-मेमोरी — २०२७ MPhil / शोध लक्ष्य।',
    },
  },
  {
    id: 'memory',
    q: {
      en: 'Why build bio-memory?',
      ne: 'बायो-मेमोरी किन बनाएको?',
      mai: 'बायो-मेमोरी किएक बनाओल?',
    },
    a: {
      en: 'Because retraining an LLM every week is amnesia with a GPU bill. Ebbinghaus decay + LoRA sleep consolidation remembers like a human.',
      ne: 'किनभने हरेक हप्ता LLM लाई पुन: तालिम दिनु महँगो बिर्सने बानी मात्र हो। एबिङहाउस वक्र र निद्रा LoRA ले मान्छेझैँ सम्झन्छ।',
      mai: 'किएक तँ हर सप्ताह LLM केँ पुनः सिखाओल महग बिसरबाक आदति छी। एबिंगहाउस वक्र आ नीन LoRA लोक जकाँ मोन रखैत अछि।',
    },
  },
  {
    id: 'flight',
    q: {
      en: 'Cricket, Marvel, or Aviation?',
      ne: 'क्रिकेट, मार्भल कि उड्डयन?',
      mai: 'क्रिकेट, मार्वल कि उड्डयन?',
    },
    a: {
      en: 'All three — type "cricket", "jarvis", or "strange" anywhere on this page and see what happens. (Kamar-Taj is literally in Kathmandu.)',
      ne: 'तीनैवटा — यस पेजमा "cricket", "jarvis" वा "strange" टाइप गरेर हेर्नुहोस्!',
      mai: 'तीनू — एहि पेज पर "cricket", "jarvis" वा "strange" टाइप कऽ देखू!',
    },
  },
];

const ORBIT_PILLS = [
  { label: '4D World-Action', target: '#world-model', angle: 0, radius: 112 },
  { label: 'IEEE ICAII 2026', target: '#papers', angle: 60, radius: 120 },
  { label: '+203% Maxtok RAG', target: '#work', angle: 120, radius: 108 },
  { label: 'Elser Symbolic', target: '#work', angle: 180, radius: 116 },
  { label: '94.2% Bio-Memory', target: '#papers', angle: 240, radius: 122 },
  { label: 'Nepal Unseen Archive', target: '#home', angle: 300, radius: 110 },
];

function ReelDialogueAndOrbit({ lang }) {
  const [activePrompt, setActivePrompt] = useState(0);
  const [typing, setTyping] = useState(false);

  const selectPrompt = (idx) => {
    if (idx === activePrompt && !typing) return;
    sound.click();
    setTyping(true);
    setActivePrompt(idx);
    window.setTimeout(() => {
      setTyping(false);
    }, 340);
  };

  const item = CHAT_PROMPTS[activePrompt];

  return (
    <div className="ab-reel-strip" data-portal-reveal="">
      {/* Left: Reel 00:00-00:05 Kinetic Chat Dialogue Hook */}
      <div className="ab-reel-chat">
        <div className="ab-reel-chat-head">
          <span className="ab-reel-chat-status">
            <i aria-hidden="true" />
            <ChatCircleDotsIcon size={15} weight="fill" aria-hidden="true" />
            <span>CABIN INTERCOM · 121.5 MHz</span>
          </span>
          <span className="ab-reel-chat-tag">LIVE RELAY</span>
        </div>

        <div className="ab-reel-messages" aria-live="polite">
          <div className="ab-msg ab-msg-in" key={`q-${item.id}`}>
            <span className="ab-msg-sender">PASSENGER</span>
            <p>{item.q[lang] || item.q.en}</p>
          </div>

          <div className={`ab-msg ab-msg-out ${typing ? 'is-typing' : 'is-ready'}`} key={`a-${item.id}-${typing}`}>
            <span className="ab-msg-sender">CAPT. SHUVAM · SUV-1478</span>
            {typing ? (
              <div className="ab-typing-dots" aria-label="Typing reply">
                <i />
                <i />
                <i />
              </div>
            ) : (
              <p>{item.a[lang] || item.a.en}</p>
            )}
          </div>
        </div>

        <div className="ab-reel-prompts" role="group" aria-label="Ask a quick question">
          {CHAT_PROMPTS.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              data-btn-hover=""
              aria-pressed={idx === activePrompt}
              className={`ab-prompt-chip mdx-hover-target ${idx === activePrompt ? 'is-active' : ''}`}
              onClick={() => selectPrompt(idx)}
            >
              <MdxCharText text={p.q[lang] || p.q.en} stepMs={9} />
            </button>
          ))}
        </div>
      </div>

      {/* Right: MDX Floating Orbiting Capability Cloud */}
      <div className="ab-mdx-orbit">
        <div className="ab-orbit-rings" aria-hidden="true">
          <span className="ab-orbit-ring ab-orbit-ring-1" />
          <span className="ab-orbit-ring ab-orbit-ring-2" />
        </div>
        <div className="ab-orbit-core">
          <span className="ab-orbit-call">SUV-1478</span>
          <b>CORE STACK</b>
        </div>
        <div className="ab-orbit-cloud">
          {ORBIT_PILLS.map((pill, i) => (
            <button
              key={pill.label}
              type="button"
              data-btn-hover=""
              style={{ '--i': i, '--total': ORBIT_PILLS.length }}
              className="ab-orbit-pill mdx-hover-target"
              onClick={() => {
                sound.click();
                scrollToTarget(pill.target);
              }}
            >
              <span className="ab-orbit-dot" aria-hidden="true" />
              <MdxCharText text={pill.label} stepMs={9} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---- Manifesto pills: tiny animated drawings inside the sentence ---- */

function PillJanaki() {
  return (
    <svg viewBox="0 0 80 36" className="pill-svg">
      <circle cx="58" cy="15" r="7" className="pill-sun" />
      <path d="M8 31h64M14 31V20h52v11M22 20v-5h36v5M34 15V9a6 6 0 0 1 12 0v6M18 20v-3a3 3 0 0 1 6 0v3M56 20v-3a3 3 0 0 1 6 0v3M40 3v3" className="pill-stroke" />
      <path d="M26 31v-5a3 3 0 0 1 6 0v5M37 31v-6a3 3 0 0 1 6 0v6M48 31v-5a3 3 0 0 1 6 0v5" className="pill-stroke" />
    </svg>
  );
}

function PillMemory() {
  return (
    <svg viewBox="0 0 80 36" className="pill-svg">
      <path d="M6 7C14 22 20 26 28 27L28 9C38 22 46 24 54 24L54 12C62 21 70 22 76 22" className="pill-stroke pill-draw" />
      <circle cx="28" cy="9" r="2.6" className="pill-dot" />
      <circle cx="54" cy="12" r="2.6" className="pill-dot" />
    </svg>
  );
}

function PillAir() {
  return (
    <svg viewBox="0 0 80 36" className="pill-svg">
      <path d="M4 28C24 26 40 16 76 8" className="pill-stroke pill-dash" />
      <path d="M4 12C26 14 50 22 76 26" className="pill-stroke pill-dash pill-faint" />
      <g className="pill-plane">
        <path d="M0 0l10 3-10 3 2-3z" className="pill-fill" />
      </g>
    </svg>
  );
}

function PillTrust() {
  return (
    <svg viewBox="0 0 80 36" className="pill-svg">
      <path d="M40 5l12 5v8c0 7-5 11-12 14-7-3-12-7-12-14v-8z" className="pill-stroke" />
      <path d="M34 18l4 4 8-9" className="pill-stroke pill-tick" />
      <path d="M8 18h14M58 18h14" className="pill-stroke pill-dash pill-faint" />
    </svg>
  );
}

function Pill({ children }) {
  return (
    <span className="pill-img" aria-hidden="true">
      {children}
    </span>
  );
}

function wordsOf(text, nodes) {
  const out = [];
  String(text)
    .split(/(\{\w+\})/g)
    .forEach((part, i) => {
      if (/^\{\w+\}$/.test(part)) {
        const node = nodes[part.slice(1, -1)];
        if (node) out.push(createElement('span', { key: `n${i}`, className: 'mw' }, node));
        return;
      }
      part.split(/(\s+)/).forEach((w, j) => {
        if (!w) return;
        if (/^\s+$/.test(w)) out.push(createElement(Fragment, { key: `s${i}-${j}` }, ' '));
        else out.push(createElement('span', { key: `w${i}-${j}`, className: 'mw' }, w));
      });
    });
  return out;
}

/* ---- Live strip: Nepal time, weather, best guess, festival ---- */

function LiveStrip({ t, lang }) {
  const now = useNow();
  const world = useWorld();
  const weather = useWeather();
  const locMisc = useLocalize(miscOverlay);
  const locFest = useLocalize(festivalOverlay);
  const doing = locMisc(world.doing, `doing.${world.doingId}`);
  const active = world.festivals?.active;
  const fest = active ? locFest(active, active.id) : null;
  const skyKey = weather ? `sky${weather.kind[0].toUpperCase()}${weather.kind.slice(1)}` : null;
  const night = !world.isDaylight;

  return (
    <div className="ab-live" role="group" aria-label={t('live')}>
      <p className="ab-live-top">
        <span className="ab-live-badge">
          <span className="ab-live-dot" aria-hidden="true" />
          {t('live')}
        </span>
        <span className="ab-live-clock">
          <span className="sr-only">{t('nptLabel')}: </span>
          <time dateTime={now.toISOString()}>{localDigits(clockFmt.format(now), lang)}</time>
          <small aria-hidden="true">NPT</small>
        </span>
        {weather && (
          <span className="ab-live-weather">
            <span className={`ab-live-sky ${night ? 'is-night' : ''}`} aria-hidden="true" />
            {localDigits(t('weather', { temp: weather.temp, sky: t(skyKey) }), lang)}
          </span>
        )}
        {fest && (
          <span className={`ab-live-fest ab-live-fest-${active.id}`}>
            {localDigits(
              t('festDay', {
                name: fest.name,
                n: daysBetween(active.start, world.npt.iso) + 1,
                total: daysBetween(active.start, active.end) + 1,
              }),
              lang,
            )}
          </span>
        )}
      </p>
      <p className="ab-live-doing">
        <span className="ab-live-label">{t('guess')}</span> {doing}.
      </p>
      <AgeTicker t={t} lang={lang} />
    </div>
  );
}

function AgeTicker({ t, lang }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let timer = 0;
    const write = () => {
      el.textContent = localDigits(ageNow().toFixed(8), lang);
    };
    write();
    if (reducedMotion()) return undefined;
    const io = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      timer = 0;
      if (entry.isIntersecting) timer = setInterval(() => !document.hidden && write(), 90);
    });
    io.observe(el);
    return () => {
      clearInterval(timer);
      io.disconnect();
    };
  }, [lang]);
  return (
    <p className="ab-age">
      <span className="ab-live-label">{t('ageLabel')}</span>
      <span className="ab-age-num" ref={ref} aria-hidden="true">
        {localDigits(ageNow().toFixed(8), lang)}
      </span>
      <span className="sr-only">{localDigits(Math.floor(ageNow()), lang)}</span>
      <span className="ab-age-unit">
        {t('ageUnit')}. {t('warranty')}
      </span>
    </p>
  );
}

/* ---- Stats with small live figures ---- */

function StatFigure({ index }) {
  if (index === 0)
    return (
      <svg viewBox="0 0 120 56" className="ab-fig" aria-hidden="true">
        {[0, 1].map((i) => (
          <g key={i} className="ab-fig-paper" style={{ '--d': `${i * 0.15}s` }}>
            <rect x={14 + i * 46} y={6 + i * 4} width="38" height="46" rx="4" className="ab-fig-box" />
            <path d={`M${21 + i * 46} ${18 + i * 4}h24M${21 + i * 46} ${26 + i * 4}h18M${21 + i * 46} ${34 + i * 4}h22`} className="ab-fig-line" />
            <circle cx={44 + i * 46} cy={44 + i * 4} r="5" className="ab-fig-seal" />
          </g>
        ))}
      </svg>
    );
  if (index === 1)
    return (
      <svg viewBox="0 0 120 56" className="ab-fig" aria-hidden="true">
        <path d="M8 50h104" className="ab-fig-line" />
        <rect x="18" y="35" width="30" height="15" rx="3" className="ab-fig-box ab-fig-grow" />
        <rect x="68" y="6" width="30" height="44" rx="3" className="ab-fig-fill ab-fig-grow" style={{ '--d': '0.15s' }} />
      </svg>
    );
  if (index === 2)
    return (
      <svg viewBox="0 0 120 56" className="ab-fig" aria-hidden="true">
        <circle cx="60" cy="28" r="22" className="ab-fig-track" />
        <circle cx="60" cy="28" r="22" pathLength="100" className="ab-fig-ring" style={{ '--v': 86.1 }} transform="rotate(-90 60 28)" />
        <text x="60" y="32" textAnchor="middle" className="ab-fig-text">
          /10
        </text>
      </svg>
    );
  return (
    <svg viewBox="0 0 120 56" className="ab-fig" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={8 + i * 12} y={36 - i * 3.4} width="9" height={14 + i * 3.4} rx="2" className={i < 7 ? 'ab-fig-fill ab-fig-grow' : i === 7 ? 'ab-fig-half ab-fig-grow' : 'ab-fig-box'} style={{ '--d': `${i * 0.05}s` }} />
      ))}
    </svg>
  );
}

/* ---- How I work: four flight phases ---- */

function PhaseIcon({ i }) {
  if (i === 0)
    return (
      <svg viewBox="0 0 48 48" className="ab-phase-icon" aria-hidden="true">
        <rect x="10" y="6" width="28" height="36" rx="4" className="ab-pi-box" />
        {[0, 1, 2].map((k) => (
          <g key={k}>
            <path d={`M16 ${17 + k * 9}l3 3 5-6`} className="ab-pi-accent ab-pi-tick" style={{ '--d': `${k * 0.35}s` }} />
            <path d={`M28 ${17 + k * 9}h5`} className="ab-pi-line" />
          </g>
        ))}
      </svg>
    );
  if (i === 1)
    return (
      <svg viewBox="0 0 48 48" className="ab-phase-icon" aria-hidden="true">
        <circle cx="24" cy="26" r="17" className="ab-pi-box" />
        <path d="M11 26a13 13 0 0 1 26 0" className="ab-pi-line" />
        <g className="ab-pi-needle">
          <path d="M24 26L33 18" className="ab-pi-accent" />
        </g>
        <circle cx="24" cy="26" r="2.6" className="ab-pi-dot" />
      </svg>
    );
  if (i === 2)
    return (
      <svg viewBox="0 0 48 48" className="ab-phase-icon" aria-hidden="true">
        <path d="M14 16h20a8 8 0 0 1 0 16H14a8 8 0 0 1 0-16z" className="ab-pi-line ab-pi-dashed" />
        <circle r="3" className="ab-pi-dot ab-pi-hold" />
      </svg>
    );
  return (
    <svg viewBox="0 0 48 48" className="ab-phase-icon" aria-hidden="true">
      <path d="M6 40h36" className="ab-pi-line" />
      <path d="M10 40h4M20 40h4M30 40h4" className="ab-pi-accent" />
      <g className="ab-pi-land">
        <path d="M8 12l12 4-12 4 3-4z" className="ab-pi-fill" />
      </g>
    </svg>
  );
}

export default function About() {
  const tc = useT(core);
  const t = useT(dict);
  const lang = useLang();
  const loc = useLocalize(overlay);
  const person = loc(profile, 'profile');
  const localizedStats = loc(stats, 'stats');
  const root = useRef(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([entry]) => el.classList.toggle('is-live', entry.isIntersecting), { rootMargin: '120px' });
    io.observe(el);

    const splits = [];
    const ctx = gsap.context(() => {
      if (reducedMotion()) return;
      el.querySelectorAll('[data-split]').forEach((h) => {
        const split = SplitText.create(h, { type: 'words', mask: 'words' });
        splits.push(split);
        gsap.from(split.words, {
          yPercent: 110,
          duration: 0.7,
          ease: 'power4.out',
          stagger: 0.05,
          scrollTrigger: { trigger: h, start: 'top 88%', once: true },
        });
      });
      const words = gsap.utils.toArray('.manifesto .mw');
      gsap.from(words, {
        y: '0.42em',
        opacity: 0,
        rotate: 2,
        duration: 0.55,
        ease: 'power3.out',
        stagger: { each: Math.min(0.02, 0.32 / Math.max(1, words.length)) },
        scrollTrigger: { trigger: '.manifesto', start: 'top 86%', once: true },
      });
      gsap.from('.manifesto .pill-img', {
        scale: 0.2,
        rotate: -14,
        duration: 0.7,
        ease: 'back.out(2.2)',
        stagger: 0.08,
        delay: 0.15,
        scrollTrigger: { trigger: '.manifesto', start: 'top 86%', once: true },
      });
      gsap.from('.ab-kicker', { x: -20, opacity: 0, duration: 0.6, scrollTrigger: { trigger: '.ab-kicker', start: 'top 92%', once: true } });

      gsap.from('.ab-card-col', { y: 50, opacity: 0, duration: 0.8, scrollTrigger: { trigger: '.ab-grid', start: 'top 82%', once: true } });
      gsap.from('.about-copy > :not(.waypoint-beacon)', {
        y: 26,
        opacity: 0,
        duration: 0.6,
        stagger: 0.06,
        scrollTrigger: { trigger: '.about-copy', start: 'top 82%', once: true },
      });
      gsap.from('.ab-fact', {
        y: 18,
        opacity: 0,
        duration: 0.5,
        stagger: 0.04,
        scrollTrigger: { trigger: '.ab-facts', start: 'top 88%', once: true },
      });

      ScrollTrigger.create({
        trigger: '.ab-stats',
        start: 'top 85%',
        once: true,
        onEnter: () => {
          el.querySelector('.ab-stats')?.classList.add('is-in');
          el.querySelectorAll('.ab-stat-value [data-count]').forEach((n, i) => countUp(n, n.dataset.count, lang, { delay: i * 0.08 }));
        },
      });
      gsap.from('.ab-stat', { y: 40, opacity: 0, duration: 0.7, stagger: 0.08, scrollTrigger: { trigger: '.ab-stats', start: 'top 85%', once: true } });

      const route = el.querySelector('.ab-route-path');
      const plane = el.querySelector('.ab-route-plane');
      if (route && plane) {
        const len = route.getTotalLength();
        gsap.set(route, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(route, {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: '.ab-how',
            start: 'top 75%',
            end: 'bottom 60%',
            scrub: 0.6,
            onUpdate: (self) => {
              const box = route.ownerSVGElement.getBoundingClientRect();
              const sx = box.width / 1000;
              const sy = box.height / 120;
              const p = route.getPointAtLength(len * self.progress);
              const q = route.getPointAtLength(Math.min(len, len * self.progress + 2));
              const a = (Math.atan2((q.y - p.y) * sy, (q.x - p.x) * sx) * 180) / Math.PI;
              gsap.set(plane, { x: p.x * sx, y: p.y * sy, rotate: a });
            },
          },
        });
      }
      gsap.from('.ab-step', { y: 36, opacity: 0, duration: 0.65, stagger: 0.1, scrollTrigger: { trigger: '.ab-steps', start: 'top 84%', once: true } });
    }, root);

    return () => {
      io.disconnect();
      ctx.revert();
      splits.forEach((split) => split.revert());
    };
  }, [lang]);

  const bs = localDigits(lang === 'en' ? '12 Baisakh 2060' : '१२ बैशाख २०६०', lang);
  const janakpur = <Term id="janakpur">{tc('about.janakpur')}</Term>;

  const facts = [
    { k: 'born', icon: MapPinIcon, label: t('fBorn'), value: rich(localDigits(t('fBornValue'), lang), { janakpur, bs: <span className="font-deva">{bs}</span> }) },
    { k: 'grew', icon: PlantIcon, label: t('fGrew'), value: localDigits(t('fGrewValue'), lang) },
    { k: 'studied', icon: GraduationCapIcon, label: t('fStudied'), value: localDigits(t('fStudiedValue'), lang) },
    { k: 'home', icon: HouseIcon, label: tc('about.home'), value: person.home },
    {
      k: 'speaks',
      icon: TranslateIcon,
      label: tc('about.speaks'),
      value: (
        <>
          {rich(tc('about.speaksValue'), { maithili: <Term id="maithili">{tc('about.maithili')}</Term> })}
          <span className="ab-fact-extra">{localDigits(t('fSpeaksExtra'), lang)}</span>
        </>
      ),
    },
    { k: 'now', icon: BriefcaseIcon, label: tc('about.now'), value: person.current },
    { k: 'rashi', icon: SparkleIcon, label: t('fRashi'), value: tc('about.rashi'), href: '#kanya' },
    { k: 'into', icon: HeartIcon, label: t('fInto'), value: t('fIntoValue'), wide: true },
  ];

  const phases = ['ph1', 'ph2', 'ph3', 'ph4'];

  return (
    <section id="about" ref={root} className="section about" aria-labelledby="about-title">
      <div className="wrap">
        <p className="ab-kicker t-label">
          <span aria-hidden="true">01</span> {t('kicker')}
        </p>
        <FrozenStatement label="02°C LALITPUR FROST · GLIDE CURSOR TO THAW">
          <p className="manifesto">
            {wordsOf(tc('about.manifesto'), {
              p1: (
                <Pill>
                  <PillJanaki />
                </Pill>
              ),
              janakpur,
              sita: <Term id="sita">{tc('about.sita')}</Term>,
              p2: (
                <Pill>
                  <PillMemory />
                </Pill>
              ),
              p3: (
                <Pill>
                  <PillAir />
                </Pill>
              ),
              p4: (
                <Pill>
                  <PillTrust />
                </Pill>
              ),
            })}
          </p>
        </FrozenStatement>

        {/* Instagram Reel 00:00-00:05 Kinetic Chat Hook + MDX Orbiting Capability Cloud */}
        <ReelDialogueAndOrbit lang={lang} />

        <div className="ab-grid">
          <div className="ab-card-col">
            <TradingCard />
          </div>

          <div className="about-copy">
            <h2 id="about-title" className="t-title ab-title" data-split key={lang}>
              {tc('about.hi')} <span className="light">{tc('about.hiLight')}</span>
            </h2>
            <p className="t-lede ab-lede">
              {rich(tc('about.lede'), {
                llms: <Term id="llm">{tc('about.llms')}</Term>,
                traj: <Term id="4d-trajectory">{tc('about.traj')}</Term>,
                evtol: <Term id="evtol">eVTOL</Term>,
                erp: <Term id="erp">ERP</Term>,
              })}
            </p>
            <Yap>{tc('about.yap')}</Yap>

            <LiveStrip t={t} lang={lang} />

            <dl className="ab-facts">
              {facts.map(({ k, icon: Icon, label, value, wide, href }) => (
                <div key={k} className={`ab-fact ${wide ? 'is-wide' : ''}`}>
                  <dt>
                    <Icon size={15} weight="duotone" aria-hidden="true" />
                    {label}
                  </dt>
                  <dd>
                    {href ? (
                      <a
                        href={href}
                        className="ab-fact-link"
                        onClick={(e) => {
                          e.preventDefault();
                          scrollToTarget(href);
                        }}
                      >
                        {value}
                      </a>
                    ) : (
                      value
                    )}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="ab-actions">
              <a
                data-btn-hover=""
                className="btn btn-accent mdx-hover-target"
                href={profile.cv}
                target="_blank"
                rel="noopener noreferrer"
              >
                <DownloadSimpleIcon size={18} weight="bold" aria-hidden="true" />
                <MdxCharText text={tc('about.cv')} />
                <MdxArrow size={17} />
              </a>
              <a
                data-btn-hover=""
                className="btn btn-ghost mdx-hover-target"
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToTarget('#contact');
                }}
              >
                <HandWavingIcon size={18} weight="duotone" aria-hidden="true" />
                <MdxCharText text={t('sayHi')} />
              </a>
            </div>
          </div>
        </div>

        <div className="ab-stats-wrap">
          <h3 className="ab-sub" data-split key={lang}>
            {t('statsTitle')}
          </h3>
          <ul className="ab-stats">
            {localizedStats.map((s, i) => (
              <li key={stats[i].label} className="ab-stat">
                <StatFigure index={i} />
                <p className="ab-stat-value">
                  {s.term ? (
                    <Term id={s.term}>
                      <span data-count={s.value} key={`${lang}-${s.value}`}>
                        {localDigits(s.value, lang)}
                      </span>
                    </Term>
                  ) : (
                    <span data-count={s.value} key={`${lang}-${s.value}`}>
                      {localDigits(s.value, lang)}
                    </span>
                  )}
                </p>
                <p className="ab-stat-label">{s.label}</p>
                <p className="ab-stat-detail">{localDigits(s.detail, lang)}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="ab-how">
          <div className="ab-how-head">
            <h3 className="ab-sub" data-split key={lang}>
              {tc('about.howTitle')}
            </h3>
            <p className="ab-how-lede">{t('howLede')}</p>
          </div>
          <div className="ab-route" aria-hidden="true">
            <svg viewBox="0 0 1000 120" preserveAspectRatio="none">
              <path d="M10 100C160 100 200 30 330 30S520 90 660 70 860 10 990 20" className="ab-route-base" />
              <path d="M10 100C160 100 200 30 330 30S520 90 660 70 860 10 990 20" className="ab-route-path" />
            </svg>
            <span className="ab-route-plane">
              <svg viewBox="-12 -8 24 16">
                <path d="M-11 -6l21 6-21 6 4-6z" />
              </svg>
            </span>
          </div>
          <ol className="ab-steps">
            {phases.map((ph, i) => (
              <li key={ph} className="ab-step">
                <div className="ab-step-top">
                  <span className="ab-step-index" aria-hidden="true">
                    {['क', 'ख', 'ग', 'घ'][i]}
                  </span>
                  <PhaseIcon i={i} />
                </div>
                <p className="ab-step-phase">
                  {localDigits(t('phase', { n: i + 1 }), lang)} · {t(ph)}
                </p>
                <p className="ab-step-verb">{tc(`about.step${i + 1}v`)}</p>
                <p className="ab-step-text">{tc(`about.step${i + 1}t`)}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
