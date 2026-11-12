import { useState, useRef, useEffect } from 'react';
import { gsap, reducedMotion } from '../../lib/motion';
import { useWorld } from '../../lib/world';
import { useLang, localDigits } from '../../i18n';
import { skyColors, rgbToCss } from '../hero/sky';
import { useWeather } from '../../lib/weather';
import { sound } from '../../lib/sound';
import { MdxCharText } from '../ui/MdxButton';
import './nepal.css';

const PEAKS = [
  {
    name: 'Ganesh Himal',
    np: 'गणेश हिमाल',
    elev: '7,422 m',
    bearing: '328° NW of Lalitpur',
    origin: '18%',
    lore: {
      en: 'Named after Lord Ganesha; its sheer crystal-quartz south face glows rose-gold at sunset from rooftops across Patan and Swayambhu.',
      ne: 'भगवान गणेशको नाममा राखिएको; पाटन र स्वयम्भूका छतबाट सूर्यास्तमा यसको दक्षिणी मोहडा सुनौलो देखिन्छ।',
      mai: 'भगवान गणेशक नाम पर राखल; पाटन आ स्वयम्भूक छत सँ सूर्यास्त मे एकर दक्षिणी भाग सोनहुला देखाइत अछि।',
    },
  },
  {
    name: 'Langtang Lirung',
    np: 'लाङटाङ लिरुङ',
    elev: '7,227 m',
    bearing: '008° N of Lalitpur',
    origin: '50%',
    lore: {
      en: 'The closest 7,000-metre giant to the Kathmandu Valley (just 61 km north), towering directly above the glacial valley of Langtang and Kyanjin Gompa.',
      ne: 'काठमाडौं उपत्यकाबाट सबैभन्दा नजिक (६१ किमि उत्तर) को ७,००० मिटर अग्लो हिमाल।',
      mai: 'काठमाडौं उपत्यका सँ सभसँ लग (६१ किमि उत्तर) क ७,००० मिटर ऊँच हिमाल।',
    },
  },
  {
    name: 'Dorje Lakpa',
    np: 'दोर्जे लाक्पा',
    elev: '6,966 m',
    bearing: '034° NE of Lalitpur',
    origin: '76%',
    lore: {
      en: 'A sacred fluted snow pyramid in the Jugal Himal whose twin ridges look like folded hands above Nagarkot and Dhulikhel.',
      ne: 'जुगल हिमशृङ्खलाको पवित्र पिरामिड आकारको चुचुरो, जुन नगरकोट र धुलिखेलबाट प्रष्ट देखिन्छ।',
      mai: 'जुगल हिमशृंखलाक पवित्र पिरामिड आकारक शिखर, जे नगरकोट आ धुलिखेल सँ साफ देखाइत अछि।',
    },
  },
  {
    name: 'Gaurishankar (NPT Meridian)',
    np: 'गौरीशंकर (नेपाल समय रेखांश)',
    elev: '7,134 m',
    bearing: '078° ENE · 86°15′ E',
    origin: '90%',
    lore: {
      en: 'Sacred to both Shiva-Gauri and Sherpa Buddhism; its 86°15′ E meridian is the exact reference that gives Nepal its unique UTC+5:45 timezone!',
      ne: 'यही हिमालको ८६°१५′ पूर्वी देशान्तरको आधारमा नेपालको प्रामाणिक समय (UTC+5:45) निर्धारण गरिएको हो!',
      mai: 'एहि हिमालक ८६°१५′ पूर्वी देशान्तरक आधार पर नेपालक प्रामाणिक समय (UTC+5:45) तय कयल गेल अछि!',
    },
  },
];

