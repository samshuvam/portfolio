import L, { useCopy } from '../../i18n/Text';
import { useLocalize, localDigits, useLang } from '../../i18n';
import overlay from '../../i18n/content/logbook';
import { useEffect, useRef, useState } from 'react';
import { AirplaneTiltIcon, CheckCircleIcon, SparkleIcon } from '@phosphor-icons/react';
import { Term } from '../ui/Term';
import Yap from '../ui/Yap';
import { logbook, leadership, typeRatings, researchDomains } from '../../data/logbook';
import { gsap, reducedMotion } from '../../lib/motion';
import { sound } from '../../lib/sound';
import { MdxCharText } from '../ui/MdxButton';
import './logbook.css';

const LEVELS = {
  Captain: 'Flies it daily, can teach it',
  'First officer': 'Solid, used in real projects',
  'Type rated': 'Qualified and current',
};

const BLACK_BOX_NOTES = {
  'lits-intern': {
    code: 'FDR-01 · PRODUCTION ERP',
    takeaway: {
      en: 'Cockpit Debrief: Built multi-tenant RBAC, invoice pipelines, and inventory audit logs where a single rounding bug breaks accounting.',
      ne: 'ककपिट सारांश: बहु-टेनेन्ट RBAC, बिलिङ पाइपलाइन र स्टक अडिट प्रणाली निर्माण गरियो।',
      mai: 'कॉकपिट सारांश: बहु-टेनेन्ट RBAC, बिलिंग पाइपलाइन आ स्टॉक ऑडिट प्रणाली बनाओल गेल।',
    },
  },
  'srm-btech': {
    code: 'FDR-02 · SRM KATTANKULATHUR',
    takeaway: {
      en: 'Cockpit Debrief: 8.61 CGPA across operating systems, compiler design, deep learning, and late-night lab sprints in Chennai.',
      ne: 'ककपिट सारांश: अपरेटिङ सिस्टम, कम्पाइलर डिजाइन र डीप लर्निङमा ८.६१ CGPA।',
      mai: 'कॉकपिट सारांश: ऑपरेटिंग सिस्टम, कम्पाइलर डिजाइन आ डीप लर्निंग मे ८.६१ CGPA।',
    },
  },
};

