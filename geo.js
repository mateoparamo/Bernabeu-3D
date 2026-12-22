// Geometria y texturas compartidas. Unidades: metros. Y es la vertical.
// X va de norte (-) a sur (+). La Castellana (oeste) queda en +Z.
import * as THREE from 'three';
import { planta } from './planta.js';
export const { sin, cos, PI, abs, min, max, sqrt, floor, hypot } = Math;
export const TAU = PI * 2, rnd = (() => { let s = 7; return (a = 1, b) => { s = (s * 16807) % 2147483647; const r = s / 2147483647; return b === undefined ? r * a : a + r * (b - a); }; })();
export const pick = a => a[floor(rnd(a.length))], clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Planta de OSM centrada en el césped. Proyectamos los segmentos en rayos
// y suavizamos a escala de unos 3 m para que el acero refleje de forma continua.
// La tabla cíclica se comparte entre el modelo, la cámara y las colisiones.
const M = 1024;
const radios = (() => {
  const bruto = new Float64Array(M);
  for (let i = 0; i < M; i++) {
    const t = TAU * i / M, x = cos(t), z = -sin(t);
    for (let k = 0; k < planta.length; k++) {
      const [a, b] = planta[k], [c, d] = planta[(k + 1) % planta.length];
      const den = x * (d - b) - z * (c - a);
      if (abs(den) < 1e-8) continue;
      const s = (a * z - b * x) / den;
      if (s >= 0 && s <= 1) bruto[i] = max(bruto[i], (a * d - b * c) / den);
    }
    if (!bruto[i]) throw new Error('Planta del estadio incompleta');
  }
  return bruto.map((_, i) => {
    let r = 0, peso = 0;
    for (let k = -12; k <= 12; k++) {
      const w = Math.exp(-k * k / 32);
      r += bruto[(i + k + M) % M] * w;
      peso += w;
    }
    return r / peso;
  });
})();
export function rad(t) {
  const u = (t / TAU % 1 + 1) % 1 * M, i = floor(u);
  return lerp(radios[i], radios[(i + 1) % M], u - i);
}
export const ang = t => t + 7 * PI / 180 * sin(4 * t);
const west = t => (1 - sin(t)) / 2;
// En sección sólo disponemos de referencias visuales. La abertura panorámica
// y el vuelo del zócalo son aproximaciones independientes de la planta medida.
const low = t => 11.5 - 3 * west(t) + 1.42 * sin(2 * t - .55) * cos(t);
const slot = t => 42.5 - 1.5 * west(t) + 1.55 * sin(2 * t - .32) - .56 * cos(t);
const lip = t => slot(t) + .45 + 2.85 * west(t) ** 1.5;

const at = (t, r, y) => [r * cos(t), y, -r * sin(t)];
export const lower = (t, s, o) => at(t, rad(t) * (1 - .095 * (1 - s) ** 2) - o, low(t) + s * (slot(t) - low(t)));
export const upper = (t, s, o) => at(t, rad(t) * (.99 - .012 * s - .043 * s * s) - o, lip(t) + s * (51 - lip(t)));
const holeR = t => 54.6 / Math.pow(cos(t) ** 16 + (sin(t) * 54.6 / 36.9) ** 16, 1 / 16);
const rim = t => 55 + 2.5 * clamp((sin(t) ** 2 - .31) / .2);
export const roof = (t, u, o) => at(t, (1 - u) * rad(t) * .935 + u * holeR(t), 51 + (rim(t) - 51) * (1 - (1 - u) ** 3.4) - o);
// La base se retranquea mas bajo la fachada de la Castellana
export const hueco = t => 3.3 + 8 * Math.exp(-(((Math.atan2(sin(t + PI / 2), cos(t + PI / 2))) / .5) ** 4));
export const base = (t, y, o) => at(t, rad(t) * .905 - hueco(t) - o, y);
export const low_ = low;

// ---- Malla en rejilla. f(u, v) da el punto; uv(u, v, i, j) da la coordenada de textura
export function grids(list) {
  const P = [], U = [], I = [], C = []; let n0 = 0, col = false;
  for (const g of list) {
    const { nu, nv, f, uv, c } = g;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = f(i / nu, j / nv); P.push(...p); U.push(...(uv ? uv(i / nu, j / nv, p) : [i / nu, j / nv]));
      if (c) { col = true; const k = c(i / nu, j / nv, p); C.push(k, k, k); } else C.push(1, 1, 1);
    }
    const w = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = n0 + j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    n0 += w * (nv + 1);
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  if (col) G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  G.setIndex(I); G.computeVertexNormals(); return G;
}
export function merge(gs) {
  const out = new THREE.BufferGeometry(), names = Object.keys(gs[0].attributes); let n = 0; const idx = [];
  const acc = Object.fromEntries(names.map(k => [k, []]));
  for (const g of gs) {
    for (const k of names) { const a = g.attributes[k].array; for (let i = 0; i < a.length; i++) acc[k].push(a[i]); }
    const c = g.attributes.position.count;
    if (g.index) for (const i of g.index.array) idx.push(i + n); else for (let i = 0; i < c; i++) idx.push(i + n);
    n += c;
  }
  for (const k of names) out.setAttribute(k, new THREE.Float32BufferAttribute(acc[k], gs[0].attributes[k].itemSize));
  out.setIndex(idx); return out;
}
export const box = (w, h, d, x = 0, y = 0, z = 0, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
export function beam(a, b, w) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.BoxGeometry(w, w, L);
  const m = new THREE.Matrix4().lookAt(A, B, abs(A.x - B.x) + abs(A.z - B.z) < .01 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0));
  return g.applyMatrix4(m).translate(...A.add(B).multiplyScalar(.5).toArray());
}