export default function Panorama() {
  const world = useWorld();
  const weather = useWeather();
  const lang = useLang();
  const [selected, setSelected] = useState(1);
  const image = useRef(null);
  const root = useRef(null);

  useEffect(() => {
    const activePeak = selected === null ? null : PEAKS[selected];
    const tween = gsap.to(image.current, {
      scale: selected === null ? 1 : 1.48,
      transformOrigin: `${activePeak ? activePeak.origin : '50%'} 48%`,
      duration: reducedMotion() ? 0 : 1.6,
      ease: 'power3.inOut',
    });
    return () => tween.kill();
  }, [selected]);

  useEffect(() => {
    if (reducedMotion()) return;
    const ctx = gsap.context(
      () =>
        gsap.fromTo(
          '.panorama-image',
          { clipPath: 'inset(14% 7% 14% 7% round 32px)' },
          {
            clipPath: 'inset(0% 0% 0% 0% round 0px)',
            ease: 'none',
            scrollTrigger: { trigger: root.current, start: 'top 85%', end: 'top 15%', scrub: 1 },
          },
        ),
      root,
    );
    return () => ctx.revert();
  }, []);

  const c = skyColors(world.sun.elevation, { season: world.season, weather });
  const l = {
    en: [
      'A little closer to home.',
      'A composed view of the central Himalaya. The sky follows the sun over Lalitpur.',
      'Ganesh, Langtang, Jugal, and Gaurishankar form the northern horizon above the Kathmandu Valley.',
    ],
    ne: [
      'घरको अलि नजिक।',
      'मध्य हिमालयको कलात्मक दृश्य। आकाश ललितपुरको घामसँग बदलिन्छ।',
      'गणेश, लाङटाङ, जुगल र गौरीशंकर काठमाडौं उपत्यकाको उत्तरतिरको आकाशरेखाका अंश हुन्।',
    ],
    mai: [
      'घरक कनेक लग।',
      'मध्य हिमालयक कलात्मक दृश्य। आकाश ललितपुरक सूर्य संग बदलैत अछि।',
      'गणेश, लाङटाङ, जुगल आ गौरीशंकर काठमाडौं उपत्यकाक उत्तर दिसक आकाशरेखाक हिस्सा अछि।',
    ],
  }[lang];

  const activePeak = selected === null ? null : PEAKS[selected];

  return (
    <section
      id="himalaya"
      ref={root}
      className="nepal-panorama"
      aria-label={l[0]}
      style={{ background: `linear-gradient(${rgbToCss(c.top)},${rgbToCss(c.horizon)})` }}
    >
      <div className="wrap panorama-copy">
        <p className="t-label">NEPAL / HIMALAYAN HORIZON TELEMETRY</p>
        <h2 className="t-title">{l[0]}</h2>
        <p>{l[1]}</p>
      </div>
      <div className="panorama-image">
        <img ref={image} src="/imagery/himalaya.webp" alt={l[2]} loading="lazy" decoding="async" />
        <div className="panorama-tint" aria-hidden="true" style={{ opacity: Math.max(0, 1 - c.day) * 0.5 }} />
      </div>
      <div className="wrap panorama-controls">
        <div className="panorama-peaks">
          <button
            className="chip mdx-hover-target"
            data-btn-hover=""
            type="button"
            aria-pressed={selected === null}
            onClick={() => {
              sound.tick();
              setSelected(null);
            }}
          >
            <MdxCharText text={lang === 'en' ? 'Whole skyline' : 'पूरा आकाशरेखा'} stepMs={8} />
          </button>
          {PEAKS.map((p, i) => (
            <button
              className="chip mdx-hover-target"
              data-btn-hover=""
              type="button"
              key={p.name}
              aria-pressed={selected === i}
              onClick={() => {
                sound.tick();
                setSelected(i);
              }}
            >
              <MdxCharText text={`${lang === 'en' ? p.name : p.np} · ${localDigits(p.elev, lang)}`} stepMs={7} />
            </button>
          ))}
        </div>
        <p aria-live="polite">
          {activePeak ? (
            <>
              <b>
                {lang === 'en' ? activePeak.name : activePeak.np} ({localDigits(activePeak.elev, lang)} ·{' '}
                {localDigits(activePeak.bearing, lang)})
              </b>{' '}
              <span> — {activePeak.lore[lang] || activePeak.lore.en}</span>
            </>
          ) : (
            <>
              <b>{lang === 'en' ? 'Central Himalaya (6,966 m – 7,422 m)' : 'मध्य हिमालय'}</b> <span> / {l[2]}</span>
            </>
          )}
        </p>
      </div>
    </section>
  );
}
