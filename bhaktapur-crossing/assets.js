// Everything drawn in this film: the man, the cow, pigeons, the truck, the temple, the stage.
// Local coordinates: y is negative upwards, the origin is on the ground. All ink widths are screen px.
import { PAL, shape, plane, ink, star, sparkle, ellipse, rrect, spline, xform, move, path, reg, twos, clamp, lerp, seg, ss, eo, eio, back, TAU, hash, rng, text as toonText } from './engine/toon.js';

export const W = 1920, H = 1080, HORIZON = 640;
export const INK = PAL.ink;
export const SKIN = '#C98E62', SKIND = '#A9744E';
export const CREAM = '#FBF3DF';

// keyframes: [[t, v], ...] smoothstepped between keys, held outside
export function K(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [a, va] = keys[i - 1], [b, vb] = keys[i]; return va + (vb - va) * ss((t - a) / (b - a)); }
  return keys[keys.length - 1][1];
}
export const mixc = (a, b, k) => {
  const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const A = hx(a), B = hx(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
};
export const tint = (c, k) => mixc(c, '#FFF8E8', k);
export const shade = (c, k) => mixc(c, '#2B2420', k);

// ---------------------------------------------------------------- hands (a glove: all parts stroked first, then filled)
function glove(ctx, parts, fill, lw, seed) {
  const [ox, oy] = reg(seed, 0.8);
  ctx.save(); ctx.lineJoin = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = lw;
  for (const [cx, cy, rx, ry, r] of parts) { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, r || 0, 0, TAU); ctx.stroke(); }
  ctx.fillStyle = fill;
  for (const [cx, cy, rx, ry, r] of parts) { ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, Math.max(1, rx - lw * 0.35), Math.max(1, ry - lw * 0.35), r || 0, 0, TAU); ctx.fill(); }
  ctx.restore();
}
const HANDS = {
  open: [[0, 0, 25, 28], [-17, -30, 9, 19, -0.3], [-3, -38, 9, 21], [12, -34, 9, 19, 0.2], [26, -8, 9, 17, 0.9]],
  point: [[0, 0, 25, 27], [-4, -52, 8.5, 31], [-20, -6, 10, 11], [18, -2, 10, 11], [28, -10, 9, 15, 0.9]],
  fist: [[0, 0, 26, 25], [-14, -22, 10, 11], [3, -25, 10, 11], [19, -20, 9, 10], [26, 6, 9, 14, 0.5]],
  thumb: [[0, 0, 26, 25], [-14, 20, 10, 10], [3, 24, 10, 10], [19, 20, 9, 9], [0, -36, 10, 23]],
};
function hand(ctx, x, y, rot, pose, k = 1, fill = SKIN) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
  glove(ctx, HANDS[pose] || HANDS.open, fill, 5 / k, 40 + pose.length);
  ctx.restore();
}

// ---------------------------------------------------------------- 2-bone IK
function ik(sx, sy, tx, ty, L1, L2, bend, sg = 1) {
  let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy);
  const maxd = (L1 + L2) * 0.985;
  if (d > maxd) { dx *= maxd / d; dy *= maxd / d; d = maxd; tx = sx + dx; ty = sy + dy; }
  d = Math.max(d, 24);
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const mk = b => ({ ex: sx + dx * a / d + (-dy / d) * h * b, ey: sy + dy * a / d + (dx / d) * h * b });
  // gravity: the elbow hangs below the line from shoulder to hand, and outward when the arm is vertical
  const A = mk(1), B = mk(-1), sc = e => e.ey + sg * e.ex * bend;
  const e = sc(A) >= sc(B) ? A : B;
  return { ex: e.ex, ey: e.ey, hx: tx, hy: ty };
}
function ribbon(ctx, pts, w, fill, lw, seed) {
  const [ox, oy] = reg(seed, 0.9);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = w + lw * 2; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
  ctx.strokeStyle = fill; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x + ox, y + oy) : ctx.moveTo(x + ox, y + oy)); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- the man: a held drawing, only hands, eyes, mouth move
