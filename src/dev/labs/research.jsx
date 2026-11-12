import ThemeSync from '../../components/ThemeSync';
import Lab from '../../components/lab/Lab';
import { useStore, setState } from '../../lib/store';
import { setLang, LANGS } from '../../i18n';
import '../../styles/layout.css';

// Dev preview of the research lab: http://localhost:3000/?lab=research
// Language and theme switches; scroll down to check the canvases pause.
export default function ResearchLab() {
  const lang = useStore((s) => s.lang);
  const theme = useStore((s) => s.themePref);
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--ink)' }}>
      <ThemeSync />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', padding: '16px' }}>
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
      </div>
      <Lab />
      <div style={{ height: '120vh', display: 'grid', placeItems: 'center' }} className="t-label">
        Scrolled away: the canvases should pause
      </div>
    </div>
  );
}
