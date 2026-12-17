// How to Cross the Square: a 1950s-style safety card, 32 s, 120 bpm.
// One timeline (SEC, CUES, EV) drives the picture, the subtitles, the score and the foley.
import { PAL, shape, plane, ink, text as toonText, fit, measure, star, sparkle, rays, dashed, ellipse, rrect, spline, path, setClock, reg, twos, clamp, lerp, seg, ss, eo, eio, back, TAU, paperFinish, hash } from './engine/toon.js';
import { W, H, HORIZON, INK, CREAM, K, mixc, tint, shade, man, head, cow, pigeon, truck, stage, temple } from './assets.js';

export { W, H };
export const DUR = 32, BEAT = 0.5, BPM = 120;
export const SEC = [
  { id: 'title', kind: 'title', t0: 0, t1: 4 },
  { id: 'r1', kind: 'rule', i: 0, t0: 4, t1: 10, name: 'Look both ways', col: PAL.coral },
  { id: 'r2', kind: 'rule', i: 1, t0: 10, t1: 16, name: 'Mind your back', col: PAL.mustard },
  { id: 'r3', kind: 'rule', i: 2, t0: 16, t1: 26, name: 'Use your ears', col: PAL.tealD },
  { id: 'card', kind: 'card', t0: 26, t1: 32 },
];
export const CUES = [
  { t0: 4.6, t1: 9.4, text: 'Left. Right. Never at the pigeons.' },
  { t0: 10.5, t1: 15.4, text: 'Do not walk backwards for a selfie.' },
  { t0: 16.5, t1: 20.8, text: 'Take your headphones off. Please.' },
];
export const SIL = [[21.0, 22.0], [24.0, 24.7]];            // total silence (music, ambience, everything)
const HIT = 22.0, FREEZE = 0.125;                            // the truck reaches him; the picture holds for three frames
const REGCOL = { title: PAL.mustardL, r1: PAL.tealL, r2: PAL.blueL, r3: PAL.avocadoL };

let REC = null;                                              // text recorder for readcheck
const px = f => +(/(\d+(?:\.\d+)?)px/.exec(f) || [0, 40])[1];
function T(ctx, id, str, x, y, o = {}) {
  toonText(ctx, str, x, y, o);
  if (REC) {
    const font = o.font || '64px Jost', p = px(font), w = measure(ctx, str, font, o.track || 0);
    const x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
    REC.push({ id, text: str, x0, y0: y - p, x1: x0 + w, y1: y + p * 0.25, ...(o.pass ? { pass: true } : {}) });
  }
}
const pop = (t, t0, d = 0.28) => back(seg(t, t0, t0 + d), 1.9);
const tw = t => twos(t);

// ---------------------------------------------------------------- camera ("the stand": never handheld)
const camSet = (ctx, c) => { ctx.translate(W / 2, H / 2); ctx.scale(c.z, c.z); ctx.translate(-c.cx, -c.cy); };
const w2s = (c, x, y) => [W / 2 + c.z * (x - c.cx), H / 2 + c.z * (y - c.cy)];

