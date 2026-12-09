import L, { useCopy } from '../../i18n/Text';
import { useLocalize, localDigits, useLang } from '../../i18n';
import overlay from '../../i18n/content/home';

import { useEffect, useRef, useState } from 'react';
import { BellRingingIcon, CompassIcon, FlameIcon, MapPinIcon, MountainsIcon, ShuffleIcon, SparkleIcon } from '@phosphor-icons/react';
import { Term } from '../ui/Term';
import Yap from '../ui/Yap';
import Sketchbook from './Sketchbook';
import NepalCabinet from './NepalCabinet';
import NepalFlag from './NepalFlag';
import { Band, MOTIFS } from './MithilaMotifs';
import { MdxCharText } from '../ui/MdxButton';
import { janakpurFacts, mithilaMotifs, places } from '../../data/home';
import { NEPAL_DEEP_CUTS, dailyDeepCutIndex } from '../../data/nepalDeepCuts';
import { NEPAL } from '../../data/nepal-map';

import { useWorld, useNow, formatNptClock24, visitorRelative, daysBetween } from '../../lib/world';
import { haversineKm } from '../../lib/astro';
import { gsap, reducedMotion } from '../../lib/motion';
import { sound } from '../../lib/sound';

import './home.css';

const GLYPHS = [
  { t: '\u{114AC}\u{114B3}', d: 'शु', s: 'shu' },
  { t: '\u{114A6}', d: 'भ', s: 'bha' },
  { t: '\u{114A7}\u{114C2}', d: 'म्', s: 'm' },
];