const CAP = spline([[-68, -50], [-66, -104], [-14, -122], [70, -150], [72, -108], [70, -50]], true, 6);
export function head(ctx, t, p, iw = 4.4) {
  const dx = p.turn * 30, far = 1 - 0.45 * Math.abs(p.turn);
  // ears + hair behind
  shape(ctx, ellipse(-62, 6, 11, 18, 18), { fill: SKIN, line: iw * 0.8, seed: 51, grain: 0.15 });
  shape(ctx, ellipse(62, 6, 11, 18, 18), { fill: SKIN, line: iw * 0.8, seed: 52, grain: 0.15 });
  shape(ctx, spline([[0, -80], [44, -68], [64, -14], [50, 44], [18, 78], [-18, 78], [-50, 44], [-64, -14], [-44, -68]], true, 8), { fill: SKIN, line: iw, seed: 53, grain: 0.25, breaks: 0.1 });
  // hair at the temples
  shape(ctx, ellipse(-57, -50, 6, 17, 12), { fill: INK, line: 0, off: [0, 0], grain: 0 });
  shape(ctx, ellipse(57, -50, 6, 17, 12), { fill: INK, line: 0, off: [0, 0], grain: 0 });
  // eyes
  const eyes = [[dx - 26, -20, (dx > 0 ? far : 1)], [dx + 26, -20, (dx < 0 ? far : 1)]];
  eyes.forEach(([ex, ey, f], i) => {
    const rx = 17 * f, ry = 21;
    if (p.eye === 1 || p.eye === 2) {
      shape(ctx, ellipse(ex, ey, rx, ry, 24), { fill: PAL.white, line: iw * 0.8, seed: 60 + i, grain: 0, breaks: 0.05 });
      if (p.eye === 2) { // dazed: ink spiral
        const sp = []; for (let k = 0; k < 40; k++) { const a = k * 0.55 + t * 9 * (i ? 1 : -1), r = 1.5 + k * 0.28; sp.push([ex + Math.cos(a) * r * f, ey + Math.sin(a) * r]); }
        ink(ctx, sp, 3.2, { seed: 70 + i, taper: false, wob: 0.1 });
      } else {
        const px = ex + p.lx * (rx - 9), py = ey + p.ly * (ry - 10);
        shape(ctx, ellipse(px, py, 8.5 * f, 9.5, 14), { fill: INK, line: 0, off: [0, 0], grain: 0 });
        shape(ctx, ellipse(px - 2.5 * f, py - 3.5, 2.6, 2.6, 8), { fill: PAL.white, line: 0, off: [0, 0], grain: 0 });
      }
    } else if (p.eye === 0) ink(ctx, [[ex - rx, ey + 2], [ex, ey + 5], [ex + rx, ey + 2]], 5, { seed: 72 + i, taper: false });
    else ink(ctx, [[ex - rx, ey + 6], [ex - rx * 0.4, ey - 6], [ex + rx * 0.4, ey - 6], [ex + rx, ey + 6]], 5, { seed: 74 + i, taper: false }); // happy arc
  });
  // brows
  for (let i = 0; i < 2; i++) {
    const sg = i ? 1 : -1, ex = dx + sg * 26, b = p.brow;
    ink(ctx, [[ex - 18, -56 + (sg < 0 ? -b : b) * 6 + p.browUp * -8], [ex + 18, -56 + (sg < 0 ? b : -b) * 6 + p.browUp * -8]], 6.5, { seed: 80 + i, taper: true });
  }
  // nose (part of the outline when turned), moustache, mouth
  const nx = dx + p.turn * 32;
  shape(ctx, spline([[nx - 14, -6], [nx + 10 * Math.sign(p.turn || 1), -16], [nx + 18 * Math.sign(p.turn || 1), 16], [nx + 4, 24], [nx - 14, 18]], true, 6), { fill: SKIN, line: iw * 0.9, seed: 85, grain: 0.1, breaks: 0.05 });
  const mx = dx * 0.9 + p.turn * 12;
  shape(ctx, spline([[mx - 26, 34], [mx - 10, 27], [mx, 32], [mx + 10, 27], [mx + 26, 34], [mx + 12, 41], [mx, 37], [mx - 12, 41]], true, 5), { fill: INK, line: 0, off: [0, 0], grain: 0 });
  const my = 56;
  if (p.mouth === 'smile') ink(ctx, [[mx - 22, my], [mx, my + 11], [mx + 22, my]], 5, { seed: 90, taper: false });
  else if (p.mouth === 'grin') { shape(ctx, spline([[mx - 24, my - 2], [mx, my + 4], [mx + 24, my - 2], [mx + 18, my + 16], [mx, my + 22], [mx - 18, my + 16]], true, 5), { fill: PAL.white, line: iw * 0.8, seed: 91, grain: 0, breaks: 0 }); ink(ctx, [[mx - 22, my + 4], [mx + 22, my + 4]], 3, { seed: 92 }); }
  else if (p.mouth === 'open') { shape(ctx, ellipse(mx, my + 8, 17, 15, 16), { fill: '#5A2B2B', line: iw * 0.8, seed: 93, grain: 0, breaks: 0 }); shape(ctx, ellipse(mx, my + 15, 10, 6, 10), { fill: PAL.coral, line: 0, off: [0, 0], grain: 0 }); }
  else if (p.mouth === 'O') shape(ctx, ellipse(mx, my + 8, 10, 14, 16), { fill: '#5A2B2B', line: iw * 0.8, seed: 94, grain: 0, breaks: 0 });
  else if (p.mouth === 'wavy') { const w = []; for (let k = 0; k <= 12; k++) w.push([mx - 24 + k * 4, my + 6 + Math.sin(k * 1.3 + t * 14) * 4]); ink(ctx, w, 4.5, { seed: 95, taper: false }); }
  else ink(ctx, [[mx - 16, my + 4], [mx + 16, my + 4]], 5, { seed: 96, taper: false });
  // cap (dhaka topi): the front is taller than the back
  if (p.hat !== false) {
    ctx.save();
    ctx.translate(p.capDx || 0, p.capDy || 0);
    shape(ctx, CAP, { fill: PAL.coral, line: iw, seed: 100, grain: 0.3, breaks: 0.08,
      shade: [{ pts: [[-70, -50], [-70, -66], [75, -66], [75, -50]], color: PAL.coralD }] });
    ctx.save(); const [ox, oy] = reg(101, 0.8); path(ctx, CAP.map(([x, y]) => [x + ox, y + oy])); ctx.clip();
    for (let i = 0; i < 6; i++) { // painted diamond pattern, off-register like everything else
      const cx = -50 + i * 25, cy = -88 + (i % 2) * -6 - i * 3;
      ctx.fillStyle = i % 2 ? PAL.mustard : PAL.tealD;
      ctx.beginPath(); ctx.moveTo(cx, cy - 15); ctx.lineTo(cx + 11, cy); ctx.lineTo(cx, cy + 15); ctx.lineTo(cx - 11, cy); ctx.closePath(); ctx.fill();
    }
    ctx.restore(); ctx.restore();
  }
  if (p.phones > 0) { // headphones drop onto the head
    const k = p.phones, dy = -(1 - k) * 360;
    ctx.save(); ctx.translate(0, dy);
    ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 20; ctx.beginPath(); ctx.arc(0, -40, 92, Math.PI * 1.04, Math.PI * 1.96); ctx.stroke();
    ctx.strokeStyle = PAL.chrome; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(0, -40, 92, Math.PI * 1.04, Math.PI * 1.96); ctx.stroke();
    shape(ctx, ellipse(-84, 2, 25, 36, 24), { fill: PAL.coral, line: iw, seed: 104, grain: 0.2 });
    shape(ctx, ellipse(84, 2, 25, 36, 24), { fill: PAL.coral, line: iw, seed: 105, grain: 0.2 });
    shape(ctx, ellipse(-84, 2, 11, 19, 16), { fill: PAL.coralD, line: 0, off: [0, 0], grain: 0 });
    shape(ctx, ellipse(84, 2, 11, 19, 16), { fill: PAL.coralD, line: 0, off: [0, 0], grain: 0 });
    ctx.restore();
  }
}

