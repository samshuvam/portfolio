import { useId } from 'react';

// Label art for each cartridge, drawn in code (no image files). Every label
// keeps its own printed colours, like a real cartridge, so it reads the same
// in day and night. viewBox is 160 x 100.



function MemoryArt({ u }) {
  return (
    <>
      <defs>
        <linearGradient id={`${u}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#153f3c" />
          <stop offset="1" stopColor="#0b2624" />
        </linearGradient>
      </defs>
      <rect width="160" height="100" fill={`url(#${u}s)`} />
      <g stroke="#e9f0e4" strokeOpacity="0.08">
        {[20, 40, 60, 80].map((y) => (
          <path key={y} d={`M0 ${y}H160`} />
        ))}
        {[32, 64, 96, 128].map((x) => (
          <path key={x} d={`M${x} 0V100`} />
        ))}
      </g>
      <path d="M8 22 C 22 70, 34 80, 46 82" fill="none" stroke="#e9f0e4" strokeOpacity="0.35" strokeDasharray="3 4" strokeWidth="1.5" />
      <path className="ca-draw" d="M8 22 C 16 50, 24 60, 34 64 L34 26 C 44 50, 54 56, 66 58 L66 24 C 80 40, 94 44, 108 45 L108 22 C 122 30, 138 32, 154 32" fill="none" stroke="#b9d65a" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
      {[
        [34, 26],
        [66, 24],
        [108, 22],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="3.4" fill="#e9f0e4" stroke="#b9d65a" strokeWidth="1.5" />
      ))}
      <path d="M140 66a9 9 0 1 0 8 13 7 7 0 1 1-8-13z" fill="#e9f0e4" opacity="0.85" />
      <g fill="#e9f0e4" opacity="0.7">
        <circle cx="124" cy="70" r="0.9" />
        <circle cx="130" cy="88" r="0.7" />
        <circle cx="152" cy="62" r="0.8" />
      </g>
      <text x="10" y="94" fill="#e9f0e4" fillOpacity="0.55" fontFamily="ui-monospace, monospace" fontSize="7.5">
        R = e^(-t/S)
      </text>
    </>
  );
}

function AtcArt({ u }) {
  return (
    <>
      <defs>
        <radialGradient id={`${u}r`} cx="0.5" cy="0.55" r="0.7">
          <stop offset="0" stopColor="#163a5a" />
          <stop offset="1" stopColor="#0a1a2c" />
        </radialGradient>
        <linearGradient id={`${u}w`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7fd1a8" stopOpacity="0" />
          <stop offset="1" stopColor="#7fd1a8" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      <rect width="160" height="100" fill={`url(#${u}r)`} />
      <g fill="none" stroke="#7fd1a8" strokeOpacity="0.28">
        <circle cx="80" cy="55" r="16" />
        <circle cx="80" cy="55" r="32" />
        <circle cx="80" cy="55" r="48" />
        <path d="M80 0V100M20 55H140" strokeOpacity="0.16" />
      </g>
      <path d="M26 40 Q 50 30 70 44 T 118 38 T 150 52" fill="none" stroke="#dfeaf2" strokeOpacity="0.2" strokeWidth="6" strokeLinecap="round" />
      <g className="ca-spin" style={{ transformOrigin: '80px 55px' }}>
        <path d="M80 55 L128 55 A48 48 0 0 0 114 21 Z" fill={`url(#${u}w)`} />
      </g>
      {[
        [56, 38, 0.4],
        [104, 70, -2.6],
        [118, 36, 2.2],
        [62, 76, -0.9],
      ].map(([x, y, a], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${(a * 180) / Math.PI})`}>
          <path d="M6 0 L-4 -4 L-2 0 L-4 4Z" fill="#dfeaf2" />
          <path d="M-6 0 H-18" stroke="#7fd1a8" strokeOpacity="0.55" strokeDasharray="1.5 2.5" />
        </g>
      ))}
      <circle cx="104" cy="70" r="7" fill="none" stroke="#f2c14e" strokeWidth="1.4" />
      <rect x="77" y="52" width="6" height="6" rx="1.5" fill="#f2c14e" />
    </>
  );
}

function TokenArt({ u }) {
  const C = ['#f0a63a', '#5fb3a1', '#f3ead8', '#e06b4f'];
  const cells = [
    [0, 4, 0], [1, 4, 0], [2, 4, 1], [3, 4, 1], [4, 4, 1], [5, 4, 2], [7, 4, 3], [8, 4, 3], [9, 4, 0],
    [0, 3, 2], [1, 3, 0], [2, 3, 0], [4, 3, 3], [5, 3, 2], [6, 3, 2], [7, 3, 1], [9, 3, 0],
    [0, 2, 2], [1, 2, 3], [5, 2, 1], [6, 2, 1], [9, 2, 3],
  ];
  return (
    <>
      <defs>
        <linearGradient id={`${u}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b2723" />
          <stop offset="1" stopColor="#1a1714" />
        </linearGradient>
      </defs>
      <rect width="160" height="100" fill={`url(#${u}b)`} />
      <g transform="translate(30 10)">
        <rect x="-3" y="-3" width="106" height="90" rx="4" fill="none" stroke="#f3ead8" strokeOpacity="0.22" strokeDasharray="3 3" />
        {cells.map(([x, y, c]) => (
          <rect key={`${x}-${y}`} x={x * 10 + 0.8} y={y * 17 + 0.8} width="8.4" height="15.4" rx="2" fill={C[c]} />
        ))}
        <g className="ca-fall">
          <rect x="30.8" y="0.8" width="8.4" height="15.4" rx="2" fill="#f0a63a" />
          <rect x="40.8" y="0.8" width="8.4" height="15.4" rx="2" fill="#f0a63a" />
          <rect x="50.8" y="0.8" width="8.4" height="15.4" rx="2" fill="#f0a63a" />
          <rect x="40.8" y="17.8" width="8.4" height="15.4" rx="2" fill="#f0a63a" />
        </g>
      </g>
      <text x="137" y="20" fill="#f3ead8" fillOpacity="0.6" fontFamily="ui-monospace, monospace" fontSize="7" textAnchor="middle">
        2k
      </text>
      <path d="M131 26v60M127 26h8M127 86h8" stroke="#f3ead8" strokeOpacity="0.4" />
    </>
  );
}

function HunterArt({ u }) {
  return (
    <>
      <defs>
        <linearGradient id={`${u}h`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8f3b2c" />
          <stop offset="1" stopColor="#5a2016" />
        </linearGradient>
      </defs>
      <rect width="160" height="100" fill={`url(#${u}h)`} />
      <path d="M18 18h86a8 8 0 0 1 8 8v30a8 8 0 0 1-8 8H50l-14 12V64H18a8 8 0 0 1-8-8V26a8 8 0 0 1 8-8z" fill="#f6e9df" />
      <g fill="#3b130c" opacity="0.75">
        <rect x="20" y="28" width="62" height="4" rx="2" />
        <rect x="20" y="37" width="80" height="4" rx="2" />
        <rect x="20" y="46" width="48" height="4" rx="2" />
      </g>
      <g className="ca-bob">
        <circle cx="116" cy="58" r="17" fill="none" stroke="#f2c14e" strokeWidth="5" />
        <circle cx="116" cy="58" r="13" fill="#f6e9df" fillOpacity="0.18" />
        <path d="M128 70l16 16" stroke="#f2c14e" strokeWidth="7" strokeLinecap="round" />
        <text x="116" y="64" textAnchor="middle" fill="#f6e9df" fontFamily="system-ui, sans-serif" fontWeight="800" fontSize="17">
          ?
        </text>
      </g>
      <g transform="translate(46 84) rotate(-8)">
        <rect x="-22" y="-8" width="44" height="14" rx="3" fill="none" stroke="#f2c14e" strokeWidth="1.6" />
        <text x="0" y="3" textAnchor="middle" fill="#f2c14e" fontFamily="ui-monospace, monospace" fontWeight="700" fontSize="8" letterSpacing="1">
          FALSE
        </text>
      </g>
    </>
  );
}

function RoverArt({ u }) {
  return (
    <>
      <defs>
        <linearGradient id={`${u}k`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6c776" />
          <stop offset="0.7" stopColor="#f2e3c0" />
        </linearGradient>
      </defs>
      <rect width="160" height="100" fill={`url(#${u}k)`} />
      <circle cx="122" cy="30" r="11" fill="#fff4d6" />
      <path d="M0 58 L22 34 L38 48 L60 22 L84 50 L104 32 L128 52 L146 38 L160 46 V100 H0Z" fill="#b9a98a" opacity="0.6" />
      <path d="M0 70 Q 30 52 60 64 T 120 60 T 160 62 V100 H0Z" fill="#7d8c55" />
      <path d="M0 84 Q 40 70 80 78 T 160 76 V100 H0Z" fill="#56622f" />
      <path d="M0 84 Q 40 70 80 78 T 160 76" fill="none" stroke="#f1eedb" strokeOpacity="0.55" strokeDasharray="6 6" strokeWidth="1.4" />
      <g className="ca-bob" transform="translate(54 62)">
        <rect x="0" y="0" width="30" height="13" rx="3" fill="#f1eedb" stroke="#262c12" strokeWidth="1.4" />
        <rect x="4" y="-6" width="12" height="7" rx="1.5" fill="#f2b24b" stroke="#262c12" strokeWidth="1.2" />
        <path d="M24 0V-9" stroke="#262c12" strokeWidth="1.2" />
        <circle cx="24" cy="-10" r="1.8" fill="#e94b35" />
        <circle cx="7" cy="14" r="4.5" fill="#262c12" />
        <circle cx="23" cy="14" r="4.5" fill="#262c12" />
      </g>
      <g transform="translate(108 70)">
        <rect x="0" y="0" width="20" height="9" rx="4" fill="#f6efe2" stroke="#262c12" strokeWidth="1.1" />
        <circle cx="21" cy="2" r="3.8" fill="#f6efe2" stroke="#262c12" strokeWidth="1.1" />
        <path d="M3 9v5M8 9v5M14 9v5M18 9v5" stroke="#262c12" strokeWidth="1.4" />
        <circle cx="7" cy="4" r="2" fill="#262c12" opacity="0.6" />
      </g>
    </>
  );
}

function KiteArt({ u }) {
  return (
    <>
      <defs>
        <linearGradient id={`${u}d`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6fb0d8" />
          <stop offset="0.65" stopColor="#f6d79a" />
          <stop offset="1" stopColor="#f3a75b" />
        </linearGradient>
      </defs>
      <rect width="160" height="100" fill={`url(#${u}d)`} />
      <path d="M0 74 Q 30 62 56 70 T 110 64 T 160 70 V100 H0Z" fill="#8e9b7d" opacity="0.7" />
      <g transform="translate(118 58)">
        <path d="M-9 8 A9 9 0 0 1 9 8Z" fill="#fbf0d9" />
        <rect x="-3" y="-4" width="6" height="5" fill="#e9b13c" />
        <path d="M-3 -4 L0 -14 L3 -4Z" fill="#e9b13c" />
      </g>
      <g fill="#4a160c" opacity="0.88">
        <path d="M0 100V80h18v-4h6v4h14v6h20v-8h4v-3h8v3h4v8h22v-6h18v3h8v-5h14v6h24V100Z" />
      </g>
      <path d="M22 80 Q 60 60 92 26" fill="none" stroke="#4a160c" strokeWidth="0.9" />
      <path d="M140 84 Q 104 66 66 34" fill="none" stroke="#fbf0d9" strokeWidth="0.9" />
      <g className="ca-sway" style={{ transformOrigin: '92px 26px' }}>
        <path d="M92 12 L102 24 L92 38 L82 24Z" fill="#e94b35" stroke="#4a160c" strokeWidth="1" />
        <path d="M92 12 L102 24 L92 24Z" fill="#ffd25e" />
        <path d="M92 38 q-3 6 1 10 q4 4 0 9" fill="none" stroke="#e94b35" strokeWidth="1.3" />
      </g>
      <g className="ca-sway ca-late" style={{ transformOrigin: '66px 34px' }}>
        <path d="M66 22 L75 33 L66 45 L57 33Z" fill="#2f6fb5" stroke="#4a160c" strokeWidth="1" />
        <path d="M57 33 L66 33 L66 45Z" fill="#fbf0d9" opacity="0.6" />
      </g>
      <g stroke="#ffd25e" strokeWidth="1.6" strokeLinecap="round">
        <path d="M79 41l-4-4M79 41l5-3M79 41l1 5" />
      </g>
    </>
  );
}

function MomoArt({ u }) {
  const momo = (x, y, s = 1) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-11 4 Q-12 -6 0 -10 Q12 -6 11 4 Q0 8 -11 4Z" fill="#fcf1e2" stroke="#45210c" strokeWidth="1" />
      <path d="M-6 -3 Q-3 -9 0 -10 M6 -3 Q3 -9 0 -10 M0 -10 V-3" fill="none" stroke="#45210c" strokeOpacity="0.5" strokeWidth="0.9" />
    </g>
  );
  return (
    <>
      <defs>
        <radialGradient id={`${u}m`} cx="0.5" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#c46a3a" />
          <stop offset="1" stopColor="#7a3e1f" />
        </radialGradient>
      </defs>
      <rect width="160" height="100" fill={`url(#${u}m)`} />
      <g fill="none" stroke="#fcf1e2" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" className="ca-steam">
        <path d="M60 46 q-6 -8 0 -16 q6 -8 0 -16" />
        <path d="M84 44 q-6 -8 0 -16 q6 -8 0 -16" />
        <path d="M108 46 q-6 -8 0 -16 q6 -8 0 -16" />
      </g>
      <ellipse cx="84" cy="80" rx="50" ry="12" fill="#3a1d0b" opacity="0.45" />
      <path d="M36 66 h96 l-8 16 h-80z" fill="#d9a55a" stroke="#45210c" strokeWidth="1.2" />
      <path d="M40 72 h88" stroke="#45210c" strokeOpacity="0.4" />
      {momo(58, 62)}
      {momo(84, 60, 1.1)}
      {momo(110, 62)}
      {momo(71, 54, 0.9)}
      {momo(97, 54, 0.9)}
      <g className="ca-fall">
        <path d="M24 18 q6 4 4 14 q-2 6 -6 2 q-2 -8 2 -16z" fill="#e94b35" />
        <path d="M24 18 q2 -4 5 -4" stroke="#3d8b4f" strokeWidth="1.6" fill="none" />
      </g>
      <g transform="translate(140 30)">
        <rect x="-8" y="-2" width="16" height="20" rx="3" fill="#f2c14e" stroke="#45210c" strokeWidth="1" />
        <rect x="-9" y="-6" width="18" height="5" rx="1.5" fill="#45210c" />
      </g>
    </>
  );
}

function BusArt({ u }) {
  return (
    <>
      <defs>
        <linearGradient id={`${u}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe0d6" />
          <stop offset="1" stopColor="#e7efe6" />
        </linearGradient>
      </defs>
      <rect width="160" height="100" fill={`url(#${u}c)`} />
      <g fill="#2d6a55" opacity="0.25">
        <rect x="6" y="30" width="18" height="50" />
        <rect x="28" y="20" width="14" height="60" />
        <rect x="118" y="26" width="16" height="54" />
        <rect x="138" y="36" width="18" height="44" />
      </g>
      <rect x="0" y="80" width="160" height="20" fill="#3c4a45" />
      <path d="M0 90h160" stroke="#f2c94c" strokeDasharray="8 7" strokeWidth="1.4" />
      <g className="ca-bob">
        <path d="M26 46 h88 q14 0 18 12 l4 12 v8 h-110z" fill="#f7f7f2" stroke="#13342a" strokeWidth="1.4" />
        <path d="M26 68 h110" stroke="#2d6a55" strokeWidth="4" />
        <path d="M26 73 h110" stroke="#f2c94c" strokeWidth="2" />
        {[32, 48, 64, 80, 96].map((x) => (
          <rect key={x} x={x} y="51" width="13" height="11" rx="2" fill="#9cc7d8" stroke="#13342a" strokeWidth="0.8" />
        ))}
        <path d="M114 51 h10 q6 0 8 8 v3 h-18z" fill="#9cc7d8" stroke="#13342a" strokeWidth="0.8" />
        <circle cx="46" cy="79" r="7" fill="#13342a" />
        <circle cx="46" cy="79" r="2.6" fill="#c9d3cf" />
        <circle cx="116" cy="79" r="7" fill="#13342a" />
        <circle cx="116" cy="79" r="2.6" fill="#c9d3cf" />
      </g>
      <g transform="translate(18 26)">
        <path d="M0 0 h44 a6 6 0 0 1 6 6 v10 a6 6 0 0 1 -6 6 h-30 l-8 7 v-7 h-6 a6 6 0 0 1 -6 -6 v-10 a6 6 0 0 1 6 -6z" fill="#13342a" transform="translate(-6 -16)" />
        <text x="19" y="-3" textAnchor="middle" fill="#f2c94c" fontFamily="'Noto Sans Devanagari Variable', system-ui, sans-serif" fontWeight="700" fontSize="10">
          खाली छ!
        </text>
      </g>
    </>
  );
}

const ARTS = {
  'memory-keeper': MemoryArt,
  'atc-tower': AtcArt,
  'token-tetris': TokenArt,
  'hallucination-hunter': HunterArt,
  'rover-run': RoverArt,
  'kite-fight': KiteArt,
  'momo-catcher': MomoArt,
  'bus-dash': BusArt,
};

export default function CartArt({ id, className = '' }) {
  const u = useId().replace(/:/g, '');
  const Art = ARTS[id];
  if (!Art) return null;
  return (
    <svg className={`cart-art ${className}`} viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <Art u={u} />
    </svg>
  );
}
