import { useEffect, useRef, useState } from 'react';
import { BellRingingIcon, SparkleIcon } from '@phosphor-icons/react';
import { useLang, localDigits } from '../../i18n';
import { reducedMotion } from '../../lib/motion';
import { sound } from '../../lib/sound';

const COPY = {
  en: {
    aria: 'Interactive 3D architectural study of Janaki Mandir with separable strata. Drag to orbit, scroll or pinch to zoom.',
    hint: 'Drag to orbit · Scroll to zoom · Separate 6 architectural strata below',
    badge: '{n} architectural layers · {s} strata · {d} Deepotsav diyas',
    explodeBtn: 'Explode 6 strata',
    collapseBtn: 'Assemble strata',
    sliderLabel: 'Strata separation',
    strataList: [
      'I · Marble Plinth & Mithila Aripan',
      'II · 60-Chamber Scalloped Arcade',
      'III · Cantilevered Jharokha Gallery',
      'IV · Naqqarkhana East Torana Gate',
      'V · Sita-Rama Garbhagriha Sanctum',
      'VI · Mahagumbad, Chhatris & Gold Kalash',
    ],
    moods: [
      ['day', 'Morning marble'],
      ['deepotsav', 'Deepotsav dusk'],
      ['wire', 'Blueprint'],
    ],
    presets: [
      ['facade', 'Grand facade'],
      ['courtyard', 'Sanctum courtyard'],
      ['gate', 'Torana gate'],
      ['plan', 'Roof plan'],
    ],
    turntable: 'Turntable',
    closer: 'Closer',
    further: 'Further',
    bell: 'Ring temple bell',
    fallback: '3D needs WebGL. Switch to the facade view above to explore the markers and notes.',
  },
  ne: {
    aria: 'छुट्याउन मिल्ने ६ वास्तुकला तहसहित जानकी मन्दिरको अन्तरक्रियात्मक थ्रीडी अध्ययन। घुमाउन तान्नुहोस्।',
    hint: 'घुमाउन तान्नुहोस् · जुम गर्नुहोस् · तल ६ वास्तुकला तह छुट्याउनुहोस्',
    badge: '{n} वास्तुकला अवयव · {s} तह · {d} दीपोत्सव दियो',
    explodeBtn: '६ तह छुट्याउनुहोस्',
    collapseBtn: 'तह जोड्नुहोस्',
    sliderLabel: 'तह पृथकीकरण',
    strataList: [
      '१ · संगमरमर जग र मिथिला अरिपन',
      '२ · ६० कोठाको मेहराबदार आर्केड',
      '३ · झरोखा बार्दली ग्यालरी',
      '४ · पूर्वी तोरण र नक्कारखाना द्वार',
      '५ · सीता–राम गर्भगृह शिखर',
      '६ · महागुम्बज, छत्री र स्वर्ण कलश',
    ],
    moods: [
      ['day', 'बिहानी संगमरमर'],
      ['deepotsav', 'दीपोत्सव सन्ध्या'],
      ['wire', 'नक्सा रेखा'],
    ],
    presets: [
      ['facade', 'भव्य मोहडा'],
      ['courtyard', 'गर्भगृह प्राङ्गण'],
      ['gate', 'तोरण द्वार'],
      ['plan', 'छानाको योजना'],
    ],
    turntable: 'घुमाउनुहोस्',
    closer: 'नजिक',
    further: 'टाढा',
    bell: 'मन्दिरको घण्टी',
    fallback: 'थ्रीडीका लागि WebGL चाहिन्छ। माथि अगाडिको दृश्य छान्नुहोस्।',
  },
  mai: {
    aria: 'अलग करय जोग ६ वास्तुकला स्तर सहित जानकी मन्दिरक थ्रीडी अध्ययन। घुमाबय लेल खींचू।',
    hint: 'घुमाबय लेल खींचू · जूम करू · नीचाँ ६ वास्तुकला स्तर अलग करू',
    badge: '{n} वास्तुकला अंग · {s} स्तर · {d} दीपोत्सव दीया',
    explodeBtn: '६ स्तर अलग करू',
    collapseBtn: 'स्तर जोड़ू',
    sliderLabel: 'स्तर विस्तार',
    strataList: [
      '१ · संगमरमर चबूतरा आ मिथिला अरिपन',
      '२ · ६० कोठरीक मेहराबदार गलियारा',
      '३ · झरोखा बरामदा गैलरी',
      '४ · पूर्वी तोरण आ नक्कारखाना द्वार',
      '५ · सीता–राम गर्भगृह शिखर',
      '६ · महागुम्बज, छत्री आ स्वर्ण कलश',
    ],
    moods: [
      ['day', 'भोरक संगमरमर'],
      ['deepotsav', 'दीपोत्सव साँझ'],
      ['wire', 'रेखा नक्शा'],
    ],
    presets: [
      ['facade', 'भव्य मोहड़ा'],
      ['courtyard', 'गर्भगृह आँगन'],
      ['gate', 'तोरण द्वार'],
      ['plan', 'छतक नक्शा'],
    ],
    turntable: 'घुमाउ',
    closer: 'लग',
    further: 'दूर',
    bell: 'मन्दिरक घंटी',
    fallback: 'थ्रीडी लेल WebGL चाही। ऊपर सोझाँक दृश्य चुनू।',
  },
};