export function man(ctx, t, p0) {
  const p = Object.assign({ x: 960, y: 900, s: 0.9, sx: 1, sqx: 1, sqy: 1, rot: 0, rotOy: 0, turn: 0, lx: 0, ly: 0, eye: 1, mouth: 'smile', brow: 0, browUp: 0,
    bob: 0, tilt: 0, aL: { x: -150, y: -250, pose: 'open' }, aR: { x: 150, y: -250, pose: 'open' }, lL: [0, 0], lR: [0, 0], phone: 0, flash: 0, phones: 0, radio: 0,
    dizzy: 0, shadow: 1, bend: 1 }, p0);
  const lw = 4.6;
  if (p.shadow > 0) shape(ctx, ellipse(p.x + 16, p.y + 8, 125 * p.s * (p.rot ? 1.5 : 1), 17 * p.s, 30), { fill: 'rgba(70,45,30,0.2)', line: 0, grain: 0, off: [0, 0], alpha: p.shadow });
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.translate(0, -p.rotOy); ctx.scale(p.s * p.sx * p.sqx, p.s * p.sqy); ctx.translate(0, -p.bob);
  // legs (trousers) and shoes
  [[-1, p.lL], [1, p.lR]].forEach(([sg, L], i) => {
    const hx = sg * 40, ax = sg * 46 + L[0], ay = -30 + L[1];
    shape(ctx, [[hx - 36, -258], [hx + 36, -258], [ax + 24, ay], [ax - 24, ay]], { fill: PAL.blueD, line: lw, seed: 110 + i, grain: 0.3, breaks: 0.1 });
    shape(ctx, spline([[ax - 40, ay + 16], [ax - 28, ay - 2], [ax + 22, ay - 4], [ax + 48, ay + 14], [ax + 40, ay + 30], [ax - 36, ay + 30]], true, 5), { fill: INK, line: 0, off: [0, 0], grain: 0 });
    shape(ctx, ellipse(ax + 26, ay + 10, 10, 4, 10), { fill: PAL.white, line: 0, off: [0, 0], grain: 0, alpha: 0.7 });
  });
  // kurta + vest
  shape(ctx, spline([[-95, -478], [0, -490], [95, -478], [112, -340], [122, -200], [0, -190], [-122, -200], [-112, -340]], true, 6), { fill: CREAM, line: lw, seed: 120, grain: 0.3, breaks: 0.08,
    shade: [{ pts: [[40, -490], [130, -490], [130, -190], [60, -190]], color: PAL.paperD, alpha: 0.7 }] });
  const vestL = [[-95, -474], [-22, -486], [-6, -330], [-12, -270], [-112, -276], [-102, -380]];
  shape(ctx, vestL, { fill: PAL.plum, line: lw, seed: 121, grain: 0.3, breaks: 0.1 });
  shape(ctx, vestL.map(([x, y]) => [-x, y]), { fill: PAL.plum, line: lw, seed: 122, grain: 0.3, breaks: 0.1 });
  for (let i = 0; i < 3; i++) shape(ctx, ellipse(14, -440 + i * 54, 6, 6, 8), { fill: PAL.mustardL, line: 0, off: [0, 0], grain: 0 });
  if (p.radio) { // a 1950s transistor radio clipped to the belt
    shape(ctx, rrect(-118, -270, 84, 58, 10), { fill: PAL.mustard, line: lw, seed: 125, grain: 0.3 });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) shape(ctx, ellipse(-104 + i * 13, -250 + j * 14, 3.5, 3.5, 8), { fill: INK, line: 0, off: [0, 0], grain: 0 });
    shape(ctx, ellipse(-52, -240, 11, 11, 14), { fill: PAL.coral, line: 3, seed: 126, grain: 0 });
    ink(ctx, [[-108, -270], [-128, -330]], 3.5, { seed: 127, taper: false });
  }
  // arms: sleeves as an ink ribbon with a colour ribbon on top, hands as gloves
  const arms = [[-1, p.aL, 130], [1, p.aR, 131]];
  for (const [sg, A, sd] of arms) {
    const sh = [sg * 90, -452], r = ik(sh[0], sh[1], A.x, A.y, 150, 150, p.bend, sg);
    const dirx = r.hx - r.ex, diry = r.hy - r.ey, dl = Math.hypot(dirx, diry) || 1;
    const wx = r.hx - dirx / dl * 18, wy = r.hy - diry / dl * 18;
    if (p.phone && sg === 1) { // phone between the palm and the fingers, screen toward him
      ctx.save(); ctx.translate(r.hx + 6, r.hy - 40); ctx.rotate(0.14);
      shape(ctx, rrect(-26, -52, 52, 98, 9), { fill: PAL.inkSoft, line: 4, seed: 140, grain: 0.1, breaks: 0.05 });
      shape(ctx, rrect(-20, -44, 40, 78, 5), { fill: p.flash > 0 ? PAL.white : PAL.blueL, line: 0, off: [0, 0], grain: 0 });
      ctx.restore();
    }
    ribbon(ctx, [sh, [r.ex, r.ey], [wx, wy]], 40, CREAM, 4.4, sd);
    const ang = Math.atan2(diry, dirx) + Math.PI / 2;
    hand(ctx, r.hx, r.hy, A.pose === 'thumb' ? 0 : ang, A.pose || 'open', A.k || 1);
  }
  // neck + head (rotates about the neck)
  shape(ctx, [[-22, -500], [22, -500], [26, -468], [-26, -468]], { fill: SKIND, line: 0, off: [0, 0], grain: 0.2 });
  ctx.translate(0, -548 + (p.hy || 0)); ctx.rotate(p.tilt);
  head(ctx, t, p, lw);
  if (p.dizzy) for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; star(ctx, Math.cos(a) * 92, -122 + Math.sin(a) * 20, 14, { n: 4, inner: 0.4, fill: PAL.mustardL, line: 2.5, off: [0, 0] }); }
  ctx.restore();
  if (p.flash > 0) { const fx = p.x + (p.phoneX ?? 190) * p.s, fy = p.y - 560 * p.s; star(ctx, fx, fy, 70 * p.flash, { n: 8, inner: 0.35, fill: PAL.white, off: [0, 0], rot: p.flash }); }
}

