import { Color } from 'three';

const W = 1280;
const H = 720;
const ease = (a, b, v) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const rgb = (hex) => new Color(hex).convertLinearToSRGB().toArray().map((v) => v * 255);
const ramp = (stops, t, out) => {
  const at = Math.min(Math.max(t, 0), 0.9999) * (stops.length - 1);
  const i = Math.floor(at);
  for (let k = 0; k < 3; k++) out[k] = stops[i][k] + (stops[i + 1][k] - stops[i][k]) * (at - i);
};

// 每條綢帶是一段大圓弧：cx, cy 圓心、r 外緣半徑、w 寬度、wave 起伏、tone 用色段的起點、power 濃度
// 中間留給機台，綢帶集中在左右兩側
const RIBBONS = [
  { cx: -0.35, cy: 1.5, r: 1.42, w: 0.6, wave: 0.05, turn: 0.4, tone: 0, power: 0.75 },
  { cx: 2.5, cy: 1.25, r: 1.25, w: 0.55, wave: 0.07, turn: 2, tone: 0.05, power: 0.85 },
  { cx: -0.5, cy: 0.2, r: 0.86, w: 0.34, wave: 0.06, turn: 1.2, tone: 0.2, power: 0.85 },
  { cx: 2.35, cy: -0.25, r: 1.02, w: 0.42, wave: 0.06, turn: 3.1, tone: 0.25, power: 0.9 },
  { cx: 0.1, cy: 1.75, r: 1.02, w: 0.36, wave: 0.05, turn: 0.2, tone: 0.3, power: 0.9 },
  { cx: 2.2, cy: 1.3, r: 0.84, w: 0.3, wave: 0.05, turn: 4.4, tone: 0.35, power: 0.95 },
  { cx: -0.3, cy: 0.75, r: 0.52, w: 0.2, wave: 0.04, turn: 5, tone: 0.45, power: 0.9 },
  { cx: 2.1, cy: 0.35, r: 0.5, w: 0.2, wave: 0.05, turn: 0.9, tone: 0.45, power: 0.95 },
];

const paintSilk = (ctx, silk) => {
  const image = ctx.getImageData(0, 0, W, H);
  const { data } = image;
  const stops = silk.map(rgb);
  const color = [0, 0, 0];
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const x = px / H;
      const y = py / H;
      const at = (py * W + px) * 4;
      for (const { cx, cy, r, w, wave, turn, tone, power } of RIBBONS) {
        const angle = Math.atan2(y - cy, x - cx);
        const edge = r + wave * Math.sin(angle * 5 + turn);
        const u = (edge - Math.hypot(x - cx, y - cy)) / (w * (0.75 + 0.35 * Math.sin(angle * 3 + turn * 2)));
        if (u < -0.25 || u > 1) continue;
        if (u < 0) {
          const shade = 1 - 0.3 * power * (1 + u * 4) ** 2;
          for (let k = 0; k < 3; k++) data[at + k] *= shade;
          continue;
        }
        const fold = 0.5 + 0.5 * Math.sin(u * 9 + angle * 4 + turn);
        const thread = 0.5 + 0.5 * Math.sin(u * 60 + Math.sin(angle * 6 + turn) * 5);
        const rim = Math.exp(-u * 26);
        ramp(stops, tone + fold * 0.42 + thread * 0.05 + rim * 0.3, color);
        const alpha = power * ease(0, 0.012, u) * (1 - ease(0.25, 1, u));
        for (let k = 0; k < 3; k++) data[at + k] += (color[k] - data[at + k]) * alpha;
      }
    }
  }
  ctx.putImageData(image, 0, 0);
};

const paintRays = (ctx, color) => {
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = color;
  const count = 18;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(W / 2, H * 0.55);
    ctx.arc(W / 2, H * 0.55, W, angle, angle + Math.PI / count);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

export const paintBackdrop = (canvas, { fill, silk, rays }) => {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, W * 0.62);
  fill.forEach((color, i) => glow.addColorStop(i / (fill.length - 1), color));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  if (rays) paintRays(ctx, rays);
  if (silk) paintSilk(ctx, silk);
};
