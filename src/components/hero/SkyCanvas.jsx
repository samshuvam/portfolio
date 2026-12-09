import { useEffect, useRef } from 'react';
import { getWorld } from '../../lib/world';
import { getWeather } from '../../lib/weather';
import { getState } from '../../lib/store';
import { reducedMotion } from '../../lib/motion';
import { skyColors, ridge, mix, rgbToCss, luminance, seeded } from './sky';
import { seasonById } from '../../data/seasons';

// The hero sky is a painting of the sky over Lalitpur right now: the real
// sun and moon (with its phase), stars, live weather, a shaded Himalaya
// range, the Mahabharat hills and the rooftops and pagodas of Patan.
// Static layers are cached and repainted every 20 seconds; stars, clouds,
// birds, rain and festival details animate on top. During Dashain, kites
// fly from the rooftops on strings that sag and pull with the live wind, and
// the pointer can tug them; a bamboo ping swings on the hill.

const param = (k) => {
  try {
    return new URLSearchParams(window.location.search).get(k);
  } catch {
    return null;
  }
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const KITE_COLOURS = [
  ['#e2312f', '#f6c445'],
  ['#1f6fd6', '#f4f1e8'],
  ['#1f9d55', '#f2a31b'],
  ['#c9268c', '#ffd34d'],
  ['#f2a31b', '#2b2f6b'],
  ['#e85d25', '#1f9d55'],
];

export default function SkyCanvas({ onTone }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const reduce = reducedMotion();
    let W = 0;
    let H = 0;
    let dpr = 1;
    let visible = true;
    let raf = 0;
    let lastPaint = 0;
    let lastTime = 0;
    let layers = null;
    let stars = [];
    let clouds = [];
    let drops = [];
    let flakes = [];
    let gusts = [];
    let kites = [];
    let diyos = [];
    let puffs = [];
    let birds = null;
    let meteor = null;
    let flash = 0;
    let tone = null;
    const pointer = { x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0, inside: false };

    const state = () => {
      const world = getWorld();
      const season = param('season') ? seasonById(param('season')) : world.season;
      let weather = getWeather();
      const wParam = param('weather');
      if (wParam) weather = { kind: wParam, cloud: wParam === 'clear' ? 0 : 0.9, label: wParam, wind: 12 };
      const pref = getState().themePref;
      let elevation = world.sun.elevation;
      // A forced theme moves the painted sky to match it.
      if (pref === 'night' && elevation > -8) elevation = -14;
      if (pref === 'day' && elevation < 8) elevation = 24;
      const festival = param('festival') || (world.festivals.isBirthday ? 'birthday' : world.festivals.active?.mode);
      return { world, season, weather, elevation, festival };
    };

    const offscreen = (w = W, h = H) => {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * dpr));
      c.height = Math.max(1, Math.round(h * dpr));
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      return [c, g];
    };

    // ---- static painting ----------------------------------------------------
    const paintStatic = () => {
      const { world, season, weather, elevation, festival } = state();
      const col = skyColors(elevation, { season, weather });
      const night = clamp((-elevation - 2) / 10, 0, 1);
      const dayness = col.day;
      const rand = seeded(11);

      // Map azimuth to x with south at the centre, so the day's arc is visible.
      const azX = (az) => W * (0.5 + (az - 180) / 220);
      const elY = (el) => H * 0.7 - (el / 70) * H * 0.6;
      const sunX = clamp(azX(world.sun.azimuth), W * 0.08, W * 0.92);
      const sunY = elY(Math.max(-2, world.sun.elevation));
      const lightFromLeft = sunX < W * 0.5;

      // Sky gradient, sun and moon.
      const [sky, g] = offscreen();
      const grad = g.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, rgbToCss(col.top));
      grad.addColorStop(0.5, rgbToCss(mix(col.top, col.mid, 0.75)));
      grad.addColorStop(0.74, rgbToCss(col.mid));
      grad.addColorStop(0.9, rgbToCss(col.horizon));
      grad.addColorStop(1, rgbToCss(col.horizon));
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);

      // A warm band low on the horizon at the golden hours.
      const golden = clamp(1 - Math.abs(elevation - 2) / 9, 0, 1);
      if (golden > 0.02) {
        const band = g.createRadialGradient(sunX, H * 0.78, 0, sunX, H * 0.78, W * 0.7);
        band.addColorStop(0, `rgba(255,170,100,${0.38 * golden})`);
        band.addColorStop(1, 'rgba(255,170,100,0)');
        g.fillStyle = band;
        g.fillRect(0, 0, W, H);
      }

      // The Milky Way, faint, on dark nights.
      if (night > 0.6) {
        g.save();
        g.translate(W * 0.55, H * 0.3);
        g.rotate(-0.55);
        const mw = g.createLinearGradient(0, -H * 0.12, 0, H * 0.12);
        const a = 0.07 * night * (1 - (weather?.cloud ?? 0)) * (1 - (world.moon.illumination || 0) * 0.6);
        mw.addColorStop(0, 'rgba(200,210,255,0)');
        mw.addColorStop(0.5, `rgba(214,220,255,${a})`);
        mw.addColorStop(1, 'rgba(200,210,255,0)');
        g.fillStyle = mw;
        g.fillRect(-W, -H * 0.12, W * 2, H * 0.24);
        g.restore();
      }

      const sunVisible = elevation > -3;
      const covered = ['cloudy', 'rain', 'storm', 'drizzle'].includes(weather?.kind);
      if (sunVisible) {
        const warm = Math.max(0, 1 - Math.max(0, elevation) / 14);
        const sunCol = mix([255, 252, 240], [255, 170, 90], warm);
        const r = Math.min(W, H) * 0.034;
        const glow = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, r * 12);
        glow.addColorStop(0, rgbToCss(sunCol, covered ? 0.3 : 0.6));
        glow.addColorStop(0.18, rgbToCss(sunCol, covered ? 0.1 : 0.2));
        glow.addColorStop(1, rgbToCss(sunCol, 0));
        g.fillStyle = glow;
        g.fillRect(0, 0, W, H);
        g.fillStyle = rgbToCss(sunCol, covered ? 0.25 : 1);
        g.beginPath();
        g.arc(sunX, sunY, r, 0, Math.PI * 2);
        g.fill();
      }

      const moon = world.moon;
      if (moon.elevation > -2 && moon.illumination > 0.02 && night > 0.1) {
        const mx = clamp(azX(moon.azimuth), W * 0.1, W * 0.9);
        const my = elY(moon.elevation);
        const r = Math.min(W, H) * 0.03;
        const halo = g.createRadialGradient(mx, my, 0, mx, my, r * 8);
        halo.addColorStop(0, `rgba(220,226,255,${0.24 * moon.illumination})`);
        halo.addColorStop(1, 'rgba(220,226,255,0)');
        g.fillStyle = halo;
        g.fillRect(0, 0, W, H);
        // The lit part of the disc for the real phase, with a few maria.
        g.save();
        g.translate(mx, my);
        g.fillStyle = 'rgba(30,34,52,0.9)';
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        g.clip();
        g.fillStyle = '#f2efe4';
        g.beginPath();
        const waxing = moon.waxing;
        const k = Math.cos(moon.phase * Math.PI * 2); // 1 new, -1 full
        g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, !waxing);
        g.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0 === waxing);
        g.fill();
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = 'rgba(150,150,160,0.28)';
        [
          [-0.3, -0.25, 0.28],
          [0.2, 0.1, 0.22],
          [-0.1, 0.35, 0.16],
        ].forEach(([x, y, s]) => {
          g.beginPath();
          g.arc(x * r, y * r, s * r, 0, Math.PI * 2);
          g.fill();
        });
        g.restore();
      }

      // ---- the Himalaya, shaded by the real sun --------------------------------
      const alpenglow = Math.max(0, 1 - Math.abs(elevation - 1.5) / 7) * (1 - night);
      const farBase = mix(col.horizon, col.top, 0.3);
      const far = mix(farBase, [24, 30, 54], 0.22 + night * 0.45);
      const snowLit = mix(mix([250, 252, 255], [255, 180, 150], alpenglow), [110, 120, 156], night * 0.8);
      const snowShade = mix(mix(far, [150, 170, 210], 0.55), [40, 48, 80], night * 0.6);

      const range = (pts, fill, { snow = 0, relief = 0, haze = 0 } = {}) => {
        const [c, lg] = offscreen();
        lg.beginPath();
        lg.moveTo(0, H);
        pts.forEach(([x, y]) => lg.lineTo(x, y));
        lg.lineTo(W, H);
        lg.closePath();
        lg.fillStyle = rgbToCss(fill);
        lg.fill();
        lg.save();
        lg.clip();
        if (relief) {
          // Shaded relief: slopes facing the sun are lit, the far sides fall
          // into blue shadow. Slopes are smoothed over a few metres of ridge
          // and each strip fades down its fall line, so it reads as rock
          // and snow, not stripes.
          const n = pts.length;
          const slopeAt = (i) => {
            const a2 = pts[Math.max(0, i - 4)];
            const b2 = pts[Math.min(n - 1, i + 4)];
            return (b2[1] - a2[1]) / Math.max(1, b2[0] - a2[0]);
          };
          const litC = snow ? snowLit : mix(fill, [255, 255, 255], 0.22);
          const shadeC = snow ? snowShade : mix(fill, [0, 6, 30], 0.4);
          for (let i = 0; i < n - 1; i++) {
            const [x, y] = pts[i];
            const facing = (lightFromLeft ? -1 : 1) * slopeAt(i);
            const depth = H * relief * (0.75 + 0.35 * Math.sin(i * 0.21 + y * 0.05) + 0.15 * Math.sin(i * 0.9));
            const c = facing > 0 ? litC : shadeC;
            const a = facing > 0 ? clamp(facing * 1.3, 0, 0.9) : clamp(-facing * 1.1 + 0.1, 0, 0.62);
            const sg = lg.createLinearGradient(0, y, 0, y + depth);
            sg.addColorStop(0, rgbToCss(c, a));
            sg.addColorStop(1, rgbToCss(c, 0));
            lg.fillStyle = sg;
            lg.fillRect(x, y - 1, pts[i + 1][0] - x + 0.75, depth);
          }
        }
        if (snow) {
          // Snow lies above the snow line; below it, rock in the haze.
          const top = Math.min(...pts.map((p) => p[1]));
          const line = top + H * snow;
          const sg = lg.createLinearGradient(0, line - H * 0.04, 0, line + H * 0.07);
          sg.addColorStop(0, rgbToCss(far, 0));
          sg.addColorStop(1, rgbToCss(far, 0.96));
          lg.fillStyle = sg;
          lg.fillRect(0, line - H * 0.04, W, H);
        }
        if (haze) {
          const hz = lg.createLinearGradient(0, H * 0.5, 0, H);
          hz.addColorStop(0, rgbToCss(col.horizon, 0));
          hz.addColorStop(1, rgbToCss(col.horizon, haze));
          lg.fillStyle = hz;
          lg.fillRect(0, H * 0.5, W, H * 0.5);
        }
        lg.restore();
        return c;
      };

      const isWinter = Boolean(season?.scene?.winter) || season?.id === 'hemanta' || season?.id === 'shishir' || weather?.kind === 'snow';
      const farPts = ridge(W, 11, { base: H * 0.72, amp: H * 0.2, peaks: 6, jag: 1.1, points: Math.max(240, Math.round(W / 3)) });
      const farLayer = range(farPts, far, { snow: isWinter ? 0.165 : 0.11, relief: 0.12, haze: isWinter ? 0.34 : 0.45 });
      const midC = mix(mix(far, dayness > 0.5 ? (isWinter ? [62, 82, 102] : [52, 76, 74]) : [12, 18, 32], 0.6), col.horizon, 0.12);
      const midLayer = range(ridge(W, 23, { base: H * 0.83, amp: H * 0.11, peaks: 2, jag: 0.5 }), midC, { snow: isWinter ? 0.042 : 0, relief: 0.06, haze: isWinter ? 0.38 : 0.3 });

      // ---- Patan rooftops and pagodas -----------------------------------------
      const [city, cg] = offscreen();
      const cityC = dayness > 0.5 ? mix(mix([64, 82, 84], col.horizon, 0.45), col.mid, 0.1) : mix([8, 10, 20], col.mid, 0.12);
      const base = H * 0.905;
      cg.fillStyle = rgbToCss(cityC);
      const windows = [];
      const roofs = [];
      let x = -10;
      const r3 = seeded(41);
      const pagodaAt = [0.12, 0.47, 0.5, 0.79].map((p) => p * W);
      while (x < W + 20) {
        const bw = 18 + r3() * 34;
        const bh = H * (0.022 + r3() * 0.034);
        cg.fillRect(x, base - bh, bw + 0.5, H);
        roofs.push({ x: x + bw / 2, y: base - bh, w: bw });
        // Winter rime & fresh snow dusting resting on Patan flat rooftops
        if (isWinter) {
          cg.save();
          cg.fillStyle = night > 0.45 ? 'rgba(204,228,252,0.52)' : 'rgba(246,251,255,0.88)';
          cg.beginPath();
          cg.roundRect(x + 0.5, base - bh - 2.4, Math.max(4, bw - 1), 3.6, 2);
          cg.fill();
          cg.restore();
        }
        // a stair head or a water tank on some roofs
        if (r3() < 0.35) cg.fillRect(x + bw * 0.6, base - bh - 6, bw * 0.28, 6);
        if (r3() < 0.25) {
          cg.beginPath();
          cg.ellipse(x + bw * 0.25, base - bh - 4, 4, 4, 0, 0, Math.PI * 2);
          cg.fill();
        }
        const rows = Math.floor(bh / 9);
        for (let rr = 0; rr < rows; rr++)
          for (let cc = 0; cc < Math.floor(bw / 9); cc++)
            if (r3() < 0.32) windows.push([x + 3 + cc * 9, base - bh + 4 + rr * 9, r3()]);
        x += bw;
      }
      // Pagodas: tiered roofs with flared eaves and a gilded gajur on top.
      const pagoda = (px, tiers, size) => {
        const bh = H * 0.05 * size;
        cg.fillRect(px - 16 * size, base - bh, 32 * size, bh);
        let y = base - bh;
        for (let i = 0; i < tiers; i++) {
          const w = (46 - i * 9) * size;
          const h = (14 - i * 1.5) * size;
          cg.beginPath();
          cg.moveTo(px - w / 2 - 4 * size, y + 2 * size);
          cg.quadraticCurveTo(px - w / 2, y - 1, px - w / 4, y - h);
          cg.lineTo(px + w / 4, y - h);
          cg.quadraticCurveTo(px + w / 2, y - 1, px + w / 2 + 4 * size, y + 2 * size);
          cg.closePath();
          cg.fill();
          // Crisp snowcap resting along curved pagoda eaves in Nepal winter
          if (isWinter) {
            cg.save();
            cg.strokeStyle = night > 0.45 ? 'rgba(208,232,255,0.68)' : 'rgba(250,253,255,0.92)';
            cg.lineWidth = Math.max(1.6, 2.5 * size);
            cg.lineCap = 'round';
            cg.beginPath();
            cg.moveTo(px - w / 2 - 2.5 * size, y + 0.5 * size);
            cg.quadraticCurveTo(px - w / 2, y - 2.2 * size, px - w / 4, y - h - 0.6 * size);
            cg.lineTo(px + w / 4, y - h - 0.6 * size);
            cg.quadraticCurveTo(px + w / 2, y - 2.2 * size, px + w / 2 + 2.5 * size, y + 0.5 * size);
            cg.stroke();
            cg.restore();
          }
          if (i < tiers - 1) cg.fillRect(px - w / 4 + 3 * size, y - h - 8 * size, w / 2 - 6 * size, 8 * size);
          y -= h + (i < tiers - 1 ? 8 * size : 0);
        }
        cg.fillRect(px - 1.2 * size, y - 12 * size, 2.4 * size, 12 * size);
        cg.save();
        cg.fillStyle = night > 0.5 ? 'rgba(255,200,110,0.9)' : 'rgba(214,168,72,0.95)';
        cg.beginPath();
        cg.arc(px, y - 13 * size, 2.6 * size, 0, Math.PI * 2);
        cg.fill();
        cg.restore();
      };
      const scale = clamp(W / 1280, 0.6, 1.3);
      pagoda(pagodaAt[0], 3, scale);
      pagoda(pagodaAt[1], 2, scale * 0.8);
      pagoda(pagodaAt[2], 3, scale * 1.1);
      pagoda(pagodaAt[3], 5, scale * 0.95);
      if (night > 0.35) {
        windows.forEach(([wx, wy, lit]) => {
          if (lit > 0.55) return;
          cg.fillStyle = `rgba(255,${190 + Math.round(lit * 60)},120,${0.55 + lit * 0.4})`;
          cg.fillRect(wx, wy, 3, 4);
        });
      }
      // Daytime: the city sits in the valley haze, so the words above stay
      // readable.
      if (dayness > 0.3) {
        const hz = cg.createLinearGradient(0, base - H * 0.12, 0, H);
        hz.addColorStop(0, rgbToCss(col.horizon, 0.15));
        hz.addColorStop(1, rgbToCss(col.horizon, 0.35));
        cg.globalCompositeOperation = 'source-atop';
        cg.fillStyle = hz;
        cg.fillRect(0, 0, W, H);
        cg.globalCompositeOperation = 'source-over';
      }

      layers = { sky, farLayer, midLayer, city, col, night, festival, weather, season, elevation, sunX, sunY, dayness, roofs };

      const lum = luminance(mix(col.mid, col.top, 0.4));
      const nextTone = lum > 0.32 ? 'light' : 'dark';
      if (nextTone !== tone) {
        tone = nextTone;
        onTone?.(tone);
      }

      // ---- the moving parts for this sky ----------------------------------------
      if (!stars.length) stars = Array.from({ length: 260 }, () => ({ x: rand(), y: rand() * 0.7, r: rand() ** 3 * 1.6 + 0.3, tw: rand() * Math.PI * 2, sp: 0.6 + rand() * 1.8 }));
      const cloudCount = Math.max(2, Math.round(3 + (weather?.cloud ?? 0.25) * 9 + (season?.id === 'barsha' ? 5 : 0) - (season?.id === 'sharad' && !weather ? 1 : 0)));
      // Each cloud is a pre-rendered puff cluster, lit from the sun's side.
      const lit = mix(mix(col.mid, [255, 255, 255], 0.65 * dayness + 0.08), [255, 214, 180], golden * 0.5);
      const shade = mix(mix(col.mid, col.top, 0.3), [90, 96, 120], 0.25 + night * 0.4);
      clouds = Array.from({ length: cloudCount }, (_, i) => {
        const cw = W * (0.14 + rand() * 0.18);
        const ch = cw * 0.42;
        const [cc, cx] = offscreen(cw, ch);
        const puffs2 = 6 + Math.floor(rand() * 6);
        for (let p = 0; p < puffs2; p++) {
          const px = cw * (0.15 + rand() * 0.7);
          const py = ch * (0.45 + rand() * 0.25);
          const pr = ch * (0.22 + rand() * 0.28);
          const pg = cx.createRadialGradient(px - (lightFromLeft ? pr * 0.3 : -pr * 0.3), py - pr * 0.4, pr * 0.1, px, py, pr);
          pg.addColorStop(0, rgbToCss(lit, 0.85));
          pg.addColorStop(0.6, rgbToCss(mix(lit, shade, 0.5), 0.5));
          pg.addColorStop(1, rgbToCss(shade, 0));
          cx.fillStyle = pg;
          cx.fillRect(0, 0, cw, ch);
        }
        return { img: cc, w: cw, h: ch, x: rand() * 1.3 - 0.15, y: 0.08 + rand() * 0.42, sp: 0.004 + rand() * 0.008, layer: i % 2, alpha: 0.55 + rand() * 0.4 };
      });
      const raining = ['rain', 'drizzle', 'storm'].includes(weather?.kind);
      drops = raining ? Array.from({ length: weather.kind === 'drizzle' ? 90 : 220 }, () => ({ x: rand(), y: rand(), l: 0.02 + rand() * 0.03, sp: 0.9 + rand() * 0.8 })) : [];
      const snowCount = isWinter ? (W < 768 ? 78 : 155) : 0;
      if (!snowCount) {
        flakes = [];
      } else if (flakes.length !== snowCount) {
        // Stateful pixel-space 3-depth-layer snowflakes (never resets on 20s sky repaints!)
        flakes = Array.from({ length: snowCount }, (_, idx) => {
          const depth = idx < snowCount * 0.42 ? 0 : idx < snowCount * 0.82 ? 1 : 2;
          const baseVy = depth === 0 ? 18 + rand() * 14 : depth === 1 ? 34 + rand() * 24 : 56 + rand() * 34;
          const baseVx = (rand() - 0.35) * (depth === 0 ? 8 : depth === 1 ? 16 : 24);
          return {
            x: rand() * (W || 1200),
            y: rand() * (H || 800),
            vx: baseVx,
            vy: baseVy,
            baseVx,
            baseVy,
            depth,
            r: depth === 0 ? 0.9 + rand() * 0.9 : depth === 1 ? 1.6 + rand() * 1.4 : 2.6 + rand() * 2.1,
            ph: rand() * Math.PI * 2,
            sway: 10 + rand() * 18,
            rot: rand() * Math.PI * 2,
            spin: (rand() - 0.5) * 1.6,
            a: depth === 0 ? 0.28 + rand() * 0.24 : depth === 1 ? 0.46 + rand() * 0.32 : 0.65 + rand() * 0.3,
            crystal: depth === 2 && rand() > 0.38,
          };
        });
      }
      diyos = festival === 'diyo' ? Array.from({ length: 18 }, (_, i) => ({ x: (i + 0.5) / 18, ph: rand() * 6 })) : [];
      puffs = festival === 'colours' ? Array.from({ length: 14 }, () => ({ x: rand(), y: 0.25 + rand() * 0.5, r: 0.05 + rand() * 0.1, c: ['#ff3d7f', '#ffd400', '#18c3a1', '#7a5cff', '#ff7a1a'][Math.floor(rand() * 5)] })) : [];
      if (festival === 'kites') seedKites();
      else kites = [];
    };

    // ---- Dashain kites ---------------------------------------------------------
    // Each kite is tied to a rooftop. It wants to sit downwind at an angle
    // set by the wind; gusts make it dance, the string sags when the wind
    // drops, and the pointer can tug it. Two ribbon tails follow with simple
    // verlet physics.
    const seedKites = () => {
      const want = W < 600 ? 4 : W < 1100 ? 5 : 7;
      if (kites.length === want && kites[0]?.W === W) return;
      const r = seeded(77);
      const roofs = layers?.roofs || [];
      kites = Array.from({ length: want }, (_, i) => {
        const ax = W * (0.06 + (i + 0.3 * r()) * (0.9 / want));
        const roof = roofs.reduce((best, p) => (Math.abs(p.x - ax) < Math.abs(best.x - ax) ? p : best), roofs[0] || { x: ax, y: H * 0.88 });
        const L = H * (0.48 + r() * 0.24);
        const [a, b] = KITE_COLOURS[i % KITE_COLOURS.length];
        const kite = { W, ax: roof.x, ay: roof.y - 2, L, a, b, s: (W < 600 ? 11 : 14) * (0.8 + r() * 0.5), ph: r() * 10, x: roof.x, y: roof.y - L * 0.9, vx: 0, vy: 0, angle: 0, tail: [] };
        for (let k = 0; k < 7; k++) kite.tail.push({ x: kite.x, y: kite.y + k * 5, px: kite.x, py: kite.y + k * 5 });
        return kite;
      });
    };

    const windNow = (t) => {
      const kmh = layers?.weather?.wind ?? 8;
      const base = clamp(kmh / 18, 0.25, 1.4);
      const gust = 0.75 + 0.25 * Math.sin(t * 0.37) + 0.18 * Math.sin(t * 1.13 + 2) + 0.1 * Math.sin(t * 2.9);
      return base * gust;
    };

    const stepKites = (t, dt) => {
      const wind = windNow(t);
      kites.forEach((k) => {
        // Where the wind would hold it: downwind (to the right) and high.
        const elev = clamp(0.95 + wind * 0.35, 0.9, 1.35) + Math.sin(t * 0.6 + k.ph) * 0.1;
        const lateral = Math.sin(t * 0.43 + k.ph) * 0.22 + 0.18;
        let tx = k.ax + Math.cos(elev - lateral) * k.L * 0.55;
        let ty = k.ay - Math.sin(elev) * k.L * (0.8 + 0.12 * wind);
        // Pointer: a tug pulls the kite towards it and makes it climb.
        if (pointer.inside) {
          const dx = pointer.x - k.x;
          const dy = pointer.y - k.y;
          const d = Math.hypot(dx, dy);
          const reach = Math.max(140, W * 0.12);
          if (d < reach) {
            const f = (1 - d / reach) ** 2;
            tx += dx * 0.55 * f + pointer.vx * 0.04 * f;
            ty += dy * 0.35 * f - 40 * f;
          }
        }
        const kSpring = 2.2 + wind;
        k.vx += (tx - k.x) * kSpring * dt - k.vx * 1.8 * dt;
        k.vy += (ty - k.y) * kSpring * dt - k.vy * 1.8 * dt;
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        // The string never stretches.
        const sx = k.x - k.ax;
        const sy = k.y - k.ay;
        const len = Math.hypot(sx, sy);
        if (len > k.L) {
          k.x = k.ax + (sx / len) * k.L;
          k.y = k.ay + (sy / len) * k.L;
        }
        k.angle = Math.atan2(k.vx, -k.vy - 30) * 0.25 + Math.sin(t * 2.3 + k.ph) * 0.12 * wind;
        k.tension = clamp(len / k.L, 0, 1);
        // Tail: verlet chain hanging from the kite's bottom corner.
        const bx = k.x - Math.sin(k.angle) * k.s;
        const by = k.y + Math.cos(k.angle) * k.s;
        k.tail[0].x = bx;
        k.tail[0].y = by;
        for (let i = 1; i < k.tail.length; i++) {
          const p = k.tail[i];
          const vx = (p.x - p.px) * 0.96;
          const vy = (p.y - p.py) * 0.96;
          p.px = p.x;
          p.py = p.y;
          p.x += vx + wind * 1600 * dt * dt;
          p.y += vy + 900 * dt * dt;
          const q = k.tail[i - 1];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const d = Math.hypot(dx, dy) || 1;
          const seg = k.s * 0.42;
          p.x = q.x + (dx / d) * seg;
          p.y = q.y + (dy / d) * seg;
        }
      });
    };

    const drawKites = (t) => {
      const night = layers.night;
      kites.forEach((k) => {
        // String: sags more when slack.
        const sag = k.L * 0.16 * (1.15 - k.tension) + 8;
        ctx.strokeStyle = night > 0.5 ? 'rgba(220,226,255,0.22)' : 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(k.ax, k.ay);
        ctx.quadraticCurveTo((k.ax + k.x) / 2 + sag * 0.4, (k.ay + k.y) / 2 + sag, k.x, k.y);
        ctx.stroke();
        // Tail ribbon.
        ctx.strokeStyle = k.b;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        k.tail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
        // The changa: a paper diamond in two colours with a bamboo cross.
        const s = k.s;
        ctx.save();
        ctx.translate(k.x, k.y);
        ctx.rotate(k.angle);
        const flex = 1 + Math.sin(t * 6 + k.ph) * 0.04;
        ctx.fillStyle = k.a;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.82 * flex, 0);
        ctx.lineTo(0, s);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = k.b;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(-s * 0.82 * flex, 0);
        ctx.lineTo(0, s);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = night > 0.5 ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.moveTo(-s * 0.82 * flex, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(s * 0.82 * flex, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(40,24,10,0.45)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(0, s);
        ctx.moveTo(-s * 0.82 * flex, 0);
        ctx.quadraticCurveTo(0, -s * 0.28, s * 0.82 * flex, 0);
        ctx.stroke();
        ctx.restore();
      });
    };

    // A linge ping, the bamboo swing raised for Dashain, on the hillside.
    const drawPing = (t) => {
      if (W < 640) return;
      const night = layers.night;
      const px = W * 0.585;
      const ground = H * 0.88;
      const h = H * 0.15;
      const spread = h * 0.32;
      ctx.strokeStyle = night > 0.5 ? 'rgba(10,12,22,0.95)' : 'rgba(58,62,52,0.9)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - spread, ground);
      ctx.lineTo(px, ground - h);
      ctx.lineTo(px + spread, ground);
      ctx.moveTo(px - spread * 0.55, ground);
      ctx.lineTo(px, ground - h);
      ctx.lineTo(px + spread * 0.55, ground);
      ctx.stroke();
      const swing = Math.sin(t * 1.25) * 0.55;
      const len = h * 0.78;
      const sx = px + Math.sin(swing) * len;
      const sy = ground - h + Math.cos(swing) * len;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px - 2, ground - h + 2);
      ctx.lineTo(sx - 4, sy);
      ctx.moveTo(px + 2, ground - h + 2);
      ctx.lineTo(sx + 4, sy);
      ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sx - 6, sy);
      ctx.lineTo(sx + 6, sy);
      ctx.stroke();
      // someone on the swing, standing, as you do on a ping
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(sx, sy - 15, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - 1.6, sy - 12.5, 3.2, 12);
    };

    // ---- per frame ---------------------------------------------------------------
    const resize = () => {
      W = Math.max(1, canvas.clientWidth);
      H = Math.max(1, canvas.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, W < 768 ? 1.2 : 1.5);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      kites = [];
      paintStatic();
      draw(performance.now());
    };

    const draw = (time) => {
      if (!layers) return;
      const t = time / 1000;
      const dt = lastTime ? clamp(t - lastTime, 0, 0.05) : 0.016;
      lastTime = t;
      const { sky, farLayer, midLayer, city, col, night, festival, weather } = layers;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(sky, 0, 0, W, H);

      // Stars, dimmed by clouds and the moon.
      const starVis = night * (1 - (weather?.cloud ?? 0) * 0.85);
      if (starVis > 0.02) {
        ctx.fillStyle = '#f0f0ff';
        stars.forEach((s) => {
          ctx.globalAlpha = starVis * (0.55 + 0.45 * Math.sin(t * s.sp + s.tw));
          ctx.beginPath();
          ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
        // Now and then a shooting star.
        if (!meteor && Math.random() < dt * 0.06 * starVis) meteor = { x: Math.random() * W * 0.8 + W * 0.1, y: Math.random() * H * 0.3, life: 0, dir: Math.random() < 0.5 ? -1 : 1 };
        if (meteor) {
          meteor.life += dt;
          const q = meteor.life / 0.9;
          const hx = meteor.x + meteor.dir * q * W * 0.18;
          const hy = meteor.y + q * H * 0.12;
          const tg = ctx.createLinearGradient(hx, hy, hx - meteor.dir * 80, hy - 50);
          tg.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - q)})`);
          tg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = tg;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx - meteor.dir * 80, hy - 50);
          ctx.stroke();
          if (q >= 1) meteor = null;
        }
      }

      // Clouds behind the far range, then between the ranges.
      const cloudAt = (c, speed) => (((c.x + t * c.sp * speed) % 1.4) + 1.4) % 1.4 - 0.2;
      clouds.forEach((c) => {
        if (c.layer !== 0) return;
        ctx.globalAlpha = c.alpha;
        ctx.drawImage(c.img, cloudAt(c, 0.1) * W, c.y * H, c.w, c.h);
      });
      ctx.globalAlpha = 1;
      ctx.drawImage(farLayer, 0, 0, W, H);
      clouds.forEach((c) => {
        if (c.layer !== 1) return;
        ctx.globalAlpha = c.alpha * 0.8;
        ctx.drawImage(c.img, cloudAt(c, 0.14) * W, (c.y + 0.24) * H, c.w * 1.2, c.h * 1.1);
      });
      ctx.globalAlpha = 1;

      // Birds: a loose flock crossing in daylight.
      if (layers.dayness > 0.4 && !reduce) {
        if (!birds && Math.random() < dt * 0.025) birds = { t: 0, y: H * (0.2 + Math.random() * 0.25), dir: Math.random() < 0.5 ? 1 : -1, n: 4 + Math.floor(Math.random() * 5) };
        if (birds) {
          birds.t += dt;
          const q = birds.t / 22;
          ctx.strokeStyle = 'rgba(30,36,44,0.55)';
          ctx.lineWidth = 1.2;
          for (let i = 0; i < birds.n; i++) {
            const bx = (birds.dir > 0 ? -0.05 + q * 1.1 : 1.05 - q * 1.1) * W - birds.dir * i * 16;
            const by = birds.y + Math.abs(i - birds.n / 2) * 7 + Math.sin(t * 1.5 + i) * 3;
            const flap = Math.sin(t * 9 + i * 1.7) * 3.5;
            ctx.beginPath();
            ctx.moveTo(bx - 5, by - flap);
            ctx.quadraticCurveTo(bx - 2, by - 1, bx, by);
            ctx.quadraticCurveTo(bx + 2, by - 1, bx + 5, by - flap);
            ctx.stroke();
          }
          if (q >= 1) birds = null;
        }
      }

      ctx.drawImage(midLayer, 0, 0, W, H);

      // Holi colour in the air.
      puffs.forEach((p) => {
        const g = ctx.createRadialGradient(p.x * W, p.y * H, 0, p.x * W, p.y * H, p.r * W);
        g.addColorStop(0, `${p.c}55`);
        g.addColorStop(1, `${p.c}00`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      });

      if (festival === 'kites') drawPing(t);
      ctx.drawImage(city, 0, 0, W, H);
      if (festival === 'kites' && kites.length) {
        if (!reduce) stepKites(t, dt);
        drawKites(t);
      }

      // Chhath: the sun reflected in a pond at the foot of the hills.
      if (festival === 'sun') {
        const py = H * 0.9;
        const pg = ctx.createLinearGradient(0, py, 0, H);
        pg.addColorStop(0, rgbToCss(mix(col.horizon, [30, 40, 60], 0.3), 0.9));
        pg.addColorStop(1, rgbToCss(mix(col.mid, [10, 14, 24], 0.5), 0.95));
        ctx.fillStyle = pg;
        ctx.fillRect(0, py, W, H - py);
        for (let i = 0; i < 14; i++) {
          const yy = py + 6 + i * 6;
          const w = (60 - i * 3) * (1 + 0.15 * Math.sin(t * 2 + i));
          ctx.fillStyle = `rgba(255,190,110,${0.5 - i * 0.03})`;
          ctx.fillRect(layers.sunX - w / 2, yy, w, 2);
        }
      }

      // Tihar: a row of diyo along the bottom edge.
      diyos.forEach((d) => {
        const x = d.x * W;
        const y = H * 0.965;
        const f = 0.8 + 0.2 * Math.sin(t * 9 + d.ph) + 0.1 * Math.sin(t * 23 + d.ph);
        const g = ctx.createRadialGradient(x, y - 8, 0, x, y - 8, 26);
        g.addColorStop(0, `rgba(255,200,90,${0.55 * f})`);
        g.addColorStop(1, 'rgba(255,160,60,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 30, y - 40, 60, 60);
        ctx.fillStyle = '#b4532a';
        ctx.beginPath();
        ctx.ellipse(x, y, 9, 4, 0, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = `rgba(255,${190 + 40 * f},120,${f})`;
        ctx.beginPath();
        ctx.ellipse(x, y - 6, 2.4, 6 * f, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // Rain and lightning, when it is really raining in Lalitpur.
      if (drops.length) {
        ctx.strokeStyle = col.day > 0.5 ? 'rgba(220,230,245,0.35)' : 'rgba(170,185,220,0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        drops.forEach((d) => {
          const y = ((d.y + t * d.sp * 0.9) % 1.1) - 0.05;
          const x = d.x * W - y * 30;
          ctx.moveTo(x, y * H);
          ctx.lineTo(x - 6, y * H + d.l * H);
        });
        ctx.stroke();
        if (weather?.kind === 'storm') {
          if (flash <= 0 && Math.random() < 0.004) flash = 1;
          if (flash > 0) {
            ctx.fillStyle = `rgba(220,225,255,${flash * 0.35})`;
            ctx.fillRect(0, 0, W, H);
            flash -= 0.08;
          }
        }
      }

      // True fluid-physics 3-layer winter snow with silky local cursor aerodynamic wake!
      if (flakes.length) {
        // Decay cursor velocity smoothly so stopping the mouse never leaves stale drift
        const decay = Math.pow(0.015, dt);
        pointer.vx *= decay;
        pointer.vy *= decay;
        const pvx = clamp(pointer.vx, -680, 680);
        const pvy = clamp(pointer.vy, -520, 520);
        const ambientWind = Math.sin(t * 0.28) * 14 + Math.cos(t * 0.13) * 8;
        const reach = W < 768 ? 110 : 168;
        const reachSq = reach * reach;
        const isDay = col.day > 0.4;
        const frostRgb = isDay ? '255,255,255' : '216,236,255';

        // Advance active click wind-gust rings
        for (let gi = gusts.length - 1; gi >= 0; gi--) {
          const gItem = gusts[gi];
          gItem.age += dt;
          if (gItem.age > 1.1) gusts.splice(gi, 1);
        }

        ctx.lineCap = 'round';
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          const depthMul = f.depth === 0 ? 0.45 : f.depth === 1 ? 0.85 : 1.18;
          const targetVx = f.baseVx + ambientWind * depthMul + Math.sin(t * (0.75 + f.depth * 0.22) + f.ph) * f.sway;
          const targetVy = f.baseVy;

          // Smooth local aerodynamic eddy around cursor (only nearby flakes react — zero teleport!)
          let shimmerBoost = 0;
          if (pointer.inside) {
            const dx = f.x - pointer.x;
            const dy = f.y - pointer.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < reachSq && dSq > 1) {
              const dist = Math.sqrt(dSq);
              const k = (1 - dist / reach);
              const falloff = k * k * depthMul;
              const nx = dx / dist;
              const ny = dy / dist;
              // Gentle radial parting + tangential vortex curl + local cursor slipstream
              const swirl = (pvx >= 0 ? 1 : -1) * 58 * falloff;
              f.vx += (nx * 95 * falloff - ny * swirl + pvx * 0.42 * falloff) * dt * 4.5;
              f.vy += (ny * 75 * falloff + nx * swirl + pvy * 0.32 * falloff - 32 * falloff) * dt * 4.5;
              shimmerBoost = falloff * 0.38;
            }
          }

          // Expanding click gust ring impulses
          for (let gi = 0; gi < gusts.length; gi++) {
            const gItem = gusts[gi];
            const ringR = 24 + gItem.age * 260;
            const dx = f.x - gItem.x;
            const dy = f.y - gItem.y;
            const d = Math.hypot(dx, dy) || 1;
            const band = Math.max(0, 1 - Math.abs(d - ringR) / 72) * (1 - gItem.age / 1.1);
            if (band > 0.01) {
              f.vx += (dx / d) * band * 240 * dt * depthMul;
              f.vy += ((dy / d) * 180 - 60) * band * dt * depthMul;
            }
          }

          // Smooth aerodynamic drag back to calm winter breeze
          const relax = 1 - Math.exp(-dt * 2.4);
          f.vx += (targetVx - f.vx) * relax;
          f.vy += (targetVy - f.vy) * relax;
          f.vx = clamp(f.vx, -260, 260);
          f.vy = clamp(f.vy, -140, 240);

          if (!reduce) {
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            f.rot += (f.spin + f.vx * 0.012) * dt;
          }

          // Seamless toroidal wrap around edges
          if (f.y > H + 12) {
            f.y = -10;
            f.x = Math.random() * W;
            f.vx = f.baseVx;
            f.vy = f.baseVy;
          } else if (f.y < -20) {
            f.y = H + 8;
          }
          if (f.x > W + 16) f.x = -12;
          else if (f.x < -16) f.x = W + 12;

          const alpha = Math.min(0.96, f.a * (0.76 + 0.24 * Math.sin(t * 2.1 + f.ph)) + shimmerBoost);
          if (f.crystal) {
            // Crisp 6-spoke hexagonal winter ice crystal in the foreground
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.rot);
            ctx.strokeStyle = `rgba(${frostRgb},${alpha.toFixed(2)})`;
            ctx.lineWidth = 0.85;
            const cr = f.r * 1.45;
            ctx.beginPath();
            for (let s = 0; s < 3; s++) {
              const a = (s * Math.PI) / 3;
              const cx0 = Math.cos(a) * cr;
              const cy0 = Math.sin(a) * cr;
              ctx.moveTo(-cx0, -cy0);
              ctx.lineTo(cx0, cy0);
            }
            ctx.stroke();
            ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.85).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(0, 0, f.r * 0.42, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            ctx.fillStyle = `rgba(${frostRgb},${alpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Subtle luminous thermal frost-eddy ring on click
        for (let gi = 0; gi < gusts.length; gi++) {
          const gItem = gusts[gi];
          const p = gItem.age / 1.1;
          ctx.strokeStyle = `rgba(196, 232, 255, ${(0.28 * (1 - p)).toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(gItem.x, gItem.y, 18 + p * 230, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Fog lying in the valley (fog weather, or winter Hemanta/Shishir inversions).
      const fogAmt = weather?.kind === 'fog' ? 0.8 : (layers.season?.scene?.fog ?? 0) * (col.day > 0.3 && layers.elevation < 28 ? 0.85 : 0.42);
      if (fogAmt > 0.05) {
        const driftX = Math.sin(t * 0.14) * W * 0.04;
        const fg = ctx.createLinearGradient(0, H * 0.56, 0, H);
        const fc = mix(col.horizon, [226, 236, 246], col.day * 0.65);
        fg.addColorStop(0, rgbToCss(fc, 0));
        fg.addColorStop(0.55, rgbToCss(fc, fogAmt * 0.46));
        fg.addColorStop(1, rgbToCss(fc, fogAmt * 0.7));
        ctx.fillStyle = fg;
        ctx.fillRect(0, H * 0.56, W, H * 0.44);
        // Low rolling silvery valley mist ribbon above Patan rooftops
        const mist = ctx.createRadialGradient(W * 0.5 + driftX, H * 0.88, W * 0.05, W * 0.5 + driftX, H * 0.88, W * 0.62);
        mist.addColorStop(0, rgbToCss(fc, fogAmt * 0.34));
        mist.addColorStop(1, rgbToCss(fc, 0));
        ctx.fillStyle = mist;
        ctx.fillRect(0, H * 0.68, W, H * 0.32);
      }
    };

    const loop = (time) => {
      raf = 0;
      if (!visible || document.hidden) return;
      raf = requestAnimationFrame(loop);
      if (time - lastPaint > 20000) {
        paintStatic();
        lastPaint = time;
      }
      draw(time);
    };
    const run = () => {
      if (!reduce && !raf && visible && !document.hidden) {
        lastTime = 0;
        raf = requestAnimationFrame(loop);
      }
    };

    const onPointer = (e) => {
      if (!visible || e.pointerType === 'touch') return;
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const now = performance.now() / 1000;
      const insideNow = y >= 0 && y <= r.height && x >= 0 && x <= r.width;
      if (pointer.inside && insideNow) {
        const dt = Math.max(0.014, now - pointer.t);
        const rawVx = clamp((x - pointer.x) / dt, -900, 900);
        const rawVy = clamp((y - pointer.y) / dt, -900, 900);
        // Smooth low-pass filter so cursor slipstream never jerks
        pointer.vx = pointer.vx * 0.45 + rawVx * 0.55;
        pointer.vy = pointer.vy * 0.45 + rawVy * 0.55;
      } else {
        pointer.vx = 0;
        pointer.vy = 0;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.t = now;
      pointer.inside = insideNow;
    };
    const onPointerDown = (e) => {
      if (!visible || !flakes.length) return;
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (y >= 0 && y <= r.height && x >= 0 && x <= r.width) {
        gusts.push({ x, y, age: 0 });
      }
    };
    const onPointerLeave = () => {
      pointer.inside = false;
      pointer.vx = 0;
      pointer.vy = 0;
    };

    resize();
    lastPaint = performance.now();
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(resize);
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      run();
    });
    io.observe(canvas);
    const onVis = () => run();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    run();

    // Repaint when the theme preference or weather changes.
    const mo = new MutationObserver(() => {
      paintStatic();
      draw(performance.now());
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-season', 'data-festival'] });
    const weatherPoll = setInterval(() => {
      const w = getWeather();
      if (w && w !== layers?.weather && !param('weather')) {
        paintStatic();
        draw(performance.now());
      }
    }, 3000);

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      clearInterval(weatherPoll);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointerDown);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [onTone]);

  return <canvas ref={ref} className="sky-canvas" aria-hidden="true" />;
}
