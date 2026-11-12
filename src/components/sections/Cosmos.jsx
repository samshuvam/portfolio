import { useEffect, useRef, useState } from 'react';
import { ShootingStarIcon, SparkleIcon, PlayIcon, PauseIcon } from '@phosphor-icons/react';
import { useLang, localDigits } from '../../i18n';
import { Term } from '../ui/Term';
import { virgoLines, virgoNamed, virgoField } from '../../data/kanya';
import { setGrid } from '../../lib/grid';
import { findEgg, noteJoke } from '../../lib/eggs';
import { reducedMotion } from '../../lib/motion';
import { sound } from '../../lib/sound';
import './kanya.css';
import './cosmos.css';

const STAR_META = {
  Spica: {
    sub: 'α Virginis · Chitra Nakshatra',
    dist: '250 ly',
    spec: 'B1 III-IV · Blue Giant Binary',
    color: '#b9d8ff',
    note: {
      en: 'Brightest jewel of Kanya (Virgo) and anchor of Chitra ("the bright one") in Vedic astronomy—shining with the luminosity of 20,000 Suns.',
      ne: 'कन्या (Virgo) को सबैभन्दा चम्किलो तारा र वैदिक ज्योतिषको चित्रा नक्षत्रको आधार—सूर्यभन्दा २०,००० गुणा चम्किलो।',
      mai: 'कन्या (Virgo) केर सभसँ चमकैत तारा आ चित्रा नक्षत्रक आधार—सूर्यसँ २०,००० गुना बेसी प्रखर।',
    },
  },
  Porrima: {
    sub: 'γ Virginis · Twin F-Type Binary',
    dist: '38.1 ly',
    spec: 'F0V + F0V · Equal Twin Stars',
    color: '#fff4da',
    note: {
      en: 'Two nearly identical white-gold stars orbiting each other every 169 years at the heart of the constellation.',
      ne: 'तारापुञ्जको मुटुमा हरेक १६९ वर्षमा एकअर्कालाई परिक्रमा गर्ने दुई उस्तै सेता–सुनौला ताराहरू।',
      mai: 'तारामण्डलक हृदयमे हर १६९ बरख पर एक-दोसराकेँ घुमैत दू समान उज्जर–सुनहुल तारा।',
    },
  },
  Vindemiatrix: {
    sub: 'ε Virginis · Yellow-Gold Giant',
    dist: '109.6 ly',
    spec: 'G8 III · Golden Giant',
    color: '#ffe1a0',
    note: {
      en: 'A warm golden giant whose heliacal rising historically announced the autumn harvest.',
      ne: 'न्यानो सुनौलो विशाल तारा, जसको उदयले प्राचीन कालमा शरद ऋतुको फसलको संकेत दिन्थ्यो।',
      mai: 'गरम सुनहुल विशाल तारा, जकर उदय प्राचीन कालमे शरदक कटनीक संकेत दैत छल।',
    },
  },
  Zavijava: {
    sub: 'β Virginis · Einstein’s 1922 Eclipse Star',
    dist: '35.6 ly',
    spec: 'F9V · Solar Neighbour',
    color: '#fff6e5',
    note: {
      en: 'During the 1922 total solar eclipse, starlight bending past the Sun near Zavijava helped confirm General Relativity.',
      ne: 'सन् १९२२ को सूर्यग्रहणमा यस ताराको किरणको झुकावले आइन्स्टाइनको सापेक्षतावाद प्रमाणित गर्न सघायो।',
      mai: '१९२२ केर सूर्यग्रहणमे एहि ताराक प्रकाशक मोड़ आइन्स्टाइनक सापेक्षतावाद प्रमाणित करबामे सहायक भेल।',
    },
  },
  Heze: {
    sub: 'ζ Virginis · Rapid Rotator',
    dist: '74.1 ly',
    spec: 'A3V · White Main-Sequence',
    color: '#dce9ff',
    note: {
      en: 'Spins over a hundred times faster than our Sun, accompanied by a faint red-dwarf companion.',
      ne: 'हाम्रो सूर्यभन्दा सय गुणा छिटो घुम्ने सेतो तारा, जसको साथमा मधुरो रातो साथी तारा छ।',
      mai: 'हमर सूर्यसँ सय गुना तेज घुमैत उज्जर तारा, जकर संग एकटा मद्धिम लाल तारा अछि।',
    },
  },
};

