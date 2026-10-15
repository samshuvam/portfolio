import { GAMES } from './registry';

// Arcade memory on this device: a top-five board per game (score and the
// day it was set) and the list of games played. Storage can be blocked
// (private windows, strict settings); everything still works for the visit.

const BOARD_KEY = 'ss-arcade-board';
const BEST_KEY = 'ss-arcade-best'; // older best-only map, folded into the board
const PLAYED_KEY = 'ss-arcade-played';
export const BOARD_SIZE = 5;

function readJSON(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked: the board lasts for this visit */
  }
}

const isId = (id) => GAMES.some((g) => g.id === id);
const clean = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((e) => e && Number.isFinite(e.s) && e.s > 0)
    .map((e) => ({ s: Math.floor(e.s), at: typeof e.at === 'string' ? e.at : '' }))
    .sort((a, b) => b.s - a.s)
    .slice(0, BOARD_SIZE);

export function readBoard() {
  const raw = readJSON(BOARD_KEY, {});
  const out = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    Object.entries(raw).forEach(([id, list]) => {
      if (isId(id)) out[id] = clean(list);
    });
  }
  // Fold in best scores saved before the board existed.
  const best = readJSON(BEST_KEY, {});
  if (best && typeof best === 'object') {
    Object.entries(best).forEach(([id, s]) => {
      if (!isId(id) || !Number.isFinite(s) || s <= 0) return;
      const list = out[id] || [];
      if (!list.some((e) => e.s >= s)) out[id] = clean([...list, { s, at: '' }]);
    });
  }
  return out;
}

export const bestOf = (board, id) => board[id]?.[0]?.s || 0;

// Adds a finished run. Returns the new board and the 1-based rank (0 when
// it did not make the top five).
export function addRun(board, id, score, at = new Date().toISOString().slice(0, 10)) {
  const s = Math.floor(Number(score));
  if (!isId(id) || !Number.isFinite(s) || s <= 0) return { board, rank: 0 };
  const list = clean([...(board[id] || []), { s, at }]);
  // Ties keep the older run first, so a new run ranks below an equal one.
  const rank = list.findLastIndex((e) => e.s === s && e.at === at) + 1;
  const next = { ...board, [id]: list };
  writeJSON(BOARD_KEY, next);
  return { board: next, rank };
}

export function readPlayed() {
  const v = readJSON(PLAYED_KEY, []);
  return Array.isArray(v) ? v.filter(isId) : [];
}
export const writePlayed = (list) => writeJSON(PLAYED_KEY, list);

export function resetArcade() {
  try {
    [BOARD_KEY, BEST_KEY, PLAYED_KEY].forEach((k) => localStorage.removeItem(k));
    GAMES.forEach((g) => localStorage.removeItem(`ss-arcade-best-${g.id}`));
  } catch {
    /* ignore */
  }
}
