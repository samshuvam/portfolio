import { useLayoutEffect } from 'react';
import { useWorld } from '../lib/world';
import { useStore } from '../lib/store';
import { seasonById } from '../data/seasons';
import { FESTIVALS } from '../data/festivals';
import { PALETTES } from '../lib/appearance';

const param = (name) => {
  try {
    return new URLSearchParams(window.location.search).get(name);
  } catch {
    return null;
  }
};

// Resolves light/dark from the real sun over Lalitpur (unless the visitor
// picked one). Accent colour and reading contrast remain visitor choices.
export function useResolvedTheme() {
  const world = useWorld();
  const pref = useStore((s) => s.themePref);
  return pref === 'auto' ? (world.isDaylight ? 'day' : 'night') : pref;
}

export function useSeason() {
  const world = useWorld();
  const override = param('season');
  return override ? seasonById(override) : world.season;
}

// The festival that is on right now: { id, mode } or null. ?festival= accepts
// a festival id (dashain, tihar, chhath, birthday...) or a decoration mode
// (kites, diyo, sun...) for previews; ?festival=none switches it off.
export function useFestival() {
  const world = useWorld();
  const override = param('festival');
  if (override === 'none') return null;
  if (override) {
    if (override === 'birthday') return { id: 'birthday', mode: 'birthday' };
    const match = FESTIVALS.find((f) => f.id === override) || FESTIVALS.find((f) => f.mode === override);
    if (match) return { id: match.id, mode: match.mode || '' };
  }
  if (world.festivals.isBirthday) return { id: 'birthday', mode: 'birthday' };
  const active = world.festivals.active;
  return active ? { id: active.id, mode: active.mode || '' } : null;
}

export default function ThemeSync() {
  const world = useWorld();
  const theme = useResolvedTheme();
  const season = useSeason();
  const festival = useFestival();
  const yap = useStore((s) => s.yap);
  const retro = useStore((s) => s.retro);
  const lang = useStore((s) => s.lang);
  const palette = useStore((s) => s.palettePref);
  const highContrast = useStore((s) => s.highContrast);
  const festivalId = festival?.id || '';
  const festivalMode = festival?.mode || '';

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    const a = (PALETTES[palette] || PALETTES.sky)[theme];
    root.style.setProperty('--accent', a.fill);
    root.style.setProperty('--accent-ink', a.ink);
    root.style.setProperty('--accent-fg', a.fg);
    root.dataset.palette = palette;
    root.dataset.contrast = highContrast ? 'high' : 'standard';
    root.dataset.season = season.id;
    // data-festival is the festival id ('dashain', 'tihar', 'chhath', ...)
    // and is removed when nothing is on; data-festival-mode keeps the older
    // decoration names ('kites', 'diyo', 'sun', ...).
    if (festivalId) root.dataset.festival = festivalId;
    else delete root.dataset.festival;
    if (festivalMode) root.dataset.festivalMode = festivalMode;
    else delete root.dataset.festivalMode;
    root.dataset.phase = world.phase;
    root.dataset.yap = String(yap);
    root.classList.toggle('retro', retro);
    root.lang = lang;
    root.dataset.lang = lang;
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim() || (theme === 'day' ? '#f3f0e7' : '#090d17');
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', bg));
  }, [theme, palette, highContrast, season, festivalId, festivalMode, yap, retro, world.phase, lang]);

  return null;
}
