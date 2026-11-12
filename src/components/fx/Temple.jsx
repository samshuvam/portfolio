import { useRef, useState } from 'react';
import { BellIcon } from '@phosphor-icons/react';
import { useLang, localDigits } from '../../i18n';
import { sound } from '../../lib/sound';
import { findEgg } from '../../lib/eggs';
import './nepal.css';
import TempleStudy from './TempleStudy';

const copy = {
  en: {
    title: 'The domes that mean home.',
    lede: 'Janaki Mandir (Naulakha Mandir), in the heart of Janakpur. Built across six architectural strata—from Mithila aripan courtyards and sixty arcaded chambers to twenty Mughal-Rajput chhatris and golden kalash spires.',
    views: ['3D Naulakha Palace', 'Original Facade'],
    bell: 'Ring the temple bell',
    note: 'Orbit, explode all six architectural strata, or light 288 Deepotsav diyas. Artistic 3D reconstruction inspired by the historic 1910 Naulakha palace-temple.',
    source: 'Read at Nepal Tourism Board',
    details: [
      [
        'Crowned in domes & chhatris',
        'Twenty octagonal chhatris, a soaring central Mahagumbad, and 164 guldasta pinnacles crown the three-storey quadrangle—blending Mughal-Rajput palace geometry with Mithila devotion.',
      ],
      [
        'Sixty rooms & scalloped arcades',
        'Repetition does the quiet work: multi-foil cusped arches, fluted pillars, cantilevered jharokha balconies, and carved stone jaali screens give every storey rhythm and shade.',
      ],
      [
        'Sanctum of Janaki (Sita)',
        'At the centre of the inner courtyard rises the Sita-Rama Garbhagriha over a sacred Mithila aripan mandala. Janaki is another name for Sita, daughter of King Janak.',
      ],
      [
        'Vivah Panchami Deepotsav',
        'Every Mangsir, Vivah Panchami celebrates the marriage of Sita and Rama—illuminating the marble plinth, grand East Torana gate, and courtyard with hundreds of earthen diyas.',
      ],
    ],
  },
  ne: {
    title: 'घर सम्झाउने गुम्बजहरू।',
    lede: 'जनकपुरको मुटुमा जानकी मन्दिर (नौलखा मन्दिर)। मिथिला अरिपन आँगन र साठी मेहराबदार कोठादेखि बीस मुगल–राजपूत छत्री र स्वर्ण कलशसम्म छ वास्तुकला तहमा निर्मित।',
    views: ['थ्रीडी नौलखा दरबार', 'मौलिक मोहडा तस्बिर'],
    bell: 'मन्दिरको घण्टी बजाउनुहोस्',
    note: 'मन्दिर घुमाउनुहोस्, छवटै वास्तुकला तह छुट्याउनुहोस् वा २८८ दीपोत्सव दियो बाल्नुहोस्। ऐतिहासिक नौलखा मन्दिरबाट प्रेरित कलात्मक थ्रीडी अध्ययन।',
    source: 'नेपाल पर्यटन बोर्डमा पढ्नुहोस्',
    details: [
      [
        'गुम्बज र छत्रीको मुकुट',
        'बीस अष्टकोणीय छत्री, अग्लो महागुम्बज र १६४ गुलदस्ता शिखरले तीन तले चतुर्भुज दरबारलाई मुकुट पहिर्‍याउँछन्—जहाँ मुगल–राजपूत र मैथिल परम्परा मिसिन्छन्।',
      ],
      [
        'साठी कोठा र मेहराबको लय',
        'लहरदार मेहराब, खम्बा, झरोखा बार्दली र कुँदिएका जालीदार झ्यालहरूको दोहोरिने क्रमले प्रत्येक तलालाई लय र शीतल छाया दिन्छ।',
      ],
      [
        'जानकी (सीता) गर्भगृह',
        'भित्री प्राङ्गणको बीचमा पवित्र मिथिला अरिपन मण्डलमाथि सीता–राम गर्भगृह उठ्छ। राजा जनककी छोरी सीताको अर्को नाम जानकी हो।',
      ],
      [
        'विवाह पञ्चमी र दीपोत्सव',
        'प्रत्येक मंसिरमा विवाह पञ्चमीले सीता र रामको विवाह मनाउँछ—संगमरमरको जग, पूर्वी तोरण द्वार र प्राङ्गण सयौँ माटाका दियोले झिलिमिली हुन्छन्।',
      ],
    ],
  },
  mai: {
    title: 'घर मोन पड़बैत गुम्बज।',
    lede: 'जनकपुरक हृदयमे जानकी मन्दिर (नौलखा मन्दिर)। मिथिला अरिपन आँगन आ साठ मेहराबदार कोठरीसँ लऽ कऽ बीस मुगल–राजपूत छत्री आ स्वर्ण कलश धरि छह वास्तुकला स्तरमे बनल।',
    views: ['थ्रीडी नौलखा दरबार', 'मौलिक मोहड़ा चित्र'],
    bell: 'मन्दिरक घंटी बजाउ',
    note: 'मन्दिर घुमाउ, छहू वास्तुकला स्तर अलग करू वा २८८ दीपोत्सव दीया बारू। ऐतिहासिक नौलखा मन्दिरसँ प्रेरित कलात्मक थ्रीडी अध्ययन।',
    source: 'नेपाल पर्यटन बोर्डमे पढ़ू',
    details: [
      [
        'गुम्बज आ छत्रीक मुकुट',
        'बीस अष्टकोणीय छत्री, ऊँच महागुम्बज आ १६४ गुलदस्ता शिखर तीन मंजिला दरबारकेँ सजवैत अछि—जतय मुगल–राजपूत आ मैथिल परम्परा मिलैत अछि।',
      ],
      [
        'साठ कोठरी आ मेहराबक लय',
        'लहरदार मेहराब, खम्भा, झरोखा बरामदा आ जालीदार खिड़कीक क्रम हर मंजिलकेँ लय आ छाह दैत अछि।',
      ],
      [
        'जानकी (सीता) गर्भगृह',
        'भीतरी आँगनक बीचमे पवित्र मिथिला अरिपन मण्डल पर सीता–राम गर्भगृह उठैत अछि। राजा जनकक बेटी सीताक दोसर नाम जानकी अछि।',
      ],
      [
        'विवाह पञ्चमी दीपोत्सव',
        'हर अगहनमे विवाह पञ्चमी सीता आ रामक विवाह मनबैत अछि—संगमरमर चबूतरा, पूर्वी तोरण द्वार आ आँगन सैकड़ो माटिक दीयासँ जगमगा उठैत अछि।',
      ],
    ],
  },
};