export default function Logbook() {
  const c = useCopy();
  const lang = useLang();
  const root = useRef(null);
  const loc = useLocalize(overlay);
  const ranks = loc(
    Object.fromEntries(Object.entries(LEVELS).map(([label, text]) => [label, { label, text }])),
    'levels',
  );

  const [rankFilter, setRankFilter] = useState('all');
  const [expandedRow, setExpandedRow] = useState('lits-intern');

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (reducedMotion()) return;
      gsap.from('.log-row', {
        y: 30,
        autoAlpha: 0,
        stagger: 0.12,
        duration: 0.9,
        scrollTrigger: { trigger: '.log-table', start: 'top 80%' },
      });
      gsap.from('.rating-group', {
        y: 30,
        autoAlpha: 0,
        stagger: 0.1,
        duration: 0.9,
        scrollTrigger: { trigger: '.ratings', start: 'top 82%' },
      });
      gsap.from('.endorse', {
        scale: 0.85,
        autoAlpha: 0,
        stagger: 0.07,
        duration: 0.6,
        ease: 'back.out(1.6)',
        scrollTrigger: { trigger: '.endorsements', start: 'top 85%' },
      });
    }, root);
    return () => ctx.revert();
  }, []);

  const localizedLogbook = logbook.map((e) => loc(e));

  return (
    <section id="logbook" ref={root} className="section logbook" aria-labelledby="logbook-title">
      <div className="wrap">
        <header className="sec-head">
          <h2 id="logbook-title" className="t-display">
            <L text={'The logbook.'} />
          </h2>
          <p className="t-lede">
            <L
              text={
                'Work and study, logged the way a pilot logs flights. Skills are type ratings, because percentages next to “Python” never meant anything anyway.'
              }
            />
          </p>
        </header>

        {/* Pilot Flight Summary HUD Strip */}
        <div className="log-hud-strip" aria-label="Pilot career telemetry summary">
          <div className="log-hud-cell">
            <span className="log-hud-k">CALLSIGN / PIC</span>
            <strong className="log-hud-v">SUV-1478 · SHUVAM</strong>
          </div>
          <div className="log-hud-cell">
            <span className="log-hud-k">SECTOR ROUTE</span>
            <strong className="log-hud-v">JKR → KTM → MAA</strong>
          </div>
          <div className="log-hud-cell">
            <span className="log-hud-k">ACADEMIC TRIM</span>
            <strong className="log-hud-v">{localDigits('8.61', lang)} CGPA</strong>
          </div>
          <div className="log-hud-cell">
            <span className="log-hud-k">PEER-REVIEWED</span>
            <strong className="log-hud-v">{localDigits('02', lang)} ACCEPTED</strong>
          </div>
        </div>

        <div className="log-table" role="table" aria-label="Experience and education" data-portal-reveal="">
          <div className="log-row log-headrow" role="row">
            <span role="columnheader">
              <L text={'Date'} />
            </span>
            <span role="columnheader">
              <L text={'Aircraft'} />
            </span>
            <span role="columnheader">
              <L text={'Route'} />
            </span>
            <span role="columnheader">
              <L text={'Hours'} />
            </span>
            <span role="columnheader">
              <L text={'Remarks'} />
            </span>
          </div>
          {localizedLogbook.map((e) => {
            const isOpen = expandedRow === e.id;
            const note = BLACK_BOX_NOTES[e.id];
            return (
              <div
                key={e.id}
                className={`log-row log-${e.kind} ${isOpen ? 'is-expanded' : ''}`}
                role="row"
                onClick={() => {
                  sound.tick();
                  setExpandedRow(isOpen ? null : e.id);
                }}
              >
                <span role="cell" className="log-date">
                  {e.date}
                </span>
                <span role="cell" className="log-aircraft">
                  <AirplaneTiltIcon size={16} weight="duotone" className="log-plane-ic" aria-hidden="true" />
                  {e.aircraft}
                </span>
                <span role="cell" className="log-route">
                  {e.route}
                  <small>{e.place}</small>
                </span>
                <span role="cell" className="log-hours">
                  {e.hours}
                </span>
                <span role="cell" className="log-remarks">
                  <ul>
                    {e.remarks.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                  {note && isOpen && (
                    <div className="log-fdr-box">
                      <span className="log-fdr-code">
                        <SparkleIcon size={13} weight="fill" aria-hidden="true" />
                        {note.code}
                      </span>
                      <p>{note.takeaway[lang] || note.takeaway.en}</p>
                    </div>
                  )}
                  <span className="log-skills">
                    {e.skills.map((s) => (
                      <span key={s} className="chip">
                        {s}
                      </span>
                    ))}
                  </span>
                </span>
              </div>
            );
          })}
        </div>

        <Yap>
          <L
            text={
              'The hard part is usually the handoff between systems, not the software itself. In an ERP migration, that handoff is the moment a factory floor and an accounts desk have to agree on what a “stock movement” actually is.'
            }
          />
        </Yap>

        <div className="ratings">
          <div className="ratings-head-bar">
            <h3 className="ratings-title">
              <L text={'Type ratings'} />
            </h3>
            <div className="ratings-filter-pills" role="group" aria-label="Filter type ratings by rank">
              <button
                type="button"
                data-btn-hover=""
                className={`chip mdx-hover-target ${rankFilter === 'all' ? 'is-active-rank' : ''}`}
                aria-pressed={rankFilter === 'all'}
                onClick={() => {
                  sound.click();
                  setRankFilter('all');
                }}
              >
                <MdxCharText text={lang === 'ne' ? 'सबै दर्जा' : lang === 'mai' ? 'सभ दर्जा' : 'All ratings'} stepMs={8} />
              </button>
              {Object.keys(LEVELS).map((k) => (
                <button
                  key={k}
                  type="button"
                  data-btn-hover=""
                  className={`chip mdx-hover-target ${rankFilter === k ? 'is-active-rank' : ''}`}
                  aria-pressed={rankFilter === k}
                  onClick={() => {
                    sound.click();
                    setRankFilter(rankFilter === k ? 'all' : k);
                  }}
                >
                  <MdxCharText text={ranks[k]?.label || k} stepMs={8} />
                </button>
              ))}
            </div>
          </div>

          <div className="ratings-legend">
            {Object.entries(LEVELS).map(([k]) => (
              <span key={k}>
                <b className={`rank rank-${k.split(' ')[0].toLowerCase()}`}>{ranks[k].label}</b> {ranks[k].text}
              </span>
            ))}
          </div>

          <div className="ratings-grid">
            {loc(typeRatings, 'typeRatings').map((g) => (
              <div key={g.group} className="rating-group">
                <p className="rating-group-name">{g.group}</p>
                <ul>
                  {g.items.map((it) => {
                    const dimmed = rankFilter !== 'all' && it.level !== rankFilter;
                    return (
                      <li key={it.name} className={dimmed ? 'is-dimmed-skill' : 'is-highlighted-skill'}>
                        <span>{it.term ? <Term id={it.term}>{it.name}</Term> : it.name}</span>
                        <b className={`rank rank-${it.level.split(' ')[0].toLowerCase()}`}>
                          {ranks[it.level]?.label || it.level}
                        </b>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="endorsements">
          <h3 className="ratings-title">
            <L text={'Endorsements'} />
          </h3>
          <ul>
            {loc(leadership, 'leadership').map((l) => (
              <li key={l.title} className="endorse">
                <p className="endorse-title">{l.title}</p>
                <p className="endorse-text">{l.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="domains" aria-label="Research interests">
        <div className="domains-track">
          {[0, 1].map((k) => (
            <div key={k} className="domains-set" aria-hidden={k === 1 ? 'true' : undefined}>
              {loc(researchDomains, 'researchDomains').map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
