import L, { useCopy } from '../../i18n/Text';
import { useLocalize, useLang } from '../../i18n';
import overlay from '../../i18n/content/papers';
import { useEffect, useRef, useState } from 'react';
import { CheckIcon, CopyIcon, SparkleIcon, StampIcon } from '@phosphor-icons/react';
import { papers, bibtex } from '../../data/papers';
import { setState } from '../../lib/store';
import { gsap, reducedMotion } from '../../lib/motion';
import { sound } from '../../lib/sound';
import { MdxArrow, MdxCharText } from '../ui/MdxButton';
import './papers.css';

const PAPER_EXTRAS = {
  'icaii-2026': {
    equation: 'R(t) = exp(-t / S_i)  ·  ΔW = α · LoRA(E_sleep)',
    reviewerNote: {
      en: 'Reviewer #2: "Strong biological grounding. Combines Ebbinghaus retention pruning with asynchronous sleep-phase LoRA consolidation on a single consumer GPU."',
      ne: 'समीक्षक #२: "बलियो जैविक आधार। एउटै GPU मा एबिङहाउस स्मृति काँटछाँट र निद्रा-चरण LoRA एकीकरण जोड्दछ।"',
      mai: 'समीक्षक #२: "मजबूत जैविक आधार। एकटा GPU पर एबिंगहाउस स्मृति छँटाई आ नीन-चरण LoRA एकीकरण केँ जोड़ैत अछि।"',
    },
    stages: [
      {
        code: '01',
        title: { en: 'Episodic Intake', ne: 'एपिसोडिक ग्रहण', mai: 'एपिसोडिक ग्रहण' },
        detail: {
          en: 'Incoming turns enter fast episodic storage with salience-weighted decay timers.',
          ne: 'नयाँ संवादहरू महत्त्व-आधारित क्षय टाइमरको साथ द्रुत स्मृतिमा प्रवेश गर्छन्।',
          mai: 'नव संवाद महत्त्व-आधारित टाइमर संग द्रुत स्मृति मे प्रवेश करैत अछि।',
        },
      },
      {
        code: '02',
        title: { en: 'Async Verification', ne: 'असिङ्क प्रमाणीकरण', mai: 'असिंक प्रमाणीकरण' },
        detail: {
          en: 'Background fact-checker verifies recalled claims without blocking live token streaming.',
          ne: 'पृष्ठभूमि तथ्य-जाँचकर्ताले प्रत्यक्ष संवाद नरोकी दाबीहरू प्रमाणित गर्दछ।',
          mai: 'पृष्ठभूमि तथ्य-जाँचकर्ता प्रत्यक्ष संवाद बिनुने रोकने दाबी प्रमाणित करैत अछि।',
        },
      },
      {
        code: '03',
        title: { en: 'Sleep-Phase LoRA', ne: 'निद्रा-चरण LoRA', mai: 'नीन-चरण LoRA' },
        detail: {
          en: 'High-retention episodic traces distill into compact low-rank adapter weights during idle cycles.',
          ne: 'निष्क्रिय समयमा मुख्य सम्झनाहरू LoRA एडप्टर तौलमा रूपान्तरण हुन्छन्।',
          mai: 'निष्क्रिय समय मे मुख्य स्मृति LoRA एडाप्टर भार मे बदलैत अछि।',
        },
      },
    ],
  },
  'icaast-2024': {
    equation: '∀ i≠j : ‖P_i(t) - P_j(t)‖_4D ≥ d_safe(w_wind)',
    reviewerNote: {
      en: 'Reviewer #1: "Strong 4D spatio-temporal trajectory conflict detection combining GeoPandas waypoint modeling with 96.4% XGBoost flight-safety risk classification."',
      ne: 'समीक्षक #१: "उत्कृष्ट ४डी मार्ग द्वन्द्व पहिचान — GeoPandas र ९६.४% XGBoost जोखिम वर्गीकरणको संयोजन।"',
      mai: 'समीक्षक #१: "उत्कृष्ट ४डी मार्ग द्वन्द्व पहिचान — GeoPandas आ ९६.४% XGBoost जोखिम वर्गीकरणक संयोजन।"',
    },
    stages: [
      {
        code: '01',
        title: { en: '4D Corridor Slot', ne: '४डी मार्ग स्लट', mai: '४डी मार्ग स्लट' },
        detail: {
          en: 'Every flight requests a 4D (x, y, z, t) tube from takeoff vertiport to touchdown pad.',
          ne: 'प्रत्येक उडानले प्रस्थानदेखि अवतरणसम्म ४डी (x, y, z, t) मार्ग माग्छ।',
          mai: 'प्रत्येक उड़ान प्रस्थान सँ अवतरण धरि ४डी (x, y, z, t) मार्ग मंगैत अछि।',
        },
      },
      {
        code: '02',
        title: { en: 'Wake & Wind Solver', ne: 'हावा र तरंग समाधान', mai: 'हवा आ तरंग समाधान' },
        detail: {
          en: 'Separates trajectories dynamically using live urban canyon wind shear and rotor wake buffers.',
          ne: 'शहरी हावाको बहाव अनुसार उडान मार्गहरूलाई सुरक्षित दूरीमा राख्छ।',
          mai: 'शहरी हवाक बहाव अनुसार उड़ान मार्ग केँ सुरक्षित दूरी पर रखैत अछि।',
        },
      },
      {
        code: '03',
        title: { en: 'Vertiport Handoff', ne: 'भर्टिपोर्ट हस्तान्तरण', mai: 'भर्टिपोर्ट हस्तान्तरण' },
        detail: {
          en: 'Sub-250 ms re-slotting when emergency medical drones preempt standard delivery corridors.',
          ne: 'आपतकालीन मेडिकल ड्रोन आउँदा २५० मिलिसेकेन्ड भित्र मार्ग पुनः समायोजन हुन्छ।',
          mai: 'आपतकालीन मेडिकल ड्रोन अयला पर २५० मिलिसेकेन्ड मे मार्ग पुनः समायोजित होइत अछि।',
        },
      },
    ],
  },
};

