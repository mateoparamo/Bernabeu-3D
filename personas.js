// Personas con esqueleto: mallas y texturas de Microsoft Rocketbox (licencia MIT), movimiento capturado de la misma biblioteca.
import * as THREE from 'three';
export const NB = 28;
const PAR = [-1, 0, 1, 2, 3, 4, 4, 6, 7, 8, 9, 9, 11, 4, 13, 14, 15, 16, 16, 18, 1, 20, 21, 22, 1, 24, 25, 26];
export const HU = { pelvis: 0, col: 1, pecho: 3, cuello: 4, cabeza: 5, brazoI: 7, anteI: 8, brazoD: 14, anteD: 15, manoD: 16, musloI: 20, pantI: 21, pieI: 22, musloD: 24, pantD: 25, pieD: 26 };
const loader = async (url, w, linear) => { const b = await (await fetch(url)).blob(), im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(w ? { resizeWidth: w, resizeHeight: w / 2, resizeQuality: 'high' } : {}) }); const t = new THREE.Texture(im); t.flipY = false; t.anisotropy = 4; t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
export async function people({ low, paso }) {
  const J = await (await fetch('gente/datos.json')).json(), B = Uint8Array.from(atob(J.b), c => c.charCodeAt(0)).buffer, clips = {}; J.b = null;
  for (const [n, gs] of Object.entries(J.h.clips)) { clips[n] = {}; for (const [g, c] of Object.entries(gs)) clips[n][g] = { ...c, name: n, Q: new Int16Array(B, c.q, c.n * NB * 4), P: new Int16Array(B, c.p, c.n * 3) }; }
  const keep = low ? new Set(['h18', 'h06', 'h08', 'h12', 'h02', 'h20', 'm01', 'm05', 'm08', 'm09', 'seg', 'vende', 'fut1', 'fut2']) : null, av = [];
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
// Coordenadas en reposo. El estampado sigue el tejido durante la animación.
// La derivada de cada franja limita el contraste al alejar la cámara.
const uniforme = `
  uniform sampler2D uNum;
  #ifdef AFICION
    uniform float uCinta;
  #endif
  float ribete(float d, float ancho) {
    float px = max(.0001, .5*fwidth(d));
    return clamp((ancho - abs(d) + px) / (2.*px), 0., 1.) * min(1., ancho/px);
  }
  vec3 equipacion(vec3 base, vec3 p, vec2 uv, vec4 color) {
    float claro = smoothstep(.25, .48, dot(color.rgb, vec3(.21,.72,.07)));
    vec3 tinta = mix(vec3(.94,.89,.76), vec3(.017,.029,.074), claro);
    vec3 oro = vec3(.66,.38,.09);
    float ax = abs(p.x);
    #ifdef AFICION
      float manga = ax * .82 - (p.y-1.3) * .57;
      float banda = ribete(manga-uCinta,.012) * smoothstep(.16,.19,ax) * step(1.15,p.y);
      base = mix(base, tinta, .87*banda*step(.5,color.a));
    #else
    float cuello = length((uv - vec2(.252,.48)) * vec2(46.,34.));
    float manga = ax * .82 - (p.y-1.3) * .57;
    float puno = ribete(manga-.283,.011) * step(1.16,p.y) * smoothstep(.19,.22,ax);
    float media = ribete(p.y-.403,.009);
    float borde = ribete(p.y-.61,.006);
    float costado = ribete(p.z+.019,.013) * smoothstep(.12,.16,ax)
      * smoothstep(.57,.63,p.y) * (1.-smoothstep(1.22,1.31,p.y));
    float rib = max(max(puno,media), max(borde,.72*costado));
    float hilo = max(ribete(cuello-1.12,.125),ribete(p.y-.379,.004));
    base = mix(base, tinta, .87 * rib);
    base = mix(base, oro, .8 * hilo);

    #endif
    // Dorsal y numero de la pernera en la misma celda del atlas.
    float n = clamp(floor(color.a + .5), 0., 31.);
    #ifdef AFICION
      vec2 local = p.z > .04 ? (p.xy - vec2(-.112,1.116)) / vec2(.224,.246) : vec2(-1.);
    #else
    vec2 frente = (vec2(-p.x,p.y) - vec2(.059,.657)) / vec2(.092,.10);
    vec2 espalda = (p.xy - vec2(-.128,1.092)) / vec2(.256,.278);
    vec2 local = p.z > .02 ? espalda : frente;
    #endif
    vec2 celda = vec2(mod(n,16.),floor(n/16.));
    vec2 pos = (celda + clamp(vec2(local.x,1.-local.y),.004,.996)) / vec2(16.,2.);
    vec2 gradX = dFdx(pos), gradY = dFdy(pos);
    if(n > .5 && all(greaterThan(local,vec2(0.))) && all(lessThan(local,vec2(1.)))) {
      float impreso = textureGrad(uNum, pos, gradX, gradY).r;
      base = mix(base, tinta, impreso);
    }
    return base;
  }
`;

// El atlas Rocketbox separa cuerpo (izquierda), cabeza (derecha arriba)
// y mechones con transparencia. En el cuerpo, alfa 205 indica tela teñible.
const pigmentos = `
  vec3 mezclaPelo(vec3 colorBase, float tono, float canas) {
    vec3 reflejo=mix(vec3(.48,.39,.33),vec3(1.34,1.12,.96),tono);
    vec3 gris=vec3(dot(colorBase,vec3(.21,.72,.07))*.76+.067);
    return mix(colorBase*reflejo,gris,canas*.77);
  }
`;
const superficie = `
  vec4 muestra = texture2D(map, vMapUv);
  float cuerpo = 1. - step(.5, vMapUv.x);
  float tarjetas = (1.-cuerpo) * step(.625,vMapUv.y);
  float cara = 1. - cuerpo - tarjetas;
  float tela = cuerpo * (1.-smoothstep(.85,.96,muestra.a));
  float calzado = cuerpo * (1.-smoothstep(.085,.15,vRest.y));
  float lum = dot(muestra.rgb,vec3(.21,.72,.07));
  float piel = smoothstep(.008,.075,muestra.r-muestra.b) * smoothstep(.006,.065,lum);
  piel *= (1.-tarjetas)*(1.-tela)*(1.-calzado);
  float pelo = max(tarjetas, cara*(1.-smoothstep(.026,.105,lum)) * step(vMapUv.y,.31));
  float ojo = cara*(1.-smoothstep(.82,1.,length((vMapUv-vec2(.632,.583))*vec2(31.,26.))));
  piel *= (1.-ojo)*(1.-pelo);

  vec3 tejido = vC.rgb * muestra.rgb * 1.34;
  #if defined(EQUIPACION) || defined(AFICION)
    tejido = equipacion(tejido,vRest,vMapUv,vC);
  #endif
  #ifdef EQUIPACION
    // El mismo dorsal conserva sus acabados entre niveles de detalle.
    float variante = fract(vC.a*.61803399 + vC.g);
    muestra.rgb *= 1. + piel * (variante-.5)*vec3(.25,.32,.38);
    vec3 bota = mix(vec3(.19,.62,.9),vec3(.97,.31,.095),step(.5,variante));
    muestra.rgb = mix(muestra.rgb, muestra.rgb*bota, calzado*.72);
  #endif
  vec3 albedo = mix(muestra.rgb, tejido, tela);
  // Trama de punto con filtrado por tamano en pantalla.
  vec2 trama = vMapUv * vec2(680.,382.);
  vec2 huella = fwidth(trama);
  float cerca = 1.-smoothstep(.16,.55,max(huella.x,huella.y));
  float punto = sin(6.2831853*trama.x) * sin(6.2831853*trama.y);
  albedo *= 1. + .092*tela*cerca*punto;
  // El cuarto canal es el dorsal en jugadores. En la multitud contiene
  // una semilla negativa estable y nunca cambia al saludar o girar.
  float individuo = max(0.,-vC.a);
  float activo = step(.0001,individuo);
  float tinte = fract(individuo*13.7);
  float canas = smoothstep(.83,.99,fract(individuo*29.31));
  float sienes = max(smoothstep(.062,.12,abs(vMapUv.x-.75)),
                     1.-smoothstep(.056,.097,vMapUv.y));
  float cabello = max(pelo,cara*sienes*(1.-smoothstep(.13,.185,vMapUv.y)));
  vec3 mechon = mezclaPelo(albedo,tinte,canas);
  albedo = mix(albedo,mechon,cabello*activo);

  // Variacion ligera del tejido original y del lavado del pantalon.
  float pantalon = cuerpo * (1.-smoothstep(.78,.97,vRest.y)) * (1.-calzado);
  float abrigo = cuerpo * smoothstep(.88,1.05,vRest.y) * (1.-piel);
  float fibra = fract(individuo*63.1)-.5;
  albedo *= 1. + activo * (pantalon*vec3(.57,.53,.42)*fibra +
             abrigo*vec3(.23,.18,.27)*(fract(individuo*3.4)-.5));
  // Franja tejida en algunas camisetas. fwidth evita parpadeos lejanos.
  float nivel = vRest.y + .052*abs(vRest.x);
  float borde = max(.003, fwidth(nivel));
  float banda = 1.-smoothstep(.025,.025+borde,abs(nivel-1.29));
  albedo *= 1. - banda*tela*step(.76,individuo)*vec3(.32,.33,.14);

  // Enrojecimiento sobre los pomulos y mas oclusion alrededor del ojo.
  vec2 mejilla = vec2(abs(vMapUv.x-.75)-.046,vMapUv.y-.211);
  float rubor = 1.-smoothstep(.009,.051,length(mejilla));
  albedo *= 1. + cara*piel*rubor*vec3(.073,-.032,-.023);
  albedo *= 1. + activo*piel*(fract(individuo*19.3)-.5)*vec3(.24,.28,.3);
  albedo *= 1. - ojo*.31*smoothstep(.005,.025,.584-vMapUv.y);
  // Oclusion en la suela y bajo el menton.
  albedo *= mix(.53,1.,smoothstep(.012,.097,vRest.y));
  float bajoBarbilla = smoothstep(.293,.351,vMapUv.y) * (1.-smoothstep(.355,.434,vMapUv.y));
  albedo *= 1.-.17*piel*cara*bajoBarbilla;
  diffuseColor *= vec4(albedo, mix(1., muestra.a, tarjetas));
`;

const acabados = `
  #include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, .71 + .05*cerca*punto, tela);
  roughnessFactor = mix(roughnessFactor, .48, calzado);
  roughnessFactor = mix(roughnessFactor, .56 + .09*(1.-lum), pelo);
  roughnessFactor = mix(roughnessFactor, .55 + .07*(1.-lum), piel);
  roughnessFactor = mix(roughnessFactor, .24, ojo);
`;

// modo: 'bucle' (todas las animaciones en la textura) o 'vivo' (una fila por personaje, reescrita en cada fotograma)
export function bodyMaterial(A, tex, { interp = true, o = {} } = {}) {
  const futbol = A.id.startsWith('fut');
  const aficion = !futbol && A.tinte && tex.image.height === 1;
  const m = new THREE.MeshStandardMaterial({
    map: A.map, normalMap: A.nor, roughness: .82, alphaTest: .38,
    side: THREE.DoubleSide, normalScale: new THREE.Vector2(.88, -.88), ...o
  });
  const variante = futbol ? 'EQUIPACION' : aficion ? 'AFICION' : '';
  if (variante) m.defines[variante] = 1;
  const cabeza = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(A.inv[HU.cabeza]).invert());
  cabeza.y += .095;
  const skinV = `
    uniform vec3 uCabeza;
    attribute vec4 aJ, aW; attribute vec4 aA; attribute vec4 aC; uniform sampler2D uB; uniform float uTP; varying vec3 vRest; flat varying vec4 vC;
    vec4 hueso(int i, int r){ return texelFetch(uB, ivec2(i, r), 0); }
    mat4 pose(){ float f = aA.z>0. ? mod(uTP*aA.z+aA.w, aA.y) : 0.; int r0=int(aA.x+floor(f)); ${interp ? 'int r1=int(aA.x+mod(floor(f)+1., max(aA.y,1.))); float k=fract(f);' : ''} vec4 a=vec4(0.), b=vec4(0.), c=vec4(0.);
      for(int i=0;i<4;i++){ float w=aW[i]; if(w<=0.) continue; int j=int(aJ[i]+.5)*3; ${interp ? 'a+=w*mix(hueso(j,r0),hueso(j,r1),k); b+=w*mix(hueso(j+1,r0),hueso(j+1,r1),k); c+=w*mix(hueso(j+2,r0),hueso(j+2,r1),k);' : 'a+=w*hueso(j,r0); b+=w*hueso(j+1,r0); c+=w*hueso(j+2,r0);'} }
      mat4 mundo=transpose(mat4(a,b,c,vec4(0.,0.,0.,1.)));
      // Microgiros sobre el punto de union del cuello con la cabeza.
      // Se aplica tambien al pase de profundidad para alinear la sombra.
      if(aC.a<0. && aJ.x==5.) {
        float grupo=-aC.a;
        float peso=smoothstep(.45,1.,aW.x);
        float giro=(.12*sin(1.13*uTP+grupo*89.)+.09*sin(.61*uTP+grupo*157.))*peso;
        float cG=cos(giro), sG=sin(giro);
        mat3 rot=mat3(cG,0.,-sG,0.,1.,0.,sG,0.,cG);
        vec3 centro=uCabeza-vec3(0.,.095,0.);
        mat4 ajuste=mat4(rot);
        ajuste[3].xyz=centro-rot*centro;
        mundo=mundo*ajuste;
      }
      return mundo;
    }`;
  // Misma transformación esquelética para color y profundidad.
  function inj(s, profundidad) {
    s.uniforms.uB = { value: tex };
    s.uniforms.uCabeza = { value: cabeza };
    s.uniforms.uTP = uTP;
    const pose = profundidad ? 'mat4 PM=pose();' : '';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + skinV)
      .replace('#include <begin_vertex>', pose + 'vec3 transformed=(PM*vec4(position,1.)).xyz;');
  }
  m.onBeforeCompile = s => {
    inj(s, false);
    if (variante) s.uniforms.uNum = { value: digits() };
    if (aficion) s.uniforms.uCinta = { value: ({ h16: .205, m17: .147, m01: .252 })[A.id] ?? .234 };
    s.vertexShader = s.vertexShader
      .replace('#include <beginnormal_vertex>', `
        mat4 PM = pose();
        vRest = position;
        vC = aC;
        vec3 nPersona = normal;
        if(uv.x>.5 && uv.y>.625) {
          vec3 radio = position-uCabeza;
          radio.y *= .73;
          vec3 radial = radio * inversesqrt(max(dot(radio,radio),.000001));
          nPersona = mix(normal,radial,.82);
        }
        vec3 objectNormal = mat3(PM)*nPersona;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest; flat varying vec4 vC;\n' + pigmentos + (variante ? uniforme : ''))
      .replace('#include <map_fragment>', superficie)
      .replace('#include <roughnessmap_fragment>', acabados)
      // Three ya invierte la normal del reverso. Solo los mechones llevan
      // una normal radial común a ambas caras, incluso al mover la cabeza.
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, .27*piel));
        if(tarjetas > .5) normal = nonPerturbedNormal * faceDirection;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float rasante = 1. - saturate(dot(normal,geometryViewDir));
        vec3 rebote = reflectedLight.indirectDiffuse;
        reflectedLight.indirectDiffuse += rebote * piel * vec3(.16,.075,.046) * rasante;
        reflectedLight.indirectSpecular *= 1. - .27 * piel;
        reflectedLight.indirectSpecular += rebote * (.24*pelo + .08*tela) * rasante * rasante;`);
  };
  m.customProgramCacheKey = () => 'persona3-' + variante + '-' + interp;
  // El recorte alfa de las tarjetas de pelo debe proyectar su silueta real.
  // Los píxeles de tela (205/255) siempre superan el umbral.
  const d = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking, map: A.map, alphaTest: m.alphaTest, side: m.side
  });
  d.onBeforeCompile = s => inj(s, true);
  d.customProgramCacheKey = () => 'personaD3-' + interp;
  m.userData.depth = d;
  return m;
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
