import ThemeSync from '../../components/ThemeSync';
import TradingCard from '../../components/sections/TradingCard';
import { useStore, setState } from '../../lib/store';
import { setLang, LANGS } from '../../i18n';

// Dev preview: http://localhost:3000/?lab=card
export default function CardLab() {
  const lang = useStore((s) => s.lang);
  const theme = useStore((s) => s.themePref);
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--ink)', padding: '24px 16px 120px' }}>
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
      </div>
      <div style={{ maxWidth: 520, margin: '0 auto' }}>
        <TradingCard />
      </div>
    </div>
  );
}
