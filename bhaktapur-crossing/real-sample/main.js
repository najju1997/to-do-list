// Realistic sample: Bhaktapur Durbar Square as a tilt-shift miniature (3D, sun and shadows, depth of field)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makePost } from './post.js';
import { clamp, lerp, seg, ss, eio, hash, mulberry } from '/core/lib.js';

const QS = new URLSearchParams(location.search);
const W = +(QS.get('w') ?? 1920), H = +(QS.get('h') ?? 1080);
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, W / H, .5, 4000);
const post = makePost(renderer, scene, camera, W, H, { ssaa: +(QS.get('ssaa') ?? 2), ao: !QS.has('noao'), aoRadius: 2.5, aoThickness: 3, aoScale: 1.4, aoAmt: .7 });
post.bloom.strength = .2; post.bloom.threshold = 1.1; post.bloom.radius = .5;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- canvas textures ----------
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(...rep); return t;
}
const rnd = mulberry(7);
function brickDraw(ctx, w, h, nx, ny, hue = 0) {
  ctx.fillStyle = '#a39a8a'; ctx.fillRect(0, 0, w, h);
  const bw = w / nx, bh = h / ny;
  for (let r = 0; r < ny; r++) for (let c = -1; c < nx; c++) {
    const off = (r % 2) * bw / 2, v = rnd();
    const R = 128 + v * 40 + hue, G = 72 + v * 22, B = 58 + v * 18;
    ctx.fillStyle = `rgb(${R | 0},${G | 0},${B | 0})`;
    ctx.fillRect(c * bw + off + 1.2, r * bh + 1.2, bw - 2.4, bh - 2.4);
  }
  for (let i = 0; i < 1800; i++) { ctx.fillStyle = `rgba(${rnd() < .5 ? '40,25,15' : '200,170,130'},${.04 + rnd() * .06})`; ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 2 + rnd() * 6); }
}
const brickTex = canvasTex(1024, 1024, (c, w, h) => brickDraw(c, w, h, 16, 32), [26, 20]);
const wallBrick = canvasTex(512, 512, (c, w, h) => brickDraw(c, w, h, 12, 36, -8));
// facade: brick wall with carved timber window frames, 8 m x 8 m per tile (two storeys x three bays)
function facadeTex() {
  return canvasTex(1024, 1024, (ctx, w, h) => {
    brickDraw(ctx, w, h, 22, 64, -10);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      const cw = w / 3, ch = h / 2, x = c * cw + cw * .18, y = r * ch + ch * .2, ww = cw * .64, hh = ch * .6;
      ctx.fillStyle = '#4a2a18'; ctx.fillRect(x - 8, y - 8, ww + 16, hh + 16);
      ctx.fillStyle = '#1b1410'; ctx.fillRect(x, y, ww, hh);
      ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 5;
      for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + ww * i / 6, y); ctx.lineTo(x + ww * i / 6, y + hh); ctx.stroke(); }
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x, y + hh * i / 4); ctx.lineTo(x + ww, y + hh * i / 4); ctx.stroke(); }
      ctx.fillStyle = '#6b3d1e'; ctx.fillRect(x - 14, y - 22, ww + 28, 14);
    }
  });
}
const facadeBase = facadeTex();
const tileTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#9b3d24'; ctx.fillRect(0, 0, w, h);
  for (let r = 0; r < 16; r++) { ctx.fillStyle = `rgba(0,0,0,${.18 + rnd() * .15})`; ctx.fillRect(0, r * 16 + 12, w, 4); for (let c = 0; c < 24; c++) { ctx.fillStyle = `rgba(255,200,150,${rnd() * .1})`; ctx.fillRect(c * 11, r * 16, 5, 12); } }
}, [4, 3]);
const asphalt = canvasTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#4a4744'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = 60 + rnd() * 50; ctx.fillStyle = `rgba(${v},${v - 4},${v - 8},.35)`; ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); }
}, [18, 3]);
const dhaka = canvasTex(512, 128, (ctx, w, h) => {
  ctx.fillStyle = '#1c1c2c'; ctx.fillRect(0, 0, w, h);
  const cols = ['#d7342b', '#f1c40f', '#2a6fc0', '#f4f1e8', '#2b9c63'];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 18; c++) {
    const x = c * 32 + (r % 2) * 16, y = 14 + r * 30; ctx.fillStyle = cols[(c + r * 2) % 5];
    ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x + 12, y); ctx.lineTo(x, y + 12); ctx.lineTo(x - 12, y); ctx.fill();
    ctx.fillStyle = '#1c1c2c'; ctx.fillRect(x - 3, y - 3, 6, 6);
  }
}, [1, 1]);
// painted truck panel (marigold ground, mandala flowers, teal-and-red borders, lettering)
function truckPanel() {
  return canvasTex(1536, 768, (ctx, w, h) => {
    ctx.fillStyle = '#f0a513'; ctx.fillRect(0, 0, w, h);
    const bands = [['#0f6f78', 0, 46], ['#d12f2a', 46, 22], ['#f7f2e4', 68, 10]];
    for (const [c, y, hh] of bands) { ctx.fillStyle = c; ctx.fillRect(0, y, w, hh); ctx.fillRect(0, h - y - hh, w, hh); }
    const flower = (cx, cy, R, c1, c2) => {
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; ctx.fillStyle = k % 2 ? c1 : c2; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * R * .62, cy + Math.sin(a) * R * .62, R * .36, R * .16, a, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#f7f2e4'; ctx.beginPath(); ctx.arc(cx, cy, R * .38, 0, 7); ctx.fill(); ctx.fillStyle = '#d12f2a'; ctx.beginPath(); ctx.arc(cx, cy, R * .2, 0, 7); ctx.fill();
    };
    flower(260, 330, 170, '#0f6f78', '#d12f2a'); flower(768, 330, 190, '#d12f2a', '#0f6f78'); flower(1276, 330, 170, '#0f6f78', '#d12f2a');
    ctx.fillStyle = '#d12f2a'; ctx.strokeStyle = '#f7f2e4'; ctx.lineWidth = 10; ctx.font = 'bold 110px sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.strokeText('HORN OK PLEASE', w / 2, 640); ctx.fillText('HORN OK PLEASE', w / 2, 640);
    for (let i = 0; i < 24; i++) { ctx.fillStyle = i % 2 ? '#0f6f78' : '#d12f2a'; ctx.beginPath(); ctx.moveTo(i * 64 + 4, 100); ctx.lineTo(i * 64 + 36, 100); ctx.lineTo(i * 64 + 20, 134); ctx.fill(); }
  });
}
const panelTex = truckPanel();

