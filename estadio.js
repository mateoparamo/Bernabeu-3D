// El estadio: piel de acero, cubierta movil, graderio, campo por bandejas y videomarcador.
import * as THREE from 'three';
import * as G from './geo.js';
const { sin, cos, PI, TAU, abs, min, max, floor, rnd, pick, lerp, clamp, grids, merge, box, beam, tex, TIERS } = G;
const D = THREE.DoubleSide, Std = o => new THREE.MeshStandardMaterial(o);
export const FONT = '"Outfit",system-ui,sans-serif';

export function stadium({ low }) {
  const S = new THREE.Group(), inside = new THREE.Group(), out = { group: S, inside, inMats: [], stands: [] }; S.add(inside);
  const add = (g, m, p = S, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; p.add(o); return o; };
  const inMat = o => { const m = Std(o); m.userData.env = o.envMapIntensity ?? 1; out.inMats.push(m); return m; };

  // ---- Piel
  out.glow = { value: 0 }; out.time = { value: 0 };
  const NU = low ? 160 : 256, T = u => G.ang(-PI / 2 + u * TAU), pan = G.panelTex();
  const steel = Std({ color: '#dedcd8', metalness: 1, roughness: .56, map: pan, roughnessMap: G.roughTex(), side: D, envMapIntensity: 1.25 });
  steel.onBeforeCompile = s => { // juntas del techo, que salen de las esquinas del hueco
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <map_fragment>', `#include <map_fragment>
      if(vWp.y>50.){ vec2 p=abs(vWp.xz)-vec2(55.5,37.5), d=normalize(vec2(21.5,46.5)); float k=dot(p,d); if(k>0.&&k<51.&&abs(p.x*d.y-p.y*d.x)<.42) discard; }`);
  };
  steel.userData = {}; const obc = steel.onBeforeCompile; steel.onBeforeCompile = s => { obc(s); s.uniforms.uG = out.glow; s.uniforms.uTm = out.time;
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vWp;', 'varying vec3 vWp; uniform float uG,uTm;').replace('#include <emissivemap_fragment>', `
      float an=atan(vWp.z,vWp.x), pt=diffuseColor.r*diffuseColor.r*diffuseColor.r; vec3 foc=vec3(0.);
      for(int i=0;i<7;i++){ float k=float(i), c=k*.897+sin(uTm*.11+k*1.7)*.22, d=abs(mod(an-c+3.14159,6.28318)-3.14159), h=19.+9.*sin(k*2.3)+4.*sin(uTm*.17+k);
        foc+=mix(vec3(.34,.12,1.),i==2?vec3(.05,.75,.35):(i==4?vec3(1.,.52,.16):vec3(.1,.3,1.)),step(1.5,mod(k,3.)))*exp(-d*d*42.)*exp(-pow((vWp.y-h)/10.,2.)); }
      float pie=exp(-max(vWp.y-9.,0.)/9.)*smoothstep(6.,10.,vWp.y); totalEmissiveRadiance+=uG*pt*(foc*.42+vec3(1.,.8,.55)*pie*(.10+.13*pow(.5+.5*sin(an*46.),3.)));`); };
  const strips = [], arcL = 640;
  const bands = (fn, n, j0, j1, fill, lean, th) => {
    for (let j = j0; j < j1; j++) {
      const a = j / n, g = (typeof fill === 'function' ? fill(j) : fill) / n, row = floor(rnd(16)), sh = floor(rnd(16));
      const k0 = fn === G.lower, s = (u, q) => { const t = -PI / 2 + u * TAU, esq = 1 - .24 * sin(2 * t) ** 2; let f = g * esq;
        if (k0 && j > 7) { const d = Math.atan2(sin(t + .72), cos(t + .72)), liso = G.smooth(.62, .34, abs(d)) * G.smooth(8, 11, j + 2.4 * d); f = lerp(f, .985 / n, liso); }
        if (k0 && j < 9 && j > 0) f *= lerp(1, .84, abs(sin(2 * t))); return a + q * f; }, uv = (u, v) => [(u * 13 * 16 + sh) / 16, (row + .06 + v * .88) / 16];
      strips.push({ nu: NU, nv: 1, f: (u, v) => fn(T(u), s(u, v), v * lean), uv });
      strips.push({ nu: NU, nv: 1, f: (u, v) => fn(T(u), s(u, 1), lean + v * th), uv: (u, v) => [(u * 208 + sh) / 16, (row + .5 + v * .1) / 16] });
      strips.push({ nu: NU, nv: 1, f: (u, v) => fn(T(u), s(u, 0), th * (1 - v)), uv: (u, v) => [(u * 208 + sh) / 16, (row + .4 + v * .1) / 16] });
    }
  };
  bands(G.lower, 24, 0, 24, j => j < 1 ? .97 : .76, .35, .25); bands(G.upper, 8, 0, 8, .96, .06, .25); bands(G.roof, 20, 0, 20, .94, -.12, .25);
  add(grids(strips), steel);

  // Fondo oscuro tras las lamas. De noche se enciende y la luz sale por los huecos.
  const glow = Std({ color: '#24272b', roughness: .7, metalness: .3, side: D, emissive: '#ffffff', emissiveIntensity: 0 });
  glow.onBeforeCompile = s => {
    s.uniforms.uG = out.glow; s.uniforms.uTm = out.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uG,uTm;').replace('#include <emissivemap_fragment>', `
      float an=atan(vWp.z,vWp.x), wv=.5+.5*sin(an*2.+vWp.y*.05-uTm*.35);
      totalEmissiveRadiance = texture2D(emissiveMap, vEmissiveMapUv).rgb*uG*1.9*mix(vec3(1.),vec3(.75,.7,1.1),wv*.4);`);
  };
  const N2 = low ? 120 : 180;
  // Lo que se ve entre las lamas: forjados, escaleras y luz de los pasillos
  const galT = em => tex(1024, 1024, (g, w, h) => { g.fillStyle = em ? '#000' : '#26282b'; g.fillRect(0, 0, w, h); const fl = 8, H = h / fl; let s = 3; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let j = 0; j < fl; j++) { const y = j * H; if (em) { const q = g.createLinearGradient(0, y, 0, y + H); q.addColorStop(0, 'rgba(255,214,150,.55)'); q.addColorStop(.7, 'rgba(150,96,50,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, y, w, H); }
      g.fillStyle = em ? '#1c120a' : '#7d7b76'; g.fillRect(0, y + H * .86, w, H * .14); for (let i = 0; i < 8; i++) { g.fillStyle = em ? '#0c0805' : '#66645f'; g.fillRect(i * 128 + 18, y, 15, H); }
      for (let i = 0; i < 4; i++) if (R() < .6) { const x = R() * w; g.strokeStyle = em ? '#120b06' : '#8f8c86'; g.lineWidth = 16; g.beginPath(); g.moveTo(x, y + H * .9); g.lineTo(x + 150, y); g.stroke(); }
      for (let i = 0; i < 16; i++) { const x = i * 64 + 34; g.fillStyle = em ? '#fff2d8' : '#d8d2c4'; g.fillRect(x, y + 5, 22, 5); if (R() < .4) { g.fillStyle = em ? '#050302' : '#33353a'; g.fillRect(x + R() * 30, y + H * .58, 9, H * .28); } } } });
  glow.map = galT(0); glow.emissiveMap = galT(1); glow.color.set('#c9c9c9');
  add(grids([{ nu: N2, nv: 10, f: (u, v) => G.lower(T(u), v, 4.6 - 1.4 * v), uv: (u, v) => [u * 9, v] }, { nu: N2, nv: 3, f: (u, v) => G.upper(T(u), lerp(.04, .95, v), 1.1), uv: (u, v) => [u * 9, .9 + v * .08] }]), glow);
  add(grids([{ nu: N2, nv: 8, f: (u, v) => G.roof(T(u), lerp(.01, .985, v), .9) }, { nu: N2, nv: 1, f: (u, v) => G.roof(T(u), .985, .1 + v * 1.4) }]), Std({ color: '#2c2f33', roughness: .9, side: D }));
  // Terraza en la ranura: suelo, pilares y luz calida
  const ter = [], warm = new THREE.MeshBasicMaterial({ color: '#ffcf8a' }); out.warm = warm;
  for (let k = 0; k < 120; k++) { const t = T(k / 120), [x, y0, z] = G.lower(t, 1, 1.4), y1 = G.upper(t, 0, 0)[1]; if (y1 - y0 > .9) ter.push(box(.3, y1 - y0 + .5, .3, x, (y0 + y1) / 2, z)); }
  add(merge(ter), Std({ color: '#d9d3c6', roughness: .6 }));
  add(grids([{ nu: 160, nv: 1, f: (u, v) => { const t = T(u), a = G.lower(t, 1, 5), b = G.upper(t, 0, 5); return [a[0], lerp(a[1] - .3, b[1] + .3, v), a[2]]; } }]), new THREE.MeshBasicMaterial({ color: '#5b4a34', side: D }), S, false).material = out.terrace = new THREE.MeshBasicMaterial({ color: '#2a251e', side: D });
  // Base oscura nervada y torres de acceso
  const door = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=transformed;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <map_fragment>', '#include <map_fragment>\nif(abs(vWp.x-30.)<2.2&&vWp.z>56.9&&vWp.y<(vWp.z>82.?3.1:13.)) discard;'); }; out.door = door;
  const bs = -PI / 2, baseM = Std({ color: '#2f2e2d', roughness: .6, metalness: .35, side: D }); baseM.onBeforeCompile = door;
  add(grids([{ nu: 220, nv: 1, f: (u, v) => G.base(bs + u * TAU, v * 13.5, 0) }]), baseM);
  // Plafon claro bajo la fachada: del borde de la piel a la base
  add(grids([{ nu: 220, nv: 4, f: (u, v) => { const t = bs + u * TAU, a = G.lower(t, 0, .1), b = G.base(t, G.low_(t) - 1.9, -.2), k = v ** .8; return [lerp(a[0], b[0], v), lerp(a[1] - .1, b[1], k), lerp(a[2], b[2], v)]; }, uv: (u, v) => [u * 13, v * .3] }]), Std({ color: '#b9b6b0', metalness: .55, roughness: .5, map: pan, side: D }));
  const fin = [], dl = []; for (let k = 0; k < (low ? 240 : 620); k++) { const t = k / (low ? 240 : 620) * TAU, p = G.base(t, 0, -.3), q = G.base(t + .002, 0, -.3); if (abs(p[0] - 30) < 2.3 && p[2] > 0) continue; const h = G.low_(t) - 1.7; fin.push(box(.1, h, .3, p[0], h / 2, p[2], Math.atan2(-(q[2] - p[2]), q[0] - p[0]))); }
  add(merge(fin), Std({ color: '#6b665f', metalness: .7, roughness: .42 }));
  for (let k = 0; k < 96; k++) { const t = bs + k / 96 * TAU, a = G.lower(t, 0, 1.6); dl.push(new THREE.CylinderGeometry(.2, .2, .1, 8).translate(a[0], a[1] - .55, a[2])); }
  add(merge(dl), out.down = new THREE.MeshBasicMaterial({ color: '#fff' }), S, false);
  // Banda LED azul con los numeros de puerta
  const gt = tex(4096, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0c2f9c'); q.addColorStop(1, '#0a1f6e'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,170,255,.16)'; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2); g.fillStyle = '#fff'; g.font = '700 92px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 20; i++) g.fillText(String(20 + i), 102 + i * 204.8, h / 2 + 6); });
  out.gates = new THREE.MeshBasicMaterial({ map: gt, side: D }); out.gates.onBeforeCompile = door;
  add(grids([{ nu: 220, nv: 1, f: (u, v) => G.base(bs + u * TAU, 3.9 + v * 1.25, -.62), uv: (u, v) => [u * 4, v] }]), out.gates, S, false);
  const drumM = Std({ color: '#333334', roughness: .55, metalness: .5 });
  for (const sx of [-1, 1]) {
    const dr = [new THREE.CylinderGeometry(12.7, 12.7, 8.3, 64).toNonIndexed().translate(sx * 81.6, 4.15, 77)];
    for (let k = 0; k < 150; k++) { const a = k / 150 * TAU; dr.push(box(.16, 8.3, .4, sx * 81.6 + cos(a) * 12.8, 4.15, 77 + sin(a) * 12.8, -a).toNonIndexed()); }
    add(merge(dr), drumM);
    const lt = tex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.font = '700 250px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sx > 0 ? 'B' : 'C', w / 2, h / 2 + 14); }, { clamp: true });
    const L = add(grids([{ nu: 12, nv: 1, f: (u, v) => { const a = PI / 2 + (.5 - u) * .4; return [sx * 81.6 + cos(a) * 13.25, 1.6 + v * 5.3, 77 + sin(a) * 13.25]; } }]), new THREE.MeshStandardMaterial({ map: lt, alphaTest: .4, side: D, roughness: .5, emissive: '#fff', emissiveMap: lt, emissiveIntensity: 0 }), S, false); (out.signs ??= []).push(L.material);
    // Torres helicoidales del lado este
    const hx = [], C = [sx * 82, -76];
    hx.push({ nu: 40, nv: 1, f: (u, v) => [C[0] + cos(u * TAU) * 5.3, v * 11, C[1] + sin(u * TAU) * 5.3] });
    for (const [r0, y0, r1, y1] of [[9.5, 0, 9.5, 1.5], [9.25, 1.5, 9.25, .3], [5, .3, 9.4, .3], [5, 0, 9.5, 0]]) hx.push({ nu: 130, nv: 1, f: (u, v) => { const a = u * TAU * 2.6, r = lerp(r0, r1, v); return [C[0] + cos(a) * r, lerp(y0, y1, v) + u * 2.6 * 3.5, C[1] + sin(a) * r]; } });
    add(grids(hx), Std({ color: '#c9c3b7', roughness: .9, side: D }));
  }
  // Rotulo de la Castellana, pegado a la curva de la piel
  // Castellana, hacia la esquina sur: disco, linea fina y nombre, con las medidas de fotos de 2026.
  // En la fachada real el disco es el escudo del club; aqui va liso porque es una marca registrada
  const sg = tex(2600, 440, (g, w, h) => { g.fillStyle = '#9aa0a8'; g.beginPath(); g.ellipse(440, h / 2 + 4, 190, 190, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.fillRect(712, 26, 13, h - 52); g.font = '600 390px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('Bernabéu', 960, h - 74, 1610); }, { clamp: true });
  for (let k = 0; k < 3; k++) { const m = Std({ map: sg, alphaTest: .45, side: D, color: k < 2 ? '#8d8f92' : '#ffffff', metalness: k < 2 ? .9 : .1, roughness: .4, emissive: '#fff', emissiveMap: sg, emissiveIntensity: 0 }); if (k === 2) out.signs.push(m);
    const sign = add(grids([{ nu: 60, nv: 6, f: (u, v) => { const x = 8 + u * 52, s = .60 + v * .24; let t = -PI / 2 + x / 104; for (let i = 0; i < 6; i++) t += (x - G.lower(t, s, 0)[0]) / G.lower(t, s, 0)[2]; return G.lower(t, s, -.28 - k * .3); } }]), m); sign.castShadow = k === 2; }

  // ---- Cubierta movil: cinco cojines y sus nervios por panel
  const etfe = new THREE.MeshPhysicalMaterial({ color: '#eef4f8', transparent: true, opacity: .62, roughness: .22, clearcoat: .6, clearcoatRoughness: .2, side: D, depthWrite: false });
  const rib = Std({ color: '#f1f3f4', roughness: .45 }), arch = z => 1.5 * (1 - (z / 36.2) ** 2); out.panels = [];
  for (const sx of [1, -1]) {
    const g = new THREE.Group(), cush = [], ribs = [];
    for (let k = 0; k < 5; k++) for (let c = 0; c < 3; c++) { const x0 = .5 + k * 10.69, z0 = -36 + c * 24; cush.push({ nu: 8, nv: 10, f: (u, v) => { const z = z0 + .15 + v * 23.7; return [sx * (x0 + u * 10.3), 56 + arch(z) + .62 * Math.sqrt(sin(u * PI) * sin(v * PI)), z]; } }); }
    for (let k = 0; k < 6; k++) for (let i = 0; i < 16; i++) { const a = -36.2 + i * 4.525, b = a + 4.525, x = sx * (.2 + k * 10.69); ribs.push(beam([x, 55.8 + arch(a), a], [x, 55.8 + arch(b), b], .55)); }
    for (const z of [-36, -12, 12, 36]) ribs.push(box(53.8, .5, .35, sx * 26.9, 55.85 + arch(z), z));
    add(grids(cush), etfe, g, false); const R = add(merge(ribs), rib, g); R.castShadow = true; S.add(g); out.panels.push([g, sx]);
  }
  add(merge([box(104, 2.4, .7, 0, 52.6, 36.7), box(104, 2.4, .7, 0, 52.6, -36.7)]), Std({ color: '#d9dcdf', roughness: .5 }));

  // ---- Estructura vista desde dentro
  const tr = [], truss = (a, b, n, y0, y1, w) => { const P = (k, y) => [lerp(a[0], b[0], k / n), y, lerp(a[1], b[1], k / n)]; tr.push(beam(P(0, y0), P(n, y0), w), beam(P(0, y1), P(n, y1), w)); for (let k = 0; k < n; k++) tr.push(beam(P(k, k % 2 ? y1 : y0), P(k + 1, k % 2 ? y0 : y1), w * .6), beam(P(k, y0), P(k, y1), w * .5)); };
  for (const x of [-72, 72]) for (const o of [-.9, .9]) truss([x + o, -88], [x + o, 88], 20, 45.9, 50.2, .55);
  for (const z of [-70, -38.2, 38.2, 70]) for (const o of [-.8, .8]) truss([-71, z + o], [71, z + o], 18, 46.4, 50.4, .5);
  for (let k = 0; k < 14; k++) { const x = -65 + k * 10; for (const s of [-1, 1]) truss([x, s * 39], [x, s * 88], 7, 47.2, 50, .28); }
  add(merge(tr), inMat({ color: '#d8dbde', roughness: .55, envMapIntensity: .7 }), inside);
  const cols = [], CB = []; for (const x of [-72, 72]) for (const z of [-87, 87]) cols.push(box(2.4, 29, .8, x, 31.4, z));

  // ---- Graderio
  const conc = inMat({ color: '#8b8a87', roughness: .95, vertexColors: true, side: D, envMapIntensity: .8 }), st = [], NL = G.NL, uvr = (u, v) => [u * 60, v];
  const shade = (i, k) => { const t = TIERS[i], d = t.d + k * t.t, nx = TIERS[i + 1]; return nx ? clamp(1 - (d - nx.d + 1.5) * .34, .38, 1) * lerp(1, .82, k / t.n) : lerp(1, .74, k / t.n); };
  out.shade = shade;
  TIERS.forEach((t, i) => {
    const R = (u, d, y) => G.ringAt(Math.round(u * NL), d, y);
    for (let k = 0; k < t.n; k++) {
      const d = t.d + k * t.t, y = t.y + k * t.r, c = () => shade(i, k);
      st.push({ nu: NL, nv: 1, f: (u, v) => R(u, d + v * t.t, y), uv: uvr, c }); if (k < t.n - 1) st.push({ nu: NL, nv: 1, f: (u, v) => R(u, d + t.t, y + v * t.r), uv: uvr, c: () => shade(i, k) * .8 });
    }
    const top = t.y + (t.n - 1) * t.r, e = t.d + t.n * t.t;
    st.push({ nu: NL, nv: 1, f: (u, v) => R(u, lerp(t.d + 1.5, e, v), lerp(t.y - 1.5, top - 1.5, v)), uv: uvr, c: (u, v) => lerp(.7, .3, v) });
    st.push({ nu: NL, nv: 1, f: (u, v) => R(u, e, lerp(top - 1.5, top + (i === 3 ? 6.5 : 3), v)), uv: uvr, c: () => .55 });
    if (!i) st.push({ nu: NL, nv: 1, f: (u, v) => R(u, 0, v * 1.75), uv: uvr, c: () => .9 });
  });
  conc.onBeforeCompile = s => { out.door(s); s.fragmentShader = s.fragmentShader.replace('vWp.y<(vWp.z>82.?3.1:13.)', 'vWp.y<10.9&&vWp.y>8.3'); }; const stand = add(grids(st), conc, inside); out.stands.push(stand); add(merge(cols), inMat({ color: '#8b8a87', roughness: .95 }), inside);
  // Asientos: cada uno es una butaca abatible simplificada
  const seatG = merge([box(.44, .05, .4, 0, .42, -.02), box(.44, .44, .05, 0, .66, .2)].map(g => { g.deleteAttribute('uv'); return g; }));
  const seatM = inMat({ color: '#ffffff', roughness: .5, envMapIntensity: .95 }), blue = new THREE.Color('#143a8c'), mm = new THREE.Matrix4(), sect = Array.from({ length: 8 }, () => []), ppl = Array.from({ length: 8 }, () => []);
  const step = low ? .62 : .52; let total = 0; out.seats = [];
  TIERS.forEach((t, i) => { for (let k = 0; k < t.n; k++) { const y = t.y + k * t.r, ao = shade(i, k); let n = 0;
    G.walk(t.d + k * t.t + .52, step, (x, z, nx, nz, ais) => { if (ais || (!i && k > 14 && abs(x - 30) < 6.7 && z > 0)) return; total++; n++;
      const s = floor((Math.atan2(z, x) / TAU + 1) * 8 + .5) % 8, ry = Math.atan2(nx, nz); sect[s].push([x, y, z, ry, ao]);
      const south = x > 52 && i < 3; const hueco_ = !i && z > 0 && (abs(x - 35.4) < 1.5 || abs(x - 23.6) < 1.5) && nz > .9; if (!hueco_ && rnd() < (south ? .985 : .93)) ppl[s].push([x - nx * .06, y, z - nz * .06, ry + rnd(-.22, .22), south ? .92 : .34, ao, rnd(.96, 1.04)]); }); } });
  out.total = total;
  const vP = new THREE.Vector3(); for (const L of sect) { const M = new THREE.InstancedMesh(seatG, seatM, L.length), c = new THREE.Color(), qq = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), o1 = new THREE.Vector3(1, 1, 1); L.forEach((p, i) => { qq.setFromAxisAngle(Y, p[3]); M.setMatrixAt(i, mm.compose(vP.set(p[0], p[1], p[2]), qq, o1)); M.setColorAt(i, c.copy(blue).multiplyScalar(p[4] * rnd(.9, 1.08))); }); M.computeBoundingSphere(); M.receiveShadow = true; inside.add(M); CB.push(M); }
  out.crowd = []; let AP = [], zero = new THREE.Matrix4().makeScale(0, 0, 0);
  // Publico: sprites fotografiados de los cuerpos 3D; los mas cercanos a la camara pasan a cuerpos animados
  out.poblar = Q => { for (const L of ppl) { for (let i = L.length - 1; i > 0; i--) { const j = floor(rnd(i + 1));[L[i], L[j]] = [L[j], L[i]]; } if (low) L.length = floor(L.length * .7); const M = Q.sprites(L.length); M.count = L.length; const a = M.geometry.attributes; M.userData.P = L.map((p, i) => { const pie = rnd() < .07, o = { x: p[0], y: p[1], z: p[2], ry: p[3], s: p[6], look: Q.look(p[4]), sh: .45 + .55 * p[5], ph: rnd(400), rate: rnd(.85, 1.15), pose: pie ? 4 : rnd() < .5 ? 0 : 1, M, i }; o.clip = pie ? pick(['parado', 'aplaude2', 'mira']) : pick(['sent', 'sent2', 'sent3']); a.aS.setXYZW(i, o.look, o.ry, o.pose, o.sh); a.aT.setXY(i, rnd(), rnd(.8, 1.2)); M.setMatrixAt(i, mm.compose(vP.set(o.x, o.y, o.z), new THREE.Quaternion(), new THREE.Vector3(o.s, o.s, o.s))); return o; }); M.userData.full = L.length; inside.add(M); out.crowd.push(M); } out.Q = Q; };
  const id = new THREE.Quaternion(), sv = new THREE.Vector3(); out.cerca = (p, cel) => { const Q = out.Q; for (const o of AP) { o.M.setMatrixAt(o.i, mm.compose(vP.set(o.x, o.y, o.z), id, sv.setScalar(o.s))); o.M.instanceMatrix.needsUpdate = true; } AP = []; const L = [], D = Q.dist[2] * .55; for (const M of out.crowd) for (let i = 0; i < M.count; i++) { const o = M.userData.P[i], dy = o.y - p.y; if (dy > 14 || dy < -14) continue; const dx = o.x - p.x, dz = o.z - p.z, d = dx * dx + dz * dz + dy * dy; if (d < D * D) { o.d = d; L.push(o); } } L.sort((a, b) => a.d - b.d); Q.begin(); for (const o of L) { if (o.d < .16) { AP.push(o); o.M.setMatrixAt(o.i, zero); o.M.instanceMatrix.needsUpdate = true; continue; } const c = o.clip; if (cel > .5 && (o.i * 7) % 10 < cel * 9) o.clip = ['anima', 'anima2', 'aplaude', 'anima4'][o.i % 4]; if (Q.body(o, Math.sqrt(o.d) * 1.5)) { AP.push(o); o.M.setMatrixAt(o.i, zero); o.M.instanceMatrix.needsUpdate = true; } o.clip = c; } Q.end(); };
  // Palcos, bandas LED y barandillas
  const box1 = tex(1024, 64, (g, w, h) => { g.fillStyle = '#1b1510'; g.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) { const v = rnd(.55, 1); g.fillStyle = `rgb(${255 * v},${200 * v},${130 * v})`; g.fillRect(i * 32 + 2, 6, 28, 46); g.fillStyle = 'rgba(30,20,14,.75)'; for (let k = 0; k < 4; k++) if (rnd() < .7) { const x = i * 32 + 4 + k * 7; g.fillRect(x, 30, 5, 22); g.beginPath(); g.arc(x + 2.5, 27, 2.6, 0, 7); g.fill(); } } });
  const vip = new THREE.MeshBasicMaterial({ map: box1, side: D }); out.vip = vip; vip.onBeforeCompile = out.door;
  add(grids([[15.1, 8.95, 10.3], [26.2, 19.82, 21.7], [35.3, 31.74, 33.7]].map(([d, a, b]) => ({ nu: NL, nv: 1, f: (u, v) => G.ringAt(Math.round(u * NL), d, lerp(a, b, v)), uv: (u, v) => [u * 7, v] }))), vip, inside, false);
  const ledT = tex(2048, 64, (g, w, h) => { g.fillStyle = '#0b1f86'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '600 44px ' + FONT; g.textBaseline = 'middle'; for (const [x, s] of [[30, 'BERNABÉU'], [540, 'MADRID'], [1050, 'BERNABÉU'], [1560, 'MADRID']]) { g.fillText(s, x, h / 2 + 3); } g.fillStyle = '#6fa0ff'; for (let i = 0; i < 4; i++) g.fillRect(400 + i * 510, 28, 80, 8); });
  const led = out.led = new THREE.MeshBasicMaterial({ map: ledT, side: D });
  const fas = is => grids(is.map(i => ({ nu: NL, nv: 1, f: (u, v) => G.ringAt(Math.round(u * NL), TIERS[i].d - .3, TIERS[i].y - .8 + v * 1.2), uv: (u, v) => [u * 9, v] })));
  add(fas([1]), led, inside, false); add(fas([2, 3]), inMat({ color: '#d9dcdf', roughness: .6, side: D }), inside);
  const rail = []; TIERS.forEach(t => rail.push({ nu: NL, nv: 1, f: (u, v) => G.ringAt(Math.round(u * NL), t.d + .06, t.y + (t.d ? .4 : .85) + v * .7) }));
  add(grids(rail), new THREE.MeshPhysicalMaterial({ color: '#dfe9f0', transparent: true, opacity: .16, roughness: .05, side: D, depthWrite: false }), inside, false, false);

  // Boca de entrada: pasillo en rampa desde la Castellana hasta lo alto de la grada baja
  const tz0 = 86, tz1 = 57.75, ty = z => lerp(0, 8.25, G.smooth(tz0 - 3, tz1 + 2, z)), tun = { nu: 24, nv: 1 }, tW = 2.1, tf = u => lerp(tz0 + .2, tz1, u);
  const tunT = tex(512, 512, (g, w, h) => { g.fillStyle = '#86847f'; g.fillRect(0, 0, w, h); G.speckle(g, w, h, 16000, .13); g.strokeStyle = 'rgba(30,30,30,.45)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.fillStyle = 'rgba(30,60,150,.9)'; g.fillRect(0, h * .52, w, 26); });
  const tm = Std({ map: tunT, roughness: .8, side: D, envMapIntensity: .32 }); out.tunnel = tm; tm.emissive.set('#fff1dc'); tm.emissiveMap = tunT; tm.emissiveIntensity = .22;
  add(grids([{ ...tun, f: (u, v) => [30 - tW, ty(tf(u)) + v * 2.75, tf(u)], uv: (u, v) => [u * 9, v] }, { ...tun, f: (u, v) => [30 + tW, ty(tf(u)) + v * 2.75, tf(u)], uv: (u, v) => [u * 9, v] }, { ...tun, f: (u, v) => [30 - tW + v * 2 * tW, ty(tf(u)) + 2.75, tf(u)], uv: (u, v) => [u * 9, v * .45] }, { ...tun, f: (u, v) => [30 - tW + v * 2 * tW, ty(tf(u)) + .01, tf(u)], uv: (u, v) => [u * 9, v * .45] }]), tm, S, false);
  const tl = []; for (let i = 0; i < 8; i++) { const z = tz0 - 2 - i * 3.6; tl.push(box(.14, .06, 1.5, 28.9, ty(z) + 2.7, z), box(.14, .06, 1.5, 31.1, ty(z) + 2.7, z)); } add(merge(tl), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.9, 2.6) }), S, false);
  { let t0 = -PI / 2; while (G.base(t0, 0, 0)[0] < 30 && t0 < 0) t0 += .001; const z = G.base(t0, 0, 0)[2] + .12, d = Math.max(.6, z - tz0); out.doorZ = z; add(merge([box(.34, 3.1, d + .5, 30 - tW - .17, 1.55, z - d / 2 + .2), box(.34, 3.1, d + .5, 30 + tW + .17, 1.55, z - d / 2 + .2), box(tW * 2 + .68, .36, d + .7, 30, 2.98, z - d / 2 + .3)]), Std({ color: '#c9ccce', roughness: .35, metalness: .75 }), S); add(merge([box(tW * 2, .07, .1, 30, 2.77, z + .4), box(.06, 2.7, .08, 30 - tW + .02, 1.4, z + .4), box(.06, 2.7, .08, 30 + tW - .02, 1.4, z + .4)]), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.3, 2.6) }), S, false);
    // Tornos
    const tr = []; for (const x of [28.6, 29.55, 30.45, 31.4]) tr.push(box(.2, .98, 1.1, x, .49, tz0 - .9)); add(merge(tr), Std({ color: '#9ba0a4', roughness: .3, metalness: .85 }), S); }
  out.tunnelY = ty;

  // ---- Videomarcador
  const caras = [], VW = 4096, VH = 256; let vg; const vt = tex(VW, VH, g => { vg = g; }, { aniso: 4 }); out.score = (min_, sec, ga = 0, gb = 0) => {
    const g = vg; g.fillStyle = '#0a1c7e'; g.fillRect(0, 0, VW, VH);
    for (const [a, b, n] of caras) for (let k = 0; k < n; k++) { const u = (b - a) / n, x0 = a + u * k; g.save(); g.translate(x0 * VW, 0); g.scale(u * VW / 900, 1); const gr = g.createLinearGradient(0, 0, 900, 0); gr.addColorStop(0, '#0a1c7e'); gr.addColorStop(.5, '#2348d4'); gr.addColorStop(1, '#0a1c7e'); g.fillStyle = gr; g.fillRect(0, 0, 900, VH);
      g.fillStyle = '#477f2f'; g.fillRect(30, 18, 370, 220); g.fillStyle = '#559639'; for (let i = 0; i < 4; i++) g.fillRect(30 + i * 92, 18, 46, 220); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(44, 34, 342, 188); g.beginPath(); g.moveTo(215, 34); g.lineTo(215, 222); g.stroke(); g.beginPath(); g.arc(215, 128, 42, 0, TAU); g.stroke(); for (const [e, w] of [[44, 56], [330, 56]]) g.strokeRect(e, 78, w, 100);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 124px ' + FONT; g.fillText(String(ga), 510, 108); g.fillText(String(gb), 780, 108); g.font = '500 46px ' + FONT; g.fillText('Local', 510, 206); g.fillText('Visitante', 780, 206); g.fillStyle = '#04103f'; g.fillRect(568, 64, 154, 74); g.fillStyle = '#fff'; g.font = '600 50px ' + FONT; g.fillText(`${min_}:${String(sec).padStart(2, '0')}`, 645, 103); g.restore(); }
    vt.needsUpdate = true; };
  const vm = out.video = new THREE.MeshBasicMaterial({ map: vt, side: THREE.FrontSide }), vb = { nu: NL, nv: 1 };
  const VR = (u, y, o) => { const i = Math.round(u * NL), [cx, cz, nx, nz] = G.loop[i], fx = cx / 53.5, fz = cz / 35.5; return [fx * 41 + nx * (16 - o), y, fz * 29 + nz * (16 - o)]; };
  // Medidas del club: 6,5 m de alto en laterales y esquinas, 11 m en los fondos, inclinado 8 grados
  const VH_ = i => abs(G.loop[i % NL][2]) > .999 ? 11 : 6.5, top = 45.9, tan8 = Math.tan(8 * PI / 180);
  let acc = [0]; for (let i = 1; i <= NL; i++) { const a = VR(i / NL, 0, 0), b = VR((i - 1) / NL, 0, 0); acc.push(acc[i - 1] + Math.hypot(a[0] - b[0], a[2] - b[2])); }
  const arc = u => acc[Math.round(u * NL)] / acc[NL], vy = (u, v) => top - VH_(Math.round(u * NL)) * (1 - v), vo = (u, v) => VH_(Math.round(u * NL)) * v * tan8;
  for (let i = 0; i < NL;) { const F = q => abs(G.loop[q % NL][2]) > .999 ? 1 : abs(G.loop[q % NL][3]) > .999 ? 3 : 0, k = F(i); let q = i; while (q < NL && F(q) === k) q++; if (k) caras.push([arc(i / NL), arc(Math.min(q, NL) / NL), k]); i = q; } out.score(67, 24);
  add(grids([{ ...vb, f: (u, v) => VR(u, vy(u, v), vo(u, v)), uv: (u, v) => [arc(u), v] }]), vm, inside, false); vm.side = D;
  add(grids([{ ...vb, f: (u, v) => VR(u, vy(u, v), vo(u, v) - .8) }, { ...vb, f: (u, v) => VR(u, vy(u, 0), -.8 * v) }]), inMat({ color: '#1f2227', side: D, roughness: .8 }), inside, false);
  const hang = []; for (let i = 0; i < NL; i += 3) { const p = VR(i / NL, 45.6, -.2); hang.push(box(.16, 5.5, .16, p[0], 48.3, p[2])); } add(merge(hang), inMat({ color: '#9aa0a6' }), inside, false);

  // ---- Focos
  const fl = []; for (let i = 0; i < 34; i++) for (const s of [-1, 1]) fl.push(box(2, .5, .8, -66 + i * 4, 45.7, s * 38.2)); for (let i = 0; i < 16; i++) for (const s of [-1, 1]) fl.push(box(.8, .5, 2, s * 71, 45.5, -34 + i * 4.5));
  out.flood = new THREE.MeshBasicMaterial({ color: '#fff' }); add(merge(fl), out.flood, inside, false);

  // ---- Campo, repartido en seis bandejas que se guardan bajo el lateral oeste
  const PW = low ? 1536 : 3072, PH = Math.round(PW * 76.5 / 113.5), m2 = PW / 113.5;
  const grass = tex(PW, PH, (g, w, h) => {
    g.fillStyle = '#3c6d25'; g.fillRect(0, 0, w, h); const X = x => (x + 56.75) * m2, Z = z => (z + 38.25) * m2;
    for (let i = 0; i < 20; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#4a7c33' : '#3b6a2a'; g.fillRect(X(-52.5 + i * 5.25), Z(-34 + j * 8.5), 5.25 * m2 + 1, 8.5 * m2 + 1); }
    G.speckle(g, w, h, low ? 60000 : 220000, .1, 10, 235, 2.4);
    for (const [cx, r] of [[-48, 9], [48, 9], [0, 14]]) for (let i = 0; i < 900; i++) { const a = rnd(TAU), d = r * Math.sqrt(rnd()) * rnd(.4, 1); g.fillStyle = `rgba(150,150,90,${rnd(.10)})`; g.fillRect(X(cx + cos(a) * d * .7), Z(sin(a) * d), rnd(3, 12), rnd(2, 6)); }
    g.strokeStyle = 'rgba(250,252,246,.95)'; g.lineWidth = .13 * m2; const R = (x, z, a, b) => g.strokeRect(X(x), Z(z), a * m2, b * m2), C = (x, z, r, a = 0, b = TAU) => { g.beginPath(); g.arc(X(x), Z(z), r * m2, a, b); g.stroke(); }, dot = (x, z) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(X(x), Z(z), .16 * m2, 0, 7); g.fill(); };
    R(-52.5, -34, 105, 68); g.beginPath(); g.moveTo(X(0), Z(-34)); g.lineTo(X(0), Z(34)); g.stroke(); C(0, 0, 9.15); dot(0, 0);
    for (const s of [-1, 1]) { const e = s * 52.5; R(s > 0 ? e - 16.5 : e, -20.16, 16.5, 40.32); R(s > 0 ? e - 5.5 : e, -9.16, 5.5, 18.32); dot(s * 41.5, 0); const a = Math.acos(5.5 / 9.15); s > 0 ? C(41.5, 0, 9.15, PI - a, PI + a) : C(-41.5, 0, 9.15, -a, a); for (const z of [-34, 34]) { const b = s > 0 ? (z > 0 ? PI : PI / 2) : (z > 0 ? 1.5 * PI : 0); C(e, z, 1, b, b + PI / 2); } }
  }, { clamp: true, aniso: 16 });
  const turf = out.turf = inMat({ map: grass, color: '#e4dcc0', roughness: .95, envMapIntensity: 1 });
  turf.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLp; float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      float dist=length(vViewPosition), nr=1.-smoothstep(8.,45.,dist); float gr=n2(vLp.xz*vec2(38.,90.))*.6+n2(vLp.xz*vec2(120.,60.))*.4;
      diffuseColor.rgb*=mix(1.,.62+.76*gr,nr*.85)*(.93+.14*n2(vLp.xz*.35));`); };
  const side = inMat({ color: '#8b8f93', roughness: .6, metalness: .4 }); out.trays = [];
  const n = 6, wz = 76.5 / n;
  for (let k = 0; k < n; k++) { const g = new THREE.Group(), z0 = -38.25 + (n - 1 - k) * wz; // la 0 es la mas cercana a la Castellana
    const top = new THREE.PlaneGeometry(113.5, wz, 1, 1).rotateX(-PI / 2), uv = top.attributes.uv; for (let i = 0; i < 4; i++) uv.setY(i, 1 - (z0 + wz * (1 - uv.getY(i)) + 38.25) / 76.5);
    const pos = top.attributes.position; for (let i = 0; i < 4; i++) pos.setZ(i, pos.getZ(i) + z0 + wz / 2);
    const a = add(top, turf, g, false); a.position.y = .02; const b = add(merge([box(113.5, .9, wz - .02, 0, -.46, z0 + wz / 2), ...[-1, 1].map(s => box(113.4, .5, .3, 0, -1.1, z0 + wz / 2 + s * 4))]), side, g, true); inside.add(g); out.trays.push(g); }
  out.setPitch = p => { // p: 0 colocado, 1 guardado. Cada bandeja avanza hasta el foso y baja a su nivel
    out.trays.forEach((g, k) => { const a = k / 7.2, u = clamp((p - a) / (1.9 / 7.2)), mv = G.smooth(0, .5, u), dn = G.smooth(.45, 1, u); g.position.z = k * wz * mv; g.position.y = -(29 - k * 4.4) * dn - .35 * G.smooth(0, .08, u) * (1 - dn); });
    out.gear.visible = p < .001; out.blades && (out.blades.visible = out.blades.visible && p < .001); };
  // Losa bajo el cesped, con el foso abierto
  const slabT = tex(512, 512, (g, w, h) => { g.fillStyle = '#8d8c88'; g.fillRect(0, 0, w, h); G.speckle(g, w, h, 20000, .14); g.strokeStyle = 'rgba(40,40,40,.35)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.strokeRect(i * 128, 0, 128, 512); g.strokeRect(0, i * 128, 512, 128); } }); slabT.repeat.set(10, 6);
  const slab = inMat({ map: slabT, roughness: .8 }), zp = 38.25 - wz;
  const s1 = new THREE.PlaneGeometry(113.5, 76.5 - wz).rotateX(-PI / 2).translate(0, -1.6, -wz / 2); add(s1, slab, inside, false);
  const pit = inMat({ color: '#77787a', roughness: .9, side: D, envMapIntensity: .5 });
  add(merge([box(113.5, 32, .3, 0, -17.6, zp - .16), box(113.5, 32, .3, 0, -16, 38.42), box(.3, 32, wz, -56.9, -16, zp + wz / 2), box(.3, 32, wz, 56.9, -16, zp + wz / 2), box(113.5, .3, wz, 0, -32, zp + wz / 2), box(113.5, 1.6, .2, 0, -.8, -38.35), box(.2, 1.6, 76.5, 56.85, -.8, 0), box(.2, 1.6, 76.5, -56.85, -.8, 0)]), pit, inside, false);
  const pl = []; for (let l = 0; l < 6; l++) for (let i = 0; i < 18; i++) pl.push(box(4, .18, .1, -52 + i * 6.1, -3.4 - l * 4.9, zp + .05)); add(merge(pl), out.pitLight = new THREE.MeshBasicMaterial({ color: '#dff0ff' }), inside, false);
  // Banda perimetral, vallas, banquillos
  const bn = new THREE.Shape(); const rr = (p, w, h, r) => { p.moveTo(-w + r, -h); p.lineTo(w - r, -h); p.absarc(w - r, -h + r, r, -PI / 2, 0); p.lineTo(w, h - r); p.absarc(w - r, h - r, r, 0, PI / 2); p.lineTo(-w + r, h); p.absarc(-w + r, h - r, r, PI / 2, PI); p.lineTo(-w, -h + r); p.absarc(-w + r, -h + r, r, PI, PI * 1.5); }; rr(bn, 60.6, 42.6, 7); const ho = new THREE.Path(); rr(ho, 56.75, 38.25, .01); bn.holes.push(ho);
  add(new THREE.ShapeGeometry(bn, 12).rotateX(-PI / 2), inMat({ color: '#2c5226', roughness: .95 }), inside, false);
  const gear = out.gear = new THREE.Group(); inside.add(gear);
  const adT = ledT.clone(); adT.repeat.set(1, 1); const ad = out.ads = new THREE.MeshBasicMaterial({ map: adT, side: D }), pn = (x0, z0, x1, z1, y0, h, r) => ({ nu: 1, nv: 1, f: (u, v) => [lerp(x0, x1, u), y0 + v * h, lerp(z0, z1, u)], uv: (u, v) => [u * r, v] });
  add(grids([pn(57.8, -33, 57.8, 33, .05, 1, 2), pn(-57.8, 33, -57.8, -33, .05, 1, 2), pn(-51, -39.6, 51, -39.6, .05, 1, 3)]), ad, inside, false);
  add(merge([box(.4, 1.02, 66, 58.05, .52, 0), box(.4, 1.02, 66, -58.05, .52, 0), box(102, 1.02, .4, 0, .52, -39.85)]), inMat({ color: '#22252a' }), inside);
  const bench = [], cap = []; for (const sx of [-1, 1]) { for (let i = 0; i < 12; i++) bench.push(box(.6, .5, .5, sx * (9.5 + i * .85), .55, 41.2), box(.6, .7, .12, sx * (9.5 + i * .85), 1, 41.5)); cap.push({ nu: 1, nv: 10, f: (u, v) => { const a = v * PI * .62; return [sx * (8.8 + u * 10.6), .1 + 1.5 * min(1, v * 2.2) + .75 * sin(clamp(v * 1.7 - .7) * PI / 2), 42 - 2.1 * G.smooth(.5, 1, v)]; } }); }
  add(merge(bench), inMat({ color: '#1c2333', roughness: .5 }), inside); add(grids(cap), new THREE.MeshPhysicalMaterial({ color: '#8fa0b4', transparent: true, opacity: .2, roughness: .1, side: D }), inside, false);
  // Porterias con red
  const po = [], nt = []; for (const s of [-1, 1]) { const x = s * 52.5, X = d => x + s * d; for (const z of [-3.72, 3.72]) { po.push(new THREE.CylinderGeometry(.06, .06, 2.5, 12).translate(x, 1.25, z)); po.push(beam([X(0), 2.44, z], [X(.9), 2.44, z], .04), beam([X(.9), 2.44, z], [X(2), .02, z], .04)); } po.push(new THREE.CylinderGeometry(.06, .06, 7.56, 12).rotateX(PI / 2).translate(x, 2.5, 0));
    const B = v => v < .3 ? [v / .3 * .9, 2.44] : [.9 + (v - .3) / .7 * 1.1, 2.44 * (1 - (v - .3) / .7)], sag = (u, v) => .12 * sin(u * PI) * sin(v * PI);
    for (let i = 0; i <= 60; i++) for (let j = 0; j < 14; j++) { const u = i / 60, a = B(j / 14), b = B((j + 1) / 14); nt.push(X(a[0]), a[1] - sag(u, j / 14), -3.72 + 7.44 * u, X(b[0]), b[1] - sag(u, (j + 1) / 14), -3.72 + 7.44 * u); }
    for (let j = 0; j <= 28; j++) for (let i = 0; i < 20; i++) { const a = B(j / 28); nt.push(X(a[0]), a[1] - sag(i / 20, j / 28), -3.72 + .372 * i, X(a[0]), a[1] - sag((i + 1) / 20, j / 28), -3.72 + .372 * (i + 1)); }
    for (const z of [-3.72, 3.72]) { for (let i = 0; i < 16; i++) { const d = i / 16 * 2, h = d < .9 ? 2.44 : 2.44 * (2 - d) / 1.1; nt.push(X(d), 0, z, X(d), h, z); } for (let j = 0; j < 20; j++) { const h = j / 20 * 2.44; nt.push(X(0), h, z, X(2 - 1.1 * h / 2.44), h, z); } } }
  const pg = add(merge(po), Std({ color: '#fff', roughness: .35 }), gear), ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(nt, 3)); gear.add(new THREE.LineSegments(ng, new THREE.LineBasicMaterial({ color: '#f4f6f8', transparent: true, opacity: .42 }))); pg.material.userData.env = 1; out.inMats.push(pg.material);
  for (const x of [-52.5, 52.5]) for (const z of [-34, 34]) { gear.add(new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.5, 6).translate(x, .75, z), pg.material)); gear.add(new THREE.Mesh(new THREE.PlaneGeometry(.42, .3).translate(x + .21, 1.35, z), new THREE.MeshStandardMaterial({ color: '#d43a2f', side: D }))); }

  // Hierba cercana a la camara
  if (!low) { const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-.006, 0, 0, .006, 0, 0, .004, .045, .012, -.004, .04, .01], 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); bg.setIndex([0, 1, 2, 0, 2, 3]);
    const N = 90000, A = new Float32Array(N * 4); for (let i = 0; i < N; i++) { A[4 * i] = rnd(16); A[4 * i + 1] = rnd(16); A[4 * i + 2] = rnd(TAU); A[4 * i + 3] = rnd(.6, 1.25); } const ig = new THREE.InstancedBufferGeometry(); ig.index = bg.index; ig.attributes.position = bg.attributes.position; ig.attributes.normal = bg.attributes.normal; ig.setAttribute('aG', new THREE.InstancedBufferAttribute(A, 4)); ig.instanceCount = N;
    const bm = inMat({ color: '#6da23f', roughness: .9, side: D }); out.bladeCam = { value: new THREE.Vector2() };
    bm.onBeforeCompile = s => { s.uniforms.uC = out.bladeCam; s.uniforms.map2 = { value: grass };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aG; uniform vec2 uC; varying vec2 vGr; varying float vH;').replace('#include <begin_vertex>', `
        vec2 g=mod(aG.xy-uC,16.)-8.; vec2 w=uC+g; float cs=cos(aG.z),sn=sin(aG.z), fd=1.-smoothstep(5.5,8.,length(g));
        vec3 transformed=vec3(position.x*cs+position.z*sn, position.y*aG.w*fd, position.z*cs-position.x*sn)*vec3(1.6,1.,1.6)+vec3(w.x,.02,w.y); vGr=vec2((w.x+56.75)/113.5,1.-(w.y+38.25)/76.5); vH=position.y/.045;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGr; varying float vH; uniform sampler2D map2;').replace('#include <map_fragment>', 'if(vGr.x<0.||vGr.x>1.||vGr.y<0.||vGr.y>1.) discard; diffuseColor.rgb=texture2D(map2,vGr).rgb*(.55+.85*vH);'); };
    const B = out.blades = new THREE.Mesh(ig, bm); B.frustumCulled = false; B.visible = false; B.receiveShadow = true; inside.add(B); }
  return out;
}