// ---- Contorno del graderio: rectangulo redondeado, desplazado d hacia fuera
const RX = 53.5, RZ = 35.5, R0 = 7;
export const loop = (() => {
  const L = [], A = 14;
  const side = (x0, z0, x1, z1, nx, nz, n) => { for (let i = 0; i < n; i++) L.push([lerp(x0, x1, i / n), lerp(z0, z1, i / n), nx, nz]); };
  const arc = (cx, cz, a0) => { for (let i = 0; i < A; i++) { const a = a0 + PI / 2 * i / A; L.push([cx, cz, cos(a), sin(a)]); } };
  side(RX, -RZ, RX, RZ, 1, 0, 8); arc(RX, RZ, 0); side(RX, RZ, -RX, RZ, 0, 1, 12); arc(-RX, RZ, PI / 2);
  side(-RX, RZ, -RX, -RZ, -1, 0, 8); arc(-RX, -RZ, PI); side(-RX, -RZ, RX, -RZ, 0, -1, 12); arc(RX, -RZ, PI * 1.5); L.push(L[0]); return L;
})();
export const ringAt = (i, d, y) => { const [cx, cz, nx, nz] = loop[i]; return [cx + nx * (R0 + d), y, cz + nz * (R0 + d)]; };
export const NL = loop.length - 1;
// Recorre una fila cada `step` metros; llama a fn(x, z, nx, nz, pasillo)
export function walk(d, step, fn) {
  const r = R0 + d, S = [[RX, -RZ, 0, 1, 2 * RZ, 1, 0], [RX, RZ, 0], [RX, RZ, -1, 0, 2 * RX, 0, 1], [-RX, RZ, PI / 2], [-RX, RZ, 0, -1, 2 * RZ, -1, 0], [-RX, -RZ, PI], [-RX, -RZ, 1, 0, 2 * RX, 0, -1], [RX, -RZ, PI * 1.5]];
  for (const s of S) {
    if (s.length > 3) { const [x, z, ux, uz, L, nx, nz] = s; for (let q = step / 2; q < L; q += step) { const m = ((q + 5.9 - (L / 2) % 11.8 + 11.8) % 11.8); fn(x + ux * q + nx * r, z + uz * q + nz * r, nx, nz, abs(m - 5.9) < .68); } }
    else { const [cx, cz, a0] = s, L = r * PI / 2; for (let q = step / 2; q < L; q += step) { const a = a0 + q / r, m = (q / L * 4) % 1, nx = cos(a), nz = sin(a); fn(cx + nx * r, cz + nz * r, nx, nz, abs(m - .5) * L / 4 < .68); } }
  }
}
// Gradas: distancia al borde, altura, filas, huella, contrahuella
export const TIERS = [
  { d: 0, y: .9, n: 18, t: .85, r: .43, name: 'Grada baja' },
  { d: 14.5, y: 11.8, n: 14, t: .85, r: .56, name: 'Primer anfiteatro' },
  { d: 24.5, y: 23.2, n: 13, t: .85, r: .65, name: 'Segundo anfiteatro' },
  { d: 33.5, y: 35.2, n: 13, t: .85, r: .70, name: 'Tercer anfiteatro' }];

// ---- Texturas dibujadas
export function tex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = o.aniso ?? 8;
  if (!o.data) t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function speckle(g, w, h, n, a, dark = 0, light = 255, s = 1.5) { for (let i = 0; i < n; i++) { const v = rnd() < .5 ? dark : light; g.fillStyle = `rgba(${v},${v},${v},${rnd(a)})`; g.fillRect(rnd(w), rnd(h), rnd(s) + .5, rnd(s) + .5); } }
export const panelTex = () => tex(1024, 512, (g, w, h) => {
  const nx = 16, ny = 16, cw = w / nx, ch = h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = rnd(237, 245); g.fillStyle = `rgb(${v},${v - 1},${v - 3})`; g.fillRect(i * cw, j * ch, cw, ch);
    for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(${rnd() < .5 ? 0 : 255},${rnd() < .5 ? 0 : 255},${rnd() < .5 ? 20 : 235},${rnd(.05)})`; g.fillRect(i * cw + rnd(cw), j * ch, 1, ch); }
    g.fillStyle = 'rgba(20,20,22,.31)'; g.fillRect(i * cw, j * ch, .95, ch);
  }
});
// Rugosidad (canal verde) del acero: varia poco de panel a panel, con cepillado
export const roughTex = () => tex(1024, 512, (g, w, h) => { const cw = w / 16, ch = h / 16; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const v = rnd(164, 198); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * cw, j * ch, cw, ch); for (let k = 0; k < 40; k++) { const q = rnd() < .5 ? 0 : 255; g.fillStyle = `rgba(${q},${q},${q},${rnd(.08)})`; g.fillRect(i * cw, j * ch + rnd(ch), cw, 1); } g.fillStyle = '#fff'; g.fillRect(i * cw, j * ch, 1, ch); } }, { data: true });
export const noiseTex = (base, a = .16, n = 30000, seams) => tex(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { const r = rnd(20, 110), x = rnd(w), y = rnd(h), v = rnd() < .5 ? 0 : 255; for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) { const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, `rgba(${v},${v},${v},.05)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); } }
  speckle(g, w, h, n, a); if (seams) seams(g, w, h);
});
