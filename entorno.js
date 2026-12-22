// Barrio vectorial de OpenStreetMap. Las cotas disponibles y las estimaciones
// se distinguen en zona.json (ver herramientas/mapa/edificios.py).
import * as THREE from 'three';
import * as G from './geo.js';
import { locales } from './locales.js';
import { arbolado, completar, transporte } from './paseo.js';
const { sin, cos, PI, TAU, abs, floor, rnd, pick, lerp, clamp, grids, merge, tex, noiseTex } = G;
const D = THREE.DoubleSide, Std = o => new THREE.MeshStandardMaterial(o);

// Fachadas: imagen de color, relieve, brillo y luz nocturna (8 ventanas x 8 plantas)
export async function fachadas(low) {
  const loader = new THREE.TextureLoader();
  const t = async (name, color, size) => {
    const x = await loader.loadAsync(`barrio/${name}.webp`);
    if (low && x.image.width > size) {
      const k = document.createElement('canvas');
      k.width = size;
      k.height = x.image.height / x.image.width * size;
      k.getContext('2d').drawImage(x.image, 0, 0, k.width, k.height);
      x.image = k;
    }
    x.wrapS = x.wrapT = THREE.RepeatWrapping;
    x.anisotropy = 8;
    if (color) x.colorSpace = THREE.SRGBColorSpace;
    x.needsUpdate = true;
    return x;
  };
  const [f, baja] = await Promise.all([
    Promise.all([0, 1, 2, 3, 4].map(k => Promise.all([
      t(`f${k}`, true, 1024), t(`f${k}_e`, true, 1024),
      low ? null : t(`f${k}_n`, false), t(`f${k}_r`, false, 512)
    ]))),
    Promise.all([t('baja', true, 2048), t('baja_e', true, 1024)])
  ]);
  return { f, baja };
}

