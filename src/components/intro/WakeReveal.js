// The handoff from the takeoff scene to the page: a 2D cloud deck painted
// over the live hero, then cut open (destination-out) along the departing
// aircraft's path until the whole bank rolls away. The page is alive and
// visible underneath the whole time, so there is never an empty frame.
//
//   const wake = createWakeReveal(canvas, { base, puff });  // CSS colours
//   wake.draw(p);   // p 0..1: 0 is a closed deck, 1 is clear sky
//   wake.dispose();

const smooth = (t) => t * t * (3 - 2 * t);

export function createWakeReveal(canvas, tint = null) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.4);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');

  const night = document.documentElement.dataset.theme === 'night';
  const base = tint?.base || (night ? '#263c4c' : '#c9dbe0');
  const puff = tint?.puff || (night ? 'rgba(164,182,196,0.32)' : 'rgba(250,251,246,0.75)');
  const shade = night ? 'rgba(8,14,24,0.22)' : 'rgba(120,140,160,0.16)';

  // The deck itself is drawn once into an offscreen canvas: a base wash,
  // soft puffs with a slightly darker underside, so it reads as volume.
  const cloud = document.createElement('canvas');
  cloud.width = canvas.width;
  cloud.height = canvas.height;
  const c = cloud.getContext('2d');
  c.scale(dpr, dpr);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  const unit = Math.min(w, h);
  for (let i = 0; i < 64; i++) {
    const x = ((Math.sin(i * 78.23) + 1) / 2) * w;
    const y = ((Math.sin(i * 31.17 + 2) + 1) / 2) * h;
    const r = unit * (0.14 + (i % 7) * 0.04);
    const under = c.createRadialGradient(x, y + r * 0.25, 0, x, y + r * 0.25, r);
    under.addColorStop(0, shade);
    under.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = under;
    c.fillRect(x - r, y - r * 0.75, 2 * r, 2 * r);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, puff);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  return {
    draw(p) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(cloud, 0, 0);
      ctx.scale(dpr, dpr);
      ctx.globalCompositeOperation = 'destination-out';
      // The corridor follows the same line PlaneLayer flies during the sweep
      // (y from 58% to 43% of the viewport), then widens into open sky.
      const travel = Math.min(1, p / 0.82);
      const spread = smooth(Math.max(0, (p - 0.28) / 0.72));
      const steps = 38;
      for (let i = 0; i <= steps * travel; i++) {
        const t = i / steps;
        const x = w * (-0.175 + 1.35 * t);
        const y = h * (0.58 - 0.15 * t);
        const r = unit * (0.035 + spread * 1.42) + Math.sin(t * Math.PI) * h * 0.04;
        const g = ctx.createRadialGradient(x, y, r * 0.48, x, y, r);
        g.addColorStop(0, '#000');
        g.addColorStop(0.65, 'rgba(0,0,0,0.9)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.35, r, Math.sin(t * 6) * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      canvas.style.opacity = String(1 - smooth(Math.max(0, (p - 0.78) / 0.22)));
    },
    dispose() {
      cloud.width = cloud.height = 0;
    },
  };
}