// ---------------------------------------------------------------- the cow
export function cow(ctx, t, p0) {
  const p = Object.assign({ x: 600, y: 900, s: 0.9, sx: 1, sqx: 1, sqy: 1, walk: 0, headDown: 0, tail: 0, shadow: 1 }, p0);
  const lw = 4.6;
  if (p.shadow) shape(ctx, ellipse(p.x, p.y + 6, 250 * p.s, 20 * p.s, 30), { fill: 'rgba(70,45,30,0.2)', line: 0, grain: 0, off: [0, 0] });
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.s * p.sx * p.sqx, p.s * p.sqy);
  const sw = ph => Math.sin(p.walk * TAU + ph) * 22;
  [[-150, 0.0, 1], [95, 0.5, 1], [-100, 0.5, 0], [150, 0.0, 0]].forEach(([lx, ph, back_], i) => {
    const dx = sw(ph * TAU);
    shape(ctx, [[lx - 20, -170], [lx + 20, -170], [lx + 17 + dx, -22], [lx - 17 + dx, -22]], { fill: back_ ? PAL.paperD : PAL.paper, line: lw, seed: 150 + i, grain: 0.3, breaks: 0.1 });
    shape(ctx, [[lx - 20 + dx, -26], [lx + 20 + dx, -26], [lx + 22 + dx, 0], [lx - 22 + dx, 0]], { fill: INK, line: 0, off: [0, 0], grain: 0 });
  });
  const body = spline([[-195, -300], [-120, -342], [40, -346], [150, -332], [208, -292], [204, -204], [172, -150], [100, -140], [-100, -140], [-176, -160], [-212, -232]], true, 8);
  // tail
  const sway = Math.sin(twos(t) * 5 + p.tail) * 22 + p.tail * 30;
  ink(ctx, [[-205, -300], [-250 + sway * 0.4, -250], [-258 + sway, -170]], 7, { seed: 160, taper: true });
  shape(ctx, ellipse(-258 + sway, -158, 12, 24, 14, 0, TAU, 0.2), { fill: INK, line: 0, off: [0, 0], grain: 0 });
  shape(ctx, body, { fill: CREAM, line: lw, seed: 161, grain: 0.3, breaks: 0.08,
    shade: [{ pts: spline([[-170, -330], [-90, -350], [-60, -290], [-120, -230], [-190, -250]], true, 6), color: PAL.kraft },
      { pts: spline([[20, -340], [110, -350], [150, -300], [90, -250], [20, -270]], true, 6), color: PAL.kraft },
      { pts: [[-120, -170], [10, -190], [10, -130], [-130, -130]], color: PAL.paperD, alpha: 0.8 }] });
  // head
  ctx.save(); ctx.translate(190, -300); ctx.rotate(p.headDown * 0.5); ctx.translate(-190, 300);
  shape(ctx, spline([[185, -345], [262, -352], [314, -306], [322, -252], [300, -214], [250, -208], [204, -240]], true, 7), { fill: CREAM, line: lw, seed: 162, grain: 0.3, breaks: 0.08 });
  shape(ctx, ellipse(306, -234, 28, 23, 22), { fill: PAL.pink, line: lw * 0.8, seed: 163, grain: 0.2 });
  shape(ctx, ellipse(300, -236, 4, 5, 8), { fill: INK, line: 0, off: [0, 0], grain: 0 });
  shape(ctx, ellipse(212, -318, 32, 14, 18, 0, TAU, -0.5), { fill: PAL.paperD, line: lw * 0.8, seed: 164, grain: 0.2 });
  ink(ctx, [[232, -350], [216, -392], [244, -418]], 9, { seed: 165, color: INK, taper: true });
  ink(ctx, [[232, -350], [216, -392], [244, -418]], 5, { seed: 166, color: PAL.paper, taper: true });
  shape(ctx, ellipse(270, -296, 11, 13, 14), { fill: PAL.white, line: 3, seed: 167, grain: 0 });
  shape(ctx, ellipse(273, -294, 5.5, 7, 10), { fill: INK, line: 0, off: [0, 0], grain: 0 });
  shape(ctx, ellipse(282, -326, 8, 8, 10), { fill: PAL.coral, line: 2.5, seed: 168, grain: 0 }); // tika
  ctx.restore();
  // marigold garland
  for (let i = 0; i < 7; i++) { const u = i / 6, a = 0.2 + u * 1.9; shape(ctx, ellipse(168 + Math.cos(a - 1.3) * 30, -318 + u * 120, 13, 13, 10), { fill: i % 2 ? PAL.mustard : PAL.coral, line: 2.8, seed: 170 + i, grain: 0 }); }
  ctx.restore();
}