const ATLAS_CITIES = [
  {
    id: 'janakpur',
    code: '01 / JKR',
    coords: '26.7288° N · 85.9263° E · 74 m',
    label: {
      en: 'Janakpur Dham (Birthplace)',
      ne: 'जनकपुरधाम (जन्मथलो)',
      mai: 'जनकपुरधाम (जन्मभूमि)',
    },
    headline: {
      en: 'City of 72 Sacred Ponds, Tirhuta Script & Janaki Mandir.',
      ne: '७२ पवित्र सरोवर, तिरहुता लिपि र जानकी मन्दिरको शहर।',
      mai: '७२ पवित्र पोखरि, तिरहुता लिपि आ जानकी मन्दिरक नगरी।',
    },
    intro: {
      en: 'Born in the ancient capital of Videha and Mithila. In Janakpur, geometry is painted on courtyard floors as Aripan before it is ever taught in a classroom, and evening bells echo across Ganga Sagar.',
      ne: 'मिथिलाको प्राचीन राजधानीमा जन्मिएको। जनकपुरमा आँगनमा अरिपनको ज्यामिति कोरिन्छ र साँझमा गंगासागरमा आरतीको घण्टी गुञ्जिन्छ।',
      mai: 'मिथिलाक प्राचीन राजधानी मे जन्मल। जनकपुर मे आँगन मे अरिपनक ज्यामिति उकेरल जाइत अछि आ साँझ मे गंगासागर पर आरतीक घंटी बजैत अछि।',
    },
    spots: [
      {
        name: 'Ganga Sagar Sandhya Aarti',
        tag: 'SACRED SAROVAR',
        desc: {
          en: 'Right beside Janaki Mandir, priests raise multi-tiered brass lamps over the dark water every evening while thousands of diyas drift across the ghats.',
          ne: 'जानकी मन्दिरको छेउमा हरेक साँझ गंगासागरको पानीमाथि पित्तलका पानस र हजारौं दियो बालेर महाआरती गरिन्छ।',
          mai: 'जानकी मन्दिरक लग हर साँझ गंगासागरक जल पर पित्तलक दीप आ हजारो दिया जरा कऽ महाआरती होइत अछि।',
        },
      },
      {
        name: 'Janaki Mandir (Naulakha)',
        tag: '60 KOTHA PALACE',
        desc: {
          en: 'Completed in 1910 AD by Queen Vrishabhanu Kunwari of Tikamgarh at a cost of nine lakh silver coins, blending Mughal domes with Koiri-Mithila latticework.',
          ne: 'सन् १९१० मा रानी वृषभानु कुँवरीद्वारा नौ लाख चाँदीका सिक्कामा निर्मित ६० कोठाको भव्य सेतो दरबार।',
          mai: 'सन् १९१० मे रानी वृषभानु कुँवरि द्वारा नओ लाख चाँदीक सिक्का सँ निर्मित ६० कोठाक भव्य उजरा मन्दिर।',
        },
      },
      {
        name: 'Janakpur–Jaynagar Railway',
        tag: 'NEPAL RAILWAY',
        desc: {
          en: 'First opened in 1937 to haul sal timber and pilgrims; still Nepal’s sole passenger train line linking Janakpur Dham to Kurtha and Jaynagar.',
          ne: 'विसं १९९४ मा सुरु भएको नेपालको एकमात्र यात्रुवाहक रेलमार्ग, जसले जनकपुरधामलाई कुर्था र जयनगरसँग जोड्छ।',
          mai: 'सन् १९३७ मे शुरू भेल नेपालक एकमात्र यात्रु रेलमार्ग, जे जनकपुरधाम केँ कुर्था आ जयनगर सँ जोड़ैत अछि।',
        },
      },
      {
        name: 'Aripan & Makhana Hospitality',
        tag: 'MITHILA WARMTH',
        desc: {
          en: 'Rice-paste fractal diagrams (Aripan) drawn with three fingers without lifting the hand, paired with lotus-seed Makhana kheer and steamed Bagiya.',
          ne: 'हात नउठाई तीन औंलाले पिठारबाट कोरिने अरिपन र मखानाको खीर तथा बगियाको आत्मीय आतिथ्य।',
          mai: 'हाथ बिनु उठौने तीन आँगुर सँ पिठार सँ लिखल अरिपन आ मखानक खीर तथा बगियाक आत्मीय स्वागत।',
        },
      },
    ],
  },
  {
    id: 'kathmandu',
    code: '02 / KTM · YALA',
    coords: '27.6644° N · 85.3188° E · 1,350 m',
    label: {
      en: 'Lalitpur & Kathmandu (Home)',
      ne: 'ललितपुर र काठमाडौं (घर)',
      mai: 'ललितपुर आ काठमाडौं (घर)',
    },
    headline: {
      en: 'Patan Metalcraft, 1,400-Year Stone Hitis & Valley Approaches.',
      ne: 'पाटनको धातुकला, १४०० वर्ष पुराना ढुङ्गेधारा र उपत्यकाको आकाश।',
      mai: 'पाटनक धातुकला, १४०० वर्ष पुरान ढुंगेधारा आ उपत्यकाक आकाश।',
    },
    intro: {
      en: 'Home in the Kathmandu Valley is Lalitpur (Patan / Yala), the ancient city of fine arts. Walking through Patan’s courtyards teaches you that great engineering and sacred ornament are the exact same discipline.',
      ne: 'काठमाडौं उपत्यकाको ललितपुर (यल) मेरो घर हो। पाटनका बहाल र चोकहरूले उत्कृष्ट इन्जिनियरिङ र कला एउटै साधना हो भनी सिकाउँछन्।',
      mai: 'काठमाडौं उपत्यकाक ललितपुर (यल) हमर घर थिक। पाटनक बहाल आ चोक सिखबैत अछि जे उत्कृष्ट इन्जिनियरिंग आ कला एकहि साधना अछि।',
    },
    spots: [
      {
        name: 'Patan Durbar & Krishna Mandir',
        tag: 'SHIKHARA STONE',
        desc: {
          en: 'King Siddhinarshingh Malla’s 1637 twenty-one-pinnacle carved stone temple and Newa lost-wax bronze workshops where artisans still cast statues by hand.',
          ne: 'राजा सिद्धिनरसिंह मल्लले विसं १६९३ मा बनाएको २१ गजुरको ढुङ्गाको कृष्ण मन्दिर र पाटनको परम्परागत धातुकला।',
          mai: 'राजा सिद्धिनरसिंह मल्ल द्वारा निर्मित २१ गजुरक पाथरक कृष्ण मन्दिर आ पाटनक परम्परागत धातुकला।',
        },
      },
      {
        name: 'Manga Hiti & Hydraulic Bahals',
        tag: '6TH CENTURY HYDRO',
        desc: {
          en: 'Gravity-fed Lichhavi underground aquifers and carved makara stone spouts (Dhunge Dhara) that have delivered cool mountain spring water for 14 centuries.',
          ne: 'लिच्छविकालीन भूमिगत जलप्रणाली र मकर आकारका ढुङ्गेधाराहरू, जसले १४ शताब्दीदेखि निरन्तर पानी दिइरहेका छन्।',
          mai: 'लिच्छविकालीन भूमिगत जलप्रणाली आ मकर आकारक ढुंगेधारा, जे १४ शताब्दी सँ निरन्तर जल दऽ रहल अछि।',
        },
      },
      {
        name: 'VNKT Runway 02 Final over Koteshwor',
        tag: 'VALLEY AVIATION',
        desc: {
          en: 'Watching widebodies bank between the Mahabharat hills and descend low over Koteshwor and Balkumari into Tribhuvan International Airport.',
          ne: 'महाभारत डाँडाहरू बीचबाट विमानहरू मोडिएर कोटेश्वर र बालकुमारी हुँदै त्रिभुवन विमानस्थलमा अवतरण गरेको दृश्य।',
          mai: 'महाभारत पहाड़क बीच सँ विमान मोड़ लऽ कऽ कोटेश्वर आ बालकुमारी होइत त्रिभुवन विमानस्थल मे उतरबाक दृश्य।',
        },
      },
      {
        name: 'Winter Frost Mornings & Patan Studios',
        tag: 'VALLEY RHYTHM',
        desc: {
          en: 'Steaming chaku-filled yomari on 3°C winter nights, first-flush Ilam tea in Sanepa, and debugging 4D world-model architectures while valley lights climb toward Phulchowki.',
          ne: 'चिसो जाडोमा तातो योमरी, सानेपामा इलामको चिया र फुलचोकीतिरको बत्ती हेर्दै ४डी अनुसन्धान।',
          mai: 'जाड़क राति मे गरम योमरी, सानेपा मे इलामक चाह आ फुलचोकी दिसक इजोत देखैत ४डी शोध।',
        },
      },
    ],
  },
  {
    id: 'relief',
    code: '03 / 59 m → 8,848.86 m',
    coords: 'WORLD’S STEEPEST 150 KM GRADIENT',
    label: {
      en: 'Nepal Vertical Relief',
      ne: 'नेपालको उचाइ विविधता',
      mai: 'नेपालक ऊँचाई विविधता',
    },
    headline: {
      en: 'From 59 m in Dhanusha (Terai) to 8,848.86 m at Sagarmatha.',
      ne: 'धनुषाको ५९ मिटर तराईदेखि ८,८४८.८६ मिटरको सगरमाथासम्म।',
      mai: 'धनुषाक ५९ मिटर तराई सँ ८,८४८.८६ मिटरक सगरमाथा धरि।',
    },
    intro: {
      en: 'Nepal’s lowest point (Mukhiyapatti Musharniya, 59 m) is right in my home district of Dhanusha near Janakpur, and within 150 km north the Earth rises to 8,848.86 m at Sagarmatha.',
      ne: 'नेपालको सबैभन्दा होचो भाग (मुखियापट्टी मुसहरनिया, ५९ मिटर) मेरो गृहजिल्ला धनुषामै पर्छ र १५० किमि उत्तरमा पृथ्वी ८,८४८.८६ मिटरको सगरमाथामा पुग्छ।',
      mai: 'नेपालक सभसँ नीच स्थान (मुखियापट्टी मुसहरनिया, ५९ मिटर) हमर गृहजिल्ला धनुषा मे अछि आ १५० किमि उत्तर मे पृथ्वी ८,८४८.८६ मिटरक सगरमाथा धरि उठैत अछि।',
    },
    spots: [
      {
        name: '59 m · Dhanusha / Janakpur Terai',
        tag: 'TROPICAL PLAINS',
        desc: {
          en: 'Alluvial plains of Mithila: mango orchards, lotus ponds, warm monsoon winds, and standard sea-level atmospheric pressure (1006 hPa).',
          ne: 'मिथिलाको समथर फाँट: आँपका बगैंचा, कमलका पोखरी र न्यानो मनसुनी हावा (१००६ hPa)।',
          mai: 'मिथिलाक समतल मैदान: आमक गाछी, कमलक पोखरि आ गरम मानसूनी बसात (१००६ hPa)।',
        },
      },
      {
        name: '1,350 m · Kathmandu & Lalitpur Bowl',
        tag: 'ANCIENT LAKEBED',
        desc: {
          en: 'A fertile Pleistocene lakebed ringed by Shivapuri, Phulchoki, Champadevi, and Nagarjun peaks. Crisp mornings and 865 hPa air.',
          ne: 'शिवपुरी, फुलचोकी, चम्पादेवी र नागार्जुनले घेरिएको उपत्यका (८६५ hPa)।',
          mai: 'शिवपुरी, फुलचोकी, चम्पादेवी आ नागार्जुन सँ घेरल उपत्यका (८६५ hPa)।',
        },
      },
      {
        name: '3,880 m · Khumbu & Langtang Valleys',
        tag: 'ALPINE HIGHLANDS',
        desc: {
          en: 'Glacial rivers, suspension bridges draped in prayer flags, rhododendron forests, and thin STOL mountain airstrips.',
          ne: 'हिमनदी, प्रार्थना ध्वजाले सजिएका झोलुङ्गे पुल र उच्च हिमाली उपत्यकाहरू।',
          mai: 'हिमनदी, प्रार्थना ध्वजा सँ सजल झोलुंगे पुल आ उच्च हिमाली उपत्यका।',
        },
      },
      {
        name: '8,848.86 m · Sagarmatha / Chomolungma',
        tag: 'JET STREAM SUMMIT',
        desc: {
          en: 'Cruising altitude of commercial airliners (FL290), where barometric pressure drops to 314 hPa and the jet stream carves snow plumes.',
          ne: 'व्यावसायिक विमान उड्ने उचाइ (FL290), जहाँ वायुचाप ३१४ hPa मा झर्छ।',
          mai: 'व्यावसायिक विमान उड़बाक ऊँचाई (FL290), जतय वायुचाप ३१४ hPa पर आबि जाइत अछि।',
        },
      },
    ],
  },
];