const GALAXIES = {
  M87: {
    title: 'Messier 87 · Virgo A',
    meta: '53.5 million ly · Supergiant Elliptical + Relativistic Jet',
    url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-87/',
    desc: {
      en: 'Home to M87*, the first black hole ever imaged—launching a 5,000-light-year plasma jet across the Virgo Cluster.',
      ne: 'तस्बिर खिचिएको पहिलो ब्ल्याक होल M87* को घर—जसले ५,००० प्रकाशवर्ष लामो नीलो प्लाज्मा जेट अन्तरिक्षमा फ्याँक्छ।',
      mai: 'चित्र खींचल पहिल ब्लैक होल M87* केर घर—जे ५,००० प्रकाशवर्ष नमहर नील प्लाज्मा जेट छोड़ैत अछि।',
    },
  },
  M104: {
    title: 'Messier 104 · Sombrero Galaxy',
    meta: '29.3 million ly · Edge-on Dust-Lane Spiral',
    url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-104/',
    desc: {
      en: 'A luminous core wrapped in a razor-sharp symmetric dust ring along the southern border of Virgo.',
      ne: 'कन्या तारापुञ्जको दक्षिणी सिमानामा तीक्ष्ण धुलोको घेराभित्र चम्किरहेको भव्य चक्राकार आकाशगंगा।',
      mai: 'कन्या तारामण्डलक दक्षिणी सीमा पर धूरिक घेरामे चमकैत भव्य आकाशगंगा।',
    },
  },
  M60: {
    title: 'Messier 60 & NGC 4647',
    meta: '55 million ly · Interacting Galaxy Pair (Arp 116)',
    url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-60/',
    desc: {
      en: 'A golden elliptical giant dancing beside a delicate blue spiral neighbour deep inside the Virgo Cluster.',
      ne: 'कन्या समूहभित्र नीलो चक्राकार छिमेकी आकाशगंगाको छेउमा चम्किरहेको सुनौलो विशाल आकाशगंगा।',
      mai: 'कन्या समूहक भीतर नील पड़ोसी आकाशगंगाक बगलमे चमकैत सुनहुल विशाल आकाशगंगा।',
    },
  },
};

const RECORD_GREETINGS = [
  '“Namaste” — Nepali greeting aboard Voyager (1977)',
  '“Hello from the children of Planet Earth”',
  '“Peace and happiness to all who live in the universe”',
  'Pulsar map: 14 cosmic lighthouses pointing home',
];