// ---------------------------------------------------------------- pigeon (faces +x; mirror with sx)
export function pigeon(ctx, t, p0) {
  const p = Object.assign({ x: 800, y: 300, s: 1, sx: 1, flap: 0, fold: 0 }, p0);
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.s * p.sx, p.s);
  const lw = 3.4;
  shape(ctx, [[-26, -2], [-52, -8], [-48, 8], [-26, 8]], { fill: PAL.blueD, line: lw, seed: 180, grain: 0.2 });
  shape(ctx, spline([[-28, -6], [-8, -18], [20, -16], [34, -6], [26, 10], [-2, 14], [-26, 8]], true, 6), { fill: PAL.blue, line: lw, seed: 181, grain: 0.3 });
  shape(ctx, ellipse(30, -18, 10, 10, 12), { fill: PAL.blue, line: lw, seed: 182, grain: 0.2 });
  shape(ctx, [[38, -20], [50, -17], [38, -13]], { fill: PAL.mustard, line: 2.4, seed: 183, grain: 0 });
  shape(ctx, ellipse(33, -20, 2.4, 2.4, 6), { fill: INK, line: 0, off: [0, 0], grain: 0 });
  const up = [[-6, -12], [-22, -62], [18, -16]], down = [[-6, -8], [-30, 34], [16, -2]], fo = [[-26, -8], [-34, 6], [14, 6]];
  const w = up.map((a, i) => [lerp(down[i][0], a[0], p.flap), lerp(down[i][1], a[1], p.flap)]).map((a, i) => [lerp(a[0], fo[i][0], p.fold), lerp(a[1], fo[i][1], p.fold)]);
  shape(ctx, w, { fill: PAL.blueD, line: lw, seed: 184, grain: 0.2 });
  if (p.fold > 0.5) ink(ctx, [[0, 12], [0, 22]], 2.5, { seed: 185 });
  ctx.restore();
}

