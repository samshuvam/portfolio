// Printed colours of each cartridge (body, edge, label paper, label ink and a
// highlight). Fixed per game, like real cartridge plastic.

export const CART_COLORS = {
  'memory-keeper': { body: '#1d4f4b', edge: '#123634', label: '#e9f0e4', ink: '#0f2d2b', hi: '#b9d65a' },
  'atc-tower': { body: '#1d3a5c', edge: '#11253d', label: '#dfeaf2', ink: '#0d1f33', hi: '#7fd1a8' },
  'token-tetris': { body: '#3a3530', edge: '#25211d', label: '#f3ead8', ink: '#221e1a', hi: '#f0a63a' },
  'hallucination-hunter': { body: '#8a3a2c', edge: '#5f251b', label: '#f6e9df', ink: '#3b130c', hi: '#f2c14e' },
  'rover-run': { body: '#56622f', edge: '#3a4420', label: '#f1eedb', ink: '#262c12', hi: '#f2b24b' },
  'kite-fight': { body: '#b8432c', edge: '#86301f', label: '#fbf0d9', ink: '#4a160c', hi: '#ffd25e' },
  'momo-catcher': { body: '#a6582f', edge: '#7a3e1f', label: '#fcf1e2', ink: '#45210c', hi: '#e94b35' },
  'bus-dash': { body: '#2d6a55', edge: '#1d4a3b', label: '#eef3ea', ink: '#13342a', hi: '#f2c94c' },
};

export function colorVars(id) {
  const c = CART_COLORS[id];
  return c ? { '--c-body': c.body, '--c-edge': c.edge, '--c-label': c.label, '--c-ink': c.ink, '--c-hi': c.hi } : undefined;
}
