// Personas con esqueleto: mallas y texturas de Microsoft Rocketbox (licencia MIT), movimiento capturado de la misma biblioteca.
import * as THREE from 'three';
export const NB = 28;
const PAR = [-1, 0, 1, 2, 3, 4, 4, 6, 7, 8, 9, 9, 11, 4, 13, 14, 15, 16, 16, 18, 1, 20, 21, 22, 1, 24, 25, 26];
export const HU = { pelvis: 0, col: 1, pecho: 3, cuello: 4, cabeza: 5, brazoI: 7, anteI: 8, brazoD: 14, anteD: 15, manoD: 16, musloI: 20, pantI: 21, pieI: 22, musloD: 24, pantD: 25, pieD: 26 };
const loader = async (url, w, linear) => { const b = await (await fetch(url)).blob(), im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(w ? { resizeWidth: w, resizeHeight: w / 2, resizeQuality: 'high' } : {}) }); const t = new THREE.Texture(im); t.flipY = false; t.anisotropy = 4; t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
export async function people({ low, paso }) {
  const J = await (await fetch('gente/datos.json')).json(), B = Uint8Array.from(atob(J.b), c => c.charCodeAt(0)).buffer, clips = {}; J.b = null;
  for (const [n, gs] of Object.entries(J.h.clips)) { clips[n] = {}; for (const [g, c] of Object.entries(gs)) clips[n][g] = { ...c, name: n, Q: new Int16Array(B, c.q, c.n * NB * 4), P: new Int16Array(B, c.p, c.n * 3) }; }
  const keep = low ? new Set(['h18', 'h06', 'h08', 'h12', 'h02', 'm01', 'm05', 'm08', 'seg', 'vende', 'fut1', 'fut2']) : null, av = [];
  const list = J.h.av.filter(a => !keep || keep.has(a.id)); let done = 0;
  await Promise.all(list.map(async a => {
    const bind = new Float32Array(B, a.B, NB * 7), A = { id: a.id, g: a.g, tinte: !!a.tinte, geo: {}, inv: [], off: [] };
    const M = []; for (let j = 0; j < NB; j++) { const k = j * 7, m = new THREE.Matrix4().compose(new THREE.Vector3(bind[k + 4], bind[k + 5], bind[k + 6]), new THREE.Quaternion(bind[k + 1], bind[k + 2], bind[k + 3], bind[k]), new THREE.Vector3(1, 1, 1)); M.push(m); const iv = m.clone().invert(); A.inv.push(iv.elements); const o = new THREE.Vector3().setFromMatrixPosition(m); if (PAR[j] >= 0) o.applyMatrix4(new THREE.Matrix4().fromArray(A.inv[PAR[j]])); A.off.push([o.x, o.y, o.z]); } A.pel = bind[5];
    for (const l of 'hml') { const [nv, ni, p, n, u, ji, w, ix] = a[l], g = new THREE.BufferGeometry(), P = new Float32Array(nv * 3), s = new Int16Array(B, p, nv * 3); for (let i = 0; i < P.length; i++) P[i] = s[i] / 16000; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(B, n, nv * 3), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(B, u, nv * 2), 2, true)); g.setAttribute('aJ', new THREE.BufferAttribute(new Uint8Array(B, ji, nv * 4), 4)); g.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(B, w, nv * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(B, ix, ni), 1)); A.geo[l] = g; }
    [A.map, A.nor] = await Promise.all([loader(`gente/${a.id}.webp`, low ? 1024 : 0), loader(`gente/${a.id}_n.webp`, low ? 512 : 0, true)]); av.push(A); paso?.(++done / list.length);
  }));
  const by = Object.fromEntries(av.map(a => [a.id, a])); return { clips, av: list.map(a => by[a.id]), by };
}
// ---- Pose: giros locales de cada hueso mas la posicion de la pelvis
export const newPose = () => ({ q: new Float32Array(NB * 4), p: new Float32Array(3) });
export function sample(c, t, out) {
  let f = t * c.fps; if (c.loop) f = ((f % c.n) + c.n) % c.n; else f = Math.min(Math.max(f, 0), c.n - 1); const a = Math.floor(f), b = c.loop ? (a + 1) % c.n : Math.min(a + 1, c.n - 1), k = f - a, Q = c.Q, q = out.q, A = a * NB * 4, C = b * NB * 4;
  for (let j = 0; j < NB * 4; j += 4) { const d = Q[A + j] * Q[C + j] + Q[A + j + 1] * Q[C + j + 1] + Q[A + j + 2] * Q[C + j + 2] + Q[A + j + 3] * Q[C + j + 3], s = d < 0 ? -k : k; let w = Q[A + j] * (1 - k) + Q[C + j] * s, x = Q[A + j + 1] * (1 - k) + Q[C + j + 1] * s, y = Q[A + j + 2] * (1 - k) + Q[C + j + 2] * s, z = Q[A + j + 3] * (1 - k) + Q[C + j + 3] * s; const l = 1 / Math.sqrt(w * w + x * x + y * y + z * z); q[j] = w * l; q[j + 1] = x * l; q[j + 2] = y * l; q[j + 3] = z * l; }
  for (let i = 0; i < 3; i++) out.p[i] = (c.P[a * 3 + i] * (1 - k) + c.P[b * 3 + i] * k) / 8000; return out;
}
export function blend(a, b, k) { const q = a.q, r = b.q; for (let j = 0; j < NB * 4; j += 4) { const s = q[j] * r[j] + q[j + 1] * r[j + 1] + q[j + 2] * r[j + 2] + q[j + 3] * r[j + 3] < 0 ? -k : k; let l = 0; for (let i = 0; i < 4; i++) { q[j + i] = q[j + i] * (1 - k) + r[j + i] * s; l += q[j + i] ** 2; } l = 1 / Math.sqrt(l); for (let i = 0; i < 4; i++) q[j + i] *= l; } for (let i = 0; i < 3; i++) a.p[i] += (b.p[i] - a.p[i]) * k; return a; }
// Giro extra de un hueso en ejes del cuerpo (x: hacia delante/atras) aplicado en su espacio de padre
export function twist(p, j, ax, an) { const o = j * 4, q = p.q, s = Math.sin(an / 2), c = Math.cos(an / 2), x = ax[0] * s, y = ax[1] * s, z = ax[2] * s, w1 = q[o], x1 = q[o + 1], y1 = q[o + 2], z1 = q[o + 3]; q[o] = w1 * c - x1 * x - y1 * y - z1 * z; q[o + 1] = w1 * x + x1 * c + y1 * z - z1 * y; q[o + 2] = w1 * y - x1 * z + y1 * c + z1 * x; q[o + 3] = w1 * z + x1 * y - y1 * x + z1 * c; }
// Golpeo con la derecha: armado, golpe y acompanamiento. k de 0 a 1
export function golpeo(p, k) { const s = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, arm = s(0, .22, k) * (1 - s(.22, .45, k)), gol = s(.22, .45, k) * (1 - s(.62, 1, k)), Z = [0, 0, 1]; twist(p, 24, Z, -.75 * arm + 1.15 * gol); twist(p, 25, Z, -1.35 * arm + .15 * gol); twist(p, 26, Z, -.5 * (arm + gol)); twist(p, 1, Z, .12 * arm - .22 * gol); twist(p, 7, Z, .5 * gol - .3 * arm); }
const G = Array.from({ length: NB }, () => new Float32Array(16)); export const huesos = G;
// Escribe las 28 matrices (3x4) en arr a partir de o
export function skin(A, pose, arr, o) {
  const q = pose.q, sc = A.pel / (A.g === 'f' ? .917 : .902);
  for (let j = 0; j < NB; j++) {
    const k = j * 4, w = q[k], x = q[k + 1], y = q[k + 2], z = q[k + 3], m = G[j], pa = PAR[j]; const r0 = 1 - 2 * (y * y + z * z), r1 = 2 * (x * y + w * z), r2 = 2 * (x * z - w * y), r4 = 2 * (x * y - w * z), r5 = 1 - 2 * (x * x + z * z), r6 = 2 * (y * z + w * x), r8 = 2 * (x * z + w * y), r9 = 2 * (y * z - w * x), r10 = 1 - 2 * (x * x + y * y);
    if (pa < 0) { m[0] = r0; m[1] = r1; m[2] = r2; m[4] = r4; m[5] = r5; m[6] = r6; m[8] = r8; m[9] = r9; m[10] = r10; m[12] = pose.p[0] * sc; m[13] = pose.p[1] * sc; m[14] = pose.p[2] * sc; }
    else { const p = G[pa], f = A.off[j]; for (let i = 0; i < 3; i++) { m[i] = p[i] * r0 + p[4 + i] * r1 + p[8 + i] * r2; m[4 + i] = p[i] * r4 + p[4 + i] * r5 + p[8 + i] * r6; m[8 + i] = p[i] * r8 + p[4 + i] * r9 + p[8 + i] * r10; m[12 + i] = p[i] * f[0] + p[4 + i] * f[1] + p[8 + i] * f[2] + p[12 + i]; } }
    const v = A.inv[j]; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) arr[o++] = m[r] * v[c * 4] + m[4 + r] * v[c * 4 + 1] + m[8 + r] * v[c * 4 + 2] + (c === 3 ? m[12 + r] : 0);
  }
}
let numT; const digits = () => { if (numT) return numT; const c = document.createElement('canvas'); c.width = 2048; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 256); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 118px Outfit,Arial,sans-serif'; for (let i = 0; i < 32; i++) if (i) g.fillText(String(i), (i % 16) * 128 + 64, (i >> 4) * 128 + 106, 112); numT = new THREE.CanvasTexture(c); numT.anisotropy = 8; numT.flipY = false; return numT; };
export const uTP = { value: 0 };
// modo: 'bucle' (todas las animaciones en la textura) o 'vivo' (una fila por personaje, reescrita en cada fotograma)
export function bodyMaterial(A, tex, { interp = true, o = {} } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: A.map, normalMap: A.nor, roughness: .82, alphaTest: .42, side: THREE.DoubleSide, normalScale: new THREE.Vector2(.9, -.9), ...o }), H = tex.image.height;
  const skinV = `
    attribute vec4 aJ, aW; attribute vec4 aA; attribute vec4 aC; uniform sampler2D uB; uniform float uTP; varying vec3 vRest; flat varying vec4 vC;
    vec4 hueso(int i, int r){ return texelFetch(uB, ivec2(i, r), 0); }
    mat4 pose(){ float f = aA.z>0. ? mod(uTP*aA.z+aA.w, aA.y) : 0.; int r0=int(aA.x+floor(f)); ${interp ? 'int r1=int(aA.x+mod(floor(f)+1., max(aA.y,1.))); float k=fract(f);' : ''} vec4 a=vec4(0.), b=vec4(0.), c=vec4(0.);
      for(int i=0;i<4;i++){ float w=aW[i]; if(w<=0.) continue; int j=int(aJ[i]+.5)*3; ${interp ? 'a+=w*mix(hueso(j,r0),hueso(j,r1),k); b+=w*mix(hueso(j+1,r0),hueso(j+1,r1),k); c+=w*mix(hueso(j+2,r0),hueso(j+2,r1),k);' : 'a+=w*hueso(j,r0); b+=w*hueso(j+1,r0); c+=w*hueso(j+2,r0);'} }
      return transpose(mat4(a,b,c,vec4(0.,0.,0.,1.))); }`;
  const inj = s => { s.uniforms.uB = { value: tex }; s.uniforms.uTP = uTP; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + skinV).replace('#include <begin_vertex>', 'vec3 transformed=(PM*vec4(position,1.)).xyz;'); };
  m.onBeforeCompile = s => {
    inj(s); s.uniforms.uNum = { value: digits() }; s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'mat4 PM=pose(); vRest=position; vC=aC; float hebra=step(.5,uv.x)*step(.625,uv.y)*step(1.45,position.y); vec3 objectNormal=mat3(PM)*mix(normal,normalize(position-vec3(0.,1.62,.0)),hebra*.8);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; flat varying vec4 vC; uniform sampler2D uNum;')
      .replace('#include <map_fragment>', `vec4 T=texture2D(map,vMapUv); float cuerpo=step(vMapUv.x,.4995); float tela=cuerpo*smoothstep(.97,.86,T.a); vec3 bc=T.rgb; if(tela>0.){ vec3 tc=vC.rgb*T.rgb*1.42; ${A.id.startsWith('fut') ? `if(vC.a>.5){ vec2 u=vec2(-1.); if(vRest.z>.0) u=(vec2(vRest.x,vRest.y)-vec2(-.13,1.10))/vec2(.26,.27); else if(vRest.y<1.) u=(vec2(-vRest.x,vRest.y)-vec2(.07,.70))/vec2(.09,.10); if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ float n=floor(vC.a+.5); vec2 c=vec2(mod(n,16.),floor(n/16.)); float d=texture2D(uNum,vec2((c.x+u.x)/16.,(c.y+1.-u.y)*.5)).r; tc=mix(tc,vC.g>.4?vec3(.03,.035,.09):vec3(.8),d); } }` : ''} bc=mix(bc,tc,tela); }
        diffuseColor=vec4(bc, cuerpo>.5?1.:T.a);`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal*=faceDirection; nonPerturbedNormal=normal;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,vMapUv.y>.625?.95:.6,1.-cuerpo);');
  };
  m.customProgramCacheKey = () => 'persona' + (A.id.startsWith('fut') ? 'f' : '') + interp; const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => { inj(s); s.vertexShader = s.vertexShader.replace('vec3 transformed=', 'mat4 PM=pose(); vRest=position; vC=aC; vec3 transformed=').replace('#include <project_vertex>', 'if(uv.x>.5&&uv.y>.625) transformed=vec3(0.,.9,0.);\n#include <project_vertex>'); }; d.customProgramCacheKey = () => 'personaD' + interp; m.userData.depth = d; return m;
}
const htex = (d, w, h) => { const u = new Uint16Array(d.length); for (let i = 0; i < d.length; i++) u[i] = THREE.DataUtils.toHalfFloat(d[i]); const t = new THREE.DataTexture(u, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true; return t; };
const ftex = (data, w, h) => { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
// Textura con todas las animaciones de multitud de un cuerpo
export function bake(P, A, names) { const rows = {}; let h = 0; for (const n of names) { const c = P.clips[n][A.g]; rows[n] = [h, c.n, c.fps, c.v]; h += c.n; } const d = new Float32Array(h * NB * 12), ps = newPose(); for (const n of names) { const c = P.clips[n][A.g]; for (let f = 0; f < c.n; f++) { sample(c, f / c.fps, ps); skin(A, ps, d, (rows[n][0] + f) * NB * 12); } } return { tex: htex(d, NB * 3, h), rows }; }
export function pool(geo, mat, n) { const g = geo.clone(); g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4)); const M = new THREE.InstancedMesh(g, mat, n); M.customDepthMaterial = mat.userData.depth; M.frustumCulled = false; M.count = 0; return M; }
export const flush = (M, n) => { if (n !== undefined) M.count = n; M.instanceMatrix.needsUpdate = M.geometry.attributes.aA.needsUpdate = M.geometry.attributes.aC.needsUpdate = true; };
export function put(M, i, m, a, c) { M.setMatrixAt(i, m); M.geometry.attributes.aA.setXYZW(i, a[0], a[1], a[2], a[3]); M.geometry.attributes.aC.setXYZW(i, c[0], c[1], c[2], c[3]); }
// Personaje vivo: mezcla animaciones en la CPU
export class Actor {
  constructor(P, A, geoL = 'h') { this.P = P; this.A = A; this.d = new Float32Array(NB * 12); this.tex = ftex(this.d, NB * 3, 1); this.mat = bodyMaterial(A, this.tex, { interp: false }); this.M = pool(A.geo[geoL], this.mat, 1); this.M.castShadow = this.M.receiveShadow = true; this.o = new THREE.Object3D(); this.pose = newPose(); this.b = newPose(); this.cur = P.clips.parado[A.g]; this.t = 0; this.prev = null; this.pt = 0; this.k = 1; this.kd = .25; this.rate = 1; this.color = [.82, .82, .80, 0]; flush(this.M, 1); }
  play(n, { fade = .25, rate = 1, t = 0, force } = {}) { const c = this.P.clips[n][this.A.g]; this.rate = rate; if (this.cur === c && !force) return; this.prev = this.cur; this.pt = this.t; this.prate = this.rate; this.cur = c; this.t = t; this.k = 0; this.kd = fade; }
  get len() { return this.cur.n / this.cur.fps; }
  tick(dt, extra) { this.t += dt * this.rate; sample(this.cur, this.t, this.pose); if (this.k < 1) { this.k = Math.min(1, this.k + dt / this.kd); this.pt += dt; sample(this.prev, this.pt, this.b); const e = this.k * this.k * (3 - 2 * this.k); blend(this.pose, this.b, 1 - e); } extra?.(this.pose); skin(this.A, this.pose, this.d, 0); this.tex.needsUpdate = true; this.o.updateMatrix(); put(this.M, 0, this.o.matrix, [0, 1, 0, 0], this.color); flush(this.M); }
}