// ---------------------------------------------------------------- shared furniture
function caption(ctx, t) {
  const cue = CUES.find(c => t >= c.t0 && t < c.t1); if (!cue) return;
  const a = Math.min(ss(seg(t, cue.t0, cue.t0 + 0.16)), 1 - ss(seg(t, cue.t1 - 0.16, cue.t1)));
  const f = fit(ctx, cue.text, '500 {px}px Jost', 42, 1280, 1, 30);
  const w = measure(ctx, f.lines[0], f.font) + 120, h = 78, x = W / 2 - w / 2, y = H - 60 - h;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 10);
  shape(ctx, rrect(x, y, w, h, 12), { fill: PAL.paper, line: 3.2, seed: 901, grain: 0.15, breaks: 0.08, off: [5, 5] });
  star(ctx, x + 30, y + h / 2, 14, { n: 8, inner: 0.4, fill: PAL.coral, off: [0, 0], rot: t * 0.8 });
  star(ctx, x + w - 30, y + h / 2, 14, { n: 8, inner: 0.4, fill: PAL.coral, off: [0, 0], rot: -t * 0.8 });
  T(ctx, 'cap' + CUES.indexOf(cue), cue.text, W / 2, y + h / 2 + f.px * 0.34, { font: f.font, fill: INK, align: 'center' });
  ctx.restore();
}
function header(ctx, t, s) {
  const k = eo(seg(tw(t), s.t0 + 0.05, s.t0 + 0.4)); if (k <= 0) return;
  ctx.save(); ctx.translate(-(1 - k) * 520, 0);
  shape(ctx, ellipse(128, 132, 54, 54, 40), { fill: INK, line: 0, seed: 700, grain: 0.1, off: [0, 0] });
  T(ctx, 'hn' + s.i, String(s.i + 1), 128, 154, { font: '62px Slab', fill: PAL.paper, align: 'center' });
  T(ctx, 'hs' + s.i, `RULE ${s.i + 1} OF 3`, 206, 104, { font: '600 22px Jost', fill: INK, track: 6 });
  T(ctx, 'ht' + s.i, s.name, 204, 170, { font: '64px Slab', fill: INK, plate: PAL.white, off: [4, 4] });
  ctx.restore();
}
function medallion(ctx, t, tStamp, x, y, i, r = 104, rot = 0) {
  const k = pop(t, tStamp, 0.24); if (k <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate((1 - k) * 0.4 + rot);
  star(ctx, 0, 0, r * 1.2, { n: 16, inner: 0.84, fill: PAL.white, off: [0, 0], rot: i * 0.2 });
  shape(ctx, ellipse(0, 0, r, r, 64), { fill: SEC[i + 1].col, line: 5, seed: 730 + i, grain: 0.3 });
  T(ctx, 'med' + i, String(i + 1), 0, r * 0.38, { font: `${Math.round(r * 1.1)}px Slab`, fill: INK, plate: PAL.white, off: [5, 5], align: 'center', pass: true });
  ctx.restore();
}
function callout(ctx, t, t0, t1, cx, cy, r, inner, bgc, leader) {
  const k = Math.min(back(seg(t, t0, t0 + 0.32), 1.5), 1 - ss(seg(t, t1 - 0.2, t1))); if (k <= 0.01) return;
  const R = r * k;
  if (leader) { const a = Math.atan2(leader[1] - cy, leader[0] - cx); dashed(ctx, [[cx + Math.cos(a) * (R + 14), cy + Math.sin(a) * (R + 14)], leader], 4, 14, 10, -t * 40, INK, clamp(k)); shape(ctx, ellipse(leader[0], leader[1], 9, 9, 12), { fill: INK, line: 0, off: [0, 0], grain: 0 }); }
  shape(ctx, ellipse(cx, cy, R + 16, R + 16, 72), { fill: PAL.paper, line: 4.5, seed: 720, grain: 0.15, breaks: 0.05 });
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
  ctx.fillStyle = bgc; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  ctx.translate(cx, cy); ctx.scale(k, k); inner(ctx); ctx.restore();
  ink(ctx, ellipse(cx, cy, R, R, 72), 4, { closed: true, seed: 721, breaks: 0.1 });
}
const wallPlain = (ctx, col) => { ctx.fillStyle = col; ctx.fillRect(-4000, -4000, 9920, 9080); };

// ================================================================ TITLE (0-4)
function sceneTitle(ctx, t, s) {
  const u = t - s.t0, f = tw(t);
  const c = { cx: 960, cy: 540, z: lerp(1.0, 1.05, ss(u / 4)) };
  ctx.save(); camSet(ctx, c);
  wallPlain(ctx, REGCOL.title);
  rays(ctx, 520, 600, 28, 1800, mixc(REGCOL.title, PAL.white, 0.4), { rot: u * 0.03, k: 0.8 });
  stage(ctx, t, { wall: REGCOL.title, floor: mixc(PAL.mustard, PAL.mustardD, 0.5), tX: 1530, tS: 0.78, flagsOn: 1, hPar: 0 });
  const horn = seg(u, 3.0, 3.35), shrug = seg(u, 3.5, 3.75);
  man(ctx, t, {
    x: 440, y: 900, s: 0.92,
    turn: K(tw(u), [[0, 0.15], [2.95, 0.15], [3.0, -0.8], [3.5, -0.8], [3.55, 0.1]]), lx: K(tw(u), [[2.95, 0], [3.0, -1], [3.5, -1], [3.55, 0]]),
    mouth: u < 3.0 ? 'grin' : u < 3.5 ? 'O' : 'smile', browUp: u > 3.0 && u < 3.5 ? 1 : 0, bob: Math.abs(Math.sin(f * 6)) * 5,
    aR: u < 3.5 ? { x: 150 + Math.sin(f * 9) * 46, y: -650 + Math.cos(f * 9) * 18, pose: 'open' } : { x: 215, y: -430 + (1 - shrug) * -100, pose: 'open' },
    aL: u < 3.5 ? { x: -150, y: -255, pose: 'open' } : { x: -215, y: -430 + (1 - shrug) * -60, pose: 'open' },
  });
  ctx.restore();
  // title card (stamps on at the downbeat)
  const k = pop(t, 0.0, 0.34);
  if (k > 0) {
    ctx.save(); ctx.translate(1250, 300); ctx.scale(k, k); ctx.rotate((1 - k) * -0.1); ctx.translate(-1250, -300);
    shape(ctx, rrect(740, 110, 1020, 400, 22), { fill: PAL.paper, line: 5, seed: 800, grain: 0.2, breaks: 0.06, off: [8, 8] });
    star(ctx, 792, 160, 20, { n: 8, inner: 0.4, fill: PAL.coral, off: [0, 0], rot: t * 0.8 });
    star(ctx, 1708, 160, 20, { n: 8, inner: 0.4, fill: PAL.coral, off: [0, 0], rot: -t * 0.8 });
    T(ctx, 'kicker', 'Bhaktapur Safety Card No. 3', 1250, 186, { font: '700 56px Oleo', fill: PAL.coralD, align: 'center' });
    T(ctx, 'ttl1', 'HOW TO CROSS', 1250, 308, { font: '116px Slab', fill: INK, plate: PAL.coral, off: [6, 6], align: 'center', maxW: 920 });
    T(ctx, 'ttl2', 'THE SQUARE', 1250, 430, { font: '116px Slab', fill: INK, plate: PAL.mustard, off: [6, 6], align: 'center', maxW: 920 });
    T(ctx, 'sub', 'DURBAR SQUARE  ·  NEPAL', 1250, 482, { font: '600 26px Jost', fill: INK, track: 8, align: 'center' });
    ctx.restore();
  }
  medallion(ctx, t, 3.25, 470, 560, 0);
  return { focus: [470, 560] };
}

// ================================================================ RULE 1: look both ways (4-10)
function pose1(t) {
  const u = tw(t) - 4;
  return {
    turn: K(u, [[0.9, 0.1], [1.0, -0.8], [1.95, -0.8], [2.0, 0.8], [2.95, 0.8], [3.0, 0.1], [3.9, 0.1], [4.1, -0.1]]),
    lx: K(u, [[0.9, 0], [1.0, -1], [1.95, -1], [2.0, 1], [2.95, 1], [3.0, 0]]),
    ly: K(u, [[3.9, 0], [4.15, -1], [5.4, -1], [5.7, 0]]),
    tilt: K(u, [[3.9, 0], [4.2, -0.17], [5.4, -0.17], [5.8, 0]]),
    eye: (u > 1.3 && u < 1.4) || (u > 2.3 && u < 2.4) ? 0 : 1,
    mouth: u < 4.1 ? 'smile' : u < 5.0 ? 'O' : 'wavy',
    brow: u > 5 ? 1 : 0, browUp: u > 4.1 && u < 5 ? 1 : 0,
  };
}
function sceneR1(ctx, t, s) {
  const u = t - s.t0, f = tw(t);
  const c = { cx: 960, cy: K(u, [[0, 540], [3.9, 540], [4.4, 505], [5.6, 505], [6, 540]]), z: lerp(1.0, 1.035, ss(u / 6)) };
  ctx.save(); camSet(ctx, c);
  stage(ctx, t, { wall: REGCOL.r1, floor: PAL.tealD, tX: 1500, tS: 0.62, flagsOn: 1, hPar: -u * 6 });
  const pp = pose1(t), uu = tw(u);
  const aL = uu < 1 ? { x: -150, y: -255, pose: 'open' } : { x: K(uu, [[0.9, -150], [1.1, -300]]), y: K(uu, [[0.9, -255], [1.1, -440]]), pose: 'point' };
  const aL2 = uu < 2 ? aL : { x: K(uu, [[1.95, -300], [2.15, -150]]), y: K(uu, [[1.95, -440], [2.15, -255]]), pose: 'open' };
  const aR = uu < 2 ? { x: 150, y: -255, pose: 'open' } : uu < 3 ? { x: K(uu, [[1.95, 150], [2.15, 300]]), y: K(uu, [[1.95, -255], [2.15, -440]]), pose: 'point' }
    : uu < 4.0 ? { x: K(uu, [[2.95, 300], [3.15, 190]]), y: K(uu, [[2.95, -440], [3.15, -590]]), pose: 'thumb' }
    : { x: K(uu, [[4.0, 190], [4.25, 140]]), y: K(uu, [[4.0, -590], [4.25, -760]]), pose: 'point' };
  man(ctx, t, { x: 620, y: 900, s: 0.92, ...pp, aL: aL2, aR, bob: uu > 5.0 && uu < 5.25 ? 6 : 0 });
  // the pigeon that lands on his cap, and the flock that doesn't
  const landT = 9.0;
  const flock = [[0, 0, 170, 1.0], [1, 90, 140, 0.95], [2, 190, 200, 1.1], [3, 280, 120, 0.9], [4, 380, 190, 1.0]];
  for (const [i, dx, y, sp] of flock) {
    const x = 2150 + dx - (t - 7.8) * 1100 * sp; if (x > -100 && x < 2300 && t > 7.8) pigeon(ctx, t, { x, y: y + Math.sin(t * 6 + i) * 10, s: 1.05, sx: -1, flap: (f * 12 + i) % 2 < 1 ? 1 : 0 });
  }
  if (t > 7.8) {
    const k = seg(t, 7.9, landT), cx = lerp(1800, 636, eio(k)), cy = lerp(130, 214, k) - Math.sin(k * Math.PI) * 60;
    const land = t >= landT;
    pigeon(ctx, t, { x: land ? 636 : cx, y: land ? 212 + Math.sin(f * 7) * 1.5 : cy, s: 1.25, sx: -1, flap: land ? 0 : (f * 12) % 2 < 1 ? 1 : 0.1, fold: land ? 1 : 0 });
  }
  ctx.restore();
  // round call-out on his eyes: left, right
  const hp = w2s(c, 620, 900 - 548 * 0.92);
  callout(ctx, t, 4.9, 7.3, 1480, 340, 200, ctx2 => {
    ctx2.scale(3.1, 3.1); ctx2.translate(0, 18);
    head(ctx2, t, { ...pose1(t), hat: false, phones: 0 }, 4 / 3.1);
  }, PAL.paper, hp);
  header(ctx, t, s);
  medallion(ctx, t, 9.25, 620, 520, 1);
  return { focus: [620, 520] };
}

// ================================================================ RULE 2: mind your back (10-16)
const manX2 = t => K(tw(t), [[10, 1180], [11.9, 1180], [12.05, 1090], [12.4, 1090], [12.55, 1000], [12.9, 1000], [13.05, 910], [13.4, 910], [13.55, 820], [13.9, 820], [14.0, 820], [14.4, 1010], [14.8, 1010], [15.2, 940]]);
function sceneR2(ctx, t, s) {
  const u = t - s.t0, f = tw(t);
  const c = { cx: K(u, [[0, 1020], [5.5, 960]]), cy: K(u, [[0, 590], [5.5, 540]]), z: K(u, [[0, 1.14], [4.5, 0.97], [6, 0.95]]) };
  ctx.save(); camSet(ctx, c);
  stage(ctx, t, { wall: REGCOL.r2, floor: PAL.blueD, roof: PAL.coral, trim: PAL.mustard, tX: 1230, tS: 0.9, flagsOn: 0, hPar: -u * 8 });
  const mx = manX2(t);
  const step = t > 11.95 && t < 13.65 ? Math.max(0, Math.sin(((t - 11.95) % 0.5) / 0.5 * Math.PI)) : 0;
  const leftFoot = Math.floor((t - 11.95) / 0.5) % 2 === 0;
  // cow walks in from the left, faces right, meets his back at 14.0
  const cowX = K(t, [[12.5, -420], [14.0, 820 - 370]]);
  const bumped = t >= 14.0;
  cow(ctx, t, { x: cowX, y: 900, s: 0.9, walk: t < 14.0 ? (t - 12.5) * 1.8 : 0, headDown: K(t, [[13.7, 0], [14.0, 1], [14.6, 1], [15.0, 0]]), tail: bumped ? 1 : 0, sqx: bumped ? 1 - 0.06 * Math.exp(-(t - 14.0) * 8) : 1 });
  const hop = K(tw(t), [[14.0, 0], [14.2, 110], [14.4, 0], [14.5, 14], [14.6, 0]]);
  const dazed = t >= 14.1 && t < 15.1;
  man(ctx, t, {
    x: mx, y: 900, s: 0.92, turn: 0.85, lx: 0.9, ly: 0, bob: hop + (t < 11.9 ? 0 : 0), eye: dazed ? 2 : t > 11.4 && t < 11.5 ? 0 : 1,
    mouth: t < 11.0 ? 'smile' : t < 14.0 ? 'grin' : t < 14.6 ? 'O' : 'wavy', browUp: t > 14.0 && t < 14.9 ? 1 : 0,
    aR: { x: K(tw(t), [[10.5, 150], [10.9, 230]]), y: K(tw(t), [[10.5, -255], [10.9, -560]]), pose: 'fist' },
    aL: { x: K(tw(t), [[13.9, -150], [14.0, -270], [14.3, -170]]), y: K(tw(t), [[13.9, -255], [14.0, -520], [14.3, -300]]), pose: 'open' },
    phone: t > 10.7 ? 1 : 0, phoneX: 235, flash: t > 11.5 && t < 11.7 ? 1 - (t - 11.5) / 0.2 : t > 13.25 && t < 13.45 ? 1 - (t - 13.25) / 0.2 : 0,
    lL: leftFoot ? [0, -step * 34] : [0, 0], lR: leftFoot ? [0, 0] : [0, -step * 34], dizzy: dazed ? 1 : 0,
  });
  if (bumped && t < 14.35) star(ctx, mx - 70, 560, 80 * (1 - (t - 14.0) / 0.35), { n: 10, inner: 0.4, fill: PAL.white, off: [0, 0], rot: t * 2 });
  ctx.restore();
  // the "photo": the cow's face, very close
  callout(ctx, t, 14.7, 15.75, 1500, 330, 190, ctx2 => {
    ctx2.scale(0.95, 0.95);
    shape(ctx2, ellipse(0, -10, 150, 170, 40), { fill: CREAM, line: 5, seed: 410, grain: 0.3 });
    shape(ctx2, ellipse(0, 70, 105, 80, 40), { fill: PAL.pink, line: 5, seed: 411, grain: 0.2 });
    shape(ctx2, ellipse(-34, 70, 12, 20, 12), { fill: INK, line: 0, off: [0, 0], grain: 0 });
    shape(ctx2, ellipse(34, 70, 12, 20, 12), { fill: INK, line: 0, off: [0, 0], grain: 0 });
    for (const sg of [-1, 1]) { shape(ctx2, ellipse(sg * 62, -62, 24, 28, 16), { fill: PAL.white, line: 4, seed: 412, grain: 0 }); shape(ctx2, ellipse(sg * 62 + 4, -58, 11, 14, 12), { fill: INK, line: 0, off: [0, 0], grain: 0 }); }
    ink(ctx2, [[-118, -150], [-150, -200], [-110, -230]], 10, { seed: 413 }); ink(ctx2, [[118, -150], [150, -200], [110, -230]], 10, { seed: 414 });
    shape(ctx2, ellipse(0, -112, 11, 11, 10), { fill: PAL.coral, line: 2.5, seed: 415, grain: 0 });
  }, PAL.blueL, [W * 0.5 + 40, 540]);
  header(ctx, t, s);
  medallion(ctx, t, 15.25, 940, 520, 2);
  return { focus: [940, 520] };
}

// ================================================================ RULE 3: use your ears (16-26)
const xFront = t => {
  const tt = t < HIT ? t : t < HIT + FREEZE ? HIT : t - FREEZE;
  if (tt <= HIT) return 1075 - 1180 * (HIT - tt);
  const d = tt - HIT; return 1075 + 1180 * d + 2400 * d * d;
};
const ballistic = (x0, y0, vx, vy, d, floor) => {
  let y = y0 + vy * d + 1300 * d * d, x = x0 + vx * d;
  if (y >= floor) {
    const tl = (-vy + Math.sqrt(vy * vy + 5200 * (floor - y0))) / 2600, dd = d - tl, hp = dd < 0.3 ? 70 * Math.sin(dd / 0.3 * Math.PI) : 0;
    x = x0 + vx * (tl + Math.min(dd, 0.3) * 0.4); y = floor - hp;
  }
  return [x, y];
};
function phonesProp(ctx, x, y, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 17; ctx.beginPath(); ctx.arc(0, 0, 62, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  ctx.strokeStyle = PAL.chrome; ctx.lineWidth = 9; ctx.stroke();
  shape(ctx, ellipse(-60, 6, 20, 30, 20), { fill: PAL.coral, line: 4, seed: 421, grain: 0.1 });
  shape(ctx, ellipse(60, 6, 20, 30, 20), { fill: PAL.coral, line: 4, seed: 422, grain: 0.1 });
  ctx.restore();
}
function radioProp(ctx, x, y, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ink(ctx, [[-30, -20], [-52, -80]], 4, { seed: 430, taper: false });
  shape(ctx, rrect(-42, -28, 84, 58, 10), { fill: PAL.mustard, line: 4.6, seed: 431, grain: 0.3 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) shape(ctx, ellipse(-28 + i * 13, -8 + j * 14, 3.5, 3.5, 8), { fill: INK, line: 0, off: [0, 0], grain: 0 });
  shape(ctx, ellipse(24, 2, 11, 11, 14), { fill: PAL.coral, line: 3, seed: 432, grain: 0 });
  ctx.restore();
}
function sceneR3(ctx, t, s) {
  const u = t - s.t0, f = tw(t);
  const c = { cx: 960, cy: K(t, [[22.9, 540], [24.0, 592]]), z: K(t, [[22.9, 1.0], [24.0, 1.07]]) };
  const flashNow = t >= HIT && t < HIT + 0.085;
  ctx.save(); camSet(ctx, c);
  stage(ctx, t, { wall: REGCOL.r3, floor: PAL.brownL, trim: PAL.mustard, tX: 520, tS: 0.62, flagsOn: 0, road: '#6E625A', hPar: 0 });
  if (flashNow) { ctx.fillStyle = PAL.white; ctx.globalAlpha = 0.85; ctx.fillRect(-1000, -1000, 4000, 3000); ctx.globalAlpha = 1; }
  const MX = 1180, GY = 900;
  const xf = xFront(t), hit = t >= HIT;
  const beatT = (t - 17.0) / BEAT, dance = t >= 17.5 && t < HIT;
  const bump = dance ? Math.abs(Math.sin(Math.PI * ((tw(t) - 17.5) / BEAT))) : 0;
  // headphones and radio flying off after the hit
  if (t >= HIT + FREEZE) {
    const d = t - HIT - FREEZE;
    const [hx, hy] = ballistic(MX, 340, -720, -1000, d, 905), [rx, ry] = ballistic(MX - 60, 640, -380, -1200, d, 905);
    phonesProp(ctx, hx, hy, -d * 9 * (hy < 900 ? 1 : 0));
    radioProp(ctx, rx, ry, d * 7 * (ry < 900 ? 1 : 0));
  }
  // the man: dancing, pinned to the grille, falling like paper, flat, re-inflated
  let mp = null;
  if (t < HIT) {
    const sway = dance ? Math.sin(f * Math.PI * 1) * 0.25 : 0, beat = Math.floor((t - 17.5) / 0.5);
    const up = beat % 2 === 0;
    mp = { x: MX, y: GY, s: 0.92, turn: 0.1 + sway * 0.5, eye: dance ? -1 : 1, mouth: dance ? (beat % 4 < 2 ? 'open' : 'grin') : 'smile', bob: bump * 18, tilt: dance ? Math.sin(f * 3.14) * 0.07 : 0,
      phones: K(t, [[17.0, 0], [17.28, 1]]) > 0 ? Math.min(1, back(seg(t, 17.0, 17.3), 1.2)) : 0, radio: t >= 17.0 ? 1 : 0,
      aL: dance ? { x: -170, y: up ? -600 : -380, pose: 'point' } : { x: -150, y: -255, pose: 'open' }, aR: dance ? { x: 170, y: up ? -380 : -600, pose: 'point' } : { x: 150, y: -255, pose: 'open' },
      sqy: dance ? 1 - bump * 0.025 : 1 };
  } else if (xf < 2300) {
    const pinned = t < HIT + FREEZE ? 0.3 : 0.28;
    mp = { x: xf + 40, y: GY - 30, s: 0.92, sqx: pinned, rot: 0.06, eye: 1, lx: -1, mouth: 'O', turn: 0.2, phones: 0, radio: 0, aL: { x: -190, y: -600, pose: 'open' }, aR: { x: 190, y: -600, pose: 'open' }, shadow: 0 };
  } else if (t >= 22.8) {
    const k = clamp((t - 22.8) / 1.2), swing = Math.sin(k * TAU * 1.6), w = ss(seg(k, 0.82, 1));
    const rot = lerp(swing * 0.55 * (1 - k * 0.5) , -Math.PI / 2, w);
    const land = t >= 24.0;
    const infl = K(t, [[24.7, 0.28], [25.05, 1.12], [25.2, 1.0]]);
    const up = seg(t, 25.0, 25.5), rot2 = lerp(-Math.PI / 2, 0, back(up, 1.6));
    const hopY = K(tw(t), [[25.0, 0], [25.2, 90], [25.45, 0]]);
    const gx = land ? 1000 : 1000 + swing * 150 * (1 - k * 0.5);
    mp = { x: gx, y: land ? (t < 25.0 ? 868 : lerp(868, GY, seg(t, 25.0, 25.45))) : lerp(-260, 868, Math.pow(k, 1.1)), s: 0.92,
      sqx: land ? infl : 0.28 + 0.04 * Math.abs(swing), rot: land ? (t < 25.0 ? -Math.PI / 2 : rot2) : rot, bob: land ? hopY : 0, shadow: land ? 1 : k,
      eye: land && t < 24.7 ? 2 : t < 25.5 ? 2 : -1, mouth: t < 24.7 ? 'wavy' : t < 25.5 ? 'O' : 'grin', turn: 0.1, dizzy: t > 24.7 && t < 25.6 ? 1 : 0,
      aL: { x: -150, y: -255, pose: 'open' }, aR: t > 25.5 ? { x: 190, y: -590, pose: 'thumb' } : { x: 150, y: -255, pose: 'open' } };
    if (land && t >= 24.0 && t < 24.12) mp.y += -14 * Math.sin((t - 24.0) / 0.12 * Math.PI);
  }
  // truck (in front of the man for the pinned moment, behind him otherwise)
  const drawTruck = () => { if (xf > -60 && xf - 1170 < 2000) truck(ctx, t, { x: xf, y: GY + 2, s: 0.95, wheel: xf * 0.95, jig: 1, horn: (t >= HIT && t < HIT + 0.45) ? 1 : 0 }); };
  drawTruck();
  if (mp) man(ctx, t, mp);
  if (t > 22.1 && t < 22.9) for (let i = 0; i < 4; i++) { const yy = 520 + i * 90; ink(ctx, [[xf - 1180 - 40, yy], [xf - 1180 - 200 - i * 40, yy]], 6, { seed: 440 + i, taper: true, alpha: 0.6 }); }
  // a pigeon walks over to check on him
  if (t > 24.2 && t < 25.6) {
    const fl = t > 24.95; const kk = fl ? seg(t, 24.95, 25.6) : 0;
    pigeon(ctx, t, { x: fl ? lerp(930, 1700, kk) : 930, y: fl ? 842 - kk * 560 : 842 + Math.sin(f * 5) * 1.5, s: 1.3, sx: fl ? 1 : -1, flap: fl ? (f * 12) % 2 < 1 ? 1 : 0 : 0, fold: fl ? 0 : 1 });
  }
  // impact star, in the world
  if (hit && t < HIT + FREEZE + 0.28) star(ctx, MX - 40, 560, 330 * (t < HIT + FREEZE ? 1 : 1 - (t - HIT - FREEZE) / 0.28), { n: 14, inner: 0.52, fill: PAL.white, line: 6, seed: 450, off: [0, 0], rot: 0.1 });
  if (t >= HIT && t < HIT + FREEZE + 0.28) drawTruck(), mp && man(ctx, t, mp);
  ctx.restore();
  header(ctx, t, s);
  return { focus: [MX, 560] };
}

// ================================================================ CARD (26-32)
const ROWS = [['Look both ways.', 0], ['Never walk backwards for a selfie.', 1], ['Take your headphones off.', 2], ['Do not stand in the road.', 3]];
function sceneCard(ctx, t, s) {
  const u = t - s.t0, f = tw(t);
  wallPlain(ctx, PAL.paper);
  // right half: a coral colour block with a sunburst behind the man
  shape(ctx, [[1130, -20], [1960, -20], [1960, 1100], [1130, 1100]], { fill: PAL.coral, line: 0, off: [0, 0], grain: 0.3 });
  ink(ctx, [[1130, -20], [1130, 1100]], 6, { seed: 960 });
  ctx.save(); ctx.beginPath(); ctx.rect(1132, -20, 900, 1120); ctx.clip();
  rays(ctx, 1540, 540, 26, 1100, PAL.coralL, { rot: u * 0.08, k: 0.7, alpha: 0.9 }); ctx.restore();
  shape(ctx, ellipse(1540, 520, 260, 260, 60), { fill: PAL.mustardL, line: 5, seed: 961, grain: 0.3 });
  const thumbT = 26.3;
  const mp = { x: 1540, y: 900, s: 0.95, turn: 0.05, eye: -1, mouth: 'grin', bob: Math.abs(Math.sin(f * 3)) * 3,
    aL: { x: -160, y: -255, pose: 'open' }, aR: { x: 190, y: -590, pose: 'thumb' } };
  man(ctx, t, mp);
  // the card
  T(ctx, 'ck', 'Bhaktapur Safety Card No. 3', 120, 150, { font: '700 52px Oleo', fill: PAL.coralD });
  T(ctx, 'cr', 'RULES FOR THE SQUARE', 120, 250, { font: '78px Slab', fill: INK, plate: PAL.mustard, off: [5, 5], maxW: 960 });
  const cols = [PAL.coral, PAL.mustard, PAL.tealD, PAL.plum];
  ROWS.forEach(([txt, i]) => {
    const t0 = i < 3 ? 26.4 + i * 0.2 : 28.0, k = pop(t, t0, 0.3); if (k <= 0) return;
    const y = 400 + i * 130;
    ctx.save(); ctx.translate(120 + 45, y); ctx.scale(k, k); ctx.translate(-165, -y);
    shape(ctx, ellipse(165, y, 44, 44, 36), { fill: cols[i], line: 4.6, seed: 970 + i, grain: 0.3 });
    T(ctx, 'rn' + i, String(i + 1), 165, y + 16, { font: '46px Slab', fill: i === 1 ? INK : PAL.paper, align: 'center' });
    T(ctx, 'rt' + i, txt, 240, y + 15, { font: '600 41px Jost', fill: i === 3 ? PAL.coralD : INK, maxW: 760 });
    ctx.restore();
  });
  // ticks, one per rule, and a stamp on the new one
  [27.0, 27.5, 28.0].forEach((tt, i) => {
    const k = ss(seg(t, tt, tt + 0.22)); if (k <= 0) return; const y = 400 + i * 130;
    ink(ctx, [[1000, y - 4], [1030, y + 26], [1085, y - 42]].map(p => p), 13, { seed: 980 + i, color: PAL.tealDD, taper: false, upto: k });
  });
  const ks = pop(t, 28.5, 0.3);
  if (ks > 0) { ctx.save(); ctx.translate(1040, 790); ctx.scale(ks, ks); ctx.rotate(-0.12);
    star(ctx, 0, 0, 62, { n: 12, inner: 0.7, fill: PAL.coral, line: 4.6, seed: 990 });
    T(ctx, 'new', 'NEW', 0, 12, { font: '36px Slab', fill: PAL.paper, align: 'center', pass: true }); ctx.restore(); }
  return { focus: [1700, 368] };
}

// ================================================================ compose: iris, wipe, finish
const DRAW = { title: sceneTitle, r1: sceneR1, r2: sceneR2, r3: sceneR3, card: sceneCard };
function drawSection(ctx, t, s) { return DRAW[s.id](ctx, t, s); }
export function renderFilm(ctx, t, Q) {
  setClock(t);
  const idx = SEC.findIndex(s => t >= s.t0 && t < s.t1), s = SEC[idx < 0 ? SEC.length - 1 : idx], nx = SEC[SEC.indexOf(s) + 1], pv = SEC[SEC.indexOf(s) - 1];
  ctx.save();
  const irisOut = nx && nx.kind === 'rule' && t >= nx.t0 - 0.25 ? nx : null;
  const irisIn = s.kind === 'rule' && pv && t < s.t0 + 0.2 ? s : null;
  const blockIn = s.kind === 'card' && t < s.t0 + 0.3;
  if (irisOut || irisIn) {
    const inc = irisOut || irisIn, prev = SEC[SEC.indexOf(inc) - 1];
    const k = eio(seg(t, inc.t0 - 0.25, inc.t0 + 0.2));
    const f = drawSection(ctx, Math.min(t, inc.t0 - 1e-3), prev).focus || [W / 2, H / 2];
    const cx = lerp(f[0], W / 2, k), cy = lerp(f[1], H / 2, k), r = lerp(104, 1250, k * k);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip(); drawSection(ctx, Math.max(t, inc.t0 + 1e-3), inc); ctx.restore();
    ink(ctx, ellipse(cx, cy, r, r, 90), 7, { closed: true, seed: 965 });
    if (k < 0.5) { ctx.save(); ctx.globalAlpha = 1 - k * 2; ctx.translate(cx, cy); ctx.scale(1 + k * 3, 1 + k * 3);
      toonText(ctx, String(inc.i + 1), 0, 104 * 0.38, { font: '114px Slab', fill: INK, plate: PAL.white, off: [5, 5], align: 'center' }); ctx.restore(); }
  } else if (blockIn) {
    const k = eio(seg(t, s.t0, s.t0 + 0.3));
    drawSection(ctx, pv.t1 - 1e-3, pv);
    ctx.save(); ctx.beginPath(); ctx.rect(0, H * (1 - k), W, H); ctx.clip(); drawSection(ctx, t, s); ctx.restore();
    ink(ctx, [[-10, H * (1 - k)], [W + 10, H * (1 - k)]], 6, { seed: 966 });
  } else drawSection(ctx, t, s);
  // the last circle: iris-out onto the thumb
  if (t >= 31.5) {
    const k = eio(seg(t, 31.5, 31.98)), fx = 1700, fy = 368;
    ctx.save(); ctx.fillStyle = INK; ctx.beginPath(); ctx.rect(-10, -10, W + 20, H + 20); ctx.arc(fx, fy, lerp(1500, 0, k), 0, TAU, true); ctx.fill('evenodd'); ctx.restore();
    if (k < 1) ink(ctx, ellipse(fx, fy, lerp(1500, 0, k), lerp(1500, 0, k), 90), 6, { closed: true, seed: 967, color: PAL.paper });
  }
  ctx.restore();
  paperFinish(ctx, W, H, 1);
  if (t < 26.0 && !(Q && Q.has('nosubs')) || false) caption(ctx, t);
}

// ================================================================ texts, events, subtitles
export function textsAt(t) {
  const c = new OffscreenCanvas(96, 54).getContext('2d'); c.scale(96 / W, 54 / H);
  REC = []; try { renderFilm(c, t, new URLSearchParams('')); } finally { const r = REC; REC = null; window.__r = r; }
  return window.__r;
}
export const srtCues = () => CUES.map(c => ({ t0: c.t0, t1: c.t1, text: c.text }));
const E = [];
const ev = (t, type, o = {}) => E.push({ t: +t.toFixed(3), type, ...o });
export function events() {
  if (E.length) return E;
  ev(0.0, 'stamp'); ev(0.0, 'vibe_stab'); ev(3.0, 'horn', { far: 1 }); ev(3.25, 'stamp'); ev(3.75, 'iris');
  ev(4.0, 'header'); ev(5.0, 'pip', { n: 1 }); ev(6.0, 'pip', { n: 2 }); ev(7.0, 'ding'); ev(7.8, 'flock', { dur: 1.9 }); ev(9.0, 'pigeon_land'); ev(9.25, 'stamp'); ev(9.75, 'iris');
  ev(10.0, 'header'); ev(10.7, 'phone_up'); ev(11.5, 'click'); [12.0, 12.5, 13.0, 13.5].forEach(x => ev(x, 'step')); ev(13.25, 'click');
  ev(12.5, 'cow_in', { dur: 1.5 }); ev(14.0, 'bump'); ev(14.0, 'moo'); ev(14.15, 'boing'); ev(14.7, 'callout'); ev(15.25, 'stamp'); ev(15.75, 'iris');
  ev(16.0, 'header'); ev(17.0, 'phones_on'); for (let b = 0; b < 8; b++) { ev(17.5 + b * 0.5, 'dance', { b }); if (b % 2) ev(17.5 + b * 0.5, 'snap'); }
  ev(19.0, 'horn', { near: 1 }); ev(21.0, 'sil', { t1: 22.0 }); ev(21.05, 'truck_in'); ev(HIT, 'impact');
  ev(HIT + FREEZE, 'truck_out', { dur: 0.75 }); ev(22.8, 'fall', { dur: 1.2 }); ev(23.24, 'prop_land', { radio: 1 }); ev(23.28, 'prop_land', { radio: 0 });
  ev(24.0, 'land'); ev(24.0, 'sil', { t1: 24.7 }); ev(24.35, 'coo'); ev(24.7, 'inflate'); ev(25.05, 'pop'); ev(25.2, 'boing'); ev(25.5, 'ding');
  ev(26.0, 'wipe'); [26.4, 26.6, 26.8].forEach(x => ev(x, 'rubber')); [27.0, 27.5, 28.0].forEach((x, i) => ev(x, 'tick', { n: i })); ev(28.0, 'rubber'); ev(28.5, 'stamp', { big: 1 }); ev(31.5, 'iris_out');
  return E;
}