// ---------- sky, light ----------
const skyMat = new THREE.ShaderMaterial({
  uniforms: { zen: { value: new THREE.Color('#3f86dc') }, hor: { value: new THREE.Color('#dfe6ea') }, sunDir: { value: new THREE.Vector3() } },
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.)).xyww; }`,
  fragmentShader: `varying vec3 vD; uniform vec3 zen, hor, sunDir; void main(){ vec3 d = normalize(vD); float t = max(d.y, 0.); vec3 c = mix(hor, zen, pow(t, .5)); float s = max(dot(d, normalize(sunDir)), 0.); c += vec3(1., .9, .7) * (pow(s, 8.) * .25 + pow(s, 120.) * 1.5); if (d.y < 0.) c = hor * .85; gl_FragColor = vec4(c, 1.); }`,
  side: THREE.BackSide, depthWrite: false, fog: false,
});
const SUN = V(-.5, .68, .5).normalize();
skyMat.uniforms.sunDir.value.copy(SUN);
const dome = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMat); dome.frustumCulled = false; dome.renderOrder = -1; scene.add(dome);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(envScene, 0, .1, 200).texture; scene.environmentIntensity = .55;
const sun = new THREE.DirectionalLight('#fff0d8', 3.6); sun.castShadow = true; sun.shadow.mapSize.set(+(QS.get('sm') ?? 4096), +(QS.get('sm') ?? 4096));
sun.shadow.bias = -.0003; sun.shadow.normalBias = .12; sun.shadow.radius = 2; scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight('#a9c4e6', '#8a7660', .6));
scene.fog = new THREE.FogExp2('#d6dde0', .0016);

// ---------- helpers ----------
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, metalness: 0, ...o });
function add(parent, geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true;
  if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz; parent.add(m); return m;
}
const box = (p, w, h, d, mat, x, y, z, o) => add(p, new THREE.BoxGeometry(w, h, d), mat, x, y, z, o);
const world = new THREE.Group(); scene.add(world);

// ---------- ground ----------
const ground = add(world, new THREE.PlaneGeometry(1200, 1200), M('#7b6d5a'), 0, -.02, 0, { cast: false }); ground.rotation.x = -Math.PI / 2;
const plaza = add(world, new THREE.PlaneGeometry(170, 130), new THREE.MeshStandardMaterial({ map: brickTex, roughness: .92 }), 0, 0, -22, { cast: false }); plaza.rotation.x = -Math.PI / 2;
const ROAD = { z0: 9, z1: 19.5, zc: 14.25 };
const asphaltM = new THREE.MeshStandardMaterial({ map: asphalt, roughness: .85 });
const road = add(world, new THREE.PlaneGeometry(170, ROAD.z1 - ROAD.z0), asphaltM, 0, .02, (ROAD.z0 + ROAD.z1) / 2, { cast: false }); road.rotation.x = -Math.PI / 2;
const kerbM = M('#b8afa2');
box(world, 170, .16, .5, kerbM, 0, .08, ROAD.z0 - .25); box(world, 170, .16, .5, kerbM, 0, .08, ROAD.z1 + .25);
for (let i = -8; i < 8; i++) box(world, 3, .01, .18, M('#e8e2d2', { roughness: .9 }), i * 10.6, .04, ROAD.zc);
// south apron: brick again
const apron = add(world, new THREE.PlaneGeometry(170, 60), new THREE.MeshStandardMaterial({ map: brickTex, roughness: .92 }), 0, 0, 50, { cast: false }); apron.rotation.x = -Math.PI / 2;

// ---------- buildings ----------
function facadeMat(w, h) { const t = facadeBase.clone(); t.needsUpdate = true; t.repeat.set(w / 8, h / 8); return new THREE.MeshStandardMaterial({ map: t, roughness: .9 }); }
function building(x, z, w, d, h, roofH = 2.4) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  box(g, w, h, d, facadeMat(Math.max(w, d), h), 0, h / 2, 0);
  const roof = add(g, new THREE.CylinderGeometry(.01, 1, roofH, 4, 1, false, Math.PI / 4), new THREE.MeshStandardMaterial({ map: tileTex, roughness: .8 }), 0, h + roofH / 2, 0);
  roof.scale.set(w * .79, 1, d * .79);
  box(g, w + 1.2, .35, d + 1.2, M('#6b3d1e'), 0, h + .15, 0);
  return g;
}
building(-46, -60, 40, 14, 12); building(46, -60, 40, 14, 12); building(0, -62, 30, 14, 15);
building(-84, -20, 14, 56, 12); building(-84, 38, 14, 40, 11); building(84, -14, 14, 60, 12); building(84, 40, 14, 36, 11);
// palace gate (golden)
{ const g = new THREE.Group(); g.position.set(0, 0, -54.6); world.add(g); const gold = M('#d6a21c', { metalness: .85, roughness: .32 });
  box(g, 9, 7, 1.2, M('#6b3d1e'), 0, 3.5, 0); box(g, 5.6, 5, 1.5, M('#2a1a10'), 0, 2.5, 0);
  box(g, 7.2, .6, 1.8, gold, 0, 5.6, 0); add(g, new THREE.CylinderGeometry(.1, 1, 2.2, 4, 1, false, Math.PI / 4), gold, 0, 7.6, 0).scale.set(3.4, 1, 1); }

// ---------- pagoda temples ----------
function pagoda(x, z, tiers, base, hgt) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  const stone = M('#a39a8e', { roughness: .95 }), roofM = new THREE.MeshStandardMaterial({ map: tileTex, roughness: .78 }), wood = M('#5a3018'), gold = M('#d6a21c', { metalness: .9, roughness: .3 });
  let y = 0;
  for (let i = 0; i < 5; i++) { const s = base * 1.9 - i * .9; box(g, s, .64, s, stone, 0, y + .32, 0); y += .64; }
  const cellaW = base * .72; let w = cellaW;
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1 || 1), wallH = hgt * (1.0 - .35 * k) * .0 + hgt, sc = 1 - k * .5, cw = cellaW * sc;
    box(g, cw, wallH, cw, new THREE.MeshStandardMaterial({ map: wallBrick, roughness: .9 }), 0, y + wallH / 2, 0);
    box(g, cw * .5, wallH * .7, cw + .16, M('#2a1a10'), 0, y + wallH * .4, 0);
    const rw = base * 1.55 * sc * (1 + .0), rh = hgt * .55;
    const roof = add(g, new THREE.CylinderGeometry(.01, 1, rh, 4, 1, false, Math.PI / 4), roofM, 0, y + wallH + rh / 2 - .1, 0); roof.scale.set(rw * .78, 1, rw * .78);
    box(g, rw * 1.08, .3, rw * 1.08, wood, 0, y + wallH - .02, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const f of [.5, 1]) { // carved struts
      const s = box(g, .22, wallH * .7, .22, M('#7a3d1a'), sx * rw * .5 * f * .98, y + wallH - wallH * .33, sz * rw * .5 * f * .98); s.rotation.z = sx * -.55 * f; s.rotation.x = sz * .55 * f; }
    y += wallH + rh - .1; w = rw;
  }
  add(g, new THREE.CylinderGeometry(.08, .5, 3.5, 12), gold, 0, y + 1.4, 0); add(g, new THREE.SphereGeometry(.45, 16, 12), gold, 0, y + 3.2, 0);
  return g;
}
pagoda(-24, -34, 5, 6.2, 3.1); pagoda(26, -30, 3, 5, 2.8);
// small shrine + stone lions on the steps in front of the big pagoda
for (const sx of [-1, 1]) box(world, 1.3, 1.8, 1.3, M('#a39a8e'), -24 + sx * 3.6, .9, -34 + 9.5);
// big stone lamp / pillars in the plaza
for (const [px, pz] of [[-6, -14], [8, -10]]) { box(world, 1.6, .5, 1.6, M('#a39a8e'), px, .25, pz); add(world, new THREE.CylinderGeometry(.35, .45, 6, 10), M('#8a8278'), px, 3.4, pz); add(world, new THREE.SphereGeometry(.55, 12, 10), M('#d6a21c', { metalness: .9, roughness: .3 }), px, 6.6, pz); }

// distant hills (fog colours them)
for (const [hx, hz, r, hh, c] of [[-420, -700, 380, 110, '#4f6b4c'], [150, -760, 420, 140, '#56704f'], [520, -680, 300, 90, '#4a6548'], [-60, -1250, 900, 150, '#5d7a62']]) {
  const m = add(world, new THREE.SphereGeometry(r, 24, 12), M(c, { roughness: 1 }), hx, -r + hh, hz, { cast: false, recv: false }); }

// ---------- crowd (time-lapse capsules, real-time when slowed) ----------
const NC = 90, crowdG = new THREE.CapsuleGeometry(.2, .9, 4, 8), headG = new THREE.SphereGeometry(.16, 10, 8);
const crowd = new THREE.InstancedMesh(crowdG, new THREE.MeshStandardMaterial({ roughness: .7 }), NC), heads = new THREE.InstancedMesh(headG, M('#a8683f', { roughness: .6 }), NC);
crowd.castShadow = heads.castShadow = true; crowd.receiveShadow = true; scene.add(crowd, heads);
const PCOL = ['#d7342b', '#2a6fc0', '#f1c40f', '#f4f1e8', '#2b9c63', '#e07bb0', '#f08a2c', '#6fb7e0', '#7a4a8c', '#c9c2b4'];
const walkers = [];
for (let i = 0; i < NC; i++) {
  const h1 = hash(i * 3.1), h2 = hash(i * 7.7), h3 = hash(i * 1.9), onRoad = i % 9 === 0;
  const horiz = h3 < .7; // mostly walk east-west across the plaza, some north-south
  walkers.push({ x0: -70 + h1 * 140, z0: -48 + h2 * 52, dx: horiz ? (h1 < .5 ? 1 : -1) : 0, dz: horiz ? 0 : (h2 < .5 ? 1 : -1), v: .9 + h3 * .8, col: new THREE.Color(PCOL[i % PCOL.length]) });
  crowd.setColorAt(i, walkers[i].col);
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1);
function crowdAt(clock, hide = null) {
  for (let i = 0; i < NC; i++) {
    const w = walkers[i]; let x = w.x0 + w.dx * w.v * clock, z = w.z0 + w.dz * w.v * clock;
    x = ((x + 85) % 170 + 170) % 170 - 85; z = ((z + 48 - 6) % 52 + 52) % 52 - 48 + 6 - 2;
    const bob = Math.abs(Math.sin(clock * 6 + i)) * .05;
    if (hide && Math.hypot(x - hide.x, z - hide.z) < hide.r) { _m.compose(V(0, -50, 0), _q.identity(), _s); crowd.setMatrixAt(i, _m); heads.setMatrixAt(i, _m); continue; }
    _m.compose(V(x, .65 + bob, z), _q.identity(), _s); crowd.setMatrixAt(i, _m);
    _m.compose(V(x, 1.5 + bob, z), _q, _s); heads.setMatrixAt(i, _m);
  }
  crowd.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true; if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
}

// ---------- the man ----------
function makeMan() {
  const root = new THREE.Group(), SK = M('#a56a42', { roughness: .62 }), KU = M('#eee6d3', { roughness: .85 }), VEST = M('#33363f', { roughness: .8 }), PANT = M('#cfc9b8', { roughness: .88 }), SHOE = M('#241c18', { roughness: .6 });
  const limb = (r, len, mat) => { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.translate(0, -(len / 2 + r), 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m; };
  const hips = new THREE.Group(); hips.position.y = .9; root.add(hips);
  const legs = [-1, 1].map(s => {
    const th = limb(.095, .26, PANT); th.position.set(s * .1, 0, 0); hips.add(th);
    const sh = limb(.072, .27, PANT); sh.position.y = -.43; th.add(sh);
    const ft = add(sh, new THREE.BoxGeometry(.11, .07, .26), SHOE, 0, -.4, .06); return { th, sh, ft };
  });
  const torso = new THREE.Group(); torso.position.y = 0; hips.add(torso);
  const body = add(torso, new THREE.CapsuleGeometry(.165, .24, 6, 14), KU, 0, .28, 0); body.scale.set(1, 1, .72);
  const kurta = add(hips, new THREE.CylinderGeometry(.165, .23, .3, 22, 1, true), KU, 0, -.08, 0); kurta.material = KU.clone(); kurta.material.side = THREE.DoubleSide; kurta.scale.set(1, 1, .8);
  const vest = add(torso, new THREE.CylinderGeometry(.178, .19, .5, 20, 1, true, 0.9, Math.PI * 2 - 1.8), VEST, 0, .3, 0); vest.material.side = THREE.DoubleSide; vest.scale.set(1, 1, .76);
  vest.rotation.y = Math.PI;   // opening toward the front (+z)
  const neck = add(torso, new THREE.CylinderGeometry(.05, .06, .09, 10), SK, 0, .62, 0);
  const head = new THREE.Group(); head.position.y = .76; torso.add(head);
  const skull = add(head, new THREE.SphereGeometry(.112, 18, 14), SK, 0, 0, 0); skull.scale.set(.95, 1.08, 1);
  add(head, new THREE.SphereGeometry(.026, 8, 6), SK, 0, -.015, .108);                 // nose
  for (const s of [-1, 1]) { add(head, new THREE.SphereGeometry(.014, 8, 6), M('#141010', { roughness: .2 }), s * .042, .02, .098); add(head, new THREE.SphereGeometry(.028, 8, 6), SK, s * .108, -.01, 0); }
  add(head, new THREE.CapsuleGeometry(.008, .05, 3, 6), M('#241a14'), 0, -.058, .102, { rz: Math.PI / 2 }); // moustache
  const topi = add(head, new THREE.CylinderGeometry(.12, .108, .14, 20), new THREE.MeshStandardMaterial({ map: dhaka, roughness: .85 }), 0, .115, 0); topi.rotation.z = .1; topi.rotation.x = -.08;
  add(head, new THREE.CylinderGeometry(.118, .118, .012, 20), M('#1c1c2c'), -.012, .185, 0).rotation.z = .1;
  const arms = [-1, 1].map(s => {
    const up = limb(.052, .2, KU); up.position.set(s * .215, .53, 0); torso.add(up);
    const fo = limb(.045, .19, SK); fo.position.y = -.31; up.add(fo);
    add(fo, new THREE.SphereGeometry(.055, 10, 8), SK, 0, -.31, 0);
    return { up, fo };
  });
  root.userData = { hips, legs, arms, torso, head };
  return root;
}
const man = makeMan(); man.scale.setScalar(1.22); world.add(man);
function poseMan(ph, v = 1) {
  const { hips, legs, arms, torso } = man.userData, A = .5 * v, K = .85;
  legs.forEach((l, i) => { const p = ph + i * Math.PI;
    l.th.rotation.x = -Math.sin(p) * A; l.sh.rotation.x = .08 + K * Math.pow(Math.max(0, Math.cos(p)), 1.3); l.ft.rotation.x = -(.0 + Math.max(0, -Math.cos(p)) * .15) + l.sh.rotation.x * -.4; });
  arms.forEach((a, i) => { const p = ph + (1 - i) * Math.PI; a.up.rotation.x = -Math.sin(p) * .42 * v; a.fo.rotation.x = -.22 - Math.max(0, Math.sin(p)) * .35; a.up.rotation.z = (i ? -1 : 1) * .06; });
  hips.position.y = .9 - Math.abs(Math.cos(ph)) * .035 * v + .02; torso.rotation.y = Math.sin(ph) * .1 * v; torso.rotation.z = Math.cos(ph) * .03 * v;
}

// ---------- the truck ----------
function makeTruck() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const teal = M('#0f6f78', { roughness: .4, metalness: .15 }), red = M('#c9302a', { roughness: .45, metalness: .1 }), chrome = M('#d8dadd', { roughness: .18, metalness: 1 }), dark = M('#1a1816', { roughness: .8 }), wood = M('#8a5a2c', { roughness: .85 });
  const rb = (w, h, d, mat, x, y, z, r = .12) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; body.add(m); return m; };
  // origin = centre of the front bumper; truck faces +x
  box(body, 8.6, .38, 2.2, dark, -4.3, .95, 0);                                       // chassis
  rb(1.0, 1.15, 2.42, teal, -.55, 1.55, 0, .2);                                       // bonnet
  rb(.34, .8, 2.3, chrome, .05, 1.5, 0, .1);                                          // grille
  for (let i = -5; i <= 5; i++) box(body, .06, .7, .05, dark, .24, 1.5, i * .2);
  box(body, .5, .3, 2.6, chrome, .18, .86, 0, { });                                   // bumper
  rb(2.3, 2.15, 2.5, teal, -2.35, 2.25, 0, .22);                                      // cab
  rb(.1, .85, 2.0, M('#0b1318', { roughness: .08, metalness: .3 }), -1.16, 2.7, 0, .04); // windscreen
  for (const s of [-1, 1]) { box(body, 1.05, .8, .06, M('#0b1318', { roughness: .08 }), -2.4, 2.78, s * 1.255); box(body, 1.4, 1.2, .05, red, -2.35, 1.7, s * 1.27); }
  rb(2.8, .12, 2.7, red, -2.2, 3.4, 0, .05);                                           // cab roof peak
  for (let i = 0; i < 5; i++) add(body, new THREE.SphereGeometry(.13, 8, 6), M(['#f1c40f', '#d12f2a', '#2b9c63'][i % 3]), -.9 - i * .0, 3.5, -.9 + i * .45); // roof lanterns
  for (const s of [-1, 1]) { add(body, new THREE.SphereGeometry(.2, 14, 10), new THREE.MeshStandardMaterial({ color: '#fff4d0', emissive: '#ffe9b0', emissiveIntensity: 1.6 }), .18, 1.68, s * .88);
    box(body, .1, .5, .25, chrome, -1.1, 2.7, s * 1.45); }                              // mirrors
  // cargo body: painted side boards
  box(body, 5.6, .18, 2.45, wood, -6.1, 1.28, 0);
  for (const s of [-1, 1]) { const p = box(body, 5.5, 1.8, .14, new THREE.MeshStandardMaterial({ map: panelTex, roughness: .55 }), -6.1, 2.28, s * 1.2);
    // texture faces outward only on +z; mirror for -z via rotation
    if (s < 0) p.rotation.y = Math.PI; }
  box(body, .14, 1.8, 2.45, M('#d12f2a'), -3.4, 2.28, 0); box(body, .14, 1.8, 2.45, M('#d12f2a'), -8.85, 2.28, 0);
  const tarp = new THREE.Mesh(new RoundedBoxGeometry(5.2, 1.5, 2.1, 4, .35), M('#2f5fb3', { roughness: .8 })); tarp.position.set(-6.1, 3.55, 0); tarp.castShadow = true; body.add(tarp);
  for (let i = 0; i < 7; i++) box(body, .2, 1.52, 2.14, M('#f4f1e8', { roughness: .8 }), -8.4 + i * .8, 3.55, 0);
  // marigold garland across the bumper
  const gar = new THREE.Group(); body.add(gar);
  for (let i = 0; i < 26; i++) { const u = i / 25, zz = -1.25 + u * 2.5, yy = 1.05 - Math.sin(u * Math.PI) * -.05 + Math.sin(u * Math.PI) * -.14 - .0; add(gar, new THREE.SphereGeometry(.1, 8, 6), M(i % 5 === 3 ? '#d12f2a' : '#ff8c00', { roughness: .7 }), .38, 1.55 - Math.sin(u * Math.PI) * .22, zz); }
  // wheels
  const wheels = []; const tyre = new THREE.CylinderGeometry(.62, .62, .36, 20), hub = new THREE.CylinderGeometry(.28, .28, .38, 14);
  for (const [wx, ws] of [[-1.5, 1], [-6.2, 1], [-7.5, 1]]) for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(wx, .62, s * 1.2); w.rotation.x = Math.PI / 2;
    const t = new THREE.Mesh(tyre, dark); t.castShadow = true; w.add(t); w.add(new THREE.Mesh(hub, chrome)); const sp = new THREE.Mesh(new THREE.BoxGeometry(.07, .4, .5), red); w.add(sp); body.add(w); wheels.push(w); }
  g.userData.wheels = wheels; g.userData.body = body;
  return g;
}
const truck = makeTruck(); truck.scale.setScalar(1.12); world.add(truck);
const truckFront = t => -50 + 12.6 * t;   // bumper x at clip time t (s)
const manZ = t => 4 + 1.9 * t;

// ---------- shots ----------
const DUR = 4;
function stateAt(t) {
  const mz = manZ(t), mp = V(0, 0, mz);
  const T = { s1: 1.4, s2: 2.9 };
  if (t < T.s1) {
    const u = t / T.s1;
    return { name: 'wide', pos: V(36 - 6 * u, 60 - 4 * u, 74 - 4 * u), look: V(0, 5, -24), fov: 30, span: 110, k: 24, band: { y: .5, w: .11, amp: 30, mix: .6, tilt: 0 }, tl: true };
  }
  if (t < T.s2) {
    const u = (t - T.s1) / (T.s2 - T.s1);
    const look = mp.clone().add(V(0, 1.45, 0)); return { name: 'man', pos: mp.clone().add(V(-5.5 + 1.0 * u, 2.1, 8.8 - 1.2 * u)), look, fov: 26, span: 18, k: 26, band: { y: .5, w: .07, amp: 30, mix: .55, tilt: 0 }, follow: mp.clone().add(V(0, 1.2, 0)), tl: false };
  }
  const u = (t - T.s2) / (DUR - T.s2), front = truckFront(t);
  const look = mp.clone().add(V(-4.5 + 1.4 * u, 1.5, 1.8)); return { name: 'truck', pos: mp.clone().add(V(11 - 1.5 * u, 2.0, 11 - 1.0 * u)), look, fov: 30, span: 30, k: 22, band: { y: .5, w: .08, amp: 30, mix: .55, tilt: 0 }, follow: V(front - 3.2, 1.8, ROAD.zc).lerp(mp.clone().add(V(0, 1.2, 0)), ss(u) * .35), tl: false };
}
function render(t) {
  t = clamp(t, 0, DUR); const S = stateAt(t);
  // man and truck
  const mz = manZ(t), ph = t * Math.PI * 2 * 1.05;
  man.position.set(0, 0, mz); man.rotation.y = 0; poseMan(ph);
  const xf = truckFront(t); truck.position.set(xf, 0, ROAD.zc); truck.userData.wheels.forEach(w => { w.rotation.y = -(xf / .7) });
  truck.userData.body.position.y = Math.sin(t * 17) * .006; truck.userData.body.rotation.z = Math.sin(t * 9) * .004;
  // crowd: time-lapse stutter in the wide shot, real time afterwards
  const clock = S.tl ? Math.floor(t * 8) / 8 * 14 : (1.4 * 14 + (t - 1.4));
  crowdAt(clock, S.tl ? null : { x: man.position.x - 4, z: man.position.z, r: 17 });
  camera.position.copy(S.pos); camera.fov = S.fov; camera.near = S.name === 'wide' ? 8 : .4; camera.far = 3500; camera.updateProjectionMatrix(); camera.lookAt(S.look); camera.updateMatrixWorld();
  sun.position.copy(S.look).addScaledVector(SUN, 400); sun.target.position.copy(S.look); sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera, { left: -S.span, right: S.span, top: S.span, bottom: -S.span, near: 50, far: 900 }); sun.shadow.camera.updateProjectionMatrix();
  let focus = S.pos.distanceTo(S.look), band = { ...S.band };
  if (S.follow) { const p = S.follow.clone().project(camera); band.y = clamp((p.y + 1) / 2, .25, .75); focus = S.pos.distanceTo(S.follow); }
  const d = post.dof; d.focus = focus; d.aper = (+(QS.get('k') ?? S.k)) * focus; d.maxCoc = QS.has('nodof') ? 0 : 30; Object.assign(d.band, { pow: 1.3 }, band);
  post.grade.uniforms.sat.value = 1.3; post.grade.uniforms.contrast.value = .3; post.grade.uniforms.amt.value = .3; post.grade.uniforms.warm.value = .35;
  post.composer.render();
}
window.render = render; window.DUR = DUR; window.SUBS = []; window.EV = []; window.TEXTS = () => [];
render(parseFloat(QS.get('t') ?? '0'));
window.READY = true;