const copy = {
  en: {
    kicker: 'EARTH SIGN · कन्या — KANYA (VIRGO)',
    title: 'Feet on earth. Eyes on the stars.',
    lede: 'My Earth sign is Kanya (Virgo)—ruled by Budh (Mercury). I love the grounded side: quiet routines, noticing small details, and keeping systems in order. Looking up at Virgo’s stars is the reminder to dream bigger.',
    tabs: ['01 · Kanya (Virgo) Star Chart', '02 · Virgo Deep Field', '03 · Voyager Golden Record'],
    chart: 'Explore Kanya (Virgo)',
    hint: 'Click any named star or chip, drag magnification, launch a shooting star, or press G for the 8px Kanya alignment grid.',
    lines: 'Constellation filaments',
    wish: 'Make a wish ✦',
    zoom: 'Telescope magnification',
    habit: 'Eight grounded Kanya (Virgo) habits.',
    turn: 'Flip card',
    label: 'Earth-sign evidence',
    source: 'Explore at NASA',
    record: 'The Voyager Golden Record',
    recordText:
      'In 1977, Voyager 1 & 2 left Earth carrying a 12-inch gold-plated copper disc of human voices, greetings in 55 languages, music, and pulsar coordinates.',
    hello: 'Spin the Golden Record',
    pause: 'Pause turntable',
    helloText: 'Stylus engaged at 16⅔ RPM. Broadcasting Earth’s mixtape across interstellar space.',
    field: 'Beyond the stars: the Virgo Cluster.',
    composed: 'Interactive celestial coordinates (J2000 RA/Dec) with live multi-spectral starlight.',
    habits: [
      ['Window seat', 'Will negotiate for a window seat, then spend the whole flight staring outside.'],
      ['Green, quietly', 'Favourite colour: green. Apparently it has made its way into every button.'],
      ['A little order', 'Straightens a crooked thing before noticing he has done it.'],
      ['Overthinking', 'Can plan a whole route and still overthink a simple “hi”.'],
      ['Chiya time', 'Some conversations need another cup before they need an answer.'],
      ['Keeps the little things', 'A view, a ticket, a funny line from a friend. Small things become souvenirs.'],
      ['Single, currently', 'Seat 1B is available. Kalyani, this is a very subtle announcement.'],
      ['Curious by default', 'A quick question has a habit of becoming a very long rabbit hole.'],
    ],
  },
  ne: {
    kicker: 'पृथ्वी राशि (EARTH SIGN) · कन्या (VIRGO)',
    title: 'खुट्टा धरतीमा। आँखा तारातिर।',
    lede: 'मेरो पृथ्वी राशि कन्या (Virgo) हो—बुध ग्रहद्वारा सञ्चालित। साना दिनचर्या, मसिना विवरण चिन्ने र प्रणाली मिलाउने बानी मन पर्छ। आकाशका ताराहरू ठूलो सपना देख्ने निम्तो हुन्।',
    tabs: ['०१ · कन्या (Virgo) तारा नक्सा', '०२ · गहिरो अन्तरिक्ष', '०३ · भ्वायजर सुनौलो रेकर्ड'],
    chart: 'कन्या (Virgo) आकाश',
    hint: 'कुनै तारा छान्नुहोस्, टुट्दो तारा उडाउनुहोस् वा G थिचेर कन्या ग्रिड हेर्नुहोस्।',
    lines: 'तारा रेखा जोड्नुहोस्',
    wish: 'इच्छा माग्नुहोस् ✦',
    zoom: 'टेलिस्कोप जुम',
    habit: 'कन्या (Virgo) का आठ साना बानीहरू।',
    turn: 'पल्टाउनुहोस्',
    label: 'पृथ्वी राशि प्रमाण',
    source: 'NASA मा हेर्नुहोस्',
    record: 'भ्वायजरको सुनौलो रेकर्ड',
    recordText:
      'सन् १९७७ मा दुवै भ्वायजर यानले ५५ भाषाका अभिवादन, संगीत र पृथ्वीका ध्वनि कुँदिएको सुनौलो रेकर्ड अन्तरिक्षमा लगे।',
    hello: 'सुनौलो रेकर्ड घुमाउनुहोस्',
    pause: 'रोक्नुहोस्',
    helloText: 'रेकर्ड घुम्दैछ—अँध्यारो अन्तरिक्ष पारि पृथ्वीको नमस्कार।',
    field: 'तारापारि: कन्या आकाशगंगा समूह।',
    composed: 'खगोलीय निर्देशाङ्क (RA/Dec) र जीवन्त बहु-रङ्गी तारापुञ्ज।',
    habits: [
      ['झ्यालको सिट', 'झ्यालको सिट माग्छु अनि उडानभरि बाहिर हेरिरहन्छु।'],
      ['शान्त हरियो', 'मन पर्ने रङ हरियो। बिस्तारै सबै बटनसम्म आइपुग्यो।'],
      ['अलिकति क्रम', 'बाङ्गो चिज थाहै नपाई सीधा पारिदिन्छु।'],
      ['धेरै सोचाइ', 'पूरै बाटोको योजना बनाउन सक्छु तर एउटा “हाई” मा अड्किन्छु।'],
      ['चिया समय', 'कतिपय कुराकानीलाई उत्तरभन्दा अर्को कप चाहिन्छ।'],
      ['साना सम्झना', 'दृश्य, टिकट, साथीको रमाइलो कुरा। साना चिज सम्झना बन्छन्।'],
      ['अहिले एक्लै', 'सिट 1B खाली छ। कल्याणी, यो निकै सूक्ष्म घोषणा हो।'],
      ['सधैँ जिज्ञासु', 'सानो प्रश्नले प्रायः लामो खोजको बाटो खोल्छ।'],
    ],
  },
  mai: {
    kicker: 'पृथ्वी राशि (EARTH SIGN) · कन्या (VIRGO)',
    title: 'पएर धरती पर। आँखि तारा दिस।',
    lede: 'हमर पृथ्वी राशि कन्या (Virgo) अछि—बुध ग्रहसँ संचालित। छोट दिनचर्या, बारीक बात देखब आ प्रणाली मिलायब नीक लगैत अछि। आकाशक तारा पैघ सपना देखबाक निमन्त्रण अछि।',
    tabs: ['०१ · कन्या (Virgo) तारा नक्शा', '०२ · गहिर अन्तरिक्ष', '०३ · वॉयजर सुनहुल रेकॉर्ड'],
    chart: 'कन्या (Virgo) आकाश',
    hint: 'तारा चुनू, टूटैत तारा छोड़ू वा G दबा कऽ कन्या ग्रिड देखू।',
    lines: 'तारा रेखा जोड़ू',
    wish: 'कामना करू ✦',
    zoom: 'टेलिस्कोप विस्तार',
    habit: 'कन्या (Virgo) केर आठ छोट आदति।',
    turn: 'पलटू',
    label: 'पृथ्वी राशि प्रमाण',
    source: 'NASA मे देखू',
    record: 'वॉयजरक सुनहुल रेकॉर्ड',
    recordText:
      '१९७७ मे दुनू वॉयजर यान ५५ भाषाक अभिवादन, संगीत आ पृथ्वीक ध्वनि लऽ कऽ अनन्त अन्तरिक्षमे गेल।',
    hello: 'सुनहुल रेकॉर्ड घुमाउ',
    pause: 'रोकू',
    helloText: 'रेकॉर्ड घुमि रहल अछि—अन्हारक पार पृथ्वीक प्रणाम।',
    field: 'ताराक पार: कन्या आकाशगंगा समूह।',
    composed: 'खगोलीय निर्देशाङ्क (RA/Dec) आ जीवन्त तारापुञ्ज।',
    habits: [
      ['खिड़कीक सीट', 'खिड़कीक सीट मांगि कऽ पूरा उड़ान बाहर देखैत रहैत छी।'],
      ['शान्त हरियर', 'मनपसन्द रंग हरियर। आब सब बटन धरि पहुँचि गेल।'],
      ['कनेक क्रम', 'टेढ़ चीज बिना सोचने सीधा कऽ दैत छी।'],
      ['बेसी सोचब', 'पूरा रस्ताक योजना बनबैत छी मुदा एकटा “हाई” पर अटकैत छी।'],
      ['चायक समय', 'किछु गप्पकेँ उत्तरसँ पहिने दोसर कप चाही।'],
      ['छोट याद', 'दृश्य, टिकट, मित्रक मजेदार बात। छोट चीज याद बनैत अछि।'],
      ['एखन अकेला', 'सीट 1B खाली अछि। कल्याणी, ई बहुत सूक्ष्म घोषणा अछि।'],
      ['सदिखन उत्सुक', 'छोट प्रश्न प्रायः लम्बा खोज बनि जाइत अछि।'],
    ],
  },
};