function handlePaperTilt(e) {
  if (e.pointerType !== 'mouse') return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const px = (e.clientX - r.left) / r.width;
  const py = (e.clientY - r.top) / r.height;
  el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
  el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  el.style.setProperty('--rx', `${((0.5 - py) * 5).toFixed(2)}deg`);
  el.style.setProperty('--ry', `${((px - 0.5) * 6).toFixed(2)}deg`);
}

function resetPaperTilt(e) {
  const el = e.currentTarget;
  el.style.setProperty('--rx', '0deg');
  el.style.setProperty('--ry', '0deg');
}

function Paper({ p: original, i }) {
  const c = useCopy();
  const lang = useLang();
  const loc = useLocalize(overlay);
  const p = loc(original);
  const extra = PAPER_EXTRAS[original.id] || PAPER_EXTRAS['icaii-2026'];
  const [copied, setCopied] = useState(false);
  const [plain, setPlain] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [showReview, setShowReview] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(bibtex(original));
      setCopied(true);
      sound.success();
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const activeStage = extra.stages[stageIdx] || extra.stages[0];

  return (
    <article
      className="paper"
      style={{ '--tilt': i % 2 ? '1.6deg' : '-2deg' }}
      aria-labelledby={`paper-${p.id}`}
      onPointerMove={handlePaperTilt}
      onPointerLeave={resetPaperTilt}
    >
      <div className="paper-sheet">
        <span className="paper-lamp-glow" aria-hidden="true" />
        <div className="paper-top-meta">
          <p className="paper-venue">
            {p.venue} ({p.venueShort})
          </p>
          <span className="paper-eq">{extra.equation}</span>
        </div>

        <h3 id={`paper-${p.id}`} className="paper-title">
          {p.title}
        </h3>
        <p className="paper-authors">{p.authors}</p>
        <p className="paper-aff">{p.affiliation}</p>

        <div className="paper-cols">
          <div>
            <p className="paper-abs">
              <b>
                <L text={'Abstract.'} />
              </b>{' '}
              {p.abstract}
            </p>
            <p className="paper-kw">
              <b>
                <L text={'Index terms:'} />
              </b>{' '}
              {p.keywords.join(', ')}.
            </p>
          </div>
          <div className={`paper-plain ${plain ? 'is-on' : ''}`}>
            <p className="paper-plain-h">
              <L text={'In plain words'} />
            </p>
            <p>{p.plain}</p>
          </div>
        </div>

        {/* Interactive 3-Step Architecture Pipeline Explorer */}
        <div className="paper-pipeline" role="group" aria-label="Interactive paper pipeline">
          <div className="paper-pipeline-tabs">
            {extra.stages.map((s, idx) => (
              <button
                key={s.code}
                type="button"
                className={`paper-stage-tab ${stageIdx === idx ? 'is-active' : ''}`}
                onClick={() => {
                  sound.tick();
                  setStageIdx(idx);
                }}
              >
                <span>{s.code}</span>
                <b>{s.title[lang] || s.title.en}</b>
              </button>
            ))}
          </div>
          <p className="paper-stage-detail" aria-live="polite">
            {activeStage.detail[lang] || activeStage.detail.en}
          </p>
        </div>

        {/* Reviewer Margin Note Drawer */}
        {showReview && (
          <blockquote className="paper-review-note">
            <SparkleIcon size={14} weight="fill" aria-hidden="true" />
            <span>{extra.reviewerNote[lang] || extra.reviewerNote.en}</span>
          </blockquote>
        )}

        <button
          type="button"
          className="paper-stamp"
          onClick={() => {
            sound.stamp();
            setShowReview((v) => !v);
          }}
          title="Click to toggle peer-review margin note"
          aria-label={`${p.status}, ${p.venueShort}`}
        >
          <span>
            <L text={'Accepted'} />
          </span>
          <span>{p.venueShort}</span>
        </button>
      </div>

      <div className="paper-actions">
        <button
          type="button"
          data-btn-hover=""
          className="btn btn-ghost btn-sm mdx-hover-target"
          onClick={() => {
            sound.click();
            setPlain(!plain);
          }}
          aria-pressed={plain}
        >
          <MdxCharText text={plain ? c('Back to the abstract') : c('Explain it like I’m 12')} stepMs={9} />
        </button>
        <button
          type="button"
          data-btn-hover=""
          className="btn btn-ghost btn-sm mdx-hover-target"
          onClick={() => {
            sound.click();
            setShowReview((v) => !v);
          }}
          aria-pressed={showReview}
        >
          <StampIcon size={15} weight="bold" />
          <MdxCharText
            text={
              lang === 'ne'
                ? 'समीक्षक टिप्पणी'
                : lang === 'mai'
                  ? 'समीक्षक टिप्पणी'
                  : 'Reviewer note'
            }
            stepMs={9}
          />
        </button>
        <button type="button" data-btn-hover="" className="btn btn-ghost btn-sm mdx-hover-target" onClick={copy}>
          {copied ? <CheckIcon size={15} weight="bold" /> : <CopyIcon size={15} />}
          <MdxCharText text={copied ? c('BibTeX copied') : c('Copy BibTeX')} stepMs={9} />
        </button>
        <button
          type="button"
          data-btn-hover=""
          className="btn btn-ghost btn-sm mdx-hover-target"
          onClick={() => {
            sound.click();
            setState({ project: p.projectId });
          }}
        >
          <MdxCharText text={c('The project')} stepMs={9} />
          <MdxArrow size={15} />
        </button>
      </div>
    </article>
  );
}