// ---------------------------------------------------------------- the temple: a plain five-tier pagoda in geometry
export function temple(ctx, x, y, s, wall, roof, trim) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const lw = 3.6 / s;
  [380, 330, 285, 245].forEach((w, i) => shape(ctx, [[-w, -26 * i], [w, -26 * i], [w, -26 * (i + 1)], [-w, -26 * (i + 1)]], { fill: i % 2 ? wall : tint(wall, 0.25), line: lw, seed: 200 + i, grain: 0.3, breaks: 0.15 }));
  shape(ctx, [[-132, -104], [132, -104], [132, -250], [-132, -250]], { fill: wall, line: lw, seed: 210, grain: 0.3, breaks: 0.12 });
  shape(ctx, spline([[-36, -104], [-36, -190], [0, -220], [36, -190], [36, -104]], true, 6), { fill: shade(wall, 0.45), line: lw, seed: 211, grain: 0.2 });
  [-98, 98].forEach((wx, i) => { shape(ctx, [[wx - 18, -180], [wx + 18, -180], [wx + 18, -222], [wx - 18, -222]], { fill: shade(wall, 0.4), line: lw * 0.8, seed: 212 + i, grain: 0 }); });
  for (let i = 0; i < 5; i++) {
    const b = -250 - i * 98, w = 250 - i * 38;
    if (i > 0) shape(ctx, [[-(w + 14), b + 40], [w + 14, b + 40], [w + 14, b], [-(w + 14), b]], { fill: i % 2 ? tint(wall, 0.15) : wall, line: lw, seed: 220 + i, grain: 0.3, breaks: 0.12 });
    shape(ctx, [[-w, b], [-w * 0.92, b - 12], [-w * 0.5, b - 58], [w * 0.5, b - 58], [w * 0.92, b - 12], [w, b], [w * 0.88, b + 16], [-w * 0.88, b + 16]], { fill: roof, line: lw, seed: 230 + i, grain: 0.35, breaks: 0.12 });
    for (const sg of [-1, 1]) shape(ctx, ellipse(sg * w * 0.97, b + 22, 8, 8, 10), { fill: trim, line: lw * 0.6, seed: 240 + i, grain: 0 });
    ink(ctx, [[-w * 0.8, b + 8], [w * 0.8, b + 8]], 2.6 / s, { seed: 250 + i, taper: false, alpha: 0.5 });
  }
  const top = -250 - 4 * 98 - 58;
  shape(ctx, [[-30, top], [30, top], [20, top - 30], [-20, top - 30]], { fill: wall, line: lw, seed: 260, grain: 0.2 });
  shape(ctx, spline([[-22, top - 30], [22, top - 30], [30, top - 56], [10, top - 74], [4, top - 118], [0, top - 150], [-4, top - 118], [-10, top - 74], [-30, top - 56]], true, 6), { fill: trim, line: lw, seed: 261, grain: 0.2 });
  ctx.restore();
}

function himalaya(ctx, col, snow, x0, y, k) {
  const R = rng(77), pts = [[x0 - 100, y]];
  for (let i = 0; i < 16; i++) { const x = x0 + i * 150, h = (70 + R() * 200) * k; pts.push([x, y - h], [x + 75, y - h * 0.4 - R() * 20]); }
  pts.push([x0 + 16 * 150 + 100, y]);
  plane(ctx, pts, col, { grain: 0.2 });
  for (let i = 1; i < pts.length - 1; i += 2) { const [px, py] = pts[i]; const h = y - py; if (h > 140 * k) plane(ctx, [[px - 40, py + h * 0.28], [px, py], [px + 38, py + h * 0.24], [px + 10, py + h * 0.18], [px - 10, py + h * 0.3]], snow, { grain: 0.1 }); }
}

function flags(ctx, t, x0, y0, x1, y1, n = 9, sag = 60) {
  const cols = [PAL.coral, PAL.tealD, PAL.mustard, PAL.white, PAL.plum];
  const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push([lerp(x0, x1, u), lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag]); }
  ink(ctx, pts, 3.4, { seed: 270, taper: false, alpha: 0.9 });
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, k = Math.floor(u * 24), a = pts[k], sw = Math.sin(twos(t) * 3 + i * 1.7) * 4;
    shape(ctx, [[a[0] - 22, a[1]], [a[0] + 22, a[1]], [a[0] + sw, a[1] + 52]], { fill: cols[i % 5], line: 2.8, seed: 280 + i, grain: 0.2, breaks: 0.1 });
  }
}

