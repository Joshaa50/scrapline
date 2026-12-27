// Wood and paper for the pages, painted once when the game opens.
import { Rng } from './sim/grid.ts';

function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D, r: Rng) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, new Rng(w + h)); return `url(${c.toDataURL('image/webp', 0.9)})`;
}
/** Planks standing side by side, with grain, knots and a nail at each end. */
const wood = () => paint(560, 560, (g, r) => {
  for (let k = 0; k < 5; k++) {
    const x = k * 112, base = r.pick(['#7d4f2e', '#85552f', '#754a2b', '#8a5a34']);
    g.save(); g.beginPath(); g.rect(x, 0, 112, 560); g.clip(); g.fillStyle = base; g.fillRect(x, 0, 112, 560);
    const ky = r.range(120, 440), kx = x + r.range(30, 82);
    for (let i = -4; i < 24; i++) {
      const gx = x + i * 6 + r.range(-2, 2); g.strokeStyle = r.chance(0.5) ? `rgba(48,24,10,${r.range(0.1, 0.32)})` : `rgba(226,166,104,${r.range(0.05, 0.16)})`; g.lineWidth = r.range(0.8, 2.6); g.beginPath();
      for (let y = 0; y <= 560; y += 14) { const d = gx - kx, near = Math.exp(-(((y - ky) / 46) ** 2)), px = gx + Math.sin(y * 0.0224 + k) * 2 + Math.sign(d || 1) * near * Math.max(0, 22 - Math.abs(d) * 0.5); if (y) g.lineTo(px, y); else g.moveTo(px, y); }
      g.stroke();
    }
    for (let i = 5; i > 0; i--) { g.fillStyle = `rgba(52,26,12,${0.16 + (5 - i) * 0.06})`; g.beginPath(); g.ellipse(kx, ky, i * 2.4, i * 3.8, 0, 0, 7); g.fill(); }
    const edge = g.createLinearGradient(x, 0, x + 112, 0); edge.addColorStop(0, '#2a1206cc'); edge.addColorStop(0.035, '#ffcf9430'); edge.addColorStop(0.12, '#0000'); edge.addColorStop(0.9, '#0000'); edge.addColorStop(1, '#2a1206b0'); g.fillStyle = edge; g.fillRect(x, 0, 112, 560);
    g.restore();
  }
});
/** Warm paper with fibres and a few stains. */
const paper = () => paint(420, 420, (g, r) => {
  g.fillStyle = '#f7e2b6'; g.fillRect(0, 0, 420, 420);
  // Each mark is drawn again past the edges, so the sheet tiles without a seam.
  const all = (x: number, y: number, draw: (x: number, y: number) => void) => { for (const a of [-420, 0, 420]) for (const b of [-420, 0, 420]) draw(x + a, y + b); };
  for (let i = 0; i < 26; i++) { const s = r.range(40, 110), c = r.pick(['228,190,128', '255,244,214', '216,172,108']); all(r.range(0, 420), r.range(0, 420), (x, y) => { if (x < -s || y < -s || x > 420 + s || y > 420 + s) return; const f = g.createRadialGradient(x, y, 0, x, y, s); f.addColorStop(0, `rgba(${c},.34)`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x - s, y - s, s * 2, s * 2); }); }
  for (let i = 0; i < 1500; i++) { g.strokeStyle = r.chance(0.5) ? '#a8743c1c' : '#ffffff40'; g.lineWidth = r.range(0.5, 1.3); const x = r.range(0, 420), y = r.range(0, 420), a = r.range(0, 6.3), l = r.range(2, 9); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
});
export function dress() {
  const s = document.documentElement.style; s.setProperty('--wood', wood()); s.setProperty('--sheet', paper());
}
