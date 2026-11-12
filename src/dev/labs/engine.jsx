import { useEffect } from 'react';
import ThemeSync from '../../components/ThemeSync';
import EngineFigure from '../../components/hangar/EngineFigure';
import { useStore, setState } from '../../lib/store';
import { setLang, LANGS } from '../../i18n';

// Dev preview: http://localhost:3000/?lab=engine (add &festival=dashain for the Dashain dress).
export default function EngineLab() {
  const lang = useStore((s) => s.lang);
  const theme = useStore((s) => s.themePref);
  const sound = useStore((s) => s.sound);
  // ?keys=3e+ presses those figure shortcuts once the engine is running
  // (handy for headless screenshots of one state); ?theme= and ?lang= too.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('theme')) setState({ themePref: q.get('theme') });
    if (q.get('lang')) setLang(q.get('lang'));
    const keys = q.get('keys');
    if (!keys) return undefined;
    const id = setTimeout(() => {
      const el = document.querySelector('.eng-stage');
      [...keys].forEach((key) => el?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));
    }, 2500);
    return () => clearTimeout(id);
  }, []);
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--ink)', padding: '24px 16px 160px' }}>
      <ThemeSync />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 20 }}>
        {LANGS.map((l) => (
          <button key={l.id} type="button" className="chip" aria-pressed={lang === l.id} onClick={() => setLang(l.id)}>
            {l.native}
          </button>
        ))}
        {['auto', 'day', 'night'].map((th) => (
          <button key={th} type="button" className="chip" aria-pressed={theme === th} onClick={() => setState({ themePref: th })}>
            {th}
          </button>
        ))}
        <button type="button" className="chip" aria-pressed={sound} onClick={() => setState({ sound: !sound })}>
          sound
        </button>
      </div>
      <div style={{ maxWidth: 1240, margin: '0 auto' }}>
        <EngineFigure />
      </div>
    </div>
  );
}
