import ThemeSync from '../../components/ThemeSync';
import Hangar from '../../components/hangar/Hangar';
import { useStore, setState } from '../../lib/store';
import { setLang, LANGS } from '../../i18n';

// Dev preview: http://localhost:3000/?lab=hangar (add ?at=2026-10-21T10:30 to
// see the Dashain tika, or a night hour for the moonlit drawing).
export default function HangarLab() {
  const lang = useStore((s) => s.lang);
  const theme = useStore((s) => s.themePref);
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--ink)' }}>
      <ThemeSync />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', padding: '16px 16px 0' }}>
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
      <Hangar />
    </div>
  );
}