const points = [
  [21, 25],
  [56, 56],
  [49, 34],
  [74, 82],
];

export default function Temple() {
  const lang = useLang();
  const l = copy[lang] || copy.en;
  const taps = useRef({ n: 0, at: 0 });
  const [study, setStudy] = useState(true);
  const [selected, setSelected] = useState(0);
  const [bellPulse, setBellPulse] = useState(0);

  const ring = () => {
    const now = Date.now();
    taps.current.n = now - taps.current.at < 2400 ? taps.current.n + 1 : 1;
    taps.current.at = now;
    setBellPulse((p) => p + 1);
    sound.bowl();
    if (taps.current.n >= 3) findEgg('sita');
  };

  return (
    <section id="mandir" className="section mandir" aria-labelledby="mandir-title">
      <div className="wrap">
        <div className="mandir-heading">
          <div>
            <p className="t-label">JANAKPUR DHAM · MITHILA · NAULAKHA PALACE</p>
            <h2 className="t-title" id="mandir-title">
              {l.title}
            </h2>
            <p className="t-lede">{l.lede}</p>
          </div>
          <div className="mandir-toggle" role="group" aria-label="View mode">
            {l.views.map((v, i) => {
              const is3d = i === 0;
              return (
                <button
                  className="chip"
                  type="button"
                  key={v}
                  aria-pressed={study === is3d}
                  onClick={() => {
                    sound.click();
                    setStudy(is3d);
                  }}
                >
                  {v}
                </button>
              );
            })}
          </div>
        </div>

        {study ? (
          <>
            <TempleStudy selected={selected} onRingBell={ring} bellPulse={bellPulse} />
            <div className="temple-study-markers" role="group" aria-label="Architectural highlights">
              {l.details.map((d, i) => (
                <button
                  type="button"
                  className="chip"
                  key={d[0]}
                  aria-pressed={selected === i}
                  onClick={() => {
                    sound.click();
                    setSelected(i);
                  }}
                >
                  {localDigits(`0${i + 1}`, lang)} · {d[0]}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="temple-image">
            <img src="/imagery/janaki.webp" alt={l.title} loading="lazy" decoding="async" />
            {points.map(([x, y], i) => (
              <button
                className="temple-marker"
                type="button"
                key={i}
                aria-label={l.details[i][0]}
                aria-pressed={selected === i}
                style={{ left: `${x}%`, top: `${y}%` }}
                onClick={() => setSelected(i)}
              >
                {localDigits(i + 1, lang)}
              </button>
            ))}
            <button className="mandir-bell" type="button" onClick={ring} aria-label={l.bell} title={l.bell}>
              <BellIcon size={24} weight="duotone" />
            </button>
          </div>
        )}

        <div className="temple-caption" aria-live="polite">
          <span className="t-label">{localDigits(`0${selected + 1}`, lang)} / JANAKI MANDIR</span>
          <h3>{l.details[selected][0]}</h3>
          <p>{l.details[selected][1]}</p>
        </div>

        <p className="t-small mandir-note">
          {l.note}{' '}
          <a href="https://ntb.gov.np/en/janaki-mandir--janakpur--dhanusha" target="_blank" rel="noreferrer">
            {l.source} ↗
          </a>
        </p>
      </div>
    </section>
  );
}