// ---- Suelo real: suelo.png guarda la distancia al borde de calzada (rojo) y de zona verde (verde)
import { alturaEdificio, facade, storefront, walls, railings, awning, roofMaterial, rooftop, planeTree, contact, distantCar, vehicleShade } from './barrio.js';
import { crowd, grounding } from './peatones.js';
export const GU = { uWet: { value: 0 }, uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefK: { value: 0 }, uTime: { value: 0 } };
function groundMat(map, low) {
  const slab = noiseTex('#aaa7a0', .32, 30000, (g, w, h) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '40,34,28' : '255,250,240'},${rnd(.10)})`; g.fillRect(i * w / 2, j * h / 4, w / 2, h / 4); g.strokeStyle = 'rgba(66,66,62,.32)'; g.lineWidth = 1.4; g.strokeRect(i * w / 2, j * h / 4, w / 2, h / 4); } for (let i = 0; i < 34; i++) { g.fillStyle = `rgba(35,30,26,${rnd(.22)})`; g.beginPath(); g.ellipse(rnd(w), rnd(h), rnd(2, 7), rnd(2, 5), 0, 0, 7); g.fill(); } }), pav = noiseTex('#a59d92', .16, 26000, (g, w, h) => { for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,250,240'},${rnd(.10)})`; g.fillRect(i * 32, j * 32, 32, 32); g.strokeStyle = 'rgba(50,44,38,.4)'; g.lineWidth = 1.2; g.strokeRect(i * 32, j * 32, 32, 32); } }), asp = noiseTex('#454648', .22, 60000), gra = noiseTex('#4f6b35', .26, 60000);
  const m = Std({ map: slab, roughness: .9 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, GU, { tS: { value: map }, tV: { value: pav }, tA: { value: asp }, tG: { value: gra } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform mat4 uRefM; varying vec4 vRf;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz; vRf=uRefM*vec4(vWp.x,-vWp.z,0.,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; varying vec4 vRf; uniform sampler2D tS,tV,tA,tG,uRef; uniform float uWet,uRefK,uTime; float gWe, gHeight, gRoughness;
      float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}`)
      .replace('#include <map_fragment>', `vec2 w=vWp.xz; vec4 d4=(texture2D(tS,vec2((750.-w.y)/1500.,1.-(w.x+750.)/1500.))*2.-1.)*6.; float dr=d4.r, dg=d4.g, aa=max(fwidth(dr),.02);
        if(abs(w.x)>735.||abs(w.y)>735.){dr=-6.;dg=-6.;}
        float ro=smoothstep(-aa,aa,dr), gr=smoothstep(-aa,aa,dg)*(1.-ro), cu=smoothstep(-.32-aa,-.32,dr)*(1.-ro), plaza=step(max(abs(w.x)-128.,abs(w.y)-137.),0.);
        // Losas de granito a matajunta de 1.20 x 0.60 m. El muestreo con
        // derivadas continuas evita franjas borrosas en los cambios de hilada.
        vec2 tile=w/vec2(1.2,.6);
        vec2 dxTile=dFdx(tile), dyTile=dFdy(tile);
        tile.x+=.5*mod(floor(tile.y),2.);
        vec2 cell=floor(tile), edge=(.5-abs(fract(tile)-.5))*vec2(1.2,.6);
        float px=max(.001,min(.1,length(fwidth(w))*.4));
        float nearTiles=1.-smoothstep(.03,.24,length(fwidth(w)));
        float joint=(1.-smoothstep(.002-px,.006+px,min(edge.x,edge.y)))*nearTiles;
        float strip=1.-smoothstep(.3-px,.3+px,abs(mod(w.y,7.2)-3.9));
        float stone=mix(.92,1.08,hh(cell))*nearTiles+1.-nearTiles;
        vec2 tileScale=vec2(.5,.25);
        vec3 slab=textureGrad(map,tile*tileScale,dxTile*tileScale,dyTile*tileScale).rgb;
        float grit=clamp((texture2D(tA,w*.87).g-.06)*5.,-.26,.32);
        slab*=stone*(1.+grit)*(1.-.39*joint);
        slab*=mix(vec3(1.),vec3(.66,.68,.71),strip);
        vec3 cP=mix(texture2D(tV,w*.32).rgb,slab,plaza);
        vec3 cA=texture2D(tA,w/5.6).rgb*(.84+.32*nn(w*.11)+grit);
        vec3 cG=texture2D(tG,w/6.).rgb*(.7+.6*nn(w*.35));
        // Rodadura y suciedad en el encuentro del asfalto con el bordillo.
        float track=abs(fract((w.y>137.?w.y-189.:w.x-126.)/3.3)-.5);
        cA*=.92+.08*smoothstep(.03,.15,abs(track-.24));
        vec3 c=mix(mix(cP*(.85+.29*nn(w*.06)),cG,gr),cA,ro);
        c=mix(c,vec3(.34,.335,.32)*(1.+grit),cu);
        c*=1.-.45*(1.-smoothstep(.0,.45,dr))*ro;
        float pu=smoothstep(.44,.72,nn(w*.16)*.65+nn(w*.7)*.35);
        float paving=plaza*(1.-ro)*(1.-gr);
        gWe=uWet*(1.-gr)*mix(.48,1.,pu)*(1.-.7*joint*paving);
        gHeight=(grit*.0035-.003*joint*paving-.009*ro)*(1.-.64*gWe);
        gRoughness=mix(.93,.71+.12*stone+.29*grit,paving);
        c*=mix(1.,.55,gWe);
        diffuseColor.rgb*=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(gRoughness,.19,gWe);')
      .replace('#include <normal_fragment_maps>', low ? '' : `
        // Relieve en metros, en el espacio de la cámara.
        vec3 dpX=dFdx(-vViewPosition), dpY=dFdy(-vViewPosition);
        vec3 uG=cross(dpY,normal), vG=cross(normal,dpX);
        float detG=dot(dpX,uG);
        if(abs(detG)>1e-10)
          normal=normalize(normal*abs(detG)-sign(detG)*(dFdx(gHeight)*uG+dFdy(gHeight)*vG));`)
      .replace('#include <opaque_fragment>', `if(uRefK>0.){ vec2 r=vRf.xy/vRf.w; vec2 j=(vec2(nn(vWp.xz*3.1),nn(vWp.xz*3.7+9.))-.5)*.02; vec3 q=vec3(0.); for(int i=0;i<7;i++){ float k=float(i)/6.-.5; q+=texture2D(uRef,r+j+vec2(sin(k*40.)*.0025,k*.055)).rgb; } q/=7.;
          float fr=.05+.95*pow(1.-clamp(dot(normalize(vViewPosition),normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)),0.,1.),4.); outgoingLight+=min(q,vec3(6.))*fr*gWe*uRefK; }
        #include <opaque_fragment>`); };
  return m;
}
// Estilos de Europa, Picasso y BBVA por identificador OSM, incluidas todas
// las partes de una misma torre. La posición ya no depende de un centro fijo.
const TOWER = { w11089756: 1, w11089668: 2, w11090048: 3 };

const fract = x => x - Math.floor(x);
export function city({ low, zone, ground, coche, fach }) {
  const S = new THREE.Group(), out = { group: S, win: [], cars: [], lamps: [] }, add = (g, m, c = true, r = true) => { const o = new THREE.Mesh(g, m); o.castShadow = c; o.receiveShadow = r; S.add(o); return o; };
  const mt = new THREE.Matrix4(), qt = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), cc = new THREE.Color(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const inst = (g, m, L, set, cast = true) => { const M = new THREE.InstancedMesh(g, m, L.length); L.forEach((p, i) => set(M, p, i)); M.castShadow = cast; M.receiveShadow = true; M.computeBoundingSphere(); S.add(M); return M; };
  const put = (M, i, x, y, z, a = 0, s = 1) => M.setMatrixAt(i, mt.compose(v.set(x, y, z), qt.setFromAxisAngle(Y, a), new THREE.Vector3(s, s, s)));
  const gs = new THREE.Shape([[-3000, -3000], [3000, -3000], [3000, 3000], [-3000, 3000]].map(p => new THREE.Vector2(...p))); gs.holes.push(new THREE.Path([[-60.4, -42.4], [60.4, -42.4], [60.4, 42.4], [-60.4, 42.4]].map(p => new THREE.Vector2(...p))));
  out.ground = add(new THREE.ShapeGeometry(gs).rotateX(-PI / 2), groundMat(ground, low), false);

  out.torres = [];
  // ---- Edificios. Reconocer las medianeras para no duplicar superficies
  // ni generar balcones que atraviesen otros edificios.
  const shared = new Map(), party = [];
  for (const e of zone.e) {
    const height = alturaEdificio(e);
    for (const loop of [e[0], ...e[1]]) loop.forEach((a, i) => {
      shared.set(a + '/' + loop[(i + 1) % loop.length], height);
    });
  }
  const F = fach.f.map(facade), W = F.map(() => []), shop = [], roofs = [], parap = [], rims = [];
  const bal = [], toldo = [], guards = [], sills = [], ribs = [];
  const shopM = storefront(fach.baja);
  // Mismas plantas y patios en todos los dispositivos, hasta el límite del
  // mapa. En la distancia solo se omiten balcones, petos y escaparates.
  zone.e.forEach(e => {
    const [P, H, fl, , , [x, z], meta] = e;
    const key = meta.parent || meta.osm, tower = TOWER[key] || 0;
    const id = Number(key.slice(1)) % 997;
    const height = alturaEdificio(e);
    if (height >= 70) out.torres.push([x, z, height]);
    const office = tower || key === 'w140382265' || ['office', 'commercial', 'government'].includes(meta.use) || ['glass', 'mirror'].includes(meta.material);
    const k = office ? 4 : meta.material === 'concrete' ? 2 : meta.material === 'stone' ? 3 : [0, 1, 2, 3, 0, 1][id % 6];
    const far = Math.hypot(x, z) > 380;
    const hall = meta.use === 'church' || meta.use === 'tower';
    const start = far || hall || fl === 1 || ['school', 'hospital', 'public', 'university'].includes(meta.use) ? 0 : 4.2;
    const floors = fl - (start ? 1 : 0), step = (height - start) / floors;
    const row = id % 8;
    let run = floor(id / 8) % 8;
    for (const loop of [P, ...H]) loop.forEach((a, i) => {
      const b = loop[(i + 1) % loop.length], dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < .01) return;
      const neighbor = shared.get(b + '/' + a) || 0;
      if (neighbor >= height) return;
      if (hall || (!office && (neighbor || len < 1.15))) {
        party.push({
          nu: 1, nv: 1, f: (u, t) => [a[0] + dx * u, lerp(neighbor, height, t), a[1] + dz * u],
          c: (u, t) => .58 + .42 * t
        });
        return;
      }
      // Guardar el primer vano al crear el paño. walls evalúa las funciones
      // más tarde, cuando run ya ha recorrido el perímetro entero.
      const bayWidth = [3.7, 3.35, 3.95, 3.55][id % 4];
      const n = Math.max(1, Math.round(len / bayWidth)), first = run;
      const angle = -Math.atan2(dz, dx), cx = a[0] + dx / 2, cz = a[1] + dz / 2;
      const nx = -dz / len, nz = dx / len, bay = len / n;
      const distance = Math.hypot(cx, cz), base = Math.max(start, neighbor);
      const near = distance < (low ? 212 : 280);
      const detail = k !== 4 && len > 2.4 && loop === P && distance < (low ? 178 : 214)
        ? { n, floors, first, k, nx, nz } : null;
      run += n;
      W[k].push({
        id, height, tower, colour: meta.colour, detail,
        f: (u, t) => [a[0] + dx * u, lerp(base, height, t), a[1] + dz * u],
        uv: (u, t) => [(first + u * n) / 8, (row + floors - (1 - t) * (height - base) / step) / 8]
      });
      // Montantes y líneas de forjado apoyados en la modulación del vidrio.
      // Las bandas de una parte nunca atraviesan la cubierta de otra.
      if (tower === 2) {
        for (let j = 0; j < n * 2; j++) {
          const t = j / (n * 2);
          ribs.push([a[0] + dx * t, (height + base) / 2, a[1] + dz * t, angle,
            Math.min(.38, bay * .13), height - base, .38, '#ebebea']);
        }
      } else if (tower || (k === 4 && near && len > 3)) {
        for (let j = 1; j < floors; j++) {
          const y = start + step * j;
          if (y <= base + .2) continue;
          ribs.push([cx, y, cz, angle, len + .02, tower === 3 ? .46 : .23,
            tower === 3 ? .76 : .41, tower === 3 ? '#864b31' : meta.colour || '#bcb9ae']);
        }
      }
      if (far || neighbor) return;
      // Ajustar módulos completos a la longitud del frente, sin partir las
      // puertas en las esquinas. Los quiebros estrechos solo muestran piedra.
      const modules = Math.max(1, Math.round(len / 7.5));
      if (start) shop.push({
        nu: 1, nv: 1, f: (u, t) => [a[0] + dx * u, t * 4.2, a[1] + dz * u],
        uv: (u, t) => [(len < 3.6 ? .20 + u * .08 : first + u * modules) / 8, t]
      });
      if (start) parap.push(G.box(len, .28, .5, cx, 4.22, cz, angle));
      if (!start || loop !== P || len < 2.4 || k === 4) return;
      for (let c = 0; c < n; c++) {
        const tall = k === 2 || (first + c) % 2 === 0;
        const balcony = len > 8 && k !== 2 && tall && (c + id) % 3 && bay > 3;
        if (!near && !balcony) continue;
        const u = (c + .5) / n, px = a[0] + dx * u, pz = a[1] + dz * u;
        // Anchos y alturas de los huecos del atlas de herramientas/fachadas.
        const width = [1.65, 1.8, 1.2, 1.55][k] * bay / 3.7 * (tall ? 1 : 1.05) + .21;
        for (let f = 0; f < floors; f++) {
          const y = start + f * step;
          if (balcony) {
            const e = [px + nx * .57, y, pz + nz * .57, angle];
            bal.push(e);
            if (rnd() < .3) toldo.push(e);
          } else if (near) {
            const bottom = y + (tall ? .46 : 1.29) * step / 3.05;
            sills.push([px + nx * .10, bottom - .04, pz + nz * .10, angle, width]);
            if (k === 2) guards.push([px + nx * .10, bottom - .04, pz + nz * .10, angle, width]);
          }
        }
      }
    });
    rooftop(P, H, height, roofs, rims, meta, tower || Math.hypot(x, z) < (low ? 330 : 490), id);
  });
  F.forEach((m, i) => {
    if (W[i].length) add(walls(W[i]), m);
    out.win.push(m);
  });
  add(grids(shop), shopM);
  if (party.length) add(grids(party), Std({ color: '#b8a897', vertexColors: true, roughness: .94 }));
  out.shop = shopM;
  add(merge(roofs), roofMaterial(GU.uWet));
  add(grids(rims), Std({ color: '#cec5b4', vertexColors: true, roughness: .79, flatShading: true, side: D }));
  add(merge(parap), Std({ color: '#cbbfae', roughness: .9 }));
  inst(G.box(1, 1, 1), Std({ roughness: .47, metalness: .24 }), ribs, (M, p, i) => {
    const [x, y, z, angle, w, h, depth, color] = p;
    M.setMatrixAt(i, mt.makeRotationY(angle).scale(v.set(w, h, depth)).setPosition(x, y, z));
    M.setColorAt(i, cc.set(color));
  });
  const stone = Std({ color: '#d3cabc', roughness: .82 });
  inst(G.box(3, .16, 1.19), stone, bal, (M, p, i) => put(M, i, ...p));
  inst(G.box(1, .085, .26), stone, sills, (M, [x, y, z, angle, width], i) => {
    M.setMatrixAt(i, mt.makeRotationY(angle).scale(v.set(width, 1, 1)).setPosition(x, y, z));
  }, false);
  railings(inst, bal, guards);
  inst(...awning(), toldo, (M, p, i) => {
    put(M, i, ...p);
    M.setColorAt(i, cc.set(pick(['#466042', '#546c4d', '#a16b46', '#526d78'])));
  });
  const LO = locales({ zone, add, inst }); out.bares = LO.bares; out.rotulos = LO.rotulos; out.nums = LO.nums; out.interior = LO.uI; out.cruz = LO.cruz;
  // ---- Arboles
  const leaf = tex(256, 256, (g, w, h) => { for (let i = 0; i < 260; i++) { const a = rnd(TAU), r = (102 + 13 * cos(a * 5 + .4)) * Math.sqrt(rnd()), x = w / 2 + cos(a) * r, y = h / 2 + sin(a) * r, l = rnd(83, 163); g.save(); g.translate(x, y); g.rotate(rnd(TAU)); g.fillStyle = `rgb(${l * .74},${l},${l * .46})`; g.beginPath(); g.moveTo(-13, 0); g.lineTo(-5, -8); g.lineTo(2, -5); g.lineTo(13, 0); g.lineTo(3, 5); g.lineTo(-4, 9); g.closePath(); g.fill(); g.strokeStyle = 'rgba(20,30,8,.35)'; g.beginPath(); g.moveTo(-12, 0); g.lineTo(12, 0); g.stroke(); g.restore(); } }, { clamp: true });
  const crown = (cards, sc) => { const P = [], N = [], U = [], I = [], C = [], c0 = new THREE.Vector3(0, 7.4, 0), e = new THREE.Euler(); for (let k = 0; k < cards; k++) { const a = rnd(TAU), b = Math.acos(rnd(-1, 1)), r = Math.cbrt(rnd(.2, 1)), lump = 1 + .26 * sin(a * 3 + 1) * sin(b * 2.4), c = new THREE.Vector3(sin(b) * cos(a) * 3.4 * r * lump, cos(b) * 4 * r, sin(b) * sin(a) * 3.4 * r * lump).add(c0), s = rnd(1, 1.6) * sc; e.set(rnd(TAU), rnd(TAU), rnd(TAU)); const n = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x * s * .6, y * s * .6, 0).applyEuler(e).add(c); P.push(v.x, v.y, v.z);
        const shade = .4 + .44 * r + .31 * clamp((v.y - 3) / 8);
        C.push(shade, shade, shade);
        v.sub(c0).normalize(); N.push(v.x, v.y * .7 + .35, v.z); U.push((x + 1) / 2, (y + 1) / 2); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
  const lm = Std({ map: leaf, vertexColors: true, alphaTest: .32, side: D, roughness: .8 }); lm.onBeforeCompile = s => { s.uniforms.uTime = GU.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz+=sin(uTime*1.3+position.yx*2.1+instanceMatrix[3].xz)*.05;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); };
  const tree = planeTree(low);
  const T = arbolado(zone.t).map(p => [p[0], p[1], rnd(TAU), rnd(.72, 1.12), rnd(.72, 1.12), rnd() < .16]), nr = T.filter(p => Math.hypot(p[0], p[1]) < 235), fr = T.filter(p => { const d = Math.hypot(p[0], p[1]); return d >= 235 && d < (low ? 380 : 600); });
  const setT = (M, p, i) => put(M, i, p[0], 0, p[1], p[2], p[3]), setL = (M, p, i) => { setT(M, p, i); M.setColorAt(i, p[5] ? cc.setRGB(1.5 * p[4], 1.02 * p[4], .5) : cc.setRGB(p[4] * rnd(.9, 1.1), p[4], p[4] * .9)); };
  out.trees = [inst(crown(low ? 70 : 210, low ? 1.35 : 1), lm, nr, setL), inst(crown(low ? 22 : 40, 2), lm, fr, setL)]; out.trees.push(inst(tree.near, tree.material, nr, setT), inst(tree.trunk, tree.material, fr, setT, false));

  // ---- Farolas
  let L = []; for (let x = -540; x < 560; x += 27) L.push([x, 172.5], [x + 13, 206], [x + 6, 138.5]); for (let z = -170; z < 140; z += 25) L.push([119.5, z], [-120.5, z * .75 + 20]); for (let t = 0; t < 1; t += .11) L.push([lerp(-122, 74, t) - 9, lerp(-94, -195, t) + 5]); for (let x = -86; x < 100; x += 30) L.push([x, 134]);
  L = completar(L, 'luz');
  const sL = (M, p, i) => M.setMatrixAt(i, mt.makeRotationY(p[2] || 0).setPosition(p[0], 0, p[1])); inst(merge([new THREE.CylinderGeometry(.06, .11, 9, 9).translate(0, 4.5, 0), new THREE.CylinderGeometry(.16, .18, .9, 9).translate(0, .45, 0), G.box(1.5, .07, .08, 0, 9, 0)]), Std({ color: '#5a5e61', roughness: .45, metalness: .7 }), L, sL);
  out.bulb = new THREE.MeshBasicMaterial({ color: '#fff' }); inst(merge([G.box(.6, .08, .26, .7, 8.93, 0), G.box(.6, .08, .26, -.7, 8.93, 0)]), out.bulb, L, sL, false);
  const pool = tex(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,214,160,.9)'); q.addColorStop(.3, 'rgba(255,196,130,.42)'); q.addColorStop(1, 'rgba(255,180,110,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); }, { clamp: true });
  out.pool = new THREE.MeshBasicMaterial({ map: pool, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }); const pm = inst(new THREE.PlaneGeometry(25, 25).rotateX(-PI / 2).translate(0, .003, 0), out.pool, L, sL, false); pm.receiveShadow = false; pm.renderOrder = 2;

  // ---- Marcas viales y pasos de cebra
  const mk = [], dash = (a, b, off, n = 3, gap = 6) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; for (let q = 4; q < len - 4; q += n + gap) mk.push(G.box(n, .02, .13, a[0] + ux * q - uz * off, .025, a[1] + uz * q + ux * off, -Math.atan2(uz, ux))); };
  for (const o of [-11.2, -7.9, -4.6, 4.6, 7.9, 11.2]) dash([-640, 189], [640, 189], o); for (const o of [-.9, .9]) dash([-640, 189], [640, 189], o, 60, .01); dash([126, 140], [126, -180], 0); dash([-560, 226], [70, 226], 0); dash([-560, 144], [70, 144], 0); dash([-127, 140], [-127, -88], 0); dash([-122, -94], [70, -193], 0); dash([-540, -91], [-126, -94], 0);
  const zeb = (x, z, w, along) => { for (let q = -w / 2 + .5; q < w / 2; q += 1) mk.push(along ? G.box(.5, .02, 3.6, x + q, .028, z) : G.box(3.6, .02, .5, x, .028, z + q)); }; zeb(126, 60, 11, 1); zeb(126, -40, 11, 1); zeb(126, -120, 11, 1); zeb(-127, 60, 8, 1); zeb(-127, -60, 8, 1); zeb(-60, 144, 8, 0); zeb(30, 144, 8, 0); zeb(-140, 144, 8, 0); zeb(-30, 226, 8, 0);
  add(merge(mk), Std({ color: '#cfcdc6', roughness: .8 }), false);

  // ---- Coches, taxis y autobuses
  const pf = new THREE.Shape(); pf.moveTo(-2.15, .3); pf.lineTo(2.1, .3); pf.quadraticCurveTo(2.28, .5, 2.2, .76); pf.quadraticCurveTo(1.7, .94, 1.05, .98); pf.quadraticCurveTo(.4, 1.42, -.3, 1.45); pf.quadraticCurveTo(-1.25, 1.46, -1.8, 1.02); pf.quadraticCurveTo(-2.25, .97, -2.22, .6); pf.closePath();
  const wd = new THREE.Shape(); wd.moveTo(.95, .98); wd.quadraticCurveTo(.38, 1.37, -.3, 1.39); wd.quadraticCurveTo(-1.1, 1.4, -1.6, 1.03); wd.closePath(); const NI = g => g.index ? g.toNonIndexed() : g;
  const ex = (s, w, b) => NI(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -w / 2)), slant = (x0, y0, x1, y1, w) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, -w, x1, y1, -w * .86, x1, y1, w * .86, x0, y0, -w, x1, y1, w * .86, x0, y0, w], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2)); g.computeVertexNormals(); return g; };
  const wh4 = (a, b, r) => [[a, b], [a, -b], [-a, b], [-a, -b]].flatMap(([x, z]) => [new THREE.CylinderGeometry(r, r, .22, 18).rotateX(PI / 2).translate(x, r, z)]), rim4 = (a, b, r) => [[a, b], [a, -b], [-a, b], [-a, -b]].map(([x, z]) => new THREE.CylinderGeometry(r * .62, r * .62, .235, 12).rotateX(PI / 2).translate(x, r, z));
  const cp = ['#e6e7e9', '#e6e7e9', '#d6d8da', '#15171a', '#25292e', '#85898e', '#aeb2b6', '#6f1c1d', '#1c3050', '#efefed'], paths = [], P2 = (pts, off, sp, v0, o = {}) => { let len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); paths.push({ pts, len, tot: len.at(-1), off, sp, v: v0, ...o }); };
  const rev = p => [...p].reverse(), CS = [[-640, 189], [640, 189]], CE = [[126, 146], [126, -185]], RS = [[-127, 142], [-127, -92]], PD = [[-560, -91], [-122, -94], [74, -195]], LW = [[-600, 226], [66, 226]], LE = [[-600, 144], [66, 144]];
  for (const o of [2.9, 6.2, 9.5]) { P2(CS, o, 17, 12, { bus: o > 9 }); P2(rev(CS), o, 17, 12, { bus: o > 9 }); } P2(CE, 2.4, 22, 6, { bus: 1 }); P2(rev(CE), 2.4, 22, 6); P2(RS, 1.9, 24, 5); P2(PD, 2.2, 24, 6); P2(rev(PD), 2.2, 26, 6); for (const way of zone.habana) P2(way, 2.2, 22, 8); P2(LW, -1.6, 26, 6); P2(rev(LE), 1.6, 26, 6); for (const [p, o] of [[LW, -3.6], [LW, 3.6], [LE, 3.5], [RS, -3.6]]) P2(p, o, 6.6, 0);
  const cars = [], bus = []; paths.forEach(p => { for (let q = 5; q < p.tot - 5; q += p.v ? rnd(p.sp * .55, p.sp * (low ? 3 : 1.7)) : rnd(5.4, 8.5)) { if (p.bus && rnd() < .13) { bus.push({ p, q }); q += 9; } else cars.push({ p, q }); } });
  const phys = o => new THREE.MeshPhysicalMaterial({ roughness: .32, metalness: .2, clearcoat: 1, clearcoatRoughness: .06, ...o }); out.head = new THREE.MeshBasicMaterial({ color: '#fff' }); out.tail = new THREE.MeshBasicMaterial({ color: '#f00' });
  const kit = (L, defs) => defs.map(([g, m]) => { const M = new THREE.InstancedMesh(g, m, L.length); M.receiveShadow = true; M.frustumCulled = false; S.add(M); return M; });
  const glassM = Std({ color: '#0d1216', roughness: .06, metalness: .7 }), tire = Std({ color: '#141516', roughness: .85 }), chr = Std({ color: '#a9adb1', roughness: .3, metalness: .9 });
  // Coche: una sola carroceria moldeada; el sombreador pinta lunas, faros, juntas y matriculas
  const carM = o => { const m = phys({ color: '#fff', ...o }); m.onBeforeCompile = s => { s.uniforms.uH = { value: out.head.color }; s.uniforms.uTl = { value: out.tail.color };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vON; attribute float aId; flat varying float vId;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vON=normal; vId=aId;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vON; flat varying float vId; uniform vec3 uH, uTl; float cR, cM; vec3 cE; float caja(vec2 p, vec2 c, vec2 h, float r){ vec2 d=abs(p-c)-h+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }')
      .replace('#include <color_fragment>', `vec3 C=vColor.rgb, n=normalize(vON); float az=abs(vO.z), aw=max(fwidth(vO.x)+fwidth(vO.y)+fwidth(vO.z),.002); cR=.3; cM=.15; cE=vec3(0.);
        bool taxi=vId<.11; if(taxi) C=vec3(.80,.80,.79);
        float lado=step(.55,abs(n.z)); vec2 s=vO.xy;
        if(lado>.5){ C*=1.-.75*smoothstep(aw,0.,min(abs(s.x-.62+.08*step(s.y,.5)),min(abs(s.x+.42),abs(s.x+1.28))) -.004)*step(.33,s.y)*step(s.y,1.42); C*=1.-.5*smoothstep(aw,0.,abs(s.y-.36)-.004)*step(abs(s.x),1.); if(caja(s,vec2(-.22,.86),vec2(.09,.014),.01)<0.||caja(s,vec2(-1.08,.87),vec2(.09,.014),.01)<0.) C*=.45; if(taxi && abs(s.x-.02-(s.y-.6)*.75)<.075 && s.y<.95) C=vec3(.55,.02,.02);
          float ven=max(caja(s,vec2(-.32,1.17),vec2(1.3,.2),.05), max((s.x-.98)*.62+(s.y-1.)*.78, (-s.x-1.38)*.7+(s.y-1.)*.7)); if(ven<.02){ C=vec3(.012); cR=.45; } if(ven<0. && abs(s.x+.42)>.035){ C=vec3(.018,.024,.028); cR=.05; cM=.6; } }
        float fr=step(.12,n.y)*step(.985,vO.y)*step(vO.y,1.425); if(fr>.5 && lado<.5 && (vO.x>.12||vO.x<-1.18)){ float bor=az-(.74-(vO.y-.98)*.34); C=bor<0.?vec3(.018,.024,.028):vec3(.012); cR=bor<0.?.05:.45; cM=bor<0.?.6:0.; }
        if(vO.y<.30||(vO.y<.40&&abs(vO.x)>1.95&&az<.62)){ C=vec3(.016); cR=.75; cM=0.; }
        if(abs(vO.x)<1.75&&abs(abs(vO.x)-1.32)<.46&&vO.y<.80&&length(vec2(abs(vO.x)-1.32,vO.y-.33))<.395){ C=vec3(.012); cR=.8; }
        vec2 f=vec2(az,vO.y); if(vO.x>1.7){ float pa=caja(f,vec2(0.,.63),vec2(.46,.07),.04); if(pa<0.){ C=vec3(.012)+.05*step(.6,fract(vO.y*46.)); cR=.4; } float fa=caja(vec2(f.x,f.y-(f.x-.6)*.1),vec2(.70,.735),vec2(.17,.055),.04); if(fa<.012) C=vec3(.02); if(fa<0.){ C=vec3(.35); cE=uH*(.35+.9*step(caja(f,vec2(.70,.74),vec2(.07,.03),.02),0.)); cR=.1; } if(caja(vO.zy,vec2(0.,.475),vec2(.255,.052),.01)<0.) C=vec3(.68); }
        if(vO.x<-1.7){ float pi=caja(f,vec2(.72,.88),vec2(.19,.075),.04); if(pi<0.){ C=vec3(.22,.008,.010); cE=uTl*.5; cR=.12; } if(caja(vO.zy,vec2(0.,.68),vec2(.255,.055),.01)<0.) C=vec3(.68); C*=1.-.6*smoothstep(aw,0.,abs(vO.y-.56)-.004); }
        if(vO.y>.9&&vO.x>.95&&vO.x<2.&&n.y>.6) C*=1.-.6*smoothstep(aw,0.,abs(az-.70+(vO.x-1.)*.08)-.004);
        C*=.55+.45*smoothstep(.12,.6,vO.y+.25*step(.3,n.y)); diffuseColor.rgb=C;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=cR;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=cM;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=cE;'); }; return m; };
  const spk = merge([1.32, -1.32].flatMap(x => [.84, -.84].flatMap(z => [NI(new THREE.CylinderGeometry(.075, .075, .05, 10).rotateX(PI / 2).translate(x, .33, z + Math.sign(z) * .035)), NI(new THREE.TorusGeometry(.225, .018, 6, 22).translate(x, .33, z + Math.sign(z) * .04)), ...[0, 1, 2, 3, 4].map(k => NI(new THREE.BoxGeometry(.05, .21, .03).translate(0, .12, 0).rotateZ(k * TAU / 5).translate(x, .33, z + Math.sign(z) * .035)))])));
  const mir = merge([1, -1].map(s => NI(new THREE.SphereGeometry(.1, 10, 8).scale(.75, .62, 1).translate(.72, 1.02, s * .98))));
  const wl = merge([1.32, -1.32].flatMap(x => [.8, -.8].map(z => new THREE.CylinderGeometry(.33, .33, .22, 9).rotateX(PI / 2).translate(x, .33, z)))), cMat = carM(), CH = low ? 16 : 48, hiD = (low ? 35 : 55) ** 2;
  const cg = l => { const c = coche[l], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.n, 3)); g.setIndex(c.i); return g; };
  // Agrupar por distancia evita enviar la malla de cada coche al GPU
  // incluso cuando está oculto por una matriz nula.
  const cid = g => {
    g.setAttribute('aId', new THREE.InstancedBufferAttribute(new Float32Array(cars.length), 1));
    return g;
  };
  const shade = vehicleShade();
  const [shadows] = kit(cars, [shade(5.8, 3.2)]);
  const farCars = kit(cars, [[cid(distantCar()), cMat]]);
  const midCars = kit(cars, [[cid(cg('l')), cMat], [wl, tire]]);
  const nearCars = kit({ length: CH }, [[cid(cg('h')), cMat], [merge(wh4(1.32, .77, .33)), tire],
    [spk, chr], [mir, Std({ color: '#15171a', roughness: .4 })]]);
  out.cars = [...farCars, ...midCars, ...nearCars, shadows];
  cars.forEach((car, i) => { car.id = fract(i * .61803); car.c = new THREE.Color(pick(cp)); });
  const groups = [nearCars, midCars, farCars], midD = (low ? 105 : 175) ** 2;
  for (const [body] of groups) body.setColorAt(0, cc);
  const lodCars = () => {
    for (const [body] of groups) body.count = 0;
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i], e = car.m.elements, eye = out.eye;
      const d = eye ? (e[12] - eye.x) ** 2 + eye.y ** 2 + (e[14] - eye.z) ** 2 : Infinity;
      const parts = d < hiD && nearCars[0].count < CH ? nearCars : d < midD ? midCars : farCars;
      const body = parts[0], k = body.count++;
      for (const mesh of parts) mesh.setMatrixAt(k, car.m);
      body.setColorAt(k, car.c);
      body.geometry.attributes.aId.setX(k, car.id);
      shadows.setMatrixAt(i, car.m);
    }
    for (const parts of groups) {
      const body = parts[0];
      body.instanceColor.needsUpdate = body.geometry.attributes.aId.needsUpdate = true;
      for (const mesh of parts) {
        mesh.count = body.count;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    shadows.instanceMatrix.needsUpdate = true;
  };
  const bm = kit(bus, [shade(15.7, 4.3), [merge([G.box(11.8, 2.55, 2.5, 0, 1.65, 0), G.box(9, .28, 2.1, 0, 3.05, 0)]), phys({ color: '#1f6fc0', clearcoat: .5 })], [merge([G.box(10.9, 1.05, 2.53, .2, 2.05, 0), G.box(.05, 1.5, 2.2, 5.9, 1.95, 0)]), out.busWin = Std({ color: '#12171b', roughness: .08, metalness: .5, emissive: '#fff0cf', emissiveIntensity: 0 })], [merge(wh4(3.6, 1.14, .48)), tire], [merge([G.box(.07, .16, .4, 5.92, .8, .95), G.box(.07, .16, .4, 5.92, .8, -.95), G.box(.06, .3, 1.5, 5.93, 2.78, 0)]), out.head], [merge([G.box(.07, .3, .2, -5.92, 1, 1.05), G.box(.07, .3, .2, -5.92, 1, -1.05)]), out.tail]]);
  out.cars.push(...bm);
  const place = (c, i, Ms) => { const p = c.p; let k = 1; while (k < p.len.length - 1 && c.q > p.len[k]) k++; const a = p.pts[k - 1], b = p.pts[k], t = (c.q - p.len[k - 1]) / (p.len[k] - p.len[k - 1]), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); mt.makeRotationY(-Math.atan2(dz, dx)).setPosition(lerp(a[0], b[0], t) - dz / l * p.off, 0, lerp(a[1], b[1], t) + dx / l * p.off); if (Ms) for (const M of Ms) M.setMatrixAt(i, mt); else (c.m ||= new THREE.Matrix4()).copy(mt); };
  const drive = (L, Ms, dt, all) => { L.forEach((c, i) => { if (!all && !c.p.v) return; c.q += c.p.v * dt; if (c.q > c.p.tot) c.q -= c.p.tot; place(c, i, Ms); }); if (Ms) for (const M of Ms) M.instanceMatrix.needsUpdate = true; else lodCars(); }; drive(cars, null, 0, 1); drive(bus, bm, 0, 1);

  // ---- Puestos de bufandas y carpas, como los de los dias de partido
  const scarf = tex(1024, 512, (g, w, h) => { const c = [['#f2f0ea', '#1c2f7a'], ['#1c2f7a', '#f2f0ea'], ['#4a2a86', '#f2f0ea'], ['#f2f0ea', '#c79a2c'], ['#15171c', '#f2f0ea'], ['#b21f2a', '#f0c233']]; for (let i = 0; i < 16; i++) { const [a, b] = c[(i * 5) % 6], x = i * 64; g.fillStyle = a; g.fillRect(x, 0, 60, h); g.fillStyle = b; g.fillRect(x, 0, 60, 34); g.fillRect(x, h - 62, 60, 34); g.save(); g.translate(x + 45, h - 76); g.rotate(-PI / 2); g.font = '700 46px Outfit,sans-serif'; g.fillText(i % 2 ? 'MADRID' : 'BERNABÉU', 0, 0, 380); g.restore(); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 56, 0, 6, h); for (let k = 0; k < 10; k++) { g.fillStyle = a; g.fillRect(x + k * 6, h - 20, 3, 20); } } });
  const ST = [[-104, 122, 0], [-92, 123, 0], [-42, 129, 0], [8, 130, 0], [52, 129, 0], [66, 129, 0], [113, 84, PI / 2], [114, 34, PI / 2], [114, 4, PI / 2], [115, -52, PI / 2], [-117, 70, -PI / 2], [-117, 10, -PI / 2], [-116, -36, -PI / 2], [-50, -146, PI - .46], [-18, -161, PI - .46]];
  const tent = new THREE.ConeGeometry(2.5, 1.1, 4, 1, true).rotateY(PI / 4).translate(0, 2.95, 0); inst(merge([tent, G.box(3.5, .28, .03, 0, 2.3, 1.75), G.box(3.5, .28, .03, 0, 2.3, -1.75), G.box(.03, .28, 3.5, 1.75, 2.3, 0), G.box(.03, .28, 3.5, -1.75, 2.3, 0)]), Std({ color: '#e9e6df', roughness: .9, side: D }), ST, (M, p, i) => { put(M, i, p[0], 0, p[1], p[2]); M.setColorAt(i, cc.set(i % 5 === 3 ? '#b32630' : '#f3f1ec')); });
  inst(merge([G.box(3.1, .85, 1, 0, .43, -1.1), ...[-1.7, 1.7].flatMap(a => [-1.7, 1.7].map(b => G.box(.05, 2.5, .05, a, 1.25, b)))]), Std({ color: '#28345c', roughness: .9 }), ST, (M, p, i) => put(M, i, p[0], 0, p[1], p[2]));
  const sc = (w, h, x, y, z, ry, u0) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, u0 + u.getX(i) * w / 3.8); return g.rotateY(ry).translate(x, y, z); };
  out.scarfM = Std({ map: scarf, roughness: .95, side: D, emissive: '#fff', emissiveMap: scarf, emissiveIntensity: 0 }); inst(merge([sc(3.3, 1.35, 0, 1.55, 1.72, 0, 0), sc(3.3, 1.35, -1.72, 1.55, 0, PI / 2, .3), sc(3.3, 1.35, 1.72, 1.55, 0, PI / 2, .6), sc(3.1, .7, 0, .6, -1.62, PI, .1)]), out.scarfM, ST, (M, p, i) => put(M, i, p[0], 0, p[1], p[2]));
  const flagM = new THREE.MeshStandardMaterial({ side: D, roughness: .9, map: tex(256, 160, (g, w, h) => { g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#4a2a86'; g.beginPath(); g.moveTo(0, h); g.lineTo(60, h); g.lineTo(w, 40); g.lineTo(w, 0); g.lineTo(w - 40, 0); g.lineTo(0, h - 46); g.fill(); }, { clamp: true }) }); flagM.onBeforeCompile = s => { s.uniforms.uTime = GU.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fk=position.x; transformed.z+=sin(fk*3.4-uTime*4.+instanceMatrix[3].x)*.16*fk; transformed.y+=sin(fk*2.-uTime*3.)*.05*fk-fk*fk*.05;'); };
  const FL = ST.flatMap(p => [[1.75, 1.75, .5], [-1.75, 1.75, .1]].map(([a, b, r]) => [p[0] + a * cos(p[2]) + b * sin(p[2]), p[1] - a * sin(p[2]) + b * cos(p[2]), p[2] + r])); inst(new THREE.PlaneGeometry(1.7, 1.05, 14, 4).translate(.85, 4.2, 0), flagM, FL, (M, p, i) => put(M, i, p[0], 0, p[1], p[2])); inst(new THREE.CylinderGeometry(.02, .02, 2.6, 6).translate(0, 3.6, 0), chr, FL, (M, p, i) => put(M, i, p[0], 0, p[1], p[2]));
  out.stallBulb = new THREE.MeshBasicMaterial({ color: '#fff' }); inst(merge([-1, 0, 1].map(k => new THREE.SphereGeometry(.07, 8, 6).translate(k, 2.25, 0))), out.stallBulb, ST, (M, p, i) => put(M, i, p[0], 0, p[1], p[2]), false); const sp = inst(new THREE.PlaneGeometry(9, 9).rotateX(-PI / 2).translate(0, .003, 0), out.pool, ST, (M, p, i) => put(M, i, p[0], 0, p[1], 0), false); sp.receiveShadow = false; sp.renderOrder = 2;
  // Mobiliario: bolardos, papeleras, bancos
  const bo = [], pa = [];
  let be = [];
  for (let x = -100; x < 104; x += 2.6) {
    // Dejar libres los pasos de cebra.
    if (Math.abs(x + 60) > 2 && Math.abs(x - 30) > 2) bo.push([x, 138.8]);
  }
  for (let z = -120; z < 120; z += 2.6) {
    if (Math.abs(z + 120) > 2 && Math.abs(z + 40) > 2 && Math.abs(z - 60) > 2) bo.push([119.2, z]);
  }
  // Cuerpo de fundición, zócalo y anillo reflectante.
  const profile = [[.115, 0], [.115, .038], [.09, .052], [.083, .18], [.071, .21],
    [.071, .76], [.076, .77], [.076, .81], [.071, .82], [.071, .89],
    [.068, .91], [.054, .923], [.02, .929], [0, .93]];
  inst(new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 14),
    Std({ color: '#34433e', roughness: .4, metalness: .56 }), bo, sL);
  inst(new THREE.CylinderGeometry(.072, .072, .044, 14, 1, true).translate(0, .856, 0),
    Std({ color: '#d3d5d0', roughness: .38, metalness: .36 }), bo, sL, false);
  for (let x = -96; x < 100; x += 24) pa.push([x, 133]);
  for (let x = -88; x < 90; x += 21) be.push([x, 131.6]);
  be = completar(be, 'bancos');
  const paradasBus = transporte(add);
  out.rotulos.push(paradasBus.panel);
  out.obstaculos = paradasBus.limites;
  const castIron = Std({ color: '#374340', roughness: .55, metalness: .38 });
  inst(merge([
    new THREE.CylinderGeometry(.24, .18, .8, 16, 1, true).translate(0, .4, 0),
    new THREE.CylinderGeometry(.217, .21, .03, 16).translate(0, .68, 0),
    new THREE.TorusGeometry(.24, .021, 6, 16).rotateX(PI / 2).translate(0, .8, 0)
  ]), castIron, pa, sL);
  const wood = [];
  for (let i = 0; i < 5; i++) wood.push(G.box(1.9, .046, .081, 0, .46, i * .093 - .186));
  for (let i = 0; i < 3; i++) wood.push(G.box(1.9, .095, .04, 0, .62 + i * .115, .216 + i * .019));
  inst(merge(wood), Std({ color: '#906647', roughness: .75 }), be, sL);
  inst(merge([-.74,.74].flatMap(x => [G.box(.09,.43,.09,x,.215,0), G.box(.09,.065,.47,x,.402,0),
    G.box(.13,.04,.48,x,.02,0), G.beam([x,.4,.21],[x,.9,.3],.056)])), castIron, be, sL);
  contact(inst, nr, L, ST, be, pa, bo);

  // ---- Grupos de aficionados y circulación peatonal
  out.ST = ST;
  out.people = [];
  out.dyn = [];
  out.eye = new THREE.Vector3(0, 0, 999);
  let Q, SP, pedestrians, footShadows;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), nearPeople = [];
  out.poblar = q => {
    Q = q;
    pedestrians = crowd({ low, shops: LO, stalls: ST, lamps: L.concat(paradasBus.limites), trees: nr, benches: be, bins: pa }, q);
    const { all } = pedestrians;
    SP = q.sprites(all.length);
    SP.count = all.length;
    all.forEach((p, i) => {
      p.i = i;
      SP.geometry.attributes.aS.setXYZW(i, p.look, p.ry, p.pose, 1);
      SP.geometry.attributes.aT.setXY(i, rnd(), p.path ? p.rate : rnd(.9, 1.1));
      put(SP, i, p.x, 0, p.z, 0, p.s);
    });
    footShadows = grounding(all.length, q);
    out.spr = SP;
    S.add(SP, q.group, footShadows.mesh);
    out.people.push(SP, q.group, footShadows.mesh);
    out.dyn.push(SP, footShadows.mesh);
  };
  const sprite = p => {
    put(SP, p.i, p.x, 0, p.z, 0, p.s);
    SP.geometry.attributes.aS.setY(p.i, p.ry).setZ(p.i, p.talk ? 5 : p.pose);
  };
  const stepL = (dt, me) => {
    if (!Q) return;
    pedestrians.step(dt, me, out.eye);
    nearPeople.length = footShadows.mesh.count = 0;
    const maxD = Q.dist[2] ** 2, eye = out.eye;
    for (const p of pedestrians.all) {
      p.d = (p.x - eye.x) ** 2 + (p.z - eye.z) ** 2;
      if (p.d < 85 * 85) footShadows.place(p);
      if (eye.y < 26 && p.d < maxD) nearPeople.push(p);
      else {
        p.on = false;
        sprite(p);
      }
    }
    // Reservar un cuerpo 3D para quien contesta incluso en un grupo denso.
    nearPeople.sort((a, b) => Number(!!b.wave) - Number(!!a.wave) || a.d - b.d);
    Q.begin();
    for (const p of nearPeople) {
      p.on = Q.body(p, Math.sqrt(p.d));
      if (p.on) SP.setMatrixAt(p.i, zero);
      else sprite(p);
    }
    Q.end();
    SP.instanceMatrix.needsUpdate = SP.geometry.attributes.aS.needsUpdate = true;
    footShadows.mesh.instanceMatrix.needsUpdate = true;
  };
  out.quien = (p, r) => {
    let candidate = null;
    for (const o of nearPeople) if (o.fan) {
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < r) { r = d; candidate = o; }
    }
    return candidate;
  };
  out.saludar = (p, yaw, cam) => pedestrians?.greet(p, yaw, out.eye, cam) ?? null;
  out.hablar = o => {
    pedestrians.finishWave(o);
    if (!o.talk) o.clip0 = o.clip;
    o.talk = 5;
    o.clip = 'habla';
  };
  out.walk = stepL; out.tick = (dt, me) => { drive(cars, null, dt); drive(bus, bm, dt); stepL(dt, me); };
  return out;
}