function NameInTirhuta() {
  const c = useCopy();
  const [hover, setHover] = useState(null);
  return (
    <div className="tirhuta-card">
      <p className="t-label">
        <L text={'My name, in Tirhuta'} />
      </p>
      <p className="tirhuta-name" aria-label="Shubham, written in Tirhuta script">
        {GLYPHS.map((g, i) => (
          <span
            key={g.s}
            className={hover === i ? 'is-on' : ''}
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            tabIndex={0}
          >
            {g.t}
          </span>
        ))}
      </p>
      <p className="tirhuta-read" aria-live="polite">
        {hover === null ? (
          <>
            <L text={'Hover a letter.'} /> <span className="font-deva">शुभम्</span>{' '}
            <L text={', Shubham, written in'} />{' '}
            <Term id="tirhuta">
              <L text={'Tirhuta'} />
            </Term>{' '}
            <L text={', the script'} />{' '}
            <Term id="maithili">
              <L text={'Maithili'} />
            </Term>{' '}
            <L text={'was written in for centuries.'} />
          </>
        ) : (
          <>
            <span className="tirhuta-big font-deva">{GLYPHS[hover].d}</span> <L text={'is read'} />{' '}
            <b>{GLYPHS[hover].s}</b>
          </>
        )}
      </p>
      <p className="t-small name-companion">
        <Term id="kalyani">Kalyani</Term> · {c('One auspicious meaning. One very open passenger manifest.')}
      </p>
    </div>
  );
}