// brick / road patterns, painted once per colour
const PATS = {};
function pattern(ctx, key, build) {
  if (!PATS[key]) { const c = new OffscreenCanvas(240, 80), g = c.getContext('2d'); build(g); PATS[key] = ctx.createPattern(c, 'repeat'); }
  return PATS[key];
}
function floorFill(ctx, col, y0, y1, kind = 'brick') {
  const pat = pattern(ctx, kind + col, g => {
    g.fillStyle = col; g.fillRect(0, 0, 240, 80);
    if (kind === 'brick') {
      g.strokeStyle = 'rgba(43,36,32,0.30)'; g.lineWidth = 3;
      for (const y of [0, 40]) { g.beginPath(); g.moveTo(0, y); g.lineTo(240, y); g.stroke(); }
      for (const x of [0, 120]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 40); g.stroke(); }
      for (const x of [60, 180]) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 80); g.stroke(); }
      const R = rng(9); g.fillStyle = 'rgba(255,240,210,0.045)'; for (let i = 0; i < 10; i++) g.fillRect(R() * 230, R() * 76, 14 + R() * 20, 6);
    } else { const R = rng(11); g.fillStyle = 'rgba(255,240,210,0.07)'; for (let i = 0; i < 30; i++) g.fillRect(R() * 230, R() * 76, 8 + R() * 22, 3); }
  });
  ctx.save(); ctx.fillStyle = pat; ctx.fillRect(-3000, y0, 8000, y1 - y0); ctx.restore();
}
export { floorFill };

// one backdrop for every rule: colour plane, Himalayan zigzag, temple, floor band, a horizon line with gaps
export function stage(ctx, t, o) {
  const { wall, floor, roof, trim, tX = 1400, tS = 0.7, hPar = 0, flagsOn = 0, road = 0 } = o;
  ctx.fillStyle = wall; ctx.fillRect(-3000, -3000, 8000, 3000 + HORIZON);
  if (o.sun) { ctx.save(); ctx.translate(o.sun[0], o.sun[1]); const rr = o.sun[2]; ctx.restore(); }
  himalaya(ctx, mixc(wall, PAL.blue, 0.55), PAL.white, -150 + hPar, HORIZON - 6, 1);
  himalaya(ctx, mixc(wall, PAL.blueD, 0.45), tint(PAL.white, 0.1), -20 + hPar * 1.6, HORIZON - 6, 0.65);
  temple(ctx, tX, HORIZON + 70, tS, shade(wall, 0.18), shade(wall, 0.38), trim || PAL.mustard);
  if (flagsOn) flags(ctx, t, -60, 150, 760, 250, 10, 70);
  floorFill(ctx, floor, HORIZON, 1200, road ? 'brick' : 'brick');
  if (road) { // a dark road with a worn centre line
    ctx.fillStyle = road; ctx.fillRect(-3000, 706, 8000, 1000); floorFill(ctx, road, 706, 1200, 'road');
    ink(ctx, [[-300, 706], [2300, 706]], 5, { seed: 291, breaks: 0.25 });
    for (let i = -2; i < 14; i++) shape(ctx, [[i * 220, 990], [i * 220 + 130, 990], [i * 220 + 130, 1008], [i * 220, 1008]], { fill: PAL.paper, line: 0, off: [0, 0], grain: 0.3, alpha: 0.8 });
  }
  ink(ctx, [[-300, HORIZON], [2300, HORIZON]], 5, { seed: 292, breaks: 0.3 });
}

