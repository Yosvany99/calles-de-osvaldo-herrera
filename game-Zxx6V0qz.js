import { M, T as THREE, h as hdri, s as setMaxAnisotropy, L as LOAD_Q, p as pbrSet, I as IS_MOBILE, i as isStandalone, o as onProgress, a as allLoaded } from './index-DZ1k6m3l.js';

// Shared mutable game state: values written from more than one module.
const S = {};

// core/util.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


const GFX = { ssao: true, bloom: true };
S.WALLMAT = null; S.ROADMAT = null; S.PUDDLE = null; S.LITWIN = null; S.WATERMAT = null; const LAMP_POS = [];
const TAU = Math.PI * 2;
const LUX = Math.PI; // legacy -> physical light intensity factor
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }
let seed = 20261115;
function srnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
const spick = a => a[Math.floor(srnd() * a.length)];
const $ = id => document.getElementById(id);
const loadingEl = $('loading');

// core/spatial.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- spatial helpers
class Grid {
  constructor(cs) { this.cs = cs; this.cells = new Map(); this.q = 0; this.key = Symbol(); }
  _k(i, j) { return (i + 10000) * 20000 + (j + 10000); }
  add(item, minx, minz, maxx, maxz) {
    const cs = this.cs;
    for (let i = Math.floor(minx / cs); i <= Math.floor(maxx / cs); i++)
      for (let j = Math.floor(minz / cs); j <= Math.floor(maxz / cs); j++) {
        const k = this._k(i, j); let c = this.cells.get(k);
        if (!c) { c = []; this.cells.set(k, c); } c.push(item);
      }
  }
  query(minx, minz, maxx, maxz, out) {
    out.length = 0; const q = ++this.q, cs = this.cs, key = this.key;
    for (let i = Math.floor(minx / cs); i <= Math.floor(maxx / cs); i++)
      for (let j = Math.floor(minz / cs); j <= Math.floor(maxz / cs); j++) {
        const c = this.cells.get(this._k(i, j));
        if (c) for (const it of c) if (it[key] !== q) { it[key] = q; out.push(it); }
      }
    return out;
  }
}
function pip(p, x, z) {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const xi = p[i][0], zi = p[i][1], xj = p[j][0], zj = p[j][1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) ins = !ins;
  }
  return ins;
}
const _cp = { d: 0, x: 0, z: 0, t: 0 };
function segClosest(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = clamp(t, 0, 1);
  _cp.x = ax + dx * t; _cp.z = az + dz * t; _cp.t = t; _cp.d = Math.hypot(px - _cp.x, pz - _cp.z); return _cp;
}
function polyClosest(p, x, z) {
  let best = 1e9, bx = 0, bz = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const c = segClosest(x, z, p[j][0], p[j][1], p[i][0], p[i][1]);
    if (c.d < best) { best = c.d; bx = c.x; bz = c.z; }
  }
  return { d: best, x: bx, z: bz };
}
function mkPoly(pts, h, extra) {
  let minx = 1e9, minz = 1e9, maxx = -1e9, maxz = -1e9, cx = 0, cz = 0;
  for (const q of pts) { minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); minz = Math.min(minz, q[1]); maxz = Math.max(maxz, q[1]); cx += q[0]; cz += q[1]; }
  return Object.assign({ pts, h, minx, minz, maxx, maxz, cx: cx / pts.length, cz: cz / pts.length }, extra || {});
}

// world/roads.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- world bounds
const BOUND = { minx: -840, maxx: 840, minz: -790, maxz: 790 };
const inBounds = (x, z, m = 0) => x > BOUND.minx + m && x < BOUND.maxx - m && z > BOUND.minz + m && z < BOUND.maxz - m;

// ---------------------------------------------------------------- road data
const segGrid = new Grid(24);
const CAR_TYPES_OK = { primary: 1, secondary: 1, tertiary: 1, residential: 1, unclassified: 1, living_street: 1, service: 1, secondary_link: 1, tertiary_link: 1 };
for (const r of M.roads) {
  for (let i = 0; i < r.p.length - 1; i++) {
    const a = r.p[i], b = r.p[i + 1];
    const s = { ax: a[0], az: a[1], bx: b[0], bz: b[1], w: r.w, n: r.n, t: r.t, kind: 'road' };
    segGrid.add(s, Math.min(a[0], b[0]) - r.w, Math.min(a[1], b[1]) - r.w, Math.max(a[0], b[0]) + r.w, Math.max(a[1], b[1]) + r.w);
  }
}
for (const f of M.foot) for (let i = 0; i < f.p.length - 1; i++) {
  const a = f.p[i], b = f.p[i + 1];
  const s = { ax: a[0], az: a[1], bx: b[0], bz: b[1], w: 2, n: '', t: f.t, kind: 'foot' };
  segGrid.add(s, Math.min(a[0], b[0]) - 2, Math.min(a[1], b[1]) - 2, Math.max(a[0], b[0]) + 2, Math.max(a[1], b[1]) + 2);
}
for (const f of M.rails) if (f.t === 'rail') for (let i = 0; i < f.p.length - 1; i++) {
  const a = f.p[i], b = f.p[i + 1];
  const s = { ax: a[0], az: a[1], bx: b[0], bz: b[1], w: 5, n: 'Ferrocarril', t: 'rail', kind: 'rail' };
  segGrid.add(s, Math.min(a[0], b[0]) - 5, Math.min(a[1], b[1]) - 5, Math.max(a[0], b[0]) + 5, Math.max(a[1], b[1]) + 5);
}
for (const f of M.water) for (let i = 0; i < f.p.length - 1; i++) {
  const a = f.p[i], b = f.p[i + 1];
  const s = { ax: a[0], az: a[1], bx: b[0], bz: b[1], w: 4, n: 'Arroyo', t: 'water', kind: 'water' };
  segGrid.add(s, Math.min(a[0], b[0]) - 4, Math.min(a[1], b[1]) - 4, Math.max(a[0], b[0]) + 4, Math.max(a[1], b[1]) + 4);
}
const tmpA = [], tmpB = [], tmpC = [];
function nearRoad(x, z, margin) {
  segGrid.query(x - 14, z - 14, x + 14, z + 14, tmpA);
  for (const s of tmpA) { const c = segClosest(x, z, s.ax, s.az, s.bx, s.bz); if (c.d < s.w / 2 + margin) return s; }
  return null;
}
function nearestNamedRoad(x, z) {
  segGrid.query(x - 20, z - 20, x + 20, z + 20, tmpA);
  let best = null, bd = 1e9;
  for (const s of tmpA) { if (s.kind !== 'road') continue; const c = segClosest(x, z, s.ax, s.az, s.bx, s.bz); const d = c.d - s.w / 2; if (d < bd) { bd = d; best = s; } }
  return bd < 12 ? best : null;
}

// ---------------------------------------------------------------- graphs
function buildGraph(filter, foot) {
  const nodes = [], idx = new Map();
  const node = (p) => { const k = p[0] + ',' + p[1]; let i = idx.get(k); if (i === undefined) { i = nodes.length; idx.set(k, i); nodes.push({ x: p[0], z: p[1], adj: [] }); } return i; };
  const link = (a, b, w, oneway) => {
    if (a === b) return;
    nodes[a].adj.push({ to: b, w }); if (!oneway) nodes[b].adj.push({ to: a, w });
  };
  for (const r of M.roads) { if (!filter(r)) continue; for (let i = 0; i < r.p.length - 1; i++) link(node(r.p[i]), node(r.p[i + 1]), r.w, !foot && r.o); }
  if (foot) for (const f of M.foot) if (f.t !== 'steps' && f.t !== 'corridor') for (let i = 0; i < f.p.length - 1; i++) link(node(f.p[i]), node(f.p[i + 1]), 0, false);
  const g = new Grid(40);
  nodes.forEach((n, i) => { n.i = i; g.add(n, n.x, n.z, n.x, n.z); });
  return { nodes, grid: g };
}
const carG = buildGraph(r => CAR_TYPES_OK[r.t] && r.t !== 'service' || (r.t === 'service' && r.n), false);
const pedG = buildGraph(r => true, true);
function nearestNode(G, x, z, rad = 80, pred) {
  G.grid.query(x - rad, z - rad, x + rad, z + rad, tmpB);
  let best = null, bd = 1e9;
  for (const n of tmpB) { if (!n.adj.length || (pred)) continue; const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } }
  return best;
}
function astar(G, s, t) {
  if (!s || !t) return null;
  const open = new Map([[s.i, 0]]), came = new Map(), gs = new Map([[s.i, 0]]);
  const h = n => Math.hypot(n.x - t.x, n.z - t.z);
  let iter = 0;
  while (open.size && iter++ < 3000) {
    let cur = -1, bf = 1e18;
    for (const [k, f] of open) if (f < bf) { bf = f; cur = k; }
    if (cur === t.i) { const path = [G.nodes[cur]]; while (came.has(cur)) { cur = came.get(cur); path.unshift(G.nodes[cur]); } return path; }
    open.delete(cur);
    const cn = G.nodes[cur];
    for (const e of cn.adj) {
      const nb = G.nodes[e.to]; const g2 = gs.get(cur) + Math.hypot(nb.x - cn.x, nb.z - cn.z);
      if (g2 < (gs.has(e.to) ? gs.get(e.to) : 1e18)) { came.set(e.to, cur); gs.set(e.to, g2); open.set(e.to, g2 + h(nb)); }
    }
  }
  return null;
}

// world/obstacles.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- obstacles (buildings)
const obsGrid = new Grid(24);
const obstacles = [];
function addObstacle(o) { obstacles.push(o); obsGrid.add(o, o.minx, o.minz, o.maxx, o.maxz); }
const mappedBuildings = [];
for (const b of M.buildings) {
  if (b.p.length < 3) continue;
  const h = b.l * 3.3 + (b.l === 1 ? 0.6 : 0);
  const o = mkPoly(b.p, h, { name: b.n, kind: b.k, levels: b.l, mapped: true });
  mappedBuildings.push(o); addObstacle(o);
}
const areaGrid = new Grid(40);
const FORBID = { park: 1, garden: 1, playground: 1, pitch: 1, parking: 1, cemetery: 1, sports_centre: 1, allotments: 1, grass: 1 };
for (const a of M.areas) { const o = mkPoly(a.p, 0, { k: a.k, n: a.n }); a.o = o; areaGrid.add(o, o.minx, o.minz, o.maxx, o.maxz); }
function inForbiddenArea(x, z) {
  areaGrid.query(x, z, x, z, tmpC);
  for (const o of tmpC) if (FORBID[o.k] && pip(o.pts, x, z)) return true;
  return false;
}
function insideObstacle(x, z) {
  obsGrid.query(x, z, x, z, tmpC);
  for (const o of tmpC) if (x >= o.minx && x <= o.maxx && z >= o.minz && z <= o.maxz && pip(o.pts, x, z)) return o;
  return null;
}

// world/infill.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- procedural infill houses (Cuban row houses)
loadingEl.textContent = 'Levantando las casas del barrio…';
const ROOFS = ['#6c6c68', '#5f6164', '#8a5a3c', '#7b4a32', '#a39f95', '#bdb8ad', '#9aa0a3', '#a0522d', '#6c6c68', '#8fb7c9'];
const PASTEL = ['#efd6a8', '#f4e7c3', '#a6d8cf', '#f2b0a5', '#cfe6ae', '#acc9ea', '#f7d57e', '#e9b9d9', '#fbfbf4', '#d9d2c3', '#f3c58f', '#b9e0f0', '#e6a77a', '#c7b7e8', '#9fd3a9'];
const houses = [];
function tryHouse(cx, cz, dx, dz, nx, nz, fw, dp, floors) {
  const hx = dx * fw / 2, hz = dz * fw / 2, ex = nx * dp / 2, ez = nz * dp / 2;
  const pts = [[cx - hx - ex, cz - hz - ez], [cx + hx - ex, cz + hz - ez], [cx + hx + ex, cz + hz + ez], [cx - hx + ex, cz - hz + ez]];
  const ix = dx * (fw / 2 - 0.35), iz = dz * (fw / 2 - 0.35), jx = nx * (dp / 2 - 0.35), jz = nz * (dp / 2 - 0.35);
  const test = [[cx, cz], [cx - ix - jx, cz - iz - jz], [cx + ix - jx, cz + iz - jz], [cx + ix + jx, cz + iz + jz], [cx - ix + jx, cz - iz + jz], [cx - jx, cz - jz], [cx + jx, cz + jz], [cx - ix, cz - iz], [cx + ix, cz + iz]];
  for (const t of test) {
    if (!inBounds(t[0], t[1], 6)) return false;
    if (insideObstacle(t[0], t[1])) return false;
    if (nearRoad(t[0], t[1], 0.9)) return false;
    if (inForbiddenArea(t[0], t[1])) return false;
  }
  const o = mkPoly(pts, 0);
  obsGrid.query(o.minx, o.minz, o.maxx, o.maxz, tmpB);
  for (const q of tmpB) if (pip(pts, q.cx, q.cz)) return false;
  const h = floors === 1 ? 3.5 + srnd() * 0.9 : floors * 3.2 + 0.4;
  o.h = h; o.floors = floors; o.dir = [dx, dz]; o.nrm = [nx, nz]; o.fw = fw; o.dp = dp; o.c = [cx, cz];
  o.color = spick(PASTEL); o.gable = floors === 1 && srnd() < 0.35; o.porch = floors <= 2 && srnd() < 0.3;
  houses.push(o); addObstacle(o);
  return true;
}
(function infill() {
  const RT = { residential: 1, tertiary: 1, secondary: 1, living_street: 1, unclassified: 1, secondary_link: 1, service: 0.5 };
  for (const r of M.roads) {
    const prob = RT[r.t]; if (!prob) continue;
    for (let i = 0; i < r.p.length - 1; i++) {
      const a = r.p[i], b = r.p[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 8) continue;
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
      for (const side of [1, -1]) {
        const nx = -dz * side, nz = dx * side;
        let t = 2 + srnd() * 3;
        while (t < L - 4) {
          const fw = 5.5 + srnd() * 4, dp = 14 + srnd() * 13;
          const tc = t + fw / 2; if (tc > L - 3) break;
          if (srnd() > prob) { t += fw; continue; }
          const big = srnd();
          const floors = big < 0.03 ? 4 : big < 0.08 ? 3 : big < 0.25 ? 2 : 1;
          const yard = srnd() < 0.15 ? 0.8 + srnd() * 1.5 : 0;
          const off = r.w / 2 + 1.8 + yard + dp / 2;
          const cx = a[0] + dx * tc + nx * off, cz = a[1] + dz * tc + nz * off;
          if (tryHouse(cx, cz, dx, dz, nx, nz, fw, dp, floors) || tryHouse(cx - nx * (dp * 0.25), cz - nz * (dp * 0.25), dx, dz, nx, nz, fw, dp * 0.5, floors)) t += fw + (srnd() < 0.05 ? 1.5 : 0.02);
          else t += 2;
        }
      }
    }
  }
})();

// Late-binding registry for the few names a module needs from a module that loads after it.
// Only read inside functions that run after the whole game has loaded.
const L = {};

// Photographic sky: real HDRI skies (CC0) blended by time of day and weather, rotated so the
// sun in the photo lines up with the game's sun. The same dome, with the sun clamped out,
// feeds the image-based lighting (PMREM), so every reflection shows the actual sky.

// keys in public/assets/hdri, ordered by sun elevation (radians, game sun)
const SKY_KEYS = ['night', 'dawn', 'sunset', 'day', 'noon', 'overcast'];
const N = 3; // textures blended at once: two times of day + overcast

const VS = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  gl_Position = vec4( p.xy, p.w * 0.99999, p.w ); // always just inside the far plane
}`;
const FS = /* glsl */`
#include <common>
uniform sampler2D t0, t1, t2;
uniform float w0, w1, w2, k0, k1, k2, uClamp, uHorizon;
uniform vec2 r0, r1, r2;
uniform vec3 uTint;
varying vec3 vDir;
vec3 skySample( sampler2D t, vec2 r, vec3 d ) {
  vec3 e = vec3( d.x * r.x - d.z * r.y, d.y, d.x * r.y + d.z * r.x );
  vec2 uv = vec2( atan( e.z, e.x ) * RECIPROCAL_PI2 + 0.5, asin( clamp( e.y, -1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5 );
  return texture2D( t, uv ).rgb;
}
void main() {
  vec3 d = normalize( vDir );
  float below = clamp( -d.y * 6.0, 0.0, 1.0 );
  d.y = max( d.y, uHorizon ); d = normalize( d ); // below the horizon: repeat the horizon colour
  vec3 c = vec3( 0.0 );
  if ( w0 > 0.001 ) c += w0 * min( skySample( t0, r0, d ) * k0, vec3( uClamp ) );
  if ( w1 > 0.001 ) c += w1 * min( skySample( t1, r1, d ) * k1, vec3( uClamp ) );
  if ( w2 > 0.001 ) c += w2 * min( skySample( t2, r2, d ) * k2, vec3( uClamp ) );
  c *= uTint * ( 1.0 - below * 0.35 );
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function makeMaterial(clamp) {
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const u = { uClamp: { value: clamp }, uHorizon: { value: 0.015 }, uTint: { value: new THREE.Color(1, 1, 1) } };
  for (let i = 0; i < N; i++) { u['t' + i] = { value: blank }; u['w' + i] = { value: 0 }; u['k' + i] = { value: 1 }; u['r' + i] = { value: new THREE.Vector2(1, 0) }; }
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, side: THREE.BackSide, depthWrite: false, fog: false });
}

class SkyDome {
  constructor() {
    this.mat = makeMaterial(80);        // what the camera sees (sun disc kept, for bloom)
    this.envMat = makeMaterial(6);      // what lights the scene (sun removed: the directional light is the sun)
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(3000, 64, 32), this.mat);
    this.mesh.renderOrder = -1e3; this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.envMesh = new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), this.envMat);
    this.tex = {}; this.ready = false; this.fog = new THREE.Color(0x9fd0ff);
    this.level = 1; // overall sky radiance (physical units are arbitrary here; tuned against the sun light)
  }
  async load() {
    const texs = await Promise.all(SKY_KEYS.map(k => hdri(k)));
    SKY_KEYS.forEach((k, i) => { if (texs[i]) this.tex[k] = texs[i]; });
    this.ready = ['night', 'day', 'sunset'].every(k => this.tex[k]);
    this.mesh.visible = this.ready;
    return this.ready;
  }
  // Weights for each sky photo from the game's sun elevation (el, -1..1), morning/evening and rain.
  weights(el, morning, rain) {
    const w = {};
    const add = (k, v) => { if (v > 0 && this.tex[k]) w[k] = (w[k] || 0) + v; };
    const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const twilight = morning && this.tex.dawn ? 'dawn' : 'sunset';
    const nightW = 1 - s(-0.2, -0.02, el);
    const lowW = s(-0.2, -0.02, el) * (1 - s(0.12, 0.32, el));
    const highW = s(0.12, 0.32, el);
    const noonW = this.tex.noon ? s(0.55, 0.85, el) : 0;
    add('night', nightW); add(twilight, lowW); add('day', highW * (1 - noonW)); add('noon', highW * noonW);
    let ks = Object.keys(w).sort((a, b) => w[b] - w[a]).slice(0, 2);
    const out = ks.map(k => [k, w[k]]);
    const tot = out.reduce((a, b) => a + b[1], 0) || 1; out.forEach(o => { o[1] /= tot; });
    if (rain > 0 && this.tex.overcast) { out.forEach(o => { o[1] *= 1 - rain; }); out.push(['overcast', rain]); }
    return out;
  }
  // sunDir: normalized world direction of the game's sun. level: radiance scale for this hour.
  update(sunDir, el, morning, rain, level, tint) {
    if (!this.ready) return;
    const ws = this.weights(el, morning, rain);
    const sunAz = Math.atan2(sunDir.z, sunDir.x);
    const fog = new THREE.Color(0, 0, 0);
    for (const m of [this.mat, this.envMat]) {
      const u = m.uniforms;
      for (let i = 0; i < N; i++) {
        const e = ws[i];
        if (!e) { u['w' + i].value = 0; continue; }
        const t = this.tex[e[0]], st = t.userData.stats;
        u['t' + i].value = t; u['w' + i].value = e[1];
        // normalise each photo to the same average sky brightness, then apply this hour's level;
        // overcast and night keep their own darker look relative to the level
        const rel = e[0] === 'overcast' ? 0.6 : 1;
        u['k' + i].value = level * rel / Math.max(1e-4, st.skyAvg);
        const delta = e[0] === 'night' || e[0] === 'overcast' ? 0 : st.sunAz - sunAz;
        u['r' + i].value.set(Math.cos(delta), Math.sin(delta));
        if (m === this.mat) fog.add(st.horizon.clone().multiplyScalar(e[1] * u['k' + i].value));
      }
      u.uTint.value.copy(tint || new THREE.Color(1, 1, 1));
    }
    this.fog.copy(fog);
  }
}

// Several systems (cascaded shadows, photo materials) need to edit a material's shader.
// Three.js has a single onBeforeCompile hook per material, so patches are chained here.
function addPatch(mat, id, fn) {
  const u = mat.userData;
  if (!u.patches) u.patches = new Map();
  // (re)installed every time: other code (e.g. CSM.dispose) may delete a material's hook
  mat.onBeforeCompile = (shader, renderer) => { for (const f of u.patches.values()) f(shader, renderer, mat); };
  // the version is part of the key: uniforms added by a patch only exist in programs compiled
  // through onBeforeCompile, so re-patching (e.g. new shadow cascades) must compile a fresh program
  mat.customProgramCacheKey = () => [...u.patches.keys()].join('|') + '#' + u.ver;
  u.ver = (u.ver || 0) + 1;
  u.patches.set(id, fn);
  mat.needsUpdate = true;
}

// render/renderer.js — WebGL renderer, scene, camera, lighting (cascaded sun shadows + photographic
// sky IBL) and the post-processing chain:
//   [RenderPass | SSR] → GTAO → Bloom → Output (tone map + sRGB) → colour grade → SMAA

// ---------------------------------------------------------------- renderer & scene
const canvas$1 = $('view');
const renderer = new THREE.WebGLRenderer({ canvas: canvas$1, antialias: false, stencil: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.5;
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// 4x anisotropic filtering: 16x costs ~20 % of the scene's GPU time on integrated GPUs for no visible gain
setMaxAnisotropy(Math.min(LOAD_Q >= 2 ? 2 : 4, renderer.capabilities.getMaxAnisotropy()));
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9fd0ff, 160, 700);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 4000);

// ---- sky: physical (Preetham) fallback + photographic HDRI dome once the photos have loaded
const sky = new THREE.Sky(); sky.scale.setScalar(3000); scene.add(sky);
const skyU = sky.material.uniforms; skyU.turbidity.value = 6; skyU.rayleigh.value = 1.6; skyU.mieCoefficient.value = 0.004; skyU.mieDirectionalG.value = 0.85; skyU.sunPosition.value.set(0.5, 0.65, 0.45).normalize();
const dome = new SkyDome(); scene.add(dome.mesh);
const pmrem = new THREE.PMREMGenerator(renderer); const envScene = new THREE.Scene(); const envSky = new THREE.Sky(); envSky.scale.setScalar(1000); envSky.material = sky.material; envScene.add(envSky);
const skyReady = dome.load().then(ok => {
  if (ok) { sky.visible = false; envSky.visible = false; envScene.add(dome.envMesh); }
  S.envT = 0; return ok;
});
let envRT = null; S.envT = 0;
function refreshEnv() { if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envScene, 0, 0.1, 200); scene.environment = envRT.texture; }

// ---- lights. `sun` is the game's sun (direction, colour, intensity); the cascaded shadow lights follow it.
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x6b6045, 0.35 * LUX); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6 * LUX);
sun.position.set(100, 200, 80); // not added to the scene: it only carries the state copied to the CSM lights
const sc = sun.shadow.camera;

// cascaded shadow maps: crisp near the camera, still present far down the street
const CSM_Q = [{ cascades: 2, size: 2048, far: 300 }, { cascades: 2, size: 1536, far: 220 }, { cascades: 2, size: 1024, far: 150 }, { cascades: 2, size: 1024, far: 110 }];
let csm = null;
const litMats = new Set();
function patchCSM(m) {
  const c = csm;
  m.defines = m.defines || {}; m.defines.USE_CSM = 1; m.defines.CSM_CASCADES = c.cascades; m.defines.CSM_FADE = '';
  c.shaders.set(m, null);
  addPatch(m, 'csm', sh => {
    const breaks = []; c.getExtendedBreaks(breaks);
    sh.uniforms.CSM_cascades = { value: breaks }; sh.uniforms.cameraNear = { value: c.camera.near }; sh.uniforms.shadowFar = { value: Math.min(c.camera.far, c.maxFar) };
    c.shaders.set(m, sh);
  });
}
function buildCSM(q) {
  // CSM.dispose() strips onBeforeCompile and defines from every material it knows: forget them first,
  // our patch chain re-targets them to the new cascades below
  if (csm) { csm.shaders.clear(); csm.remove(); csm.dispose(); }
  const c = CSM_Q[q];
  csm = new THREE.CSM({ maxFar: c.far, cascades: c.cascades, mode: 'practical', parent: scene, shadowMapSize: c.size, lightDirection: new THREE.Vector3(-0.5, -1, -0.4).normalize(), camera, lightIntensity: sun.intensity, lightNear: 1, lightFar: 2400, lightMargin: 160 });
  csm.fade = true;
  for (const l of csm.lights) { l.shadow.bias = -22e-5; l.shadow.normalBias = 0.03; l.shadow.radius = 2; }
  for (const m of litMats) patchCSM(m);
}
buildCSM(LOAD_Q);
// every lit material in the scene must use the cascade lights (otherwise it would get all of them at once)
function sweepMaterials(root = scene) {
  root.traverse(o => {
    if (!(o.isMesh || o.isInstancedMesh) || !o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (litMats.has(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) continue;
      litMats.add(m); patchCSM(m);
    }
  });
}
let sweepT = 0, shadowFrame = 0;
const _sd = new THREE.Vector3();
function syncSun(dt) {
  _sd.copy(sun.target.position).sub(sun.position).normalize();
  csm.lightDirection.copy(_sd);
  for (const l of csm.lights) { l.intensity = sun.intensity; l.color.copy(sun.color); }
  csm.update();
  // the far cascade covers a wide, mostly static area: redraw it every third frame (its shadow matrix is
  // only updated when it is redrawn, so the stale map stays aligned)
  // the near cascade every second frame (characters' shadows lag one frame at most)
  shadowFrame++;
  const near = csm.lights[0], far = csm.lights[csm.lights.length - 1];
  near.shadow.autoUpdate = false; if (shadowFrame === 1 || shadowFrame % (GFX.economy ? 3 : 2) === 0) near.shadow.needsUpdate = true;
  if (csm.lights.length > 1) { far.shadow.autoUpdate = false; if (shadowFrame % (GFX.economy ? 10 : 3) === 1) far.shadow.needsUpdate = true; }
  sweepT -= dt; if (sweepT <= 0) { sweepT = 2; sweepMaterials(); }
}

// ---- post-processing
const W = () => innerWidth, H = () => innerHeight;
const composer = new THREE.EffectComposer(renderer);
const renderPass = new THREE.RenderPass(scene, camera); composer.addPass(renderPass);
// screen-space reflections: wet asphalt and puddles (Ultra, only while the street is wet)
const ssr = new THREE.SSRPass({ renderer, scene, camera, width: W(), height: H(), groundReflector: null, selects: [] });
ssr.thickness = 0.12; ssr.infiniteThick = false; ssr.maxDistance = 60; ssr.opacity = 0.45; ssr.fresnel = true; ssr.distanceAttenuation = true; ssr.bouncing = false; ssr.blur = true;
ssr.enabled = false; composer.addPass(ssr);
// ground-truth ambient occlusion (contact shadows in corners, under cars, between houses)
const gtao = new THREE.GTAOPass(scene, camera, W(), H());
gtao.output = THREE.GTAOPass.OUTPUT.Default; gtao.blendIntensity = 1;
gtao.updateGtaoMaterial({ radius: 1.1, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1, rings: 2, samples: 16 });
// GTAO reuses the depth buffer of the main render (normals rebuilt from depth) instead of drawing the
// whole city a second time for its G-buffer
for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height); rt.depthTexture.type = THREE.UnsignedIntType; }
gtao.setGBuffer(composer.renderTarget1.depthTexture);
const gtaoRender = gtao.render.bind(gtao);
gtao.render = (r, wb, rb, dt, mask) => {
  const d = ssr.enabled ? ssr.beautyRenderTarget.depthTexture : rb.depthTexture; // SSR draws the scene into its own target
  if (d && gtao.depthTexture !== d) { gtao.depthTexture = d; gtao.gtaoMaterial.uniforms.tDepth.value = d; gtao.pdMaterial.uniforms.tDepth.value = d; }
  gtaoRender(r, wb, rb, dt, mask);
};
// AO is computed at reduced resolution (it is soft anyway) and blended at full resolution
const gtaoSetSize = gtao.setSize.bind(gtao); GFX.aoScale = 0.5;
gtao.setSize = (w, h) => gtaoSetSize(Math.max(64, Math.round(w * GFX.aoScale)), Math.max(64, Math.round(h * GFX.aoScale)));
composer.addPass(gtao);
const ssao = gtao; // old name kept for the debug hooks
const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(W(), H()), 0.22, 0.55, 0.92); composer.addPass(bloom);
const outputPass = new THREE.OutputPass(); composer.addPass(outputPass);
// cinematic grade (display space, after tone mapping): gentle S-curve, warm Caribbean tint, vignette, film grain
const GRADE = new THREE.ShaderPass({
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, warmth: { value: 0.03 }, sat: { value: 1.08 }, vign: { value: 0.3 }, grain: { value: 0.025 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, warmth, sat, vign, grain; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, sat);
      c = c * c * (3.0 - 2.0 * c) * 0.3 + c * 0.7;                    // soft contrast curve
      c += vec3(warmth, warmth*0.35, -warmth*0.6) * (0.4 + l);          // warm highlights
      vec2 d = vUv - 0.5; c *= 1.0 - vign * dot(d, d) * 2.2;            // vignette
      c += (rnd(vUv * 731.0) - 0.5) * grain;                            // film grain
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`,
});
composer.addPass(GRADE);
const smaa = new THREE.SMAAPass(W() * renderer.getPixelRatio(), H() * renderer.getPixelRatio()); composer.addPass(smaa);
// Dynamic resolution: the scene is rendered at GFX.resScale of the screen resolution and this last pass
// scales it up to the full-resolution canvas with contrast-adaptive sharpening (CAS), so a lower internal
// resolution keeps its detail. The scale follows the GPU time to hold the frame-rate target.
const upscale = new THREE.ShaderPass({
  uniforms: { tDiffuse: { value: null }, texel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) }, sharp: { value: 0.0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 texel; uniform float sharp; varying vec2 vUv;
    void main(){
      vec3 e = texture2D(tDiffuse, vUv).rgb;
      if (sharp <= 0.001) { gl_FragColor = vec4(e, 1.0); return; }
      vec3 b = texture2D(tDiffuse, vUv + vec2(0.0, -texel.y)).rgb, d = texture2D(tDiffuse, vUv + vec2(-texel.x, 0.0)).rgb;
      vec3 f = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb, h = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
      vec3 mn = min(e, min(min(b, d), min(f, h))), mx = max(e, max(max(b, d), max(f, h)));
      vec3 amp = sqrt(clamp(min(mn, 1.0 - mx) / max(mx, 1e-4), 0.0, 1.0));       // AMD CAS: sharpen less where contrast is high
      vec3 w = -amp * mix(0.125, 0.2, sharp);
      vec3 c = (e + (b + d + f + h) * w) / (1.0 + 4.0 * w);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`,
});
composer.addPass(upscale);
GFX.resScale = 1; GFX.targetMs = 1000 / 30; GFX.dynRes = true;
function sizeAll() {
  renderer.setSize(innerWidth, innerHeight);
  const pr = renderer.getPixelRatio() * GFX.resScale; composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight);
  upscale.uniforms.texel.value.set(1 / Math.max(1, Math.round(innerWidth * pr)), 1 / Math.max(1, Math.round(innerHeight * pr)));
  upscale.uniforms.sharp.value = GFX.resScale < 0.98 ? Math.min(1, (1 - GFX.resScale) * 2.5) : 0;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (csm) csm.updateFrustums();
}
addEventListener('resize', sizeAll); sizeAll();

// ---- quality presets: 0 Ultra (default), 1 Alto, 2 Medio
GFX.q = LOAD_Q; GFX.ssr = false;
// Ultra: everything (resolution adapts to hold 30 FPS) · Alto · Medio · Móvil: phones (no AO / bloom /
// SMAA, light textures, shorter view distance)
const QUALITY_NAMES = ['ULTRA', 'ALTO', 'MEDIO', 'MÓVIL'];
function setQuality(q, quiet) {
  GFX.economy = false; GFX.q = q; const names = QUALITY_NAMES;
  GFX.ssao = q < 2; gtao.enabled = GFX.ssao; GFX.bloom = q < 3; bloom.enabled = GFX.bloom; smaa.enabled = q < 3;
  GFX.aoScale = q === 0 ? 0.5 : 0.4;
  gtao.updateGtaoMaterial({ samples: q === 0 ? 12 : 8 }); gtao.updatePdMaterial({ samples: q === 0 ? 12 : 8 });
  const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(q === 0 ? Math.min(2, dpr) : q === 1 ? Math.min(1.25, dpr) : q === 2 ? 1 : Math.min(1.5, dpr));
  GFX.resScale = q === 3 ? 0.75 : 1; // phones start lower; the governor adjusts from there
  buildCSM(q);
  camera.far = [4000, 4000, 1600, 1000][q]; camera.updateProjectionMatrix(); sizeAll();
  try { localStorage.setItem('oh_quality', q); } catch (e) {}
  if (!quiet) L.subtitle('Calidad gráfica: ' + names[q] + '  (tecla O para cambiar)' + (q !== LOAD_Q ? ' · texturas al recargar' : ''), 2.5);
}
setQuality(LOAD_Q, true);
S.fpsAcc = 0; S.fpsN = 0; S.fpsWarned = false;
// ---- frame-rate governor: measures frame time (and GPU time when the browser allows it) and moves the
// internal resolution between 50 % and 100 % to hold GFX.targetMs. If the CPU is the limit, lowering the
// resolution would not help, so it is left alone.
const gl = renderer.getContext(), timerExt = gl.getExtension('EXT_disjoint_timer_query_webgl2');
const gov = { ema: 0, gpu: 0, q: null, frames: 0, t: 0 };
GFX.fps = 0;
function governor(dtMs, now) {
  if (dtMs > 1500) return; // a hitch (shader compile, tab switch): ignore
  gov.ema = gov.ema ? gov.ema * 0.92 + dtMs * 0.08 : dtMs; GFX.fps = 1000 / gov.ema;
  if (gov.q && gl.getQueryParameter(gov.q, gl.QUERY_RESULT_AVAILABLE)) {
    if (!gl.getParameter(timerExt.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(gov.q, gl.QUERY_RESULT) / 1e6; gov.gpu = gov.gpu ? gov.gpu * 0.7 + ms * 0.3 : ms; }
    gl.deleteQuery(gov.q); gov.q = null;
  }
  if (!GFX.dynRes || now - gov.t < 1000) return; gov.t = now;
  const target = GFX.targetMs, minS = 0.4; let sc = GFX.resScale;
  // Shed expensive screen-space passes after sustained overload. Restore
  // only with headroom, so the two modes don't alternate every second.
  if (GFX.q < 3) {
    const slow = gov.ema > target * 1.24 && (sc <= .65 || gov.ema > 85);
    const fast = gov.ema < target * .72 && sc >= .85;
    gov.pressure = slow ? Math.max(0,gov.pressure||0)+1 : fast ? Math.min(0,gov.pressure||0)-1 : 0;
    if (gov.pressure >= 2 || gov.pressure <= -5) {
      GFX.economy = gov.pressure > 0;
      gtao.enabled = GFX.q < 2 && !GFX.economy;
      bloom.enabled = !GFX.economy;
      gov.pressure = 0;
    }
  }
  const gpuBound = !timerExt || !gov.gpu || gov.gpu > target * 0.8;
  if (gov.ema > target * 1.08 && gpuBound) sc = Math.max(minS, sc - (gov.ema > 100 ? .22 : gov.ema > target * 1.5 ? 0.12 : 0.06));
  else if (gov.ema < target * 0.82 || (!gpuBound && sc < 1)) sc = Math.min(1, sc + 0.05);
  sc = Math.round(sc * 100) / 100;
  if (Math.abs(sc - GFX.resScale) >= 0.04) { GFX.resScale = sc; sizeAll(); }
}
let lastR = performance.now();
function render() {
  const now = performance.now(), dtMs = now - lastR, dt = Math.min(0.1, dtMs / 1000); lastR = now;
  governor(dtMs, now);
  GRADE.uniforms.time.value = (now % 10000) / 1000;
  syncSun(dt);
  // reflections only when they show: wet streets on Ultra
  const wantSSR = GFX.q === 0 && !GFX.economy && GFX.ssr; if (ssr.enabled !== wantSSR) { ssr.enabled = wantSSR; renderPass.enabled = !wantSSR; }
  const timing = timerExt && !gov.q && !GFX.benchTiming && (++gov.frames % 10 === 0);
  if (timing) { gov.q = gl.createQuery(); gl.beginQuery(timerExt.TIME_ELAPSED_EXT, gov.q); }
  composer.render();
  if (timing) gl.endQuery(timerExt.TIME_ELAPSED_EXT);
}

const R = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GRADE,
  QUALITY_NAMES,
  bloom,
  camera,
  canvas: canvas$1,
  composer,
  get csm () { return csm; },
  dome,
  get envRT () { return envRT; },
  envScene,
  envSky,
  gtao,
  hemi,
  outputPass,
  pmrem,
  refreshEnv,
  render,
  renderPass,
  renderer,
  sc,
  scene,
  setQuality,
  sizeAll,
  sky,
  skyReady,
  skyU,
  smaa,
  ssao,
  ssr,
  sun,
  sweepMaterials,
  upscale
}, Symbol.toStringTag, { value: 'Module' }));

// render/textures.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- textures
function canvasTex(w, h, draw, rep, linear, mul = 2) {
  w *= mul; h *= mul; // drawn at `mul` x resolution
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.scale(mul, mul); draw(g, w / mul, h / mul);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (!linear) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.repeat.set(rep, rep); t._canvas = c; return t;
}
// derive a tangent-space normal map from a texture's luminance (bump -> normal)
function normalFrom(tex, strength = 2.5, invert) {
  const src = tex._canvas, w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const out = g.createImageData(w, h);
  const L = (x, y) => { x = (x + w) % w; y = (y + h) % h; const i = (y * w + x) * 4; const v = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; return v; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (L(x + 1, y) - L(x - 1, y)) * strength, dy = (L(x, y + 1) - L(x, y - 1)) * strength;
    let nx = -dx, ny = -dy, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * w + x) * 4; out.data[i] = (nx * 0.5 + 0.5) * 255; out.data[i + 1] = (ny * 0.5 + 0.5) * 255; out.data[i + 2] = nz * 255; out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t;
}
const texLoader = new THREE.TextureLoader(); texLoader.setCrossOrigin('anonymous');
const TEXB = 'assets/legacy/';
function remoteTex(path, srgb, rep) { const t = texLoader.load(TEXB + path); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.repeat.set(rep, rep); return t; }
function noise(g, w, h, base, amp, n = 6000, sz = 2) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = Math.floor(Math.random() * amp * 2 - amp); g.fillStyle = v > 0 ? `rgba(255,255,255,${v / 255})` : `rgba(0,0,0,${-v / 255})`; g.fillRect(Math.random() * w, Math.random() * h, sz, sz); }
}
const texGround = canvasTex(256, 256, (g, w, h) => { noise(g, w, h, '#ffffff', 40, 9000, 3); for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(120,90,50,0.10)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 6 + Math.random() * 20, 0, TAU); g.fill(); } });
const texAsphalt = canvasTex(256, 256, (g, w, h) => { noise(g, w, h, '#ffffff', 34, 12000, 2); for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rnd(-14, 14); y += rnd(-14, 14); g.lineTo(x, y); } g.stroke(); } for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, rnd(5, 16), rnd(3, 9), rnd(0, 3), 0, TAU); g.fill(); } });
const texWall = canvasTex(128, 128, (g, w, h) => {
  noise(g, w, h, '#ffffff', 22, 2500, 2);
  g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, 0, w, 8);            // cornice shadow
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, h - 10, w, 10);       // dirty base
  g.fillStyle = '#f6f6f0'; g.fillRect(36, 22, 56, 88);                  // frame
  g.fillStyle = '#3d2f22'; g.fillRect(40, 26, 48, 80);                  // shutters (persianas)
  g.fillStyle = 'rgba(255,255,255,0.18)'; for (let y = 28; y < 104; y += 5) g.fillRect(41, y, 46, 2);
  g.fillStyle = '#2a1f17'; g.fillRect(63, 26, 2, 80);
  g.fillStyle = '#2b2b2b'; for (let x = 38; x < 92; x += 7) g.fillRect(x, 92, 2, 16); g.fillRect(36, 92, 56, 2); // iron balcony bars
  // humidity streaks under the sill and from the cornice
  for (let i = 0; i < 9; i++) { const x = Math.random() * w, len = 20 + Math.random() * 60, gr = g.createLinearGradient(0, 8, 0, 8 + len); gr.addColorStop(0, 'rgba(40,35,25,0.22)'); gr.addColorStop(1, 'rgba(40,35,25,0)'); g.fillStyle = gr; g.fillRect(x, 8, 2 + Math.random() * 5, len); }
  for (let x = 40; x < 88; x += 6) { const gr = g.createLinearGradient(0, 110, 0, 128); gr.addColorStop(0, 'rgba(50,40,30,0.25)'); gr.addColorStop(1, 'rgba(50,40,30,0)'); g.fillStyle = gr; g.fillRect(x, 110, 3, 18); }
  // chipped plaster showing brick
  for (let i = 0; i < 1; i++) { const x = 8 + Math.random() * 18, y = 70 + Math.random() * 30, rw = 3 + Math.random() * 4, rh = 2 + Math.random() * 3;
    g.fillStyle = '#9a5b3f'; g.beginPath(); g.ellipse(x, y, rw, rh, Math.random(), 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.8; g.stroke();
    g.strokeStyle = 'rgba(230,220,200,0.6)'; for (let k = -rh; k < rh; k += 3) { g.beginPath(); g.moveTo(x - rw * 0.8, y + k); g.lineTo(x + rw * 0.8, y + k); g.stroke(); } }
  // green mould at the base
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(60,80,40,${0.05 + Math.random() * 0.1})`; g.beginPath(); g.arc(Math.random() * w, h - Math.random() * 14, 2 + Math.random() * 6, 0, TAU); g.fill(); }
});
const texWallN = normalFrom(texWall, 3.2);
// the same bay as a transparent overlay for the photo-plaster walls (one bay = 3.6 m x one storey)
const texWallOverlay = canvasTex(128, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  let gr = g.createLinearGradient(0, 0, 0, 10); gr.addColorStop(0, 'rgba(20,16,10,0.35)'); gr.addColorStop(1, 'rgba(20,16,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, 10); // cornice shadow
  gr = g.createLinearGradient(0, h - 14, 0, h); gr.addColorStop(0, 'rgba(45,38,28,0)'); gr.addColorStop(1, 'rgba(45,38,28,0.45)'); g.fillStyle = gr; g.fillRect(0, h - 14, w, 14); // splash dirt at the base
  g.fillStyle = '#efece2'; g.fillRect(35, 21, 58, 90); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(35, 109, 58, 2);  // moulded frame + sill shadow
  g.fillStyle = '#3d2f22'; g.fillRect(40, 26, 48, 80);                                                          // shutters (persianas)
  for (let y = 28; y < 104; y += 4) { g.fillStyle = 'rgba(255,240,215,0.16)'; g.fillRect(41, y, 46, 1.4); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(41, y + 1.6, 46, 0.8); }
  g.fillStyle = '#21180f'; g.fillRect(63.4, 26, 1.2, 80);
  g.fillStyle = '#1f1f1f'; for (let x = 38; x < 92; x += 5) g.fillRect(x, 92, 1.2, 16); g.fillRect(36, 92, 56, 1.6); g.fillRect(36, 106, 56, 1.2); // iron balcony bars
  for (let i = 0; i < 4; i++) { const x = Math.random() * w, len = 14 + Math.random() * 40; gr = g.createLinearGradient(0, 8, 0, 8 + len); gr.addColorStop(0, 'rgba(40,35,25,0.1)'); gr.addColorStop(1, 'rgba(40,35,25,0)'); g.fillStyle = gr; g.fillRect(x, 8, 2 + Math.random() * 5, len); }
  for (let x = 40; x < 88; x += 6) { gr = g.createLinearGradient(0, 111, 0, 128); gr.addColorStop(0, 'rgba(50,40,30,0.16)'); gr.addColorStop(1, 'rgba(50,40,30,0)'); g.fillStyle = gr; g.fillRect(x, 111, 3, 17); }
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(55,72,38,' + (0.06 + Math.random() * 0.12) + ')'; g.beginPath(); g.arc(Math.random() * w, h - Math.random() * 12, 2 + Math.random() * 6, 0, TAU); g.fill(); }
}, 0, false, 8);
// night: light leaking through the closed shutters
const texWallE = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb35a'; for (let y = 28; y < 104; y += 5) g.fillRect(41, y + 2, 46, 1); g.fillStyle = '#ffcf8a'; g.fillRect(63, 26, 1, 80); });
const texSidewalk = canvasTex(128, 128, (g, w, h) => { noise(g, w, h, '#ffffff', 26, 3000, 2);
  for (let tx = 0; tx < 2; tx++) for (let ty = 0; ty < 2; ty++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(tx * 64, ty * 64, 64, 64); }
  g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 2; for (let i = 0; i <= 128; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 0.8; for (let i = 0; i < 4; i++) { let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += rnd(-9, 9); y += rnd(-9, 9); g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(70,60,50,0.35)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, rnd(2, 6), rnd(1, 4), rnd(0, 3), 0, TAU); g.fill(); } });

// Photo-scanned PBR surfaces (CC0, Poly Haven) projected in world space (triplanar), so long
// facades and streets never show a repeating UV seam. The per-vertex colour still tints the
// photo (each house keeps its own pastel paint) and an optional UV-mapped overlay adds
// windows, shutters and stains on top of the plaster.

const DECL = /* glsl */`
uniform sampler2D phMap, phNormal, phArm, phOverlay;
uniform float phScale, phNormalScale, phRoughMul, phAoInt, phMacroAmt, phOverlayOn, phMetalFromMap;
uniform vec3 phTintRef, phAvg;
uniform float phDetail, phMono;
varying vec3 vPhWorld, vPhNormal;
varying vec2 vPhUv;
// triplanar fetch that skips projections with no weight (most surfaces face one axis); explicit
// gradients keep mipmapping correct inside the branches
vec4 phTri( sampler2D t, vec2 ux, vec2 uy, vec2 uz, vec3 b, vec4 gx, vec4 gy, vec4 gz ) {
  vec4 c = vec4( 0.0 );
  if ( b.x > 0.0 ) c += textureGrad( t, ux, gx.xy, gx.zw ) * b.x;
  if ( b.y > 0.0 ) c += textureGrad( t, uy, gy.xy, gy.zw ) * b.y;
  if ( b.z > 0.0 ) c += textureGrad( t, uz, gz.xy, gz.zw ) * b.z;
  return c;
}
`;

function patch(shader, opts) {
  Object.assign(shader.uniforms, opts.uniforms);
  shader.vertexShader = 'varying vec3 vPhWorld, vPhNormal;\nvarying vec2 vPhUv;\n' +shader.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
  {
    vec4 phWP = vec4( transformed, 1.0 ); vec3 phON = objectNormal;
    #ifdef USE_INSTANCING
      phWP = instanceMatrix * phWP; phON = mat3( instanceMatrix ) * phON;
    #endif
    vPhUv = uv; phWP = modelMatrix * phWP; vPhWorld = phWP.xyz; vPhNormal = normalize( mat3( modelMatrix ) * phON );
  }`);
  let fs = shader.fragmentShader;
  fs = fs.replace('#include <common>', '#include <common>\n' + DECL);
  fs = fs.replace('#include <map_fragment>', `#include <map_fragment>
  vec3 phP = vPhWorld / phScale; vec3 phN = normalize( vPhNormal );
  vec3 phB = pow( abs( phN ), vec3( 4.0 ) ); phB /= ( phB.x + phB.y + phB.z );
  phB = max( phB - 0.12, 0.0 ); phB /= ( phB.x + phB.y + phB.z ); // only blend projections near 45° edges: most pixels read one
  vec2 phUvX = phP.zy, phUvY = phP.xz, phUvZ = phP.xy;
  vec4 phGX = vec4( dFdx( phUvX ), dFdy( phUvX ) ), phGY = vec4( dFdx( phUvY ), dFdy( phUvY ) ), phGZ = vec4( dFdx( phUvZ ), dFdy( phUvZ ) );
  vec4 phCol = phTri( phMap, phUvX, phUvY, phUvZ, phB, phGX, phGY, phGZ );
  // large-scale variation hides tiling: the same photo sampled ~14x larger
  float phMacro = dot( texture2D( phMap, phP.xz * 0.071 + phP.y * 0.053 + 0.37 ).rgb, vec3( 0.3333 ) );
  // painted surfaces (mono): only the photo's light/dark pattern is kept, the paint gives the colour
  vec3 phRel = mix( phCol.rgb / phAvg, vec3( dot( phCol.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) / dot( phAvg, vec3( 0.2126, 0.7152, 0.0722 ) ) ), phMono );
  phCol.rgb = mix( vec3( 1.0 ), phRel, phDetail ) * phAvg;  // detail contrast around the photo's mean colour
  phCol.rgb *= mix( 1.0, 0.72 + 0.56 * phMacro / dot( phAvg, vec3( 0.3333 ) ) * 0.5, phMacroAmt );
  diffuseColor.rgb *= phCol.rgb;`);
  fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb /= phTintRef;
  vec4 phOv = vec4( 0.0 );
  if ( phOverlayOn > 0.5 ) { phOv = texture2D( phOverlay, vPhUv ); diffuseColor.rgb = mix( diffuseColor.rgb, phOv.rgb, phOv.a ); }`);
  fs = fs.replace('#include <roughnessmap_fragment>', `
  vec4 phArmS = phTri( phArm, phUvX, phUvY, phUvZ, phB, phGX, phGY, phGZ );
  float roughnessFactor = roughness * mix( clamp( phArmS.g * phRoughMul, 0.04, 1.0 ), 0.55, phOv.a );`);
  fs = fs.replace('#include <metalnessmap_fragment>', `float metalnessFactor = metalness * mix( 1.0, phArmS.b, phMetalFromMap );`);
  fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec3 N = phN * faceDirection;
    vec3 tX = vec3( 0.0, 0.0, 1.0 ), tY = tX, tZ = tX;
    if ( phB.x > 0.0 ) tX = textureGrad( phNormal, phUvX, phGX.xy, phGX.zw ).xyz * 2.0 - 1.0;
    if ( phB.y > 0.0 ) tY = textureGrad( phNormal, phUvY, phGY.xy, phGY.zw ).xyz * 2.0 - 1.0;
    if ( phB.z > 0.0 ) tZ = textureGrad( phNormal, phUvZ, phGZ.xy, phGZ.zw ).xyz * 2.0 - 1.0;
    tX.xy *= phNormalScale; tY.xy *= phNormalScale; tZ.xy *= phNormalScale;
    // whiteout blend (Golus): reorient each projection's tangent normal around the surface normal
    tX = vec3( tX.xy + N.zy, abs( tX.z ) * N.x );
    tY = vec3( tY.xy + N.xz, abs( tY.z ) * N.y );
    tZ = vec3( tZ.xy + N.xy, abs( tZ.z ) * N.z );
    vec3 phWN = normalize( tX.zyx * phB.x + tY.xzy * phB.y + tZ.xyz * phB.z );
    phWN = normalize( mix( phWN, N, phOv.a ) );
    normal = normalize( ( viewMatrix * vec4( phWN, 0.0 ) ).xyz );
  }`);
  fs = fs.replace('#include <aomap_fragment>', `#include <aomap_fragment>
  { float phAO = mix( 1.0, phArmS.r, phAoInt * ( 1.0 - phOv.a ) ); reflectedLight.indirectDiffuse *= phAO; reflectedLight.indirectSpecular *= mix( 1.0, phAO, 0.7 ); }`);
  shader.fragmentShader = fs;
}

const WHITE = new THREE.Color(1, 1, 1);
/**
 * Turn a MeshStandardMaterial into a photo material once its PBR set has loaded.
 * opts: scale (metres per photo tile), tint (sRGB hex of the vertex colour that means "photo as is"),
 * overlay (UV-mapped RGBA texture), normalScale, roughMul, ao, macro, metalFromMap
 */
function photo(mat, key, opts = {}) {
  const tintRef = opts.tint !== undefined ? new THREE.Color(opts.tint) : WHITE.clone();
  pbrSet(key).then(set => {
    if (!set) return;
    const uniforms = {
      phMap: { value: set.map }, phNormal: { value: set.normalMap }, phArm: { value: set.arm },
      phOverlay: { value: opts.overlay || set.map }, phOverlayOn: { value: opts.overlay ? 1 : 0 },
      phScale: { value: opts.scale || 2.5 }, phNormalScale: { value: opts.normalScale ?? 1 }, phRoughMul: { value: opts.roughMul ?? 1 },
      phAoInt: { value: opts.ao ?? 1 }, phMacroAmt: { value: opts.macro ?? 0.6 }, phMetalFromMap: { value: opts.metalFromMap ? 1 : 0 },
      phTintRef: { value: new THREE.Vector3(Math.max(0.02, tintRef.r), Math.max(0.02, tintRef.g), Math.max(0.02, tintRef.b)) },
      // neutral: the photo only adds texture; its own colour is divided out so the paint (vertex colour) decides the hue
      phAvg: { value: new THREE.Vector3(...set.avg.map(v => Math.max(0.02, v))) }, phDetail: { value: opts.detail ?? 1 }, phMono: { value: opts.neutral ? 1 : 0 },
    };
    if (opts.neutral) { const a = uniforms.phAvg.value; uniforms.phTintRef.value.multiply(a); }
    mat.userData.photo = { key, uniforms };
    // the photo replaces the procedural colour / normal maps (emissive night windows stay)
    mat.map = null; mat.normalMap = null; mat.roughnessMap = null; mat.aoMap = null;
    addPatch(mat, 'photo', sh => patch(sh, { uniforms }));
  });
  return mat;
}

// world/buildings.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- mesh builder
class Mesher {
  constructor() { this.p = []; this.c = []; this.u = []; }
  v(a, col, uv) { this.p.push(a[0], a[1], a[2]); this.c.push(col.r, col.g, col.b); this.u.push(uv ? uv[0] : 0, uv ? uv[1] : 0); }
  tri(a, b, c, col, ua, ub, uc) { this.v(a, col, ua); this.v(b, col, ub); this.v(c, col, uc); }
  quad(a, b, c, d, col, uv) { this.tri(a, b, c, col, uv && uv[0], uv && uv[1], uv && uv[2]); this.tri(a, c, d, col, uv && uv[0], uv && uv[2], uv && uv[3]); }
  flatQuad(pts, y, col, s) { // pts 4x[x,z]; world uv
    const P = pts.map(q => [q[0], y, q[1]]), U = pts.map(q => [q[0] / s, q[1] / s]);
    this.quad(P[0], P[1], P[2], P[3], col, U);
  }
  disc(x, z, r, y, col, s, n = 10) { for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU; const p1 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p2 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r]; this.tri([x, y, z], [p2[0], y, p2[1]], [p1[0], y, p1[1]], col, [x / s, z / s], [p2[0] / s, p2[1] / s], [p1[0] / s, p1[1] / s]); } }
  poly(pts, y, col, s) {
    const contour = pts.map(q => new THREE.Vector2(q[0], q[1]));
    let faces; try { faces = THREE.ShapeUtils.triangulateShape(contour, []); } catch (e) { return; }
    for (const f of faces) { const a = pts[f[0]], b = pts[f[1]], c = pts[f[2]]; this.tri([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], col, [a[0] / s, a[1] / s], [b[0] / s, b[1] / s], [c[0] / s, c[1] / s]); }
  }
  // split into 320 m tiles so the renderer can frustum-cull (and shadow-cull) the parts that are off screen;
  // larger tiles mean fewer draw calls, which is what limits low-end CPUs and phones
  mesh(mat, shadow) {
    const TS = 320, buckets = new Map(), p = this.p, c = this.c, u = this.u, nt = p.length / 9;
    for (let t = 0; t < nt; t++) {
      const i = t * 9; const cx = (p[i] + p[i + 3] + p[i + 6]) / 3, cz = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
      const k = Math.floor(cx / TS) * 1000 + Math.floor(cz / TS); let bk = buckets.get(k); if (!bk) { bk = { t: [] }; buckets.set(k, bk); } bk.t.push(t);
    }
    const grp = new THREE.Group();
    for (const bk of buckets.values()) {
      const n = bk.t.length, P = new Float32Array(n * 9), Cc = new Float32Array(n * 9), U = new Float32Array(n * 6);
      bk.t.forEach((t, j) => { for (let q = 0; q < 9; q++) { P[j * 9 + q] = p[t * 9 + q]; Cc[j * 9 + q] = c[t * 9 + q]; } for (let q = 0; q < 6; q++) U[j * 6 + q] = u[t * 6 + q]; });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(Cc, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.updateMatrix(); m.receiveShadow = true; if (shadow) m.castShadow = true; grp.add(m);
    }
    return grp;
  }
}
const C = s => new THREE.Color(s);
const jitter = (c, a) => { const k = 1 + (srnd() - 0.5) * a; return new THREE.Color(clamp(c.r * k, 0, 1), clamp(c.g * k, 0, 1), clamp(c.b * k, 0, 1)); };

loadingEl.textContent = 'Asfaltando las calles…';
// ground
{
  const g = new THREE.PlaneGeometry(6000, 6000); g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 400, uv.getY(i) * 400);
  const m = new THREE.Mesh(g, photo(new THREE.MeshStandardMaterial({ color: 0xb8b08a, map: remoteTex('terrain/grasslight-big.jpg', true), roughness: 1 }), 'soil', { scale: 3.5, tint: '#ffffff', macro: 1 }));
  m.material.map.repeat.set(1, 1);
  m.receiveShadow = true; scene.add(m);
}

// world/horizon.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---- horizon: Loma del Capiro (real peak, ~2.3 km ESE) + the rest of Santa Clara around the barrio
{
  const CAP = [2214, 687];
  const hg = new THREE.PlaneGeometry(1600, 1600, 120, 120); hg.rotateX(-Math.PI / 2);
  const hp = hg.attributes.position;
  for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), z = hp.getZ(i); const r = Math.hypot(x, z * 1.35) / 520; const n = Math.sin(x * 0.02) * Math.cos(z * 0.025) * 6 + Math.sin(x * 0.07 + z * 0.05) * 2.5; hp.setY(i, Math.max(0, 95 * Math.exp(-r * r * 1.6) + n * Math.exp(-r * r) - 1)); }
  hg.computeVertexNormals();
  const hillTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#4e6b33'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { g.fillStyle = `hsl(${80 + Math.random() * 40},${30 + Math.random() * 25}%,${16 + Math.random() * 22}%)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 0, TAU); g.fill(); } }, 8);
  const hill = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: 0xffffff, map: hillTex, normalMap: normalFrom(hillTex, 4), roughness: 0.95 }));
  hill.position.set(CAP[0], 0, CAP[1]); hill.receiveShadow = true; scene.add(hill);
  // distant city blocks (low-detail) filling the ring outside the playable map
  const dummy = new THREE.Object3D(); const blk = [];
  for (let i = 0; i < 2600; i++) {
    const a = srnd() * TAU, r = 900 + srnd() * 1500; const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - CAP[0], z - CAP[1]) < 650) continue;
    if (x > BOUND.minx - 40 && x < BOUND.maxx + 40 && z > BOUND.minz - 40 && z < BOUND.maxz + 40) continue;
    blk.push([x, z, 6 + srnd() * 10, 8 + srnd() * 14, srnd() < 0.08 ? 10 + srnd() * 12 : 3.5 + srnd() * 4, srnd() * TAU]);
  }
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), blk.length);
  blk.forEach((b, i) => { dummy.position.set(b[0], 0, b[1]); dummy.rotation.set(0, b[5], 0); dummy.scale.set(b[2], b[4], b[3]); dummy.updateMatrix(); bm.setMatrixAt(i, dummy.matrix); bm.setColorAt(i, new THREE.Color(spick(PASTEL))); });
  bm.userData.noCull = true; scene.add(bm);
  // distant tree clumps
  const tg = new THREE.IcosahedronGeometry(1, 0); /* far away: 20 triangles are enough */ const tm2 = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0x3d6b2c, roughness: 0.9 }), 1800);
  let distant=0;
  for (let i = 0; i < 1800; i++) { const a = srnd() * TAU, r = 880 + srnd() * 1600; const x = Math.cos(a) * r, z = Math.sin(a) * r; const s2 = 3 + srnd() * 5; if(x>BOUND.minx-75&&x<BOUND.maxx+75&&z>BOUND.minz-75&&z<BOUND.maxz+75)continue; dummy.position.set(x, s2 * 0.8, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(s2, s2 * 0.8, s2); dummy.updateMatrix(); tm2.setMatrixAt(distant++, dummy.matrix); }
  tm2.count=distant; tm2.userData.noCull = true; scene.add(tm2);
}

const nearby = [];
// Reserve the whole footprint plus the raised kerb, including adjacent
// approaches at skewed junctions. Never reuse the caller's query buffer.
function clearStreet(x,z,radius) {
  segGrid.query(x-radius-1,z-radius-1,x+radius+1,z+radius+1,nearby);
  for (const s of nearby) {
    if (s.kind !== 'road' && s.kind !== 'rail') continue;
    if (segClosest(x,z,s.ax,s.az,s.bx,s.bz).d < s.w/2 + radius + .26) return false;
  }
  return true;
}
function kerbSpot(x,z,dx,dz,radius=.3,backOnly=false) {
  if(!inBounds(x,z))return null;
  for(let i=0;i<=16;i++) {
    for(const sign of i && !backOnly ? [-1,1] : [-1]) {
      const px=x+dx*i*sign*.75, pz=z+dz*i*sign*.75;
      if(inBounds(px,pz) && clearStreet(px,pz,radius) && !insideObstacle(px,pz)) return [px,pz];
    }
  }
  return null;
}

// Clip each edge separately. Adjacent streets can cross at shallow angles.
function curbRuns(a,dx,dz,offset,start,end) {
  const count=Math.ceil((end-start)/.5), runs=[];
  let from=null;
  for(let i=0;i<count;i++){
    const t=start+i*.5, mid=(t+Math.min(end,t+.5))/2;
    const x=a[0]+dx*mid-dz*offset, z=a[1]+dz*mid+dx*offset;
    segGrid.query(x-1,z-1,x+1,z+1,nearby);
    const blocked=nearby.some(s=>(s.kind==='road'||s.kind==='rail') &&
      segClosest(x,z,s.ax,s.az,s.bx,s.bz).d < s.w/2-.001);
    if(!blocked && from===null)from=t;
    if(blocked && from!==null){runs.push([from,t]);from=null;}
  }
  if(from!==null)runs.push([from,end]);
  return runs;
}

// ---- cumulus clouds: soft billboard clusters drifting with the trade wind
const clouds = [];
{
  const cloudTex = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const x = w * (0.2 + Math.random() * 0.6), y = h * (0.35 + Math.random() * 0.35), r = 14 + Math.random() * 26; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } }, 0);
  cloudTex.wrapS = cloudTex.wrapT = THREE.ClampToEdgeWrapping;
  for (let i = 0; i < 70; i++) {
    const m = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false, opacity: 0.9 });
    const sp = new THREE.Sprite(m); const sz = 250 + Math.random() * 350; sp.scale.set(sz, sz * 0.55, 1);
    sp.position.set(rnd(-3500, 3500), 420 + Math.random() * 260, rnd(-3500, 3500)); scene.add(sp); clouds.push(sp);
  }
}
function updateClouds(dt, day) {
  for (const c of clouds) { c.position.x += dt * 6; if (c.position.x > L.player.x + 3500) c.position.x -= 7000; const k = (0.35 + 0.65 * day) * (1.9 - L.weather.amt); c.material.color.setRGB(k, k * (0.97 + 0.03 * day), k); c.material.opacity = 0.75 + L.weather.amt * 0.25; }
}

// land areas
{
  const ms = new Mesher();
  const AC = { park: '#5f9e48', garden: '#6aa84f', grass: '#78ad55', grassland: '#89a95a', playground: '#c8b07a', pitch: '#4f9b45', parking: '#8d8a84', industrial: '#a29b8a', cemetery: '#97ad84', allotments: '#6f8f3a', farmland: '#9fae63', meadow: '#8db35e', wood: '#4b7a3a', scrub: '#7a8f4e', sports_centre: '#86a05e', school: '#c6b993', hospital: '#d1cabd' };
  for (const a of M.areas) { if (a.p.length < 3) continue; const col = jitter(C(AC[a.k] || '#999'), 0.08); const y = a.k === 'industrial' || a.k === 'school' || a.k === 'hospital' ? 0.03 : 0.05; ms.poly(a.p, y, col, 6); }
  scene.add(ms.mesh(photo(new THREE.MeshStandardMaterial({ vertexColors: true, map: texGround }), 'grass', { scale: 3, tint: '#78ad55', macro: 0.9 })));
}
// sidewalks + roads + markings
{
  const side = new Mesher(), road = new Mesher(), mark = new Mesher(), curb = new Mesher();
  const deg = new Map(); for (const r of M.roads) r.p.forEach((p, i) => { const kk = p[0] + ',' + p[1]; deg.set(kk, (deg.get(kk) || 0) + (i === 0 || i === r.p.length - 1 ? 1 : 2)); });
  const cCurb = C('#d8d3c7'), cCurbS = C('#b3ada0');
  const cSide = C('#c9c2b4'), cMark = C('#f2efe0'), cYel = C('#f0c419');
  // Close the vertical gap at the edge of each surface, down to solid ground.
  const skirt=(a,b,y,base,col)=>curb.quad([a[0],base,a[1]],[b[0],base,b[1]],[b[0],y,b[1]],[a[0],y,a[1]],col);
  function cap(p,r,y,base,col){
    const point=i=>[p[0]+r*Math.cos(i*TAU/10),p[1]+r*Math.sin(i*TAU/10)];
    for(let i=0;i<10;i++)skirt(point(i),point(i+1),y,base,col);
  }
  const RC = { secondary: '#4a4a4c', tertiary: '#555557', residential: '#5f5e5c', living_street: '#6a6762', service: '#77726a', pedestrian: '#b9a48a', unclassified: '#5f5e5c', secondary_link: '#4a4a4c', tertiary_link: '#555557', primary: '#444' };
  for (const r of M.roads) {
    const col = C(RC[r.t] || '#5c5c5c'); const hw = r.w / 2, sw = hw + (r.t === 'service' ? 0.6 : 1.7);
    for (let i = 0; i < r.p.length - 1; i++) {
      const a = r.p[i], b = r.p[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) continue;
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = -dz, nz = dx;
      if (r.t !== 'pedestrian') side.flatQuad([[a[0] + nx * sw, a[1] + nz * sw], [b[0] + nx * sw, b[1] + nz * sw], [b[0] - nx * sw, b[1] - nz * sw], [a[0] - nx * sw, a[1] - nz * sw]], 0.09, cSide, 3);
      road.flatQuad([[a[0] + nx * hw, a[1] + nz * hw], [b[0] + nx * hw, b[1] + nz * hw], [b[0] - nx * hw, b[1] - nz * hw], [a[0] - nx * hw, a[1] - nz * hw]], 0.14, col, 9);
      for(const sign of [-1,1]){
        const edge=(p,w)=>[p[0]+sign*nx*w,p[1]+sign*nz*w];
        skirt(edge(a,hw),edge(b,hw),.14,r.t==='pedestrian'?0:.09,col);
        if(r.t!=='pedestrian')skirt(edge(a,sw),edge(b,sw),.09,0,cCurbS);
      }
      if (r.t !== 'pedestrian' && r.t !== 'service') {
        const ja = (deg.get(a[0] + ',' + a[1]) || 0) > 2 ? hw + 2.2 : 0, jb = (deg.get(b[0] + ',' + b[1]) || 0) > 2 ? hw + 2.2 : 0;
        if (L - ja - jb > 0.5) for (const sd of [1, -1]) for(const [t0,t1] of curbRuns(a,dx,dz,hw*sd,ja,L-jb)){
          const o0 = hw * sd, o1 = (hw + 0.2) * sd, Y0 = 0.14, Y1 = 0.225;
          const P = (t, o, y) => [a[0] + dx * t + nx * o, y, a[1] + dz * t + nz * o];
          curb.quad(P(t0, o0, Y1), P(t1, o0, Y1), P(t1, o1, Y1), P(t0, o1, Y1), cCurb);
          curb.quad(P(t0, o0, Y0), P(t1, o0, Y0), P(t1, o0, Y1), P(t0, o0, Y1), cCurbS);
          curb.quad(P(t0,o1,.09),P(t1,o1,.09),P(t1,o1,Y1),P(t0,o1,Y1),cCurbS);
          for(const t of [t0,t1])curb.quad(P(t,o0,.09),P(t,o1,.09),P(t,o1,Y1),P(t,o0,Y1),cCurbS);
        }
      }
      if ((r.t === 'secondary' || r.t === 'tertiary') && !r.o) {
        for (let t = 2; t < L - 4; t += 7) {
          const p0 = [a[0] + dx * t, a[1] + dz * t], p1 = [a[0] + dx * (t + 3), a[1] + dz * (t + 3)];
          mark.flatQuad([[p0[0] + nx * .08, p0[1] + nz * .08], [p1[0] + nx * .08, p1[1] + nz * .08], [p1[0] - nx * .08, p1[1] - nz * .08], [p0[0] - nx * .08, p0[1] - nz * .08]], 0.143, r.t === 'secondary' ? cYel : cMark, 9);
        }
      }
    }
    for (const p of r.p) { cap(p,hw,.13,r.t==='pedestrian'?0:.08,col); if(r.t!=='pedestrian')cap(p,sw,.08,0,cCurbS); road.disc(p[0], p[1], hw, 0.13, col, 9); if (r.t !== 'pedestrian') side.disc(p[0], p[1], sw, 0.08, cSide, 3); }
  }
  // footways
  const cFoot = C('#bdb3a0');
  for (const f of M.foot) for (let i = 0; i < f.p.length - 1; i++) {
    const a = f.p[i], b = f.p[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) continue;
    const nx = -(b[1] - a[1]) / L * 1.1, nz = (b[0] - a[0]) / L * 1.1;
    side.flatQuad([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], 0.07, cFoot, 3);
  }
  // water
  // streams: muddy banks sloping down to animated, reflective water
  const water = new Mesher(), bank = new Mesher(), cW = C('#ffffff'), cBank = C('#7b6a4f'), cBank2 = C('#5e6b3a');
  for (const f of M.water) for (let i = 0; i < f.p.length - 1; i++) {
    const a = f.p[i], b = f.p[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) continue;
    const ux = -(b[1] - a[1]) / L, uz = (b[0] - a[0]) / L, ww = 2.2, bw = 4.2;
    water.flatQuad([[a[0] + ux * ww, a[1] + uz * ww], [b[0] + ux * ww, b[1] + uz * ww], [b[0] - ux * ww, b[1] - uz * ww], [a[0] - ux * ww, a[1] - uz * ww]], 0.06, cW, 6);
    for (const sd of [1, -1]) {
      const P = (p, o, y) => [p[0] + ux * o * sd, y, p[1] + uz * o * sd];
      bank.quad(P(a, ww - 0.2, 0.045), P(b, ww - 0.2, 0.045), P(b, bw, 0.045), P(a, bw, 0.045), cBank);
      bank.quad(P(a, bw, 0.044), P(b, bw, 0.044), P(b, bw + 1.2, 0.044), P(a, bw + 1.2, 0.044), cBank2);
    }
    water.disc(a[0], a[1], ww, 0.059, cW, 6);
  }
  if (water.p.length) {
    const wn = remoteTex('waternormals.jpg', false, 1);
    S.WATERMAT = new THREE.MeshStandardMaterial({ color: 0x2c4234, roughness: 0.38, metalness: 0, normalMap: wn, normalScale: new THREE.Vector2(0.45, 0.45), envMapIntensity: 0.22 });
    const wm2 = water.mesh(S.WATERMAT); const bm2 = bank.mesh(photo(new THREE.MeshStandardMaterial({ vertexColors: true, map: texGround, roughness: 1, side: THREE.DoubleSide }), 'soil', { scale: 3, tint: '#7b6a4f' }));
    scene.add(wm2, bm2);
  }
  // railways
  const cBal = C('#7d7266'), cRail = C('#3b3836'), cSleep = C('#5a4634');
  for (const f of M.rails) {
    if (f.t !== 'rail') { side.poly(f.p, 0.095, C('#b5ab98'), 3); continue; }
    for (let i = 0; i < f.p.length - 1; i++) {
      const a = f.p[i], b = f.p[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) continue;
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = -dz, nz = dx;
      const q = (o1, o2, y, col) => mark.flatQuad([[a[0] + nx * o1, a[1] + nz * o1], [b[0] + nx * o1, b[1] + nz * o1], [b[0] + nx * o2, b[1] + nz * o2], [a[0] + nx * o2, a[1] + nz * o2]], y, col, 9);
      q(1.8, -1.8, 0.16, cBal);
      for (let t = 0.4; t < L; t += 0.9) { const p = [a[0] + dx * t, a[1] + dz * t]; mark.flatQuad([[p[0] + nx * 1.2 - dx * .12, p[1] + nz * 1.2 - dz * .12], [p[0] + nx * 1.2 + dx * .12, p[1] + nz * 1.2 + dz * .12], [p[0] - nx * 1.2 + dx * .12, p[1] - nz * 1.2 + dz * .12], [p[0] - nx * 1.2 - dx * .12, p[1] - nz * 1.2 - dz * .12]], 0.19, cSleep, 9); }
      q(0.78, 0.66, 0.24, cRail); q(-0.66, -0.78, 0.24, cRail);
    }
  }
  const sm = side.mesh(photo(new THREE.MeshStandardMaterial({ vertexColors: true, map: texSidewalk, normalMap: normalFrom(texSidewalk, 4), roughness: 1 }), 'sidewalk', { scale: 2.2, tint: '#c9c2b4' }));
  S.ROADMAT = photo(new THREE.MeshStandardMaterial({ vertexColors: true, map: texAsphalt, normalMap: normalFrom(texAsphalt, 2.5), roughness: 0.95 }), 'asphalt', { scale: 3.2, neutral: true, detail: 0.85, macro: 0.5, normalScale: 0.8 });
  const rm = road.mesh(S.ROADMAT);
  rm.traverse(o => { if (o.isMesh) ssr.selects.push(o); }); // wet asphalt reflects (SSR, Ultra)
  const mm = mark.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, polygonOffset:true, polygonOffsetUnits:-1 }));
  const cm = curb.mesh(photo(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), 'sidewalk', { scale: 1.6, tint: '#d8d3c7', macro: 0.3 })); cm.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(sm, rm, mm, cm);
}

// world/streetDecals.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---- street decals: potholes, patches, manholes (instanced alpha cards on the asphalt)
{
  const dummy = new THREE.Object3D();
  const mkTex = draw => { const t = canvasTex(64, 64, draw, 0); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  const potT = mkTex((g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(25,22,20,0.95)'; g.beginPath(); for (let i = 0; i <= 20; i++) { const a = i / 20 * TAU, r = w * (0.3 + Math.random() * 0.13); g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r * 0.75); } g.fill(); g.strokeStyle = 'rgba(160,150,135,0.6)'; g.lineWidth = 1.5; g.stroke(); for (let i = 0; i < 25; i++) { g.fillStyle = `rgba(120,110,100,${Math.random() * 0.8})`; g.fillRect(w / 2 + rnd(-14, 14), h / 2 + rnd(-10, 10), 2, 2); } });
  const patchT = mkTex((g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(30,30,32,0.85)'; g.fillRect(6, 10, w - 12, h - 20); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '90,90,90'},${Math.random() * 0.3})`; g.fillRect(6 + Math.random() * (w - 12), 10 + Math.random() * (h - 20), 2, 2); } g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1.2; g.strokeRect(6, 10, w - 12, h - 20); });
  const holeT = mkTex((g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#3a3836'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, 0, TAU); g.fill(); g.strokeStyle = '#777'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(160,160,160,0.6)'; g.lineWidth = 1.5; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(w / 2 - 20, h / 2 + k * 5); g.lineTo(w / 2 + 20, h / 2 + k * 5); g.stroke(); } });
  const sets = { pot: [], patch: [], hole: [] };
  for (const r of M.roads) {
    if (r.t === 'pedestrian') continue;
    for (let i = 0; i < r.p.length - 1; i++) {
      const a = r.p[i], b = r.p[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 4) continue;
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; const ang = Math.atan2(dx, dz);
      const n = Math.floor(L / 22 * (r.t === 'residential' || r.t === 'service' ? 1.6 : 0.7));
      for (let k = 0; k < n; k++) { const t = 1.8 + srnd() * (L-3.6), o = (srnd() - 0.5) * Math.max(0,r.w - 3.6); const x = a[0] + dx * t - dz * o, z = a[1] + dz * t + dx * o; if (!inBounds(x, z)) continue; const q = srnd(); (q < 0.45 ? sets.pot : q < 0.85 ? sets.patch : sets.hole).push([x, z, ang + (q < 0.85 ? srnd() * 0.6 : 0), q < 0.45 ? 0.6 + srnd() * 1.1 : q < 0.85 ? 1.1 + srnd() * 1.35 : 0.75]); }
    }
  }
  const quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);
  for (const [key, tex, rough] of [['pot', potT, 0.6], ['patch', patchT, 0.9], ['hole', holeT, 0.5]]) {
    const list = sets[key]; if (!list.length) continue;
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: rough, metalness: key === 'hole' ? 0.5 : 0, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -1 });
    const im = new THREE.InstancedMesh(quad, mat, list.length);
    list.forEach((p, i) => { const depth=key==='patch'?p[3]*(.6+srnd()):p[3];
      dummy.position.set(p[0], .141, p[1]); dummy.rotation.set(0, p[2], 0); dummy.scale.set(p[3], 1, depth); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.receiveShadow = true; scene.add(im);
  }
}

// world/puddles.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---- puddles (only visible while the street is wet)
{
  const pts = [];
  for (const r of M.roads) { if (r.t === 'pedestrian') continue; for (let i = 0; i < r.p.length - 1; i++) { const a = r.p[i], b = r.p[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.floor(L / 30); for (let k = 0; k < n; k++) { const t = srnd() * L, o = (srnd() - 0.5) * (r.w - 1); const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; const x = a[0] + dx * t - dz * o, z = a[1] + dz * t + dx * o; if (inBounds(x, z)) pts.push([x, z, srnd() * TAU, 1 + srnd() * 2.5, 0.6 + srnd() * 0.8]); } } }
  const tex = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU, r = w * (0.36 + Math.random() * 0.13); g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.fill(); }, 0, true);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  S.PUDDLE = new THREE.MeshStandardMaterial({ color: 0x8a9298, roughness: 0.0, metalness: 0.95, envMapIntensity: 1.4, transparent: true, opacity: 0, alphaMap: tex, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const q = new THREE.PlaneGeometry(1, 1); q.rotateX(-Math.PI / 2);
  const im = new THREE.InstancedMesh(q, S.PUDDLE, pts.length); const dummy = new THREE.Object3D();
  pts.forEach((p, i) => { dummy.position.set(p[0], 0.142, p[1]); dummy.rotation.set(0, p[2], 0); dummy.scale.set(p[3] * 1.4, 1, p[3] * p[4] * 1.4); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
  im.receiveShadow = true; scene.add(im);
}

// buildings
loadingEl.textContent = 'Pintando fachadas…';
{
  const walls = new Mesher(), roofs = new Mesher(), tiles = new Mesher(), trim = new Mesher(), panel = new Mesher(), metal = new Mesher();
  // prefab concrete panel blocks (microbrigada style): ribbon windows, balcony slabs, panel joints
  const texPanel = canvasTex(128, 128, (g, w, h) => {
    noise(g, w, h, '#ffffff', 18, 2500, 2);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);            // panel joints
    g.fillStyle = '#2a3238'; g.fillRect(14, 30, 100, 50);                                     // ribbon window
    g.fillStyle = '#d9d4c8'; for (let x = 14; x <= 114; x += 25) g.fillRect(x, 30, 3, 50);    // mullions
    g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(16, 32, 96, 8);
    g.fillStyle = '#bdb6a6'; g.fillRect(6, 84, 116, 10);                                      // balcony slab
    g.fillStyle = '#5c5c5c'; for (let x = 8; x < 120; x += 6) g.fillRect(x, 94, 2, 18);        // railing
    g.fillStyle = 'rgba(60,50,40,0.18)'; for (let i = 0; i < 6; i++) g.fillRect(Math.random() * w, 94, 3, 30); // stains
  });
  // the same panel bay as a transparent overlay on top of the photographed precast concrete
  const texPanelOv = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, 0, w, 1.5); g.fillRect(0, 0, 1.5, h);       // panel joints
    g.fillStyle = '#1f262b'; g.fillRect(14, 30, 100, 50);                                       // ribbon window
    g.fillStyle = 'rgba(190,210,225,0.25)'; g.fillRect(16, 32, 96, 10);                         // sky reflection on the glass
    g.fillStyle = '#d9d4c8'; for (let x = 14; x <= 114; x += 25) g.fillRect(x, 30, 3, 50);      // mullions
    g.fillStyle = '#bdb6a6'; g.fillRect(6, 84, 116, 10); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(6, 94, 116, 2); // balcony slab
    g.fillStyle = '#4d4d4d'; for (let x = 8; x < 120; x += 5) g.fillRect(x, 96, 1.4, 16); g.fillRect(6, 96, 116, 1.6);
    for (let i = 0; i < 6; i++) { const x = Math.random() * w, gr = g.createLinearGradient(0, 96, 0, 128); gr.addColorStop(0, 'rgba(60,50,40,0.3)'); gr.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = gr; g.fillRect(x, 96, 3, 32); }
  }, 0, false, 8);
  const texMetal = canvasTex(128, 128, (g, w, h) => {
    for (let x = 0; x < w; x++) { const v = 150 + Math.sin(x / 128 * Math.PI * 32) * 45; g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(x, 0, 1, h); }
    for (let i = 0; i < 14; i++) { const x = Math.random() * w, len = 20 + Math.random() * 80, gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, 'rgba(130,60,25,0.5)'); gr.addColorStop(1, 'rgba(130,60,25,0)'); g.fillStyle = gr; g.fillRect(x, 0, 2 + Math.random() * 6, len); }
  });
  const roofFlat = C('#cfcac0'), tile = C('#94583f'), white = C('#f4f1e8'); C('#8a8070');
  const KC = { hospital: '#e8e3d6', school: '#f0d9a0', industrial: '#b7b0a2', retail: '#f6d8a8', apartments: '#dcd6c6', office: '#e5dccb', roof: '#a9a59c', church: '#f5f0dc', place_of_worship: '#f5f0dc' };
  function prism(pts, h, col, roofCol, lv, style) {
    const n = pts.length; const target = style === 'panel' ? panel : style === 'metal' ? metal : walls;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue;
      const bays = Math.max(1, Math.round(L / (style === 'metal' ? 6 : 3.6)));
      if (style === 'metal') lv = Math.max(1, Math.round(h / 4));
      target.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], col, [[0, 0], [bays, 0], [bays, lv], [0, lv]]);
      // parapet cap
      trim.quad([a[0], h, a[1]], [b[0], h, b[1]], [b[0], h + 0.45, b[1]], [a[0], h + 0.45, a[1]], white);
    }
    roofs.poly(pts, h + 0.05, roofCol, 4);
  }
  for (const b of mappedBuildings) {
    let col = b.kind && KC[b.kind] ? C(KC[b.kind]) : C(spick(PASTEL)); col = jitter(col, 0.1);
    if (b.kind === 'roof') { roofs.poly(b.pts, 3.2, C('#9c968a'), 4); continue; }
    const style = /industrial|warehouse|garages|hangar/.test(b.kind || '') ? 'metal' : (/apartments|office|school|hospital|dormitory/.test(b.kind || '') && b.levels >= 2) || b.levels >= 3 ? 'panel' : null;
    if (style === 'panel') col = jitter(C(spick(['#d8d2c4', '#cfc6b2', '#e2dccd', '#c9cfc6', '#dccbb0'])), 0.06);
    if (style === 'metal') col = jitter(C(spick(['#c8ccd0', '#b9b4aa', '#9fb3c0', '#d3c7b0'])), 0.06);
    prism(b.pts, b.h, col, jitter(roofFlat, 0.1), Math.max(1, b.levels), style);
  }
  for (const o of houses) {
    const col = jitter(C(o.color), 0.07);
    if (!o.gable) prism(o.pts, o.h, o.floors >= 3 ? jitter(C(spick(['#d8d2c4', '#cfc6b2', '#e2dccd', '#c9cfc6'])), 0.06) : col, jitter(C(spick(ROOFS)), 0.12), o.floors, o.floors >= 3 ? 'panel' : null);
    else {
      const p = o.pts, h = o.h, rh = 1.7;
      for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const bays = Math.max(1, Math.round(L / 3.6)); walls.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], col, [[0, 0], [bays, 0], [bays, 1], [0, 1]]); }
      // ridge runs along the street (p0->p1 is front edge)
      const m0 = [(p[0][0] + p[3][0]) / 2, (p[0][1] + p[3][1]) / 2], m1 = [(p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2];
      const tc = jitter(tile, 0.15);
      tiles.quad([p[0][0], h, p[0][1]], [p[1][0], h, p[1][1]], [m1[0], h + rh, m1[1]], [m0[0], h + rh, m0[1]], tc);
      tiles.quad([p[2][0], h, p[2][1]], [p[3][0], h, p[3][1]], [m0[0], h + rh, m0[1]], [m1[0], h + rh, m1[1]], tc);
      walls.tri([p[3][0], h, p[3][1]], [p[0][0], h, p[0][1]], [m0[0], h + rh, m0[1]], col, [0, 0], [0, 0], [0, 0]);
      walls.tri([p[1][0], h, p[1][1]], [p[2][0], h, p[2][1]], [m1[0], h + rh, m1[1]], col, [0, 0], [0, 0], [0, 0]);
    }
    if (o.porch) { // colonial portal: roof slab + columns facing the street
      const [dx, dz] = o.dir, [nx, nz] = o.nrm, [cx, cz] = o.c;
      const fx = cx - nx * o.dp / 2, fz = cz - nz * o.dp / 2, d = 1.6, hw = o.fw / 2 - 0.1, ph = Math.min(o.h - 0.3, 3.3);
      const q = [[fx - dx * hw, fz - dz * hw], [fx + dx * hw, fz + dz * hw], [fx + dx * hw - nx * d, fz + dz * hw - nz * d], [fx - dx * hw - nx * d, fz - dz * hw - nz * d]];
      trim.flatQuad(q, ph, white, 4); trim.flatQuad([q[1], q[0], q[3], q[2]], ph - 0.25, white, 4);
      for (let k = 0; k <= 2; k++) { const t = -hw + 0.2 + k * (2 * hw - 0.4) / 2; const px = fx + dx * t - nx * (d - 0.2), pz = fz + dz * t - nz * (d - 0.2); columnAt(trim, px, pz, ph, white); }
    }
  }
  function columnAt(ms, x, z, h, col) { const r = 0.14; const pts = [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]]; for (let i = 0; i < 4; i++) { const a = pts[i], b = pts[(i + 1) % 4]; ms.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], col); } }
  S.WALLMAT = new THREE.MeshStandardMaterial({ vertexColors: true, map: texWall, normalMap: texWallN, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.92, emissiveMap: texWallE, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0, side: THREE.DoubleSide });
  photo(S.WALLMAT, 'plaster', { scale: 2.4, overlay: texWallOverlay, normalScale: 1.1, macro: 0.25, neutral: true, detail: 0.6 });
  S.WALLMAT.roughness = 1;
  const wm = walls.mesh(S.WALLMAT, true);
  const rfm = roofs.mesh(photo(new THREE.MeshStandardMaterial({ vertexColors: true, map: texGround, side: THREE.DoubleSide }), 'roof_flat', { scale: 3, tint: '#cfcac0', macro: 0.8 }), true);
  const tlm = tiles.mesh(photo(new THREE.MeshStandardMaterial({ vertexColors: true, map: texGround, side: THREE.DoubleSide }), 'roof_tile', { scale: 2.2, tint: '#94583f', normalScale: 1.3 }), true);
  const tm = trim.mesh(photo(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'plaster', { scale: 2.4, macro: 0.2, neutral: true, detail: 0.6 }), true);
  const pm = panel.mesh(photo(new THREE.MeshStandardMaterial({ vertexColors: true, map: texPanel, normalMap: normalFrom(texPanel, 2.5), roughness: 0.85, side: THREE.DoubleSide }), 'panel', { scale: 3.2, overlay: texPanelOv, neutral: true, detail: 0.85, macro: 0.3 }), true);
  const mm2 = metal.mesh(photo(new THREE.MeshStandardMaterial({ vertexColors: true, map: texMetal, normalMap: normalFrom(texMetal, 3), roughness: 1, metalness: 0.6, side: THREE.DoubleSide }), 'metal', { scale: 2.2, tint: '#c8ccd0', metalFromMap: true }), true);
  scene.add(wm, rfm, tlm, tm, pm, mm2);
}

// world/facadeProps.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---- facade props: doors with frames and steps, split AC units, electric meters
{
  const dummy = new THREE.Object3D();
  const doorTex = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.strokeRect(5, 5, w / 2 - 7, h / 2 - 8); g.strokeRect(w / 2 + 2, 5, w / 2 - 7, h / 2 - 8); g.strokeRect(5, h / 2 + 3, w / 2 - 7, h / 2 - 8); g.strokeRect(w / 2 + 2, h / 2 + 3, w / 2 - 7, h / 2 - 8); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(w / 2 - 1, 0, 2, h); noise(g, 0, 0, 'rgba(0,0,0,0)', 0, 0); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 3 + Math.random() * 8); } g.fillStyle = '#c9a646'; g.beginPath(); g.arc(w / 2 + 6, h * 0.55, 2.5, 0, TAU); g.fill(); });
  const doorG = new THREE.BoxGeometry(1.15, 2.45, 0.07); doorG.translate(0, 1.225, 0);
  const frameG = (() => { const parts = [new THREE.BoxGeometry(0.14, 2.65, 0.12).translate(-0.645, 1.325, 0), new THREE.BoxGeometry(0.14, 2.65, 0.12).translate(0.645, 1.325, 0), new THREE.BoxGeometry(1.43, 0.16, 0.12).translate(0, 2.6, 0)]; const pos = []; for (const p of parts) { const n = p.toNonIndexed(); pos.push(...n.attributes.position.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; })();
  const stepG = new THREE.BoxGeometry(1.6, 0.22, 0.55); stepG.translate(0, 0.11, 0.27);
  const acG = new THREE.BoxGeometry(0.85, 0.32, 0.22); acG.translate(0, 0, 0.11);
  const meterG = new THREE.BoxGeometry(0.3, 0.42, 0.14); meterG.translate(0, 0, 0.07);
  const doors = [], acs = [], meters = [];
  for (const h of houses) {
    const [dx, dz] = h.dir, [nx, nz] = h.nrm, [cx, cz] = h.c;
    const fx = cx - nx * (h.dp / 2), fz = cz - nz * (h.dp / 2); const rot = Math.atan2(-nx, -nz);
    const off = (srnd() - 0.5) * Math.max(0, h.fw - 2.6);
    doors.push([fx + dx * off - nx * 0.02, fz + dz * off - nz * 0.02, rot, spick(['#5b3a22', '#6e4426', '#2f5d50', '#3d5a80', '#7a1f1f', '#e8e2d0', '#4a3b2a', '#2b4c7e'])]);
    if (srnd() < 0.18) acs.push([fx + dx * (off + (srnd() < 0.5 ? -1.6 : 1.6)) - nx * 0.01, 2.3 + srnd() * 0.5, fz + dz * (off + 1.6) - nz * 0.01, rot]);
    if (srnd() < 0.5) meters.push([fx + dx * (off + 0.95) - nx * 0.01, 1.6, fz + dz * (off + 0.95) - nz * 0.01, rot]);
  }
  const doorM = new THREE.MeshStandardMaterial({ map: doorTex, normalMap: normalFrom(doorTex, 3), roughness: 0.7 });
  const dm = new THREE.InstancedMesh(doorG, doorM, doors.length), fm = new THREE.InstancedMesh(frameG, new THREE.MeshStandardMaterial({ color: 0xefece2, roughness: 0.85 }), doors.length), sm2 = new THREE.InstancedMesh(stepG, new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.9 }), doors.length);
  doors.forEach((d, i) => { dummy.position.set(d[0], 0, d[1]); dummy.rotation.set(0, d[2], 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); dm.setMatrixAt(i, dummy.matrix); fm.setMatrixAt(i, dummy.matrix); sm2.setMatrixAt(i, dummy.matrix); dm.setColorAt(i, new THREE.Color(d[3])); });
  const am = new THREE.InstancedMesh(acG, new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.45 }), Math.max(1, acs.length));
  acs.forEach((a, i) => { dummy.position.set(a[0], a[1], a[2]); dummy.rotation.set(0, a[3], 0); dummy.updateMatrix(); am.setMatrixAt(i, dummy.matrix); });
  const mm2 = new THREE.InstancedMesh(meterG, new THREE.MeshStandardMaterial({ color: 0x8a8f8c, metalness: 0.4, roughness: 0.6 }), Math.max(1, meters.length));
  meters.forEach((a, i) => { dummy.position.set(a[0], a[1], a[2]); dummy.rotation.set(0, a[3], 0); dummy.updateMatrix(); mm2.setMatrixAt(i, dummy.matrix); });
  for (const m of [dm, fm, sm2, am, mm2]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
}

// Foliage shared by trees, bougainvillea and shrubs: alpha-tested leaf-cluster cards scattered over a few
// lobes, with normals pointing away from the plant's centre so the crown is lit like a soft volume
// (the usual game-foliage technique), plus a small opaque core so it never looks hollow.

/**
 * Leaf-cluster texture with alpha. opts: hue [min, max], sat, lit [min, max], leaves (count),
 * flowers (0..1 share of bougainvillea bracts), size (leaf length in texture px of a 128 canvas)
 */
function leafTexture(opts = {}) {
  const { hue = [86, 118], sat = [32, 60], lit = [16, 42], leaves = 140, flowers = 0, size = [5, 10], core = '#1d3814' } = opts;
  const t = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.24); cg.addColorStop(0, core); cg.addColorStop(0.8, core); cg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < leaves; i++) {
      const stem=i%13, a = stem*TAU/13 + (Math.random()-.5)*.37, r = Math.pow(Math.random(), 0.66) * w * 0.43, x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r;
      const flower = Math.random() < flowers;
      const L = size[0] + Math.random() * (size[1] - size[0]), W = L * (flower ? 0.7 : 0.32 + Math.random() * 0.12);
      const H = flower ? 312 + Math.random() * 30 : hue[0] + Math.random() * (hue[1] - hue[0]);
      const S = flower ? 70 + Math.random() * 22 : sat[0] + Math.random() * (sat[1] - sat[0]);
      const Lt = flower ? 44 + Math.random() * 18 : lit[0] + Math.random() * (lit[1] - lit[0]);
      if(i<13){
        g.strokeStyle='#4b4d25'; g.lineWidth=1.05; g.beginPath(); g.moveTo(w/2,h/2);
        g.lineTo(w/2+Math.cos(a)*w*.36,h/2+Math.sin(a)*h*.36); g.stroke();
      }
      g.save(); g.translate(x, y); g.rotate(a + (i%2?.63:-0.63)+(Math.random()-.5)*.7);
      g.fillStyle = `hsl(${H},${S}%,${Lt}%)`; g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -W * 1.6, L, 0); g.quadraticCurveTo(0, W * 1.6, -L, 0); g.fill();
      if (!flower) { g.strokeStyle = `hsla(${H},${S}%,${Lt + 14}%,0.55)`; g.lineWidth = 0.4; g.beginPath(); g.moveTo(-L * 0.9, 0); g.lineTo(L * 0.9, 0); g.stroke(); }
      g.restore();
    }
  }, 0, false, 4);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/**
 * Foliage geometry. lobes: [[x, y, z, r], ...]; opts: density (cards per r^2), squash [sx, sy, sz] applied
 * to the lobe shape, card (size factor), cores (how many of the first lobes get an opaque core), centre.
 */
function foliageGeometry(lobes, opts = {}) {
  const { density = 11, squash = [1, 0.82, 1], card = 1, cores = 3, centre = [0, 0.25, 0] } = opts;
  const P = [], N = [], U = []; const c0 = new THREE.Vector3(...centre);
  const v = new THREE.Vector3(), nrm = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const vert = (p, u, w) => { P.push(p.x, p.y, p.z); nrm.copy(p).sub(c0); nrm.y *= 0.8; nrm.normalize(); N.push(nrm.x, nrm.y, nrm.z); U.push(u, w); };
  for (const [x, y, z, r] of lobes.slice(0, cores)) {
    const ico = new THREE.IcosahedronGeometry(r * 0.62, 0), pa = ico.attributes.position;
    for (let t = 0; t < pa.count; t++) vert(new THREE.Vector3(pa.getX(t) * squash[0] + x, pa.getY(t) * squash[1] + y, pa.getZ(t) * squash[2] + z), 0.5 + (Math.random() - 0.5) * 0.12, 0.5 + (Math.random() - 0.5) * 0.12);
  }
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]], uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const [x, y, z, r] of lobes) {
    const n = Math.max(3, Math.round(r * r * density));
    for (let k = 0; k < n; k++) {
      const th = Math.random() * TAU, ph = Math.acos(2 * Math.random() - 1), rr = r * (0.7 + Math.random() * 0.3);
      const c = new THREE.Vector3(x + Math.sin(ph) * Math.cos(th) * rr * squash[0], y + Math.cos(ph) * rr * squash[1], z + Math.sin(ph) * Math.sin(th) * rr * squash[2]);
      const sz = r * (0.75 + Math.random() * 0.45) * card;
      q.setFromEuler(e.set(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU));
      const pts = corners.map(([a, b]) => v.set(a * sz * 0.5, b * sz * 0.5, 0).applyQuaternion(q).add(c).clone());
      // both windings with the same outward normals, so the card is lit the same from either side
      for (const order of [[0, 1, 2, 0, 2, 3], [0, 2, 1, 0, 3, 2]]) for (const i of order) vert(pts[i], uvs[i][0], uvs[i][1]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.computeBoundingSphere(); return geo;
}

function foliageMaterial(map, extra = {}) {
  return new THREE.MeshStandardMaterial({ color: 0xffffff, map, alphaTest: 0.45, roughness: 0.72, side: THREE.FrontSide, ...extra });
}

// world/laundry.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---- rooftop laundry lines + porch flower pots
const laundry = [];
{
  const dummy = new THREE.Object3D(); const lines = [], clothes = [], posts = [], pots = [];
  const CLOTH = ['#ffffff', '#f4f1e6', '#e63946', '#457b9d', '#f1c40f', '#2a9d8f', '#ff99c8', '#1d3557', '#90be6d', '#f4a261', '#b5179e', '#8ecae6'];
  for (const h of houses) {
    if (!h.gable && srnd() < 0.16) {
      const [dx, dz] = h.dir, [nx, nz] = h.nrm, [cx, cz] = h.c; const half = Math.min(h.fw / 2 - 0.6, 3.5); const depthOff = (srnd() - 0.2) * h.dp * 0.3;
      const ax = cx - dx * half + nx * depthOff, az = cz - dz * half + nz * depthOff, bx = cx + dx * half + nx * depthOff, bz = cz + dz * half + nz * depthOff, y = h.h + 1.7;
      posts.push([ax, h.h, az], [bx, h.h, bz]);
      for (let k = 0; k < 8; k++) { const t0 = k / 8, t1 = (k + 1) / 8, sag = t => -Math.sin(t * Math.PI) * 0.18; lines.push(lerp(ax, bx, t0), y + sag(t0), lerp(az, bz, t0), lerp(ax, bx, t1), y + sag(t1), lerp(az, bz, t1)); }
      const n = 2 + Math.floor(srnd() * 4);
      for (let k = 0; k < n; k++) { const t = (k + 0.5 + (srnd() - 0.5) * 0.4) / n; clothes.push([lerp(ax, bx, t), y - Math.sin(t * Math.PI) * 0.18, lerp(az, bz, t), Math.atan2(dx, dz), 0.45 + srnd() * 0.5, 0.5 + srnd() * 0.5, spick(CLOTH)]); }
    }
    if (h.porch && srnd() < 0.7) { const [dx, dz] = h.dir, [nx, nz] = h.nrm, [cx, cz] = h.c; const fx = cx - nx * (h.dp / 2 + 0.5), fz = cz - nz * (h.dp / 2 + 0.5); for (const sd of [-1, 1]) if (srnd() < 0.8) pots.push([fx + dx * sd * (h.fw / 2 - 0.9), fz + dz * sd * (h.fw / 2 - 0.9), 0.8 + srnd() * 0.5]); }
  }
  if (lines.length) { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a2a2a }))); }
  const postG = new THREE.CylinderGeometry(0.03, 0.03, 1.9, 5); postG.translate(0, 0.95, 0);
  const pm = new THREE.InstancedMesh(postG, new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.6, roughness: 0.5 }), Math.max(1, posts.length));
  posts.forEach((p, i) => { dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); pm.setMatrixAt(i, dummy.matrix); }); scene.add(pm);
  const clothG = new THREE.PlaneGeometry(1, 1, 2, 3); clothG.translate(0, -0.5, 0);
  const cm = new THREE.InstancedMesh(clothG, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.95 }), Math.max(1, clothes.length));
  clothes.forEach((c, i) => { dummy.position.set(c[0], c[1], c[2]); dummy.rotation.set(0, c[3] + Math.PI / 2, 0); dummy.scale.set(c[4], c[5], 1); dummy.updateMatrix(); cm.setMatrixAt(i, dummy.matrix); cm.setColorAt(i, new THREE.Color(c[6])); laundry.push({ i, c }); });
  cm.castShadow = true; cm.userData.noCull = true; scene.add(cm); laundry.mesh = cm;
  // flower pots
  const potG = new THREE.CylinderGeometry(0.22, 0.15, 0.36, 12); potG.translate(0, 0.18, 0);
  // potted plant (malanga / croton): leaf-cluster cards above the pot rim (see world/foliage.js)
  const plantG = foliageGeometry([[0, 0.62, 0, 0.32], [0.14, 0.72, 0.08, 0.22], [-0.12, 0.7, -0.1, 0.22]], { density: 16, squash: [1, 0.9, 1], cores: 1, centre: [0, 0.45, 0] });
  const potM = new THREE.InstancedMesh(potG, new THREE.MeshStandardMaterial({ color: 0xa4553a, roughness: 0.9 }), Math.max(1, pots.length));
  const plM = new THREE.InstancedMesh(plantG, foliageMaterial(leafTexture({ hue: [78, 125], lit: [18, 44], leaves: 110, size: [7, 13] })), Math.max(1, pots.length));
  pots.forEach((p, i) => { dummy.position.set(p[0], 0, p[1]); dummy.rotation.set(0, srnd() * 6, 0); dummy.scale.setScalar(p[2]); dummy.updateMatrix(); potM.setMatrixAt(i, dummy.matrix); plM.setMatrixAt(i, dummy.matrix); plM.setColorAt(i, new THREE.Color().setHSL(0.25 + srnd() * 0.1, 0.5, 0.25 + srnd() * 0.1)); });
  potM.castShadow = plM.castShadow = true; scene.add(potM, plM);
}
const _lm = new THREE.Matrix4(), _lq = new THREE.Quaternion(), _lp = new THREE.Vector3(), _ls = new THREE.Vector3(), _le = new THREE.Euler();
let laundryT = 0;
function updateLaundry(dt) {
  laundryT += dt; const m = laundry.mesh; if (!m) return; let dirty = false;
  for (const l of laundry) { const c = l.c; if (Math.abs(c[0] - L.player.x) > 90 || Math.abs(c[2] - L.player.z) > 90) continue; const sway = Math.sin(laundryT * 2.2 + l.i) * 0.25 * (1 + L.weather.amt);
    _le.set(sway, c[3] + Math.PI / 2, 0); _lq.setFromEuler(_le); _lp.set(c[0], c[1], c[2]); _ls.set(c[4], c[5], 1); _lm.compose(_lp, _lq, _ls); m.setMatrixAt(l.i, _lm); dirty = true; }
  if (dirty) m.instanceMatrix.needsUpdate = true;
}

// world/litWindows.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---- lit windows at night: a few bays per house, warm bulbs or cool tube light, glow seen through the shutter slats
{
  const wins = [];
  for (const h of houses) {
    if (srnd() < 0.45) continue;
    const [dx, dz] = h.dir, [nx, nz] = h.nrm, [cx, cz] = h.c; const bays = Math.max(1, Math.round(h.fw / 3.6));
    for (let f = 0; f < h.floors; f++) for (let b = 0; b < bays; b++) {
      if (srnd() > 0.45) continue;
      const t = (b + 0.5) / bays * h.fw - h.fw / 2; const y = f * (h.h / h.floors) + (h.h / h.floors) * 0.52;
      const x = cx - nx * (h.dp / 2 + 0.03) + dx * t, z = cz - nz * (h.dp / 2 + 0.03) + dz * t;
      wins.push([x, y, z, Math.atan2(-nx, -nz), srnd() < 0.7]);
    }
  }
  const slat = canvasTex(32, 64, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let y = 2; y < h - 2; y += 4) { g.fillStyle = `rgba(255,255,255,${0.55 + Math.random() * 0.45})`; g.fillRect(2, y, w - 4, 2); } g.fillStyle = '#fff'; g.fillRect(w / 2 - 1, 0, 2, h); }, 0, true);
  slat.wrapS = slat.wrapT = THREE.ClampToEdgeWrapping;
  // dim warm glow: the night exposure (eye adaptation) already brightens it a lot
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.6).multiplyScalar(0.28), map: slat, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const q = new THREE.PlaneGeometry(1.25, 2.05);
  S.LITWIN = new THREE.InstancedMesh(q, mat, Math.max(1, wins.length)); const dummy = new THREE.Object3D();
  const warm = new THREE.Color(1.0, 0.62, 0.28), cool = new THREE.Color(0.72, 0.85, 1.0);
  wins.forEach((w, i) => { dummy.position.set(w[0], w[1], w[2]); dummy.rotation.set(0, w[3], 0); dummy.updateMatrix(); S.LITWIN.setMatrixAt(i, dummy.matrix); S.LITWIN.setColorAt(i, (w[4] ? warm : cool).clone().multiplyScalar((0.6 + srnd() * 0.5) * 0.3)); });
  S.LITWIN.visible = false; S.LITWIN.frustumCulled = false; scene.add(S.LITWIN);
}

// world/vegetation.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---- bougainvillea climbing facades/porches + front-yard shrubs
{
  const dummy = new THREE.Object3D();
  // bougainvillea: magenta bracts among small leaves, spread flat against the wall; shrubs: round leaf clusters
  const blobG = foliageGeometry([[0, 0, 0, 1], [0.55, 0.15, 0, 0.7], [-0.5, 0.1, 0, 0.72], [0.1, 0.5, 0, 0.65]], { density: 9, squash: [1, 0.8, 0.35], cores: 2, centre: [0, 0, -0.6] });
  const shrubG = foliageGeometry([[0, 0, 0, 1], [0.5, 0.1, 0.3, 0.7], [-0.45, 0.05, -0.3, 0.7]], { density: 10, squash: [1, 0.9, 1], cores: 1, centre: [0, -0.3, 0] });
  const flowerTex = leafTexture({ flowers: 0.62, leaves: 170, size: [4, 7], core: '#3a2a2c' });
  const shrubTex = leafTexture({ hue: [80, 120], lit: [14, 36], leaves: 170, size: [3.5, 7] });
  const bougs = [], shrubs = [];
  for (const h of houses) {
    const [dx, dz] = h.dir, [nx, nz] = h.nrm, [cx, cz] = h.c; const fx = cx - nx * (h.dp / 2), fz = cz - nz * (h.dp / 2); const rot = Math.atan2(-nx, -nz);
    if (srnd() < 0.09) { const t = (srnd() < 0.5 ? -1 : 1) * (h.fw / 2 - 0.5); const n = 9 + Math.floor(srnd() * 5); for (let k = 0; k < n; k++) { const up = k / n; const spread = 0.3 + up * 1.1; bougs.push([fx + dx * (t + rnd(-spread, spread)) - nx * 0.1, Math.min(h.h, 3.6) * (0.08 + up * 0.95), fz + dz * (t + rnd(-spread, spread)) - nz * 0.1, rot, 0.42 + srnd() * 0.25]); } }
    if (srnd() < 0.12) { const n = 2 + Math.floor(srnd() * 3); for (let k = 0; k < n; k++) { const t = rnd(-h.fw / 2 + 0.6, h.fw / 2 - 0.6); const x = fx + dx * t - nx * 0.7, z = fz + dz * t - nz * 0.7; if (!nearRoad(x, z, 0.6)) shrubs.push([x, 0.45, z, rot, 0.45 + srnd() * 0.3]); } }
  }
  const bm = new THREE.InstancedMesh(blobG, foliageMaterial(flowerTex, { roughness: 0.8 }), Math.max(1, bougs.length));
  bougs.forEach((p, i) => { dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(rnd(-0.3, 0.3), p[3], rnd(-0.3, 0.3)); dummy.scale.setScalar(p[4]); dummy.updateMatrix(); bm.setMatrixAt(i, dummy.matrix); });
  const sm2 = new THREE.InstancedMesh(shrubG, foliageMaterial(shrubTex), Math.max(1, shrubs.length));
  shrubs.forEach((p, i) => { dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(0, srnd() * 6, 0); dummy.scale.set(p[4] * 1.3, p[4], p[4] * 1.1); dummy.updateMatrix(); sm2.setMatrixAt(i, dummy.matrix); });
  bm.castShadow = sm2.castShadow = true; scene.add(bm, sm2);
}

// ---- dumpsters at street corners + roadside litter
{
  const dummy = new THREE.Object3D();
  const deg = new Map(); for (const r of M.roads) r.p.forEach((p, i) => { const k = p[0] + ',' + p[1]; deg.set(k, (deg.get(k) || 0) + (i === 0 || i === r.p.length - 1 ? 1 : 2)); });
  const bins = [], litter = [];
  for (const r of M.roads) {
    if (!{ residential: 1, tertiary: 1, secondary: 1, unclassified: 1 }[r.t]) continue;
    for (let i = 0; i < r.p.length - 1; i++) {
      const a = r.p[i], b = r.p[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 8) continue;
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = -dz, nz = dx;
      if ((deg.get(a[0] + ',' + a[1]) || 0) > 2 && srnd() < 0.28) { const sd = srnd() < 0.5 ? 1 : -1, t = r.w / 2 + 4; const x = a[0] + dx * t + nx * sd * (r.w / 2 + 1.6), z = a[1] + dz * t + nz * sd * (r.w / 2 + 1.6); const spot=kerbSpot(x,z,dx,dz,1.28); if(spot) bins.push([...spot, Math.atan2(dx, dz)]); }
      const n = Math.floor(L / 9); for (let k = 0; k < n; k++) { if (srnd() > 0.5) continue; const t = srnd() * L, sd = srnd() < 0.5 ? 1 : -1, o = r.w / 2 - 0.25 - srnd() * 0.4; litter.push([a[0] + dx * t + nx * sd * o, a[1] + dz * t + nz * sd * o, srnd() * TAU, srnd()]); }
    }
  }
  // dumpster: body + lid + wheels, merged by instancing three parts
  const bodyG = new THREE.BoxGeometry(1.7, 1.1, 1.0); bodyG.translate(0, 0.7, 0);
  const lidG = new THREE.BoxGeometry(1.75, 0.08, 1.05); lidG.rotateX(-0.25); lidG.translate(0, 1.3, -0.05);
  const binCols = ['#2d6a3e', '#1f4e79', '#4a4a4a', '#2d6a3e'];
  const bm = new THREE.InstancedMesh(bodyG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.35 }), Math.max(1, bins.length));
  const lm = new THREE.InstancedMesh(lidG, new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.7 }), Math.max(1, bins.length));
  bins.forEach((p, i) => { dummy.position.set(p[0], 0, p[1]); dummy.rotation.set(0, p[2], 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); bm.setMatrixAt(i, dummy.matrix); lm.setMatrixAt(i, dummy.matrix); bm.setColorAt(i, new THREE.Color(spick(binCols))); addObstacle(mkPoly([[p[0] - 0.9, p[1] - 0.9], [p[0] + 0.9, p[1] - 0.9], [p[0] + 0.9, p[1] + 0.9], [p[0] - 0.9, p[1] + 0.9]], 1.3, { tree: true })); });
  bm.castShadow = lm.castShadow = true; scene.add(bm, lm);
  // litter: small flat scraps (paper, bags, cans) lying in the gutter
  const scrapG = new THREE.PlaneGeometry(0.25, 0.18); scrapG.rotateX(-Math.PI / 2);
  const sm = new THREE.InstancedMesh(scrapG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }), Math.max(1, litter.length));
  const scrapCols = ['#e8e4d8', '#d9d2c0', '#3a6ea5', '#c0392b', '#2b2b2b', '#f1c40f', '#ffffff'];
  litter.forEach((p, i) => { dummy.position.set(p[0], 0.17, p[1]); dummy.rotation.set(0, p[2], 0); const s2 = 0.6 + p[3]; dummy.scale.set(s2, 1, s2); dummy.updateMatrix(); sm.setMatrixAt(i, dummy.matrix); sm.setColorAt(i, new THREE.Color(spick(scrapCols))); });
  scene.add(sm);
}

// trees & lamps (instanced)
loadingEl.textContent = 'Sembrando palmas reales…';
const lampMats = [];
{
  const palms = [], leafy = [];
  for (const t of M.trees) if (inBounds(t[0], t[1]) && !insideObstacle(t[0], t[1])) (srnd() < 0.5 ? palms : leafy).push(t);
  for (const a of M.areas) {
    if (!{ park: 1, garden: 1, grass: 1, grassland: 1, wood: 1, scrub: 1, meadow: 1 }[a.k]) continue;
    const o = a.o; const area = (o.maxx - o.minx) * (o.maxz - o.minz); const n = Math.min(60, Math.floor(area / 260));
    for (let i = 0; i < n; i++) { const x = lerp(o.minx, o.maxx, srnd()), z = lerp(o.minz, o.maxz, srnd()); if (pip(o.pts, x, z) && !nearRoad(x, z, 1) && !insideObstacle(x, z)) (srnd() < 0.45 ? palms : leafy).push([x, z]); }
  }
  // occasional street trees on sidewalks / patios
  for (const h of houses) if (srnd() < 0.3) { const bx = h.c[0] + h.nrm[0] * (h.dp / 2 + 2.5), bz = h.c[1] + h.nrm[1] * (h.dp / 2 + 2.5); if (!insideObstacle(bx, bz) && !nearRoad(bx, bz, 2)) leafy.push([bx, bz]); }
  for (const h of houses) if (srnd() < 0.07) { const x = h.c[0] - h.nrm[0] * (h.dp / 2 + 0.9), z = h.c[1] - h.nrm[1] * (h.dp / 2 + 0.9); if (!nearRoad(x, z, 0.4)) (srnd() < 0.5 ? palms : leafy).push([x, z]); }
  for(const list of [palms,leafy]) for(let i=list.length-1;i>=0;i--)
    if(!clearStreet(list[i][0],list[i][1],.58))list.splice(i,1);
  const dummy = new THREE.Object3D();
  // --- royal palm (palma real): bulging grey trunk, green crownshaft, arching pinnate fronds
  const palmTrunkG = (() => { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; const r = 0.26 - t * 0.08 + Math.sin(t * Math.PI * 0.9) * 0.07; pts.push(new THREE.Vector2(r, t)); } return new THREE.LatheGeometry(pts, 14); })();
  const barkTex = canvasTex(64, 256, (g, w, h) => { noise(g, w, h, '#b9b3a8', 30, 4000, 2); g.strokeStyle = 'rgba(70,60,50,0.35)'; for (let y = 0; y < h; y += 6 + Math.random() * 6) { g.lineWidth = 0.6 + Math.random(); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + rnd(-1, 1)); g.stroke(); } });
  barkTex.repeat.set(2, 6);
  // royal palm trunk and broadleaf bark: photographed bark (CC0) projected in world space
  const trunkM = photo(new THREE.MeshStandardMaterial({ color: 0xffffff, map: barkTex, normalMap: normalFrom(barkTex, 4), roughness: 1 }), 'palm_bark', { scale: 1.1, macro: 0.2, normalScale: 1.4 });
  const shaftG = new THREE.CylinderGeometry(0.2, 0.25, 1.8, 14); shaftG.translate(0, 0.9, 0);
  const shaftM = new THREE.MeshStandardMaterial({ color: 0x5f8f3a, roughness: 0.6 });
  const frondTex = canvasTex(128, 512, (g,w,h)=>{
    g.fillStyle='#84944a'; g.beginPath(); g.moveTo(60,h); g.lineTo(64,0); g.lineTo(68,h); g.fill();
    for(let y=5;y<h-54;y+=5+Math.random()*3) for(const side of [-1,1]){
      const len=(45+Math.random()*17)*Math.pow(Math.sin(Math.PI*y/h),.56);
      const tip=y-10-len*.38;
      const grad=g.createLinearGradient(64,y,64+side*len,tip);
      grad.addColorStop(0,'#2b5027');
      grad.addColorStop(.58,['#587a32','#698940','#3e682e','#537438'][Math.floor(Math.random()*4)]);
      grad.addColorStop(1,'#93a454');
      g.fillStyle=grad; g.beginPath(); g.moveTo(64,y+4);
      g.quadraticCurveTo(64+side*len*.62,y+2,64+side*len,tip);
      g.quadraticCurveTo(64+side*len*.5,y-9,64,y-4); g.fill();
    }
  },0); frondTex.wrapS=frondTex.wrapT=THREE.ClampToEdgeWrapping;
  const frondM = new THREE.MeshStandardMaterial({ map: frondTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75 });
  function mergeGeos(list) {
    const pos = [], nor = [], uv = [];
    for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; if (!g.attributes.normal) g.computeVertexNormals(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); if (g.attributes.uv) uv.push(...g.attributes.uv.array); else for (let i = 0; i < g.attributes.position.count; i++) uv.push(0, 0); }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return out;
  }
  const crownGeo = (() => {
    const list = [];
    for(let i=0;i<19;i++){
      const f=new THREE.PlaneGeometry(1.38,1,2,7);
      const p=f.attributes.position, rise=1.28-i*.07, length=3.35+Math.random()*1.25;
      for(let j=0;j<p.count;j++){
        const t=p.getY(j)+.5,x=p.getX(j);
        p.setXYZ(j,x*(1-.28*t)+.18*Math.sin(t*3+i)*t,
          length*t*Math.sin(rise)-t*t*(1.55+i*.055)-Math.abs(x)*.52*t,
          length*t*Math.cos(rise)+.45*t*t);
      }
      f.computeVertexNormals(); f.rotateY(i * 2.39996 + Math.random() * 0.3); list.push(f);
    }
    return mergeGeos(list);
  })();
  palms.length + leafy.length;
  const trunks = new THREE.InstancedMesh(palmTrunkG, trunkM, Math.max(1, palms.length));
  const shafts = new THREE.InstancedMesh(shaftG, shaftM, Math.max(1, palms.length));
  const fronds = new THREE.InstancedMesh(crownGeo, frondM, Math.max(1, palms.length));
  // --- broadleaf trees (mango, aguacate, ceiba): forked trunk + clustered, leaf-textured canopy
  // broadleaf crown (mango, aguacate, ceiba): leaf-cluster cards over six lobes (see world/foliage.js)
  const canopyGeo = foliageGeometry([[0, 0, 0, 1.7], [1.1, -0.2, 0.3, 1.2], [-1, -0.1, -0.4, 1.25], [0.2, 0.5, 1.0, 1.1], [-0.3, 0.6, -0.9, 1.1], [0.1, 0.9, 0.1, 1.0]]);
  const crownM = foliageMaterial(leafTexture({leaves:210,size:[4,8],hue:[78,112],lit:[20,48]}),{alphaTest:.32});
  const crowns = new THREE.InstancedMesh(canopyGeo, crownM, Math.max(1, leafy.length));
  const btrunkG = (()=>{
    const pieces=[];
    function limb(a,b,r,tip){
      const axis=b.clone().sub(a);
      const part=new THREE.CylinderGeometry(tip,r,axis.length(),7,1,true);
      part.translate(0,axis.length()/2,0);
      part.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize()));
      part.translate(a.x,a.y,a.z); pieces.push(part);
    }
    const v=(...args)=>new THREE.Vector3(...args);
    limb(v(0,0,0),v(.055,.52,0),.235,.145);
    limb(v(.055,.48,0),v(-0.12,1.32,.08),.15,.048);
    for(let i=0;i<6;i++){
      const a=i*2.4, h=.49+i*.084;
      const end=v(.48*Math.cos(a),h+.34,.48*Math.sin(a));
      limb(v(.05-(h-.49)*.2,h,0),end,.106,.064);
      for(const d of [-0.47,.47])limb(end,v(.94*Math.cos(a+d),h+.64,.94*Math.sin(a+d)),.066,.018);
      limb(v(.32*Math.cos(a),0,.32*Math.sin(a)),v(0,.15,0),.105,.075);
    }
    return mergeGeos(pieces);
  })();
  const btrunks = new THREE.InstancedMesh(btrunkG, photo(new THREE.MeshStandardMaterial({ color: 0x6b5a48, map: barkTex, roughness: 1 }), 'bark', { scale: 0.9, tint: '#6b5a48', macro: 0.2, normalScale: 1.4 }), Math.max(1, leafy.length));
  palms.forEach((p, i) => {
    const h = 10 + srnd() * 7, lean = (srnd() - 0.5) * 0.06;
    dummy.position.set(p[0], 0, p[1]); dummy.rotation.set(lean, srnd() * TAU, lean * 0.7); dummy.scale.set(1, h, 1); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.add(new THREE.Vector3(0,h-.06,0).applyQuaternion(dummy.quaternion)); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); shafts.setMatrixAt(i, dummy.matrix);
    dummy.position.add(new THREE.Vector3(0,1.73,0).applyQuaternion(dummy.quaternion)); dummy.rotation.y = srnd() * TAU; const fs = 0.9 + srnd() * 0.25; dummy.scale.set(fs, fs, fs); dummy.updateMatrix(); fronds.setMatrixAt(i, dummy.matrix);
    addObstacle(mkPoly([[p[0] - .35, p[1] - .35], [p[0] + .35, p[1] - .35], [p[0] + .35, p[1] + .35], [p[0] - .35, p[1] + .35]], h, { tree: true }));
  });
  leafy.forEach((p, i) => {
    const h = 2.2 + srnd() * 1.8, s = 1.0 + srnd() * 1.1;
    dummy.position.set(p[0], 0, p[1]); dummy.rotation.set(0, srnd() * TAU, 0); dummy.scale.set(1 + s * 0.3, h, 1 + s * 0.3); dummy.updateMatrix(); btrunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p[0], h + 1.04 * s, p[1]); dummy.rotation.set(srnd() * 0.3, srnd() * TAU, srnd() * 0.3); dummy.scale.set(s * (1.14+.24*Math.cos(i)), s*(.97+.19*Math.sin(i)), s * 1.13); dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix);
    crowns.setColorAt(i, new THREE.Color().setHSL(0.19 + srnd() * 0.12, 0.28, 0.72 + srnd() * 0.23));
    addObstacle(mkPoly([[p[0] - .4, p[1] - .4], [p[0] + .4, p[1] - .4], [p[0] + .4, p[1] + .4], [p[0] - .4, p[1] + .4]], h, { tree: true }));
  });
  for (const m of [trunks, shafts, fronds, crowns, btrunks]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
  // --- grass clumps in parks, gardens and lawns (crossed alpha cards)
  const grassTex = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const x = Math.random() * w, hh = h * (0.4 + Math.random() * 0.6); g.strokeStyle = `hsl(${70 + Math.random() * 40},${40 + Math.random() * 25}%,${20 + Math.random() * 25}%)`; g.lineWidth = 1 + Math.random(); g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + rnd(-4, 4), h - hh / 2, x + rnd(-8, 8), h - hh); g.stroke(); } }, 0);
  grassTex.wrapS = grassTex.wrapT = THREE.ClampToEdgeWrapping;
  const gq = []; for (let i = 0; i < 3; i++) { const q = new THREE.PlaneGeometry(0.9, 0.55); q.translate(0, 0.27, 0); q.rotateY(i * Math.PI / 3); gq.push(q); }
  const grassG = mergeGeos(gq);
  const grassPts = [];
  for (const a2 of M.areas) { if (!{ park: 1, garden: 1, grass: 1, grassland: 1, meadow: 1, playground: 1 }[a2.k]) continue; const o = a2.o; const n = Math.min(1500, Math.floor((o.maxx - o.minx) * (o.maxz - o.minz) / 6)); for (let i = 0; i < n; i++) { const x = lerp(o.minx, o.maxx, srnd()), z = lerp(o.minz, o.maxz, srnd()); if (pip(o.pts, x, z) && !nearRoad(x, z, 0.5) && !insideObstacle(x, z)) grassPts.push([x, z]); } }
  if (grassPts.length) {
    const gm = new THREE.InstancedMesh(grassG, new THREE.MeshStandardMaterial({ map: grassTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), grassPts.length);
    grassPts.forEach((p, i) => { const sc2 = 0.7 + srnd() * 0.9; dummy.position.set(p[0], 0.05, p[1]); dummy.rotation.set(0, srnd() * TAU, 0); dummy.scale.set(sc2, sc2, sc2); dummy.updateMatrix(); gm.setMatrixAt(i, dummy.matrix); });
    gm.receiveShadow = true; scene.add(gm);
  }
  // street lamps on main roads
  const lamps = [];
  for (const r of M.roads) {
    if (!{ secondary: 1, tertiary: 1 }[r.t]) continue;
    let acc = srnd() * 30;
    for (let i = 0; i < r.p.length - 1; i++) {
      const a = r.p[i], b = r.p[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) continue;
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
      while (acc < L) { const x = a[0] + dx * acc - dz * (r.w / 2 + 1.2), z = a[1] + dz * acc + dx * (r.w / 2 + 1.2); const spot=kerbSpot(x,z,dx,dz,.22); if(spot) lamps.push([...spot,Math.atan2(dx,dz)]); acc += 32; }
      acc -= L;
    }
  }
  const poleG = new THREE.CylinderGeometry(0.08, 0.11, 7, 5); poleG.translate(0, 3.5, 0);
  const headG = new THREE.BoxGeometry(0.35, 0.18, 1.1); headG.translate(0, 7, -0.45);
  const poles = new THREE.InstancedMesh(poleG, new THREE.MeshStandardMaterial({ color: 0x55585a }), lamps.length);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, emissive: 0x000000 }); lampMats.push(lampMat);
  const heads = new THREE.InstancedMesh(headG, lampMat, lamps.length);
  lamps.forEach((l, i) => { dummy.position.set(l[0], 0, l[1]); dummy.rotation.set(0, l[2] + Math.PI / 2, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); poles.setMatrixAt(i, dummy.matrix); heads.setMatrixAt(i, dummy.matrix); });
  poles.castShadow = true; scene.add(poles, heads);
  for (const l of lamps) LAMP_POS.push([l[0] + Math.sin(l[2] + Math.PI / 2) * -0.45 * 0, l[1], l[2]]);
}

// rooftop water tanks (tanques) + utility poles with sagging wires
{
  const dummy = new THREE.Object3D();
  const tanks = [];
  for (const h of houses) if (!h.gable && srnd() < 0.55) tanks.push([h.c[0] + h.nrm[0] * (h.dp * 0.2), h.c[1] + h.nrm[1] * (h.dp * 0.2), h.h, srnd()]);
  for (const b of mappedBuildings) if (b.kind !== 'roof' && srnd() < 0.35 && (b.maxx - b.minx) < 40) tanks.push([b.cx, b.cz, b.h, srnd()]);
  const tankG = new THREE.CylinderGeometry(0.7, 0.7, 1.4, 10); tankG.translate(0, 0.75, 0);
  const tm = new THREE.InstancedMesh(tankG, new THREE.MeshStandardMaterial({ color: 0xffffff }), tanks.length);
  const tcol = [new THREE.Color('#1c1c1c'), new THREE.Color('#2c4f8a'), new THREE.Color('#bdb7aa'), new THREE.Color('#1c1c1c')];
  tanks.forEach((t, i) => { const big = t[3] > 0.75; dummy.position.set(t[0], t[2] + (big ? 0.6 : 0), t[1]); dummy.rotation.set(0, 0, 0); dummy.scale.set(big ? 1.3 : 1, 1, big ? 1.3 : 1); dummy.updateMatrix(); tm.setMatrixAt(i, dummy.matrix); tm.setColorAt(i, tcol[Math.floor(t[3] * 4)]); });
  tm.castShadow = true; scene.add(tm);
  // poles
  const poles = [], wire = [];
  for (const r of M.roads) {
    if (!{ residential: 1, tertiary: 1, living_street: 1, unclassified: 1 }[r.t]) continue;
    let acc = srnd() * 28, prev = null;
    for (let i = 0; i < r.p.length - 1; i++) {
      const a = r.p[i], b = r.p[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) continue;
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
      while (acc < L) {
        const rawX = a[0] + dx * acc + dz * (r.w / 2 + 0.6), rawZ = a[1] + dz * acc - dx * (r.w / 2 + 0.6);
        const spot = kerbSpot(rawX,rawZ,dx,dz);
        if (spot) { const [x,z]=spot; poles.push([x, z, Math.atan2(dx, dz)]); if (prev && Math.hypot(prev[0] - x, prev[1] - z) < 45) for (const o of [-0.5, 0, 0.5]) { const ox = Math.cos(Math.atan2(dx, dz)) * o, oz = -Math.sin(Math.atan2(dx, dz)) * o; for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6; const sag = t => 7.6 - Math.sin(t * Math.PI) * 0.9; wire.push(lerp(prev[0], x, t0) + ox, sag(t0), lerp(prev[1], z, t0) + oz, lerp(prev[0], x, t1) + ox, sag(t1), lerp(prev[1], z, t1) + oz); } } prev = [x, z]; addObstacle(mkPoly([[x - .2, z - .2], [x + .2, z - .2], [x + .2, z + .2], [x - .2, z + .2]], 8, { tree: true })); }
        acc += 26 + srnd() * 6;
      }
      acc -= L;
    }
  }
  const poleG = new THREE.CylinderGeometry(0.11, 0.15, 8, 5); poleG.translate(0, 4, 0);
  const armG = new THREE.BoxGeometry(1.4, 0.1, 0.1); armG.translate(0, 7.6, 0);
  const pm = new THREE.InstancedMesh(poleG, new THREE.MeshStandardMaterial({ color: 0x8b7d6b }), poles.length);
  const am = new THREE.InstancedMesh(armG, new THREE.MeshStandardMaterial({ color: 0x5a5046 }), poles.length);
  poles.forEach((p, i) => { dummy.position.set(p[0], 0, p[1]); dummy.rotation.set(0, p[2], 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); pm.setMatrixAt(i, dummy.matrix); am.setMatrixAt(i, dummy.matrix); });
  pm.castShadow = true; scene.add(pm, am);
  poles.forEach((p, i) => { if (i % 3 === 0) LAMP_POS.push([p[0], p[1], p[2]]); });
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x1a1a1a })));
}

// world/labels.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// POI labels
const poiLabels = [];
function textSprite(text, color = '#fff', bg = 'rgba(0,0,0,0.55)') {
  const c = document.createElement('canvas'); const g = c.getContext('2d'); g.font = 'bold 34px Roboto Condensed, Arial';
  const w = Math.min(1000, Math.ceil(g.measureText(text).width) + 30); c.width = w; c.height = 50;
  g.font = 'bold 34px Roboto Condensed, Arial'; g.fillStyle = bg; g.fillRect(0, 0, w, 50); g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, 15, 27);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true }));
  s.scale.set(w / 50 * 1.1, 1.1, 1); return s;
}
for (const p of M.pois) {
  if (!inBounds(p.p[0], p.p[1]) || ['bench', 'stop', 'crossing', 'level_crossing', 'neighbourhood', 'suburb', 'atm', 'telephone', ''].includes(p.k) && !p.n.startsWith('Hostal')) continue;
  if (['neighbourhood', 'suburb'].includes(p.k)) continue;
  const s = textSprite(p.n, '#ffe58a'); s.position.set(p.p[0], 4.2, p.p[1]); s.visible = false; scene.add(s); poiLabels.push(s);
}

const bldLabels = [];
for (const b of mappedBuildings) {
  if (!b.name || !inBounds(b.cx, b.cz) || (b.maxx - b.minx) * (b.maxz - b.minz) < 120) continue;
  const s = textSprite(b.name.length > 60 ? b.name.slice(0, 58) + '…' : b.name, '#ffffff', 'rgba(20,40,90,0.75)');
  s.scale.multiplyScalar(1.8); s.position.set(b.cx, b.h + 3, b.cz); s.visible = false; scene.add(s); bldLabels.push(s);
}

// "Baking" of articulated models (people, vehicles) into a handful of draw calls.
//
// A person is ~50 small meshes and a car ~100: one draw call each, which is what limits the frame
// rate on modest CPUs and on phones. bakeRigid() merges all the meshes of a model that share a
// material into ONE SkinnedMesh, using rigid skinning: every original mesh becomes a bone (each
// vertex weighs 1 on the mesh it came from). The original objects stay in the hierarchy, invisible
// to the cameras (layers off), so all existing animation code (legs, arms, blinking lids, wheels,
// steering) keeps moving them exactly as before and the merged mesh follows.

// Plain materials (no textures, not transparent, not emissive, not "physical") are also merged
// across colours: the colour moves into the vertices and one shared material is used.
const sharedPlain = new Map();
function plainKey(m) {
  if (!m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.map || m.transparent || m.alphaTest > 0 || m.vertexColors) return null;
  if (m.emissive && (m.emissive.r || m.emissive.g || m.emissive.b) || m.emissiveMap || m.roughnessMap || m.metalnessMap || m.aoMap) return null;
  return ['plain', m.roughness.toFixed(2), m.metalness.toFixed(2), m.envMapIntensity.toFixed(2), m.side, m.flatShading ? 1 : 0, m.normalMap ? m.normalMap.uuid : '-', m.normalScale.x.toFixed(2)].join('|');
}
function sharedMaterial(key, src) {
  let m = sharedPlain.get(key);
  if (!m) { // a fresh material (a clone would carry the source's shader patches and defines)
    m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: src.roughness, metalness: src.metalness, envMapIntensity: src.envMapIntensity, side: src.side, flatShading: src.flatShading, normalMap: src.normalMap, normalScale: src.normalScale.clone() });
    m.name = 'baked:' + key; sharedPlain.set(key, m);
  }
  return m;
}

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _rootInv = new THREE.Matrix4();

/**
 * Merge the meshes under `root` into skinned meshes, one per material group.
 * opts.exclude: objects whose subtree stays untouched (dynamic materials, attachments, other models)
 * opts.groupOf(mesh): optional extra key to split groups (e.g. 'face' pieces that a LOD switch hides)
 * opts.margin: extra bounding radius for animated parts (metres)
 * opts.rigid: the parts never move relative to the root, so a plain merged Mesh is enough (no skinning)
 * opts.extraBones: meshes that animate on their own (e.g. a torso that leans, eyelids that blink).
 *   Bones are the groups of the hierarchy (the joints) plus these; every other piece rides on its
 *   nearest bone and is removed from the scene graph (fewer nodes = less CPU per frame).
 * opts.allBones: every piece is its own bone (models whose meshes are animated directly)
 * Returns { meshes: SkinnedMesh[], byGroup: Map(extraKey -> SkinnedMesh[]) }.
 */
// Bake every small prop group of the scene (stalls, porches, bus stops, monuments, trains, birds...).
// skip: top-level objects to leave alone; exclude: meshes that must stay separate (e.g. deforming flags).
function bakeSceneProps(scene, skip, exclude, animated = new Set()) {
  const box = new THREE.Box3(), sph = new THREE.Sphere(); let groups = 0, before = 0, after = 0; const rigidRoots = [];
  for (const o of [...scene.children]) {
    if (!o.isGroup || skip.has(o)) continue;
    let n = 0; o.traverse(m => { if (m.isMesh && !m.isSkinnedMesh && !m.userData.bakedInto && m.visible) n++; }); if (n < 4) continue;
    box.setFromObject(o); if (box.isEmpty()) continue; box.getBoundingSphere(sph); if (sph.radius > 30) continue; // merged world tiles stay as they are
    // static props become plain merged meshes; only groups with moving parts need skinning
    const anim = animated.has(o);
    const r = bakeRigid(o, { exclude, margin: 0.3, rigid: !anim, allBones: anim }); groups++; before += n; after += r.meshes.length;
    if (!anim) rigidRoots.push(o);
  }
  return { groups, before, after, rigidRoots };
}

function bakeRigid(root, opts = {}) {
  const exclude = opts.exclude || new Set(), groupOf = opts.groupOf || (() => ''), margin = opts.margin ?? 0.5;
  root.updateMatrixWorld(true);
  _rootInv.copy(root.matrixWorld).invert();
  const pieces = [], joints = new Set(opts.extraBones || []);
  (function walk(o) {
    if (exclude.has(o) || o.visible === false) return;
    if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !o.userData.bakedInto && o.material && !Array.isArray(o.material) && o.geometry.attributes.position) pieces.push(o);
    else if (o !== root && !o.isMesh && !o.isLight && !o.isCamera) joints.add(o);
    for (const c of o.children) walk(c);
  })(root);
  if (!pieces.length) return { meshes: [], byGroup: new Map() };
  const rigid = !!opts.rigid;
  if (opts.allBones) for (const p of pieces) joints.add(p);
  const boneOf = p => { for (let n = p; n && n !== root; n = n.parent) if (joints.has(n)) return n; return root; };
  const pieceBone = new Map(pieces.map(p => [p, rigid ? root : boneOf(p)]));
  const bones = [...new Set(pieceBone.values())], boneIndex = new Map(bones.map((b, i) => [b, i]));
  const groups = new Map();
  for (const p of pieces) {
    const extra = groupOf(p) || '';
    const pk = plainKey(p.material);
    const key = extra + '#' + (pk || p.material.uuid);
    let g = groups.get(key);
    if (!g) { g = { extra, material: pk ? sharedMaterial(pk, p.material) : p.material, plain: !!pk, items: [], cast: false }; groups.set(key, g); }
    g.items.push(p); if (p.castShadow) g.cast = true;
  }

  const skeleton = rigid ? null : new THREE.Skeleton(bones); // any Object3D works as a bone: only matrixWorld is used
  const meshes = [], byGroup = new Map();
  for (const g of groups.values()) {
    let nv = 0, ni = 0;
    for (const p of g.items) { const geo = p.geometry; nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3);
    const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    for (const p of g.items) {
      const geo = p.geometry, pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv, n = pa.count;
      _m.multiplyMatrices(_rootInv, p.matrixWorld); _n.getNormalMatrix(_m);
      const c = p.material.color || new THREE.Color(1, 1, 1), bi = boneIndex.get(pieceBone.get(p));
      for (let i = 0; i < n; i++) {
        _v.fromBufferAttribute(pa, i).applyMatrix4(_m); pos[(vo + i) * 3] = _v.x; pos[(vo + i) * 3 + 1] = _v.y; pos[(vo + i) * 3 + 2] = _v.z;
        if (na) { _v.fromBufferAttribute(na, i).applyMatrix3(_n).normalize(); nor[(vo + i) * 3] = _v.x; nor[(vo + i) * 3 + 1] = _v.y; nor[(vo + i) * 3 + 2] = _v.z; }
        if (ua) { uv[(vo + i) * 2] = ua.getX(i); uv[(vo + i) * 2 + 1] = ua.getY(i); }
        col[(vo + i) * 3] = c.r; col[(vo + i) * 3 + 1] = c.g; col[(vo + i) * 3 + 2] = c.b;
        si[(vo + i) * 4] = bi; sw[(vo + i) * 4] = 1;
      }
      if (geo.index) { const ia = geo.index.array; for (let k = 0; k < ia.length; k++) idx[io + k] = ia[k] + vo; io += ia.length; }
      else { for (let k = 0; k < n; k++) idx[io + k] = vo + k; io += n; }
      vo += n;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (g.plain) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!rigid) { geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
    const sm = rigid ? new THREE.Mesh(geo, g.material) : new THREE.SkinnedMesh(geo, g.material);
    sm.castShadow = g.cast; sm.receiveShadow = true; sm.userData.baked = true;
    root.add(sm); sm.updateMatrixWorld(true);
    if (!rigid) {
      sm.bind(skeleton, sm.matrixWorld);
      // the pose changes (walking, wheels), so the bounds are the bind-pose bounds plus a margin
      sm.boundingSphere = geo.boundingSphere.clone(); sm.boundingSphere.radius += margin;
    }
    meshes.push(sm);
    if (!byGroup.has(g.extra)) byGroup.set(g.extra, []); byGroup.get(g.extra).push(sm);
  }
  // pieces that are bones keep animating but are no longer drawn; all other pieces leave the scene graph
  // (anything still attached under them, e.g. an excluded light or a hidden weapon, moves up a level)
  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    if (pieceBone.get(p) === p) { p.layers.disableAll(); p.castShadow = false; p.userData.bakedInto = true; continue; }
    const parent = p.parent; if (!parent) continue;
    for (const c of [...p.children]) parent.attach(c);
    parent.remove(p); p.userData.bakedInto = true;
  }
  return { meshes, byGroup, skeleton };
}

// entities/person.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- characters
const matCache = new Map();
const lam = (hex, em) => { const k = hex + '|' + (em || ''); let m = matCache.get(k); if (!m) { m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, metalness: 0 }); if (em) m.emissive = new THREE.Color(em); matCache.set(k, m); } return m; };
const paintCache = new Map();
const carPaint = (hex, aged) => { const key = hex + (aged ? '|a' : ''); let m = paintCache.get(key); if (!m) {
  m = aged ? new THREE.MeshPhysicalMaterial({ color: hex, map: rustTex(), roughnessMap: rustTex(true), metalness: 0.25, roughness: 1, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.8 })
           : new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.15, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.1 });
  paintCache.set(key, m); } return m; };
let _rust = null, _rustR = null;
function rustTex(rough) {
  if (!_rust) {
    const draw = (g, w, h, isR) => { g.fillStyle = isR ? '#6a6a6a' : '#ffffff'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { g.fillStyle = isR ? `rgba(255,255,255,${Math.random() * 0.25})` : `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      for (let i = 0; i < 14; i++) { const x = Math.random() * w, y = h * (0.55 + Math.random() * 0.45), r = 3 + Math.random() * 12; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, isR ? 'rgba(255,255,255,1)' : 'rgba(120,58,25,0.95)'); gr.addColorStop(1, isR ? 'rgba(255,255,255,0)' : 'rgba(120,58,25,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
      for (let i = 0; i < 6; i++) { g.strokeStyle = isR ? 'rgba(255,255,255,0.5)' : 'rgba(60,40,25,0.35)'; g.lineWidth = 1; g.beginPath(); const x = Math.random() * w; g.moveTo(x, h * 0.6); g.lineTo(x + rnd(-6, 6), h); g.stroke(); } };
    _rust = canvasTex(128, 128, (g, w, h) => draw(g, w, h, false)); _rust.repeat.set(0.35, 0.6);
    _rustR = canvasTex(128, 128, (g, w, h) => draw(g, w, h, true), 0, true); _rustR.repeat.set(0.35, 0.6);
  }
  return rough ? _rustR : _rust;
}
const GLASS = new THREE.MeshPhysicalMaterial({ color: 0x1a2a30, metalness: 0.1, roughness: 0.02, ior: 1.52, specularIntensity: 1, clearcoat: 1, envMapIntensity: 1.6, transparent: true, opacity: 0.38, depthWrite: false });
const CHROME = new THREE.MeshStandardMaterial({ color: 0xe8ecef, metalness: 1, roughness: 0.12, envMapIntensity: 1.5 });
const TIRE = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 });
new THREE.BoxGeometry(0.5, 0.62, 0.28); new THREE.BoxGeometry(0.27, 0.3, 0.27); new THREE.BoxGeometry(0.29, 0.09, 0.29);
const G_LEG = new THREE.BoxGeometry(0.19, 0.86, 0.21); G_LEG.translate(0, -0.43, 0);
const G_ARM = new THREE.BoxGeometry(0.14, 0.62, 0.16); G_ARM.translate(0, -0.31, 0);
const G_GUN = new THREE.BoxGeometry(0.07, 0.12, 0.32);
new THREE.BoxGeometry(0.3, 0.45, 0.12);
const G_BAT = new THREE.CylinderGeometry(0.035, 0.06, 0.85, 6);
new THREE.CylinderGeometry(0.22, 0.36, 0.55, 8);
const SKIN = ['#5a3a22', '#7b4f2c', '#a06b42', '#c58c5c', '#e2b48a', '#f1cfaa', '#3e2716'];
const SHIRT = ['#ffffff', '#e63946', '#457b9d', '#f1c40f', '#2a9d8f', '#e76f51', '#8e44ad', '#f4a261', '#264653', '#ff99c8', '#a8dadc', '#90be6d'];
const PANTS = ['#1d3557', '#2b2d42', '#6c584c', '#3a5a40', '#14213d', '#5e503f', '#8d99ae', '#1b1b1b'];
// ---- anatomical humans: lathed torso/pelvis, tapered limbs, modelled head
const lathe = (pts, seg = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const limb = (r0, r1, len, seg = 12) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg, 1); g.translate(0, -len / 2, 0); return g; };
const ell = (x, y, z, seg = 16) => { const g = new THREE.SphereGeometry(1, seg, Math.max(8, seg * 0.75)); g.scale(x, y, z); return g; };
const HG = {
  torsoM: (() => { const g = lathe([[0.12, 0], [0.135, 0.08], [0.15, 0.22], [0.172, 0.36], [0.175, 0.43], [0.15, 0.49], [0.075, 0.53], [0.0, 0.54]]); g.scale(1, 1, 0.66); return g; })(),
  torsoF: (() => { const g = lathe([[0.11, 0], [0.105, 0.1], [0.125, 0.22], [0.155, 0.32], [0.15, 0.42], [0.135, 0.48], [0.07, 0.52], [0.0, 0.53]]); g.scale(1, 1, 0.7); return g; })(),
  pelvisM: (() => { const g = lathe([[0.0, -0.02], [0.1, 0], [0.145, 0.06], [0.15, 0.13], [0.125, 0.2]]); g.scale(1, 1, 0.7); return g; })(),
  pelvisF: (() => { const g = lathe([[0.0, -0.02], [0.11, 0], [0.165, 0.07], [0.165, 0.13], [0.115, 0.2]]); g.scale(1, 1, 0.72); return g; })(),
  neck: limb(0.045, 0.05, 0.12), head: ell(0.098, 0.122, 0.112, 24), jaw: ell(0.08, 0.06, 0.085, 16),
  nose: (() => { const g = new THREE.ConeGeometry(0.016, 0.045, 8); g.rotateX(Math.PI / 2); return g; })(),
  eye: ell(0.013, 0.009, 0.006, 10), brow: new THREE.BoxGeometry(0.035, 0.007, 0.01), ear: ell(0.012, 0.028, 0.018, 10), lips: ell(0.026, 0.008, 0.01, 10),
  hairShort: (() => { const g = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52); g.scale(0.104, 0.13, 0.118); g.rotateX(-0.25); return g; })(),
  hairLong: (() => { const g = lathe([[0.0, 0], [0.09, 0.02], [0.105, 0.2], [0.09, 0.32], [0.0, 0.34]], 16); g.scale(1, 1, 0.55); return g; })(),
  thigh: limb(0.088, 0.064, 0.46), knee: ell(0.062, 0.062, 0.062, 10), calf: limb(0.062, 0.043, 0.42), shoe: ell(0.052, 0.04, 0.125, 12),
  upper: limb(0.054, 0.045, 0.29), elbow: ell(0.044, 0.044, 0.044, 10), fore: limb(0.042, 0.032, 0.26), hand: ell(0.034, 0.05, 0.022, 10),
  sleeve: limb(0.062, 0.056, 0.15),
  sclera: ell(0.016, 0.011, 0.008, 12), iris: ell(0.0075, 0.0075, 0.003, 10), pupil: ell(0.0035, 0.0035, 0.002, 8), lid: ell(0.018, 0.006, 0.01, 10), cheek: ell(0.07, 0.03, 0.05, 12),
  afro: ell(0.135, 0.13, 0.135, 18), hairShave: (() => { const g = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5); g.scale(0.1, 0.125, 0.114); g.rotateX(-0.25); return g; })(),
  hairRing: (() => { const g = new THREE.TorusGeometry(0.095, 0.022, 6, 18, Math.PI * 1.3); g.rotateX(Math.PI / 2); g.rotateY(Math.PI * 0.35); return g; })(),
  ponytail: limb(0.035, 0.015, 0.22), bun: ell(0.05, 0.045, 0.05, 12), braid: limb(0.012, 0.009, 0.28),
  beard: (() => { const g = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55); g.scale(0.085, 0.07, 0.085); return g; })(), mustache: ell(0.035, 0.009, 0.012, 10),
  strawHat: (() => { const g = new THREE.CylinderGeometry(0.085, 0.1, 0.09, 16); return g; })(), strawBrim: new THREE.CylinderGeometry(0.2, 0.2, 0.012, 20), earring: ell(0.008, 0.012, 0.008, 6), skirt: (() => { const g = lathe([[0.15, 0], [0.2, -0.22], [0.25, -0.46]], 20); return g; })(),
  cap: (() => { const g = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(0.108, 0.075, 0.12); return g; })(), visor: (() => { const g = new THREE.CylinderGeometry(0.085, 0.085, 0.01, 16, 1, false, -Math.PI / 2, Math.PI); g.scale(1, 1, 1.1); return g; })(),
};
const EYE_WHITE = new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.25 });
const GOLD = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.25 });
const skinMat = hex => { const k = 'skin' + hex; let m = matCache.get(k); if (!m) { m = new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.52, clearcoat: 0.1, clearcoatRoughness: 0.55, sheen: 0.55, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xd9785a), specularIntensity: 0.6 }); matCache.set(k, m); } return m; };
let _weaveN = null;
const weaveN = () => { if (!_weaveN) { const t = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { g.fillStyle = y % 4 ? '#9a9a9a' : '#6a6a6a'; g.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 2) { g.fillStyle = x % 4 ? 'rgba(160,160,160,0.5)' : 'rgba(90,90,90,0.5)'; g.fillRect(x, 0, 1, h); } }, 0, true); _weaveN = normalFrom(t, 1.5); _weaveN.repeat.set(6, 6); } return _weaveN; };
const clothMat = hex => { const k = 'cloth' + hex; let m = matCache.get(k); if (!m) { m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, normalMap: weaveN(), normalScale: new THREE.Vector2(0.6, 0.6) }); matCache.set(k, m); } return m; };
// patterned fabrics (lathe UVs wrap around the torso: u = around, v = up)
const patCache = new Map();
function patternMat(kind, base) {
  const key = kind + base; let m = patCache.get(key); if (m) return m;
  const t = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (kind === 'guayabera') { // vertical pleats (alforzas) front and back, two chest + two lower pockets, buttons
      for (const cx of [w * 0.22, w * 0.28, w * 0.72, w * 0.78, w * 0.47, w * 0.53]) { g.fillStyle = 'rgba(0,0,0,0.13)'; g.fillRect(cx, 0, 1.2, h); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(cx + 1.2, 0, 1, h); }
      g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1; for (const [x, y] of [[w * 0.12, h * 0.55], [w * 0.33, h * 0.55], [w * 0.12, h * 0.12], [w * 0.33, h * 0.12]]) g.strokeRect(x, y, w * 0.11, h * 0.2);
      g.fillStyle = 'rgba(120,110,95,0.6)'; for (let y = 8; y < h; y += 16) { g.beginPath(); g.arc(w * 0.25, y, 1.6, 0, TAU); g.fill(); }
    } else if (kind === 'stripes') { for (let x = 0; x < w; x += 10) { g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(x, 0, 4, h); } }
    else if (kind === 'plaid') { for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x, 0, 6, h); g.fillRect(0, x, w, 6); } for (let x = 8; x < w; x += 16) { g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x, 0, 1, h); g.fillRect(0, x, w, 1); } }
    else if (kind === 'floral') { for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h, r = 4 + Math.random() * 5; g.fillStyle = pick(['#ffd166', '#ef476f', '#ffffff', '#06d6a0', '#f78c6b']); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.5, 0, TAU); g.fill(); } g.fillStyle = '#3a2a10'; g.beginPath(); g.arc(x, y, r * 0.3, 0, TAU); g.fill(); } }
  }, 0);
  t.repeat.set(kind === 'guayabera' ? 1 : 2, kind === 'guayabera' ? 1 : 2);
  m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, normalMap: weaveN(), normalScale: new THREE.Vector2(0.5, 0.5) }); patCache.set(key, m); return m;
}
function mk(geo, mat, parent, x = 0, y = 0, z = 0, shadow) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (shadow) m.castShadow = true; parent.add(m); return m; }
function makePerson(o = {}) {
  const g = new THREE.Group();
  const fem = o.fem !== undefined ? o.fem : Math.random() < 0.48;
  const skin = skinMat(o.skin || pick(SKIN)), shirt = clothMat(o.shirt || pick(SHIRT)), pants = clothMat(o.pants || pick(PANTS));
  const hairCol = o.old ? '#d6d4cc' : (o.hair || pick(['#120c08', '#1e140d', '#2b1a10', '#3d2b1f', '#5a3a22', '#0b0b0b']));
  const hairMat = clothMat(hairCol), shoeMat = new THREE.MeshStandardMaterial({ color: pick(['#1a1a1a', '#3b2a1e', '#e8e8e8', '#20304a']), roughness: 0.5 });
  const sc = fem ? 0.94 : 1; g.scale.setScalar(sc * (0.95 + Math.random() * 0.1));
  // body
  const pelvis = mk(fem ? HG.pelvisF : HG.pelvisM, pants, g, 0, 0.86, 0, true);
  const pat = o.pattern || (o.shirt ? null : (Math.random() < 0.32 ? pick(['stripes', 'plaid', 'floral', 'stripes']) : null));
  const torsoMat = o.pattern === 'guayabera' ? patternMat('guayabera', o.shirt || '#f5f2ea') : pat ? patternMat(pat, pick(SHIRT)) : shirt;
  const torso = mk(fem ? HG.torsoF : HG.torsoM, torsoMat, g, 0, 0.99, 0, true);
  if (o.old) torso.rotation.x = 0.16;
  mk(HG.neck, skin, g, 0, 1.6, 0.0);
  const head = new THREE.Group(); head.position.set(0, 1.66, 0.01); g.add(head);
  mk(HG.head, skin, head, 0, 0.0, 0, true); mk(HG.jaw, skin, head, 0, -0.06, 0.018);
  mk(HG.nose, skin, head, 0, -0.01, 0.112);
  const eyeM = clothMat('#1b120c'), browM = hairMat;
  const irisM = clothMat(pick(['#3b2414', '#2a1a0e', '#4a3420', '#2f4a2a', '#2b3f57'])); const lids = [];
  for (const sd of [-1, 1]) {
    mk(HG.sclera, EYE_WHITE, head, sd * 0.036, 0.018, 0.1); mk(HG.iris, irisM, head, sd * 0.036, 0.018, 0.111); mk(HG.pupil, eyeM, head, sd * 0.036, 0.018, 0.1145);
    const lid = mk(HG.lid, skin, head, sd * 0.036, 0.028, 0.104); lids.push(lid);
    const br = mk(HG.brow, browM, head, sd * 0.037, 0.045, 0.108); br.rotation.z = -sd * 0.12; mk(HG.ear, skin, head, sd * 0.098, 0.0, -5e-3);
  }
  mk(HG.cheek, skin, head, 0, -0.035, 0.07);
  mk(HG.lips, clothMat(fem ? '#8a3b3b' : '#6b3d33'), head, 0, -0.058, 0.098);
  const style = o.style || (fem ? pick(['long', 'long', 'ponytail', 'bun', 'afro', 'braids', 'short']) : (o.old && Math.random() < 0.35 ? 'bald' : pick(['fade', 'fade', 'short', 'afro', 'short', 'shaved'])));
  const hair = mk(style === 'afro' ? HG.afro : style === 'shaved' || style === 'fade' ? HG.hairShave : HG.hairShort, hairMat, head, 0, style === 'afro' ? 0.03 : 0.012, -6e-3);
  if (style === 'bald') { hair.visible = false; mk(HG.hairRing, hairMat, head, 0, -5e-3, -0.03); }
  if (!o.cap) {
    if (style === 'long') { const hl = mk(HG.hairLong, hairMat, head, 0, -0.28, -0.05); hl.rotation.x = 0.08; }
    if (style === 'ponytail') { const pt = mk(HG.ponytail, hairMat, head, 0, -0.02, -0.15); pt.rotation.x = 0.5; }
    if (style === 'bun') mk(HG.bun, hairMat, head, 0, 0.1, -0.08);
    if (style === 'braids') for (let k = -2; k <= 2; k++) { const b2 = mk(HG.braid, hairMat, head, k * 0.04, -0.17, -0.09); b2.rotation.x = 0.12; }
  }
  if (!fem && !o.old && Math.random() < 0.35) { const beard = Math.random() < 0.5; if (beard) mk(HG.beard, hairMat, head, 0, -0.035, 0.02); else mk(HG.mustache, hairMat, head, 0, -0.04, 0.108); }
  if (o.old && !fem && Math.random() < 0.4 && !o.cap) { mk(HG.strawHat, clothMat('#d9c48a'), head, 0, 0.09, 0); mk(HG.strawBrim, clothMat('#cdb87d'), head, 0, 0.06, 0); hair.visible = false; }
  if (fem && Math.random() < 0.5) for (const sd of [-1, 1]) mk(HG.earring, GOLD, head, sd * 0.1, -0.035, 0.0);
  if (o.cap) { mk(HG.cap, clothMat(o.cap), head, 0, 0.055, -5e-3); mk(HG.visor, clothMat(o.cap), head, 0, 0.06, 0.06); hair.visible = false; }
  if (fem && Math.random() < 0.55) mk(HG.skirt, clothMat(pick(SHIRT)), g, 0, 1.02, 0);
  // legs (pivot at hip)
  const legs = [], arms = [], elbows = [], ankles = [];
  for (const sd of [-1, 1]) {
    const lp = new THREE.Group(); lp.position.set(0.085 * sd, 0.93, 0); g.add(lp);
    mk(HG.thigh, pants, lp, 0, 0, 0, true); mk(HG.knee, pants, lp, 0, -0.46, 0); const kn = new THREE.Group(); kn.position.y = -0.46; lp.add(kn);
    mk(HG.calf, pants, kn, 0, 0, 0, true); const an = new THREE.Group(); an.position.y = -0.43; kn.add(an); mk(HG.shoe, shoeMat, an, 0, -5e-3, 0.055, true); ankles.push(an);
    legs.push(lp);
    // arms (pivot at shoulder)
    const ap = new THREE.Group(); ap.position.set((fem ? 0.17 : 0.195) * sd, 1.45, 0); ap.rotation.z = sd * 0.06; g.add(ap);
    mk(HG.upper, o.sleeve ? shirt : skin, ap, 0, 0, 0, true); mk(HG.sleeve, shirt, ap, 0, 0.01, 0);
    mk(HG.elbow, o.sleeve ? shirt : skin, ap, 0, -0.29, 0);
    const el = new THREE.Group(); el.position.y = -0.29; el.rotation.x = -0.18; ap.add(el); elbows.push(el);
    mk(HG.fore, skin, el, 0, 0, 0, true); mk(HG.hand, skin, el, 0, -0.29, 0.005);
    arms.push(ap);
  }
  const gun = new THREE.Mesh(G_GUN, lam('#222')); gun.position.set(0, -0.6, 0.12); gun.visible = false; arms[1].add(gun);
  const bat = new THREE.Mesh(G_BAT, lam('#a0703c')); bat.position.set(0, -0.62, 0.35); bat.rotation.x = Math.PI / 2; bat.visible = false; arms[1].add(bat);
  // level of detail: small face / hand pieces are only drawn up close (each piece is one draw call)
  const DETAIL = new Set([HG.sclera, HG.iris, HG.pupil, HG.lid, HG.brow, HG.ear, HG.cheek, HG.earring, HG.mustache, HG.eye]);
  const details = []; g.traverse(o => { if (o.isMesh && DETAIL.has(o.geometry)) details.push(o); });
  // merge the ~50 pieces into a few skinned meshes (body + face groups); the pieces stay as animated bones
  const detailSet = new Set(details);
  const baked = bakeRigid(g, { groupOf: m => detailSet.has(m) ? 'face' : '', margin: 0.8, extraBones: [torso, pelvis, ...lids] });
  const faceMeshes = baked.byGroup.get('face') || [];
  return { g, legs, arms, elbows, ankles, lids, gun, bat, torso, pelvis, head, details, faceMeshes, lod: 0, phase: Math.random() * 6, fem, blink: Math.random() * 4, look: 0, lookT: Math.random() * 5, t: Math.random() * 10 };
}
// show / hide the close-up pieces of a person (0 = full detail, 1 = no face details)
function setPersonLod(p, lod) {
  if (p.lod === lod || !p.details) return; p.lod = lod;
  for (const m of p.faceMeshes || p.details) m.visible = lod === 0;
}
function animPerson(p, speed, dt) {
  p.phase += dt * (1.5 + speed * 1.9); /* stride cadence: ~1.2 cycles/s walking briskly, ~2.3 sprinting */ p.t = (p.t || 0) + dt; const sw = Math.min(1, speed / 2.5) * 0.7, run = Math.min(1, Math.max(0, (speed - 3) / 3));
  const s = Math.sin(p.phase) * sw;
  p.legs[0].rotation.x = s; p.legs[1].rotation.x = -s; p.arms[0].rotation.x = -s * (0.9 + run * 0.5);
  if (p.legs[0].children[2]) { p.legs[0].children[2].rotation.x = Math.max(0, -Math.cos(p.phase - 0.3)) * sw * (1.3 + run); p.legs[1].children[2].rotation.x = Math.max(0, Math.cos(p.phase - 0.3)) * sw * (1.3 + run); }
  if (!p.aiming) p.arms[1].rotation.x = s * (0.9 + run * 0.5);
  if (p.ankles) for (let i = 0; i < 2; i++) { const hip = p.legs[i].rotation.x, knee = p.legs[i].children[2] ? p.legs[i].children[2].rotation.x : 0; p.ankles[i].rotation.x = -(hip + knee) + Math.max(0, hip) * 0.5; }
  // elbows bend more on the forward swing and when running
  if (p.elbows) { p.elbows[0].rotation.x = -0.18 - Math.max(0, s) * 0.6 - run * 0.9; if (!p.aiming) p.elbows[1].rotation.x = -0.18 - Math.max(0, -s) * 0.6 - run * 0.9; }
  // shoulders counter-rotate against hips; slight forward lean when running
  if (p.torso && !p.torso.userData.lean0) p.torso.userData.lean0 = p.torso.rotation.x || 0.0001;
  if (p.torso) { p.torso.rotation.y = -s * 0.18; p.torso.rotation.x = p.torso.userData.lean0 + run * 0.18; }
  if (p.pelvis) p.pelvis.rotation.y = s * 0.12;
  // breathing (idle) and head bob (walking)
  const breath = Math.sin(p.t * 1.6) * 0.012 * (1 - sw);
  if (p.torso) p.torso.scale.set(1 + breath, 1, 1 + breath * 1.5);
  if (p.head) p.head.position.y = 1.66 + Math.abs(Math.cos(p.phase)) * sw * 0.025 + breath * 0.4;
  // blinking
  if (p.lids) { p.blink -= dt; const closed = p.blink < 0.12; for (const l of p.lids) l.scale.y = closed ? 2.4 : 1; if (p.blink < 0) p.blink = 2 + Math.random() * 4; }
  // idle: glance around now and then
  if (p.head) { if (speed < 0.3) { p.lookT -= dt; if (p.lookT < 0) { p.lookT = 1.5 + Math.random() * 4; p.look = (Math.random() - 0.5) * 1.3; } } else p.look = 0; p.head.rotation.y += (p.look - p.head.rotation.y) * Math.min(1, dt * 3); }
}

// entities/vehicleModels.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- vehicles
const CAR_TYPES = {
  almendron: { name: 'Almendrón Chevrolet \'55', l: 5.2, w: 2.0, bh: 0.72, ch: 0.62, cl: 2.4, cz: -0.25, max: 27, acc: 7, colors: ['#d7263d', '#1b998b', '#f4d35e', '#2e86ab', '#f18f01', '#c5d86d', '#ffffff', '#8e44ad', '#e07a5f', '#3d5a80', '#ff7eb6', '#76c893'] },
  lada: { name: 'Lada 2107', l: 4.2, w: 1.72, bh: 0.7, ch: 0.72, cl: 2.15, cz: -0.15, max: 31, acc: 8.5, colors: ['#e9e4d8', '#b8c4bb', '#7a9e7e', '#c94c4c', '#355c7d', '#d9b26f', '#6b6b6b', '#a3b18a'] },
  moskvich: { name: 'Moskvich 412', l: 4.15, w: 1.6, bh: 0.72, ch: 0.68, cl: 2.0, cz: -0.1, max: 28, acc: 7.5, colors: ['#ff9f1c', '#2ec4b6', '#e71d36', '#7d8597', '#5c946e'] },
  police: { name: 'Patrulla PNR', l: 4.3, w: 1.75, bh: 0.72, ch: 0.72, cl: 2.15, cz: -0.15, max: 37, acc: 11, colors: ['#ffffff'] },
  moto: { name: 'Moto MZ', l: 2.1, w: 0.8, bh: 0.35, ch: 0, cl: 0, cz: 0, max: 30, acc: 10, colors: ['#b5121b', '#1b1b1b', '#2a6f97', '#e0a800', '#4f772d'] },
  bicitaxi: { name: 'Bicitaxi', l: 2.9, w: 1.3, bh: 0.3, ch: 0, cl: 0, cz: 0, max: 7, acc: 2.5, colors: ['#e63946', '#f1c40f', '#2a9d8f', '#ff8fab', '#3a86ff'] },
  ambulancia: { name: 'Ambulancia', l: 5.4, w: 2.0, bh: 0.9, ch: 0, cl: 0, cz: 0, max: 30, acc: 8, colors: ['#ffffff'] },
  guagua: { name: 'Guagua Yutong', l: 11, w: 2.5, bh: 2.6, ch: 0, cl: 0, cz: 0, max: 18, acc: 4, colors: ['#1f5fa8', '#e0e0e0'] },
};
const G_WHEEL = new THREE.CylinderGeometry(0.37, 0.37, 0.26, 12); G_WHEEL.rotateZ(Math.PI / 2);
const G_LAMP = new THREE.CylinderGeometry(0.12, 0.12, 0.06, 20); G_LAMP.rotateX(Math.PI / 2);
const G_LAMPRING = new THREE.TorusGeometry(0.125, 0.025, 8, 24);
const G_BEAM = (() => { const g = new THREE.ConeGeometry(1.6, 9, 16, 1, true); g.translate(0, -4.5, 0); g.rotateX(-Math.PI / 2); const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const z = g.attributes.position.getZ(i); const k = Math.max(0, 1 - z / 9); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k * k; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; })();
const BEAM_MAT = new THREE.MeshBasicMaterial({ color: 0xffe9b0, vertexColors: true, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: true });
const TAIL_ON = new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false });
const BOX = new THREE.BoxGeometry(1, 1, 1);
function box$1(g, mat, sx, sy, sz, x, y, z, shadow) { const m = new THREE.Mesh(BOX, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); if (shadow) m.castShadow = true; g.add(m); return m; }
function makeCarMesh(type, color) {
  const aged = (type === 'almendron' || type === 'moskvich' || type === 'lada') && Math.random() < 0.45;
  const T = CAR_TYPES[type], g = new THREE.Group(), body = carPaint(color, aged), glass = GLASS, chrome = CHROME, black = TIRE;
  const by = 0.38 + T.bh / 2;
  let rider = null, carDriver = null;
  if (type === 'moto' || type === 'bicitaxi') {
    const mk2 = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
    const tube = (r, len) => new THREE.CylinderGeometry(r, r, len, 10);
    if (type === 'moto') {
      // fuel tank (stretched ellipsoid), seat, side covers, engine, exhaust, fork, handlebar, fenders
      mk2(new THREE.SphereGeometry(1, 20, 12).scale(0.17, 0.13, 0.32), body, 0, 1.0, 0.22);
      mk2(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.15, 0.08, 0.38), lam('#151515'), 0, 0.98, -0.32);
      for (const sd of [-1, 1]) mk2(new THREE.BoxGeometry(0.04, 0.22, 0.4), body, sd * 0.13, 0.78, -0.2);
      mk2(new THREE.BoxGeometry(0.26, 0.3, 0.38), lam('#6d6d6d'), 0, 0.58, 0.12);
      mk2(tube(0.035, 0.95), CHROME, 0.16, 0.42, -0.35, Math.PI / 2 - 0.1, 0, 0);
      mk2(tube(0.045, 0.32), CHROME, 0.16, 0.45, -0.85, Math.PI / 2, 0, 0);
      for (const sd of [-1, 1]) mk2(tube(0.025, 0.75), CHROME, sd * 0.08, 0.72, 0.78, -0.35, 0, 0);
      mk2(tube(0.018, 0.72), CHROME, 0, 1.12, 0.62, 0, 0, Math.PI / 2);
      mk2(new THREE.CylinderGeometry(0.09, 0.07, 0.08, 14).rotateX(Math.PI / 2), CHROME, 0, 1.0, 0.72);
      mk2(new THREE.TorusGeometry(0.4, 0.04, 6, 16, Math.PI), body, 0, 0.37, 0.7, 0, Math.PI / 2, 0);
      mk2(new THREE.TorusGeometry(0.4, 0.04, 6, 16, Math.PI), body, 0, 0.37, -0.7, 0, Math.PI / 2, 0);
      mk2(tube(0.03, 0.6), lam('#222'), 0, 0.62, -0.42, Math.PI / 2 - 0.5, 0, 0);
    } else {
      // tricycle frame, passenger bench with backrest, curved canvas canopy on two hoops, front fork and handlebar
      mk2(new THREE.BoxGeometry(1.25, 0.1, 1.15), body, 0, 0.58, -0.72);
      mk2(new THREE.BoxGeometry(1.15, 0.16, 0.5), lam('#7a1f1f'), 0, 0.72, -0.72);
      mk2(new THREE.BoxGeometry(1.15, 0.55, 0.08), lam('#7a1f1f'), 0, 1.0, -1.02, -0.15);
      const hoop = new THREE.TorusGeometry(0.62, 0.025, 6, 20, Math.PI);
      for (const z of [-1.15, -0.25]) mk2(hoop, CHROME, 0, 1.2, z);
      const can = new THREE.CylinderGeometry(0.66, 0.66, 0.95, 20, 1, true, -Math.PI / 2, Math.PI); can.rotateX(-Math.PI / 2);
      mk2(can, new THREE.MeshStandardMaterial({ color: body.color, roughness: 0.9, side: THREE.DoubleSide }), 0, 1.2, -0.7);
      mk2(tube(0.035, 1.5), CHROME, 0, 0.62, 0.35, Math.PI / 2, 0, 0);
      mk2(tube(0.03, 0.8), CHROME, 0, 0.82, 1.15, -0.3, 0, 0);
      mk2(tube(0.018, 0.6), CHROME, 0, 1.22, 1.08, 0, 0, Math.PI / 2);
      mk2(new THREE.BoxGeometry(0.22, 0.07, 0.3), lam('#111'), 0, 1.0, 0.5);
      mk2(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12).rotateZ(Math.PI / 2), lam('#555'), 0, 0.42, 0.65);
    }
    const p = makePerson(); p.g.position.set(0, type === 'moto' ? 0.15 : 0.1, type === 'moto' ? -0.15 : 0.5); p.legs[0].rotation.x = p.legs[1].rotation.x = -1.2; p.arms[0].rotation.x = p.arms[1].rotation.x = -1; g.add(p.g); rider = p;
  } else if (type === 'guagua') {
    const BG = busGeo();
    const bb = new THREE.Mesh(BG.body, carPaint('#f2f2ee')); bb.castShadow = true; bb.receiveShadow = true; g.add(bb);
    const stripe = new THREE.Mesh(BG.stripe, body); g.add(stripe);
    const win = new THREE.Mesh(BG.windows, glass); g.add(win);
    const ws = new THREE.Mesh(BG.windshield, glass); g.add(ws);
    for (const pz of [-3.6, -1.6, 0.4, 2.4]) for (const sd of [-1, 1]) box$1(g, lam('#1a1a1a'), 0.03, 1.0, 0.08, sd * (T.w / 2 + 0.02), 2.3, pz);
    box$1(g, lam('#d9d9d4'), 1.6, 0.35, 2.2, 0, 3.22, -1.2, true);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.28), new THREE.MeshBasicMaterial({ map: routeSignTex() })); box$1(g, lam('#111'), 1.9, 0.38, 0.12, 0, 3.17, T.l / 2 - 0.62); sign.position.set(0, 3.17, T.l / 2 - 0.55); g.add(sign);
    box$1(g, lam('#111'), 0.9, 1.9, 0.05, T.w / 2 + 0.02, 1.45, 3.6); // front door
    box$1(g, chrome, T.w + 0.1, 0.25, 0.2, 0, 0.55, T.l / 2 + 0.05); box$1(g, chrome, T.w + 0.1, 0.25, 0.2, 0, 0.55, -T.l / 2 - 0.05);
    for (const sd of [-1, 1]) box$1(g, lam('#111'), 0.08, 0.35, 0.25, sd * (T.w / 2 + 0.06), 2.6, T.l / 2 - 0.3);
  } else {
    const P = carGeo(type);
    const bm = new THREE.Mesh(P.body, body); bm.castShadow = true; bm.receiveShadow = true; g.add(bm);
    const gm = new THREE.Mesh(P.cabin, glass); g.add(gm);
    const roofMat = type === 'police' ? carPaint('#ffffff') : (type === 'almendron' && Math.random() < 0.5 ? carPaint('#f3f0e6') : body);
    const rm = new THREE.Mesh(P.roof, roofMat); rm.castShadow = true; g.add(rm);
    for (const pl of P.pillars) { const m = new THREE.Mesh(pl, roofMat); g.add(m); }
    // bumpers, grille, trim
    const bw = T.w + 0.08;
    box$1(g, chrome, bw, 0.14, 0.16, 0, 0.42, T.l / 2 + 0.04); box$1(g, chrome, bw, 0.14, 0.16, 0, 0.42, -T.l / 2 - 0.04);
    box$1(g, type === 'almendron' ? chrome : lam('#202020'), T.w * 0.62, 0.2, 0.05, 0, 0.62, T.l / 2 + 0.03);
    if (type === 'almendron') { for (const sd of [-1, 1]) box$1(g, chrome, 0.03, 0.04, T.l * 0.7, sd * (T.w / 2 + 0.06), 0.7, -0.1); }
    if (type === 'police') { for (const sd of [-1, 1]) box$1(g, lam('#1f4e9c'), 0.02, 0.2, T.l * 0.72, sd * (T.w / 2 + 0.06), 0.62, 0); }
    if (type === 'ambulancia') {
      for (const sd of [-1, 1]) { box$1(g, lam('#c8102e'), 0.02, 0.28, T.l * 0.86, sd * (T.w / 2 + 0.07), 1.0, -0.05); const cr = crossTex(); const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshBasicMaterial({ map: cr, transparent: true })); pl.position.set(sd * (T.w / 2 + 0.08), 1.75, -1.2); pl.rotation.y = sd * Math.PI / 2; g.add(pl); }
      const cr2 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: crossTex(), transparent: true })); cr2.rotation.x = -Math.PI / 2; cr2.position.set(0, 2.52, -1); g.add(cr2);
      box$1(g, lam('#e8e8e8'), 1.7, 0.08, 0.5, 0, 2.5, -2.4); box$1(g, lam('#333'), 0.06, 1.6, 0.02, 0, 1.4, -T.l / 2 - 0.03);
    }
    // mirrors
    for (const sd of [-1, 1]) box$1(g, chrome, 0.16, 0.08, 0.06, sd * (T.w / 2 + 0.1), P.belt + 0.08, P.mirrorZ);
    // interior: dashboard, steering wheel, front bench + rear bench (seen through the tinted glass)
    const seatM = lam(pick(['#5a2a20', '#3b3b3b', '#7a5c3a', '#c8b89a']));
    const PP = PROFILES[type]; const fz = PP.cabin[0][0] - 0.25, rz = (PP.cabin[3][0] + fz) / 2 - 0.1, iy = PP.belt - 0.1;
    box$1(g, lam('#1e1e1e'), T.w * 0.82, 0.18, 0.4, 0, iy + 0.05, fz);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 16), lam('#151515')); wheel.position.set(0.38, iy + 0.22, fz - 0.28); wheel.rotation.x = -0.6; g.add(wheel);
    box$1(g, seatM, T.w * 0.78, 0.16, 0.5, 0, iy - 0.18, fz - 0.75); box$1(g, seatM, T.w * 0.78, 0.55, 0.12, 0, iy + 0.12, fz - 1.02);
    if (type !== 'ambulancia') { box$1(g, seatM, T.w * 0.78, 0.16, 0.5, 0, iy - 0.18, rz - 0.2); box$1(g, seatM, T.w * 0.78, 0.55, 0.12, 0, iy + 0.12, rz - 0.47); }
    { const d = makePerson({ fem: Math.random() < 0.3 }); d.g.position.set(0.38, iy - 0.95, fz - 0.78); d.legs[0].rotation.x = d.legs[1].rotation.x = -1.45; d.arms[0].rotation.x = d.arms[1].rotation.x = -1.1; d.g.visible = false; g.add(d.g); carDriver = d; }
  }
  const head = lam('#fff8d0', '#000000'), tail = lam('#a01010', '#200000');
  const hl = []; if (rider) { hl.push(box$1(g, head, 0.18, 0.18, 0.06, 0, 1.05, T.l / 2 - 0.2)); } else if (PROFILES[type]) { for (const s of [-1, 1]) { const lamp = new THREE.Mesh(G_LAMP, head); lamp.position.set(s * (T.w / 2 - 0.28), 0.74, T.l / 2 + 0.02); g.add(lamp); hl.push(lamp); const ring = new THREE.Mesh(G_LAMPRING, CHROME); ring.position.copy(lamp.position); g.add(ring); box$1(g, tail, 0.22, type === 'almendron' ? 0.3 : 0.16, 0.05, s * (T.w / 2 - 0.25), type === 'almendron' ? 0.9 : 0.72, -T.l / 2 - 0.03); } } else for (const s of [-1, 1]) { hl.push(box$1(g, head, 0.32, 0.18, 0.06, s * (T.w / 2 - 0.3), by, T.l / 2 + 0.02)); box$1(g, tail, 0.3, 0.16, 0.06, s * (T.w / 2 - 0.3), by + 0.05, -T.l / 2 - 0.02); }
  let bar = null;
  if (type === 'ambulancia') { const ry = 2.5, rz = 0.75; box$1(g, lam('#222'), 1.4, 0.06, 0.3, 0, ry - 0.02, rz); bar = [box$1(g, lam('#ff2020', '#550000'), 0.6, 0.15, 0.26, -0.33, ry + 0.06, rz), box$1(g, lam('#ff2020', '#550000'), 0.6, 0.15, 0.26, 0.33, ry + 0.06, rz)]; }
  if (type === 'police') { const ry = carGeo('police').roofY + 0.06, rz = -0.55; box$1(g, lam('#222'), 1.1, 0.06, 0.3, 0, ry - 0.04, rz); bar = [box$1(g, lam('#ff2020', '#550000'), 0.5, 0.13, 0.26, -0.27, ry + 0.04, rz), box$1(g, lam('#2050ff', '#000055'), 0.5, 0.13, 0.26, 0.27, ry + 0.04, rz)]; }
  const wheels = [], front = [];
  const wz = T.l / 2 - (type === 'guagua' ? 1.8 : 0.85), wx = T.w / 2 - 0.12;
  const layout = type === 'moto' ? [[0, 1], [0, -1]] : type === 'bicitaxi' ? [[0, 1], [-1, -1], [1, -1]] : [[-1, 1], [1, 1], [-1, -1], [1, -1]];
  for (const [sx, sz] of layout) {
    const piv = new THREE.Group(); piv.position.set(sx * (rider ? T.w / 2 : wx), type === 'guagua' ? 0.52 : 0.37, sz * (type === 'moto' ? 0.7 : type === 'bicitaxi' ? (sz > 0 ? 1.1 : 0.7) : wz)); const w = rider ? spokeWheel() : type === 'guagua' ? new THREE.Mesh(G_WHEEL, black) : makeWheel(type, sx); if (type === 'guagua') w.scale.set(1.2, 1.4, 1.4); piv.add(w); g.add(piv); wheels.push(w); if (sz > 0) front.push(piv);
  }
  // smoke anchor
  const beams = []; let tails = [];
  if (!rider && type !== 'guagua') for (const h of hl) { const b = new THREE.Mesh(G_BEAM, BEAM_MAT); b.position.copy(h.position); b.position.z += 0.05; b.rotation.x = 0.08; b.visible = false; g.add(b); beams.push(b); }
  g.traverse(o => { if (o.isMesh && o.material === tail) tails.push(o); });
  // merge the ~100 pieces into a few skinned meshes; lights (switched per car), the light bar and the
  // driver stay separate, wheels and steering keep turning as bones
  const keep = new Set([...hl, ...(bar || []), ...beams, ...tails]); const drv = rider || carDriver; if (drv) keep.add(drv.g);
  bakeRigid(g, { exclude: keep, margin: 0.4, extraBones: [...wheels, ...front] });
  return { g, wheels, front, hl, bar, rider: rider || carDriver, openRider: !!rider, body, beams, tails, tailMat: tail };
}
const PROFILES = {
  // front at +z. top: outline from front-bottom over the bonnet/roofline to the rear (z, y)
  almendron: { top: [[2.64, 0.46], [2.66, 0.66], [2.55, 0.84], [2.2, 0.9], [1.05, 0.93], [-0.4, 0.95], [-1.6, 0.97], [-2.25, 1.0], [-2.5, 1.1], [-2.62, 1.02], [-2.68, 0.72], [-2.66, 0.46]],
    cabin: [[0.78, 0.94], [0.12, 1.5], [-1, 1.53], [-1.55, 0.97]], roofW: 0.84, belt: 0.95, mirrorZ: 0.75 },
  lada: { top: [[2.12, 0.45], [2.14, 0.78], [2.0, 0.86], [0.8, 0.9], [-1.6, 0.92], [-2.08, 0.9], [-2.13, 0.72], [-2.12, 0.45]],
    cabin: [[0.75, 0.9], [0.08, 1.42], [-1.2, 1.44], [-1.55, 0.92]], roofW: 0.86, belt: 0.9, mirrorZ: 0.7 },
  moskvich: { top: [[2.08, 0.45], [2.1, 0.74], [1.95, 0.84], [0.85, 0.89], [-1.5, 0.9], [-2, 0.86], [-2.1, 0.66], [-2.08, 0.45]],
    cabin: [[0.8, 0.89], [0.15, 1.4], [-1.05, 1.42], [-1.5, 0.9]], roofW: 0.86, belt: 0.89, mirrorZ: 0.72 },
};
PROFILES.police = PROFILES.lada;
PROFILES.ambulancia = { top: [[2.72, 0.46], [2.74, 0.8], [2.55, 0.98], [1.75, 1.15], [1.15, 2.25], [0.9, 2.42], [-2.6, 2.45], [-2.72, 2.3], [-2.74, 0.46]],
  cabin: [[1.62, 1.18], [1.12, 2.15], [0.65, 2.18], [0.62, 1.18]], roofW: 0.92, belt: 1.2, mirrorZ: 1.5 };
const geoCache = new Map();
function extrudeProfile(pts, width, bevel) {
  const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const depth = Math.max(0.02, width - 2 * bevel);
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.85, bevelSegments: 5, curveSegments: 16 });
  g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals(); return g;
}
function carGeo(type) {
  if (geoCache.has(type)) return geoCache.get(type);
  const T = CAR_TYPES[type], P = PROFILES[type], wz = T.l / 2 - 0.85, R = 0.47, by = 0.3;
  // lower body with wheel arches cut into the bottom edge
  const pts = [[-T.l / 2 + 0.06, by]];
  for (const c of [-wz, wz]) { pts.push([c - R, by]); for (let i = 0; i <= 12; i++) { const a = Math.PI - i / 12 * Math.PI; pts.push([c + Math.cos(a) * R, 0.37 + Math.sin(a) * R * 0.98]); } pts.push([c + R, by]); }
  pts.push([T.l / 2 - 0.06, by]);
  for (const p of P.top) pts.push(p);
  const body = extrudeProfile(pts, T.w - 0.04, 0.09);
  // greenhouse: glass, slightly narrower; tapered roof slab on top
  const cab = [[P.cabin[0][0], P.cabin[0][1] - 0.02]].concat(P.cabin.slice(1, 3)).concat([[P.cabin[3][0], P.cabin[3][1] - 0.02]]);
  const cabin = extrudeProfile(cab, T.w * P.roofW, 0.06);
  const r0 = P.cabin[1], r1 = P.cabin[2];
  const roof = extrudeProfile([[r0[0] + 0.04, r0[1] - 0.03], [r0[0] - 0.02, r0[1] + 0.04], [r1[0] + 0.03, r1[1] + 0.05], [r1[0] - 0.05, r1[1] - 0.03]], T.w * P.roofW + 0.04, 0.03);
  // A/B/C pillars as thin extrusions on both sides
  const pillars = [];
  const mkPillar = (a, b, sd) => { const dz = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dz, dy); const gg = new THREE.BoxGeometry(0.05, 0.07, L); gg.rotateX(-Math.atan2(dy, dz)); gg.translate(sd * (T.w * P.roofW / 2 + 0.005), (a[1] + b[1]) / 2, (a[0] + b[0]) / 2); return gg; };
  const midTop = [(r0[0] + r1[0]) / 2, (r0[1] + r1[1]) / 2 + 0.01], midBot = [(P.cabin[0][0] + P.cabin[3][0]) / 2, P.belt];
  for (const sd of [-1, 1]) { pillars.push(mkPillar(P.cabin[0], r0, sd), mkPillar(P.cabin[3], r1, sd), mkPillar(midBot, midTop, sd)); }
  const out = { body, cabin, roof, pillars, belt: P.belt, mirrorZ: P.mirrorZ, roofY: Math.max(r0[1], r1[1]) + 0.05 };
  geoCache.set(type, out); return out;
}
// wheels: tyre + rim + hubcap (+ whitewall on the classics)
const G_TIRE = new THREE.CylinderGeometry(0.37, 0.37, 0.24, 28); G_TIRE.rotateZ(Math.PI / 2);
const G_RIM = new THREE.CylinderGeometry(0.23, 0.23, 0.25, 24); G_RIM.rotateZ(Math.PI / 2);
const G_HUB = new THREE.SphereGeometry(0.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); G_HUB.scale(1, 1, 0.35); G_HUB.rotateZ(Math.PI / 2);
const G_WW = new THREE.CylinderGeometry(0.31, 0.31, 0.245, 28); G_WW.rotateZ(Math.PI / 2);
const WHITEWALL = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.6 });
function makeWheel(type, side) {
  const w = new THREE.Group();
  const t = new THREE.Mesh(G_TIRE, TIRE); t.castShadow = true; w.add(t);
  if (type === 'almendron') w.add(new THREE.Mesh(G_WW, WHITEWALL));
  w.add(new THREE.Mesh(G_RIM, type === 'lada' || type === 'police' ? lam('#3a3a3a') : CHROME));
  const hub = new THREE.Mesh(G_HUB, CHROME); hub.position.x = side * 0.12; if (side < 0) hub.rotation.y = Math.PI; w.add(hub);
  return w;
}
let _busGeo = null, _routeTex = null, _crossTex = null;
function crossTex() { if (!_crossTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.clearRect(0, 0, 64, 64); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(32, 32, 30, 0, TAU); g.fill(); g.fillStyle = '#c8102e'; g.fillRect(25, 8, 14, 48); g.fillRect(8, 25, 48, 14); _crossTex = new THREE.CanvasTexture(c); _crossTex.colorSpace = THREE.SRGBColorSpace; } return _crossTex; }
function routeSignTex() { if (!_routeTex) { const c = document.createElement('canvas'); c.width = 256; c.height = 42; const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, 256, 42); g.fillStyle = '#ffb000'; g.font = 'bold 30px monospace'; g.textBaseline = 'middle'; g.fillText('1  SANTA CLARA', 10, 22); _routeTex = new THREE.CanvasTexture(c); _routeTex.colorSpace = THREE.SRGBColorSpace; } return _routeTex; }
function busGeo() {
  if (_busGeo) return _busGeo;
  const T = CAR_TYPES.guagua, L = T.l / 2, wz = L - 1.8, R = 0.62, by = 0.45;
  const pts = [[-L + 0.1, by]];
  for (const c of [-wz, wz]) { pts.push([c - R, by]); for (let i = 0; i <= 12; i++) { const a = Math.PI - i / 12 * Math.PI; pts.push([c + Math.cos(a) * R, 0.5 + Math.sin(a) * R]); } pts.push([c + R, by]); }
  pts.push([L - 0.1, by], [L + 0.02, 0.8], [L + 0.05, 1.6], [L - 0.5, 2.95], [L - 0.7, 3.05], [-L + 0.25, 3.05], [-L, 2.85], [-L - 0.02, 0.8]);
  const body = extrudeProfile(pts, T.w, 0.12);
  const band = (y0, y1, z0, z1, wd) => extrudeProfile([[z0, y0], [z1, y0], [z1, y1], [z0, y1]], wd, 0.02);
  const stripe = band(0.75, 1.15, -L + 0.05, L - 0.05, T.w + 0.03);
  const windows = band(1.75, 2.8, -L + 0.4, L - 1.15, T.w + 0.03);
  const windshield = extrudeProfile([[L + 0.1, 1.68], [L + 0.17, 1.7], [L - 0.38, 2.97], [L - 0.45, 2.95]], T.w - 0.2, 0.02);
  _busGeo = { body, stripe, windows, windshield }; return _busGeo;
}
function spokeWheel() {
  const w = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.045, 8, 28), TIRE); tire.rotation.y = Math.PI / 2; w.add(tire);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 28), CHROME); rim.rotation.y = Math.PI / 2; w.add(rim);
  for (let i = 0; i < 12; i++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.6, 3), CHROME); sp.rotation.x = i / 12 * Math.PI; w.add(sp); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10).rotateZ(Math.PI / 2), CHROME); w.add(hub);
  return w;
}
const cars = [];
function spawnCar(type, x, z, h, opts = {}) {
  const T = CAR_TYPES[type]; const color = opts.color || pick(T.colors);
  const m = makeCarMesh(type, color);
  const c = Object.assign({ type, T, x, z, h, speed: 0, steer: 0, hp: 100, mesh: m, color, ai: null, driver: null, police: type === 'police', parked: false, burnt: false, honk: 0, stuck: 0, rev: 0 }, opts);
  c.bodyMat = m.body || carPaint(color); m.g.position.set(x, 0, z); m.g.rotation.y = h; scene.add(m.g); cars.push(c); return c;
}
function removeCar(c) { scene.remove(c.mesh.g); const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); }
const carCircles = c => { const fx = Math.sin(c.h), fz = Math.cos(c.h), o = c.T.l / 2 - c.T.w / 2; return [[c.x + fx * o, c.z + fz * o], [c.x - fx * o, c.z - fz * o], [c.x, c.z]]; };

// Only modify this car's baked paint geometry. Shared source models remain intact.
function dent(c, end, damage) {
  if (c.type==='moto' || c.type==='bicitaxi') return;
  for (const mesh of c.mesh.g.children) {
    if (!mesh.userData.baked || mesh.material!==c.bodyMat) continue;
    const pos=mesh.geometry.attributes.position;
    const original=mesh.userData.undamaged ??= pos.array.slice();
    for (let i=0;i<pos.count;i++) {
      const z=original[3*i+2], x=original[3*i];
      const factor=Math.max(0,(end*z/c.T.l-.31)/.19);
      if (!factor) continue;
      const crush=Math.min(.29,Math.abs(z-pos.getZ(i))+damage*.005*factor);
      pos.setZ(i,z-end*crush);
      pos.setY(i,original[3*i+1]+crush*(.32*Math.sin(x*9)+.15));
    }
    pos.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
  }
}
function straighten(c) {
  for (const mesh of c.mesh.g.children) if (mesh.userData.undamaged) {
    const pos=mesh.geometry.attributes.position;
    pos.array.set(mesh.userData.undamaged); pos.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
    delete mesh.userData.undamaged;
  }
}

// world/collisions.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- collisions
function collideCircle(x, z, r, skipTrees) {
  const res = { x, z, hit: false, nx: 0, nz: 0 };
  obsGrid.query(x - r, z - r, x + r, z + r, tmpC);
  for (const o of tmpC) {
    if (skipTrees && o.tree) continue;
    if (res.x + r < o.minx || res.x - r > o.maxx || res.z + r < o.minz || res.z - r > o.maxz) continue;
    const ins = pip(o.pts, res.x, res.z); const c = polyClosest(o.pts, res.x, res.z);
    if (ins) { let dx = c.x - res.x, dz = c.z - res.z; const d = Math.hypot(dx, dz) || 1e-6; dx /= d; dz /= d; res.x = c.x + dx * r; res.z = c.z + dz * r; res.hit = true; res.nx = dx; res.nz = dz; }
    else if (c.d < r) { const dx = (res.x - c.x) / (c.d || 1e-6), dz = (res.z - c.z) / (c.d || 1e-6); res.x = c.x + dx * r; res.z = c.z + dz * r; res.hit = true; res.nx = dx; res.nz = dz; }
  }
  res.x = clamp(res.x, BOUND.minx, BOUND.maxx); res.z = clamp(res.z, BOUND.minz, BOUND.maxz);
  return res;
}
function losBlocked(x0, z0, x1, z1, y = 1.5) {
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 1.5);
  for (let i = 1; i < n; i++) { const t = i / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t); const o = insideObstacle(x, z); if (o && !o.tree && o.h > y) return true; }
  return false;
}

// core/audio.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- audio
let AC = null, master, engOsc, engGain, engFilt, sirenOsc, sirenGain, radioGain;
function initAudio() {
  if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = 0.6; master.connect(AC.destination);
  engOsc = AC.createOscillator(); engOsc.type = 'sawtooth'; engFilt = AC.createBiquadFilter(); engFilt.type = 'lowpass'; engFilt.frequency.value = 400;
  engGain = AC.createGain(); engGain.gain.value = 0; engOsc.connect(engFilt).connect(engGain).connect(master); engOsc.start();
  sirenOsc = AC.createOscillator(); sirenOsc.type = 'triangle'; sirenGain = AC.createGain(); sirenGain.gain.value = 0; sirenOsc.connect(sirenGain).connect(master); sirenOsc.start();
  radioGain = AC.createGain(); radioGain.gain.value = 0; radioGain.connect(master);
}
function noiseBurst(dur, freq, vol, q = 1) {
  if (!AC) return; const n = Math.floor(AC.sampleRate * dur), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5);
  const s = AC.createBufferSource(); s.buffer = b; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q; const g = AC.createGain(); g.gain.value = vol;
  s.connect(f).connect(g).connect(master); s.start();
}
function tone(freq, dur, vol, type = 'square') { if (!AC) return; const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur); o.connect(g).connect(master); o.start(); o.stop(AC.currentTime + dur); }
const sfx = {
  shot: (v = 1) => noiseBurst(0.25, 2500, 0.5 * v),
  crash: (v = 1) => noiseBurst(0.35, 700, 0.6 * clamp(v, 0.1, 1)),
  punch: () => noiseBurst(0.08, 500, 0.5),
  boom: () => { noiseBurst(1.4, 300, 1.0); },
  horn: () => { tone(392, 0.35, 0.12); tone(494, 0.35, 0.1); },
  coin: () => { tone(988, 0.08, 0.08, 'square'); setTimeout(() => tone(1319, 0.15, 0.08, 'square'), 70); },
  win: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 0.1, 'triangle'), i * 120)); },
  fail: () => { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.35, 0.1, 'triangle'), i * 180)); },
};
// tiny procedural son-cubano radio: clave 3-2, bass tumbao, montuno chords
const radio = { on: false, step: 0, next: 0, station: 0 };
const STATIONS = ['Radio Güije FM', 'CMHW Son Villaclareño', 'Radio Arroyo Grande'];
function radioTick() {
  if (!AC || !radio.on || !L.player.car) return;
  const bpm = [104, 96, 118][radio.station], stepDur = 60 / bpm / 4;
  if (radio.next < AC.currentTime-.3) radio.next=AC.currentTime;
  while (radio.next < AC.currentTime + 0.15) {
    const t = radio.next, s = radio.step % 32, bar = Math.floor(radio.step / 16) % 4;
    const clave = [0, 6, 12, 20, 24];
    const blip = (f, d, v, type) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(g).connect(radioGain); o.start(t); o.stop(t + d + 0.02); };
    if (clave.includes(s)) blip(2400, 0.05, 0.25, 'sine');
    const roots = [[110, 138.6, 164.8], [146.8, 185, 220], [164.8, 207.7, 246.9], [110, 138.6, 164.8]][bar];
    if (radio.station === 1 || radio.station === 0) {
      if ((s % 16) === 6 || (s % 16) === 12) blip(roots[0] / 2, 0.3, 0.35, 'triangle');
      if ((s % 16) === 14) blip(roots[2] / 2, 0.2, 0.3, 'triangle');
      if ([0, 3, 4, 7, 8, 10, 11, 14].includes(s % 16)) for (const f of roots) blip(f * 2, 0.11, 0.05, 'square');
      if (s % 4 === 0) blip(800, 0.03, 0.12, 'square');
    } else {
      if (s % 4 === 0) blip(roots[0] / 2, 0.25, 0.4, 'sine');
      if (s % 8 === 4) noiseHit(t, 0.12);
      if ([2, 5, 9, 13].includes(s % 16)) for (const f of roots) blip(f * 2, 0.15, 0.045, 'sawtooth');
    }
    radio.step++; radio.next += stepDur;
  }
}
function noiseHit(t, v) { const n = Math.floor(AC.sampleRate * 0.1), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = AC.createBufferSource(); s.buffer = b; const g = AC.createGain(); g.gain.value = v; s.connect(g).connect(radioGain); s.start(t); }

const profiles={moto:[90,245,'triangle'],guagua:[29,68,'sawtooth'],almendron:[34,94,'sawtooth'],lada:[45,130,'triangle'],moskvich:[40,115,'sawtooth']};
function engine(c,pedal) {
  if(!AC) return;
  const [idle,span,wave]=profiles[c.type] || profiles.lada;
  const ratio=Math.abs(c.speed)/c.T.max;
  const gear=Math.min(4,Math.floor(ratio*5));
  const rpm=idle+span*(.54*ratio+.4*(ratio*5-gear))+(pedal>0?9:0);
  if(engOsc.type!==wave)engOsc.type=wave;
  engOsc.frequency.setTargetAtTime(rpm,AC.currentTime,.075);
  engFilt.frequency.setTargetAtTime(270+ratio*1200,AC.currentTime,.1);
  engGain.gain.setTargetAtTime(c.type==='bicitaxi'?0:.05+(pedal>0?.038:0),AC.currentTime,.07);
}
const voices=[];
let ambientT=0;
function streetAudio(dt,cars,p,yaw) {
  if(!AC || !AC.createStereoPanner || (ambientT-=dt)>0) return;
  ambientT=.12;
  const nearby=cars.filter(c=>c!==p.car && c.driver && !c.burnt && c.type!=='bicitaxi' && Math.abs(c.speed)>1)
    .map(c=>({c,d:Math.hypot(c.x-p.x,c.z-p.z)})).filter(o=>o.d<38).sort((a,b)=>a.d-b.d);
  for(let i=0;i<3;i++) {
    if(!voices[i]){
      const osc=AC.createOscillator(),gain=AC.createGain(),pan=AC.createStereoPanner();
      osc.type='triangle';gain.gain.value=0;osc.connect(gain).connect(pan).connect(master);osc.start();
      voices.push({osc,gain,pan});
    }
    const {osc,gain,pan}=voices[i], n=nearby[i], t=AC.currentTime;
    gain.gain.setTargetAtTime(n ? .055*(1-n.d/38)**2:0,t,.1);
    if(!n)continue;
    const {c,d}=n;
    const side=(-(c.x-p.x)*Math.cos(yaw)+(c.z-p.z)*Math.sin(yaw))/Math.max(.1,d);
    pan.pan.setTargetAtTime(clamp(side,-1,1),t,.08);
    osc.frequency.setTargetAtTime((profiles[c.type]||profiles.lada)[0]+Math.abs(c.speed)*4,t,.1);
  }
}

// render/effects.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- effects
const fx = [];
const G_SPH = new THREE.SphereGeometry(1, 10, 8);
function explosion(x, z) {
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(G_SPH, new THREE.MeshBasicMaterial({ color: pick([0xffa500, 0xff5500, 0xffdd33, 0x555555]), transparent: true })); m.position.set(x + rnd(-1, 1), 1 + rnd(0, 1), z + rnd(-1, 1)); scene.add(m); fx.push({ m, t: 0, life: rnd(0.6, 1.4), vx: rnd(-6, 6), vy: rnd(3, 10), vz: rnd(-6, 6), grow: rnd(1.5, 3) }); }
  sfx.boom();
}
function smokePuff(x, y, z, dark, size = 1) { const m = new THREE.Mesh(G_SPH, new THREE.MeshBasicMaterial({ color: dark ? 0x222222 : 0x999999, transparent: true, opacity: size < 1 ? 0.35 : 0.6, depthWrite: false })); m.scale.setScalar(0.3 * size); m.position.set(x, y, z); scene.add(m); fx.push({ m, t: 0, life: size < 1 ? 1.2 : 1.6, vx: rnd(-0.5, 0.5), vy: size < 1 ? 0.6 : 2, vz: rnd(-0.5, 0.5), grow: 1.2 * size }); }
function tracer(a, b) { const g = new THREE.BufferGeometry().setFromPoints([a, b]); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffee88, transparent: true })); scene.add(l); fx.push({ m: l, t: 0, life: 0.08, line: true }); }
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt; const k = f.t / f.life;
    if (!f.line) { f.m.position.x += f.vx * dt; f.m.position.y += f.vy * dt; f.m.position.z += f.vz * dt; f.vy -= 4 * dt; f.m.scale.setScalar(0.3 + k * f.grow); }
    f.m.material.opacity = 1 - k;
    if (k >= 1) { scene.remove(f.m); if (f.line) f.m.geometry.dispose(); fx.splice(i, 1); }
  }
}

// gameplay/pickups.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- pickups
const pickups = [];
const G_CASH = new THREE.BoxGeometry(0.5, 0.25, 0.3), G_HEART = new THREE.OctahedronGeometry(0.45);
function addPickup(kind, x, z, val) {
  const mesh = new THREE.Mesh(kind === 'cash' ? G_CASH : kind === 'gun' ? G_GUN : kind === 'bat' ? G_BAT : G_HEART, kind === 'cash' ? lam('#3fbf5f', '#0a3a10') : kind === 'gun' ? lam('#333', '#552') : kind === 'bat' ? lam('#a0703c', '#3a2000') : lam('#ff3b6b', '#550015'));
  if (kind === 'gun') mesh.scale.setScalar(2.5); if (kind === 'bat') { mesh.scale.setScalar(1.6); mesh.rotation.z = 0.8; }
  mesh.position.set(x, 0.8, z); scene.add(mesh); const p = { kind, x, z, val, mesh, respawn: 0 }; pickups.push(p); return p;
}

// world/places.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- named places
function findPOI(re, fallback) { const p = M.pois.find(p => re.test(p.n)); return p ? p.p.slice() : fallback; }
function findBuilding(re) { const b = mappedBuildings.find(b => b.name && re.test(b.name)); return b ? [b.cx, b.cz, b] : null; }
const HOSPITAL = (findBuilding(/Hospital Militar/) || [findPOI(/Hospital Militar/, [0, 0])[0], findPOI(/Hospital Militar/, [0, 0])[1]]);
const POLICE_ST = findBuilding(/4ta Unidad/) || findPOI(/Sector PNR/, [100, 100]);
function streetSpot(x, z) { const n = nearestNode(pedG, x, z, 200); return n ? [n.x, n.z] : [x, z]; }
const HOSP_SPAWN = streetSpot(HOSPITAL[0], HOSPITAL[1]);
const PNR_SPAWN = streetSpot(POLICE_ST[0], POLICE_ST[1]);
const destinations = M.pois.filter(p => inBounds(p.p[0], p.p[1], 30) && /Bodega|Panader|Caf|Hostal|Restaur|Bar|Farmacia|Consultorio|Parque|Escuela|Pizza|Sandwich|Helado|Mercado|Taller|Paladar|Zool/i.test(p.n));

// gameplay/player.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- player
const PLAYER_LOOK = { skin: '#8a5a35', shirt: '#f7f4ea', pants: '#29405e', hair: '#111', cap: '#c1121f', sleeve: true, pattern: 'guayabera' };
const player = { x: 0, z: 0, y: 0, vy: 0, h: 0, hp: 100, money: 500, car: null, weapon: 0, hasGun: false, ammo: 0, person: makePerson(PLAYER_LOOK), punchT: 0, shootT: 0, dead: false, stars: 0, heat: 0, coolT: 0, aim: false };
scene.add(player.person.g);
try { const s = JSON.parse(localStorage.getItem('oh_save') || 'null'); if (s) { player.money = s.money ?? 500; player.hasGun = !!s.gun; player.ammo = s.ammo || 0; } } catch (e) {}
const life = { active:'lada', fleet:{lada:{color:'#37a5ac',hp:100}}, receipts:[], flat:false, jobs:0, camera:0 };
try {
  const saved=JSON.parse(localStorage.getItem('oh_save'))?.life;
  if (saved?.fleet?.lada && saved.fleet[saved.active]) Object.assign(life,saved);
} catch {}
function save() { try {
  L.syncFleet?.();
 localStorage.setItem('oh_save', JSON.stringify({ life, money: player.money, gun: player.hasGun, ammo: player.ammo, done: S.missionsDone, bat: player.hasBat, story: S.storyIdx })); return true; } catch (e) { return false; } }
S.missionsDone = 0; S.storyIdx = 0; try { const sv = JSON.parse(localStorage.getItem('oh_save') || '{}') || {}; S.missionsDone = sv.done || 0; S.storyIdx = sv.story || 0; player.hasBat = !!sv.bat; } catch (e) {}
{ const start = streetSpot(0, 0); player.x = start[0]; player.z = start[1]; }
setTimeout(() => { if (L.HOME) { player.x = L.homeSpot[0] - L.HOME.nrm[0] * 2.5; player.z = L.homeSpot[1] - L.HOME.nrm[1] * 2.5; S.camYaw = Math.atan2(L.HOME.nrm[0], L.HOME.nrm[1]); player.h = S.camYaw + Math.PI; camera.position.set(player.x - Math.sin(S.camYaw) * 6, 3.5, player.z - Math.cos(S.camYaw) * 6); } }, 0);

// late-bound names used by modules that load earlier
Object.defineProperties(L, { player: { get: () => player, configurable: true } });

// core/input.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- input
const keys = { mag: 1 }; // mag: how far the touch joystick is pushed (1 on a keyboard)
S.camYaw = 0; S.camPitch = 0.28; S.mouseT = 0; let locked = false, paused = true, showMap = false; S.mouseDown = false;
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (S.panel) {
    if (e.key===' ') e.preventDefault();
    if (!e.repeat) L.panelKey(k);
    return;
  }
  if (showMap) {
    if (!e.repeat && (k === 'm' || k === 'escape')) closeMap();
    return;
  }
  if (e.repeat && k === 'm') return;
  if (keys[k]) { keys[k] = true; return; } keys[k] = true;
  if (paused && (k !== 'p' || $('play').disabled)) return;
  if (k === 't' && !e.repeat) { L.phone(); return; }
  if (k === 'c' && !player.car) player.aim = !player.aim;
  if (k === 'v') L.cycleView();
  if (k === 'f') L.toggleCar();
  if (k === 'q') cycleWeapon();
  if (k === 'e' && !e.repeat) L.enterPlace();
  if (k === '1') player.weapon = 0;
  if (k === '2' && player.hasGun) player.weapon = 1;
  if (k === '3' && player.hasBat) player.weapon = 2;
  if (k === 'g' && player.car) { sfx.horn(); L.scarePeds(player.x, player.z, 12); }
  if (k === 'r' && player.car) { if (!radio.on) { radio.on = true; radio.station = 0; } else if (radio.station < 2) radio.station++; else radio.on = false; L.subtitle(radio.on ? '📻 ' + STATIONS[radio.station] : 'Radio apagada', 2); if (AC) radio.next = AC.currentTime; }
  if (k === 'm') {
    showMap = true;
    clearControls();
    if (document.pointerLockElement) document.exitPointerLock();
    $('bigmap').style.display = 'flex';
    L.drawBigMap(true);
  }
  if (k === 'h') L.subtitle('C mira / clic derecho mantener - WASD mover · Shift correr · Espacio saltar/freno · F carro · Q arma · T teléfono · V cámara · R radio · M mapa · P pausa', 6);
  if (k === 'p') setPaused(!paused);
  if (k === 'o') setQuality((GFX.q + 1) % 4);
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
function lockPointer() { try { const p = canvas$1.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
canvas$1.addEventListener('click', () => { if (!S.panel && !paused && !locked) lockPointer(); });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas$1; });
let dragging = false;
canvas$1.addEventListener('mousedown', () => { if (!S.panel) dragging = true; }); addEventListener('mouseup', () => { dragging = false; });
addEventListener('mousemove', e => { if (paused || S.panel || showMap || (!locked && !dragging)) return; const scale=player.aim ? .45 : 1; S.camYaw -= e.movementX * scale * 0.0026; S.camPitch = clamp(S.camPitch + e.movementY * scale * 0.002, -0.35, 1.2); S.mouseT = 1.6; });
addEventListener('mousedown', e => { if (S.panel || paused || showMap || (!locked && e.target!==canvas$1)) return; if (locked && e.button === 0) S.mouseDown = true; if (!player.car && e.button === 2) player.aim = true; });
addEventListener('mouseup', e => { if (e.button === 0) S.mouseDown = false; if (e.button === 2) player.aim = false; });
addEventListener('contextmenu', e => e.preventDefault());
function cycleWeapon() { const av = [0]; if (player.hasBat) av.push(2); if (player.hasGun) av.push(1); player.weapon = av[(av.indexOf(player.weapon) + 1) % av.length]; }
function setPaused(p) { paused = p; if (p) clearControls(); $('overlay').style.display = p ? 'flex' : 'none'; if (!p) { initAudio(); if (AC && AC.state === 'suspended') AC.resume(); lockPointer(); } else if (document.pointerLockElement) document.exitPointerLock(); }
$('play').onclick = () => { $('play').textContent = 'CONTINUAR'; setPaused(false); };

function clearControls() {
  for (const k of Object.keys(keys)) keys[k] = false;
  keys.mag = 1;
  keys.wheel = keys.pedal = null;
  dragging = S.mouseDown = player.aim = false;
}
addEventListener('blur', clearControls);
function closeMap() {
  showMap = false;
  $('bigmap').style.display = 'none';
  clearControls();
  if (!paused && !document.body.classList.contains('touch')) lockPointer();
}

// ui/touch.js — phone controls (landscape only)
//   left thumb: floating joystick (appears where the thumb lands; light push = walk, full push = jog)
//   right thumb: drag to look, buttons in an arc (fire, jump/brake, sprint, car, weapon, use)
//   buttons relabel with the situation: CARRO → SALIR in a car, SALTO → FRENO, E only near a shop / home

const isTouch = IS_MOBILE;
const key = (k, type) => window.dispatchEvent(new KeyboardEvent(type, { key: k }));

// fullscreen + landscape lock (Android); iPhone Safari has neither, the "rotate" screen covers portrait
async function goFullscreenLandscape() {
  if (!IS_MOBILE || isStandalone()) { try { await screen.orientation.lock('landscape'); } catch (e) {} return; }
  const el = document.documentElement;
  try { if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }); } catch (e) {}
  try { await screen.orientation.lock('landscape'); } catch (e) {}
}

if (isTouch) {
  document.body.classList.add('touch'); $('touch').classList.add('on');

  // ---- floating joystick
  const zone = $('stickzone'), stick = $('stick'), knob = $('knob'); const R = 50; let sid = null, ox = 0, oy = 0;
  const rest = () => { sid = null; stick.classList.remove('active'); stick.style.left = stick.style.top = stick.style.bottom = ''; knob.style.transform = ''; keys.w = keys.s = keys.a = keys.d = false; keys.pedal = keys.wheel = null; keys.mag = 1; };
  const move = (x, y) => {
    let dx = x - ox, dy = y - oy; const d = Math.hypot(dx, dy); if (d > R) { dx = dx / d * R; dy = dy / d * R; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const axis = v => Math.sign(v) * Math.max(0, (Math.abs(v) - 7) / (R - 7));
    keys.pedal = -axis(dy); keys.wheel = -axis(dx);
    keys.w = dy < -10; keys.s = dy > 10; keys.a = dx < -10; keys.d = dx > 10;
    keys.mag = d > 10 ? 0.45 + 0.55 * Math.min(1, (d - 10) / (R - 10)) : 1; // light push walks, full push = W on a keyboard
  };
  zone.addEventListener('touchstart', e => {
    e.preventDefault(); if (sid !== null) return; const t = e.changedTouches[0]; sid = t.identifier; initAudio();
    const zr = zone.getBoundingClientRect(); ox = t.clientX; oy = t.clientY;
    stick.style.left = (ox - zr.left - 62) + 'px'; stick.style.top = (oy - zr.top - 62) + 'px'; stick.style.bottom = 'auto'; stick.classList.add('active');
  }, { passive: false });
  zone.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === sid) move(t.clientX, t.clientY); }, { passive: false });
  const end = e => { for (const t of e.changedTouches) if (t.identifier === sid) rest(); };
  zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);

  // ---- look: drag on the right half
  const look = $('look'); let lid = null, lx = 0, ly = 0;
  look.addEventListener('touchstart', e => { e.preventDefault(); if (lid !== null) return; const t = e.changedTouches[0]; lid = t.identifier; lx = t.clientX; ly = t.clientY; }, { passive: false });
  look.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === lid) { const scale=player.aim ? .45 : 1; S.camYaw -= (t.clientX - lx) * scale * 0.0065; S.camPitch = clamp(S.camPitch + (t.clientY - ly) * scale * 0.0045, -0.35, 1.2); S.mouseT = 1.6; lx = t.clientX; ly = t.clientY; }
  }, { passive: false });
  const lend = e => { for (const t of e.changedTouches) if (t.identifier === lid) lid = null; };
  look.addEventListener('touchend', lend); look.addEventListener('touchcancel', lend);

  // ---- buttons: fire / jump / sprint are held, the rest are taps
  const HOLD = { fire: v => { S.mouseDown = v; }, ' ': v => { keys[' '] = v; }, shift: v => { keys.shift = v; } };
  // A swipe or cancelled touch must never open a menu. Continuous controls
  // still respond immediately, and each button owns one touch identifier.
  for (const b of document.querySelectorAll('#tbtns button, #tbar button')) {
    const k=b.dataset.k, hold=HOLD[k];
    let finger=null;
    const track=e=>{
      if(!finger)return false;
      for(const t of e.changedTouches)if(t.identifier===finger.id){
        if(!hold && Math.hypot(t.clientX-finger.x,t.clientY-finger.y)>11){
          finger.cancel=true;
          b.classList.remove('held');
        }
        return true;
      }
      return false;
    };
    b.addEventListener('touchstart',e=>{
      e.preventDefault(); e.stopPropagation();
      if(finger || paused || S.panel)return;
      const t=e.changedTouches[0];
      finger={id:t.identifier,x:t.clientX,y:t.clientY,time:e.timeStamp};
      initAudio(); b.classList.add('held');
      if(hold)hold(true);
    },{passive:false});
    b.addEventListener('touchmove',track,{passive:true});
    const up=e=>{
      e.preventDefault();
      if(!track(e))return;
      const tap=!finger.cancel && e.type==='touchend' && e.timeStamp-finger.time<550;
      finger=null; b.classList.remove('held');
      if(hold){hold(false);return;}
      if(!tap || paused || S.panel)return;
      if(navigator.vibrate)navigator.vibrate(8);
      if(b.id==='fsbtn')goFullscreenLandscape();
      else {key(k,'keydown');key(k,'keyup');}
    };
    b.addEventListener('touchend',up,{passive:false});
    b.addEventListener('touchcancel',up,{passive:false});
    window.addEventListener('blur',()=>{finger=null;b.classList.remove('held');if(hold)hold(false);});
  }
  window.addEventListener('blur',()=>{rest();lid=null;});
  // starting / continuing the game goes fullscreen and locks landscape
  $('play').addEventListener('click', goFullscreenLandscape);

  // ---- context labels (4x per second)
  const focus=document.querySelector('.b-focus');
  const bFire = document.querySelector('.b-fire'), bJump = document.querySelector('.b-jump'), bRun = document.querySelector('.b-run');
  const bCar = document.querySelector('.b-car'), bGun = document.querySelector('.b-gun'), bUse = document.querySelector('.b-use');
  const set = (el, txt) => { if (el.textContent !== txt) el.textContent = txt; };
  setInterval(() => {
    const inCar = !!player.car;
    focus.style.display=inCar?'none':''; focus.classList.toggle('active',!!player.aim);
    set(bCar, inCar ? 'SALIR' : 'CARRO');
    let nearCar = false; if (!inCar) for (const c of cars) if (!c.burnt && Math.hypot(c.x - player.x, c.z - player.z) < 4.6) { nearCar = true; break; }
    bCar.classList.toggle('hot', nearCar);
    set(bJump, inCar ? 'FRENO' : 'SALTO'); bRun.style.display = inCar ? 'none' : '';
    set(bFire, player.weapon === 1 ? 'DISPARO' : player.weapon === 2 ? 'BATE' : 'GOLPE');
    bGun.style.display = player.hasGun || player.hasBat ? '' : 'none';
    let canUse = false; try { canUse = !!L.placeHere?.(); } catch (e) {}
    bUse.classList.toggle('show', canUse);
  }, 250);

  // ---- portrait: pause (the "gira el móvil" screen covers the game)
  const portrait = matchMedia('(orientation: portrait)');
  const onOrient = () => { if (portrait.matches && !paused) setPaused(true); };
  if (portrait.addEventListener) portrait.addEventListener('change', onOrient); else portrait.addListener(onOrient);
}

// ui/hudHelpers.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- HUD helpers
S.bigT = 0; S.subT = 0;
function bigMsg(text, small, color = '#ffcc29', dur = 3) { const b = $('big'); b.innerHTML = `<span style="color:${color}">${text}</span>${small ? '<small>' + small + '</small>' : ''}`; b.style.opacity = 1; S.bigT = dur; }
function subtitle(text, dur = 4) { const s = $('sub'); s.textContent = text; s.style.opacity = 1; S.subT = dur; }
function addMoney(v) { player.money = Math.max(0, Math.round(player.money + v)); if (v > 0) sfx.coin(); save(); }

// late-bound names used by modules that load earlier
Object.defineProperties(L, { subtitle: { get: () => subtitle, configurable: true } });

// gameplay/wanted.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- wanted system
function crime(level, x, z) {
  // witnessed if any police within 60m, or always for serious crimes
  const seen = level >= 2 || cars.some(c => c.police && !c.burnt && Math.hypot(c.x - x, c.z - z) < 60) || Math.random() < 0.35;
  if (!seen) return;
  const before = player.stars; player.stars = Math.min(5, Math.max(player.stars, 0) + level); player.coolT = 0;
  if (player.stars > before) $('stars').classList.add('flash');
}
function scarePeds(x, z, r) { for (const p of L.peds) if (p.state === 'walk' && !p.hostile && Math.hypot(p.x - x, p.z - z) < r) { p.state = 'flee'; p.fleeT = rnd(5, 9); p.tx = x; p.tz = z; } }

// late-bound names used by modules that load earlier
Object.defineProperties(L, { scarePeds: { get: () => scarePeds, configurable: true } });

// Group the opposing approaches to a four-way junction, even on a rotated street grid.
const incoming = new Map();
for (const a of carG.nodes) for (const e of a.adj) {
  const b = carG.nodes[e.to];
  if (!incoming.has(b)) incoming.set(b,[]);
  incoming.get(b).push({a,b,width:e.w,h:Math.atan2(b.x-a.x,b.z-a.z)});
}
const lights = [];
const stops = new Set();
for (const s of M.signs || []) {
  if (s.k !== 'stop') continue;
  let closest, best = 12;
  for (const b of incoming.keys()) {
    const d = Math.hypot(s.p[0]-b.x,s.p[1]-b.z);
    if (d < best) { best=d; closest=b; }
  }
  if (closest) stops.add(closest);
}
const candidates = [...incoming].sort(([a],[b])=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
for (const [b,roads] of candidates) {
  if (roads.length !== 4 || !inBounds(b.x,b.z,25) || stops.has(b)) continue;
  if (Math.max(...roads.map(r=>r.width))<8 || roads.some(r=>Math.hypot(r.a.x-b.x,r.a.z-b.z)<16)) continue;
  if (lights.some(l=>Math.hypot(l.b.x-b.x,l.b.z-b.z)<125)) continue;
  roads.sort((a,b)=>a.h-b.h);
  if (roads.some((r,i)=>Math.abs(Math.cos(r.h-roads[(i+1)%4].h))>.56)) continue;
  const offset = lights.length*5 % 28;
  for (const [i,r] of roads.entries()) {
    r.offset=offset+(i%2)*14;
    r.line = Math.max(5,roads[(i+1)%4].width/2+1.5);
    lights.push(r);
  }
  if (lights.length>=48) break;
}
function phase(r,time) {
  const t = (time+r.offset)%28;
  return t<10 ? 'green' : t<13 ? 'amber' : 'red';
}
function junctionSpeed(c,remaining,time,dt) {
  const {from,to} = c.ai;
  if (c.approach !== from || c.junction !== to) {
    c.approach=from; c.junction=to;
    c.signal=lights.find(r=>r.a===from && r.b===to);
    c.waited=0; c.committed=false;
  }
  const lamp=c.signal;
  if ((!lamp && !stops.has(to)) || c.committed) return Infinity;
  const gap = remaining - (lamp?.line || 4) - c.T.l/2;
  if (lamp) {
    const color=phase(lamp,time);
    if (gap<0 || (color==='amber' && gap<c.speed*c.speed/10+.6)) c.committed=true;
    if (color==='green' || c.committed) return Infinity;
  } else if (gap < 1 && c.speed < .2) {
    c.waited+=dt;
    if (c.waited>=1.2) { c.committed=true; return Infinity; }
  }
  return gap<.65 ? 0 : Math.sqrt(7*(gap-.5));
}

// Time to the crossing point, with half a vehicle length of clearance.
function crossingTraffic(p,dx,dz,cars) {
  for (const c of cars) {
    if (c.speed<1.2 || Math.abs(c.x-p.x)>28 || Math.abs(c.z-p.z)>28) continue;
    const fx=Math.sin(c.h), fz=Math.cos(c.h);
    const x=p.x-c.x, z=p.z-c.z, along=x*fx+z*fz;
    const side=x*fz-z*fx, toward=dx*fz-dz*fx;
    if (along<0 || side*toward>=0 || Math.abs(side)<c.T.w/2+.25) continue;
    const eta=(along-c.T.l/2)/c.speed;
    if (eta>0 && eta<2.1 && Math.abs(side+toward*p.speed*eta)<c.T.w/2+.85) return true;
  }
  return false;
}

// Level-of-detail helpers shared by the world, traffic and pedestrians.

// Small objects only cast shadows near the camera: further away their shadow is sub-pixel, and every
// shadow cascade would draw them again.
const SMALL_SHADOW_R = 70;
function setShadowLod(root, on) {
  if (root.userData.shOn === on) return; root.userData.shOn = on;
  root.traverse(o => { if (!o.isMesh) return; if (o.userData.cs0 === undefined) o.userData.cs0 = o.castShadow; o.castShadow = on && o.userData.cs0; });
}

const PED_R = [150, 125, 100, 80]; // people further than this are not drawn (Ultra / Alto / Medio)

// ---------------------------------------------------------------- pedestrians
const peds = [];
function spawnPed(x, z, node) {
  const old = Math.random() < 0.18; const person = makePerson({ old }); scene.add(person.g);
  const p = { person, x, z, h: 0, state: 'walk', from: node, to: null, side: Math.random() < 0.5 ? 1 : -1, speed: old ? rnd(0.6, 0.9) : rnd(1.1, 1.6), old, fleeT: 0, deadT: 0, tx: 0, tz: 0, hp: 1 };
  pickNextPed(p); peds.push(p); return p;
}
function pickNextPed(p) {
  const n = p.from; if (!n.adj.length) { p.to = null; return; }
  let opts = n.adj.filter(e => pedG.nodes[e.to] !== p.prev); if (!opts.length) opts = n.adj;
  const e = pick(opts); p.prev = n; p.to = pedG.nodes[e.to]; p.ew = e.w;
}
function pedTarget(p) {
  const a = p.from, b = p.to; const L = Math.hypot(b.x - a.x, b.z - a.z) || 1; const dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
  const off = p.ew ? p.ew / 2 + 1.0 : 0.3; return [b.x - dz * off * p.side, b.z + dx * off * p.side];
}
function killPed(p, byPlayer, vx = 0, vz = 0) {
  if (p.state === 'dead') return; p.state = 'dead'; p.deadT = 25; p.vx = vx; p.vz = vz;
  p.person.g.rotation.x = -Math.PI / 2; p.person.g.position.y = 0.25;
  if (Math.random() < 0.6) addPickup('cash', p.x + rnd(-1, 1), p.z + rnd(-1, 1), Math.round(rnd(5, 45)));
  if (byPlayer) { crime(p.cop ? 2 : 1, p.x, p.z); scarePeds(p.x, p.z, 30); }
}
const dialogues = [
  ['¿Qué bolá, socio?', 'Aquí, en la lucha.'],
  ['¿Vamos al parque?', 'Dale, después del café.'],
  ['¿Viste el juego anoche?', '¡Qué clase de final!'],
  ['¿Ya pasó la guagua?', 'Hace un momentico.']
];
const bubbles = dialogues.map(pair=>pair.map(line=>{
  const sprite=textSprite(line,'#fff5cf','rgba(12,26,38,.85)');
  sprite.scale.multiplyScalar(.39); sprite.visible=false;
  scene.add(sprite); return sprite;
}));
let conversation, socialTimer=1;
function available(p) {
  if (p.state!=='walk' || p.hostile || p.keep || p.cop || p.waiting) return false;
  const r=nearestNamedRoad(p.x,p.z);
  return !r || segClosest(p.x,p.z,r.ax,r.az,r.bx,r.bz).d>r.w/2+.25;
}
function socialize(dt) {
  if (conversation) {
    const {a,b,pair}=conversation;
    conversation.age+=dt;
    const age=conversation.age;
    const d=Math.hypot(a.x-player.x,a.z-player.z);
    pair[0].visible=pair[1].visible=false;
    if (age>5.6 || d>55 || !available(a) || !available(b) || !peds.includes(a) || !peds.includes(b)) {
      a.friend=b.friend=null; conversation=null; socialTimer=rnd(4,8); return;
    }
    const i=age<2.8 ? 0 : 1, speaker=i ? b : a;
    pair[i].position.set(speaker.x,2.25,speaker.z);
    pair[i].visible=d<22 && !(S.subT>0) && !L.mission;
    for (const p of [a,b]) p.speaking=p===speaker;
    return;
  }
  if ((socialTimer-=dt)>0) return;
  socialTimer=.8;
  const local=peds.filter(p=>Math.hypot(p.x-player.x,p.z-player.z)<45 && available(p));
  for (const a of local) for (const b of local) {
    const d=Math.hypot(a.x-b.x,a.z-b.z);
    if (d<1 || d>2.8 || losBlocked(a.x,a.z,b.x,b.z)) continue;
    a.friend=b; b.friend=a;
    conversation={a,b,age:0,pair:pick(bubbles)}; return;
  }
}
function updatePeds(dt) {
  socialize(dt);
  // Two neighbours start on the pavement, away from the vehicle lane.
  if (!peds.length && L.HOME) {
    const [x,z]=L.homeSpot, [nx,nz]=L.HOME.nrm;
    const node=nearestNode(pedG,x,z,60);
    for (const k of [6,7.65]) {
      const px=x+nz*k, pz=z-nx*k;
      if (node && !collideCircle(px,pz,.42).hit) spawnPed(px,pz,node);
    }
    socialTimer=0;
    socialize(0);
  }
  // maintain population
  const want = [46, 40, 32, 22][GFX.q] || 30;
  if (peds.length < want) {
    for (let tries = 0; tries < 3 && peds.length < want; tries++) {
      const a = Math.random() * TAU, r = rnd(60, 170); const n = nearestNode(pedG, player.x + Math.cos(a) * r, player.z + Math.sin(a) * r, 60);
      if (n && inBounds(n.x, n.z, 10) && Math.hypot(n.x - player.x, n.z - player.z) > 45) spawnPed(n.x, n.z, n);
    }
  }
  for (let i = peds.length - 1; i >= 0; i--) {
    const p = peds[i]; const dP = Math.hypot(p.x - player.x, p.z - player.z);
    if ((dP > 230 && !p.keep && !p.hostile) || (p.state === 'dead' && (p.deadT -= dt) < 0)) { scene.remove(p.person.g); peds.splice(i, 1); continue; }
    p.person.g.visible = dP < PED_R[GFX.economy ? 2 : GFX.q]; if (p.person.g.visible) { setPersonLod(p.person, dP < 28 ? 0 : 1); setShadowLod(p.person.g, dP < SMALL_SHADOW_R); }
    if (p.state === 'dead') { if (p.vx) { p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 0.9; p.vz *= 0.9; if (Math.abs(p.vx) < 0.1) p.vx = 0; p.person.g.position.set(p.x, 0.25, p.z); } continue; }
    let mvx = 0, mvz = 0, sp = 0;
    if (p.state === 'walk') {
      if (!p.to) { pickNextPed(p); continue; }
      const [tx, tz] = pedTarget(p); const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      if (d < 0.6) { p.from = p.to; pickNextPed(p); }
      else { mvx = dx / d; mvz = dz / d; sp = p.speed; }
      p.waiting = sp>0 && !p.friend && crossingTraffic(p,mvx,mvz,cars);
      if (p.waiting || p.friend) sp=0;
      if (p.friend) p.h+=angDiff(p.h,Math.atan2(p.friend.x-p.x,p.friend.z-p.z))*Math.min(1,dt*6);
    } else if (p.state === 'flee') {
      const dx = p.x - p.tx, dz = p.z - p.tz, d = Math.hypot(dx, dz) || 1; mvx = dx / d; mvz = dz / d; sp = 4.6;
      if ((p.fleeT -= dt) < 0) { p.state = 'walk'; const n = nearestNode(pedG, p.x, p.z, 60); if (n) { p.from = n; pickNextPed(p); } }
    } else if (p.state === 'attack') {
      const tx = player.car ? player.car.x : player.x, tz = player.car ? player.car.z : player.z;
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz) || 1;
      p.h += angDiff(p.h, Math.atan2(dx, dz)) * Math.min(1, dt * 10);
      if (d > 1.15 && !player.car) { mvx = dx / d; mvz = dz / d; sp = 3.9; }
      else if (!player.car && !player.dead) { p.atkT = (p.atkT || 0) - dt; p.person.arms[1].rotation.x = p.atkT > 0.75 ? -1.5 : 0; if (p.atkT <= 0) { p.atkT = rnd(1.2, 1.8); sfx.punch(); L.hurtPlayer(p.armed ? 8 : 4); } }
    } else if (p.state === 'down') { if ((p.downT -= dt) < 0 && p.hostile) { p.state = 'attack'; p.person.g.rotation.x = 0; p.person.g.position.y = 0; continue; } if (p.downT < 0) { p.state = 'flee'; p.fleeT = 6; p.tx = player.x; p.tz = player.z; p.person.g.rotation.x = 0; p.person.g.position.y = 0; } continue; }
    if (sp > 0) {
      p.x += mvx * sp * dt; p.z += mvz * sp * dt;
      const r = collideCircle(p.x, p.z, 0.35, false); p.x = r.x; p.z = r.z;
      const th = Math.atan2(mvx, mvz); p.h += angDiff(p.h, th) * Math.min(1, dt * 8);
    }
    if (!p.person.g.visible) continue;
    p.animDt=(p.animDt||0)+dt;
    if (dP<38 || p.animDt>=.09) {
      animPerson(p.person,sp,p.animDt); p.animDt=0;
      if (p.friend && p.speaking) {
        p.person.arms[0].rotation.x=-0.8+.28*Math.sin(conversation.age*7);
        if (p.person.elbows) p.person.elbows[0].rotation.x=-0.65;
      }
    }
    p.person.g.position.set(p.x, 0, p.z); p.person.g.rotation.y = p.h;
  }
}

// late-bound names used by modules that load earlier
Object.defineProperties(L, { peds: { get: () => peds, configurable: true } });

// world/dayNight.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- day / night
S.gameHour = 10;
const rainGray = new THREE.Color();
const weather = { amt: 0, target: 0, t: 90, thunder: 0, wet: 0 };
const RAIN_N = 2600;
const rainGeo = new THREE.BufferGeometry(); const rainPos = new Float32Array(RAIN_N * 6);
for (let i = 0; i < RAIN_N; i++) { const x = rnd(-40, 40), y = rnd(0, 30), z = rnd(-40, 40); rainPos.set([x, y, z, x, y - 0.7, z], i * 6); }
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaabbcc, transparent: true, opacity: 0.5 }));
rain.frustumCulled = false; rain.visible = false; scene.add(rain);
let rainNoise = null;
function updateWeather(dt) {
  weather.t -= dt;
  if (weather.t <= 0) { weather.target = Math.random() < 0.35 ? rnd(0.6, 1) : 0; weather.t = weather.target ? rnd(60, 150) : rnd(120, 260); if (weather.target) subtitle('Se nubló… ¡aguacero tropical!', 3); }
  weather.amt += clamp(weather.target - weather.amt, -dt * 0.08, dt * 0.08);
  weather.wet = weather.amt > weather.wet ? weather.amt : Math.max(0, weather.wet - dt * 0.006);
  rain.visible = weather.amt > 0.05; rain.material.opacity = 0.55 * weather.amt;
  if (rain.visible) {
    rain.position.set(camera.position.x, camera.position.y - 12, camera.position.z);
    const fall = 28 * dt;
    for (let i = 0; i < RAIN_N; i++) { const o = i * 6; rainPos[o + 1] -= fall; rainPos[o + 4] -= fall; if (rainPos[o + 1] < 0) { rainPos[o + 1] += 30; rainPos[o + 4] += 30; } }
    rainGeo.attributes.position.needsUpdate = true;
    if (weather.amt > 0.7 && Math.random() < dt * 0.04) { weather.thunder = 0.25; setTimeout(() => noiseBurst(2.2, 160, 0.9), rnd(300, 1500)); }
  }
  if (weather.thunder > 0) { weather.thunder -= dt; hemi.intensity += 1.5 * LUX; }
  if (AC) {
    if (!rainNoise) { const n = AC.sampleRate * 2, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const src = AC.createBufferSource(); src.buffer = b; src.loop = true; const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 900; const g = AC.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(master); src.start(); rainNoise = g; }
    rainNoise.gain.value = weather.amt * 0.12;
  }
}
const skyDay = new THREE.Color(0x8ec9ff), skyDusk = new THREE.Color(0xff9a5a), skyNight = new THREE.Color(0x0b1430), skyC = new THREE.Color();

// late-bound names used by modules that load earlier
Object.defineProperties(L, { weather: { get: () => weather, configurable: true } });

// Vehicle input in metres, seconds and radians. Keep AI control independent.
function drive(c, pedal, wheel, hand, dt, wet = 0) {
  const grip = 1 - .24 * wet;
  const before = c.speed;
  const v = Math.abs(c.speed), dir = Math.sign(c.speed);
  const opposing = pedal * dir < 0;
  c.braking = hand || opposing;
  if (hand || opposing || !pedal) {
    const decel = hand ? 15*grip : opposing ? 13*grip * Math.abs(pedal) : 1 + v * .075;
    c.speed = dir * Math.max(0, v - decel * dt);
    if (opposing && !c.speed && dir > 0) c.reverseDelay = .32;
    if (!pedal || hand) c.reverseDelay = 0;
  } else if (pedal < 0 && c.reverseDelay > 0) {
    c.reverseDelay -= dt;
    c.braking = true;
  } else {
    c.reverseDelay = 0;
    const max = pedal > 0 ? c.T.max : Math.min(7, c.T.max);
    c.speed += pedal * (pedal > 0 ? c.T.acc : 4.5) * (1 - v / max) * dt;
  }
  // Limit lateral acceleration at speed while retaining tight parking turns.
  const wb = c.T.l * .6;
  const limit = Math.min(.61, Math.atan(wb * (hand ? 25 : 14*grip) / Math.max(1, v*v)));
  const response = wheel * c.steer <= 0 ? 14 : 8;
  c.steer += (limit * wheel - c.steer) * (1 - Math.exp(-response * dt));
  const yaw = c.speed / wb * Math.tan(c.steer) * dt;
  const mid = c.h + yaw / 2;
  // Lateral momentum decays more slowly on wet pavement and with the rear wheels locked.
  const drift = hand && v > 5;
  const recovery = drift ? 2.8 : 13 - 6*wet;
  c.slip = Math.max(-0.55, Math.min(.55, ((c.slip || 0) - yaw) * Math.exp(-recovery*dt))) * Math.min(1,v/4);
  const smooth = 1 - Math.exp(-8*dt);
  const lateral = yaw*c.speed / Math.max(dt,.001);
  const accel = (c.speed-before)/Math.max(dt,.001);
  const roll = c.type === 'moto' ? -0.028 : .003;
  c.roll = (c.roll||0) + (Math.max(-0.48,Math.min(.48,lateral*roll))-(c.roll||0))*smooth;
  c.pitch = (c.pitch||0) + (-accel*.0028-(c.pitch||0))*smooth;
  c.h += yaw;
  c.x += Math.sin(mid+c.slip) * c.speed * dt;
  c.z += Math.cos(mid+c.slip) * c.speed * dt;
}

let trafficTime=0;

// ---------------------------------------------------------------- traffic AI
function pickNextEdge(c) {
  const n = c.ai.to; let opts = n.adj.filter(e => carG.nodes[e.to] !== c.ai.from);
  if (!opts.length) opts = n.adj; if (!opts.length) { c.ai.from = c.ai.to; return; }
  // prefer going straight-ish
  const dirIn = Math.atan2(n.x - c.ai.from.x, n.z - c.ai.from.z);
  opts.sort((a, b) => Math.abs(angDiff(dirIn, Math.atan2(carG.nodes[a.to].x - n.x, carG.nodes[a.to].z - n.z))) - Math.abs(angDiff(dirIn, Math.atan2(carG.nodes[b.to].x - n.x, carG.nodes[b.to].z - n.z))));
  const e = Math.random() < 0.55 ? opts[0] : pick(opts);
  c.ai.from = n; c.ai.to = carG.nodes[e.to]; c.ai.w = e.w;
}
function spawnTraffic() {
  for (let tries = 0; tries < 6; tries++) {
    const a = Math.random() * TAU, r = rnd(110, 260);
    const n = nearestNode(carG, player.x + Math.cos(a) * r, player.z + Math.sin(a) * r, 70);
    if (!n || !n.adj.length || !inBounds(n.x, n.z, 20)) continue;
    if (Math.hypot(n.x - player.x, n.z - player.z) < 90) continue;
    const e = pick(n.adj), to = carG.nodes[e.to]; const h = Math.atan2(to.x - n.x, to.z - n.z);
    const off = Math.max(1.3, e.w / 4); const px = n.x - Math.cos(h) * off, pz = n.z + Math.sin(h) * off;
    if (cars.some(c => Math.hypot(c.x - px, c.z - pz) < 12)) continue;
    const type = Math.random() < 0.06 ? 'guagua' : pick(['almendron', 'almendron', 'almendron', 'lada', 'lada', 'moskvich', 'moto', 'moto', 'bicitaxi']);
    if (type === 'guagua' && e.w < 9) continue;
    const c = spawnCar(type, px, pz, h); c.ai = { from: n, to, w: e.w }; c.driver = 'ai'; c.cruise = type === 'guagua' ? 8 : type === 'bicitaxi' ? rnd(4, 5.5) : rnd(9, 13); return c;
  }
}
function spawnParked() {
  // parked classic cars along residential streets (persist near player)
  for (let tries = 0; tries < 6; tries++) {
    const a = Math.random() * TAU, r = rnd(70, 200);
    const s = nearestNamedRoad(player.x + Math.cos(a) * r, player.z + Math.sin(a) * r); if (!s || s.t === 'pedestrian' || s.w < 6) continue;
    const L = Math.hypot(s.bx - s.ax, s.bz - s.az); if (L < 12) continue;
    const t = rnd(0.2, 0.8), dx = (s.bx - s.ax) / L, dz = (s.bz - s.az) / L, side = Math.random() < 0.5 ? 1 : -1, off = s.w / 2 - 1.1;
    const x = s.ax + dx * L * t - dz * off * side, z = s.az + dz * L * t + dx * off * side;
    if (!inBounds(x, z, 15) || Math.hypot(x - player.x, z - player.z) < 50 || cars.some(c => Math.hypot(c.x - x, c.z - z) < 7)) continue;
    const h = Math.atan2(dx, dz) + (side < 0 ? Math.PI : 0);
    return spawnCar(pick(['almendron', 'almendron', 'lada', 'moskvich']), x, z, h, { parked: true });
  }
}
function carPhysics(c, thr, steerIn, hand, dt) {
  const T = c.T;
  if (c.driver === 'player') drive(c, thr, steerIn, hand, dt, weather.wet);
  else {
  c.slip = c.roll = c.pitch = 0;
  if (thr > 0) c.speed += (c.speed < -0.5 ? 16 : T.acc * (1 - Math.max(0, c.speed) / T.max)) * thr * dt;
  else if (thr < 0) c.speed -= (c.speed > 0.5 ? 14 : 5) * -thr * dt;
  else c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), (1.2 + Math.abs(c.speed) * 0.08) * dt);
  if (hand) c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), 13 * dt);
  c.speed = clamp(c.speed, -9, T.max);
  const maxSteer = 0.6 * (1 - Math.min(0.55, Math.abs(c.speed) / 60));
  c.steer += (steerIn * maxSteer - c.steer) * Math.min(1, dt * 6);
  const wb = T.l * 0.6;
  c.h += c.speed / wb * Math.tan(c.steer) * dt * (hand && Math.abs(c.speed) > 6 ? 1.6 : 1);
  c.x += Math.sin(c.h) * c.speed * dt; c.z += Math.cos(c.h) * c.speed * dt;
  }
  // building collisions
  const rad = T.w / 2 + 0.05; let hitImpact = 0;
  for (const [cx, cz] of carCircles(c).slice(0, 2)) {
    const r = collideCircle(cx, cz, rad, false);
    if (r.hit) { const dx = r.x - cx, dz = r.z - cz; c.x += dx; c.z += dz; const vn = Math.abs(Math.sin(c.h) * r.nx + Math.cos(c.h) * r.nz); hitImpact = Math.max(hitImpact, Math.abs(c.speed) * vn); }
  }
  if (hitImpact > 2) { dent(c,Math.sign(c.speed),hitImpact); c.speed *= -0.25; damageCar(c, hitImpact * 1.3); if (c === player.car || Math.hypot(c.x - player.x, c.z - player.z) < 40) sfx.crash(hitImpact / 20); }
  else if (hitImpact > 0) c.speed *= 0.9;
}
function damageCar(c, d, force) {
  if (c.burnt) return;
  const now = performance.now();
  if (!force && c.lastDmg && now - c.lastDmg < 400) return;
  c.lastDmg = now; c.hp -= d * 0.6;
  if (c.hp <= 0) {
    c.burnt = true; c.speed = 0; explosion(c.x, c.z);
    c.mesh.g.traverse(o => { if (o.isMesh) o.material = lam('#1a1a1a'); });
    if (Math.hypot(c.x - player.x, c.z - player.z) < 7) L.hurtPlayer(player.car === c ? 120 : 45);
    for (const p of peds) if (p.state !== 'dead' && Math.hypot(p.x - c.x, p.z - c.z) < 6) killPed(p, true);
    for (const o of cars) if (o !== c && !o.burnt && Math.hypot(o.x - c.x, o.z - c.z) < 6) damageCar(o, 40);
    if (c.driver === 'player') ;
    if (c.police) crime(1, c.x, c.z);
    c.burnT = 30;
  }
}
function updateTraffic(dt) {
  trafficTime+=dt;
  const ai = cars.filter(c => c.driver === 'ai' && !c.police).length;
  if (ai < 26 && Math.random() < 0.3) spawnTraffic();
  const parked = cars.filter(c => c.parked).length;
  if (parked < 14 && Math.random() < 0.15) spawnParked();
  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i]; const dP = Math.hypot(c.x - player.x, c.z - player.z);
    if (c !== player.car && !c.mission && !c.keepAlive && dP > 320 && !(c.police && player.stars > 0)) { removeCar(c); continue; }
    if (c.burnt) { c.burnT -= dt; if (Math.random() < dt * 4 && dP < 150) smokePuff(c.x, 1.3, c.z, true); if (c.burnT < 0 && dP > 60) removeCar(c); continue; }
    if ((c.type === 'almendron' || c.type === 'lada' || c.type === 'moskvich' || c.type === 'guagua') && c.driver && Math.abs(c.speed) > 1.5 && dP < 70 && Math.random() < dt * (c.bodyMat && c.bodyMat.map ? 2.4 : 1.0)) { const fx2 = Math.sin(c.h), fz2 = Math.cos(c.h); smokePuff(c.x - fx2 * (c.T.l / 2 + 0.25) - fz2 * 0.5, 0.45, c.z - fz2 * (c.T.l / 2 + 0.25) + fx2 * 0.5, !!(c.bodyMat && c.bodyMat.map), 0.55); }
    if (c.hp < 35 && Math.random() < dt * 5) smokePuff(c.x + Math.sin(c.h) * c.T.l / 2.4, 1.1, c.z + Math.cos(c.h) * c.T.l / 2.4, c.hp < 18);
    if (c.driver === 'ai' && !c.police) driveAI(c, dt);
    else if (c.police && c.driver === 'ai') drivePolice(c, dt);
    else if (c.driver !== 'player' && (c.speed || c.steer || c.roll || c.pitch)) {
      carPhysics(c, 0, 0, true, dt);
      if (Math.abs(c.steer)<.001) c.steer=0;
    }
  }
  // car-car collisions
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j]; if (Math.abs(a.x - b.x) > 14 || Math.abs(a.z - b.z) > 14) continue;
    const ca = carCircles(a), cb = carCircles(b), ra = a.T.w / 2, rb = b.T.w / 2;
    for (const p of ca) for (const q of cb) {
      const dx = q[0] - p[0], dz = q[1] - p[1], d = Math.hypot(dx, dz), m = ra + rb;
      if (d < m && d > 0.001) {
        const push = (m - d) / 2, nx = dx / d, nz = dz / d;
        const wa = a.type === 'guagua' ? 0.2 : 1, wb = b.type === 'guagua' ? 0.2 : 1;
        a.x -= nx * push * wa; a.z -= nz * push * wa; b.x += nx * push * wb; b.z += nz * push * wb;
        const rel = Math.abs(a.speed - b.speed * Math.cos(angDiff(a.h, b.h)));
        if (rel > 3) {
          dent(a, Math.sign(nx*Math.sin(a.h)+nz*Math.cos(a.h)), rel);
          dent(b, -Math.sign(nx*Math.sin(b.h)+nz*Math.cos(b.h)), rel);
          damageCar(a, rel * 0.9); damageCar(b, rel * 0.9);
          if (a === player.car || b === player.car) { sfx.crash(rel / 20); const other = a === player.car ? b : a; if (other.police && rel > 6 && !(other.rammed > performance.now())) { other.rammed = performance.now() + 3000; crime(1, other.x, other.z); } if (other.driver === 'ai') { other.honk = 1; } }
          const avg = (a.speed + b.speed) / 2; a.speed = avg * 0.5; b.speed = avg * 0.5;
        }
      }
    }
  }
  // cars vs peds & player
  for (const c of cars) {
    const sp = Math.abs(c.speed); if (sp < 3 || c.burnt) continue;
    for (const p of peds) {
      if (p.state === 'dead' || Math.abs(p.x - c.x) > 7 || Math.abs(p.z - c.z) > 7) continue;
      for (const q of carCircles(c)) if (Math.hypot(p.x - q[0], p.z - q[1]) < c.T.w / 2 + 0.35) { killPed(p, c === player.car, Math.sin(c.h) * c.speed * 0.8, Math.cos(c.h) * c.speed * 0.8); if (c === player.car) sfx.crash(0.3); break; }
    }
    if (!player.car && c !== player.car && !player.dead) for (const q of carCircles(c)) if (Math.hypot(player.x - q[0], player.z - q[1]) < c.T.w / 2 + 0.4) { L.hurtPlayer(sp * 2.2); const nx = player.x - c.x, nz = player.z - c.z, d = Math.hypot(nx, nz) || 1; player.x += nx / d * 1.2; player.z += nz / d * 1.2; c.speed *= 0.3; sfx.crash(0.3); break; }
  }
}
function obstacleAhead(c, dist) {
  const fx = Math.sin(c.h), fz = Math.cos(c.h); let best = 1e9;
  const test = (x, z, r, length=0) => { const dx = x - c.x, dz = z - c.z; const along = dx * fx + dz * fz; if (along < 0 || along > dist) return; const lat = Math.abs(-dx * fz + dz * fx); if (lat < r) best = Math.min(best, along - length - c.T.l/2); };
  for (const o of cars) if (o !== c && Math.abs(o.x - c.x) < dist + 5 && Math.abs(o.z - c.z) < dist + 5) test(o.x, o.z, (c.T.w + o.T.w) / 2 + 0.22, o.T.l/2);
  if (!player.car) test(player.x, player.z, c.T.w / 2 + 0.8);
  for (const p of peds) if (p.state !== 'dead' && Math.abs(p.x - c.x) < dist && Math.abs(p.z - c.z) < dist) test(p.x, p.z, c.T.w / 2 + 0.5);
  return best;
}
function driveAI(c, dt) {
  const A = c.ai; if (!A || !A.to) { carPhysics(c, 0, 0, true, dt); return; }
  if (c.flee > 0) { c.flee -= dt; }
  const a = A.from, b = A.to; const L = Math.hypot(b.x - a.x, b.z - a.z) || 1; const dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
  const off = Math.max(1.3, (A.w || 7) / 4);
  const t = (c.x - a.x) * dx + (c.z - a.z) * dz;
  if (t > L - 3.5) { pickNextEdge(c); return; }
  // Ease past parked cars only with a clear opposing lane and room before the junction.
  let bypass=0, clear=true;
  if (A.w>=6 && L-t>9) for (const o of cars) {
    if (o===c) continue;
    const along=(o.x-c.x)*dx+(o.z-c.z)*dz;
    if (along < -6 || along>36) continue;
    const side=-(o.x-a.x)*dz+(o.z-a.z)*dx;
    if (o.parked && side>.3 && along<15 && along<L-t-7)
      bypass=Math.max(bypass,Math.min(off+1.1,off-side+(o.T.w+c.T.w)/2+.55));
    else if (!o.parked && side<0 && along>0) clear=false;
  }
  if (!clear && !(c.bypass>.6)) bypass=0;
  c.bypass=(c.bypass||0)+(bypass-(c.bypass||0))*(1-Math.exp(-4*dt));
  const lane=off-c.bypass;
  const look = Math.min(L, t + 7); const tx = a.x + dx * look - dz * lane, tz = a.z + dz * look + dx * lane;
  const want = Math.atan2(tx - c.x, tz - c.z); const da = angDiff(c.h, want);
  let target = c.flee > 0 ? c.cruise * 1.9 : c.cruise;
  // slow before turns
  const rem = L - t; if (rem < 14) { const n2 = b; if (n2.adj.length > 2) target = Math.min(target, 7); }
  if (Math.abs(da) > 0.5) target = Math.min(target, 5);
  const limit=junctionSpeed(c,rem,trafficTime,dt);
  const ob=obstacleAhead(c,24);
  target=Math.min(target,limit,Math.sqrt(Math.max(0,8*(ob-1.6))),c.bypass>.3 ? 5 : Infinity);
  const error=target-c.speed;
  c.braking=error<-0.7;
  const thr=error<0 ? Math.max(-1,error*.35) : Math.min(1,error*.7);
  carPhysics(c, thr, clamp(da * 2.2, -1, 1), false, dt);
  c.speed=Math.max(0,c.speed);
  // stuck recovery: teleport-free — pick next edge if far from path
  if (Math.abs(c.speed) < 0.3 && ob > 10 && target>1) { c.stuck += dt; if (c.stuck > 4) { c.stuck = 0; pickNextEdge(c); } } else c.stuck = 0;
}
// police
function spawnPolice() {
  for (let tries = 0; tries < 8; tries++) {
    const a = Math.random() * TAU, r = rnd(110, 190);
    const n = nearestNode(carG, player.x + Math.cos(a) * r, player.z + Math.sin(a) * r, 80);
    if (!n || !n.adj.length || !inBounds(n.x, n.z, 20) || Math.hypot(n.x - player.x, n.z - player.z) < 80) continue;
    const c = spawnCar('police', n.x, n.z, Math.atan2(player.x - n.x, player.z - n.z)); c.driver = 'ai'; c.path = null; c.pathT = 0; c.shootT = rnd(1, 2); return c;
  }
}
function drivePolice(c, dt) {
  const tx0 = player.car ? player.car.x : player.x, tz0 = player.car ? player.car.z : player.z;
  if (player.stars === 0) { // return to patrol: just drive off slowly
    carPhysics(c, c.speed < 8 ? 1 : 0, 0, false, dt); return;
  }
  const d = Math.hypot(tx0 - c.x, tz0 - c.z);
  let tx = tx0, tz = tz0;
  c.pathT -= dt;
  if (d > 35 || losBlocked(c.x, c.z, tx0, tz0)) {
    if (c.pathT <= 0 || !c.path || !c.path.length) { c.pathT = 1.5; c.path = astar(carG, nearestNode(carG, c.x, c.z, 80), nearestNode(carG, tx0, tz0, 80)); if (c.path) c.path.shift(); }
    if (c.path && c.path.length) { let n = c.path[0]; if (Math.hypot(n.x - c.x, n.z - c.z) < 7) { c.path.shift(); n = c.path[0] || n; } tx = n.x; tz = n.z; }
  }
  const want = Math.atan2(tx - c.x, tz - c.z); let da = angDiff(c.h, want);
  let thr = 1, st = clamp(da * 2.5, -1, 1);
  if (Math.abs(da) > 1.3 && c.speed > 10) thr = -1;
  if (d < 9 && !player.car) thr = c.speed > 1 ? -1 : 0;
  if (c.rev > 0) { c.rev -= dt; thr = -1; st = -st; }
  else if (Math.abs(c.speed) < 1 && d > 10) { c.stuck += dt; if (c.stuck > 1.5) { c.rev = 1.2; c.stuck = 0; } } else c.stuck = 0;
  carPhysics(c, thr, st, false, dt);
  // shooting at 3+ stars
  if (player.stars >= 3 && d < 38 && !player.dead) {
    c.shootT -= dt;
    if (c.shootT < 0) { c.shootT = rnd(0.9, 1.7); if (!losBlocked(c.x, c.z, tx0, tz0)) { sfx.shot(0.5); tracer(new THREE.Vector3(c.x, 1.4, c.z), new THREE.Vector3(tx0 + rnd(-1, 1), 1.2, tz0 + rnd(-1, 1))); if (Math.random() < 0.4) { if (player.car) damageCar(player.car, 6); else L.hurtPlayer(7); } } }
  }
}

// gameplay/actions.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- player actions
function hurtPlayer(d) {
  if (player.dead) return; player.hp -= d;
  if (player.hp <= 0) { player.hp = 0; player.dead = true; die('HOSPITALIZADO', 'Te llevaron al Hospital Militar · −$100', HOSP_SPAWN, 100); }
}
function die(title, sub, spawn, cost) {
  bigMsg(title, sub, '#ff4545', 4); sfx.fail(); L.failMission(); $('fade').style.opacity = 1;
  setTimeout(() => {
    if (player.car) leaveCar(true);
    player.x = spawn[0]; player.z = spawn[1]; player.hp = 100; player.dead = false; player.stars = 0; addMoney(-cost);
    for (const c of cars.filter(c => c.police)) removeCar(c);
    $('fade').style.opacity = 0;
  }, 2500);
}
let bustT = 0;
function checkBusted(dt) {
  if (player.stars === 0 || player.dead) { bustT = 0; return; }
  const near = cars.some(c => c.police && !c.burnt && Math.hypot(c.x - player.x, c.z - player.z) < (player.car ? 7.5 : 6) && Math.abs(c.speed) < 4);
  const slow = !player.car || Math.abs(player.car.speed) < 1.5;
  if (near && slow) { bustT += dt; if (bustT > (player.car ? 2.5 : 1.5)) { bustT = 0; player.dead = true; die('¡DETENIDO!', 'La PNR te llevó a la 4ta Unidad · −10%', PNR_SPAWN, Math.round(player.money * 0.1)); } }
  else bustT = Math.max(0, bustT - dt);
}
function toggleCar() {
  if (player.dead) return;
  if (player.car) { leaveCar(false); return; }
  let best = null, bd = 4.2;
  for (const c of cars) { if (c.burnt) continue; const d = Math.hypot(c.x - player.x, c.z - player.z) - c.T.l / 4; if (d < bd) { bd = d; best = c; } }
  if (!best) return;
  if (best.driver === 'ai') { // jack the driver
    const fx = -Math.cos(best.h), fz = Math.sin(best.h);
    const n = nearestNode(pedG, best.x, best.z, 30); if (n) { const p = spawnPed(best.x + fx * 2.2, best.z + fz * 2.2, n); p.state = 'flee'; p.fleeT = 8; p.tx = best.x; p.tz = best.z; }
    crime(best.police ? 2 : 1, best.x, best.z); sfx.punch();
  } else if (best.parked && !best.owned) { if (Math.random() < 0.3) crime(1, best.x, best.z); }
  best.reverseDelay = 0; best.braking = false;
  best.driver = 'player'; best.ai = null; best.parked = false; player.car = best; best.speed *= 0.3;
  player.person.g.visible = false;
  subtitle(best.T.name + (best.police ? ' (¡robada!)' : ''), 2.5);
  if (radio.on && AC) radio.next = AC.currentTime;
  if (L.mission && L.mission.onCar) L.mission.onCar(best);
}
function leaveCar(force) {
  const c = player.car; if (!c) return;
  if (!force && Math.abs(c.speed) > 6) return;
  const lx = c.x - Math.cos(c.h) * (c.T.w / 2 + 0.7), lz = c.z + Math.sin(c.h) * (c.T.w / 2 + 0.7);
  const r = collideCircle(lx, lz, 0.4); player.x = r.x; player.z = r.z; player.h = c.h; S.camYaw = c.h;
  c.driver = null; c.parked = true; player.car = null; player.person.g.visible = true;
  if (engGain) engGain.gain.value = 0; if (radioGain) radioGain.gain.value = 0;
}
function camForward() { const v = new THREE.Vector3(); camera.getWorldDirection(v); return v; }
function attack(dt) {
  player.punchT -= dt; player.shootT -= dt;
  if (!S.mouseDown || player.car || player.dead) return;
  if ((player.weapon === 0 || player.weapon === 2) && player.punchT <= 0) {
    const isBat = player.weapon === 2;
    player.punchT = isBat ? 0.6 : 0.45; player.person.arms[1].rotation.x = isBat ? -2.4 : -1.5; setTimeout(() => player.person.arms[1].rotation.x = 0, isBat ? 220 : 150);
    const fx = Math.sin(player.h), fz = Math.cos(player.h);
    for (const c of cars) { if (!isBat || c === player.car || c.burnt) continue; if (Math.hypot(c.x - player.x, c.z - player.z) < c.T.w / 2 + 1.6) { damageCar(c, 9, true); sfx.crash(0.3); if (c.driver === 'ai') c.flee = 8; break; } }
    for (const p of peds) { if (p.state === 'dead' || p.state === 'down') continue; const dx = p.x - player.x, dz = p.z - player.z; if (Math.hypot(dx, dz) < (isBat ? 2.2 : 1.6) && dx * fx + dz * fz > 0) { sfx.punch(); p.hits = (p.hits || 0) + (isBat ? 1.6 : 1); if (p.hits >= 3) killPed(p, true, fx * 3, fz * 3); else { p.state = 'down'; p.downT = 3; p.person.g.rotation.x = -Math.PI / 2; p.person.g.position.y = 0.25; crime(Math.random() < 0.25 ? 1 : 0, p.x, p.z); scarePeds(p.x, p.z, 15); } break; } }
  } else if (player.weapon === 1 && player.shootT <= 0) {
    if (player.ammo <= 0) { subtitle('Sin balas', 1); player.weapon = 0; return; }
    player.shootT = 0.28; player.ammo--; sfx.shot();
    const o = camera.position.clone(), dir = camForward();
    let best = 80, hitP = null, hitC = null;
    const raySphere = (cx, cy, cz, r) => { const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz; const b = ox * dir.x + oy * dir.y + oz * dir.z, c2 = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - c2; if (disc < 0) return -1; const t = -b - Math.sqrt(disc); return t > 0 ? t : -1; };
    for (const p of peds) { if (p.state === 'dead') continue; const t = raySphere(p.x, 1.1, p.z, 0.55); if (t > 0 && t < best) { best = t; hitP = p; hitC = null; } }
    for (const c of cars) { if (c === player.car || c.burnt) continue; const t = raySphere(c.x, 0.9, c.z, c.T.w * 0.75); if (t > 0 && t < best) { best = t; hitC = c; hitP = null; } }
    const end = o.clone().addScaledVector(dir, best);
    if (losBlocked(player.x, player.z, end.x, end.z, end.y)) { hitP = hitC = null; }
    tracer(new THREE.Vector3(player.x + Math.sin(player.h) * 0.5, 1.45, player.z + Math.cos(player.h) * 0.5), end);
    if (hitP) killPed(hitP, true, dir.x * 2, dir.z * 2);
    if (hitC) { damageCar(hitC, 22, true); if (hitC.police) crime(2, hitC.x, hitC.z); else if (hitC.driver === 'ai') hitC.flee = 10; }
    scarePeds(player.x, player.z, 40);
    if (cars.some(c => c.police && Math.hypot(c.x - player.x, c.z - player.z) < 50)) crime(1, player.x, player.z);
  }
}
const skidG = new THREE.PlaneGeometry(0.28, 0.7).rotateX(-Math.PI / 2);
const skidM = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55, depthWrite: false });
const skids = []; let skidI = 0;
for (let i = 0; i < 400; i++) { const m = new THREE.Mesh(skidG, skidM); m.visible = false; m.position.y = 0.16; scene.add(m); skids.push(m); }
function dropSkid(c) {
  const fx = Math.sin(c.h), fz = Math.cos(c.h), rx = -fz, rz = fx, back = c.T.l / 2 - 0.9;
  const sides = c.mesh.rider ? [0] : [-1, 1];
  for (const sd of sides) { const m = skids[skidI++ % skids.length]; m.visible = true; m.position.x = c.x - fx * back + rx * sd * (c.T.w / 2 - 0.15); m.position.z = c.z - fz * back + rz * sd * (c.T.w / 2 - 0.15); m.rotation.y = c.h; }
}
let skidSnd = 0;
function updatePlayer(dt) {
  const P = player;
  if (P.dead) return;
  if (P.car) {
    const c = P.car;
    if (c.burnt) { leaveCar(true); return; }
    const thr = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
    const st = (keys.a || keys.arrowleft ? 1 : 0) - (keys.d || keys.arrowright ? 1 : 0);
    carPhysics(c, keys.pedal ?? thr, keys.wheel ?? st, keys[' '], dt);
    P.x = c.x; P.z = c.z; P.h = c.h;
    const sliding = Math.abs(c.speed) > 8 && (keys[' '] || Math.abs(c.slip) > .14 || (thr < 0 && c.speed > 10));
    if (sliding) { dropSkid(c); skidSnd -= dt; if (skidSnd <= 0) { skidSnd = 0.25; noiseBurst(0.25, 3200, 0.12, 6); } }
    engine(c,keys.pedal ?? thr);
    if (c.police && c.speed > 2 && !P.policeWarn) { P.policeWarn = true; }
    return;
  }
  const fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0), str = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  const fx = Math.sin(S.camYaw), fz = Math.cos(S.camYaw), rx = -Math.cos(S.camYaw), rz = Math.sin(S.camYaw);
  let mx = fx * fwd + rx * str, mz = fz * fwd + rz * str; const ml = Math.hypot(mx, mz);
  let sp = 0;
  if (ml > 0) { mx /= ml; mz /= ml; sp = keys.shift ? 7 : 3.2 * (keys.mag || 1); P.x += mx * sp * dt; P.z += mz * sp * dt; if (!P.aim) P.h += angDiff(P.h, Math.atan2(mx, mz)) * Math.min(1, dt * 12); }
  if (P.aim || (S.mouseDown && P.weapon === 1)) P.h = S.camYaw;
  const r = collideCircle(P.x, P.z, 0.4); P.x = r.x; P.z = r.z;
  // cars push player
  for (const c of cars) for (const q of carCircles(c)) { const dx = P.x - q[0], dz = P.z - q[1], d = Math.hypot(dx, dz), m = c.T.w / 2 + 0.4; if (d < m && d > 0.001) { P.x += dx / d * (m - d); P.z += dz / d * (m - d); } }
  if (keys[' '] && P.y === 0) P.vy = 5.5;
  P.vy -= 16 * dt; P.y = Math.max(0, P.y + P.vy * dt); if (P.y === 0) P.vy = 0;
  const pp = P.person; pp.aiming = P.weapon === 1 && (P.aim || S.mouseDown); pp.gun.visible = P.weapon === 1; pp.bat.visible = P.weapon === 2;
  if (pp.aiming) pp.arms[1].rotation.x = -Math.PI / 2;
  animPerson(pp, sp, dt); pp.g.position.set(P.x, P.y, P.z); pp.g.rotation.y = P.h;
  if (engGain) engGain.gain.value = 0;
}

// late-bound names used by modules that load earlier
Object.defineProperties(L, { hurtPlayer: { get: () => hurtPlayer, configurable: true }, toggleCar: { get: () => toggleCar, configurable: true } });

// render/cameraRig.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- camera
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function updateCamera(dt) {
  S.mouseT -= dt;
  const c=player.car;
  if(c) player.aim=false;
  const targetZoom=player.aim?1.42:1;
  if(camera.zoom!==targetZoom){
    camera.zoom+=(targetZoom-camera.zoom)*(1-Math.exp(-16*dt));
    if(Math.abs(camera.zoom-targetZoom)<.001)camera.zoom=targetZoom;
    camera.updateProjectionMatrix();
  }
  player.person.g.visible=!c && life.camera!==1;
  if (life.camera===1) {
    if (c && S.mouseT<=0) {
      S.camYaw+=angDiff(S.camYaw,c.h)*(1-Math.exp(-14*dt));
      S.camPitch+=(.07-S.camPitch)*(1-Math.exp(-9*dt));
    }
    const bike=c && (c.type==='moto'||c.type==='bicitaxi');
    const bus=c?.type==='guagua';
    const h=c?.h??S.camYaw, side=!c||bike?0:bus?.7:.36;
    const front=!c?0:bus?4.7:bike?.1:-0.21;
    const y=!c?1.64+player.y:bus?2.36:bike?1.63:1.26;
    camera.position.set(player.x+Math.sin(h)*front+Math.cos(h)*side,y,player.z+Math.cos(h)*front-Math.sin(h)*side);
    camera.rotation.set(-S.camPitch,S.camYaw+Math.PI,c?.roll||0,'YXZ');
    if(c?.mesh.rider)c.mesh.rider.g.visible=false;
    return;
  }
  let tx = player.x, tz = player.z, ty = 1.6 + player.y, dist = 6.2, height = 2.2;
  if (player.car) {
    const c = player.car; tx = c.x; tz = c.z; ty = 1.4; dist = c.type === 'guagua' ? 16 : 8.5 + Math.abs(c.speed) * 0.08; height = c.type === 'guagua' ? 4.5 : 2.6;
    if (life.camera!==3 && S.mouseT <= 0) { const behind = c.h + c.steer * Math.min(.55, Math.abs(c.speed) / 18); S.camYaw += angDiff(S.camYaw, behind) * (1 - Math.exp(-5 * dt)); S.camPitch += (0.22 - S.camPitch) * Math.min(1, dt * 2); }
  } else if (player.aim) { dist = 3.2; height = 0.8; }
  if (life.camera===2 && !player.aim) { dist*=1.5; height+=4.5; }
  const cp = Math.cos(S.camPitch), sp = Math.sin(S.camPitch);
  let cx = tx - Math.sin(S.camYaw) * dist * cp, cz = tz - Math.cos(S.camYaw) * dist * cp, cy = ty + height * 0.4 + dist * sp;
  if (player.aim && !player.car) { cx += -Math.cos(S.camYaw) * 0.7; cz += Math.sin(S.camYaw) * 0.7; }
  // pull in if a wall is in the way
  const steps = 12;
  for (let i = 1; i <= steps; i++) { const t = i / steps; const x = lerp(tx, cx, t), z = lerp(tz, cz, t); const o = insideObstacle(x, z); if (o && !o.tree && o.h > lerp(ty, cy, t) - 0.5) { const tt = Math.max(0.15, (i - 1.5) / steps); cx = lerp(tx, cx, tt); cz = lerp(tz, cz, tt); cy = lerp(ty, cy, tt) + 0.4; break; } }
  camPos.set(cx, Math.max(0.6, cy), cz);
  camera.position.lerp(camPos, Math.min(1, dt * (player.car ? 10 : 18)));
  camLook.set(tx, ty + (player.aim ? 0.2 : 0), tz);
  if (!player.car) { camLook.x += Math.sin(S.camYaw) * 2; camLook.z += Math.cos(S.camYaw) * 2; camLook.y -= (S.camPitch - 0.28) * 3; }
  if (player.car && life.camera!==3 && S.mouseT <= 0) {
    const lead = Math.min(5, Math.max(0, player.car.speed) * .21);
    camLook.x += Math.sin(player.h) * lead;
    camLook.z += Math.cos(player.h) * lead;
  }
  if(player.aim) camera.rotation.set(-S.camPitch,S.camYaw+Math.PI,0,'YXZ');
  else camera.lookAt(camLook);
}

// gameplay/missions.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- missions
let mission = null;
const marker = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 40, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
marker.position.y = 20; marker.visible = false; scene.add(marker);
const contacts = [];
function mkContact(name, who, re, fallback, gen) {
  const p = findPOI(re, null) || (findBuilding(re) || fallback); const s = streetSpot(p[0], p[1]);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 3, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffcc29, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  m.position.set(s[0], 1.5, s[1]); scene.add(m);
  const lbl = textSprite(who + ' · ' + name, '#ffcc29', 'rgba(0,0,0,0.7)'); lbl.position.set(s[0], 4.2, s[1]); scene.add(lbl);
  const c = { name, who, x: s[0], z: s[1], m, lbl, gen, cool: 0 }; contacts.push(c); return c;
}
function randDest(minD, maxD, fromX, fromZ) {
  const opts = destinations.filter(p => { const d = Math.hypot(p.p[0] - fromX, p.p[1] - fromZ); return d > minD && d < maxD; });
  const p = pick(opts.length ? opts : destinations); const s = streetSpot(p.p[0], p.p[1]); return { name: p.n, x: s[0], z: s[1] };
}
function startMission(m) { mission = m; mission.stage = 0; mission.time = m.time; setStage(0); bigMsg(m.title, m.intro, '#ffcc29', 3.5); }
function setStage(i) {
  mission.stage = i; const st = mission.stages[i];
  if (!st) { completeMission(); return; }
  marker.visible = true; marker.position.x = st.x; marker.position.z = st.z; marker.material.color.set(st.color || 0xffd23f);
  if (st.time) mission.time = st.time;
  $('mtext').textContent = st.text;
  if (st.enter) st.enter();
}
function completeMission() {
  const m = mission; mission = null; marker.visible = false; $('mtext').textContent = ''; $('mtimer').textContent = '';
  S.missionsDone++; if (m.onDone) m.onDone(); addMoney(m.reward); sfx.win(); bigMsg('¡TRABAJO TERMINADO!', '+$' + m.reward + ' · ' + m.title, '#5be37a', 3.5); save();
  if (m.cleanup) m.cleanup();
}
function failMission(reason) {
  if (!mission) return; const m = mission; mission = null; marker.visible = false; $('mtext').textContent = ''; $('mtimer').textContent = '';
  if (reason) { bigMsg('FALLASTE', reason, '#ff4545', 3); sfx.fail(); }
  if (m.cleanup) m.cleanup();
}
function updateMission(dt) {
  for (const c of contacts) { c.m.rotation.y += dt; c.cool -= dt; const show = !mission && c.cool <= 0; c.m.visible = c.lbl.visible = show;
    if (show && !player.dead && Math.hypot(player.x - c.x, player.z - c.z) < 2.5 && (!player.car || Math.abs(player.car.speed) < 3)) { c.cool = 10; startMission(c.gen(c)); } }
  if (!mission) return;
  const st = mission.stages[mission.stage];
  if (mission.time != null) { mission.time -= dt; $('mtimer').textContent = Math.max(0, Math.ceil(mission.time)) + 's'; if (mission.time <= 0) { failMission('Se acabó el tiempo'); return; } } else $('mtimer').textContent = '';
  if (st.check && st.check() === false) return;
  const r = st.r || 4;
  if (Math.hypot(player.x - st.x, player.z - st.z) < r && (!st.needCar || player.car) && (!st.slow || !player.car || Math.abs(player.car.speed) < 4)) { if (st.done) st.done(); sfx.coin(); setStage(mission.stage + 1); }
  if (mission && mission.fail && mission.fail()) failMission(mission.failMsg || 'Misión fallida');
}
function genDelivery(c) {
  const a = randDest(80, 400, c.x, c.z), b = randDest(250, 700, a.x, a.z);
  const goods = pick(['un saco de pan', 'una caja de cervezas Cristal', 'diez libras de malanga', 'un cake de cumpleaños', 'una pierna de puerco', 'un ventilador arreglado', 'un paquete de café', 'medicinas para la vecina']);
  const d = Math.hypot(a.x - player.x, a.z - player.z) + Math.hypot(b.x - a.x, b.z - a.z);
  return { title: 'Mandado de ' + c.who, intro: `Recoge ${goods} en ${a.name}`, reward: Math.round(80 + d * 0.35), time: Math.round(d / 8 + 40),
    stages: [{ x: a.x, z: a.z, text: `Recoge ${goods} en ${a.name}` }, { x: b.x, z: b.z, text: `Lleva ${goods} a ${b.name}` }] };
}
let taxiPed = null;
function genTaxi(c) {
  const a = randDest(60, 350, c.x, c.z), b = randDest(300, 800, a.x, a.z);
  const who = pick(['una turista italiana', 'el profe de matemáticas', 'una embarazada apurada', 'un pelotero del Villa Clara', 'la abuela Cuca', 'un yuma perdido']);
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const m = { title: 'Botero: ' + c.who, intro: 'Consigue un carro y recoge a ' + who, reward: Math.round(120 + d * 0.5), time: null,
    stages: [
      { x: a.x, z: a.z, needCar: true, slow: true, text: `Busca un carro y recoge a ${who} en ${a.name}`, enter() { const n = nearestNode(pedG, a.x, a.z, 40); if (n) { taxiPed = spawnPed(a.x, a.z, n); taxiPed.state = 'down'; taxiPed.downT = 1e9; taxiPed.person.g.rotation.x = 0; taxiPed.person.g.position.y = 0; taxiPed.keep = true; } }, done() { if (taxiPed) { scene.remove(taxiPed.person.g); peds.splice(peds.indexOf(taxiPed), 1); taxiPed = null; } subtitle('— ¡Dale, que voy apurado!', 2.5); } },
      { x: b.x, z: b.z, needCar: true, slow: true, time: Math.round(d / 9 + 30), text: `Lleva a ${who} hasta ${b.name}` }],
    fail: () => player.car && player.car.hp < 15, failMsg: 'Destrozaste el carro con el pasajero dentro', cleanup() { if (taxiPed) { scene.remove(taxiPed.person.g); const i = peds.indexOf(taxiPed); if (i >= 0) peds.splice(i, 1); taxiPed = null; } } };
  return m;
}
function genRace(c) {
  // random walk on car graph from contact
  let n = nearestNode(carG, c.x, c.z, 80), prev = null; const pts = []; let acc = 0, last = [n.x, n.z];
  for (let i = 0; i < 120 && pts.length < 8; i++) {
    let opts = n.adj.filter(e => carG.nodes[e.to] !== prev); if (!opts.length) opts = n.adj; if (!opts.length) break;
    const nx = carG.nodes[pick(opts).to]; prev = n; n = nx; acc += Math.hypot(n.x - last[0], n.z - last[1]); last = [n.x, n.z];
    if (acc > 120 && inBounds(n.x, n.z, 20)) { pts.push([n.x, n.z]); acc = 0; }
  }
  let total = 0, px = c.x, pz = c.z; for (const p of pts) { total += Math.hypot(p[0] - px, p[1] - pz); px = p[0]; pz = p[1]; }
  return { title: 'Piquete de ' + c.who, intro: 'Carrera clandestina: pasa por todos los puntos', reward: Math.round(150 + total * 0.4), time: Math.round(total / 13 + 25),
    stages: [{ x: c.x, z: c.z, r: 6, needCar: true, text: 'Consigue un carro y vuelve al punto de salida', time: 9999 }].concat(pts.map((p, i) => ({ x: p[0], z: p[1], r: 8, needCar: true, color: 0x3fa9ff, text: `Punto ${i + 1} de ${pts.length}`, time: i === 0 ? Math.round(total / 13 + 25) : undefined }))) };
}
function genSteal(c) {
  const garage = { x: c.x, z: c.z };
  let target = null; const color = pick(['#d7263d', '#2e86ab', '#f4d35e', '#1b998b', '#ff7eb6']);
  const cname = { '#d7263d': 'rojo', '#2e86ab': 'azul', '#f4d35e': 'amarillo', '#1b998b': 'verde', '#ff7eb6': 'rosado' }[color];
  const spot = randDest(250, 600, c.x, c.z);
  const m = { title: 'Encargo de ' + c.who, intro: `Róbate el almendrón ${cname} parqueado cerca de ${spot.name}`, reward: 450, time: null,
    stages: [
      { x: spot.x, z: spot.z, r: 6, text: `Busca el almendrón ${cname} cerca de ${spot.name}`, enter() { const s = nearestNamedRoad(spot.x, spot.z); let x = spot.x, z = spot.z, h = 0; if (s) { const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1; h = Math.atan2(s.bx - s.ax, s.bz - s.az); x += -(s.bz - s.az) / L * (s.w / 2 - 1.1); z += (s.bx - s.ax) / L * (s.w / 2 - 1.1); } target = spawnCar('almendron', x, z, h, { color, parked: true, mission: true }); }, check() { if (player.car === target) { setStage(1); return false; } return true; }, done() { } },
      { x: garage.x, z: garage.z, r: 6, needCar: true, slow: true, text: `Llévale el carro a ${c.who} sin romperlo mucho`, enter() { player.stars = Math.max(player.stars, 2); bigMsg('', 'El dueño llamó a la PNR', '#fff', 2); }, check() { return player.car === target; } }],
    fail: () => target && target.burnt, failMsg: 'El carro quedó hecho chatarra',
    cleanup() { if (target && player.car !== target) target.mission = false; if (target && player.car === target && mission === null) { /* delivered */ const t = target; setTimeout(() => { if (player.car === t) leaveCar(true); t.mission = false; t.parked = true; }, 50); addMoney(Math.round(target.hp * 1.5)); } } };
  return m;
}
function genEvade(c) {
  return { title: 'Prueba de ' + c.who, intro: 'Gánate 3 estrellas y piérdele el rastro a la PNR', reward: 600, time: null,
    stages: [{ x: 0, z: 0, r: -1, text: 'Consigue 3 estrellas de búsqueda', check() { if (player.stars >= 3) { setStage(1); return false; } marker.visible = false; return false; } },
      { x: 0, z: 0, r: -1, text: 'Piérdele el rastro a la policía', enter() { marker.visible = false; }, check() { if (player.stars === 0) { completeMission(); } return false; } }] };
}

// late-bound names used by modules that load earlier
Object.defineProperties(L, { mission: { get: () => mission, configurable: true }, failMission: { get: () => failMission, configurable: true } });

const distance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);
const networks = new Map();
// Snap to segments, so a destination halfway along a long block doesn't
// send the driver to the next intersection and back.
function snap(graph, point) {
  if (!networks.has(graph)) {
    const edges = [];
    for (const a of graph.nodes) for (const e of a.adj) {
      const b = graph.nodes[e.to];
      if (inBounds(a.x,a.z) && inBounds(b.x,b.z)) edges.push({a,b});
    }
    networks.set(graph, edges);
  }
  let best = Infinity, hits = [];
  for (const {a,b} of networks.get(graph)) {
    const p = segClosest(point.x,point.z,a.x,a.z,b.x,b.z);
    if (p.d < best - .001) { hits = []; best = p.d; }
    if (p.d <= best + .001) hits.push({a,b,x:p.x,z:p.z,t:p.t});
  }
  return hits;
}

function route(from, to, driving) {
  const graph = driving ? carG : pedG;
  const starts = snap(graph, from), ends = snap(graph, to);
  const open = new Map(), costs = new Map(), prev = new Map();
  let length = Infinity, path = [];
  function visit(n, cost, parent) {
    if (cost >= (costs.get(n) ?? Infinity)) return;
    costs.set(n,cost);
    open.set(n,cost + distance(n,to));
    prev.set(n,parent);
  }
  for (const start of starts) {
    visit(start.b,distance(start,start.b),start);
    if (!start.t) visit(start.a,0,start);
    for (const end of ends) {
      if (start.a === end.a && start.b === end.b && start.t <= end.t) {
        length = distance(start,end);
        path = [start,end];
      }
    }
  }
  while (open.size) {
    let n, min = Infinity;
    for (const [node,f] of open) if (f < min) { n = node; min = f; }
    if (min >= length + distance(ends[0],to) + .002) break;
    open.delete(n);
    for (const end of ends) {
      if (end.a !== n && !(end.t === 1 && end.b === n)) continue;
      const total = costs.get(n) + distance(n,end);
      if (total >= length) continue;
      length = total;
      path = [end];
      for (let p = n; p; p = prev.get(p)) path.unshift(p);
    }
    for (const e of n.adj) {
      const next = graph.nodes[e.to];
      if (inBounds(next.x,next.z)) visit(next,costs.get(n)+distance(n,next),n);
    }
  }
  // Disconnected courtyards and private lanes: stop on the nearest reachable
  // street and distinguish the remaining approach from the road route.
  if (!path.length) {
    let gap = 95;
    for (const [a,cost] of costs) for (const e of a.adj) {
      const b = graph.nodes[e.to];
      if (!inBounds(b.x,b.z)) continue;
      const p = segClosest(to.x,to.z,a.x,a.z,b.x,b.z);
      const total = cost + distance(a,p);
      if (p.d > gap || (p.d === gap && total >= length)) continue;
      gap = p.d;
      length = total;
      path = [{x:p.x,z:p.z}];
      for (let n=a;n;n=prev.get(n)) path.unshift(n);
    }
  }
  if (!path.length) return {path:[], length:distance(from,to), cue:'Sin ruta · en línea recta'};
  length += distance(from,path[0]) + distance(path.at(-1),to);
  path = path.filter((p,i) => !i || distance(p,path[i-1]) > .01);
  let cue = '↑ Sigue recto', ahead = distance(from,path[0]);
  if (driving && path.length > 1 && Math.cos(from.h - bearing(path[0],path[1])) < -0.55)
    cue = '↶ Da la vuelta';
  else if (ahead > 12) cue = 'Acércate a la ruta';
  else if (path.length < 2 || length < 18) cue = 'Destino cerca';
  else for (let i=1; i<path.length-1; i++) {
    ahead += distance(path[i-1],path[i]);
    const d = bearing(path[i],path[i+1]) - bearing(path[i-1],path[i]);
    if (Math.cos(d) > .79 || ahead < 2) continue;
    cue = (Math.sin(d) > 0 ? '← Izquierda' : '→ Derecha') + ' en ' + Math.round(ahead) + ' m';
    break;
  }
  const gap = distance(path.at(-1),to);
  if (driving && gap > 10 && length-gap < 10) cue = 'A pie · ' + Math.round(gap) + ' m';
  return {path,length,cue,gap};
}
function bearing(a,b) { return Math.atan2(b.x-a.x,b.z-a.z); }

// gameplay/shops.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- shops at real cafeterias / bodegas
const MENU = { cafe: ['un café cubano', 6, 12], fast_food: ['un pan con croqueta', 15, 30], bakery: ['una flauta de pan', 8, 15], ice_cream: ['un helado de fresa', 10, 20], convenience: ['un refresco de lata', 12, 20], restaurant: ['un plato de congrí con masas', 45, 60], bar: ['una cerveza fría', 20, 10], pastry: ['un cake de guayaba', 12, 25] };
const shops = [];
{
  const ringG = new THREE.RingGeometry(0.9, 1.2, 20); ringG.rotateX(-Math.PI / 2);
  const ringM = new THREE.MeshBasicMaterial({ color: 0x5be37a, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  for (const p of M.pois) {
    const item = MENU[p.k]; if (!item || !inBounds(p.p[0], p.p[1], 10)) continue;
    const r = collideCircle(p.p[0], p.p[1], 0.6); const m = new THREE.Mesh(ringG, ringM); m.position.set(r.x, 0.2, r.z); scene.add(m);
    shops.push({ name: p.n, item, x: r.x, z: r.z, m });
  }
}
// hand-painted signboards over the real shops, mounted on the facade of the nearest house
const shopSigns = [];
{
  const PAL = [['#f4e9c8', '#7a1f1f'], ['#1f4e79', '#ffffff'], ['#2f6b4f', '#f6e7b0'], ['#c0392b', '#fff4d6'], ['#f1c40f', '#3b2a10'], ['#ffffff', '#1a1a1a']];
  const used = new Set();
  for (const sh of shops) {
    let best = null, bd = 18;
    obsGrid.query(sh.x - 18, sh.z - 18, sh.x + 18, sh.z + 18, tmpB);
    for (const o of tmpB) { if (!o.dir || used.has(o)) continue; const fx = o.c[0] - o.nrm[0] * o.dp / 2, fz = o.c[1] - o.nrm[1] * o.dp / 2; const d = Math.hypot(fx - sh.x, fz - sh.z); if (d < bd) { bd = d; best = o; } }
    if (!best) continue; used.add(best);
    const [bg, fg] = pick(PAL);
    const c = document.createElement('canvas'); c.width = 512; c.height = 112; const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 112); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, 496, 96);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 54; g.font = `bold ${fs}px Georgia, serif`; while (g.measureText(sh.name).width > 470 && fs > 22) { fs -= 2; g.font = `bold ${fs}px Georgia, serif`; } g.fillText(sh.name, 256, 58);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.12})`; g.fillRect(Math.random() * 512, Math.random() * 112, 2, 2); } // weathering
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const w = Math.min(best.fw - 0.6, 4.2);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, w * 112 / 512, 0.06), [lam('#3a2a1a'), lam('#3a2a1a'), lam('#3a2a1a'), lam('#3a2a1a'), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), lam('#3a2a1a')]);
    const [nx, nz] = best.nrm, [cx, cz] = best.c; m.position.set(cx - nx * (best.dp / 2 + 0.06), Math.min(best.h - 0.4, 3.0), cz - nz * (best.dp / 2 + 0.06)); m.rotation.y = Math.atan2(-nx, -nz); m.castShadow = true;
    scene.add(m); shopSigns.push(m);
  }
  // CDR plaques (small round committee signs) on some house fronts
  const cc = document.createElement('canvas'); cc.width = cc.height = 64; const cg = cc.getContext('2d');
  cg.fillStyle = '#f2efe4'; cg.beginPath(); cg.arc(32, 32, 30, 0, TAU); cg.fill(); cg.strokeStyle = '#1f4e9c'; cg.lineWidth = 4; cg.stroke(); cg.fillStyle = '#1f4e9c'; cg.font = 'bold 20px Arial'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText('CDR', 32, 26); cg.fillStyle = '#c8102e'; cg.font = 'bold 13px Arial'; cg.fillText('Zona ' + (1 + Math.floor(Math.random() * 40)), 32, 44);
  const ct = new THREE.CanvasTexture(cc); ct.colorSpace = THREE.SRGBColorSpace;
  const cm = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.6 }); const cgeo = new THREE.CircleGeometry(0.22, 20);
 for (const h of houses) { if (srnd() > 0.035) continue; const [nx, nz] = h.nrm, [dx, dz] = h.dir, [cx, cz] = h.c; const p = new THREE.Mesh(cgeo, cm); p.position.set(cx - nx * (h.dp / 2 + 0.02) + dx * (h.fw / 2 - 0.6), 2.3, cz - nz * (h.dp / 2 + 0.02) + dz * (h.fw / 2 - 0.6)); p.rotation.y = Math.atan2(-nx, -nz); scene.add(p); }
}
let nearShop = null;
function updateShops() {
  nearShop = null; if (player.car || player.dead) return;
  for (const s of shops) { const d = Math.hypot(s.x - player.x, s.z - player.z); s.m.visible = d < 120; if (d < 1.8) nearShop = s; }
  if (L.flat && Math.hypot(player.x-L.flat.x,player.z-L.flat.z)<3 && S.subT<=.2) subtitle('Casa del patio · E',.6);
  if (nearHome() && S.subT <= 0.2) subtitle('Tu casa · E · Entrar en casa', 0.5);
  if (nearShop && S.subT <= 0.2) subtitle(nearShop.name + ' · E · Entrar · ' + nearShop.item[0] + ' ($' + nearShop.item[1] + ')', 0.5);
}
const HOME = (() => { let best = null, bd = 1e9; for (const h of houses) { const d = Math.hypot(h.c[0] - 10, h.c[1] - 10); if (d < bd && h.floors === 1 && !h.porch && !h.gable) { const fx = h.c[0] - h.nrm[0] * (h.dp / 2 + 2), fz = h.c[1] - h.nrm[1] * (h.dp / 2 + 2); obsGrid.query(fx - 6, fz - 6, fx + 6, fz + 6, tmpB); if (tmpB.some(o => o.tree && Math.hypot(o.cx - fx, o.cz - fz) < 6)) continue; bd = d; best = h; } } return best; })();
const homeSpot = HOME ? [HOME.c[0] - HOME.nrm[0] * (HOME.dp / 2 + 1.0), HOME.c[1] - HOME.nrm[1] * (HOME.dp / 2 + 1.0)] : [5, 5];
{
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.35, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3fa9ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  ring.position.set(homeSpot[0], 0.2, homeSpot[1]); scene.add(ring);
  const lbl = textSprite('Tu casa · E · Entrar', '#9fd3ff', 'rgba(0,0,0,0.7)'); lbl.scale.multiplyScalar(0.5); lbl.position.set(homeSpot[0], 4.6, homeSpot[1]); scene.add(lbl);
}
const nearHome = () => !player.car && Math.hypot(player.x - homeSpot[0], player.z - homeSpot[1]) < 3.2;
function sleepAtHome() {
  if (player.stars > 0) { subtitle('No puedes dormir con la policía detrás de ti', 2); return; }
  $('fade').style.opacity = 1;
  setTimeout(() => { S.gameHour = (S.gameHour + 8) % 24; S.envT = 0; player.hp = 100; save(); $('fade').style.opacity = 0; bigMsg('PARTIDA GUARDADA', 'Dormiste 8 horas en tu casa', '#9fd3ff', 2.5); }, 900);
}

// late-bound names used by modules that load earlier
Object.defineProperties(L, { nearShop: { get: () => nearShop, configurable: true }, HOME: { get: () => HOME, configurable: true }, homeSpot: { get: () => homeSpot, configurable: true }, nearHome: { get: () => nearHome, configurable: true }, sleepAtHome: { get: () => sleepAtHome, configurable: true } });

// ui/minimap.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- minimap
const MM_S = 1.15, MM_SIZE = 2048, MM_OFF = 1024 / MM_S;
const mapCanvas = document.createElement('canvas'); mapCanvas.width = mapCanvas.height = MM_SIZE;
(function drawMap() {
  const g = mapCanvas.getContext('2d'); const X = x => (x + MM_OFF) * MM_S, Z = z => (z + MM_OFF) * MM_S;
  g.fillStyle = '#4c5a3e'; g.fillRect(0, 0, MM_SIZE, MM_SIZE);
  const AC2 = { park: '#3f7a35', garden: '#3f7a35', grass: '#4d8040', pitch: '#3f7a35', parking: '#666', industrial: '#6c675d', cemetery: '#567a50', school: '#7a6e55', hospital: '#7a7066' };
  for (const a of M.areas) { g.fillStyle = AC2[a.k] || '#55634a'; g.beginPath(); a.p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.fill(); }
  g.fillStyle = '#8b8577'; for (const o of obstacles) { if (o.tree) continue; g.beginPath(); o.pts.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.fill(); }
  g.strokeStyle = '#4a7f9a'; g.lineWidth = 3; for (const w of M.water) { g.beginPath(); w.p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.stroke(); }
  g.lineCap = g.lineJoin = 'round';
  for (const pass of [0, 1]) for (const r of M.roads) { g.strokeStyle = pass ? (r.t === 'secondary' ? '#f2e2a0' : r.t === 'pedestrian' ? '#d8c3a5' : '#e8e8e8') : '#222'; g.lineWidth = (r.w + (pass ? 0 : 2.5)) * MM_S; g.beginPath(); r.p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.stroke(); }
  g.strokeStyle = '#333'; g.setLineDash([6, 6]); g.lineWidth = 3; for (const r of M.rails) if (r.t === 'rail') { g.beginPath(); r.p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.stroke(); } g.setLineDash([]);
})();
const mm = $('mm').getContext('2d');
function blip(g, x, y, col, r = 5, shape) { g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); if (shape === 'sq') g.rect(x - r, y - r, 2 * r, 2 * r); else g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); }
function drawMinimap() {
  refresh();
  const car = player.car;
  const speed = car ? (car.speed < -0.05 ? 'R ' : car.braking ? 'FRENO ' : 'D ') + Math.round(Math.abs(car.speed)*3.6)+' km/h' : '';
  if ($('speed').textContent !== speed) $('speed').textContent = speed;
  const W = 210, R = 105, zoom = player.car ? 0.85 + Math.min(0.5, Math.abs(player.car.speed) / 60) : 0.75;
  mm.save(); mm.fillStyle = '#4c5a3e'; mm.fillRect(0, 0, W, W);
  mm.translate(R, R); mm.rotate(S.camYaw + Math.PI); mm.scale(1 / zoom, 1 / zoom);
  const px = (player.x + MM_OFF) * MM_S, pz = (player.z + MM_OFF) * MM_S;
  mm.drawImage(mapCanvas, -px, -pz);
  mm.restore();
  const toMM = (x, z) => { const dx = (x - player.x) * MM_S / zoom, dz = (z - player.z) * MM_S / zoom; const a = S.camYaw + Math.PI; const rx = dx * Math.cos(a) - dz * Math.sin(a), rz = dx * Math.sin(a) + dz * Math.cos(a); return [rx, rz]; };
  drawRoute(mm,(x,z)=>{const [a,b]=toMM(x,z); return [R+a,R+b];},5);
  const edge = (x, z, col, r, shape) => { let [a, b] = toMM(x, z); const d = Math.hypot(a, b); if (d > R - 8 && col !== "#36ffda" && !["#ff3030","#3060ff","#ffd23f","#ffcc29"].includes(col)) return; if (d > R - 8) { a = a / d * (R - 8); b = b / d * (R - 8); } blip(mm, R + a, R + b, col, r, shape); };
  for (const c of cars) if (c.police && !c.burnt) edge(c.x, c.z, Math.floor(performance.now() / 250) % 2 ? '#ff3030' : '#3060ff', 4);
  if (!mission) for (const c of contacts) if (c.cool <= 0) edge(c.x, c.z, '#ffcc29', 6, 'sq');
  if (mission && marker.visible) edge(marker.position.x, marker.position.z, mission.stages[mission.stage] && mission.stages[mission.stage].color === 0x3fa9ff ? '#3fa9ff' : '#ffd23f', 6);
  edge(HOSP_SPAWN[0], HOSP_SPAWN[1], '#ff6b8a', 4, 'sq'); edge(L.homeSpot[0], L.homeSpot[1], '#3fa9ff', 5, 'sq'); for (const g of L.garages) edge(g.x, g.z, '#ff8c1a', 4, 'sq');
  for (const p of pickups) if (p.kind !== 'cash' && !p.respawn) edge(p.x, p.z, p.kind === 'gun' ? '#ccc' : '#ff3b6b', 3.5);
  if (target) edge(target.x,target.z,"#36ffda",7);
  for (const c of cars) if (c.owned && c.parked && !c.burnt) edge(c.x,c.z,'#7cf7ff',5,'sq');
  // player arrow
  mm.save(); mm.translate(R, R); const rel = S.camYaw - player.h; mm.rotate(rel); mm.fillStyle = '#fff'; mm.strokeStyle = '#000'; mm.lineWidth = 2;
  mm.beginPath(); mm.moveTo(0, -9); mm.lineTo(6, 7); mm.lineTo(0, 3); mm.lineTo(-6, 7); mm.closePath(); mm.fill(); mm.stroke(); mm.restore();
  // north marker
  const [nx, nz] = toMM(player.x, player.z - 1000); const d = Math.hypot(nx, nz); mm.fillStyle = '#fff'; mm.font = 'bold 14px Roboto Condensed'; mm.textAlign = 'center'; mm.textBaseline = 'middle'; mm.fillText('N', R + nx / d * (R - 12), R + nz / d * (R - 12));
}

function navigateTo(place) {
  waypoint=place ? {name:place.name,x:place.x,z:place.z} : null;
  refresh(true);
}
let waypoint, target, trip, origin, lastTime = 0;
const goal = () => mission && marker.visible ? {x:marker.position.x,z:marker.position.z,name:'Objetivo de misión',color:'#ffd23f'} : null;
const metres = d => d < 1000 ? Math.round(d)+' m' : (d/1000).toFixed(1)+' km';
function refresh(force = false) {
  if (!force && waypoint && distance(player,waypoint) < (player.car ? 6 : 2.5)) {
    L.subtitle('Has llegado · '+waypoint.name, 3);
    waypoint = null;
  }
  const next = waypoint || goal();
  if (!next) {
    target = trip = null;
    if ($('guide').textContent) $('guide').textContent = '';
    return;
  }
  const now = performance.now();
  if (!force && target && !distance(next,target) && origin.car === player.car &&
      (now-lastTime < 225 || (distance(player,origin)<.7 && Math.abs(player.h-origin.h)<.4))) return;
  target = next;
  lastTime = now;
  origin = {x:player.x,z:player.z,h:player.h,car:player.car};
  trip = route(origin,target,!!player.car);
  $('guide').textContent = trip.cue+'\n'+metres(trip.length)+' · '+target.name;
}
function drawRoute(g, project, width) {
  if (!trip) return;
  const line = (points,dashed) => {
    g.beginPath();
    points.forEach((p,i) => {
      const [x,y] = project(p.x,p.z);
      if (i) g.lineTo(x,y); else g.moveTo(x,y);
    });
    g.setLineDash(dashed ? [4,6] : []);
    g.lineWidth = width+3; g.strokeStyle = '#07263b'; g.stroke();
    g.lineWidth = width; g.strokeStyle = '#36ffda'; g.stroke();
  };
  g.save(); g.lineJoin = g.lineCap = 'round';
  if (trip.path.length) {
    line(trip.path,false);
    line([player,trip.path[0]],true);
    line([trip.path.at(-1),target],true);
  } else line([player,target],true);
  g.restore();
}

const canvas = $('bm'), list = $('places');
let cx, cz, zoom, scale, w, h, places$1;
const project = (x,z) => [w/2+(x-cx)*scale,h/2+(z-cz)*scale];
const unproject = (x,y) => ({x:cx+(x-w/2)/scale,z:cz+(y-h/2)/scale});
function options() {
  const spot = (name,x,z,color) => ({name,x,z,color});
  places$1 = [
    goal(),...(L.flat ? [spot(L.flat.name,L.flat.x,L.flat.z,'#c7a6ff')] : []),...cars.filter(c=>c.owned && c.parked && !c.burnt).map(c=>spot(c.T.name,c.x,c.z,'#7cf7ff')),
    spot('Tu casa',...L.homeSpot,'#6abaff'),
    spot('Hospital Militar',...HOSP_SPAWN,'#ff778e'),
    spot('4ta Unidad PNR',...PNR_SPAWN,'#789bff'),
    ...L.garages.map((p,i)=>spot('Taller '+(i+1),p.x,p.z,'#ff9636')),
    ...contacts.filter(c=>!mission && c.cool<=0).map(c=>spot('Trabajo · '+c.who,c.x,c.z,'#ffd23f')),
    ...lights.filter((_,i)=>i%4===0).map((l,i)=>spot('Semáforo '+(i+1),l.b.x,l.b.z,'#ffb573')),
    ...shops.map(c=>spot(c.name || 'Comercio',c.x,c.z,'#84eda0'))
  ].filter(Boolean);
  list.replaceChildren(new Option('Elegir lugar…',''));
  places$1.forEach((p,i)=>list.add(new Option(p.name,i)));
}
function drawBigMap(opening = false) {
  if (!showMap) return;
  if (opening) { cx = cz = 0; zoom = 1; options(); refresh(true); }
  const pixel = Math.min(2,devicePixelRatio);
  w = canvas.clientWidth; h = canvas.clientHeight;
  if (!w || !h) return;
  scale = Math.min(w/1760,h/1660)*zoom;
  cx = clamp(cx,-840,840); cz = clamp(cz,-790,790);
  if (canvas.width !== Math.round(w*pixel) || canvas.height !== Math.round(h*pixel)) {
    canvas.width = Math.round(w*pixel); canvas.height = Math.round(h*pixel);
  }
  const g = canvas.getContext('2d');
  g.setTransform(pixel,0,0,pixel,0,0);
  g.fillStyle = '#142731'; g.fillRect(0,0,w,h);
  const [left,top] = project(-MM_OFF,-MM_OFF);
  g.drawImage(mapCanvas,left,top,2*MM_OFF*scale,2*MM_OFF*scale);
  drawRoute(g,project,5);
  const boxes = [];
  function label(name,x,y,color,size=13) {
    g.font = 'bold '+size+'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const half = g.measureText(name).width/2+5;
    if (x<half || x>w-half || y<12 || y>h-12 || boxes.some(b=>Math.abs(x-b.x)<half+b.half && Math.abs(y-b.y)<19)) return false;
    boxes.push({x,y,half});
    g.lineWidth = 3; g.strokeStyle = '#0c1824'; g.strokeText(name,x,y);
    g.fillStyle = color; g.fillText(name,x,y);
    return true;
  }
  if (target) {
    const [x,y] = project(target.x,target.z);
    label(target.name,x,y-19,'#54ffda',15);
  }
  for (const p of places$1) {
    const [x,y] = project(p.x,p.z);
    if (target && distance(p,target)<.1) continue;
    blip(g,x,y,p.color,6);
    if (zoom>1.5 || p.color !== '#84eda0') label(p.name,x,y+17,p.color);
  }
  const named = new Set();
  for (const r of M.roads) {
    if (!r.n || named.has(r.n) || (zoom<2 && !['primary','secondary','tertiary'].includes(r.t))) continue;
    for (let i=1;i<r.p.length;i++) {
      const [a,b]=r.p[i-1], [c,d]=r.p[i];
      if (!inBounds((a+c)/2,(b+d)/2)) continue;
      if (label(r.n,...project((a+c)/2,(b+d)/2),'#f4f4ed',12)) { named.add(r.n); break; }
    }
  }
  if (target) {
    const [x,y] = project(target.x,target.z);
    blip(g,x,y,'#36ffda',10); blip(g,x,y,'#102637',4);
  }
  g.save(); g.translate(...project(player.x,player.z)); g.rotate(Math.PI-player.h);
  g.fillStyle='#fff'; g.strokeStyle='#071522'; g.lineWidth=2.5;
  g.beginPath(); g.moveTo(0,-13); g.lineTo(9,10); g.lineTo(0,6); g.lineTo(-9,10); g.closePath(); g.fill(); g.stroke(); g.restore();
  g.fillStyle='#0a1624dc'; g.fillRect(10,h-39,100,29);
  g.fillStyle='#fff'; g.textAlign='left'; g.font='bold 13px Arial';
  g.fillText('↑ N   ·   '+zoom.toFixed(1)+'×',20,h-20);
  $('trip').textContent = target ? target.name+' · '+metres(trip.length)+(trip.path.length ? (player.car && trip.gap>10 ? ' · Últimos '+metres(trip.gap)+' a pie' : '') : ' en línea recta') : 'Sin destino';
  $('clear').hidden = !waypoint;
}
function choose(p) {
  waypoint = p;
  refresh(true);
  if (p && list.value !== "") { cx = cz = 0; zoom = 1; }
  drawBigMap();
}
list.onchange = () => { if (list.value !== '') choose(places$1[+list.value]); list.blur(); };
$('clear').onclick = () => { list.value=''; choose(null); };
$('back').onclick = closeMap;
$('locate').onclick = () => { cx=player.x; cz=player.z; zoom=4; drawBigMap(); };
function magnify(f,x=w/2,y=h/2) {
  const p = unproject(x,y), next = clamp(zoom*f,1,9);
  cx = p.x+(cx-p.x)*zoom/next;
  cz = p.z+(cz-p.z)*zoom/next;
  zoom=next;
  if (zoom===1) cx=cz=0;
  drawBigMap();
}
$('plus').onclick=()=>magnify(1.5);
$('minus').onclick=()=>magnify(1/1.5);
canvas.onwheel=e=>{ e.preventDefault(); magnify(Math.exp(-e.deltaY*.002),e.offsetX,e.offsetY); };
let drag;
canvas.onpointerdown=e=>{
  if (!e.isPrimary || e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx,cz};
};
canvas.onpointermove=e=>{
  if (drag?.id!==e.pointerId) return;
  const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
  if (Math.hypot(dx,dy)>5) drag.moved=true;
  if (drag.moved) { cx=drag.cx-dx/scale; cz=drag.cz-dy/scale; drawBigMap(); }
};
canvas.onpointercancel=()=>{ drag=null; };
canvas.onpointerup=e=>{
  if (drag?.id!==e.pointerId) return;
  const moved=drag.moved; drag=null;
  if (moved) return;
  const p=unproject(e.offsetX,e.offsetY);
  const near=places$1.filter(o=>distance(o,p)*scale<14).sort((a,b)=>distance(a,p)-distance(b,p))[0];
  if (!near && !inBounds(p.x,p.z)) return;
  list.value=near ? String(places$1.indexOf(near)) : '';
  choose(near || {...p,name:'Destino marcado'});
};
addEventListener('resize',()=>drawBigMap());
// late-bound names used by modules that load earlier
Object.defineProperties(L, { drawBigMap: { get: () => drawBigMap, configurable: true } });

// world/nightSky.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---- night sky: stars + moon (follow the camera, fade with daylight and clouds)
const nightSky = new THREE.Group(); scene.add(nightSky);
let STARS = null, MOON = null;
{
  const N = 2600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const u = Math.random(), v = Math.random() * 0.95 + 0.05; const th = u * TAU, ph = Math.acos(1 - v); const r = 2600;
    pos[i * 3] = Math.sin(ph) * Math.cos(th) * r; pos[i * 3 + 1] = Math.cos(ph) * r; pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    const t = Math.random(); const b = 0.4 + Math.pow(Math.random(), 3) * 1.6; col[i * 3] = b * (t < 0.15 ? 1 : 0.85); col[i * 3 + 1] = b * 0.9; col[i * 3 + 2] = b * (t > 0.85 ? 1.1 : 0.95); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  STARS = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
  nightSky.add(STARS);
  const mc = document.createElement('canvas'); mc.width = mc.height = 128; const mg = mc.getContext('2d');
  const halo = mg.createRadialGradient(64, 64, 10, 64, 64, 64); halo.addColorStop(0, 'rgba(255,250,235,0.9)'); halo.addColorStop(0.32, 'rgba(255,250,235,0.35)'); halo.addColorStop(1, 'rgba(255,250,235,0)'); mg.fillStyle = halo; mg.fillRect(0, 0, 128, 128);
  mg.fillStyle = '#f6f1e2'; mg.beginPath(); mg.arc(64, 64, 18, 0, TAU); mg.fill();
  mg.fillStyle = 'rgba(160,155,140,0.35)'; for (const [x, y, r] of [[58, 58, 5], [70, 66, 4], [62, 72, 3], [69, 55, 2.5]]) { mg.beginPath(); mg.arc(x, y, r, 0, TAU); mg.fill(); }
  const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
  MOON = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 }));
  MOON.scale.set(260, 260, 1); nightSky.add(MOON);
}
function updateNightSky(a, day) {
  nightSky.position.copy(camera.position);
  const k = clamp(1 - day * 2.2, 0, 1) * (1 - weather.amt * 0.95);
  STARS.material.opacity = k * (dome.ready ? 0.55 : 1); STARS.visible = k > 0.01;
  // moon roughly opposite the sun
  const ma = a + Math.PI; MOON.position.set(Math.cos(ma) * 0.7 * 2400, Math.max(-200, Math.sin(ma) * 2400), 0.45 * 2400);
  MOON.material.opacity = k; MOON.visible = k > 0.01 && MOON.position.y > 0;
  nightSky.rotation.y = S.gameHour / 24 * 0.6;
}
const NIGHT_LIGHTS = [];
// street lamps near the player + the player's headlights. They only exist at night: every lit pixel pays
// for every light in the scene, even at zero intensity. (Both shader variants are compiled while loading.)
for (let i = 0; i < 6; i++) { const L = new THREE.PointLight(0xffc98a, 0, 34, 1); L.position.set(0, -100, 0); L.visible = false; scene.add(L); NIGHT_LIGHTS.push(L); }
const headL = new THREE.SpotLight(0xfff4d6, 0, 70, 0.55, 0.45, 1); headL.castShadow = false; headL.visible = false; scene.add(headL); scene.add(headL.target);
function setNightLightsOn(on) { for (const L of NIGHT_LIGHTS) L.visible = on; headL.visible = on; }
let lightT = 0;
function updateNightLights(dt, night) {
  const k = night ? 1 : 0;
  if (headL.visible !== night) setNightLightsOn(night);
  if (S.WALLMAT) S.WALLMAT.emissiveIntensity += ((night ? 0.045 : 0) - S.WALLMAT.emissiveIntensity) * Math.min(1, dt);
  if (S.LITWIN) { S.LITWIN.visible = night; S.LITWIN.material.opacity = 0.95; }
  lightT -= dt;
  if (lightT <= 0) {
    lightT = 0.4;
    const near = night ? LAMP_POS.map(l => [Math.hypot(l[0] - player.x, l[1] - player.z), l]).filter(a => a[0] < 160).sort((a, b) => a[0] - b[0]).slice(0, NIGHT_LIGHTS.length) : [];
    NIGHT_LIGHTS.forEach((L, i) => { const n = near[i]; if (n) { L.position.set(n[1][0], 6.6, n[1][1]); L.intensity = 2.2 * k * 14; } else L.intensity = 0; });
  }
  const c = player.car;
  if (c && night && !c.burnt) { const fx = Math.sin(c.h), fz = Math.cos(c.h); headL.position.set(c.x + fx * c.T.l / 2, 0.85, c.z + fz * c.T.l / 2); headL.target.position.set(c.x + fx * 30, 0, c.z + fz * 30); headL.intensity = 3.5 * 33; }
  else headL.intensity = 0;
}
function updateSky(dt) {
  S.gameHour = (S.gameHour + dt / 60) % 24; // 1 real second = 1 game minute
  const a = (S.gameHour - 6) / 12 * Math.PI; const el = Math.sin(a); const day = clamp(el * 1.6 + 0.15, 0, 1);
  const dusk = clamp(1 - Math.abs(el) * 3.5, 0, 1) * (el > -0.3 ? 1 : 0);
  skyC.copy(skyNight).lerp(skyDay, day).lerp(skyDusk, dusk * 0.55);
  updateWeather(dt); skyC.lerp(rainGray.setRGB(0.35 * (0.3 + day), 0.38 * (0.3 + day), 0.42 * (0.3 + day)), weather.amt * 0.85);
  scene.fog.near = Math.min(lerp(350, 40, weather.amt), camera.far * 0.3); scene.fog.far = Math.min(lerp(3200, 320, weather.amt), camera.far * 0.95);
  scene.background = null;
  const sunDir = new THREE.Vector3(Math.cos(a) * 0.7, el, 0.45).normalize(); skyU.sunPosition.value.copy(sunDir);
  // photographic sky: blend the HDRI photos for this hour and weather, sun lined up with the game's sun
  if (dome.ready) {
    // sky brightness by sun elevation: full day, soft twilight glow, dim moonlit night
    const s01 = x => clamp(x, 0, 1), sm = x => x * x * (3 - 2 * x);
    const level = 0.32 * (el > 0 ? 0.45 + 0.55 * sm(s01(el / 0.3)) : 0.06 + 0.39 * sm(s01((el + 0.22) / 0.22)));
    dome.update(sunDir, el, S.gameHour < 12, clamp(weather.amt * 1.15, 0, 1), level);
    scene.fog.color.copy(dome.fog).lerp(skyC, 0.15);
    for (const c of clouds) c.visible = false;
  } else scene.fog.color.copy(skyC);
  skyU.turbidity.value = lerp(6, 18, weather.amt); skyU.rayleigh.value = lerp(1.6, 0.4, weather.amt); // eye adaptation: the exposure opens up as the light goes down
  renderer.toneMappingExposure = dome.ready ? lerp(0.75, 0.62, weather.amt) * (1 + 1.6 * (1 - day)) : lerp(0.5, 0.42, weather.amt) * (el < 0 ? 0.85 : 1);
  S.envT -= dt; if (S.envT <= 0) { S.envT = dome.ready ? (GFX.economy ? 9 : 5) : 8; refreshEnv(); }
  sun.intensity = 2.6 * LUX * clamp(el * 2, 0, 1) * (1 - 0.8 * weather.amt); hemi.intensity = dome.ready ? (0.035 + 0.09 * day) * LUX * (1 - 0.3 * weather.amt) : (0.02 + 0.36 * day) * LUX * (1 - 0.3 * weather.amt);
  sun.color.setRGB(1, 0.85 + 0.15 * day, 0.7 + 0.3 * day);
  const night = day < 0.35;
  for (const m of lampMats) m.emissive.setHex(night ? 0xffd27a : 0);
  updateNightLights(dt, night); updateClouds(dt, day); updateNightSky(a, day);
  if (S.WATERMAT && S.WATERMAT.normalMap) { S.WATERMAT.normalMap.offset.x += dt * 0.02; S.WATERMAT.normalMap.offset.y += dt * 0.012; S.WATERMAT.color.setRGB(0.05 * (0.4 + day * 0.6), 0.09 * (0.4 + day * 0.6), 0.06 * (0.4 + day * 0.6)); }
  GFX.ssr = weather.wet > 0.15;
  if (S.ROADMAT) { const wet = clamp(weather.wet * 1.4, 0, 1); if (S.PUDDLE) S.PUDDLE.opacity = clamp(weather.wet * 1.6, 0, 0.92); S.ROADMAT.roughness = lerp(0.95, 0.35, wet); S.ROADMAT.color.setScalar(lerp(1, 0.38, wet)); S.ROADMAT.envMapIntensity = lerp(1, 0.55, wet); S.ROADMAT.normalScale.setScalar(lerp(1, 0.25, wet)); if (S.ROADMAT.userData.photo) S.ROADMAT.userData.photo.uniforms.phNormalScale.value = lerp(1, 0.3, wet); }
  sun.position.set(player.x + Math.cos(a) * 0.7 * 300, Math.max(15, el * 300), player.z + 0.45 * 300); sun.target.position.set(player.x, 0, player.z);
  const hh = Math.floor(S.gameHour), mi = Math.floor((S.gameHour - hh) * 60);
  const time = String(hh).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
  if ($('clock').textContent !== time) $('clock').textContent = time;
  return night;
}

// ui/hud.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- HUD
let hudT = 0;
function zoneName(x, z) {
  if (Math.hypot(x, z) < 380) return 'Osvaldo Herrera';
  if (z > 250) return 'Centro · Santa Clara';
  if (x > 300) return 'Camacho - Libertad';
  if (z < -350) return 'Reparto Nuevo';
  return 'Santa Clara';
}
let lastStars, lastMoney;
function updateHUD(dt) {
  if (lastMoney !== player.money) { lastMoney = player.money; $('money').textContent = '$' + player.money.toLocaleString('es'); }
  $('hpbar').firstChild.style.width = player.hp + '%';
  const cb = $('carbar'); if (player.car) { cb.style.display = ''; cb.firstChild.style.width = Math.max(0, player.car.hp) + '%'; } else cb.style.display = 'none';
  const weapon = player.weapon === 1 ? `Pistola Makarov · ${player.ammo}` : player.weapon === 2 ? 'Bate de pelota' : 'Puños';
  if ($('weapon').textContent !== weapon) $('weapon').textContent = weapon;
  if (lastStars !== player.stars) {
    lastStars = player.stars;
    let s = ''; for (let i = 0; i < 5; i++) s += `<span class="${i < player.stars ? 'on' : ''}">★</span>`; $('stars').innerHTML = s;
  }
  if (player.stars === 0) $('stars').classList.remove('flash');
  const dot = $('cross');
  dot.style.display = !player.car && !paused && !showMap && !S.panel ? 'block' : 'none';
  dot.classList.toggle('focus', !!player.aim);
  hudT -= dt;
  if (hudT <= 0) {
    hudT = 0.3; const r = nearestNamedRoad(player.x, player.z);
    $('street').textContent = r ? (r.n || (r.t === 'service' ? 'Callejón' : 'Calle sin nombre')) : '';
    $('zone').textContent = zoneName(player.x, player.z);
    $('veh').textContent = !player.car && cars.some(c=>c.owned && c.parked && !c.burnt && Math.hypot(c.x-player.x,c.z-player.z)<5.25) ? (document.body.classList.contains('touch') ? 'CARRO · Vehículo propio' : 'F · Subir a tu vehículo') : player.car ? player.car.T.name + (radio.on ? ' · 📻 ' + STATIONS[radio.station] : '') : '';
  }
  if (S.bigT > 0) { S.bigT -= dt; if (S.bigT <= 0) $('big').style.opacity = 0; }
  if (S.subT > 0) { S.subT -= dt; if (S.subT <= 0) $('sub').style.opacity = 0; }
}
function updateWanted(dt) {
  const chasing = cars.filter(c => c.police && !c.burnt);
  if (player.stars > 0) {
    const want = Math.min(8, player.stars * 2 - (player.stars === 1 ? 1 : 0));
    if (chasing.length < want && Math.random() < dt * 0.8) spawnPolice();
    const seen = chasing.some(c => { const d = Math.hypot(c.x - player.x, c.z - player.z); return d < 70 && (d < 25 || !losBlocked(c.x, c.z, player.x, player.z)); });
    if (seen) player.coolT = 0; else { player.coolT += dt; if (player.coolT > 10 + player.stars * 4) { player.stars--; player.coolT = 0; if (player.stars === 0) subtitle('Le perdiste el rastro a la policía', 3); } }
    for (const c of chasing) if (c.mesh.bar) { const on = Math.floor(performance.now() / 180) % 2; c.mesh.bar[0].material.emissive.setHex(on ? 0xff0000 : 0x220000); c.mesh.bar[1].material.emissive.setHex(on ? 0x000022 : 0x0030ff); }
  }
  if (sirenGain) {
    let nd = 1e9; for (const c of chasing) nd = Math.min(nd, Math.hypot(c.x - player.x, c.z - player.z));
    const v = player.stars > 0 ? clamp(1 - nd / 150, 0, 1) * 0.06 : 0; sirenGain.gain.value = v;
    sirenOsc.frequency.value = Math.floor(performance.now() / 500) % 2 ? 960 : 680;
  }
}
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i]; p.mesh.rotation.y += dt * 2;
    if (p.respawn > 0) { p.respawn -= dt; p.mesh.visible = p.respawn <= 0; continue; }
    if (player.dead || Math.hypot(player.x - p.x, player.z - p.z) > (player.car ? 2.5 : 1.3)) continue;
    if (p.kind === 'cash') { addMoney(p.val); subtitle('+$' + p.val, 1); scene.remove(p.mesh); pickups.splice(i, 1); }
    else if (p.kind === 'heart' && player.hp < 100) { player.hp = 100; sfx.coin(); subtitle('Consultorio del médico de la familia: salud al 100%', 2.5); p.respawn = 60; p.mesh.visible = false; }
    else if (p.kind === 'bat') { player.hasBat = true; player.weapon = 2; sfx.coin(); subtitle('¡Bate de pelota! Pura pelota cubana (Q para cambiar)', 3); p.respawn = 120; p.mesh.visible = false; save(); }
    else if (p.kind === 'gun') { player.hasGun = true; player.ammo += 60; player.weapon = 1; sfx.coin(); subtitle('Pistola Makarov +60 balas (Q para cambiar)', 3); p.respawn = 90; p.mesh.visible = false; save(); }
  }
}

// world/spawn.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- setup world entities
loadingEl.textContent = 'Llamando a los vecinos…';
mkContact('Bodega Río Cauto', 'Cachita la bodeguera', /Bodega Río Cauto/, [11, 79], genDelivery);
mkContact('Bodega La Alegría', 'Yuniel el botero', /Bodega La Alegr/, [-103, -16], genTaxi);
mkContact('Taller de Lucky', 'Pupy el mecánico', /Lucky/, [145, -67], genSteal);
mkContact('Sala de Video', 'El Chino', /Sala de Video/, [-59, 128], genRace);
mkContact('Placita El Aguacate', 'Mayito', /Placita El Aguacate/, [220, 187], genEvade);
for (const p of M.pois) if (/Consultorio/.test(p.n) && inBounds(p.p[0], p.p[1], 10)) { const s = streetSpot(p.p[0], p.p[1]); addPickup('heart', s[0], s[1]); }
{ const g = findPOI(/Caney|Güije/, [60, -60]); const s = streetSpot(g[0], g[1]); addPickup('gun', s[0] + 2, s[1]); }
if (player.hasGun) player.weapon = 0;

// Park on the kerb beside the starting house, leaving the doorway clear.
if (HOME) {
  const x = homeSpot[0] - HOME.nrm[0]*2.5, z = homeSpot[1] - HOME.nrm[1]*2.5;
  const r = nearestNamedRoad(x,z);
  if (r) {
    const {x:px,z:pz} = segClosest(x,z,r.ax,r.az,r.bx,r.bz);
    const h = Math.atan2(r.bx-r.ax,r.bz-r.az);
    const dx = Math.sin(h), dz = Math.cos(h);
    const side = (x-px)*dz-(z-pz)*dx > 0 ? 1 : -1;
    const offset = side * Math.max(0,r.w/2-1.15);
    for (const d of [3.8,-3.8,4.4,-4.4]) {
      const ax = px+dx*d+dz*offset, az = pz+dz*d-dx*offset;
      if ([-1.3,0,1.3].some(t=>collideCircle(ax+dx*t,az+dz*t,1).hit)) continue;
      const car=life.fleet[life.active];
      spawnCar(life.active,ax,az,h+(side>0 ? Math.PI : 0),{parked:true,owned:true,keepAlive:true,color:car.color,hp:Math.max(1,car.hp)});
      break;
    }
  }
}

// entities/train.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- train on the real railway
const train = (function buildTrain() {
  const nodes = new Map(); const key = p => p[0] + ',' + p[1];
  const node = p => { const k = key(p); let n = nodes.get(k); if (!n) { n = { p, adj: [] }; nodes.set(k, n); } return n; };
  for (const r of M.rails) if (r.t === 'rail') for (let i = 0; i < r.p.length - 1; i++) { if (!inBounds(r.p[i][0], r.p[i][1], -20) || !inBounds(r.p[i + 1][0], r.p[i + 1][1], -20)) continue; const a = node(r.p[i]), b = node(r.p[i + 1]); const d = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]); a.adj.push([b, d]); b.adj.push([a, d]); }
  let best = null, bestLen = 0;
  for (const start of nodes.values()) {
    if (start.adj.length !== 1) continue;
    const dist = new Map([[start, 0]]), prev = new Map(), stack = [start];
    while (stack.length) { const n = stack.pop(); for (const [m, d] of n.adj) if (!dist.has(m)) { dist.set(m, dist.get(n) + d); prev.set(m, n); stack.push(m); } }
    for (const [n, d] of dist) if (d > bestLen) { bestLen = d; best = { n, prev }; }
  }
  if (!best || bestLen < 200) return null;
  const path = []; let n = best.n; while (n) { path.push(n.p); n = best.prev.get(n); }
  const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const total = cum[cum.length - 1];
  const at = s => { s = clamp(s, 0, total); let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); const a = path[i - 1], b = path[i]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.atan2(b[0] - a[0], b[1] - a[1])]; };
  const units = [];
  // cross-section extruded along the length: rounded roof, slightly tumbled sides
  const section = (w, h, r) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2 + 0.1, 0); sh.lineTo(w / 2 - 0.1, 0); sh.quadraticCurveTo(w / 2 + 0.02, h * 0.45, w / 2, h - r); sh.quadraticCurveTo(w / 2, h, w / 2 - r, h + 0.05); sh.lineTo(-w / 2 + r, h + 0.05); sh.quadraticCurveTo(-w / 2, h, -w / 2, h - r); sh.quadraticCurveTo(-w / 2 - 0.02, h * 0.45, -w / 2 + 0.1, 0); return sh; };
  const along = (sh, L) => { const g = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.08, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, -L / 2); g.computeVertexNormals(); return g; };
  const iron = new THREE.MeshStandardMaterial({ color: 0x232323, metalness: 0.7, roughness: 0.5 });
  const wheelG = new THREE.CylinderGeometry(0.46, 0.46, 0.14, 18); wheelG.rotateZ(Math.PI / 2);
  const bogie = (g, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 2.6), iron); b.position.set(0, 0.75, z); g.add(b); for (const dz of [-0.85, 0.85]) for (const sx of [-0.72, 0.72]) { const w = new THREE.Mesh(wheelG, iron); w.position.set(sx, 0.7, z + dz); g.add(w); } };
  const mkUnit = (loco) => {
    const g = new THREE.Group();
    const L = loco ? 16 : 18;
    if (loco) {
      const paint = carPaint('#e3a21a'), red = carPaint('#b8241c');
      const hood = new THREE.Mesh(along(section(2.4, 2.2, 0.35), L - 4.6), paint); hood.position.set(0, 1.05, -2.3); hood.castShadow = true; g.add(hood);
      const cab = new THREE.Mesh(along(section(2.95, 2.9, 0.4), 3.2), paint); cab.position.set(0, 1.05, L / 2 - 3.3); cab.castShadow = true; g.add(cab);
      const nose = new THREE.Mesh(along(section(2.6, 1.4, 0.3), 1.4), paint); nose.position.set(0, 1.05, L / 2 - 0.85); g.add(nose);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.32, L - 0.6), red); stripe.position.set(0, 1.5, 0); g.add(stripe);
      for (const sd of [-1, 1]) { const win = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 1.9), GLASS); win.position.set(sd * 1.5, 3.1, L / 2 - 3.3); g.add(win); }
      const fw = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 0.05), GLASS); fw.position.set(0, 3.15, L / 2 - 1.66); g.add(fw);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.25, L), iron); deck.position.y = 1.0; g.add(deck);
      for (const x of [-0.6, 0.6]) { const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.6, 10), iron); ex.position.set(x * 0.5, 3.5, -1 + x * 4); g.add(ex); }
      for (const sd of [-0.75, 0.75]) { const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14).rotateX(Math.PI / 2), lam('#fff8d0', '#000')); hl.position.set(sd, 1.85, L / 2 + 0.02); g.add(hl); }
      for (const sd of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, L - 4.6), CHROME); rail.position.set(sd * 1.42, 2.1, -2.3); g.add(rail); }
    } else {
      const paint = carPaint(spick(['#2f6b4f', '#7a2b2b', '#24456b'])), cream = carPaint('#efe6c8');
      const body = new THREE.Mesh(along(section(2.95, 2.95, 0.55), L - 0.4), paint); body.position.y = 1.05; body.castShadow = true; g.add(body);
      for (const sd of [-1, 1]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.15, L - 1.2), cream); band.position.set(sd * 1.5, 2.85, 0); g.add(band);
        for (let z = -L / 2 + 1.6; z < L / 2 - 1.4; z += 1.55) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.75, 1.1), GLASS); w.position.set(sd * 1.52, 2.9, z); g.add(w); }
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.0, 0.9), iron); door.position.set(sd * 1.51, 2.1, L / 2 - 0.9); g.add(door); }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, L - 0.8), new THREE.MeshStandardMaterial({ color: 0x6d6d6d, roughness: 0.7 })); roof.position.y = 4.05; g.add(roof);
    }
    bogie(g, L / 2 - 2.4); bogie(g, -L / 2 + 2.4);
    const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.8), iron); coupler.position.set(0, 1.1, -L / 2 - 0.3); g.add(coupler);
    scene.add(g); return { g, L };
  };
  units.push(mkUnit(true)); for (let i = 0; i < 4; i++) units.push(mkUnit(false));
  return { at, total, units, s: 30, dir: 1, speed: 0, wait: 0, hornT: 0, len: units.reduce((a, u) => a + u.L + 1, 0) };
})();
function updateTrain(dt) {
  const T = train; if (!T) return;
  if (T.wait > 0) { T.wait -= dt; T.speed = 0; if (T.wait <= 0) T.dir *= -1; }
  else {
    T.dir > 0 ? T.s : T.s - T.len; const remain = T.dir > 0 ? T.total - T.s : T.s - T.len;
    const target = remain < 60 ? Math.max(1.5, remain * 0.2) : 13;
    T.speed += clamp(target - T.speed, -3 * dt, 1.5 * dt);
    T.s += T.dir * T.speed * dt;
    if (remain <= 0.5) { T.s = T.dir > 0 ? T.total - 0.5 : T.len + 0.5; T.wait = 20; }
  }
  let off = 0; const fwd = T.dir;
  const order = fwd > 0 ? T.units : T.units.slice().reverse();
  for (const u of order) {
    const sc = fwd > 0 ? T.s - off - u.L / 2 : T.s - T.len + off + u.L / 2;
    const [x, z, h] = T.at(sc); u.x = x; u.z = z; u.h = h + (fwd < 0 ? Math.PI : 0);
    u.g.position.set(x, 0, z); u.g.rotation.y = u.h; off += u.L + 1;
    const d = Math.hypot(x - player.x, z - player.z); u.g.visible = d < 400;
    if (T.speed < 1 || d > 60) continue;
    const fx = Math.sin(u.h), fz = Math.cos(u.h);
    const inside = (px, pz, pad) => { const dx = px - x, dz = pz - z; return Math.abs(dx * fx + dz * fz) < u.L / 2 + pad && Math.abs(-dx * fz + dz * fx) < 1.5 + pad; };
    for (const p of peds) if (p.state !== 'dead' && inside(p.x, p.z, 0.3)) killPed(p, false, fx * T.speed * fwd, fz * T.speed * fwd);
    for (const c of cars) if (!c.burnt && inside(c.x, c.z, c.T.w / 2)) { damageCar(c, 60, true); c.x += -fz * 3 * Math.sign(-(c.x - x) * fz + (c.z - z) * fx); c.z += fx * 3 * Math.sign(-(c.x - x) * fz + (c.z - z) * fx); c.speed = 0; if (d < 40) sfx.crash(1); }
    if (!player.car && !player.dead && inside(player.x, player.z, 0.4)) { hurtPlayer(80); const sd = Math.sign(-(player.x - x) * fz + (player.z - z) * fx) || 1; player.x += -fz * 3 * sd; player.z += fx * 3 * sd; sfx.crash(1); }
  }
  T.hornT -= dt;
  const loco = T.units[0]; if (T.speed > 3 && T.hornT <= 0 && Math.hypot(loco.x - player.x, loco.z - player.z) < 90) { T.hornT = 7; tone(311, 1.1, 0.08, 'sawtooth'); tone(370, 1.1, 0.06, 'sawtooth'); }
}

// gameplay/story.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---- story: la familia de Osvaldo Herrera
function nearestPOI(re, x, z) { let best = null, bd = 1e9; for (const p of M.pois) { if (!re.test(p.k + ' ' + p.n) || !inBounds(p.p[0], p.p[1], 20)) continue; const d = Math.hypot(p.p[0] - x, p.p[1] - z); if (d < bd) { bd = d; best = p; } } return best; }
function spawnHostile(x, z, armed) { const n = nearestNode(pedG, x, z, 60); if (!n) return null; const p = spawnPed(x + rnd(-2, 2), z + rnd(-2, 2), n); p.hostile = true; p.armed = armed; p.state = 'attack'; p.person.torso.material = lam('#b00020'); p.person.bat.visible = !!armed; return p; }
const STORY = [
  () => { const b = nearestPOI(/bakery|Panader/, homeSpot[0], homeSpot[1]); const s = streetSpot(b.p[0], b.p[1]);
    return { title: 'La tía Mercedes · 1: El pan de la mañana', intro: 'Tu tía quiere su pan de la bodega antes de que se acabe', reward: 120, time: 150, story: true,
      stages: [{ x: s[0], z: s[1], text: 'Busca el pan en ' + b.n, done() { subtitle('— ¡Último pan del día, mi vida!', 2.5); } }, { x: homeSpot[0], z: homeSpot[1], text: 'Llévale el pan a la tía Mercedes' }] }; },
  () => { const g = findPOI(/El Güije/, null) || (M.areas.find(a => /Güije/.test(a.n)) || { o: { cx: -146, cz: 312 } }).o; const gx = g[0] !== undefined ? g[0] : g.cx, gz = g[1] !== undefined ? g[1] : g.cz; const s = streetSpot(gx, gz); let gang = [];
    return { title: 'La tía Mercedes · 2: Yasmani en apuros', intro: 'Unos guapos tienen acorralado a tu primo Yasmani en el parque El Güije', reward: 350, time: null, story: true,
      stages: [
        { x: s[0], z: s[1], r: 12, text: 'Ve al parque El Güije a ayudar a Yasmani', done() { gang = [spawnHostile(s[0] + 4, s[1] + 3, true), spawnHostile(s[0] - 3, s[1] + 4, false), spawnHostile(s[0] + 2, s[1] - 4, false)].filter(Boolean); subtitle('— ¿Y tú qué, asere? ¿Quieres problemas también?', 3); } },
        { x: s[0], z: s[1], r: -1, text: 'Dale una lección a los guapos', enter() { marker.visible = false; }, check() { if (gang.length && gang.every(p => p.state === 'dead' || p.state === 'down' || peds.indexOf(p) < 0)) { gang.forEach(p => { p.hostile = false; if (p.state === 'down') { p.downT = 0.1; } }); setStage(mission.stage + 1); } return false; } },
        { x: homeSpot[0], z: homeSpot[1], text: 'Yasmani salió corriendo pa\' la casa. Vuelve tú también', enter() { subtitle('— ¡Gracias, primo! ¡Nos vemos en casa de la tía!', 3); } }],
      cleanup() { gang.forEach(p => { p.hostile = false; }); } }; },
  () => { const c = nearestPOI(/pastry|confectionery|Capuchino|Cake/i, homeSpot[0], homeSpot[1]) || nearestPOI(/bakery/, homeSpot[0], homeSpot[1]); const cs = streetSpot(c.p[0], c.p[1]); const h = randDest(400, 900, cs[0], cs[1]); const d = Math.hypot(h.x - cs[0], h.z - cs[1]);
    return { title: 'La tía Mercedes · 3: Los quince de Daylin', intro: 'La fiesta de quince de tu prima es hoy y el cake no ha llegado', reward: 600, time: null, story: true,
      stages: [{ x: cs[0], z: cs[1], needCar: true, slow: true, text: 'Consigue un carro y recoge el cake en ' + c.n, done() { subtitle('— Maneja suave, que el merengue se cae…', 3); } },
        { x: h.x, z: h.z, needCar: true, slow: true, time: Math.round(d / 9 + 35), text: 'Lleva el cake a la fiesta en ' + h.name + ' (¡sin chocar mucho!)' }],
      fail: () => mission && mission.stage === 1 && player.car && player.car.hp < 45, failMsg: 'El cake quedó hecho puré con tanto choque' }; },
];
const storyContact = mkContact('Casa', 'Tía Mercedes', /^\b$/, [homeSpot[0] + HOME.dir[0] * 4, homeSpot[1] + HOME.dir[1] * 4], () => {
  if (S.storyIdx >= STORY.length) return pick([genDelivery, genTaxi])(storyContact);
  const m = STORY[S.storyIdx](); m.onDone = () => { S.storyIdx++; save(); if (S.storyIdx >= STORY.length) setTimeout(() => bigMsg('¡HISTORIA COMPLETADA!', 'La tía Mercedes está orgullosa de ti', '#ff4fa3', 4), 3600); }; return m; });
{ const sp = findPOI(/Sala Amistad|Abel Santamaría Cuadrado/, null) || [-299, 79]; const s2 = streetSpot(sp[0], sp[1]); addPickup('bat', s2[0], s2[1]); }

// gameplay/garages.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---- chapisterías: repair + repaint + the PNR loses track of the car
const garages = [];
for (const re of [/Taller de Transporte Automotriz/, /Fregado Autos/, /OMAR Torner/, /Taller automotriz de ETECSA/]) {
  const p = findPOI(re, null) || (findBuilding(re) || null); if (!p || !inBounds(p[0], p[1], 15)) continue;
  const s0 = nearestNamedRoad(p[0], p[1]); if (!s0) continue; const c = segClosest(p[0], p[1], s0.ax, s0.az, s0.bx, s0.bz); const x = c.x, z = c.z;
  if (garages.some(g => Math.hypot(g.x - x, g.z - z) < 100)) continue;
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.85, side: THREE.DoubleSide })); ring.position.set(x, 0.22, z); scene.add(ring);
  const lbl = textSprite('Chapistería · E', '#ffb35c', 'rgba(0,0,0,0.7)'); lbl.scale.multiplyScalar(0.7); lbl.position.set(x, 4.5, z); scene.add(lbl);
  garages.push({ x, z, ring, lbl, cool: 0 });
}
function updateGarages(dt) {
  for (const g of garages) {
    g.cool -= dt; const d = Math.hypot(g.x - player.x, g.z - player.z); g.ring.visible = g.lbl.visible = d < 250;
    if (d > 6) g.used = false;
    if (player.car && d<5 && Math.abs(player.car.speed)<1 && g.cool<=0) {
      subtitle('E · Entrar en la chapistería', 1.5); g.cool=2;
    }
  }
}
function repaint(c, col) { const old = c.bodyMat; const nm = carPaint(col); c.mesh.g.traverse(o => { if (o.isMesh && o.material === old) o.material = nm; }); c.bodyMat = nm; }

function buyAtShop() {
  const s = nearShop; if (!s) return; const what = s.item[0], price = s.item[1], hp = s.item[2];
  if (player.money < price) { subtitle('No te alcanza el dinero', 1.5); return; }
  addMoney(-price); player.hp = Math.min(100, player.hp + hp); tone(660, 0.1, 0.08); subtitle('Compraste ' + what + ' (+' + hp + ' salud)', 2);
}

// late-bound names used by modules that load earlier
Object.defineProperties(L, { garages: { get: () => garages, configurable: true }, buyAtShop: { get: () => buyAtShop, configurable: true } });

// Static batching: after the props are baked (one merged mesh per material per prop), all props that
// never move are merged again, per material, into 80 m world tiles. Hundreds of bus stops, porches,
// stalls and monuments become a few dozen draw calls. Tiles far from the player are hidden, and only
// tiles near the player cast shadows (like the per-object LOD they replace).

const TILE = 80;
const batchTiles = [];

function mergeInto(list) {
  // list: meshes that share one material and attribute layout → one world-space geometry
  let nv = 0, ni = 0; const hasColor = !!list[0].geometry.attributes.color, hasUv = !!list[0].geometry.attributes.uv;
  for (const m of list) { nv += m.geometry.attributes.position.count; ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = hasUv ? new Float32Array(nv * 2) : null, col = hasColor ? new Float32Array(nv * 3) : null;
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(); let vo = 0, io = 0;
  for (const m of list) {
    const g = m.geometry, pa = g.attributes.position, na = g.attributes.normal, n = pa.count; nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld); pos.set([v.x, v.y, v.z], (vo + i) * 3);
      if (na) { v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (vo + i) * 3); }
    }
    if (uv && g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, n * 2), vo * 2);
    if (col && g.attributes.color) col.set(g.attributes.color.array.subarray(0, n * 3), vo * 3);
    if (g.index) { const ia = g.index.array; for (let k = 0; k < ia.length; k++) idx[io + k] = ia[k] + vo; io += ia.length; }
    else { for (let k = 0; k < n; k++) idx[io + k] = vo + k; io += n; }
    vo += n;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere(); return geo;
}

/** roots: static prop groups already baked with bakeRigid({ rigid: true }). */
function batchStatic(scene, roots) {
  const holder = new THREE.Group(); holder.name = 'staticBatch'; scene.add(holder);
  const buckets = new Map(); let removed = 0;
  for (const r of roots) {
    r.updateMatrixWorld(true);
    const ms = r.children.filter(c => c.isMesh && !c.isSkinnedMesh && c.userData.baked);
    for (const m of ms) {
      const c = m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld);
      const key = Math.floor(c.x / TILE) + ',' + Math.floor(c.z / TILE) + '|' + m.material.uuid + '|' + (m.castShadow ? 1 : 0) + '|' + (m.geometry.attributes.color ? 'c' : '') + (m.geometry.attributes.uv ? 'u' : '');
      let b = buckets.get(key); if (!b) { b = { list: [], material: m.material, cast: m.castShadow }; buckets.set(key, b); } b.list.push(m);
    }
  }
  for (const b of buckets.values()) {
    const geo = mergeInto(b.list), mesh = new THREE.Mesh(geo, b.material);
    mesh.castShadow = b.cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.userData.noCull = true;
    holder.add(mesh); batchTiles.push({ mesh, x: geo.boundingSphere.center.x, z: geo.boundingSphere.center.z, r: geo.boundingSphere.radius, cast: b.cast });
    for (const m of b.list) { m.parent.remove(m); m.geometry.dispose(); removed++; }
  }
  // drop what is left empty (joint groups of rigid props)
  for (const r of roots) { pruneEmpty(r); if (!r.children.length && r.parent) r.parent.remove(r); }
  holder.updateMatrixWorld(true); freeze(holder);
  return { tiles: batchTiles.length, merged: removed };
}
function pruneEmpty(o) { for (const c of [...o.children]) { pruneEmpty(c); if (!c.isMesh && !c.isLight && !c.isSprite && !c.children.length && !c.isBone) o.remove(c); } }

// Stop the per-frame matrix update from walking into a subtree that never moves.
function freeze(o) { o.updateMatrixWorld(true); o.updateMatrixWorld = function () {}; }

const PROP_R$1 = [180, 150, 115, 90], SHADOW_R$1 = 70;
function updateBatchCulling(x, z, q) {
  const R = PROP_R$1[q] || 120;
  for (const t of batchTiles) {
    const d = Math.hypot(t.x - x, t.z - z) - t.r;
    t.mesh.visible = d < R; if (t.cast) t.mesh.castShadow = d < SHADOW_R$1;
  }
}

// ---------------------------------------------------------------- street life: chatter, dominó, vendors
const LINES_WALK = ['¿Qué bolá, asere?', '¡Oye, mira por dónde caminas!', 'Dicen que llegó el pollo a la bodega…', '¿Tú sabes si hay corriente mañana?', 'Ese carro tuyo está durísimo, mi hermano.', '¡Ñooo, qué calor!', '¿Me regalas un peso pa\' la guagua?', 'Mi socio, ¿tienes un fosforito?', 'Voy pa\' la cola del pan.', 'Ahorita llueve, verás.', '¡Dale, que se hace tarde!', 'El Villa Clara gana hoy, seguro.', 'Asere, ¿qué volá con el wifi del parque?', '¡Qué volá, mi amor!'];
const LINES_FLEE = ['¡Auxilio!', '¡Llamen a la policía!', '¡Ay, mi madre!', '¡Corre, corre!', '¡Está loco ese tipo!'];
const LINES_OLD = ['Mijo, en mis tiempos esto era distinto…', 'Ay, mi reuma…', '¿Usted sabe qué hora es, joven?', 'Cuidado con esa calle, que está llena de huecos.'];
let chatT = 4;
function updateChatter(dt) {
  chatT -= dt; if (chatT > 0 || player.dead || S.subT > 0.3) return;
  let best = null, bd = player.car ? 7 : 4;
  for (const p of peds) { if (p.state === 'dead' || p.keep) continue; const d = Math.hypot(p.x - player.x, p.z - player.z); if (d < bd) { bd = d; best = p; } }
  if (best) { chatT = rnd(6, 11); const L = best.state === 'flee' ? LINES_FLEE : best.old ? LINES_OLD : LINES_WALK; subtitle('— ' + pick(L), 3); }
  else chatT = 1;
}
const dominoSpots = [];
{
  const tableG = new THREE.BoxGeometry(1.0, 0.08, 1.0), legG = new THREE.CylinderGeometry(0.06, 0.06, 0.75, 6);
  const tileG = new THREE.BoxGeometry(0.06, 0.02, 0.12);
  for (const a of M.areas) {
    if (!{ park: 1, garden: 1, grass: 1 }[a.k] || !a.o || !inBounds(a.o.cx, a.o.cz, 20)) continue;
    let x = a.o.cx, z = a.o.cz; if (!pip(a.p, x, z) || insideObstacle(x, z) || nearRoad(x, z, 1.5)) continue;
    if (dominoSpots.some(d => Math.hypot(d.x - x, d.z - z) < 120)) continue;
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const t = new THREE.Mesh(tableG, lam('#6b4a2b')); t.position.y = 0.78; t.castShadow = true; g.add(t);
    const l = new THREE.Mesh(legG, lam('#4a3220')); l.position.y = 0.38; g.add(l);
    for (let k = 0; k < 10; k++) { const tl = new THREE.Mesh(tileG, lam('#f5f2e8')); tl.position.set(rnd(-0.3, 0.3), 0.83, rnd(-0.3, 0.3)); tl.rotation.y = rnd(0, 3); g.add(tl); }
    const players = [];
    for (let k = 0; k < 4; k++) {
      const a2 = k * Math.PI / 2; const p = makePerson({ old: Math.random() < 0.7, fem: false });
      p.g.position.set(Math.sin(a2) * 0.85, -0.38, Math.cos(a2) * 0.85); p.g.rotation.y = a2 + Math.PI; p.legs[0].rotation.x = p.legs[1].rotation.x = -1.45; p.arms[0].rotation.x = p.arms[1].rotation.x = -0.9; g.add(p.g); players.push(p);
    }
    scene.add(g); addObstacle(mkPoly([[x - 1.3, z - 1.3], [x + 1.3, z - 1.3], [x + 1.3, z + 1.3], [x - 1.3, z + 1.3]], 1.2, { tree: true }));
    dominoSpots.push({ x, z, g, players, t: rnd(0, 3) });
  }
}
const DOMINO = ['¡Capicúa!', '¡Pasé!', '¡Agua! Revuelvan las fichas.', '¡Me pegué con el doble nueve!', 'Compadre, ¿usted juega o piensa?', '¡Se tranca el juego!'];
const vendors = [];
{
  const cartG = new THREE.BoxGeometry(0.9, 0.7, 1.4), umbG = new THREE.ConeGeometry(1.2, 0.5, 8);
  const goods = [['¡Maní tostao, calentico!', '#c8a165'], ['¡Coquitos y caramelos!', '#e9c46a'], ['¡Tamales, tamales!', '#f4a261'], ['¡Guarapo frío!', '#90be6d'], ['¡Pan con lechón!', '#e76f51']];
  for (const p of M.pois) {
    if (vendors.length >= 9 || !/fast_food|cafe|convenience|bus_stop/.test(p.k) || !inBounds(p.p[0], p.p[1], 20) || Math.random() < 0.5) continue;
    const s = nearestNamedRoad(p.p[0], p.p[1]); if (!s) continue;
    const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1, c = segClosest(p.p[0], p.p[1], s.ax, s.az, s.bx, s.bz);
    const nx = -(s.bz - s.az) / L, nz = (s.bx - s.ax) / L, side = ((p.p[0] - c.x) * nx + (p.p[1] - c.z) * nz) > 0 ? 1 : -1;
    const x = c.x + nx * side * (s.w / 2 + 1.45), z = c.z + nz * side * (s.w / 2 + 1.45);
    if (!clearStreet(x,z,1.14) || insideObstacle(x, z) || vendors.some(v => Math.hypot(v.x - x, v.z - z) < 60)) continue;
    const gd = pick(goods); const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(nx * side, nz * side);
    const cart = new THREE.Mesh(cartG, lam(gd[1])); cart.position.y = 0.75; cart.castShadow = true; g.add(cart);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 4), lam('#666')); pole.position.y = 1.9; g.add(pole);
    const umb = new THREE.Mesh(umbG, lam(pick(['#e63946', '#f1faee', '#457b9d', '#ffb703']))); umb.position.y = 2.75; g.add(umb);
    const v = makePerson({ cap: '#f1faee' }); v.g.position.set(0, 0, -1.1); g.add(v.g);
    scene.add(g); addObstacle(mkPoly([[x - 0.8, z - 0.8], [x + 0.8, z - 0.8], [x + 0.8, z + 0.8], [x - 0.8, z + 0.8]], 2, { tree: true }));
    vendors.push({ x, z, g, cry: gd[0], t: rnd(0, 5) });
  }
}
function updateStreetLife(dt) {
  updateChatter(dt);
  for (const d of dominoSpots) {
    const dist = Math.hypot(d.x - player.x, d.z - player.z); d.g.visible = dist < 200; if (dist > 40) continue;
    d.t -= dt; for (const p of d.players) p.arms[1].rotation.x = -0.9 + Math.sin(performance.now() / 300 + p.phase) * 0.15;
    if (d.t < 0) { d.t = rnd(5, 10); if (dist < 12 && S.subT <= 0.3) { subtitle('— ' + pick(DOMINO), 2.5); tone(1800, 0.05, 0.05, 'square'); } }
  }
  for (const v of vendors) {
    const dist = Math.hypot(v.x - player.x, v.z - player.z); v.g.visible = dist < 200;
    v.t -= dt; if (v.t < 0) { v.t = rnd(7, 12); if (dist < 25 && S.subT <= 0.3) subtitle('Pregonero: ' + v.cry, 2.5); }
  }
}

// Instances are spread over the whole map, so one bounding sphere per InstancedMesh cannot frustum-cull
// them: culling is done per instance by distance instead.
scene.traverse(o => { if (o.isInstancedMesh) o.frustumCulled = false; });
// Big instanced sets are split in two draw lists, refreshed as the player moves:
//   near (within the shadow radius): casts shadows;  far (up to the view radius): drawn without shadows.
// Shadow maps are drawn three times (cascades), so this keeps their cost bounded like a real engine's
// "shadow distance" setting.
const cullSets = [];
scene.traverse(o => {
  if (!o.isInstancedMesh || o.userData.noCull || o.count < 150) return;
  const n = o.count, all = o.instanceMatrix.array.slice(), cols = o.instanceColor ? o.instanceColor.array.slice() : null;
  const px = new Float32Array(n), pz = new Float32Array(n); for (let i = 0; i < n; i++) { px[i] = all[i * 16 + 12]; pz[i] = all[i * 16 + 14]; }
  let far = null;
  if (o.castShadow) {
    far = new THREE.InstancedMesh(o.geometry, o.material, n); far.castShadow = false; far.receiveShadow = o.receiveShadow;
    far.frustumCulled = false; far.userData.noCull = true; far.count = 0; far.renderOrder = o.renderOrder;
    if (cols) far.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    o.parent.add(far);
  }
  cullSets.push({ m: o, far, n, all, cols, px, pz });
});
let cullT = 0;
const SHADOW_R = [150, 110, 70, 60];
const INST_R = [240, 190, 150, 120]; // instanced vegetation / props view distance (Ultra / Alto / Medio / Móvil)
// Small prop groups (porches, stalls, monuments, bus stops...) are hidden beyond a view radius: three.js
// walks every visible node for each camera and each shadow cascade, and the city has ~27 000 of them.
// Things that move or manage their own visibility (player, cars, people, train, birds, rockers) are skipped.
const PROP_R = [180, 150, 115, 90];
let propGroups = null;
function collectPropGroups() {
  const skip = new Set(skipList());
  for (const q of peds) if (q.person && q.person.g) skip.add(q.person.g);
  const box = new THREE.Box3(), sph = new THREE.Sphere(); const out = [];
  for (const o of scene.children) {
    if (!o.isGroup || skip.has(o) || o.userData.noCull) continue;
    let n = 0; o.traverse(() => n++); if (n < 12) continue;
    box.setFromObject(o); if (box.isEmpty()) continue; box.getBoundingSphere(sph);
    if (sph.radius > 30) continue; // merged world tiles and other big things stay
    out.push({ o, x: sph.center.x, z: sph.center.z, r: sph.radius });
  }
  return out;
}
let skipList = () => [];
function setCullSkip(fn) { skipList = fn; propGroups = null; }
let lastX = Infinity, lastZ = Infinity, lastQ;
function updateCulling(dt, force) {
  cullT -= dt; if (cullT > 0 && !force) return; cullT = 0.6;
  const q = GFX.economy ? Math.max(GFX.q,2) : GFX.q;
  const R = INST_R[q] || 150, R2 = R * R, S2 = SHADOW_R[q] ** 2, x0 = player.x, z0 = player.z;
  if (!force && propGroups && lastQ === q && Math.hypot(lastX-x0,lastZ-z0)<4) return;
  lastX=x0; lastZ=z0; lastQ=q;
  if (!propGroups) propGroups = collectPropGroups();
  const PR = PROP_R[q];
  for (const g of propGroups) { const d = Math.hypot(g.x - x0, g.z - z0) - g.r; g.o.visible = d < PR; if (g.o.visible) setShadowLod(g.o, d < SMALL_SHADOW_R); }
  updateBatchCulling(x0, z0, q);
  for (const c of cullSets) {
    const arr = c.m.instanceMatrix.array, carr = c.cols ? c.m.instanceColor.array : null; let k = 0;
    const farr = c.far && c.far.instanceMatrix.array, fcarr = c.far && c.cols ? c.far.instanceColor.array : null; let f = 0;
    for (let i = 0; i < c.n; i++) {
      const dx = c.px[i] - x0, dz = c.pz[i] - z0, d2 = dx * dx + dz * dz; if (d2 > R2) continue;
      if (c.far && d2 > S2) { // far: no shadow
        for (let j = 0; j < 16; j++) farr[f * 16 + j] = c.all[i * 16 + j]; if (fcarr) { fcarr[f * 3] = c.cols[i * 3]; fcarr[f * 3 + 1] = c.cols[i * 3 + 1]; fcarr[f * 3 + 2] = c.cols[i * 3 + 2]; } f++;
        continue;
      }
      for (let j = 0; j < 16; j++) arr[k * 16 + j] = c.all[i * 16 + j]; if (carr) { carr[k * 3] = c.cols[i * 3]; carr[k * 3 + 1] = c.cols[i * 3 + 1]; carr[k * 3 + 2] = c.cols[i * 3 + 2]; } k++;
    }
    uploadVisible(c.m,k);
    if (c.far) uploadVisible(c.far,f);
  }
}

// Only transfer the compacted prefix. Original bounds become stale as the
// player moves, so these already range-culled sets skip Three's sphere test.
function uploadVisible(mesh,count) {
  mesh.count=count;
  mesh.frustumCulled=false;
  mesh.visible=count>0;
  if (!count) return;
  for (const attr of [mesh.instanceMatrix,mesh.instanceColor]) if (attr) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0,count*attr.itemSize);
    attr.needsUpdate=true;
  }
}

// ---------------------------------------------------------------- bus stops (real OSM highway=bus_stop nodes)
const busStops = [];
{
  const roofG = new THREE.BoxGeometry(3.4, 0.1, 1.6); const postG = new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6); const benchG = new THREE.BoxGeometry(2.6, 0.08, 0.45); const backG = new THREE.BoxGeometry(3.2, 1.2, 0.05);
  const metal = new THREE.MeshStandardMaterial({ color: 0x3d6f9e, metalness: 0.5, roughness: 0.5 }), wood = new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.8 });
  for (const p of M.pois) {
    if (p.k !== 'bus_stop' || !inBounds(p.p[0], p.p[1], 10)) continue;
    let sg = nearestNamedRoad(p.p[0], p.p[1]);
    if (!sg) { segGrid.query(p.p[0] - 40, p.p[1] - 40, p.p[0] + 40, p.p[1] + 40, tmpA); let bd = 1e9; for (const q of tmpA) { if (q.kind !== 'road') continue; const d = segClosest(p.p[0], p.p[1], q.ax, q.az, q.bx, q.bz).d; if (d < bd) { bd = d; sg = q; } } }
    if (!sg) continue;
    const L = Math.hypot(sg.bx - sg.ax, sg.bz - sg.az) || 1, c = segClosest(p.p[0], p.p[1], sg.ax, sg.az, sg.bx, sg.bz);
    const nx = -(sg.bz - sg.az) / L, nz = (sg.bx - sg.ax) / L, side = ((p.p[0] - c.x) * nx + (p.p[1] - c.z) * nz) >= 0 ? 1 : -1;
    const spot=kerbSpot(c.x+nx*side*(sg.w/2+2.2),c.z+nz*side*(sg.w/2+2.2),nz,-nx,1.9);
    if(!spot)continue;
    const [x,z]=spot;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-nx * side, -nz * side);
    const roof = new THREE.Mesh(roofG, metal); roof.position.y = 2.45; roof.castShadow = true; g.add(roof);
    for (const sx of [-1.5, 1.5]) for (const sz of [-0.6, 0.6]) { const po = new THREE.Mesh(postG, metal); po.position.set(sx, 1.2, sz); g.add(po); }
    const back = new THREE.Mesh(backG, new THREE.MeshPhysicalMaterial({ color: 0x9fb8c8, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.1 })); back.position.set(0, 1.4, -0.65); g.add(back);
    const bench = new THREE.Mesh(benchG, wood); bench.position.set(0, 0.5, -0.35); g.add(bench);
    const label = textSprite('Parada · ' + p.n, '#ffffff', 'rgba(30,70,120,0.85)'); label.scale.multiplyScalar(0.55); label.position.set(0, 2.85, 0); g.add(label);
    const waiting = [];
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) { const pp = makePerson({ old: Math.random() < 0.3 }); pp.g.position.set(-1.1 + i * 0.75, 0, i % 2 ? 0.1 : -0.25); pp.g.rotation.y = rnd(-0.4, 0.4); if (i % 2 === 0) { pp.g.position.y = -0.38; pp.legs[0].rotation.x = pp.legs[1].rotation.x = -1.45; } g.add(pp.g); waiting.push(pp); }
    scene.add(g);
    const footprint=[[-1.6,-0.75],[1.6,-0.75],[1.6,.75],[-1.6,.75]].map(([u,v])=>[x+u*nz+v*nx,z-u*nx+v*nz]);
    addObstacle(mkPoly(footprint,2.5,{tree:true}));
    busStops.push({ name: p.n, x, z, g, waiting });
  }
}

// world/monuments.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- real monuments from the map
const monuments = [];
{
  const marble = new THREE.MeshStandardMaterial({ color: 0xe9e6de, roughness: 0.35 });
  const granite = new THREE.MeshStandardMaterial({ color: 0x8d8a85, roughness: 0.6 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, metalness: 0.85, roughness: 0.38 });
  const bronzeIt = obj => obj.traverse(o => { if (o.isMesh) { o.material = bronze; o.castShadow = true; } });
  const pedestal = (g, w, h) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.3, w + 0.6), granite); b.position.y = 0.15; g.add(b); const p2 = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), marble); p2.position.y = 0.3 + h / 2; p2.castShadow = true; g.add(p2); return 0.3 + h; };
  for (const p of M.pois) {
    if (!inBounds(p.p[0], p.p[1], 5)) continue;
    const n = p.n; let kind = null;
    if (/Columna Truncada/.test(n)) kind = 'column'; else if (/Vaquerito/.test(n)) kind = 'statue'; else if (/^(José )?Martí$/.test(n)) kind = 'bust';
    else if (/Tamarindo/.test(n)) kind = 'tree'; else if (/memorial|artwork/.test(p.k)) kind = 'plaque'; else continue;
    const r = collideCircle(p.p[0], p.p[1], 1.5); const g = new THREE.Group(); g.position.set(r.x, 0, r.z);
    const n0 = nearestNamedRoad(r.x, r.z); if (n0) g.rotation.y = Math.atan2(n0.bx - n0.ax, n0.bz - n0.az) + Math.PI / 2;
    let top = 0;
    if (kind === 'column') { top = pedestal(g, 2.2, 1.4); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 4.2, 20), marble); col.position.y = top + 2.1; col.castShadow = true; g.add(col); const brk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 0.5, 20, 1, false), marble); brk.position.set(0.05, top + 4.4, 0); brk.rotation.z = 0.35; g.add(brk); top += 4.6; }
    else if (kind === 'statue') { top = pedestal(g, 1.6, 2.4); const f = makePerson({ fem: false, cap: '#000' }); f.g.scale.setScalar(1.4); f.g.position.y = top; f.arms[1].rotation.x = -2.6; f.arms[0].rotation.x = 0.3; f.legs[0].rotation.x = 0.35; f.legs[1].rotation.x = -0.2; bronzeIt(f.g); g.add(f.g); top += 2.6; }
    else if (kind === 'bust') { top = pedestal(g, 0.9, 1.5); const f = makePerson({ fem: false, sleeve: true }); f.legs.forEach(l => l.visible = false); f.g.children.forEach(ch => { if (ch.position && ch.position.y < 1.0) ch.visible = false; }); f.g.position.y = top - 1.15 * 0.9; f.g.scale.setScalar(0.9); bronzeIt(f.g); g.add(f.g); top += 0.8; }
    else if (kind === 'tree') { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.8, 4, 10), new THREE.MeshStandardMaterial({ color: 0x5b4a3a, roughness: 0.95 })); t.position.y = 2; t.castShadow = true; g.add(t); const cg = new THREE.IcosahedronGeometry(4.2, 2); const cp = cg.attributes.position; for (let i = 0; i < cp.count; i++) { const k = 1 + Math.sin(cp.getX(i) * 2.1) * Math.cos(cp.getZ(i) * 1.7) * 0.12; cp.setXYZ(i, cp.getX(i) * k, cp.getY(i) * 0.7 * k, cp.getZ(i) * k); } cg.computeVertexNormals(); const cr = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0x3f6b2a, roughness: 0.85 })); cr.position.y = 6.2; cr.castShadow = true; g.add(cr);
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.05), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.6 })); bar.position.set(Math.cos(a) * 2.2, 0.5, Math.sin(a) * 2.2); g.add(bar); } top = 9; }
    else { top = pedestal(g, 0.7, 1.0); const pl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.04), bronze); pl.position.set(0, 1.0, 0.37); g.add(pl); top += 0.2; }
    const lbl = textSprite(n.length > 48 ? n.slice(0, 46) + '…' : n, '#f3e3b5', 'rgba(40,30,15,0.75)'); lbl.scale.multiplyScalar(0.6); lbl.position.set(0, top + 0.8, 0); g.add(lbl);
    scene.add(g); addObstacle(mkPoly([[r.x - 1.3, r.z - 1.3], [r.x + 1.3, r.z - 1.3], [r.x + 1.3, r.z + 1.3], [r.x - 1.3, r.z + 1.3]], top, {}));
    monuments.push({ n, kind, x: r.x, z: r.z, g });
  }
}

// ---------------------------------------------------------------- landmark details: church bell towers, school flagpoles
const flags = [];
{
  const white = new THREE.MeshStandardMaterial({ color: 0xf3efe4, roughness: 0.8 }), dome = new THREE.MeshStandardMaterial({ color: 0x9a6a4a, roughness: 0.7 });
  for (const b of mappedBuildings) {
    if (!inBounds(b.cx, b.cz)) continue;
    const isChurch = /Iglesia|Parroquia|Catedral/i.test(b.name || '');
    if (!isChurch) continue;
    // tower on the polygon vertex nearest the closest street
    const s0 = nearestNamedRoad(b.cx, b.cz); let best = b.pts[0], bd = 1e9;
    for (const q of b.pts) { const d = s0 ? segClosest(q[0], q[1], s0.ax, s0.az, s0.bx, s0.bz).d : 0; if (d < bd) { bd = d; best = q; } }
    const tx = lerp(best[0], b.cx, 0.18), tz = lerp(best[1], b.cz, 0.18), th = Math.max(16, b.h + 9);
    const g = new THREE.Group(); g.position.set(tx, 0, tz);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(4, th, 4).translate(0, th / 2, 0), white); shaft.castShadow = true; g.add(shaft);
    const bel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.4, 4.4), white); bel.position.y = th - 3.6; g.add(bel);
    for (const [ax, az] of [[0, 2.02], [0, -2.02], [2.02, 0], [-2.02, 0]]) { const arch = new THREE.Mesh(new THREE.BoxGeometry(az ? 1.6 : 0.05, 2.2, az ? 0.05 : 1.6), new THREE.MeshStandardMaterial({ color: 0x1a1a1a })); arch.position.set(ax, th - 2, az); g.add(arch); }
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.0, 4.2, 4).rotateY(Math.PI / 4), dome); cap.position.y = th + 2.1; cap.castShadow = true; g.add(cap);
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.7 })); c1.position.y = th + 4.9; g.add(c1);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.12), c1.material); c2.position.y = th + 5.2; g.add(c2);
    scene.add(g); addObstacle(mkPoly([[tx - 2, tz - 2], [tx + 2, tz - 2], [tx + 2, tz + 2], [tx - 2, tz + 2]], th, {}));
  }
  // Cuban flag (national symbol) drawn procedurally: 3 blue + 2 white stripes, red triangle with white star
  const fc = document.createElement('canvas'); fc.width = 256; fc.height = 128; const fg = fc.getContext('2d');
  for (let i = 0; i < 5; i++) { fg.fillStyle = i % 2 ? '#ffffff' : '#002a8f'; fg.fillRect(0, i * 128 / 5, 256, 128 / 5 + 1); }
  fg.fillStyle = '#cf142b'; fg.beginPath(); fg.moveTo(0, 0); fg.lineTo(110, 64); fg.lineTo(0, 128); fg.closePath(); fg.fill();
  fg.fillStyle = '#ffffff'; fg.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 22, a = -Math.PI / 2 + i * Math.PI / 5; fg.lineTo(38 + Math.cos(a) * r, 64 + Math.sin(a) * r); } fg.closePath(); fg.fill();
  const flagTex = new THREE.CanvasTexture(fc); flagTex.colorSpace = THREE.SRGBColorSpace;
  const flagMat = new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.9 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.7, roughness: 0.3 });
  const schoolRe = /Escuela|Politécnico|Seminternado|ESBU|Círculo Infantil|Centro Escolar|Instituto/i;
  const schools = mappedBuildings.filter(b => inBounds(b.cx, b.cz) && (b.kind === 'school' || b.kind === 'kindergarten' || schoolRe.test(b.name || '')))
    .concat(M.areas.filter(a => a.k === 'school' && a.o && inBounds(a.o.cx, a.o.cz)).map(a => ({ cx: a.o.cx, cz: a.o.cz })))
    .concat(M.pois.filter(p => (p.k === 'school' || p.k === 'kindergarten' || schoolRe.test(p.n)) && inBounds(p.p[0], p.p[1])).map(p => ({ cx: p.p[0], cz: p.p[1] })));
  const used = [];
  for (const b of schools) {
    if (used.some(u => Math.hypot(u[0] - b.cx, u[1] - b.cz) < 60)) continue;
    const s0 = nearestNamedRoad(b.cx, b.cz); if (!s0) continue; const c = segClosest(b.cx, b.cz, s0.ax, s0.az, s0.bx, s0.bz);
    const L = Math.hypot(c.x - b.cx, c.z - b.cz) || 1; const k = Math.max(0, (s0.w / 2 + 0.9) / L);
    const x = c.x + (b.cx - c.x) * k, z = c.z + (b.cz - c.z) * k; const ob = insideObstacle(x, z); if ((ob && !ob.tree) || !clearStreet(x,z,.71)) continue; used.push([b.cx, b.cz]);
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.4, 12), new THREE.MeshStandardMaterial({ color: 0xbcb6a8 })); base.position.y = 0.2; g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 8, 8), poleMat); pole.position.y = 4.2; pole.castShadow = true; g.add(pole);
    const fgeo = new THREE.PlaneGeometry(2.4, 1.2, 12, 4); fgeo.translate(1.2, 0, 0);
    const flag = new THREE.Mesh(fgeo, flagMat); flag.position.y = 7.4; flag.castShadow = true; g.add(flag);
    scene.add(g); addObstacle(mkPoly([[x - .4, z - .4], [x + .4, z - .4], [x + .4, z + .4], [x - .4, z + .4]], 8, { tree: true }));
    flags.push({ flag, base: fgeo.attributes.position.array.slice(), t: Math.random() * 10, x, z });
  }
}
function updateFlags(dt) {
  for (const f of flags) {
    if (Math.abs(f.x - player.x) > 150 || Math.abs(f.z - player.z) > 150) continue;
    f.t += dt; const p = f.flag.geometry.attributes.position, b0 = f.base;
    for (let i = 0; i < p.count; i++) { const x = b0[i * 3]; const w = Math.sin(x * 2.6 - f.t * 6) * 0.14 * (x / 2.4) * (1 + weather.amt); p.setZ(i, w); p.setY(i, b0[i * 3 + 1] - (x / 2.4) * 0.08); }
    p.needsUpdate = true; f.flag.geometry.computeVertexNormals(); f.flag.rotation.y = Math.sin(f.t * 0.3) * 0.4;
  }
}

// world/station.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- railway station platforms: canopies on cast-iron columns
const platforms = [];
{
  const roof = new Mesher(), roofCol = C('#7f8b8f'), under = C('#cfc8b8');
  const colG = new THREE.CylinderGeometry(0.11, 0.14, 4.0, 10); colG.translate(0, 2.0, 0);
  const capG = new THREE.BoxGeometry(0.45, 0.18, 0.45); capG.translate(0, 4.0, 0);
  const cols = [];
  for (const f of M.rails) {
    if (f.t !== 'platform' || f.p.length < 3) continue;
    const pts = f.p[0][0] === f.p[f.p.length - 1][0] && f.p[0][1] === f.p[f.p.length - 1][1] ? f.p.slice(0, -1) : f.p;
    const o = mkPoly(pts, 0); if (!inBounds(o.cx, o.cz)) continue;
    roof.poly(pts, 4.85, roofCol, 4); roof.poly(pts, 4.7, under, 4);
    // edge trim around the canopy
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; roof.quad([a[0], 4.7, a[1]], [b[0], 4.7, b[1]], [b[0], 5.0, b[1]], [a[0], 5.0, a[1]], C('#5d686c')); }
    // columns along the platform's long axis
    let best = [0, 0], bl = 0; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); if (d > bl) { bl = d; best = [i, j]; } }
    const A = pts[best[0]], B = pts[best[1]];
    for (let t = 0.06; t < 0.95; t += Math.max(0.05, 7 / bl)) { const x = lerp(A[0], B[0], t), z = lerp(A[1], B[1], t); const q = [lerp(x, o.cx, 0.6), lerp(z, o.cz, 0.6)]; if (pip(pts, q[0], q[1])) { cols.push(q); addObstacle(mkPoly([[q[0] - .2, q[1] - .2], [q[0] + .2, q[1] - .2], [q[0] + .2, q[1] + .2], [q[0] - .2, q[1] + .2]], 4, { tree: true })); } }
    platforms.push(o);
  }
  if (platforms.length) {
    const rm2 = roof.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.6, side: THREE.DoubleSide }), true); scene.add(rm2);
    const dummy = new THREE.Object3D(); const iron = new THREE.MeshStandardMaterial({ color: 0x2d3a36, metalness: 0.7, roughness: 0.45 });
    const cm2 = new THREE.InstancedMesh(colG, iron, cols.length), km = new THREE.InstancedMesh(capG, iron, cols.length);
    cols.forEach((q, i) => { dummy.position.set(q[0], 0.5, q[1]); dummy.updateMatrix(); cm2.setMatrixAt(i, dummy.matrix); km.setMatrixAt(i, dummy.matrix); });
    cm2.castShadow = true; cm2.frustumCulled = km.frustumCulled = false; scene.add(cm2, km);
    for (let i = 0; i < cols.length; i += 3) LAMP_POS.push([cols[i][0], cols[i][1], 0]);
  }
}

// world/hospital.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- Hospital Militar: entrance sign + parked ambulances
const hospAmb = [];
{
  {
    const b = { cx: HOSPITAL[0], cz: HOSPITAL[1] }; let s0 = nearestNamedRoad(HOSP_SPAWN[0], HOSP_SPAWN[1]);
    if (!s0) { segGrid.query(HOSP_SPAWN[0] - 40, HOSP_SPAWN[1] - 40, HOSP_SPAWN[0] + 40, HOSP_SPAWN[1] + 40, tmpA); let bd = 1e9; for (const q of tmpA) { if (q.kind !== 'road') continue; const d = segClosest(HOSP_SPAWN[0], HOSP_SPAWN[1], q.ax, q.az, q.bx, q.bz).d; if (d < bd) { bd = d; s0 = q; } } }
    if (s0) {
      const L = Math.hypot(s0.bx - s0.ax, s0.bz - s0.az) || 1, dx = (s0.bx - s0.ax) / L, dz = (s0.bz - s0.az) / L; const c0 = segClosest(HOSP_SPAWN[0], HOSP_SPAWN[1], s0.ax, s0.az, s0.bx, s0.bz), c = { x: c0.x, z: c0.z };
      const side = ((b.cx - c.x) * -dz + (b.cz - c.z) * dx) >= 0 ? 1 : -1; const nx = -dz * side, nz = dx * side; const h = Math.atan2(dx, dz);
      for (let i = 0; i < 2; i++) { const t = (i - 0.5) * 7; const x = c.x + dx * t + nx * (s0.w / 2 - 1.2), z = c.z + dz * t + nz * (s0.w / 2 - 1.2); if (!insideObstacle(x, z)) hospAmb.push(spawnCar('ambulancia', x, z, h, { parked: true, keepAlive: true })); }
      const sx = c.x + nx * (s0.w / 2 + 2.2), sz = c.z + nz * (s0.w / 2 + 2.2);
      const g = new THREE.Group(); g.position.set(sx, 0, sz); g.rotation.y = Math.atan2(-nx, -nz);
      for (const px of [-1.4, 1.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.6 })); p.position.set(px, 1.3, 0); g.add(p); }
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.08), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })); panel.position.y = 2.5; g.add(panel);
      const tc = document.createElement('canvas'); tc.width = 512; tc.height = 128; const tg = tc.getContext('2d'); tg.fillStyle = '#fff'; tg.fillRect(0, 0, 512, 128); tg.fillStyle = '#c8102e'; tg.fillRect(20, 44, 70, 40); tg.fillRect(35, 29, 40, 70); tg.fillStyle = '#123'; tg.font = 'bold 38px Roboto Condensed, Arial'; tg.textBaseline = 'middle'; tg.fillText('HOSPITAL MILITAR', 110, 46); tg.font = '24px Roboto Condensed, Arial'; tg.fillText('Cdte. Manuel «Piti» Fajardo', 110, 92);
      const tt = new THREE.CanvasTexture(tc); tt.colorSpace = THREE.SRGBColorSpace; const face = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.82), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.5 })); face.position.set(0, 2.5, 0.045); g.add(face);
      scene.add(g); addObstacle(mkPoly([[sx - 1.6, sz - 0.4], [sx + 1.6, sz - 0.4], [sx + 1.6, sz + 0.4], [sx - 1.6, sz + 0.4]], 3, { tree: true }));
      hospAmb.sign = [sx, sz, nx, nz];
    }
  }
}
function updateBeacons() { const on = Math.floor(performance.now() / 250) % 2; for (const c of cars) if (c.type === 'ambulancia' && c.mesh.bar && !c.burnt) { c.mesh.bar[0].material.emissive.setHex(on ? 0xff0000 : 0x220000); c.mesh.bar[1].material.emissive.setHex(on ? 0x220000 : 0xff0000); } }

// entities/birds.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- birds: soaring vultures (tiñosas) and pigeon flocks
const birds = [];
{
  const mkBird = (span, col) => {
    const g = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, side: THREE.DoubleSide });
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6).scale(span * 0.07, span * 0.06, span * 0.22), mat); g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(span * 0.045, 8, 6), new THREE.MeshStandardMaterial({ color: span > 1.2 ? 0xb03a2e : col })); head.position.z = span * 0.24; g.add(head);
    const wings = [];
    for (const sd of [-1, 1]) {
      const w = new THREE.Group(); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(sd * span * 0.5, span * 0.08); sh.lineTo(sd * span * 0.55, -span * 0.06); sh.lineTo(sd * span * 0.12, -span * 0.12); sh.lineTo(0, -span * 0.1);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), mat); w.add(m); g.add(w); wings.push(w);
    }
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(span * 0.12, span * 0.14).rotateX(-Math.PI / 2), mat); tail.position.z = -span * 0.26; g.add(tail);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); return { g, wings };
  };
  // vultures: wide slow circles over a few spots of the barrio, wings almost still (soaring)
  for (let i = 0; i < 7; i++) { const b = mkBird(1.8, 0x1c1a19); birds.push(Object.assign(b, { kind: 'vulture', cx: rnd(-300, 300), cz: rnd(-300, 300), r: rnd(25, 60), h: rnd(45, 90), a: rnd(0, TAU), sp: rnd(0.08, 0.14) * (Math.random() < 0.5 ? 1 : -1), ph: rnd(0, 6) })); }
  // pigeons: small flocks hopping between roofs
  for (let f = 0; f < 4; f++) { const cx = rnd(-250, 250), cz = rnd(-250, 250); for (let i = 0; i < 9; i++) { const b = mkBird(0.55, pick([0x8a8f99, 0x6d717a, 0xb9b5ae, 0x4c4f57])); birds.push(Object.assign(b, { kind: 'pigeon', flock: f, cx, cz, ox: rnd(-6, 6), oz: rnd(-6, 6), oy: rnd(-2, 2), r: rnd(18, 30), h: rnd(10, 18), a: rnd(0, 0.6), sp: 0.5, ph: rnd(0, 6) })); } }
}
let birdT = 0;
function updateBirds(dt) {
  birdT += dt;
  for (const b of birds) {
    const far = Math.abs(b.cx - player.x) > 450 || Math.abs(b.cz - player.z) > 450; b.g.visible = !far && weather.amt < 0.7; if (!b.g.visible) continue;
    b.a += b.sp * dt * (b.kind === 'pigeon' ? 1 : 1);
    const x = b.cx + Math.cos(b.a) * b.r + (b.ox || 0), z = b.cz + Math.sin(b.a) * b.r + (b.oz || 0);
    const y = b.h + (b.oy || 0) + Math.sin(birdT * 0.5 + b.ph) * (b.kind === 'vulture' ? 4 : 1.5);
    b.g.position.set(x, y, z); b.g.rotation.y = Math.atan2(-Math.sin(b.a) * Math.sign(b.sp), Math.cos(b.a) * Math.sign(b.sp)); b.g.rotation.z = (b.kind === 'vulture' ? 0.35 : 0.2) * Math.sign(b.sp);
    const flap = b.kind === 'vulture' ? Math.sin(birdT * 1.2 + b.ph) * 0.08 + 0.12 : Math.sin(birdT * 14 + b.ph) * 0.7;
    b.wings[0].rotation.z = flap; b.wings[1].rotation.z = -flap;
    if (b.kind === 'pigeon' && Math.random() < dt * 0.02 && b.ox !== undefined) { const nx = rnd(-250, 250), nz = rnd(-250, 250); for (const o of birds) if (o.flock === b.flock) { o.cx = nx; o.cz = nz; } }
  }
}

// entities/porchLife.js — generated from the original single-file game by tools/split.mjs, then maintained by hand.


// ---------------------------------------------------------------- porch life: rocking chairs (sillones) with neighbours, bicycles leaning on facades
const rockers = [];
{
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.75 }), cane = new THREE.MeshStandardMaterial({ color: 0xc9a66b, roughness: 0.9 });
  function mkRocker() {
    const g = new THREE.Group(); const rk = new THREE.Group(); g.add(rk);
    for (const sd of [-0.26, 0.26]) { const runner = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 6, 18, 1.1), wood); runner.rotation.set(0, Math.PI / 2, Math.PI / 2 + 0.95 - 1.1 / 2 + Math.PI / 2 - 0.4); runner.position.set(sd, 0.6, 0.05); rk.add(runner);
      const legF = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 6), wood); legF.position.set(sd, 0.28, 0.22); rk.add(legF); const legB = legF.clone(); legB.position.z = -0.2; legB.scale.y = 2.4; legB.position.y = 0.55; legB.rotation.x = -0.18; rk.add(legB);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.5), wood); arm.position.set(sd, 0.68, 0.02); rk.add(arm); }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.45), cane); seat.position.set(0, 0.47, 0.02); rk.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.55, 0.03), cane); back.position.set(0, 0.85, -0.24); back.rotation.x = -0.18; rk.add(back);
    rk.traverse(o => { if (o.isMesh) o.castShadow = true; }); return { g, rk };
  }
  const bikeMat = () => new THREE.MeshStandardMaterial({ color: pick(['#1d3557', '#9b2226', '#2a2a2a', '#3a5a40', '#6c757d']), metalness: 0.5, roughness: 0.5 });
  function mkBike() {
    const g = new THREE.Group(); const fm = bikeMat();
    for (const z of [-0.52, 0.52]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 6, 22), TIRE); w.rotation.y = Math.PI / 2; w.position.set(0, 0.35, z); g.add(w); }
    const tube = (len, x, y, z, rx) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 6), fm); t.position.set(x, y, z); t.rotation.x = rx; g.add(t); };
    tube(0.75, 0, 0.6, 0.05, Math.PI / 2 - 0.15); tube(0.6, 0, 0.55, -0.22, 0.35); tube(0.62, 0, 0.5, 0.33, -0.45); tube(0.45, 0, 0.42, -0.42, 1.2);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 6), CHROME); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.92, 0.48); g.add(bar);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.22), lam('#111')); saddle.position.set(0, 0.86, -0.25); g.add(saddle);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
  }
  for (const h of houses) {
    const [dx, dz] = h.dir, [nx, nz] = h.nrm, [cx, cz] = h.c; const rot = Math.atan2(-nx, -nz);
    if (h.porch && rockers.length < 260 && srnd() < 0.5) {
      const n = 1 + (srnd() < 0.5 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const t = (i === 0 ? -1 : 1) * (h.fw / 4); const px = cx - nx * (h.dp / 2 + 0.75) + dx * t, pz = cz - nz * (h.dp / 2 + 0.75) + dz * t;
        const r = mkRocker(); r.g.position.set(px, 0, pz); r.g.rotation.y = rot + rnd(-0.3, 0.3);
        let who = null; if (rockers.filter(o => o.who).length < 90 && srnd() < 0.4) { who = makePerson({ old: srnd() < 0.7 }); who.g.position.set(0, -0.38, 0.05); who.legs[0].rotation.x = who.legs[1].rotation.x = -1.45; who.arms[0].rotation.x = who.arms[1].rotation.x = -0.4; r.rk.add(who.g); }
        scene.add(r.g); rockers.push({ r, x: px, z: pz, ph: srnd() * 6, sp: 1.6 + srnd() * 0.8, who });
      }
    }
    if (srnd() < 0.05) { const b = mkBike(); const t = (srnd() - 0.5) * (h.fw - 1.5); b.position.set(cx - nx * (h.dp / 2 + 0.22) + dx * t, 0, cz - nz * (h.dp / 2 + 0.22) + dz * t); b.rotation.set(0, Math.atan2(dx, dz), 0.18); scene.add(b); }
  }
}
function updateRockers(dt) {
  const tt = performance.now() / 1000;
  for (const o of rockers) { const d = Math.abs(o.x - player.x) + Math.abs(o.z - player.z); o.r.g.visible = d < 90; if (d > 60) continue; o.r.rk.rotation.x = o.who ? Math.sin(tt * o.sp + o.ph) * 0.12 : 0; }
}

// ---------------------------------------------------------------- real traffic furniture from OSM: PARE signs, zebra crossings, railway crossbucks
const trafficSigns = [];
{
  const signTex = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const pare = signTex(g => { g.clearRect(0, 0, 128, 128); g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); } g.closePath(); g.fillStyle = '#ffffff'; g.fill(); g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); } g.closePath(); g.fillStyle = '#c8102e'; g.fill(); g.fillStyle = '#fff'; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PARE', 64, 66); });
  const rail = signTex(g => { g.clearRect(0, 0, 128, 128); g.translate(64, 64); for (const r of [0.6, -0.6]) { g.save(); g.rotate(r); g.fillStyle = '#ffffff'; g.fillRect(-60, -12, 120, 24); g.strokeStyle = '#c8102e'; g.lineWidth = 4; g.strokeRect(-60, -12, 120, 24); g.restore(); } g.fillStyle = '#111'; g.font = 'bold 13px Arial'; g.textAlign = 'center'; g.fillText('FERROCARRIL', 0, 5); });
  const pole = new THREE.CylinderGeometry(0.04, 0.04, 2.4, 8); pole.translate(0, 1.2, 0); const poleM = new THREE.MeshStandardMaterial({ color: 0x9a9a9a, metalness: 0.6, roughness: 0.4 });
  const zebraM = new THREE.MeshStandardMaterial({ color: 0xf2f0e6, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4 });
  for (const sg of (M.signs || [])) {
    const [x, z] = sg.p; if (!inBounds(x, z)) continue;
    segGrid.query(x - 15, z - 15, x + 15, z + 15, tmpA); let best = null, bd = 1e9; for (const q of tmpA) { if (q.kind !== 'road' && !(sg.k === 'level_crossing' && q.kind === 'rail')) continue; if (q.kind !== 'road' && sg.k !== 'level_crossing') continue; const d = segClosest(x, z, q.ax, q.az, q.bx, q.bz).d; if (d < bd) { bd = d; best = q; } }
    if (!best) continue;
    const L = Math.hypot(best.bx - best.ax, best.bz - best.az) || 1, dx = (best.bx - best.ax) / L, dz = (best.bz - best.az) / L, nx = -dz, nz = dx, ang = Math.atan2(dx, dz);
    if (sg.k === 'crossing') {
      const g = new THREE.Group(); g.position.set(x, 0.144, z); g.rotation.y = ang;
      for (let i = -3; i <= 3; i++) { const st = new THREE.Mesh(new THREE.PlaneGeometry(best.w * 0.9, 0.45).rotateX(-Math.PI / 2), zebraM); st.position.z = i * 0.9; g.add(st); }
      scene.add(g); trafficSigns.push(g); continue;
    }
    if (sg.k === 'traffic_signals') continue;
    const tex = sg.k === 'level_crossing' ? rail : pare;
    const off = (best.w || 7) / 2 + 1.1; const spot=kerbSpot(x+nx*off,z+nz*off,dx,dz,.4,true);
    if(!spot) continue;
    const [px,pz]=spot;
    const g = new THREE.Group(); g.position.set(px, 0, pz); g.rotation.y = ang + Math.PI;
    g.add(new THREE.Mesh(pole, poleM));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, roughness: 0.4, side: THREE.DoubleSide })); face.position.set(0, 2.3, 0.05); g.add(face);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); trafficSigns.push(g);
    addObstacle(mkPoly([[px - .15, pz - .15], [px + .15, pz - .15], [px + .15, pz + .15], [px - .15, pz + .15]], 2.4, { tree: true }));
  }
}
const signals=[];
const housing=new THREE.MeshStandardMaterial({color:0x263138,roughness:.65});
const dark=new THREE.MeshBasicMaterial({color:0x172125});
const mast=new THREE.CylinderGeometry(.065,.085,3.8,8);
const box=new THREE.BoxGeometry(.52,1.42,.37);
const lens=new THREE.CircleGeometry(.17,16);
const colors$1={red:0xff261e,amber:0xffbe15,green:0x29ff86};
const lamps=Object.entries(colors$1).map(([name,color])=>[name,new THREE.MeshBasicMaterial({color,toneMapped:false})]);
for (const r of lights) {
  const g=new THREE.Group(), x=Math.sin(r.h), z=Math.cos(r.h), off=r.width/2+.85;
  const spot=kerbSpot(r.b.x-r.line*x-off*z,r.b.z-r.line*z+off*x,x,z,.37,true);
  if(!spot) continue;
  g.position.set(spot[0],0,spot[1]);
  g.rotation.y=r.h+Math.PI;
  const post=new THREE.Mesh(mast,housing), body=new THREE.Mesh(box,housing);
  post.position.y=1.9; body.position.set(0,3.35,.17); g.add(post,body);
  const bulbs=lamps.map(([name,material],i)=>{
    const mesh=new THREE.Mesh(lens,dark);
    mesh.position.set(0,3.79-i*.44,.361); g.add(mesh);
    return {name,material,mesh};
  });
  scene.add(g); signals.push({r,g,bulbs});
}
function updateSignals(time) {
  for (const s of signals) {
    const {g,r,bulbs}=s;
    g.visible=Math.hypot(g.position.x-player.x,g.position.z-player.z)<155;
    if (!g.visible) continue;
    const state=phase(r,time);
    if (s.state===state) continue;
    s.state=state;
    for (const b of bulbs) b.mesh.material=b.name===state ? b.material : dark;
  }
}
updateSignals(0);

const cache=new Map();
const cube=new THREE.BoxGeometry(), cylinder=new THREE.CylinderGeometry(.5,.5,1,16);
const mats=new Map();
function material(color){
  if(!mats.has(color)) mats.set(color,new THREE.MeshStandardMaterial({color,roughness:.72}));
  return mats.get(color);
}
function build(kind,car){
  const scene=new THREE.Scene(), walls=[], shop=kind==='shop', workshop=kind==='garage'||kind==='repair';
  scene.background=new THREE.Color('#102831');
  const sky=new THREE.HemisphereLight(0xfff4dd,0x9ac3ca,2.4);
  const sun=new THREE.DirectionalLight(0xffe6be,3.8); sun.position.set(-4,8,4);
  scene.add(sky,sun);
  function box(x,y,z,w,h,d,color,solid=false,geo=cube){
    const m=new THREE.Mesh(geo,material(color));m.scale.set(w,h,d);m.position.set(x,y,z);scene.add(m);
    if(solid)walls.push([x,z,w/2+.24,d/2+.24]);return m;
  }
  const wood='#914932',white='#ffedcd',teal='#207d7a',ink='#21394a',sunny='#ffb638';
  const trim=kind==='flat'?'#964b63':shop?'#b84038':teal;
  for(let i=0;i<10;i++)for(let j=0;j<8;j++){
    const tile=(i+j)%2;
    box(i-4.5,-0.09,j-3.5,.995,.18,.995,workshop?(tile?'#778990':'#687980'):(tile?white:'#e4c59f'));
    if(!workshop && tile)box(i-4.5,.005,j-3.5,.25,.01,.25,trim).rotation.y=.785;
  }
  for(const [y,h,col] of [[2.32,2.56,workshop?'#93abb4':'#f9d79c'],[.52,1.04,trim],[1.08,.08,white],[3.6,.15,wood]]){
    const thickness=col===white || col===wood ? .175 : .14;
    box(0,y,-4,10,h,thickness,col);box(-5,y,0,thickness,h,8,col);
  }
  for(const x of [-2.9,2.9]){
    box(x,2.2,-3.9,2.3,1.85,.1,white);
    box(x,2.2,-3.83,2.06,1.61,.08,'#66cce9');
    for(let i=-1;i<=1;i++)box(x+i*.67,2.2,-3.76,.065,1.65,.08,trim);
    for(let i=0;i<6;i++)box(x,1.49+i*.28,-3.71,2.12,.06,.12,trim).rotation.x=.35;
  }
  // Framed sunset print and a potted palm
  box(0,2.24,-3.86,2.2,1.55,.1,wood);box(0,2.24,-3.78,2,1.36,.1,'#ff815a');
  box(.44,2.36,-3.71,.76,.045,.76,sunny,false,cylinder).rotation.x=Math.PI/2;
  box(0,1.86,-3.66,2,.61,.08,teal);
  box(-4.2,.39,3,.8,.78,.8,'#ce6139',true,cylinder);
  for(let i=0;i<11;i++){
    const a=i*2.4;const leaf=box(-4.2+Math.cos(a)*.3,1.24,3+Math.sin(a)*.3,.28,1.35,.13,i%2?'#379760':'#216c48');
    leaf.rotation.set(Math.sin(a)*.7,0,-Math.cos(a)*.7);
  }
  const palette=[sunny,teal,'#d94334',white,'#588ac2'];
  let vehicle;
  if(workshop){
    for(const x of [-1.6,1.6]){
      box(x,1.45,-0.55,.26,2.9,.4,'#2369a5',true);
      box(x,.26,-0.55,.34,.52,3.8,sunny);
    }
    const model=makeCarMesh(car?.type||'lada',car?.color||'#ef7536');
    vehicle=model;model.g.position.set(0,.35,-0.65);scene.add(model.g);
    const scale=car?.type==='guagua'?.46:1;model.g.scale.setScalar(scale);
    walls.push([0,-0.55,1.88,2.83]);
    box(-4.22,.64,-0.6,1.22,1.28,3.5,'#c83232',true);
    for(let i=0;i<5;i++)box(-3.59,.23+i*.22,-0.6,.06,.045,2.9,white);
    box(-4.2,1.33,-0.6,1.4,.15,3.7,ink);
    for(let i=0;i<6;i++)box(-4.21,1.61,-2+i*.5,.23,.48,.21,palette[i%5]);
  }else if(shop){
    box(0,.59,-0.45,6,1.18,1,trim,true);box(0,1.22,-0.45,6.3,.14,1.23,wood);
    for(let i=0;i<9;i++)box(i*.58-2.32,.62,.06,.07,.94,.06,white);
    for(let j=0;j<3;j++){
      box(-4.28,.6+j*.76,-1,1.26,.1,4,wood,true);
      for(let i=0;i<10;i++)box(-4.2,.9+j*.76,-2.73+i*.38,.24,.52,.24,palette[(i+j)%5],false,cylinder);
    }
    for(let x=-2;x<=2;x+=2) {
      box(x,.44,.91,.24,.85,.24,ink,true,cylinder);box(x,.9,.91,.78,.12,.78,sunny,false,cylinder);
      box(x,1.44,-0.45,.28,.31,.28,white,false,cylinder);
    }
  }else {
    box(-3.85,.5,-1.15,1.82,.9,4,wood,true);
    box(-3.85,1,-1.15,1.8,.26,3.95,white);box(-3.85,1.18,-0.56,1.83,.16,2.85,trim);
    box(-3.85,1.24,-2.59,1.34,.3,.67,white);
    box(1.71,.41,-2.83,4.52,.79,1.49,trim,true);box(1.71,1.1,-3.39,4.5,1.16,.41,trim);
    for(let i=0;i<3;i++){
      box(.36+i*1.35,.84,-2.63,1.3,.21,1,'#62b9b1');
      box(.36+i*1.35,1.3,-3,.74,.72,.24,i===1?white:sunny).rotation.z=i*.16-.15;
    }
    box(1.55,.022,-0.34,4.75,.034,2.76,'#b95839');
    box(1.55,.53,-0.42,2.65,.17,1.22,wood,true);
    for(const x of [.48,2.62])for(const z of [-0.85,.02])box(x,.25,z,.13,.5,.13,wood);
    for(let i=0;i<3;i++)box(1.1,.66+i*.09,-0.42,.65,.085,.48,palette[i]).rotation.y=i*.14;
    box(2.28,.8,-0.4,.29,.4,.29,white,false,cylinder);
  }
  if(vehicle) {
    for(const mesh of vehicle.g.children) if(mesh.material===vehicle.body) {
      mesh.material=new THREE.MeshStandardMaterial({color:car?.color||'#ef7536',roughness:.36});
      vehicle.body=mesh.material;break;
    }
  }
  const avatar=makePerson(PLAYER_LOOK);scene.add(avatar.g);
  // Indoor lighting has no outdoor shadow cascades.
  scene.traverse(m=>{if(m.isMesh && m.visible && m.material?.defines?.USE_CSM){
    const old=m.material;
    m.material=new THREE.MeshStandardMaterial({color:old.color,map:old.map,vertexColors:old.vertexColors,roughness:.7});
  }});
  return {scene,avatar,walls,vehicle};
}
function roomView(kind,car){
  const key=kind+(car?.type||'');
  if(!cache.has(key))cache.set(key,build(kind,car));
  const {scene,avatar,walls,vehicle}=cache.get(key);
  const cam=new THREE.OrthographicCamera(-7,7,5,-5,.1,80);
  cam.position.set(5,12,16);cam.lookAt(0,1.3,0);
  const ray=new THREE.Raycaster(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const p=avatar.g.position;p.set(0,0,3.13);avatar.g.rotation.y=Math.PI;
  let dest=null, width=0;
  function click(e){
    ray.setFromCamera({x:e.clientX/width*2-1,y:1-e.clientY/innerHeight*2},cam);
    dest=ray.ray.intersectPlane(ground,new THREE.Vector3());
  }
  canvas$1.addEventListener('pointerdown',click);
  function clear(x,z){return Math.abs(x)<4.73 && Math.abs(z)<3.7 && !walls.some(([a,b,w,h])=>Math.abs(x-a)<w && Math.abs(z-b)<h);}
  function paint(col){if(vehicle) vehicle.body.color.set(col); }
  if(car)paint(car.color);
  return {paint,stop(){canvas$1.removeEventListener('pointerdown',click);renderer.setViewport(0,0,innerWidth,innerHeight);},
    draw(dt){
      width=document.querySelector('#mobileOS .device').getBoundingClientRect().left;
      const aspect=width/innerHeight, half=Math.max(5.5,6.5/aspect);
      cam.top=half;cam.bottom=-half;cam.right=half*aspect;cam.left=-cam.right;cam.updateProjectionMatrix();
      let x=Number(!!keys.d)-Number(!!keys.a),z=Number(!!keys.s)-Number(!!keys.w);
      if(x||z){dest=null;[x,z]=[x*16+z*5,z*16-x*5];}
      if(dest){x=dest.x-p.x;z=dest.z-p.z;}
      const d=Math.hypot(x,z), step=Math.min(d,dt*3);
      if(d>.06){
        const nx=p.x+x*step/d,nz=p.z+z*step/d;
        if(clear(nx,p.z))p.x=nx;
        if(clear(p.x,nz))p.z=nz;
        avatar.g.rotation.y=Math.atan2(x,z);
      }else dest=null;
      animPerson(avatar,d>.06?3:0,dt);
      renderer.setViewport(0,0,width,innerHeight);renderer.render(scene,cam);
    }};
}

const home={x:homeSpot[0],z:homeSpot[1],name:'Tu casa',kind:'home'};
const dist=p=>Math.hypot(p.x-player.x,p.z-player.z);
const flat=houses.filter(h=>h!==HOME && h.floors===1).map(h=>({
  x:h.c[0]-h.nrm[0]*(h.dp/2+1.1),z:h.c[1]-h.nrm[1]*(h.dp/2+1.1),
  name:'Casa del patio',kind:'flat'
})).find(p=>Math.hypot(p.x-home.x,p.z-home.z)>95 && Math.hypot(p.x-home.x,p.z-home.z)<240 && !collideCircle(p.x,p.z,.5).hit);
L.flat=flat;
const owned=()=>cars.find(c=>c.owned && !c.burnt);
const original=owned();
const parking=original ? {x:original.x,z:original.z,h:original.h} : null;
L.syncFleet=()=>{
  const c=owned();
  if (c) life.fleet[c.type]={hp:c.hp,color:c.color};
  life.hour=S.gameHour;
};
if(Number.isFinite(life.hour)) S.gameHour=life.hour;
addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{if(document.hidden) save();});
const catalog={lada:0,moto:390,moskvich:780,almendron:1250,bicitaxi:260};
const colors={'Caribe':'#37a5ac','Coral':'#ee5141','Marfil':'#fff3d4','Mango':'#ffb32c','Noche':'#293250'};
const panel=document.createElement('section');
panel.id='mobileOS'; panel.hidden=true;
panel.innerHTML='<div class="device"><header><b>Santa Clara</b><span id="wallet"></span><button id="leavePanel">Cerrar ×</button></header><nav></nav><article></article><footer role="status"></footer></div>';
document.body.append(panel);
const content=panel.querySelector('article'), nav=panel.querySelector('nav'), status=panel.querySelector('footer');
let page, place, room, offer, lastNote='';
const note=t=>{status.textContent=t;};
function el(tag,text,parent=content) {
  const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
}
function button(title,fn,parent=content,description='') {
  const b=el('button',title,parent);b.setAttribute('aria-label',title);
  if(description) el('small',description,b);
  b.onclick=fn;
  return b;
}
function wallet(){ $('wallet').textContent='$'+player.money+'  ·  '+$('clock').textContent; }
function record(text) {
  life.receipts.unshift(text);life.receipts.length=Math.min(12,life.receipts.length);
}
function spend(price,label,fn) {
  if (player.money<price) return note('Te faltan $'+(price-player.money));
  if (fn()===false) return;
  player.money-=price; record(label+'  −$'+price); sfx.coin();
  lastNote=save()? label+' · Guardado':'No se pudo guardar en este navegador';
  display(page);
}
function show() {
  clearControls(); S.panel=true; panel.hidden=false;
  if (document.pointerLockElement) document.exitPointerLock();
  if(master) master.gain.value=.12;
  tone(720,.09,.08,'sine');
}
function close(relock=true) {
  if(room) room.stop();
  room=place=null;
  document.body.classList.remove('indoors');
  clearControls(); S.panel=false; panel.hidden=true;
  if(master) master.gain.value=.6;
  if(relock && !paused && !document.body.classList.contains('touch')) lockPointer();
}
$('leavePanel').onclick=()=>close();
function guide(p) {navigateTo(p);close();subtitle('GPS · '+p.name,1.8);}
function phone() {
  if (player.dead) return;
  offer=null;show();display('Avisos');
}
const tasks=[
  ['Batería descargada','Al girar la llave se apaga el tablero. La batería marca 10 V.',['Cambiar la batería','Revisar el embrague','Inflar las ruedas']],
  ['Pinchazo','El neumático trasero pierde aire y tiene un clavo.',['Reparar el pinchazo','Cambiar el aceite','Revisar las luces']],
  ['Fallo de carga','Con el motor en marcha, la tensión sigue bajando y el testigo de carga permanece encendido.',['Revisar el alternador','Ajustar la dirección','Cambiar el filtro de aire']]
];
function mechanic() {
  const p=life.jobs===0 ? home : pick([...(flat?[flat]:[]),...garages]);
  const name=p.name || 'Chapistería', diagnosis=life.jobs%tasks.length;
  return {title:'Mecánica a domicilio',intro:'Ve a '+name+' y revisa el carro',reward:180+diagnosis*35,repair:true,diagnosis,
    stages:[{x:p.x,z:p.z,r:4,text:'Bájate en '+name+' y pulsa E para revisar el carro',check:()=>false}]};
}
function work() {
  if (mission) {
    el('h2',mission.title);el('p',mission.stages[mission.stage].text);
    if (mission.repair && placeHere()?.kind==='repair') button('Revisar el carro',enterPlace);
    button('Volver a la ruta',()=>{navigateTo(null);close();});
    if (mission.phone) button('Cancelar encargo',()=>{failMission();offer=null;display('Avisos');});
    return;
  }
  if (offer) {
    el('h2',offer.title);el('p',offer.intro);el('p',offer.stages[0].text);
    button('Aceptar · $'+offer.reward,()=>{
      const job=offer;job.phone=true;
      job.onDone=()=>{record(job.title+'  +$'+job.reward);if(job.repair)life.jobs++;};
      navigateTo(null);close();startMission(job);offer=null;
    }).className='primary';
    button('Otros avisos',()=>{offer=null;display('Avisos');});return;
  }
  el('h2','Trabajo en el barrio');
  const grid=el('div','');grid.className='cards';
  for (const [label,detail,make] of [
    ['Mecánica','Diagnostica una avería',mechanic],
    ['Botero','Recoge a un pasajero',()=>genTaxi({who:'Central de taxis',x:player.x,z:player.z})],
    ['Reparto','Recoge y entrega un pedido',()=>genDelivery({who:'la bodega',x:player.x,z:player.z})],
    ['Carrera','Pasa por los controles',()=>genRace(contacts.find(c=>c.gen===genRace) || contacts[0])]
  ]) button(label,()=>{offer=make();display('Avisos');},grid,detail);
}
function garage() {
  el('h2','Mi garaje');
  el('p','Puedes cambiar de vehículo a pie junto a casa. El que elijas te esperará allí al volver a jugar.');
  for(const [type,price] of Object.entries(catalog)){
    const info=life.fleet[type], c=owned(), name=CAR_TYPES[type].name;
    const active=type===life.active && c;
    const b=button(name,()=>{
      if(active) return guide({...c,name});
      if(!info) {
        content.replaceChildren();el('h2',name);el('p','Se añadirá al garaje. Podrás sacarlo junto a tu casa.');
        button('Comprar · $'+price,()=>spend(price,name,()=>{life.fleet[type]={hp:100,color:CAR_TYPES[type].colors[0]};})).className='primary';
        button('Volver',()=>display('Garaje'));return;
      }
      if(player.car || dist(home)>12 || !parking) return note('Bájate junto a tu casa para sacar el vehículo.');
      if(cars.some(o=>o!==c && !o.burnt && Math.hypot(o.x-parking.x,o.z-parking.z)<4)) return note('La plaza está ocupada.');
      L.syncFleet();
      if(c) removeCar(c);
      life.active=type;
      spawnCar(type,parking.x,parking.z,parking.h,{...life.fleet[type],parked:true,owned:true,keepAlive:true});
      save();close();subtitle(name+' · Listo frente a casa',2);
    },content,active?'En la calle · GPS':info?'Sacar del garaje':'Comprar · $'+price);
    b.style.borderLeft='5px solid '+(info?.color || CAR_TYPES[type].colors[0]);
  }
}
function places() {
  el('h2','Mis lugares');
  button('Tu casa',()=>guide(home),content,'Dormir · Guardar partida');
  if(flat) {
    button(flat.name,()=>guide(flat),content,life.flat?'Segunda vivienda':'Visitar · En venta por $950');
    if(!life.flat) button('Comprar casa del patio · $950',()=>{
      if(player.money<950) return note('Te faltan $'+(950-player.money));
      content.replaceChildren();el('h2',flat.name);el('p','Segunda vivienda con viaje entre tus dos casas.');
      button('Confirmar compra · $950',()=>spend(950,flat.name,()=>{life.flat=true;})).className='primary';
      button('Volver',()=>display('Lugares'));
    });
  }
  garages.forEach((g,i)=>button('Chapistería '+(i+1),()=>guide({...g,name:'Chapistería'}),content,'Reparar y personalizar'));
  el('h2','Contactos');
  for(const c of contacts) button(c.who,()=>guide({...c,name:c.who}),content,c.name);
}
function messages() {
  el('h2','Mensajes y movimientos');
  el('p','Tía Mercedes · Cuando pases por casa, entra con E y descansa un rato.');
  el('p','Central · Puedes recoger avisos desde cualquier punto de Santa Clara.');
  for (const entry of life.receipts) el('p',entry);
  button('Guardar partida',()=>note(save()?'Guardada · '+S.missionsDone+' trabajos completados':'No se pudo guardar'));
}
function display(tab) {
  page=tab;wallet();nav.replaceChildren();content.replaceChildren();content.scrollTop=0;
  note(lastNote || (place?'Toca el suelo o usa WASD para caminar':'T · Cerrar      V · Cámara      M · GPS'));lastNote='';
  const tabs={Avisos:work,Garaje:garage,Lugares:places,Mensajes:messages};
  if(!place) for(const key of Object.keys(tabs)){
    const b=button(key,()=>{offer=null;display(key);},nav);
    if(tab===key)b.className='current';
  }
  if(place) interior(); else tabs[tab]();
}
function placeHere(){
  if(player.dead) return;
  if(mission?.repair && !player.car && dist(mission.stages[0])<5) return {kind:'repair',name:'Aviso de mecánica'};
  if(player.car) {
    if(Math.abs(player.car.speed)<1 && garages.some(g=>dist(g)<5)) return {kind:'garage',name:'Chapistería'};
    return;
  }
  if(nearHome()) return home;
  if(flat && dist(flat)<3) return flat;
  if(nearShop) return {...nearShop,kind:'shop'};
}
function enterPlace(){
  const p=placeHere();
  if(!p) return subtitle('Acércate a una entrada o detén el coche en un taller',2);
  if(p.kind==='flat' && !life.flat) {phone();display('Lugares');return;}
  place=p;show();document.body.classList.add('indoors');
  room=roomView(p.kind,player.car);display('Interior');
}
function interior(){
  el('h2',place.name);
  if(place.kind==='repair'){
    const [,clue,answers]=tasks[mission.diagnosis];
    el('p',clue);
    const start=(mission.diagnosis+1)%3;
    for(let i=0;i<3;i++){
      const n=(start+i)%3;
      button(answers[n],()=>{
        if(n) {note('Sigue la pista del cliente e inténtalo otra vez.');return;}
        close();completeMission();
      });
    }
  } else if(place.kind==='garage'){
    const c=player.car;
    el('p',c.T.name+' · Estado '+Math.round(c.hp)+' %');
    if(c.hp<100 || player.stars) button('Reparar y limpiar · $150',()=>spend(150,'Reparación',()=>{straighten(c);c.hp=100;player.stars=0;}));
    el('p','Pintura · $45');
    const row=el('div','');row.className='swatches';
    for(const [name,col] of Object.entries(colors)){
      const b=button('',()=>spend(45,'Pintura '+name,()=>{c.color=col;repaint(c,col);room.paint(col);}),row);
      b.style.background=col;b.title=name;b.setAttribute('aria-label',name);b.disabled=c.color===col;
    }
  } else if(place.kind==='shop'){
    el('p','Salud · '+Math.round(player.hp)+' %');
    button('Comprar '+place.item[0]+' · $'+place.item[1],()=>{
      if(player.hp>=100) return note('Ya tienes la salud al máximo.');
      if(player.money<place.item[1])return note('Saldo insuficiente');
      buyAtShop();record(place.name+'  −$'+place.item[1]);save();display(page);
    });
  } else {
    button('Dormir 8 horas',()=>{close();sleepAtHome();});
    button('Guardar partida',()=>note(save()?'Partida guardada':'No se pudo guardar'));
    if(life.flat && !mission && !player.stars) {
      const other=place===home ? flat : home;
      button('Viajar a '+other.name,()=>{close();player.x=other.x;player.z=other.z;navigateTo(null);});
    }
  }
  button('Salir a la calle',()=>close()).className='primary';
}
L.phone=phone;L.placeHere=placeHere;L.enterPlace=enterPlace;
L.panelKey=k=>{
  if (k==='v' && !room) {close();L.cycleView();return;}
  if (k==='m' && !room) {close(false);window.dispatchEvent(new KeyboardEvent('keydown',{key:'m'}));return;}
  if(k==='escape'||k==='t'||(place && k==='e'))close();
  else if(room && 'wasd'.includes(k))keys[k]=true;
};
L.cycleView=()=>{
  life.camera=(life.camera+1)%4;S.mouseT=0;if(player.car) S.camYaw=player.h;S.camPitch=life.camera===1?.07:.2;
  subtitle(['Seguimiento','Primera persona','Panorámica','Órbita libre'][life.camera],1.6);save();
};
function drawPanel(dt){if(room)room.draw(dt);}

// ---------------------------------------------------------------- main loop
const CAR_R = [190, 160, 130, 110]; // cars further than this are not drawn (Ultra / Alto / Medio)
setCullSkip(() => [player.person.g, ...cars.map(c => c.mesh.g), ...train.units.map(u => u.g), ...birds.map(b => b.g), ...rockers.map(o => o.r.g)]);
// frame-rate readout: U toggles it (shows FPS and the internal resolution of the dynamic-resolution system)
const fpsEl = document.createElement('div'); fpsEl.id = 'fps';
fpsEl.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:30;font:12px/1.3 monospace;color:#fff;background:rgba(0,0,0,.5);padding:3px 6px;border-radius:4px;display:none;pointer-events:none';
document.body.appendChild(fpsEl);
addEventListener('keydown', e => { if (e.key === 'u' || e.key === 'U') fpsEl.style.display = fpsEl.style.display === 'none' ? 'block' : 'none'; });
setInterval(() => { if (fpsEl.style.display !== 'none') fpsEl.textContent = `${GFX.fps.toFixed(0)} FPS · ${Math.round(GFX.resScale * 100)}% res · ${['Ultra', 'Alto', 'Medio', 'Móvil'][GFX.q] || ''}${GFX.economy ? ' · Adaptativo' : ''}`; }, 500);
// merge the small prop groups into a few draw calls each (people and cars are merged when created)
{
  const skip = new Set([...signals.map(s=>s.g), player.person.g, ...cars.map(c => c.mesh.g), ...peds.map(q => q.person.g)]);
  const moving = new Set([...train.units.map(u => u.g), ...birds.map(b => b.g)]);
  const stats = bakeSceneProps(scene, skip, new Set(flags.map(f => f.flag)), new Set([...rockers.map(o => o.r.g), ...moving]));
  // static props → merged per material into 80 m tiles; static world tiles stop being walked every frame
  batchStatic(scene, stats.rigidRoots.filter(r => !moving.has(r)));
  for (const o of scene.children) if (o.isGroup && o.children.length && o.children.every(c => c.isMesh && c.matrixAutoUpdate === false)) freeze(o);
}
let nextMap = 0;
let last = performance.now(), labelT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  tick(now);
}
// one game update + render (also used by the dev bench to advance the game by hand)
function tick(now) {
  // real elapsed time (capped), simulated in steps of at most 50 ms so slow frames do not slow the game down
  const total = Math.min(0.15, Math.max(0, (now - last) / 1000)); last = Math.max(last, now);
  if (S.panel) { drawPanel(total); return; }
  if (showMap) return;
  if (paused || document.hidden) return;
  const steps = Math.max(1, Math.ceil(total / 0.05)), dt = total / steps;
  for (let i = 0; i < steps; i++) simulate(dt);
  updateSignals(trafficTime);
  streetAudio(total,cars,player,S.camYaw);
  radioTick(); if (radioGain) radioGain.gain.value = player.car && radio.on ? 0.25 : 0;
  updateHUD(total);
  if (now >= nextMap) { drawMinimap(); nextMap = now + (player.car ? 33 : 50); }
  if (!S.fpsWarned) { S.fpsAcc += total; S.fpsN++; if (S.fpsAcc > 12) { const f = S.fpsN / S.fpsAcc; S.fpsAcc = 0; S.fpsN = 0; if (f < 20 && GFX.q < 2) { S.fpsWarned = true; subtitle(`El juego va a ${f.toFixed(0)} FPS. Pulsa O para bajar la calidad gráfica.`, 7); } } }
  render();
}
function simulate(dt) {
  const night = updateSky(dt);
  updatePlayer(dt); attack(dt);
  updateTraffic(dt); updatePeds(dt); updateWanted(dt); checkBusted(dt);
  updatePickups(dt); updateMission(dt); updateFx(dt); updateTrain(dt); updateLaundry(dt); updateFlags(dt); updateBeacons(); updateBirds(dt); updateRockers(); updateCulling(dt); updateShops(); updateStreetLife(dt); updateGarages(dt);
  for (const c of cars) {
    const g = c.mesh.g; g.position.set(c.x, 0, c.z); g.rotation.set(c.pitch || 0,c.h,c.roll || 0,'YXZ');
    const d = Math.hypot(c.x - player.x, c.z - player.z); g.visible = d < CAR_R[GFX.economy ? 2 : GFX.q]; if (g.visible) setShadowLod(g, d < 60);
    if (!g.visible) continue;
    if (d < 120) { for (const w of c.mesh.wheels) w.rotation.x += c.speed * dt / 0.37; for (const f of c.mesh.front) f.rotation.y = c.steer; }
    if (c.mesh.rider) { const rv = !!c.driver && !c.burnt && d < (c.mesh.openRider ? 170 : 70); /* drivers inside closed cars are not seen from far */ c.mesh.rider.g.visible = rv; if (rv) setPersonLod(c.mesh.rider, d < 18 ? 0 : 1); }
    const lit = night && !c.burnt && !!c.driver && d < 220;
    if (c.mesh.beams) for (const b of c.mesh.beams) b.visible = lit;
    if (c.mesh.tails) for (const t of c.mesh.tails) t.material = (lit || (c.driver && c.braking && !c.burnt)) ? TAIL_ON : c.mesh.tailMat;
    for (const h of c.mesh.hl) h.material.emissive.setHex(night && !c.burnt && c.driver ? 0xfff2b0 : 0);
  }
  labelT -= dt; if (labelT <= 0) { labelT = 0.25; for (const s of poiLabels) { const d = Math.hypot(s.position.x - player.x, s.position.z - player.z); s.visible = d < 45 && !player.car; } for (const s of bldLabels) { const d = Math.hypot(s.position.x - player.x, s.position.z - player.z); s.visible = d < 160; } }
  updateCamera(dt);
}
camera.position.set(player.x - 6, 4, player.z - 6);
// wait for the photo materials and HDRI skies before letting the player in (no pop-in)
const worldInfo = `${houses.length + mappedBuildings.length} edificios · ${M.roads.length} calles · ${M.pois.length} lugares reales`;
onProgress((d, t) => { if (t && d < t) loadingEl.textContent = `Cargando texturas fotográficas y cielos HDRI… ${Math.round(d / t * 100)}%`; });
Promise.all([allLoaded(), skyReady]).then(async () => {
  updateCulling(0,true); sweepMaterials(); S.envT = 0;
  // compile every shader and upload the 4K textures now, not on the first frames of play
  loadingEl.textContent = 'Preparando sombreadores e iluminación…';
  // both the day (no lamps) and night (lamps on) shader variants, so dusk does not freeze the game
  try { renderer.setRenderTarget(composer.renderTarget1); setNightLightsOn(true); await renderer.compileAsync(scene, camera); setNightLightsOn(false); await renderer.compileAsync(scene, camera); } catch (e) { console.warn(e); }
  renderer.setRenderTarget(null); updateCamera(.1); updateSky(0); render();
  $('play').disabled = false; $('play').textContent = 'JUGAR'; loadingEl.textContent = worldInfo;
});
requestAnimationFrame(frame);
window.__gfx = { R, get csm() { return csm; }, dome, gtao, ssr, renderer, ssao, bloom, skyU, scene, hemi, sun, GFX, camera, render, laundry, spawnCar, busStops, monuments, flags, platforms, hospAmb, birds, shopSigns, rockers, trafficSigns, setYaw(v) { S.camYaw = v; }, setHour(h) { S.gameHour = h; S.envT = 0; }, setRain(v) { weather.target = v; weather.amt = v; weather.t = 120; if (!v) weather.wet = 0; }, setWet(v) { weather.wet = v; }, };
window.__game = { player, cars, peds, contacts, houses, mappedBuildings, train, garages, setStory(i) { S.storyIdx = i; }, get storyIdx() { return S.storyIdx; }, get mission() { return mission; } };