function CitiesOfShuvamAtlas({ lang }) {
  const [cityIdx, setCityIdx] = useState(0);
  const [spotIdx, setSpotIdx] = useState(0);
  const [aartiCount, setAartiCount] = useState(7);

  const city = ATLAS_CITIES[cityIdx] || ATLAS_CITIES[0];
  const activeSpot = city.spots[spotIdx] || city.spots[0];

  const selectCity = (idx) => {
    sound.click();
    setCityIdx(idx);
    setSpotIdx(0);
  };

  const ringBell = () => {
    sound.chime();
    setAartiCount((n) => n + 1);
  };

  return (
    <div className="shuvam-atlas" data-portal-reveal="">
      <div className="shuvam-atlas-top">
        <div>
          <p className="t-label shuvam-atlas-kicker">
            <CompassIcon size={15} weight="bold" aria-hidden="true" />
            <span>JANAKPUR · LALITPUR · NEPAL ATLAS</span>
          </p>
          <h3 className="shuvam-atlas-title mdx-aura-title">
            {lang === 'ne'
              ? 'मेरा तीन भूगोल: जनकपुर, ललितपुर र हिमालय'
              : lang === 'mai'
                ? 'हमर तीन भूगोल: जनकपुर, ललितपुर आ हिमालय'
                : 'Two hometowns and the steepest horizon on Earth.'}
          </h3>
        </div>

        <button
          type="button"
          data-btn-hover=""
          className="btn btn-ghost btn-sm mdx-hover-target shuvam-aarti-btn"
          onClick={ringBell}
        >
          <BellRingingIcon size={16} weight="fill" aria-hidden="true" />
          <MdxCharText
            text={
              lang === 'ne'
                ? `गंगासागर आरती घण्टी (${localDigits(aartiCount, lang)})`
                : lang === 'mai'
                  ? `गंगासागर आरती घंटी (${localDigits(aartiCount, lang)})`
                  : `Ring Ganga Sagar Bell (${localDigits(aartiCount, lang)})`
            }
            stepMs={8}
          />
        </button>
      </div>

      {/* 3 City Tabs */}
      <div className="shuvam-atlas-tabs" role="tablist" aria-label="Janakpur, Kathmandu Valley, and Nepal Relief">
        {ATLAS_CITIES.map((cItem, idx) => (
          <button
            key={cItem.id}
            type="button"
            role="tab"
            aria-selected={cityIdx === idx}
            data-btn-hover=""
            className={`shuvam-atlas-tab mdx-hover-target ${cityIdx === idx ? 'is-active' : ''}`}
            onClick={() => selectCity(idx)}
          >
            <span className="shuvam-atlas-tab-code">{localDigits(cItem.code, lang)}</span>
            <strong>{cItem.label[lang] || cItem.label.en}</strong>
            <small>{cItem.coords}</small>
          </button>
        ))}
      </div>

      {/* Active City Body */}
      <div className="shuvam-atlas-body">
        <div className="shuvam-atlas-story">
          <p className="shuvam-atlas-coords">
            <MapPinIcon size={14} weight="fill" aria-hidden="true" />
            <span>{city.coords}</span>
          </p>
          <h4>{city.headline[lang] || city.headline.en}</h4>
          <p>{city.intro[lang] || city.intro.en}</p>

          <div className="shuvam-atlas-proverb">
            <FlameIcon size={15} weight="fill" aria-hidden="true" />
            <span>
              {lang === 'ne'
                ? '“मिथिलाको माटो र पाटनको कला — जहाँ परम्परा र इन्जिनियरिङ सँगै हिँड्छन्।”'
                : lang === 'mai'
                  ? '“मिथिलाक माटि आ पाटनक कला — जतय परम्परा आ इन्जिनियरिंग संगहि चलैत अछि।”'
                  : '“Mithila’s sacred geometry and Patan’s metalwork: where heritage and engineering are the same craft.”'}
            </span>
          </div>
        </div>

        <div className="shuvam-atlas-spots">
          <div className="shuvam-spot-pills" role="group" aria-label="Landmarks and stories">
            {city.spots.map((s, idx) => (
              <button
                key={s.name}
                type="button"
                className={`shuvam-spot-pill ${spotIdx === idx ? 'is-active' : ''}`}
                onClick={() => {
                  sound.tick();
                  setSpotIdx(idx);
                }}
              >
                <span className="shuvam-spot-tag">{s.tag}</span>
                <b>{s.name}</b>
              </button>
            ))}
          </div>

          <div className="shuvam-spot-card" aria-live="polite">
            <span className="shuvam-spot-badge">
              <MountainsIcon size={14} weight="bold" aria-hidden="true" />
              {activeSpot.tag}
            </span>
            <h5>{activeSpot.name}</h5>
            <p>{activeSpot.desc[lang] || activeSpot.desc.en}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function NepalUnseenArchive({ npt }) {
  const dailyIdx = dailyDeepCutIndex(npt);
  const [cat, setCat] = useState('All');
  const [idx, setIdx] = useState(dailyIdx);
  const cats = ['All', 'Ancient Engineering', 'Mithila Logic', 'Himalayan Science', 'Architecture & Craft', 'Aviation & Craft'];
  const pool = cat === 'All' ? NEPAL_DEEP_CUTS : NEPAL_DEEP_CUTS.filter((d) => d.cat === cat);
  const active = pool[idx % pool.length] || NEPAL_DEEP_CUTS[0];
  const isTodayPick = cat === 'All' && active.id === NEPAL_DEEP_CUTS[dailyIdx].id;

  const nextCut = () => {
    sound.tick();
    setIdx((n) => (n + 1) % pool.length);
  };

  return (
    <div className="nepal-unseen" data-portal-reveal="">
      <div className="nu-head">
        <div>
          <p className="t-label nu-kicker">
            <SparkleIcon size={13} weight="fill" aria-hidden="true" />
            <span>NEPAL UNSEEN · BEYOND STEREOTYPES · {isTodayPick ? 'FIND OF THE DAY' : 'DEEP ARCHIVE'}</span>
          </p>
          <h3 className="nu-title">Things even generational Nepalis rarely hear.</h3>
        </div>
        <button type="button" data-btn-hover="" className="btn btn-accent btn-sm mdx-hover-target" onClick={nextCut}>
          <ShuffleIcon size={15} weight="bold" aria-hidden="true" />
          <MdxCharText text="Next Deep Cut" stepMs={8} />
        </button>
      </div>

      <div className="nu-cats" role="group" aria-label="Filter rare Nepal facts by domain">
        {cats.map((cName) => (
          <button
            key={cName}
            type="button"
            className={`chip ${cat === cName ? 'is-on' : ''}`}
            aria-pressed={cat === cName}
            onClick={() => {
              sound.tick();
              setCat(cName);
              setIdx(0);
            }}
          >
            {cName}
          </button>
        ))}
      </div>

      <article className="nu-feature" aria-live="polite" key={active.id}>
        <div className="nu-meta">
          <span className="nu-pill">{active.cat}</span>
          <span>{active.place}</span>
          <span>{active.era}</span>
          {isTodayPick && <span className="nu-today">TODAY’S FIND</span>}
        </div>
        <h4>{active.title}</h4>
        <p className="nu-fact">{active.fact}</p>
        <p className="nu-takeaway">{active.takeaway}</p>
      </article>

      <div className="nu-strip">
        {pool.slice(0, 6).map((item, i) => (
          <button
            key={item.id}
            type="button"
            className={`nu-mini ${item.id === active.id ? 'is-active' : ''}`}
            onClick={() => {
              sound.tick();
              setIdx(i);
            }}
          >
            <span>{item.era}</span>
            <b>{item.place}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

function NepalMap() {
  const km = Math.round(haversineKm(places.lalitpur, places.srm) / 10) * 10;
  const jkr = NEPAL.pts.janakpur;
  const ktm = NEPAL.pts.lalitpur;
  const evr = NEPAL.pts.everest;
  const arc = `M${jkr[0]} ${jkr[1]}Q${(jkr[0] + ktm[0]) / 2 + 40} ${(jkr[1] + ktm[1]) / 2 + 10} ${ktm[0]} ${ktm[1]}`;
  return (
    <figure className="nb-cell nb-map">
      <svg
        viewBox={`0 0 ${NEPAL.W} ${NEPAL.H + 40}`}
        role="img"
        aria-label="Map of Nepal with Janakpur, Lalitpur and Mount Everest marked"
      >
        <path d={NEPAL.d} className="map-land" />
        <path d={arc} className="map-arc" id="jkr-ktm" />
        <path d={`M${evr[0]} ${evr[1] - 12}l8 14h-16z`} className="map-peak" />
        <text x={evr[0] + 12} y={evr[1] - 2} className="map-label">
          <L text={'Sagarmatha'} />
        </text>
        <circle cx={jkr[0]} cy={jkr[1]} r="7" className="map-dot accent-dot" />
        <text x={jkr[0] + 12} y={jkr[1] + 4} className="map-label strong">
          <L text={'Janakpur, born here'} />
        </text>
        <circle cx={ktm[0]} cy={ktm[1]} r="6" className="map-dot" />
        <text x={ktm[0] - 12} y={ktm[1] - 10} textAnchor="end" className="map-label strong">
          <L text={'Lalitpur, home'} />
        </text>
        <path d={`M${ktm[0]} ${NEPAL.H + 6}v26`} className="map-south" />
        <path d={`M${ktm[0] - 5} ${NEPAL.H + 26}l5 8 5-8`} className="map-south" />
        <text x={ktm[0] + 12} y={NEPAL.H + 30} className="map-label">
          SRM University, about {km.toLocaleString()} km south
        </text>
      </svg>
    </figure>
  );
}

export default function Home() {
  const c = useCopy();
  const lang = useLang();
  const root = useRef(null);
  const loc = useLocalize(overlay);
  const world = useWorld();
  const now = useNow();

  const rel = visitorRelative(now);
  const nextNY = world.festivals.upcoming.find((f) => f.id === 'new-year');
  const vivah = world.festivals.upcoming.find((f) => f.id === 'vivah-panchami');
  const vivahDate = vivah
    ? new Date(`${vivah.peak}T12:00:00`).toLocaleDateString(
        lang === 'en' ? 'en-GB' : lang === 'ne' ? 'ne-NP' : 'mai',
        { day: 'numeric', month: 'long', year: 'numeric' },
      )
    : '';
  const relativeSpan = `${Math.floor(Math.abs(rel.diff) / 60)}h ${Math.abs(rel.diff) % 60}m`;
  const relativeText =
    rel.diff === 0
      ? c('You are on Nepal time right now.')
      : c(rel.diff > 0 ? 'Nepal is {span} ahead of {city}.' : 'Nepal is {span} behind {city}.', {
          span: localDigits(relativeSpan),
          city: rel.city,
        });

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (reducedMotion()) return;
      gsap.utils.toArray('.band').forEach((b) => {
        gsap.from(b.querySelectorAll('.m-line'), {
          drawSVG: '0%',
          duration: 1.6,
          ease: 'power2.inOut',
          scrollTrigger: { trigger: b, start: 'top 90%' },
        });
      });
      gsap.utils.toArray('.motif-card').forEach((card, i) => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 85%' } });
        tl.from(card.querySelectorAll('.m-line'), {
          drawSVG: '0%',
          duration: 1.4,
          stagger: 0.06,
          ease: 'power1.inOut',
          delay: i * 0.12,
        });
        tl.from(card.querySelectorAll('.m-fill, .m-dot'), { autoAlpha: 0, duration: 0.6 }, '-=0.4');
      });
      gsap.from('.home-head > *', {
        y: 30,
        autoAlpha: 0,
        stagger: 0.1,
        duration: 0.9,
        scrollTrigger: { trigger: '.home-head', start: 'top 80%' },
      });
      gsap.from('.jfact', {
        y: 30,
        autoAlpha: 0,
        stagger: 0.08,
        duration: 0.8,
        scrollTrigger: { trigger: '.jfacts', start: 'top 85%' },
      });
      gsap.from('.nb-cell', {
        y: 40,
        autoAlpha: 0,
        stagger: 0.08,
        duration: 0.9,
        scrollTrigger: { trigger: '.nepal-bento', start: 'top 80%' },
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section id="home" ref={root} className="section home" aria-labelledby="home-title">
      <Band />
      <div className="wrap">
        <header className="home-head sec-head">
          <p className="home-tirhuta font-tirhuta" aria-hidden="true">
            {'\u{11496}\u{114A2}\u{1148F}\u{114A3}\u{114B3}\u{114A9}'}
          </p>
          <h2 id="home-title" className="t-display">
            <L text={'Janakpur,'} />{' '}
            <span className="light mdx-aura-title">
              <L text={'where Sita was born.'} />
            </span>
          </h2>
          <p className="t-lede">
            <L text={'I was born in'} />{' '}
            <Term id="janakpur">
              <L text={'Janakpur Dham'} />
            </Term>
            <L text={', down in the Terai, the old heart of'} />{' '}
            <Term id="mithila">
              <L text={'Mithila'} />
            </Term>
            <L
              text={
                '. The story every Janakpur kid knows: King Janak was ploughing a field when he found a baby girl in the furrow. He named her'
              }
            />{' '}
            <Term id="sita">
              <L text={'Sita'} />
            </Term>
            <L text={', and the city has celebrated her ever since.'} />
          </p>
          <Yap>
            <L
              text={
                'Two things people never expect: Janakpur has Nepal’s one passenger railway, the line that runs south to Jaynagar in India, and over two hundred sacred ponds inside one city.'
              }
            />
          </Yap>
        </header>

        <div className="jfacts">
          {loc(janakpurFacts, 'janakpurFacts').map((f) => (
            <div key={f.label} className="jfact">
              <p className="jfact-value">{f.value}</p>
              <p className="jfact-label">{f.label}</p>
              <p className="jfact-text">{f.text}</p>
            </div>
          ))}
        </div>

        {/* Interactive Janakpur, Lalitpur/Kathmandu & Nepal Relief Atlas */}
        <CitiesOfShuvamAtlas lang={lang} />

        <div className="home-grid">
          <Sketchbook />
          <div className="home-side">
            <NameInTirhuta />
            <div className="vivah-card">
              <p className="t-label">
                <L text={'Next in Janakpur'} />
              </p>
              <p className="vivah-title">
                <Term id="vivah-panchami">
                  <L text={'Vivah Panchami'} />
                </Term>
              </p>
              <p className="vivah-text">
                {vivah
                  ? `${vivahDate}. ${vivah.days === 0 ? c('Today!') : c('In {days} days.', { days: localDigits(vivah.days) })}`
                  : c('Every Mangsir.')}{' '}
                {c('Ram and Sita’s wedding, re-enacted by the whole city.')}
              </p>
            </div>
          </div>
        </div>

        <div className="motifs">
          <h3 className="motifs-title">
            <Term id="mithila-art">
              <L text={'Mithila painting'} />
            </Term>{' '}
            <L text={'is our visual language.'} />
          </h3>
          <div className="motif-grid">
            {mithilaMotifs
              .map((item) => loc(item))
              .map((m) => {
                const M = MOTIFS[m.id];
                return (
                  <figure key={m.id} className="motif-card">
                    <M />
                    <figcaption>
                      <b>{m.name}</b>
                      {m.meaning}
                    </figcaption>
                  </figure>
                );
              })}
          </div>
        </div>

        <h3 className="nepal-title">
          <L text="Nepal, beyond the postcard." />
        </h3>
        <div className="nepal-bento">
          <NepalMap />
          <div className="nb-cell nb-flag">
            <NepalFlag />
            <p>
              <b>
                <L text={'Not a rectangle.'} />
              </b>{' '}
              <L text={'The only national flag that isn’t. Wave it.'} />
            </p>
          </div>
          <div className="nb-cell nb-time">
            <p className="t-label">
              <Term id="npt">
                <L text={'Nepal time'} />
              </Term>
            </p>
            <p className="nb-clock">{localDigits(formatNptClock24(now))}</p>
            <p className="nb-text">
              {c('UTC+5:45. Yes, forty-five.')} {relativeText}
            </p>
          </div>
          <div className="nb-cell nb-cal">
            <p className="t-label">
              <Term id="bikram-sambat">
                <L text={'Today, Bikram Sambat'} />
              </Term>
            </p>
            <p className="nb-bs font-deva">{world.bs.np}</p>
            <p className="nb-text">
              {lang === 'en' ? world.bs.en : world.bs.np}.{' '}
              {c('Nepal is already in {year}.', { year: localDigits(world.bs.year) })}{' '}
              {nextNY
                ? c('New year {year} in {days} days.', {
                    year: localDigits(world.bs.year + 1),
                    days: localDigits(daysBetween(world.npt.iso, nextNY.peak)),
                  })
                : ''}
            </p>
          </div>
          <div className="nb-cell nb-everest">
            <p className="t-label">
              <Term id="everest">
                <L text={'Sagarmatha'} />
              </Term>
            </p>
            <p className="nb-height">
              8,848.86<span>m</span>
            </p>
            <p className="nb-text">
              <L
                text={
                  'Measured again in 2020, by Nepal and China together. The top of the world sits on Nepal’s northern border.'
                }
              />
            </p>
          </div>
        </div>
      </div>
        <div className="wrap">
          <NepalUnseenArchive npt={world.npt} />
        </div>
        <div className="wrap">
          <NepalCabinet />
        </div>
      <Band className="band-bottom" />
    </section>
  );
}