// ---------------------------------------------------------------- the truck (faces +x, front bumper at the origin)
export function truck(ctx, t, p0) {
  const p = Object.assign({ x: 800, y: 900, s: 0.95, wheel: 0, jig: 0, horn: 0, text: true }, p0);
  const lw = 5, f = twos(t);
  ctx.save(); ctx.translate(p.x, p.y + Math.sin(f * 37) * p.jig * 3); ctx.scale(p.s, p.s);
  const L = -1170;
  shape(ctx, ellipse(-570, 8, 640, 22, 40), { fill: 'rgba(70,45,30,0.22)', line: 0, grain: 0, off: [0, 0] });
  // exhaust stack
  shape(ctx, [[-462, -200], [-440, -200], [-440, -700], [-462, -700]], { fill: PAL.chrome, line: lw * 0.8, seed: 300, grain: 0.2 });
  // flatbed and decorated side board
  shape(ctx, [[L, -250], [-400, -250], [-400, -190], [L, -190]], { fill: PAL.inkSoft, line: lw, seed: 301, grain: 0.2 });
  shape(ctx, [[L, -520], [-405, -520], [-405, -250], [L, -250]], { fill: PAL.teal, line: lw, seed: 302, grain: 0.35, breaks: 0.1 });
  for (let i = 0; i < 17; i++) shape(ctx, ellipse(L + 36 + i * 45, -520, 22, 22, 12, Math.PI, TAU), { fill: i % 2 ? PAL.mustard : PAL.coral, line: 3, seed: 310 + i, grain: 0, breaks: 0 });
  shape(ctx, [[L + 28, -480], [-433, -480], [-433, -276], [L + 28, -276]], { fill: PAL.tealD, line: 4, seed: 303, grain: 0.3 });
  for (let i = 0; i < 6; i++) { const ax = L + 70 + i * 120; shape(ctx, spline([[ax - 40, -300], [ax - 40, -392], [ax, -428], [ax + 40, -392], [ax + 40, -300]], true, 6), { fill: i % 2 ? PAL.mustardL : PAL.coralL, line: 3.2, seed: 330 + i, grain: 0.2 }); shape(ctx, ellipse(ax, -352, 12, 12, 10), { fill: i % 2 ? PAL.coral : PAL.tealD, line: 0, off: [0, 0], grain: 0 }); }
  if (p.text) toonText(ctx, 'HORN OK PLEASE', (L - 433) / 2 + 0, -218, { font: '58px Slab', fill: PAL.paper, plate: PAL.plum, align: 'center', off: [4, 4], maxW: 560 });
  // cab + bonnet
  shape(ctx, [[-430, -190], [-430, -545], [-240, -558], [-150, -384], [-10, -362], [-6, -190]], { fill: PAL.coral, line: lw, seed: 340, grain: 0.35, breaks: 0.08,
    shade: [{ pts: [[-430, -300], [-6, -300], [-6, -190], [-430, -190]], color: PAL.coralD, alpha: 0.5 }] });
  shape(ctx, [[-430, -330], [-6, -330], [-6, -296], [-430, -296]], { fill: PAL.mustard, line: 0, off: [0, 0], grain: 0.3 });
  shape(ctx, [[-408, -520], [-252, -532], [-176, -394], [-408, -394]], { fill: PAL.blueL, line: 4.2, seed: 341, grain: 0.15 });
  ink(ctx, [[-290, -394], [-290, -190]], 3.6, { seed: 342, taper: false, alpha: 0.7 });
  shape(ctx, rrect(-170, -440, 34, 70, 8), { fill: PAL.chrome, line: 3, seed: 343, grain: 0 });
  shape(ctx, ellipse(-10, -310, 20, 24, 14), { fill: PAL.mustardL, line: 4, seed: 344, grain: 0 });
  if (p.horn > 0) for (let i = 0; i < 3; i++) ink(ctx, [[40 + i * 26, -330 - i * 26], [88 + i * 30, -340 - i * 40]], 6, { seed: 345 + i, taper: true });
  shape(ctx, rrect(-34, -232, 56, 36, 10), { fill: PAL.chrome, line: lw * 0.8, seed: 350, grain: 0.1 });
  // the toran: a painted arch above the cab
  shape(ctx, spline([[-440, -545], [-440, -610], [-340, -676], [-240, -610], [-240, -552]], true, 6), { fill: PAL.mustard, line: 4.4, seed: 351, grain: 0.3 });
  star(ctx, -340, -600, 34, { n: 12, inner: 0.55, fill: PAL.coral, line: 3, off: [0, 0], rot: 0.2 });
  // front garland
  for (let i = 0; i < 9; i++) { const u = i / 8; shape(ctx, ellipse(-6 + Math.sin(u * Math.PI) * 18, -362 + u * 150, 11, 11, 10), { fill: i % 2 ? PAL.mustard : PAL.coral, line: 2.8, seed: 355 + i, grain: 0, breaks: 0 }); }
  // wheels
  for (const wx of [-95, -770, -935]) {
    ctx.save(); ctx.translate(wx, -92); ctx.rotate(p.wheel / 92);
    shape(ctx, ellipse(0, 0, 92, 92, 40), { fill: INK, line: 0, off: [0, 0], grain: 0.2 });
    shape(ctx, ellipse(0, 0, 50, 50, 28), { fill: PAL.chrome, line: 4, seed: 360, grain: 0.1 });
    for (let k = 0; k < 6; k++) ink(ctx, [[0, 0], [Math.cos(k * TAU / 6) * 80, Math.sin(k * TAU / 6) * 80]], 4, { seed: 361, color: PAL.inkSoft, taper: false, alpha: 0.7 });
    shape(ctx, ellipse(0, 0, 14, 14, 10), { fill: PAL.mustard, line: 3, seed: 362, grain: 0 });
    ctx.restore();
  }
  shape(ctx, [[-1000, -190], [-960, -190], [-960, -60], [-1000, -60]], { fill: INK, line: 0, off: [0, 0], grain: 0.1 });
  ctx.restore();
}