export default function Papers() {
  const root = useRef(null);
  useEffect(() => {
    const ctx = gsap.context(() => {
      if (reducedMotion()) return;
      gsap.from('.paper', {
        y: 120,
        rotate: (i) => (i % 2 ? 8 : -8),
        autoAlpha: 0,
        stagger: 0.15,
        duration: 1.2,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.papers-desk', start: 'top 80%' },
      });
      gsap.from('.paper-stamp', {
        scale: 2.4,
        autoAlpha: 0,
        rotate: -30,
        stagger: 0.2,
        duration: 0.5,
        ease: 'back.out(1.8)',
        delay: 0.5,
        scrollTrigger: { trigger: '.papers-desk', start: 'top 60%', onEnter: () => sound.stamp() },
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section id="papers" ref={root} className="section papers" aria-labelledby="papers-title">
      <div className="wrap">
        <header className="sec-head">
          <h2 id="papers-title" className="t-display">
            <L text={'Two papers,'} />{' '}
            <span className="light mdx-aura-title">
              <L text={'peer reviewed.'} />
            </span>
          </h2>
          <p className="t-lede">
            <L
              text={
                'One teaches AI to remember the way people do. The other keeps aircraft from claiming the same piece of sky at the same moment. Both accepted for presentation at international conferences.'
              }
            />
          </p>
        </header>
        <div className="papers-desk" data-portal-reveal="">
          {papers.map((p, i) => (
            <Paper key={p.id} p={p} i={i} />
          ))}
        </div>

        {/* 2027 Graduate Research Proposals & Active Working Manuscripts */}
        <div className="papers-proposals" data-portal-reveal="">
          <div className="papers-prop-head">
            <span className="t-fig">2027 MPHIL / MASTER’S RESEARCH AGENDA</span>
            <h3>Active proposals &amp; working manuscripts.</h3>
          </div>
          <div className="papers-prop-grid">
            <article className="papers-prop-card">
              <span className="t-label">PROPOSAL 01 · EMBODIED AI &amp; ROBOTICS</span>
              <h4>Spatiotemporal 4D World-Action Modeling &amp; VLM Failure-Aware Planning</h4>
              <p>
                Coupling dense 4D trajectory fields with multimodal vision-language failure diagnosis and continual episodic adaptation for unstructured autonomous mobility and eVTOL urban airspace (&lt;250 ms conflict resolution).
              </p>
            </article>
            <article className="papers-prop-card">
              <span className="t-label">PROPOSAL 02 · NEURO-SYMBOLIC AI</span>
              <h4>Continual Graph-State Bio-Memory &amp; Compositional Symbolic Encoding</h4>
              <p>
                Unifying structured knowledge-graph memory, Ebbinghaus decay, sleep-phase LoRA consolidation, and Elser symbolic primitives for trustworthy, low-footprint lifelong agents on constrained hardware.
              </p>
            </article>
            <article className="papers-prop-card">
              <span className="t-label">MANUSCRIPT DRAFT · LOCAL LLMS</span>
              <h4>Maxtok (DTG-Seg): Dynamic Template-Guided Segmented Generation</h4>
              <p>
                Enabling 4,096-token local models (Ollama / llama.cpp) to synthesize verified long-form documents via Iterative Full Window Injection — achieving +203% over naive RAG and 3.4× token efficiency across 500+ benchmark queries.
              </p>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