const px = (ra) => (232 - ra) * 9.6 + 24;
const py = (dec) => (18 - dec) * 9.2 + 28;

// Precomputed spectral colors for zero-allocation canvas starfield
const SPECTRAL = ['#cfe3ff', '#e8f0ff', '#fff7e6', '#ffe3b3', '#b8eed0', '#d8dcff'];

function StarfieldCanvas({ warpSignal, wishSignal, pointerRef }) {
  const canvasRef = useRef(null);
  const stateRef = useRef({ warp: 0, meteors: [] });

  useEffect(() => {
    if (warpSignal > 0) stateRef.current.warp = 1;
  }, [warpSignal]);

  useEffect(() => {
    if (wishSignal > 0) {
      stateRef.current.meteors.push({
        x: 0.15 + Math.random() * 0.55,
        y: 0.08 + Math.random() * 0.28,
        vx: 0.48 + Math.random() * 0.22,
        vy: 0.22 + Math.random() * 0.14,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.35,
        bright: 1.25,
      });
    }
  }, [wishSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reduce = reducedMotion();
    const COUNT = 260;
    const stars = Array.from({ length: COUNT }, (_, i) => ({
      x: ((i * 137.5077) % 1000) / 1000,
      y: ((i * i * 19.31 + i * 47.7) % 1000) / 1000,
      z: 0.25 + ((i * 73) % 100) / 133,
      r: 0.45 + (i % 6) * 0.26,
      phase: (i * 1.71) % (Math.PI * 2),
      speed: 0.9 + (i % 7) * 0.38,
      color: SPECTRAL[i % SPECTRAL.length],
    }));

    let w = 640;
    let h = 420;
    let dpr = 1;
    let raf = 0;
    let visible = false;
    let last = 0;
    let nextAutoMeteor = 3.2;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };

    const draw = (now) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      const t = now * 0.001;

      const st = stateRef.current;
      st.warp = Math.max(0, st.warp - dt * 2.1);

      if (!reduce) {
        nextAutoMeteor -= dt;
        if (nextAutoMeteor <= 0 && st.meteors.length < 3) {
          nextAutoMeteor = 4.2 + Math.random() * 5.5;
          st.meteors.push({
            x: 0.1 + Math.random() * 0.65,
            y: 0.05 + Math.random() * 0.32,
            vx: 0.38 + Math.random() * 0.22,
            vy: 0.18 + Math.random() * 0.14,
            life: 0,
            maxLife: 0.75 + Math.random() * 0.35,
            bright: 0.9,
          });
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Soft celestial nebula wash
      const neb = ctx.createRadialGradient(w * 0.54, h * 0.46, 10, w * 0.54, h * 0.46, w * 0.55);
      neb.addColorStop(0, 'rgba(130, 210, 175, 0.11)');
      neb.addColorStop(0.55, 'rgba(72, 95, 165, 0.07)');
      neb.addColorStop(1, 'rgba(8, 16, 22, 0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, w, h);

      const pxOff = (pointerRef.current?.x || 0) * 14;
      const pyOff = (pointerRef.current?.y || 0) * 10;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const warp = st.warp;

      for (let i = 0; i < COUNT; i++) {
        const s = stars[i];
        const sx = (s.x * w + pxOff * s.z + w) % w;
        const sy = (s.y * h + pyOff * s.z + h) % h;
        const tw = reduce ? 0.75 : 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));

        if (warp > 0.04 && !reduce) {
          const dx = sx - cx;
          const dy = sy - cy;
          const streak = 1 + warp * 0.16 * s.z;
          ctx.strokeStyle = s.color;
          ctx.globalAlpha = Math.min(1, tw * (0.55 + warp * 0.45));
          ctx.lineWidth = s.r * 1.15;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(cx + dx * streak, cy + dy * streak);
          ctx.stroke();
        } else {
          ctx.fillStyle = s.color;
          ctx.globalAlpha = tw * 0.9;
          ctx.beginPath();
          ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Animated shooting stars / meteors
      for (let i = st.meteors.length - 1; i >= 0; i--) {
        const m = st.meteors[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          st.meteors.splice(i, 1);
          continue;
        }
        const p = m.life / m.maxLife;
        const alpha = Math.sin(p * Math.PI) * m.bright;
        const headX = (m.x + m.vx * m.life) * w;
        const headY = (m.y + m.vy * m.life) * h;
        const tailX = headX - m.vx * 0.16 * w;
        const tailY = headY - m.vy * 0.16 * h;

        const grad = ctx.createLinearGradient(headX, headY, tailX, tailY);
        grad.addColorStop(0, `rgba(255, 252, 235, ${Math.min(1, alpha)})`);
        grad.addColorStop(0.35, `rgba(163, 225, 195, ${Math.min(1, alpha * 0.65)})`);
        grad.addColorStop(1, 'rgba(163, 225, 195, 0)');
        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(headX, headY);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.beginPath();
        ctx.arc(headX, headY, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (!reduce) raf = requestAnimationFrame(draw);
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (reduce) draw(performance.now());
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !raf) {
          last = 0;
          raf = requestAnimationFrame(draw);
        } else if (!visible && raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { rootMargin: '100px' },
    );
    io.observe(canvas);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [pointerRef]);

  return <canvas ref={canvasRef} className="cosmos-starfield-canvas" aria-hidden="true" />;
}

function Habit({ item, index, l, lang }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="trait">
      <button
        type="button"
        className={`trait-inner${open ? ' is-flipped' : ''}`}
        aria-pressed={open}
        aria-label={`${item[0]}. ${open ? item[1] : l.turn}`}
        onClick={() => {
          sound.click();
          setOpen(!open);
          if (!open) noteJoke(`kanya-habit-${index}`);
        }}
      >
        <span className="trait-face trait-front" aria-hidden={open}>
          <span className="trait-n">{localDigits(`0${index + 1}`, lang)}</span>
          <span className="trait-name">{item[0]}</span>
          <span className="trait-cta">{l.turn}</span>
        </span>
        <span className="trait-face trait-back" aria-hidden={!open}>
          <span className="trait-ev-label">{l.label}</span>
          <span className="trait-ev">{item[1]}</span>
        </span>
      </button>
    </li>
  );
}

export default function Cosmos() {
  const lang = useLang();
  const l = copy[lang] || copy.en;

  const [tab, setTab] = useState(0);
  const [lines, setLines] = useState(true);
  const [zoom, setZoom] = useState(1.05);
  const [selected, setSelected] = useState('Spica');
  const [galaxy, setGalaxy] = useState('M87');
  const [record, setRecord] = useState(false);
  const [greetIdx, setGreetIdx] = useState(0);
  const [visited, setVisited] = useState([0]);
  const [warpSignal, setWarpSignal] = useState(0);
  const [wishSignal, setWishSignal] = useState(0);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const on = (e) => setLines(Boolean(e.detail));
    document.addEventListener('ss-star-chart', on);
    return () => document.removeEventListener('ss-star-chart', on);
  }, []);

  useEffect(() => {
    if (!record) return undefined;
    const id = window.setInterval(() => {
      setGreetIdx((g) => (g + 1) % RECORD_GREETINGS.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [record]);

  const switchTab = (i) => {
    if (i === tab) return;
    sound.whoosh?.(0.22);
    setTab(i);
    setWarpSignal((w) => w + 1);
    setVisited((v) => {
      const n = [...new Set([...v, i])];
      if (n.length === 3) findEgg('cosmos');
      return n;
    });
  };

  const makeWish = () => {
    sound.bowl?.();
    setWishSignal((w) => w + 1);
  };

  const starObj = virgoNamed.find((s) => s.name === selected) || virgoNamed[0];
  const starInfo = STAR_META[selected] || STAR_META.Spica;
  const galInfo = GALAXIES[galaxy] || GALAXIES.M87;

  return (
    <section id="kanya" className="kanya cosmos" aria-labelledby="kanya-title">
      <div className="kanya-sky" aria-hidden="true" />
      <div className="wrap kanya-content">
        <header className="cosmos-head">
          <p className="t-label">
            <Term id="kanya">{l.kicker}</Term>
          </p>
          <h2 className="t-display" id="kanya-title">
            {l.title}
          </h2>
          <p className="t-lede">{l.lede}</p>
        </header>

        <div className="cosmos-toolbar">
          <div className="cosmos-tabs" role="group" aria-label={l.chart}>
            {l.tabs.map((name, i) => (
              <button
                type="button"
                className="chip"
                aria-pressed={tab === i}
                onClick={() => switchTab(i)}
                key={name}
              >
                {name}
                <span aria-hidden="true">{visited.includes(i) ? ' ✦' : ''}</span>
              </button>
            ))}
          </div>

          <button type="button" className="chip cosmos-wish-btn" onClick={makeWish}>
            <ShootingStarIcon size={15} weight="duotone" aria-hidden="true" />
            <span>{l.wish}</span>
          </button>
        </div>

        <div className="observatory">
          <div
            className="cosmos-window"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              pointerRef.current = {
                x: ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1,
                y: ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1,
              };
            }}
            onClick={(e) => {
              if (e.target.tagName === 'svg' || e.target.tagName === 'canvas') makeWish();
            }}
          >
            <StarfieldCanvas warpSignal={warpSignal} wishSignal={wishSignal} pointerRef={pointerRef} />

            <svg
              viewBox="0 0 640 420"
              role="img"
              aria-label={tab === 0 ? l.chart : tab === 1 ? l.field : l.record}
              className={`cosmos-space mode-${tab}`}
            >
              <defs>
                <radialGradient id="cosmos-glow">
                  <stop stopColor="#a3d9b7" stopOpacity="0.52" />
                  <stop offset="0.5" stopColor="#7fb8ff" stopOpacity="0.18" />
                  <stop offset="1" stopColor="#a3d9b7" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="galaxy-core">
                  <stop offset="0%" stopColor="#fff9e8" stopOpacity="0.98" />
                  <stop offset="38%" stopColor="#f3cf98" stopOpacity="0.52" />
                  <stop offset="75%" stopColor="#7ba4d9" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#7ba4d9" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Celestial coordinate reticle grid */}
              <g className="cosmos-reticle-grid" opacity="0.16">
                <circle cx="320" cy="210" r="175" fill="none" stroke="#9ecbb2" strokeDasharray="3 6" />
                <circle cx="320" cy="210" r="115" fill="none" stroke="#9ecbb2" strokeDasharray="2 8" />
                <line x1="80" y1="210" x2="560" y2="210" stroke="#9ecbb2" strokeWidth="0.6" />
                <line x1="320" y1="30" x2="320" y2="390" stroke="#9ecbb2" strokeWidth="0.6" />
              </g>

              {/* TAB 0: KANYA (VIRGO) CONSTELLATION STAR CHART */}
              {tab === 0 && (
                <g
                  className="cosmos-stage-group"
                  style={{
                    transformOrigin: '320px 210px',
                    transform: `scale(${zoom})`,
                    transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  {virgoField.map(([ra, dec, mag], i) => (
                    <circle
                      key={i}
                      cx={px(ra)}
                      cy={py(dec)}
                      r={Math.max(0.75, 3.8 - mag * 0.6)}
                      fill={i % 3 === 0 ? '#cfe2ff' : i % 3 === 1 ? '#fff4de' : '#d6f5e3'}
                      opacity={0.55 + (i % 4) * 0.12}
                    />
                  ))}

                  {lines &&
                    virgoLines.map((seg, i) => {
                      const dPath = seg.map(([ra, dec], j) => `${j ? 'L' : 'M'}${px(ra).toFixed(1)} ${py(dec).toFixed(1)}`).join(' ');
                      return (
                        <g key={i}>
                          <path className="virgo-line-glow" d={dPath} />
                          <path className="virgo-line" d={dPath} pathLength="100" />
                        </g>
                      );
                    })}

                  {virgoNamed.map((s) => {
                    const sx = px(s.ra);
                    const sy = py(s.dec);
                    const isSel = selected === s.name;
                    const spike = s.name === 'Spica' ? 17 : 11;
                    const sCol = STAR_META[s.name]?.color || '#ffffff';
                    return (
                      <g
                        key={s.name}
                        className={`virgo-star-node ${isSel ? 'is-selected' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          sound.click();
                          setSelected(s.name);
                        }}
                      >
                        <circle cx={sx} cy={sy} r={isSel ? 34 : 18} fill="url(#cosmos-glow)" />
                        {isSel && (
                          <circle
                            cx={sx}
                            cy={sy}
                            r="20"
                            fill="none"
                            stroke="#a3d9b7"
                            strokeWidth="1.1"
                            strokeDasharray="4 3"
                            className="virgo-target-ring"
                          />
                        )}
                        {/* JWST 4-point optical diffraction spikes */}
                        <path
                          d={`M${sx - spike} ${sy}H${sx + spike}M${sx} ${sy - spike}V${sy + spike}`}
                          stroke={sCol}
                          strokeWidth={isSel ? 1.25 : 0.8}
                          opacity={isSel ? 0.95 : 0.6}
                        />
                        <circle cx={sx} cy={sy} r={isSel ? 5.2 : s.name === 'Spica' ? 4.2 : 3.1} fill={sCol} />
                        <circle cx={sx} cy={sy} r="16" fill="transparent" style={{ cursor: 'pointer' }} />
                        <text x={sx + 11} y={sy - 9} className="virgo-label">
                          {s.name}
                          {s.alt ? ` (${s.alt})` : ''}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}

              {/* TAB 1: VIRGO CLUSTER DEEP FIELD (M87, M104 Sombrero, M60) */}
              {tab === 1 && (
                <g className="cosmos-stage-group" transform="translate(320 210)">
                  {galaxy === 'M87' && (
                    <g className="galaxy-render">
                      <ellipse rx="140" ry="112" fill="url(#galaxy-core)" />
                      {Array.from({ length: 180 }, (_, i) => {
                        const a = i * 2.39996;
                        const r = Math.sqrt(i) * 7.8;
                        return (
                          <circle
                            key={i}
                            cx={Math.cos(a) * r * 1.15}
                            cy={Math.sin(a) * r * 0.88}
                            r={0.6 + (1 - i / 180) * 1.6}
                            fill="#ffefd2"
                            opacity={0.2 + (1 - i / 180) * 0.55}
                          />
                        );
                      })}
                      {/* Relativistic M87* supermassive black hole plasma jet */}
                      <path d="M0 0L-152 -74" stroke="#7ec8ff" strokeWidth="5.5" strokeLinecap="round" opacity="0.28" />
                      <path d="M0 0L-146 -71" stroke="#c8ecff" strokeWidth="2.1" strokeLinecap="round" opacity="0.9" />
                      <circle cx="-68" cy="-33" r="3.2" fill="#e3f6ff" />
                      <circle cx="-112" cy="-54" r="2.4" fill="#bde6ff" />
                      <circle r="9" fill="#fffaf0" />
                    </g>
                  )}

                  {galaxy === 'M104' && (
                    <g className="galaxy-render" transform="rotate(-11)">
                      <ellipse rx="158" ry="62" fill="url(#galaxy-core)" />
                      <ellipse rx="168" ry="24" fill="#ffe9c4" opacity="0.55" />
                      {/* Iconic Sombrero dark equatorial dust lane */}
                      <path
                        d="M-172 3 Q0 24 172 3 Q0 14 -172 3Z"
                        fill="#091318"
                        stroke="#8a6845"
                        strokeWidth="0.8"
                        opacity="0.92"
                      />
                      <circle r="16" fill="#fff8e6" opacity="0.92" />
                    </g>
                  )}

                  {galaxy === 'M60' && (
                    <g className="galaxy-render">
                      <g transform="translate(-38 14)">
                        <ellipse rx="98" ry="84" fill="url(#galaxy-core)" />
                        <circle r="11" fill="#fff7e2" />
                      </g>
                      {/* Companion spiral NGC 4647 */}
                      <g transform="translate(76 -42) rotate(24)" className="galaxy-spin-slow">
                        <ellipse rx="46" ry="34" fill="url(#cosmos-glow)" />
                        <path
                          d="M-32 -8 Q-10 -26 22 -10 Q38 4 16 20 M32 8 Q10 26 -22 10 Q-38 -4 -16 -20"
                          fill="none"
                          stroke="#b9e2ff"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          opacity="0.72"
                        />
                        <circle r="5" fill="#e8f4ff" />
                      </g>
                    </g>
                  )}
                </g>
              )}

              {/* TAB 2: VOYAGER GOLDEN RECORD TURNTABLE */}
              {tab === 2 && (
                <g className="cosmos-stage-group" transform="translate(320 210)">
                  <g className={record ? 'voyager-disc is-spinning' : 'voyager-disc'}>
                    <circle r="132" fill="#9a6f25" />
                    <circle r="126" fill="#d4a84f" />
                    {Array.from({ length: 34 }, (_, i) => (
                      <circle
                        key={i}
                        r={42 + i * 2.35}
                        fill="none"
                        stroke={i % 2 ? '#b08232' : '#f1da9c'}
                        strokeWidth="0.65"
                      />
                    ))}
                    {/* Pulsar radial starburst etched on cover */}
                    <g stroke="#7a5314" strokeWidth="0.9" opacity="0.72">
                      {[0, 28, 54, 88, 122, 155, 198, 232, 274, 315].map((deg) => (
                        <line
                          key={deg}
                          x1="0"
                          y1="0"
                          x2={Math.cos((deg * Math.PI) / 180) * 112}
                          y2={Math.sin((deg * Math.PI) / 180) * 112}
                          strokeDasharray="4 2"
                        />
                      ))}
                    </g>
                    <circle r="38" fill="#132821" stroke="#f3dc9e" strokeWidth="1.2" />
                    <circle r="5" fill="#f5dfaa" />
                    <text y="-14" textAnchor="middle" fill="#f3dc9e" fontSize="6.8" fontFamily="var(--font-mono)">
                      VOYAGER 1977
                    </text>
                    <text y="21" textAnchor="middle" fill="#a3d9b7" fontSize="6" fontFamily="var(--font-mono)">
                      SOUNDS OF EARTH
                    </text>
                  </g>
                  {/* Tonearm */}
                  <g
                    transform={record ? 'translate(148 -98) rotate(24)' : 'translate(148 -98) rotate(4)'}
                    style={{ transition: 'transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)' }}
                  >
                    <circle r="9" fill="#d9e4de" />
                    <path d="M0 0 L-36 128 L-48 140" fill="none" stroke="#e5efe9" strokeWidth="3.2" strokeLinecap="round" />
                    <rect x="-53" y="136" width="10" height="7" rx="1.5" fill="#f5dfaa" />
                  </g>
                </g>
              )}
            </svg>

            {/* Live Bottom Astrometry / Broadcast Bar */}
            <div className="cosmos-telemetry">
              {tab === 0 && (
                <>
                  <span>
                    RA {localDigits(starObj.ra.toFixed(2), lang)}° · DEC {localDigits(starObj.dec.toFixed(2), lang)}°
                  </span>
                  <span>
                    MAG {localDigits(starObj.mag, lang)} · {starInfo.dist}
                  </span>
                </>
              )}
              {tab === 1 && (
                <>
                  <span>{galInfo.title}</span>
                  <span>{galInfo.meta}</span>
                </>
              )}
              {tab === 2 && (
                <>
                  <span>{record ? '16⅔ RPM · LIVE TRANSMISSION' : 'NASA JPL · INTERSTELLAR ARCHIVE'}</span>
                  <span>{RECORD_GREETINGS[greetIdx]}</span>
                </>
              )}
            </div>
          </div>

          <div className="cosmos-panel">
            {tab === 0 ? (
              <>
                <p className="t-label">KANYA (VIRGO) · 01</p>
                <h3>
                  {selected}
                  {starObj.alt ? <span className="cosmos-star-alt"> ({starObj.alt})</span> : null}
                </h3>
                <p className="cosmos-coordinate">
                  {starInfo.sub} · {starInfo.spec}
                </p>
                <p>{starInfo.note[lang] || starInfo.note.en}</p>

                <div className="star-choices" role="group" aria-label="Named stars in Virgo">
                  {virgoNamed.map((s) => (
                    <button
                      className="chip"
                      type="button"
                      key={s.name}
                      aria-pressed={selected === s.name}
                      onClick={() => {
                        sound.click();
                        setSelected(s.name);
                      }}
                    >
                      <SparkleIcon size={12} weight="fill" aria-hidden="true" /> {s.name}
                    </button>
                  ))}
                </div>

                <label className="cosmos-zoom-label">
                  <span>
                    {l.zoom}: <b>{localDigits(zoom.toFixed(2), lang)}×</b>
                  </span>
                  <input
                    type="range"
                    min="0.9"
                    max="1.65"
                    step="0.05"
                    value={zoom}
                    onChange={(e) => setZoom(+e.target.value)}
                  />
                </label>

                <div className="cosmos-panel-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    aria-pressed={lines}
                    onClick={() => {
                      const next = !lines;
                      setLines(next);
                      setGrid(next);
                    }}
                  >
                    {l.lines}
                  </button>
                </div>
                <p className="t-small">{l.hint}</p>
              </>
            ) : tab === 1 ? (
              <>
                <p className="t-label">VIRGO CLUSTER · 02</p>
                <h3>{galInfo.title}</h3>
                <p className="cosmos-coordinate">{galInfo.meta}</p>
                <p>{galInfo.desc[lang] || galInfo.desc.en}</p>
                <div className="star-choices" role="group" aria-label="Galaxies">
                  {Object.keys(GALAXIES).map((g) => (
                    <button
                      className="chip"
                      key={g}
                      type="button"
                      aria-pressed={galaxy === g}
                      onClick={() => {
                        sound.whoosh?.(0.18);
                        setGalaxy(g);
                        setWarpSignal((w) => w + 1);
                      }}
                    >
                      {g === 'M104' ? 'M104 Sombrero' : g}
                    </button>
                  ))}
                </div>
                <a href={galInfo.url} target="_blank" rel="noreferrer">
                  {l.source} ↗
                </a>
                <p className="t-small">{l.composed}</p>
              </>
            ) : (
              <>
                <p className="t-label">VOYAGER GOLDEN RECORD · 03</p>
                <h3>{record ? l.hello : l.record}</h3>
                <p>{record ? l.helloText : l.recordText}</p>
                <button
                  type="button"
                  className="btn btn-accent"
                  aria-pressed={record}
                  onClick={() => {
                    sound.click();
                    setRecord(!record);
                    findEgg('voyager');
                  }}
                >
                  {record ? <PauseIcon size={16} weight="fill" /> : <PlayIcon size={16} weight="fill" />}
                  <span>{record ? l.pause : l.hello}</span>
                </button>
                <a
                  href="https://science.nasa.gov/mission/voyager/golden-record-contents/"
                  target="_blank"
                  rel="noreferrer"
                >
                  {l.source} ↗
                </a>
              </>
            )}
          </div>
        </div>

        <h3 className="traits-title">{l.habit}</h3>
        <ul className="traits">
          {l.habits.map((item, i) => (
            <Habit key={item[0]} item={item} index={i} l={l} lang={lang} />
          ))}
        </ul>
      </div>
    </section>
  );
}