export default function TempleStudy({ selected, onRingBell, bellPulse }) {
  const lang = useLang();
  const l = COPY[lang] || COPY.en;
  const canvas = useRef(null);
  const api = useRef(null);

  const [stats, setStats] = useState({ elements: 4180, strata: 6, diyas: 288 });
  const [explodeAmt, setExplodeAmt] = useState(0);
  const [mood, setMood] = useState('day');
  const [camPreset, setCamPreset] = useState('facade');
  const [rotate, setRotate] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    let scene;
    let ro;
    let io;
    import('../../three/TempleScene')
      .then(({ createTempleScene }) => {
        if (!alive || !canvas.current) return;
        try {
          scene = createTempleScene(canvas.current, {
            onStats: (s) => {
              if (alive && s) setStats(s);
            },
          });
          api.current = scene;
          if (!reducedMotion()) scene.rotate(true);
          else setRotate(false);

          ro = new ResizeObserver(() => {
            if (!canvas.current) return;
            const r = canvas.current.getBoundingClientRect();
            scene.resize(r.width, r.height);
          });
          ro.observe(canvas.current);

          io = new IntersectionObserver(
            ([entry]) => scene.active(entry.isIntersecting),
            { rootMargin: '120px' },
          );
          io.observe(canvas.current);
        } catch {
          setFailed(true);
        }
      })
      .catch(() => {
        if (alive) setFailed(true);
      });

    return () => {
      alive = false;
      ro?.disconnect();
      io?.disconnect();
      scene?.dispose();
      api.current = null;
    };
  }, []);

  useEffect(() => {
    if (!api.current) return;
    api.current.select(selected);
    if (selected === 3) setMood('deepotsav');
  }, [selected]);

  const setExplodeValue = (v) => {
    const clamped = Math.max(0, Math.min(1, v));
    setExplodeAmt(clamped);
    api.current?.explode(clamped);
  };

  const pickMood = (m) => {
    sound.click();
    setMood(m);
    api.current?.setMood(m);
  };

  const pickPreset = (p) => {
    sound.click();
    setCamPreset(p);
    api.current?.preset(p);
  };

  const badgeText = l.badge
    .replace('{n}', localDigits(stats.elements.toLocaleString('en-US'), lang))
    .replace('{s}', localDigits(stats.strata, lang))
    .replace('{d}', localDigits(stats.diyas, lang));

  return (
    <div className={`temple-study mood-${mood} ${explodeAmt > 0.08 ? 'is-exploded' : ''}`}>
      <div className="temple-study-stage">
        <canvas ref={canvas} role="img" aria-label={l.aria} />
        {bellPulse > 0 && <span key={bellPulse} className="temple-bell-ripple" aria-hidden="true" />}

        <div className="temple-study-hud">
          <span className="temple-study-badge">
            <SparkleIcon size={13} weight="fill" aria-hidden="true" />
            <span>{badgeText}</span>
          </span>
          <p className="temple-study-hint">{l.hint}</p>
        </div>

        <button
          type="button"
          className="temple-study-bell"
          onClick={onRingBell}
          aria-label={l.bell}
          title={l.bell}
        >
          <BellRingingIcon size={20} weight="duotone" aria-hidden="true" />
          <span>{l.bell}</span>
        </button>

        {explodeAmt > 0.12 && (
          <ol className="temple-strata-legend" aria-label={l.sliderLabel}>
            {[...l.strataList].reverse().map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        )}

        {failed && <p className="temple-study-fallback">{l.fallback}</p>}
      </div>

      <div className="temple-study-controls">
        <div className="temple-explode-bar">
          <button
            type="button"
            className="chip temple-explode-btn"
            aria-pressed={explodeAmt > 0.5}
            onClick={() => {
              sound.whoosh?.(0.22);
              setExplodeValue(explodeAmt > 0.35 ? 0 : 1);
            }}
          >
            {explodeAmt > 0.35 ? l.collapseBtn : l.explodeBtn}
          </button>
          <label className="temple-explode-slider">
            <span>
              {l.sliderLabel}: <b>{localDigits(Math.round(explodeAmt * 100), lang)}%</b>
            </span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={explodeAmt}
              onChange={(e) => setExplodeValue(parseFloat(e.target.value))}
            />
          </label>
        </div>

        <div className="temple-study-tools">
          <div className="temple-tool-group" role="group" aria-label="Lighting">
            {l.moods.map(([id, label]) => (
              <button
                key={id}
                type="button"
                className="chip"
                aria-pressed={mood === id}
                onClick={() => pickMood(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="temple-tool-group" role="group" aria-label="Camera views">
            {l.presets.map(([id, label]) => (
              <button
                key={id}
                type="button"
                className="chip"
                aria-pressed={camPreset === id}
                onClick={() => pickPreset(id)}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="chip"
              aria-pressed={rotate}
              onClick={() => {
                const next = !rotate;
                setRotate(next);
                api.current?.rotate(next && !reducedMotion());
              }}
            >
              {l.turntable}
            </button>
            <button type="button" className="chip" onClick={() => api.current?.zoom(0.86)}>
              {l.closer} +
            </button>
            <button type="button" className="chip" onClick={() => api.current?.zoom(1.15)}>
              {l.further} −
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
