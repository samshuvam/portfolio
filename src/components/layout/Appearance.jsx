import { CircleHalfIcon, MoonIcon, SunIcon } from '@phosphor-icons/react';
import Dialog from '../ui/Dialog';
import { setState, useStore } from '../../lib/store';
import { PALETTES, appearanceLabels } from '../../lib/appearance';
import { useLang } from '../../i18n';
import './appearance.css';

const modes = [{ id: 'auto', Icon: CircleHalfIcon }, { id: 'day', Icon: SunIcon }, { id: 'night', Icon: MoonIcon }];

export default function Appearance({ open, onClose }) {
  const theme = useStore(s => s.themePref);
  const palette = useStore(s => s.palettePref);
  const highContrast = useStore(s => s.highContrast);
  const c = appearanceLabels[useLang()] || appearanceLabels.en;
  return <Dialog open={open} onClose={onClose} label={c.title} className="appearance-panel" variant="center">
    <h2 className="t-title">{c.title}</h2>
    <p className="appearance-note">{c.joke}</p>
    <fieldset>
      <legend>{c.light}</legend>
      <div className="appearance-options">
        {modes.map(({ id, Icon }) => <button key={id} type="button" aria-pressed={theme === id} onClick={() => setState({ themePref: id })}>
          <Icon size={21} aria-hidden="true" /><span>{c[id]}</span>
        </button>)}
      </div>
    </fieldset>
    <fieldset>
      <legend>{c.palette}</legend>
      <div className="appearance-options">
        {Object.entries(PALETTES).map(([id, colors]) => <button key={id} type="button" aria-pressed={palette === id} onClick={() => setState({ palettePref: id })}>
          <i className="appearance-swatch" style={{ background: colors.day.fill }} aria-hidden="true" /><span>{c[id]}</span>
        </button>)}
      </div>
    </fieldset>
    <label className="appearance-contrast">
      <input type="checkbox" checked={highContrast} onChange={e => setState({ highContrast: e.target.checked })} />
      <span><strong>{c.contrast}</strong><small>{c.contrastNote}</small></span>
    </label>
    <p className="appearance-note">{c.note}</p>
  </Dialog>;
}
