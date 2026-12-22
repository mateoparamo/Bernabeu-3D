// El estadio: piel de acero, cubierta movil, graderio, campo por bandejas y videomarcador.
import * as THREE from 'three';
import * as G from './geo.js';
import { proyectores, cristaleras, halo } from './iluminacion.js';
import { cubierta, estructuraCubierta } from './cubierta.js';
import { hormigon, tubo, tunel } from './interior.js';
import { piel, nombre } from './fachada.js';
import { cesped, sombrasDePartido, marcador, butaca, escaleras } from './cancha.js';
const { sin, cos, PI, TAU, abs, min, max, floor, rnd, pick, lerp, clamp, grids, merge, box, beam, tex, TIERS } = G;
const D = THREE.DoubleSide, Std = o => new THREE.MeshStandardMaterial(o);
export const FONT = '"Outfit",system-ui,sans-serif';

export function stadium({ low }) {
  const S = new THREE.Group(), inside = new THREE.Group(), out = { group: S, inside, inMats: [], stands: [] }; S.add(inside);
  const add = (g, m, p = S, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; p.add(o); return o; };
  const inMat = o => { const m = Std(o); m.userData.env = o.envMapIntensity ?? 1; out.inMats.push(m); return m; };

  // ---- Piel
  out.glow = { value: 0 }; out.time = { value: 0 };
  const T = u => G.ang(-PI / 2 + u * TAU), pan = G.panelTex();
  piel(add, out, low, pan);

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
  // Terraza panorámica en el hueco entre las dos bandas de acero.
  const ter = [], galeria = tex(1024, 128, (g, w, h) => {
    g.fillStyle = '#171a20'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const x = 64 * i, q = g.createLinearGradient(0, 0, 0, h);
      q.addColorStop(0, '#463f37'); q.addColorStop(.24, '#ffe1bc');
      q.addColorStop(.68, '#a08c75'); q.addColorStop(1, '#312d2c');
      g.globalAlpha = .68 + .28 * sin(i * 5.3);
      g.fillStyle = q; g.fillRect(x, 0, 60, h);
      g.globalAlpha = 1; g.fillStyle = '#fff6db'; g.fillRect(x + 6, 12, 49, 5);
      g.fillStyle = '#302e2e'; g.fillRect(x, 75, 55, 6);
      g.fillRect(x + 25, 80, 4, 45); g.fillRect(x, 53, 8, 63);
    }
  });
  for (let k = 0; k < 120; k++) {
    const t = T(k / 120), [x, y0, z] = G.lower(t, 1, 1.6), y1 = G.upper(t, 0, 0)[1];
    if (y1 - y0 > .9) ter.push(box(.25, y1 - y0 + .5, .25, x, (y0 + y1) / 2, z));
  }
  const perfil = (d, alto, grosor) => ({ nu: N2, nv: 1, f: (u, v) => {
    const t = T(u), p = G.lower(t, 1, d);
    p[1] += min(alto, (G.upper(t, 0, 0)[1] - p[1]) * .66) + grosor * v;
    return p;
  } });
  ter.push(grids([perfil(.42, 1.07, .08), perfil(.42, -.14, .26),
    { nu: N2, nv: 1, f: (u, v) => G.lower(T(u), 1, .32 + v * 5) }]));
  add(merge(ter), Std({ color: '#b5bcc4', metalness: .55, roughness: .42, side: D }));
  out.warm = new THREE.MeshBasicMaterial({ color: '#ffcf8a', side: D });
  add(grids([{ nu: N2, nv: 1, f: (u, v) => {
    const p = G.upper(T(u), 0, .48); p[1] -= .26 - .14 * v; return p;
  } }]), out.warm, S, false);
  out.terrace = new THREE.MeshBasicMaterial({ map: galeria, side: D });
  add(grids([{ nu: N2, nv: 1, uv: (u, v) => [u * 20, v], f: (u, v) => {
    const t = T(u), p = G.lower(t, 1, 5);
    p[1] = lerp(p[1] - .3, G.upper(t, 0, 5)[1] + .3, v);
    return p;
  } }]), out.terrace, S, false);
  // Base oscura nervada y torres de acceso
  const door = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=transformed;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <map_fragment>', '#include <map_fragment>\nif(abs(vWp.x-30.)<2.2&&vWp.z>56.9&&vWp.y<(vWp.z>82.?3.1:13.)) discard;'); }; out.door = door;
  const bs = -PI / 2;
  const listones = tex(256, 256, (g, w, h) => {
    for (let i = 0; i < w; i += 16) {
      g.fillStyle = '#1c2026'; g.fillRect(i, 0, 16, h);
      g.fillStyle = '#41464d'; g.fillRect(i + 3, 0, 11, h);
      g.fillStyle = '#6f747b'; g.fillRect(i + 3, 0, 2, h);
    }
    g.fillStyle = '#14181b'; g.fillRect(0, 0, w, 4);
  });
  const baseM = Std({ map: listones, roughness: .48, metalness: .42, side: D }); baseM.onBeforeCompile = door;
  add(grids([{ nu: 220, nv: 1, f: (u, v) => G.base(bs + u * TAU, v * 13.5, 0), uv: (u, v) => [u * 190, v * 6] }]), baseM);
  // Plafón de lamas con luminarias empotradas y rebote de luz cálida.
  const plafon = luz => tex(512, 512, (g, w, h) => {
    g.fillStyle = luz ? '#000' : '#c9c8c6'; g.fillRect(0, 0, w, h);
    if (luz) {
      const q = g.createRadialGradient(256, 256, 18, 256, 256, 260);
      q.addColorStop(0, '#686868'); q.addColorStop(.15, '#313131'); q.addColorStop(1, '#000');
      g.fillStyle = q; g.fillRect(0, 0, w, h);
    } else {
      g.fillStyle = '#484946'; g.fillRect(0, 0, 3, h);
      for (let j = 0; j < h; j += 16) {
        g.fillStyle = '#626365'; g.fillRect(0, j, w, 2);
        g.fillStyle = '#ebebeb'; g.fillRect(0, j + 2, w, 1);
      }
    }
    for (const [r, c] of [[25, '#333539'], [20, '#101116'], [16, '#fff']]) {
      g.beginPath(); g.arc(256, 256, r, 0, TAU);
      g.fillStyle = luz && r > 16 ? '#000' : c; g.fill();
    }
  });
  const techo = Std({ metalness: .43, roughness: .47, map: plafon(false), side: D, emissiveMap: plafon(true) });
  out.down = new THREE.MeshBasicMaterial({ color: '#fff' });
  techo.emissive = out.down.color;
  add(grids([{ nu: 220, nv: 4, f: (u, v) => {
    const t = bs + u * TAU, a = G.lower(t, 0, .1), b = G.base(t, G.low_(t) - 1.9, -.2);
    return [lerp(a[0], b[0], v), lerp(a[1] - .1, b[1], v ** .8), lerp(a[2], b[2], v)];
  }, uv: (u, v) => [u * 144, v * 2] }]), techo);
  const fin = [], dl = []; for (let k = 0; k < (low ? 240 : 620); k++) { const t = k / (low ? 240 : 620) * TAU, p = G.base(t, 0, -.3), q = G.base(t + .002, 0, -.3); if (abs(p[0] - 30) < 2.3 && p[2] > 0) continue; const h = G.low_(t) - 1.7; fin.push(box(.1, h, .3, p[0], h / 2, p[2], Math.atan2(-(q[2] - p[2]), q[0] - p[0]))); }
  add(merge(fin), Std({ color: '#6b665f', metalness: .7, roughness: .42 }));
  for (let k = 0; k < 96; k++) {
    const t = bs + k / 96 * TAU, a = G.base(t, 5.24, -.66), b = G.base(t + .022, 5.24, -.66);
    dl.push(beam(a, b, .055));
  }
  add(merge(dl), out.down, S, false);
  // Banda LED azul de los accesos
  const gt = tex(4096, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0c2f9c'); q.addColorStop(1, '#0a1f6e'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,170,255,.16)'; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2); });
  out.gates = new THREE.MeshBasicMaterial({ map: gt, side: D }); out.gates.onBeforeCompile = door;
  add(grids([{ nu: 220, nv: 1, f: (u, v) => G.base(bs + u * TAU, 3.9 + v * 1.25, -.62), uv: (u, v) => [u * 4, v] }]), out.gates, S, false);
  const drumM = Std({ color: '#333334', roughness: .55, metalness: .5 });
  for (const sx of [-1, 1]) {
    const dr = [new THREE.CylinderGeometry(12.7, 12.7, 8.3, 64).toNonIndexed().translate(sx * 81.6, 4.15, 77)];
    for (let k = 0; k < 150; k++) { const a = k / 150 * TAU; dr.push(box(.16, 8.3, .4, sx * 81.6 + cos(a) * 12.8, 4.15, 77 + sin(a) * 12.8, -a).toNonIndexed()); }
    add(merge(dr), drumM);
    const lt = tex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.font = '700 250px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sx > 0 ? 'B' : 'C', w / 2, h / 2 + 14); }, { clamp: true });
    const L = add(grids([{ nu: 12, nv: 1, f: (u, v) => { const a = PI / 2 + (.5 - u) * .4; return [sx * 81.6 + cos(a) * 13.25, 1.6 + v * 5.3, 77 + sin(a) * 13.25]; } }]), new THREE.MeshStandardMaterial({ map: lt, alphaTest: .4, side: D, roughness: .5, emissive: '#fff', emissiveMap: lt, emissiveIntensity: 0 }), S, false); (out.signs ??= []).push(L.material);
    // El núcleo noreste se retranquea con la esquina de Padre Damián.
    const hx = [], C = sx < 0 ? [-81.2, -75.2] : [82, -76];
    hx.push({ nu: 40, nv: 1, f: (u, v) => [C[0] + cos(u * TAU) * 5.3, v * 11, C[1] + sin(u * TAU) * 5.3] });
    for (const [r0, y0, r1, y1] of [[9.5, 0, 9.5, 1.5], [9.25, 1.5, 9.25, .3], [5, .3, 9.4, .3], [5, 0, 9.5, 0]]) hx.push({ nu: 130, nv: 1, f: (u, v) => { const a = u * TAU * 2.6, r = lerp(r0, r1, v); return [C[0] + cos(a) * r, lerp(y0, y1, v) + u * 2.6 * 3.5, C[1] + sin(a) * r]; } });
    add(grids(hx), Std({ color: '#c9c3b7', roughness: .9, side: D }));
  }
  nombre(add, out);
  cubierta(add, out, low);

  // ---- Estructura vista desde dentro
  estructuraCubierta(add, inside, inMat, low);
  const cols = [], CB = []; for (const x of [-72, 72]) for (const z of [-87, 87]) cols.push(box(2.4, 29, .8, x, 31.4, z));

  // ---- Graderio
  const mapaHormigon = hormigon(), st = [], NL = G.NL;
  const conc = inMat({ color: '#979692', map: mapaHormigon, roughness: .95, vertexColors: true, side: D, envMapIntensity: .8 });
  const shade = (i, k) => { const t = TIERS[i], d = t.d + k * t.t, nx = TIERS[i + 1]; return nx ? clamp(1 - (d - nx.d + 1.5) * .34, .38, 1) * lerp(1, .82, k / t.n) : lerp(1, .74, k / t.n); };
  out.shade = shade;
  TIERS.forEach((t, i) => {
    const R = (u, d, y) => G.ringAt(Math.round(u * NL), d, y);
    const dist = [0], radio = t.d + t.n * t.t / 2;
    for (let j = 0; j < NL; j++) {
      const a = G.ringAt(j, radio, 0), b = G.ringAt(j + 1, radio, 0);
      dist.push(dist[j] + Math.hypot(a[0] - b[0], a[2] - b[2]));
    }
    const uvr = largo => (u, v) => [dist[Math.round(u * NL)] / 1.7, v * largo / 1.7];
    for (let k = 0; k < t.n; k++) {
      const d = t.d + k * t.t, y = t.y + k * t.r, c = shade(i, k);
      st.push({ nu: NL, nv: 1, f: (u, v) => R(u, d + v * t.t, y), uv: uvr(t.t), c: (u, v) => c * lerp(1, .74, v) });
      if (k < t.n - 1) st.push({ nu: NL, nv: 1, f: (u, v) => R(u, d + t.t, y + v * t.r), uv: uvr(t.r), c: (u, v) => c * lerp(.55, .88, v) });
    }
    const top = t.y + (t.n - 1) * t.r, e = t.d + t.n * t.t;
    st.push({ nu: NL, nv: 1, f: (u, v) => R(u, lerp(t.d + 1.5, e, v), lerp(t.y - 1.5, top - 1.5, v)), uv: uvr(Math.hypot(e - t.d - 1.5, top - t.y)), c: (u, v) => lerp(.7, .3, v) });
    const altura = i === 3 ? 2.45 : 3;
    st.push({ nu: NL, nv: 1, f: (u, v) => R(u, e, lerp(top - 1.5, top + altura, v)), uv: uvr(altura + 1.5), c: () => .55 });
    // Sobre la última fila el muro se recoge bajo la curvatura de la cubierta.
    if (i === 3) st.push({ nu: NL, nv: 1, f: (u, v) => R(u, e - 5 * v, top + altura + v * (6.5 - altura)),
      uv: uvr(6.43), c: (u, v) => .55 - v * .29 });
    if (!i) st.push({ nu: NL, nv: 1, f: (u, v) => R(u, 0, v * 1.75), uv: uvr(1.75), c: () => .9 });
  });
  conc.onBeforeCompile = s => { out.door(s); s.fragmentShader = s.fragmentShader.replace('vWp.y<(vWp.z>82.?3.1:13.)', 'vWp.y<10.9&&vWp.y>8.3'); }; const stand = add(grids(st), conc, inside); out.stands.push(stand); add(merge(cols), inMat({ color: '#8b8a87', roughness: .95 }), inside);
  escaleras(TIERS, inside, inMat({ map: mapaHormigon, roughness: .88 }));
  const seatG = butaca();
  const seatM = inMat({ vertexColors: true, roughness: .45, envMapIntensity: .95, side: D });
  // Reflejo de las líneas de proyectores en el plástico moldeado. Toma la
  // potencia de las propias luminarias y conserva la oclusión de cada fila.
  seatM.onBeforeCompile = shader => {
    shader.uniforms.uFocosGrada = { value: out.flood.color };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uFocosGrada;')
      .replace('#include <opaque_fragment>', `
        vec3 ojo = normalize(vViewPosition);
        vec3 asiento = cameraPosition - (vec4(vViewPosition,0.) * viewMatrix).xyz;
        vec3 rayo = (vec4(reflect(-ojo,normal),0.) * viewMatrix).xyz;
        vec2 punto = asiento.xz + rayo.xz * (45.8-asiento.y) / max(.06,rayo.y);
        vec2 borde = abs(punto) - vec2(55.25,37.4);
        float barra = 1. - smoothstep(0., 10., abs(max(borde.x,borde.y)));
        float luz = barra * smoothstep(.01,.24,rayo.y);
        outgoingLight += uFocosGrada * luz * (.009 + .027 * diffuseColor.b);
        #include <opaque_fragment>
      `);
  };
  const blue = new THREE.Color('#174790'), mm = new THREE.Matrix4(), sect = Array.from({ length: 8 }, () => []), ppl = Array.from({ length: 8 }, () => []);
  const step = low ? .62 : .52; out.seatStep = step; let total = 0; out.seats = [];
  TIERS.forEach((t, i) => { for (let k = 0; k < t.n; k++) { const y = t.y + k * t.r, ao = shade(i, k); let n = 0;
    G.walk(t.d + k * t.t + .52, step, (x, z, nx, nz, ais) => { if (ais || (!i && k > 14 && abs(x - 30) < 6.7 && z > 0)) return; total++; n++;
      const s = floor((Math.atan2(z, x) / TAU + 1) * 8 + .5) % 8, ry = Math.atan2(nx, nz);
      const luz = ao * (1 - .13 * i) * (.93 + .07 * cos(x * .21 + z * .17));
      sect[s].push([x, y, z, ry, luz]);
      const south = x > 52 && i < 3; const hueco_ = !i && z > 0 && (abs(x - 35.4) < 1.5 || abs(x - 23.6) < 1.5) && nz > .9; if (!hueco_ && rnd() < (south ? .985 : .93)) ppl[s].push([x - nx * .06, y, z - nz * .06, ry + rnd(-.22, .22), south ? .88 : .26, luz, rnd(.92, 1.075)]); }); } });
  out.total = total;
  const vP = new THREE.Vector3(); for (const L of sect) { const M = new THREE.InstancedMesh(seatG, seatM, L.length), c = new THREE.Color(), qq = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), o1 = new THREE.Vector3(1, 1, 1); L.forEach((p, i) => { qq.setFromAxisAngle(Y, p[3]); M.setMatrixAt(i, mm.compose(vP.set(p[0], p[1], p[2]), qq, o1)); M.setColorAt(i, c.copy(blue).multiplyScalar(p[4] * rnd(.9, 1.08))); }); M.computeBoundingSphere(); M.receiveShadow = true; inside.add(M); CB.push(M); }
  out.crowd = []; let AP = [], zero = new THREE.Matrix4().makeScale(0, 0, 0);
  // Publico: sprites fotografiados de los cuerpos 3D; los mas cercanos a la camara pasan a cuerpos animados
  out.poblar = Q => { for (const L of ppl) { for (let i = L.length - 1; i > 0; i--) { const j = floor(rnd(i + 1));[L[i], L[j]] = [L[j], L[i]]; } if (low) L.length = floor(L.length * .9); const M = Q.sprites(L.length); M.count = L.length; const a = M.geometry.attributes; M.userData.P = L.map((p, i) => { const pie = rnd() < (p[4] > .8 ? .46 : .055), o = { x: p[0], y: p[1], z: p[2], ry: p[3], s: p[6], look: Q.look(p[4], p[0], p[2], p[1]), sh: .11 + .85 * p[5], ph: rnd(400), rate: rnd(.85, 1.15), pose: pie ? 4 : rnd() < .5 ? 0 : 1, M, i }; o.clip = pie ? pick(['parado', 'aplaude2', 'mira']) : pick(['sent', 'sent2', 'sent3']); a.aS.setXYZW(i, o.look, o.ry, o.pose, o.sh); a.aT.setXY(i, rnd(), rnd(.8, 1.2)); M.setMatrixAt(i, mm.compose(vP.set(o.x, o.y, o.z), new THREE.Quaternion(), new THREE.Vector3(o.s, o.s, o.s))); return o; }); M.userData.full = L.length; inside.add(M); out.crowd.push(M); } out.Q = Q; };
  // Los espectadores 3D más próximos sustituyen a sus imágenes en la grada.
  // El mismo grupo de mallas se reutiliza para quienes pasan por la rampa.
  // Tiempo desde el inicio de la ola y sector de origen, en vueltas.
  const ola = out.ola = new THREE.Vector2(-1, 0);
  const id = new THREE.Quaternion(), sv = new THREE.Vector3();
  const vista = new THREE.Frustum(), proyeccion = new THREE.Matrix4();
  const cuerpo = new THREE.Sphere(new THREE.Vector3(), 1.15);
  let visitantes;
  out.cerca = (p, cel, tunel, camara) => {
    const Q = out.Q;
    for (const o of AP) {
      o.M.setMatrixAt(o.i, mm.compose(vP.set(o.x,o.y,o.z),id,sv.setScalar(o.s)));
      o.M.instanceMatrix.needsUpdate = true;
    }
    AP.length = 0;
    Q.begin();
    if (tunel) {
      visitantes ??= Array.from({length: 6}, (_, i) => ({
        look: (i * 7 + 1) % Q.seg, ph: 19*i, s: .94 + .019*i,
        rate: .82, clip: i%2 ? 'anda' : 'anda2', ry: i%2 ? 0 : PI
      }));
      visitantes.forEach((v,i) => {
        const d = (out.time.value * 1.15 + i*5.2) % 31.2;
        v.x = 30 + (i%2 ? -.96 : .96);
        v.z = i%2 ? 87-d : 55.8+d;
        v.y = out.tunnelY(v.z) + .015;
        const dist = Math.hypot(v.x-p.x,v.z-p.z);
        if (dist > .65) Q.body(v,dist);
      });
    } else {
      const cercanos = [], D = Q.dist[2] * .55;
      // Priorizar los cuerpos que entran en la imagen. Se conserva un
      // margen alrededor de cada espectador para los giros de cámara.
      if (camara) vista.setFromProjectionMatrix(proyeccion.multiplyMatrices(
        camara.projectionMatrix, camara.matrixWorldInverse));
      for (const M of out.crowd) for (const o of M.userData.P) {
        const dy = o.y - p.y;
        if (abs(dy) > 14) continue;
        const dx = o.x - p.x, dz = o.z - p.z, d = dx*dx + dz*dz + dy*dy;
        if (d < D*D) {
          cuerpo.center.set(o.x, o.y + .8, o.z);
          o.d = d;
          o.prioridad = camara && !vista.intersectsSphere(cuerpo) ? d * 6 : d;
          cercanos.push(o);
        }
      }
      cercanos.sort((a,b) => a.prioridad-b.prioridad);
      for (const o of cercanos) {
        const reserva = out.reserva;
        const oculto = o.d < .16 ||
          (reserva && abs(o.y-reserva.y) < .15 && Math.hypot(o.x-reserva.x,o.z-reserva.z) < .31);
        const clip = o.clip;
        const fase = ola.x < 0 ? -1 : ola.x - 12 * ((Math.atan2(o.z, o.x)/TAU - ola.y + 1) % 1) - o.y*.005;
        if (fase > .1 && fase < 1.65) o.clip = 'anima2';
        else if (cel > .5 && (o.i*7)%10 < cel*9) o.clip = ['anima','anima2','aplaude','anima4'][o.i%4];
        if (oculto || Q.body(o,Math.sqrt(o.d)*1.5)) {
          AP.push(o);
          o.M.setMatrixAt(o.i,zero);
          o.M.instanceMatrix.needsUpdate = true;
        }
        o.clip = clip;
      }
    }
    Q.end();
  };
  // Palcos, bandas LED y barandillas. Las coordenadas de la imagen siguen
  // la longitud de arco para mantener el tamaño del texto en las esquinas.
  function uvAnillo(d, repeticiones) {
    const distancias = [0];
    for (let i = 0; i < NL; i++) {
      const a = G.ringAt(i, d, 0), b = G.ringAt(i + 1, d, 0);
      distancias.push(distancias[i] + Math.hypot(a[0] - b[0], a[2] - b[2]));
    }
    return (u, v) => [distancias[Math.round(u * NL)] * repeticiones / distancias[NL], v];
  }
  const vip = out.vip = cristaleras(out.door);
  const palcos = [[15.1, 8.95, 10.3], [26.2, 19.82, 21.7], [35.3, 31.74, 33.7]];
  add(grids(palcos.map(([d, a, b]) => ({
    nu: NL, nv: 1, f: (u, v) => G.ringAt(Math.round(u * NL), d, lerp(a, b, v)),
    uv: uvAnillo(d, Math.round(5 + d * .1))
  }))), vip, inside, false);
  const ledT = tex(2048, 64, (g, w, h) => {
    const azul = g.createLinearGradient(0, 0, 0, h);
    azul.addColorStop(0, '#123dad');
    azul.addColorStop(1, '#061557');
    g.fillStyle = azul; g.fillRect(0, 0, w, h);
    g.font = '700 43px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 4; i++) {
      const x = i * 512;
      g.fillStyle = '#f9fbff';
      g.fillText(i % 2 ? 'MADRID' : 'BERNABÉU', x + 183, 34);
      for (let j = 0; j < 5; j++) {
        g.fillStyle = ['#224ba2', '#306bdb', '#5a98ff', '#88bdff', '#c4e0ff'][j];
        const a = x + 384 + j * 17;
        g.beginPath(); g.moveTo(a, 49); g.lineTo(a + 24, 15);
        g.lineTo(a + 34, 15); g.lineTo(a + 10, 49); g.fill();
      }
    }
    g.fillStyle = '#01042d80';
    for (let i = 0; i < 32; i++) g.fillRect(i * 64, 0, 1, h);
  });
  const led = out.led = new THREE.MeshBasicMaterial({ map: ledT, side: D });
  const fas = is => grids(is.map(i => ({
    nu: NL, nv: 1,
    f: (u, v) => G.ringAt(Math.round(u * NL), TIERS[i].d - .3, TIERS[i].y - .8 + v * 1.2),
    uv: uvAnillo(TIERS[i].d - .3, 11)
  })));
  add(fas([1]), led, inside, false);
  const frente = tex(256, 64, (g, w, h) => {
    const aluminio = g.createLinearGradient(0, 0, 0, h);
    aluminio.addColorStop(0, '#dfe2e6');
    aluminio.addColorStop(.09, '#ffffff');
    aluminio.addColorStop(.77, '#b8c2ce');
    aluminio.addColorStop(.93, '#818899');
    aluminio.addColorStop(1, '#474e59');
    g.fillStyle = aluminio; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5f6676'; g.fillRect(0, 0, 2, h);
  });
  frente.repeat.x = 11;
  add(fas([2, 3]), inMat({ map: frente, metalness: .34, roughness: .47, side: D }), inside);
  const postes = [];
  for (const t of TIERS) {
    const y = t.y + (t.d ? .4 : .85);
    for (let k = 0; k < NL; k++) {
      const a = G.ringAt(k, t.d + .06, y + .7), b = G.ringAt(k + 1, t.d + .06, y + .7);
      postes.push(tubo(a, b));
      const n = Math.ceil(Math.hypot(a[0] - b[0], a[2] - b[2]) / 3.2);
      for (let j = 0; j < n; j++) postes.push(box(.056, .73, .056, lerp(a[0], b[0], j/n), y + .34, lerp(a[2], b[2], j/n)));
    }
  }
  add(merge(postes), inMat({ color: '#a1acb6', roughness: .29, metalness: .74 }), inside, false);
  const rail = []; TIERS.forEach(t => rail.push({ nu: NL, nv: 1, f: (u, v) => G.ringAt(Math.round(u * NL), t.d + .06, t.y + (t.d ? .4 : .85) + v * .7) }));
  add(grids(rail), new THREE.MeshPhysicalMaterial({ color: '#dfe9f0', transparent: true, opacity: .16, roughness: .05, side: D, depthWrite: false }), inside, false, false);

  // Boca de entrada: pasillo en rampa desde la Castellana hasta lo alto de la grada baja
  const tz0 = 86, tz1 = 57.75, ty = z => lerp(0, 8.25, G.smooth(tz0 - 3, tz1 + 2, z)), tW = 2.1;
  out.tunnel = tunel(add, tz0, tz1, tW, ty);
  { let t0 = -PI / 2; while (G.base(t0, 0, 0)[0] < 30 && t0 < 0) t0 += .001; const z = G.base(t0, 0, 0)[2] + .12, d = Math.max(.6, z - tz0); out.doorZ = z; add(merge([box(.34, 3.1, d + .5, 30 - tW - .17, 1.55, z - d / 2 + .2), box(.34, 3.1, d + .5, 30 + tW + .17, 1.55, z - d / 2 + .2), box(tW * 2 + .68, .36, d + .7, 30, 2.98, z - d / 2 + .3)]), Std({ color: '#c9ccce', roughness: .35, metalness: .75 }), S); add(merge([box(tW * 2, .07, .1, 30, 2.77, z + .4), box(.06, 2.7, .08, 30 - tW + .02, 1.4, z + .4), box(.06, 2.7, .08, 30 + tW - .02, 1.4, z + .4)]), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.3, 2.6) }), S, false);
    // Tornos
    const tr = []; for (const x of [28.6, 29.55, 30.45, 31.4]) tr.push(box(.2, .98, 1.1, x, .49, tz0 - .9)); add(merge(tr), Std({ color: '#9ba0a4', roughness: .3, metalness: .85 }), S); }
  out.tunnelY = ty;

  // ---- Videomarcador
  let partidoActivo;
  const pantalla = marcador(FONT);
  out.score = (minutos, segundos, local = 0, visitante = 0) =>
    pantalla.actualizar(minutos, segundos, local, visitante, partidoActivo);
  out.video = halo(add, inside, inMat, pantalla);
  out.score(67, 24);
  out.flood = proyectores(add, inside, inMat);

  // ---- Campo, repartido en seis bandejas que se guardan bajo el lateral oeste
  const grass = cesped(low);
  const campoMontado = { value: 1 };
  const turf = out.turf = inMat({ map: grass, color: '#dceadf', roughness: .84, envMapIntensity: 1 });
  turf.onBeforeCompile = s => {
    s.uniforms.uFocosCampo = { value: out.flood.color };
    s.uniforms.uCampoMontado = campoMontado;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLp; uniform vec3 uFocosCampo; uniform float uCampoMontado;
      float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec2 p = vLp.xz;
      float detalle = 1. - smoothstep(.009, .055, length(fwidth(p)));
      float grano = n2(p * vec2(38., 90.))*.6 + n2(p * vec2(120., 60.))*.4;
      float tono = n2(p * .31) * .64 + n2(p * vec2(2.4, .45)) * .36 - .5;
      // El brillo del corte depende del lado desde el que se mira.
      float lado = normalize(cameraPosition - vLp).z;
      float corte = abs(p.x) < 19.5 ? p.x / 6.5 : sign(p.x) * (3. + (abs(p.x)-19.5)/5.5);
      float franja = (1. - mod(floor(corte), 2.) * 2.) * (1.-step(52.5,abs(p.x))) * (1.-step(34.,abs(p.y)));
      float verde = smoothstep(.015,.09, diffuseColor.g - diffuseColor.r);
      diffuseColor.rgb *= 1. + verde * (franja * (.18 * lado - .15) + tono * vec3(.54,.32,.38));
      diffuseColor.rgb *= 1. + detalle * .8 * (grano - .5);
      // Menor irradiancia en los extremos del haz y el perímetro. La
      // penumbra del bastidor de la red sigue la posición de cada portería.
      vec2 q = abs(p);
      float art = smoothstep(.7, 7., uFocosCampo.r);
      vec2 limite = smoothstep(vec2(31.,18.),vec2(57.,39.),q);
      float exterior = max(limite.x,limite.y);
      float anillo = max(smoothstep(52.,57.,q.x),smoothstep(33.,39.,q.y));
      diffuseColor.rgb *= 1. + art * (.053 - .15*exterior) - .18*anillo;
      float marco = length(vec2(q.x-clamp(q.x,52.44,54.72),q.y-3.72));
      float red = length(vec2(q.x-54.72,max(q.y-3.72,0.)));
      diffuseColor.rgb *= 1. - .34*uCampoMontado*(1.-smoothstep(.01,.28,min(marco,red)));
      float zocalo = min(57.8-q.x,39.6+p.y);
      diffuseColor.rgb += vec3(.001,.003,.022) * art * uCampoMontado * (1.-smoothstep(.8,3.8,zocalo));`); };
  const side = inMat({ color: '#8b8f93', roughness: .6, metalness: .4 }); out.trays = [];
  const n = 6, wz = 76.5 / n;
  for (let k = 0; k < n; k++) { const g = new THREE.Group(), z0 = -38.25 + (n - 1 - k) * wz; // la 0 es la mas cercana a la Castellana
    const top = new THREE.PlaneGeometry(113.5, wz, 1, 1).rotateX(-PI / 2), uv = top.attributes.uv; for (let i = 0; i < 4; i++) uv.setY(i, 1 - (z0 + wz * (1 - uv.getY(i)) + 38.25) / 76.5);
    const pos = top.attributes.position; for (let i = 0; i < 4; i++) pos.setZ(i, pos.getZ(i) + z0 + wz / 2);
    const a = add(top, turf, g, false); a.position.y = .02; const b = add(merge([box(113.5, .9, wz - .02, 0, -.46, z0 + wz / 2), ...[-1, 1].map(s => box(113.4, .5, .3, 0, -1.1, z0 + wz / 2 + s * 4))]), side, g, true); inside.add(g); out.trays.push(g); }
  out.setPitch = p => { // p: 0 colocado, 1 guardado. Cada bandeja avanza hasta el foso y baja a su nivel
    out.trays.forEach((g, k) => { const a = k / 7.2, u = clamp((p - a) / (1.9 / 7.2)), mv = G.smooth(0, .5, u), dn = G.smooth(.45, 1, u); g.position.z = k * wz * mv; g.position.y = -(29 - k * 4.4) * dn - .35 * G.smooth(0, .08, u) * (1 - dn); });
    out.gear.visible = p < .001;
    campoMontado.value = out.gear.visible ? 1 : 0;
    out.blades && (out.blades.visible = out.blades.visible && p < .001); };
  // Losa bajo el cesped, con el foso abierto
  const slabT = tex(512, 512, (g, w, h) => { g.fillStyle = '#8d8c88'; g.fillRect(0, 0, w, h); G.speckle(g, w, h, 20000, .14); g.strokeStyle = 'rgba(40,40,40,.35)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.strokeRect(i * 128, 0, 128, 512); g.strokeRect(0, i * 128, 512, 128); } }); slabT.repeat.set(10, 6);
  const slab = inMat({ map: slabT, roughness: .8 }), zp = 38.25 - wz;
  const s1 = new THREE.PlaneGeometry(113.5, 76.5 - wz).rotateX(-PI / 2).translate(0, -1.6, -wz / 2); add(s1, slab, inside, false);
  const pit = inMat({ color: '#77787a', roughness: .9, side: D, envMapIntensity: .5 });
  add(merge([box(113.5, 32, .3, 0, -17.6, zp - .16), box(113.5, 32, .3, 0, -16, 38.42), box(.3, 32, wz, -56.9, -16, zp + wz / 2), box(.3, 32, wz, 56.9, -16, zp + wz / 2), box(113.5, .3, wz, 0, -32, zp + wz / 2), box(113.5, 1.6, .2, 0, -.8, -38.35), box(.2, 1.6, 76.5, 56.85, -.8, 0), box(.2, 1.6, 76.5, -56.85, -.8, 0)]), pit, inside, false);
  const pl = []; for (let l = 0; l < 6; l++) for (let i = 0; i < 18; i++) pl.push(box(4, .18, .1, -52 + i * 6.1, -3.4 - l * 4.9, zp + .05)); add(merge(pl), out.pitLight = new THREE.MeshBasicMaterial({ color: '#dff0ff' }), inside, false);
  // Banda perimetral, vallas, banquillos
  const bn = new THREE.Shape(); const rr = (p, w, h, r) => { p.moveTo(-w + r, -h); p.lineTo(w - r, -h); p.absarc(w - r, -h + r, r, -PI / 2, 0); p.lineTo(w, h - r); p.absarc(w - r, h - r, r, 0, PI / 2); p.lineTo(-w + r, h); p.absarc(-w + r, h - r, r, PI / 2, PI); p.lineTo(-w, -h + r); p.absarc(-w + r, -h + r, r, PI, PI * 1.5); }; rr(bn, 60.6, 42.6, 7); const ho = new THREE.Path(); rr(ho, 56.75, 38.25, .01); bn.holes.push(ho);
  const perimetro = inMat({ color: '#2c5226', roughness: .95 });
  perimetro.onBeforeCompile = shader => {
    shader.uniforms.uFocosLinea = { value: out.flood.color };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uFocosLinea;')
      .replace('#include <opaque_fragment>', `
        vec3 suelo = cameraPosition - (vec4(vViewPosition,0.) * viewMatrix).xyz;
        // Distancia a cada tramo real de valla publicitaria.
        vec2 lateral = vec2(abs(suelo.x) - 57.8, max(abs(suelo.z) - 33.,0.));
        vec2 fondo = vec2(max(abs(suelo.x) - 51.,0.), suelo.z + 39.6);
        float canto = min(length(lateral), length(fondo));
        float luzLed = smoothstep(.7,7.,uFocosLinea.r);
        outgoingLight *= .45 + .55*smoothstep(0., .72, canto);
        float frente = max(step(abs(suelo.x),57.8)*step(abs(suelo.z),33.),step(-39.6,suelo.z)*step(abs(suelo.x),51.));
        outgoingLight += vec3(.004,.012,.042)*frente*luzLed*(1.-smoothstep(.1,2.4,canto));
        #include <opaque_fragment>
      `);
  };
  add(new THREE.ShapeGeometry(bn, 12).rotateX(-PI / 2), perimetro, inside, false);
  const gear = out.gear = new THREE.Group(); inside.add(gear);
  const sombras = sombrasDePartido(gear, out.flood);
  out.partido = partido => { partidoActivo = partido; sombras(partido); };
  const adT = ledT.clone(); adT.repeat.set(1, 1); const ad = out.ads = new THREE.MeshBasicMaterial({ map: adT, side: D }), pn = (x0, z0, x1, z1, y0, h, r) => ({ nu: 1, nv: 1, f: (u, v) => [lerp(x0, x1, u), y0 + v * h, lerp(z0, z1, u)], uv: (u, v) => [u * r, v] });
  add(grids([pn(57.8, -33, 57.8, 33, .05, 1, 2), pn(-57.8, 33, -57.8, -33, .05, 1, 2), pn(-51, -39.6, 51, -39.6, .05, 1, 3)]), ad, inside, false);
  add(merge([box(.4, 1.02, 66, 58.05, .52, 0), box(.4, 1.02, 66, -58.05, .52, 0), box(102, 1.02, .4, 0, .52, -39.85)]), inMat({ color: '#22252a' }), inside);
  const bench = [], cap = [], marco = [];
  for (const sx of [-1, 1]) {
    const X = u => sx * (8.8 + u * 10.6);
    for (let i = 0; i < 14; i++) {
      const x = X((i + .5) / 14);
      bench.push(box(.61, .14, .56, x, .5, 41.15),
        new THREE.BoxGeometry(.61, .77, .12).rotateX(.17).translate(x, .92, 41.45),
        box(.39, .25, .16, x, 1.37, 41.53));
      marco.push(box(.3, .46, .38, x, .23, 41.23));
      for (const side of [-1, 1]) marco.push(box(.065, .27, .44, x + side * .3, .645, 41.2));
    }
    const toldo = (u, v) => [X(u), .04 + 1.5 * min(1, v * 2.2) + .75 * sin(clamp(v * 1.7 - .7) * PI / 2), 42 - 2.1 * G.smooth(.5, 1, v)];
    cap.push({ nu: 1, nv: 12, f: toldo });
    for (let k = 0; k <= 4; k++) for (let j = 0; j < 12; j++) {
      marco.push(beam(toldo(k / 4, j / 12), toldo(k / 4, (j + 1) / 12), .052));
    }
    marco.push(beam(toldo(0, 1), toldo(1, 1), .11), box(10.6, .22, .1, X(.5), 2.16, 39.9));
  }
  add(merge(bench), inMat({ color: '#19356c', roughness: .48 }), gear);
  add(merge(marco), inMat({ color: '#232939', roughness: .43, metalness: .4 }), gear);
  add(grids(cap), inMat({ color: '#859ab1', transparent: true, opacity: .31, roughness: .13, side: D, depthWrite: false }), gear, false);

  // Porterías. La cara inferior del larguero queda a 2,44 m de la hierba
  // y entre las caras interiores de los postes quedan 7,32 m.
  const po = [], nt = [], tensores = [], banderas = [];
  for (const s of [-1, 1]) {
    const X = d => s * (52.44 + d);
    for (const z of [-3.72, 3.72]) {
      po.push(new THREE.CylinderGeometry(.06, .06, 2.5, 16).translate(X(0), 1.27, z),
        beam([X(0), .044, z], [X(2.28), .044, z], .043));
      tensores.push(beam([X(3.2), .02, z], [X(3.2), 2.72, z], .045),
        beam([X(3.2), 2.72, z], [X(1.95), 2.49, z], .012));
      nt.push({ nu: 8, nv: 10, f: (u, v) =>
        [X(u * (2.28 - .33 * v)), .02 + v * (2.5 - u * .03), z * (1 + .02 * sin(PI * v) * sin(PI * u))],
        uv: (u, v) => [u * 2.25, v * 2.5] });
    }
    po.push(new THREE.CylinderGeometry(.06, .06, 7.56, 16).rotateX(PI / 2).translate(X(0), 2.52, 0),
      beam([X(2.28), .044, -3.72], [X(2.28), .044, 3.72], .043));
    nt.push({ nu: 24, nv: 10, f: (u, v) =>
      [X(2.28 - .33 * v + .09 * sin(PI * v) * sin(PI * u)), .02 + v * (2.47 - .13 * sin(PI * u)), (u - .5) * 7.44],
      uv: (u, v) => [u * 7.5, v * 2.5] },
      { nu: 24, nv: 8, f: (u, v) =>
        [X(1.95 * v), 2.52 - v * (.03 + .13 * sin(PI * u)) - .06 * sin(PI * v) * sin(PI * u), (u - .5) * 7.44],
        uv: (u, v) => [u * 7.5, v * 2] });
    for (const z of [-33.94, 33.94]) {
      po.push(new THREE.CylinderGeometry(.019, .025, 1.55, 8).translate(X(0), .795, z));
      banderas.push({ nu: 10, nv: 4, f: (u, v) => [X(.45 * u), 1.57 - .31 * v - .11 * u * u, z + .04 * u * sin(9 * u + v)] });
    }
  }
  add(merge(po), inMat({ color: '#fafbff', roughness: .34 }), gear);
  add(merge(tensores), inMat({ color: '#273048', metalness: .45, roughness: .48 }), gear);
  // El mipmap preserva la transparencia de las mallas lejanas. Las líneas
  // de WebGL ocupaban un píxel completo aun desde la grada más alta.
  const malla = tex(512, 512, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#fff';
    for (let i = 0; i < 8; i++) {
      g.fillRect(i * 64, 0, 2.5, 512); g.fillRect(0, i * 64, 512, 2.5);
    }
  }, { data: true });
  const red = new THREE.MeshBasicMaterial({ alphaMap: malla, side: D, transparent: true, depthWrite: false });
  red.forceSinglePass = true;
  add(grids(nt), red, gear, false, false);
  const tela = inMat({ color: '#fc6134', roughness: .86, side: D });
  tela.onBeforeCompile = shader => {
    shader.uniforms.uViento = out.time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uViento;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.z += .074 * uv.x * sin(uv.x * 6. - uViento * 5. + position.z);
        transformed.y += .035 * uv.x * sin(uv.x * 4. - uViento * 3. + position.x);`);
  };
  add(grids(banderas), tela, gear, false);

  // Hierba cercana a la camara
  if (!low) {
    // Tallos de unos 25 mm. Cada hoja acaba en punta y ocupa un único
    // triángulo. La parcela sigue a la cámara sin deslizarse por el suelo.
    const ig = new THREE.InstancedBufferGeometry();
    ig.setAttribute('position', new THREE.Float32BufferAttribute([-.004, 0, 0, .004, 0, 0, .003, .025, .009], 3));
    ig.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    const N = 90000, A = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      A[4 * i] = rnd(10); A[4 * i + 1] = rnd(10);
      A[4 * i + 2] = rnd(TAU); A[4 * i + 3] = rnd(.82, 1.18);
    }
    ig.setAttribute('aG', new THREE.InstancedBufferAttribute(A, 4));
    ig.instanceCount = N;
    const bm = inMat({ color: '#6da23f', roughness: .9, side: D }); out.bladeCam = { value: new THREE.Vector2() };
    bm.onBeforeCompile = s => { s.uniforms.uC = out.bladeCam; s.uniforms.map2 = { value: grass };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aG; uniform vec2 uC; varying vec2 vGr; varying float vH;').replace('#include <begin_vertex>', `
        vec2 g=mod(aG.xy-uC,10.)-5.; vec2 w=uC+g; float cs=cos(aG.z),sn=sin(aG.z), fd=1.-smoothstep(3.75,5.,length(g));
        vec3 transformed=vec3(position.x*cs+position.z*sn, position.y*aG.w, position.z*cs-position.x*sn)*fd+vec3(w.x,.02,w.y); vGr=vec2((w.x+56.75)/113.5,1.-(w.y+38.25)/76.5); vH=position.y/.025;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGr; varying float vH; uniform sampler2D map2;').replace('#include <map_fragment>', 'if(vGr.x<0.||vGr.x>1.||vGr.y<0.||vGr.y>1.) discard; diffuseColor.rgb=texture2D(map2,vGr).rgb*(.55+.85*vH);'); };
    const B = out.blades = new THREE.Mesh(ig, bm); B.frustumCulled = false; B.visible = false; B.receiveShadow = true; inside.add(B); }
  return out;
}
