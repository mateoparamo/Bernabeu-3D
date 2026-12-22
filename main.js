import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import * as G from './geo.js';
import { stadium } from './estadio.js';
import { sky, city, fachadas, GU } from './entorno.js';
import { sound } from './sonido.js';
import { people, uTP } from './personas.js';
import { Multitud } from './multitud.js';
import { Partido } from './partido.js';
import { Jugador, QUIEN, GESTOS } from './jugador.js';
const { sin, cos, PI, TAU, abs, min, max, hypot, lerp, clamp, smooth, TIERS } = G, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches, low = touch || innerWidth < 640;
const say = (t, p) => { if (t) $('#paso').textContent = t; $('#barra i').style.width = p + '%'; return new Promise(r => setTimeout(r, 30)); };
// La luz 0 es el sol con sombras fijas; la 1 solo aporta las sombras de quien se mueve
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\t#endif', `vDirectionalShadowCoord[ i ] ) : 1.0;
		#if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
		if ( receiveShadow ) directLight.color *= getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] );
		#endif
		#endif`);

async function start(saved) {
  let R; try { R = new THREE.WebGLRenderer({ canvas: $('#lienzo'), antialias: false, powerPreference: 'high-performance' }); } catch { $('#paso').textContent = 'Este navegador no tiene activado WebGL, que hace falta para ver el estadio en 3D.'; $('#barra').hidden = true; return; }
  let dpr = min(devicePixelRatio, low ? 1.4 : 1.6); R.setPixelRatio(dpr); R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .1, 3000); scene.fog = new THREE.FogExp2('#fff', .001);
  await Promise.race([document.fonts.load('600 40px Outfit').then(() => document.fonts.load('700 40px Outfit')), new Promise(r => setTimeout(r, 2500))]).catch(() => { });
  let ph = 0; const J = u => fetch(u).then(r => r.json()), datos = Promise.all([J('zona.json'), new THREE.TextureLoader().loadAsync('suelo.png'), J('coche.json'), fachadas(low), people({ low, paso: k => { ph = k; if (st0) say('Llega la gente', 66 + k * 14); } })]); datos.catch(() => { }); let st0 = false;
  await say('Trazando el cielo de Madrid', 10); const SK = sky(); scene.add(SK.mesh);
  await say('Montando la piel de acero y las gradas', 20); const E = stadium({ low }); scene.add(E.group);
  st0 = true; await say('Llega la gente', 66 + ph * 14); const [zone, ground, coche, fach, P] = await datos; ground.anisotropy = 4;
  await say('Levantando el barrio', 82); const C = city({ low, zone, ground, coche, fach }); scene.add(C.group);
  await say('Llenando el estadio', 90); const Q = new Multitud(P, { low, R }); C.poblar(Q); E.poblar(Q); const SO = sound();
  const near = zone.e.filter(e => hypot(...e[5]) < 520).map(e => { const P = e[0]; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of P) { a = min(a, x); b = max(b, x); c = min(c, z); d = max(d, z); } return [P, a, b, c, d]; }), inB = (x, z) => near.some(([P, a, b, c, d]) => { if (x < a || x > b || z < c || z > d) return false; let q = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) q = !q; return q; });
  const M = new Partido(P, { SO, low, score: () => pinta() }); E.gear.add(M.group); M.onmsg = t => aviso(t, 2600); M.start();
  const Y = new Jugador(P, E, C, { inB, ST: C.ST, bares: C.bares }); scene.add(Y.group);
  await say('Encendiendo la luz', 96);

  // ---- Luces
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(low ? 2048 : 4096, low ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -215, right: 215, top: 190, bottom: -190, near: 50, far: 900 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .35; sun.shadow.autoUpdate = false; scene.add(sun, sun.target);
  const viv = new THREE.DirectionalLight('#fff', 0); viv.castShadow = true; viv.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); const VR = low ? 16 : 26; Object.assign(viv.shadow.camera, { left: -VR, right: VR, top: VR, bottom: -VR, near: 1, far: 160 }); viv.shadow.bias = -.0006; viv.shadow.normalBias = .03; scene.add(viv, viv.target); const sdir = new THREE.Vector3(0, 1, 0);
  const pm = new THREE.PMREMGenerator(R), envS = new THREE.Scene(), sk2 = sky(); envS.add(sk2.mesh); sk2.u.env.value = 1;
  const cityBand = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .16, 40, 1, true).translate(0, .015, 0), new THREE.MeshBasicMaterial({ side: THREE.BackSide })); cityBand.scale.setScalar(20); envS.add(cityBand);
  const inS = new THREE.Scene(), B = (c, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); inS.add(m); return m.material.color; };
  const eW = B('#fff', 20, 8, 16, 0, 1, 0), eO = B('#fff', 9, .1, 6.4, 0, 4.9, 0), eF = B('#fff', 14, .1, 11, 0, -2.9, 0), eL = [B('#fff', 12, .12, .7, 0, 4.7, 3.9), B('#fff', 12, .12, .7, 0, 4.7, -3.9), B('#fff', .7, .12, 7, 6.5, 4.7, 0), B('#fff', .7, .12, 7, -6.5, 4.7, 0)];
  let rtO, rtI, expo = [1, 1], wet = 0, dentro = false;
  const st = { h: .46, roof: 1, pitch: 0, view: 'calle', ...saved?.st }, tw = []; let dirtyLight = true, lastEnv = -9, estatica = 2;
  const K = (arr, t) => { let i = 0; while (i < arr.length - 2 && t > arr[i + 1][0]) i++; const [a, x] = arr[i], [b, y] = arr[i + 1], k = clamp((t - a) / (b - a)); return Array.isArray(x) ? x.map((v, j) => lerp(v, y[j], k)) : lerp(x, y, k); };
  const peopleMats = () => [...Q.mats, ...Y.mats], fijaEnv = () => { for (const m of peopleMats()) { m.envMap = dentro ? rtI.texture : null; } };
  function light() {
    const h = st.h, el = K([[0, 48], [.3, 28], [.5, 12], [.62, .8], [.7, -4], [1, -14]], h) * PI / 180, az = lerp(30, 64, h) * PI / 180, dir = new THREE.Vector3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
    const nt = smooth(.6, .82, h), zen = K([[0, [.10, .25, .62]], [.4, [.085, .20, .52]], [.56, [.10, .175, .45]], [.68, [.045, .085, .26]], [.78, [.016, .036, .13]], [.9, [.007, .010, .030]], [1, [.005, .008, .024]]], h), hor = K([[0, [.60, .74, .92]], [.35, [.58, .69, .84]], [.52, [.80, .62, .52]], [.63, [.72, .36, .25]], [.72, [.20, .17, .27]], [.8, [.07, .085, .17]], [.92, [.028, .026, .042]], [1, [.022, .023, .042]]], h), gl = K([[0, [.5, .46, .38]], [.4, [.95, .66, .36]], [.55, [1.25, .6, .22]], [.64, [1, .34, .12]], [.74, [.18, .07, .06]], [.84, [0, 0, 0]], [1, [0, 0, 0]]], h);
    for (const s of [SK, sk2]) { s.u.sun.value.copy(dir); s.u.zen.value.setRGB(...(s === sk2 ? zen.map(v => lerp(v, (zen[0] + zen[1] + zen[2]) / 3, .5)) : zen)); s.u.hor.value.setRGB(...hor); s.u.gl.value.setRGB(...gl); s.u.night.value = nt; }
    const mo = h > .7, sc = mo ? [.5, .62, 1] : K([[0, [1, .95, .87]], [.4, [1, .80, .55]], [.55, [1, .60, .30]], [.64, [1, .42, .18]]], h), si = mo ? smooth(.7, .9, h) * .16 : K([[0, 4.2], [.4, 5.4], [.55, 5], [.64, .5], [.7, 0]], h);
    sun.color.setRGB(...sc); sun.intensity = si; const sd = mo ? new THREE.Vector3(-.4, .75, .5).normalize() : dir.clone().setY(max(dir.y, .03)).normalize(); sun.position.copy(sd).multiplyScalar(430); sun.target.position.set(0, 10, 0); sdir.copy(sd).setY(max(sd.y, .14)).normalize();
    scene.fog.color.setRGB(...hor.map((v, i) => v * .86 + gl[i] * .03 + nt * [.035, .022, .014][i])); scene.fog.density = lerp(.00062, .001, nt);
    cityBand.material.color.setRGB(...hor.map((v, i) => lerp(v * .34 + gl[i] * .1, [.055, .04, .028][i], nt)));
    const art = smooth(.36, .74, h), op = lerp(.42, 1, st.roof), dl = lerp(1, 0, nt) * op, fl = art * 13;
    { const m = zen.reduce((a, b) => a + b) / 3; eO.setRGB(...zen.map((v, i) => (lerp(v, m, .72) * 1.4 + lerp(hor[i], (hor[0] + hor[1] + hor[2]) / 3, .45) * 1.5) * dl * 1.7)); } eW.setRGB(...[.17, .19, .25].map((v, i) => v * (dl * (.45 + hor[i] * .3) + art * .62))); eF.setRGB(...[.16, .27, .09].map(v => v * (dl * .5 + art * 1.5))); for (const c of eL) c.setRGB(fl * 1, fl * .97, fl * .92);
    E.flood.color.setRGB(1, .98, .94).multiplyScalar(lerp(.7, 7, art)); E.warm.color.set('#ffc27a').multiplyScalar(lerp(.12, 1.7, nt)); E.terrace.color.set('#c98a48').multiplyScalar(lerp(.12, .95, smooth(.5, .8, h))); E.glow.value = smooth(.5, .72, h); E.down.color.set('#ffe9c8').multiplyScalar(lerp(.6, 4.5, smooth(.5, .68, h))); E.gates.color.setScalar(lerp(.6, .8, smooth(.45, .7, h))); C.shop.emissiveIntensity = lerp(.12, 1.5, smooth(.5, .72, h)); C.busWin.emissiveIntensity = lerp(0, .8, smooth(.55, .72, h)); C.stallBulb.color.set('#fff0d0').multiplyScalar(lerp(.7, 7, smooth(.5, .68, h))); C.scarfM.emissiveIntensity = lerp(0, .5, smooth(.55, .72, h)); C.interior.value = lerp(.42, .95, smooth(.5, .72, h)); C.nums.color.setScalar(lerp(.8, 1.1, smooth(.45, .7, h))); C.cruz?.color.set('#19ff6a').multiplyScalar(lerp(.7, 2.2, smooth(.5, .72, h))); wet = smooth(.56, .74, h); GU.uWet.value = wet; for (const m of C.rotulos || []) m.emissiveIntensity = lerp(.08, .75, smooth(.5, .7, h));
    for (const s of E.signs) s.emissiveIntensity = lerp(.18, .52, smooth(.55, .8, h)); for (const w of C.win) w.emissiveIntensity = lerp(0, 1.25, smooth(.52, .78, h)); C.bulb.color.set('#ffd9a0').multiplyScalar(lerp(.55, 5, smooth(.55, .7, h))); C.pool.opacity = smooth(.58, .82, h) * .26; scene.environmentIntensity = lerp(1, 2.1, nt); C.head.color.set('#fff6e4').multiplyScalar(lerp(.8, 5, smooth(.5, .7, h))); C.tail.color.set('#ff1c10').multiplyScalar(lerp(.35, 2.6, smooth(.5, .7, h)));
    E.vip.color.setScalar(lerp(.6, 1.15, art)); E.led.color.setScalar(lerp(.85, 1.5, art)); E.ads.color.setScalar(lerp(.8, 1.3, art)); E.video.color.setScalar(lerp(.95, 1.55, art));
    // Luz de los sprites: la misma que reciben los cuerpos 3D
    { const s = min(si, 5.2) * max(.25, sd.y) * .30, L = C.spr.material.uniforms.uL.value; L.setRGB(...[0, 1, 2].map(i => (zen[i] * .55 + hor[i] * .5) * lerp(.9, 1.5, nt) + sc[i] * s + nt * [.10, .075, .05][i])); const g = dl * .62 + art * .92; for (const M of E.crowd) M.material.uniforms.uL.value.setRGB(g, g * .985, g * .96); }
    expo = [K([[0, .78], [.4, .92], [.56, 1.02], [.68, 1.35], [.85, 1.5], [1, 1.5]], h), lerp(1.0, .95, art)];
    const now = performance.now(); if (now - lastEnv > 90 || !rtO) { lastEnv = now; dirtyLight = false; const a = pm.fromScene(envS, 0, .1, 100), b = pm.fromScene(inS, .02, .1, 100); rtO?.dispose(); rtI?.dispose(); rtO = a; rtI = b; scene.environment = a.texture; for (const m of [...E.inMats, ...M.mats]) { if (!m.envMap) m.needsUpdate = true; m.envMap = b.texture; m.envMapIntensity = m.userData.env ?? 1; } fijaEnv(); estatica = max(estatica, 1); }
  }
  Y.onmat = () => { if (rtI) fijaEnv(); };
  const setRoof = () => { for (const [g, s] of E.panels) g.position.x = s * 50 * st.roof; }, dirty = () => { dirtyLight = true; }; setRoof(); E.setPitch(st.pitch);
  // Sombras: las del edificio se calculan solo cuando cambia la luz
  const fijos = []; scene.traverse(o => { if (o.castShadow && o.isMesh && !o.userData.vivo) fijos.push(o); }); const vivos = () => { const L = []; scene.traverse(o => { if (o.userData.vivo && o.isMesh) L.push(o); }); return L; };

  // ---- Camara
  const V = (x, y, z) => new THREE.Vector3(x, y, z), port = () => innerWidth / innerHeight < .8;
  const c = { mode: 'orbit', tg: V(0, 24, 0), d: 330, yaw: .5, pit: .42, pos: V(0, 2, 0), fov: 42 };
  const look = (pos, to) => { const d = to.clone().sub(pos).normalize(); return { mode: 'look', pos, yaw: Math.atan2(-d.x, -d.z), pit: Math.asin(d.y) }; };
  const pie = () => ({ mode: 'pie', fov: port() ? 74 : 60 });
  const VIEWS = { aerea: () => ({ mode: 'orbit', tg: V(0, 20, -6), d: port() ? 540 : 345, yaw: .55, pit: .4, fov: 40 }),
    calle: () => { Y.sit = null; Y.reg = 'calle'; Y.p.set(-6, 0, 128); Y.ry = Y.yaw = -.80; Y.pit = .10; Y.fp = false; return pie(); },
    grada: () => { Y.sit = null; Y.reg = 'grada'; Y.p.set(35.4, 4, 42.5 + 7.4 * .85); Y.yaw = .28; Y.pit = -.10; Y.ry = 0; Y.fp = false; return pie(); },
    campo: () => { Y.sit = null; Y.reg = 'campo'; Y.p.set(6, .03, 33); Y.yaw = .3; Y.pit = 0; Y.ry = 0; Y.fp = false; juega(true); return { mode: 'juego', fov: port() ? 66 : 50 }; } };
  const names = { aerea: 'Vista aérea', calle: 'En la explanada, junto a la Castellana', grada: 'En la grada baja', campo: 'Juegas con el equipo de blanco', tunel: 'Pasillo de la puerta 24', cesped: 'Sobre el césped' };
  function seatView(i, k, x, z) { const t = TIERS[i], d = t.d + k * t.t + .5; let best = null, bd = 1e9; G.walk(d, .52, (X, Z, nx, nz, ais) => { const q = hypot(X - x, Z - z); if (!ais && q < bd) { bd = q; best = [X, Z, nx, nz]; } }); const [X, Z, nx, nz] = best, p = V(X - nx * .05, t.y + k * t.r + 1.25, Z - nz * .05); info(i, k, p); return { ...look(p, V(X * .1, i > 1 ? 4 : 2, Z * .1)), seat: true }; }
  function info(i, k, p) { $('#dato').innerHTML = `<b>${TIERS[i].name}, fila ${k + 1}</b><span>A ${Math.round(hypot(p.x, p.z))} m del centro del campo y ${Math.round(p.y)} m de altura</span>`; }
  let fly = null, idle = 0; const jc = V(0, 8, 60), jl = V(0, 0, 0), e0 = new THREE.Euler(0, 0, 0, 'YXZ'), m0 = new THREE.Matrix4(), up = V(0, 1, 0);
  const pose = (s, dt = .016, snap) => { if (s.mode === 'pie') { const [p, q] = Y.camara(cam, dt, snap); return [p.clone(), q.clone()]; } if (s.mode === 'juego') { const b = M.b.p, me = M.me, fx = me ? lerp(b.x, me.x, .5) : b.x, fz = me ? lerp(b.z, me.z, .5) : b.z, a = snap ? 1 : min(1, dt * 3.2); jl.x += (fx + 3 - jl.x) * a; jl.z += (fz * .85 - jl.z) * a; jc.set(clamp(jl.x, -44, 44), port() ? 13 : 10, jl.z + (port() ? 16 : 16.5)); return [jc.clone(), new THREE.Quaternion().setFromRotationMatrix(m0.lookAt(jc, V(clamp(jl.x, -47, 47), .6, jl.z - 1.5), up))]; } const p = V(), q = new THREE.Quaternion(); if (s.mode === 'orbit') { p.set(sin(s.yaw) * cos(s.pit), sin(s.pit), cos(s.yaw) * cos(s.pit)).multiplyScalar(s.d).add(s.tg); e0.set(-s.pit, s.yaw, 0); } else { p.copy(s.pos); e0.set(s.pit, s.yaw, 0); } return [p, q.setFromEuler(e0)]; };
  const isIn = p => p.y < 54 && hypot(p.x, p.z) < G.rad(Math.atan2(-p.z, p.x)) * .93;
  function go(s, ms = 2600, cut) { const p0 = cam.position.clone(), q0 = cam.quaternion.clone(), f0 = cam.fov; c.seat = false; Object.assign(c, s); $('#dato').hidden = !c.seat; if (s.mode !== 'juego') juega(false); if (cut || calm) { const [p, q] = pose(c, 1, true); cam.position.copy(p); cam.quaternion.copy(q); cam.fov = c.fov; cam.updateProjectionMatrix(); fly = null; cercaT = 9; ui(); return; }
    const [p1] = pose(c, 1, true), inA = isIn(p0), inB_ = isIn(p1), mid = p0.clone().add(p1).multiplyScalar(.5); if (inA !== inB_) { mid.set((inA ? p1 : p0).x * .25, 105, (inA ? p1 : p0).z * .25); ms *= 1.45; } else mid.y += p0.distanceTo(p1) * (inA ? .06 : .16); fly = { t: 0, ms, p0, q0, f0, mid }; ui(); }

  // ---- Avisos y globos
  let avT = 0; const aviso = (t, ms = 2200) => { const a = $('#aviso'); a.textContent = t; a.classList.add('ve'); clearTimeout(avT); avT = setTimeout(() => a.classList.remove('ve'), ms); };
  let bub = null; const globo = (o, t, ms = 4200) => { bub = { o, h: 2.02 }; $('#globo').textContent = t; $('#globo').hidden = false; clearTimeout(bub.t); const me = bub; setTimeout(() => { if (bub === me) { bub = null; $('#globo').hidden = true; } }, ms); };

  // ---- Jugar el partido
  let jugando = false; const ctl = { f: 0, s: 0, run: false }, kp = { p: 0, t: 0 };
  function juega(v) { if (jugando === v) return; jugando = v; M.take(v); Y.group.visible = !v; if (v) { if (st.pitch > .01) pitchBy(false, 900); SO.pito(); aviso('Eres el del aro amarillo', 3200); } ui(); }
  const tira = pw => { const j = M.me; if (j && M.b.own === j) M.goalShot(j, clamp(pw, .3, 1)); else if (j) j.kick = 0; }, pasa = () => { const j = M.me; if (!j) return; if (M.b.own === j) { const d = dirW(); M.pass(j, hypot(...d) > .2 ? d : null); } else M.swap(); };
  const dirW = () => jugando ? [ctl.s, -ctl.f] : [0, 0];

  // ---- Interaccion
  let hay = null; const usa = () => { const h = hay; if (jugando) return salir(); if (!h) return; const [k, , x] = h; if (k === 'bufanda') { Y.scarf = true; Y.gesto('saluda'); aviso('Bufanda comprada: ya la llevas puesta'); } else if (k === 'quita') { Y.scarf = false; aviso('Bufanda guardada'); } else if (k === 'habla') { C.hablar(x); Y.ry = Math.atan2(-(x.x - Y.p.x), -(x.z - Y.p.z)); Y.gesto('habla'); Y.act.d = 3; globo(x, Y.frase()); } else if (k === 'bar') { Y.gesto('bebe'); aviso((x.cafe ? 'Tu café, en ' : 'Marchando una caña en ') + x.n); } else if (k === 'sienta') { Y.sienta(); Y.pit = -.08; Y.yaw = clamp(Y.yaw, -1, 1); setTimeout(() => { if (Y.sit) { Y.fp = true; aviso('Disfruta del partido. Puedes aplaudir o animar'); } }, calm ? 0 : 1500); } else if (k === 'levanta') { Y.fp = false; Y.levanta(); } else if (k === 'campo') { Y.reg = 'campo'; Y.p.set(Y.p.x, 1.6, 39.6); Y.ry = Y.yaw = 0; aviso('Estás en el césped del Bernabéu'); reg('campo'); } else if (k === 'sube') { Y.reg = 'grada'; Y.p.set(35.4, .9, 43.4); Y.yaw = Y.ry = PI; reg('grada'); } else if (k === 'juega') { c.fov = port() ? 66 : 50; go({ mode: 'juego', fov: port() ? 66 : 50 }, 900); jl.set(M.b.p.x, 0, M.b.p.z); juega(true); mark('campo'); } };
  const salir = () => { const m = M.me; if (m) { Y.p.set(clamp(m.x, -50, 50), .03, clamp(m.z, -33, 36)); Y.ry = Y.yaw = m.ry; } Y.reg = 'campo'; Y.pit = 0; go(pie(), 900); mark('cesped'); };
  const reg = r => { if (c.mode === 'pie') { st.view = r; $('#vista').textContent = { calle: names.calle, tunel: names.tunel, grada: names.grada, campo: names.cesped }[r]; } }; Y.onreg = r => { reg(r); if (r === 'grada') aviso('Baja por las escaleras y elige asiento', 3400); if (r === 'tunel') aviso('Pasas el torno de la puerta 24', 1800); };
  Y.onfoto = () => setTimeout(() => { const f = $('#flash'); f.classList.remove('ya'); void f.offsetWidth; f.classList.add('ya'); SO.kick(2); }, 2600);
  for (const [k, t] of GESTOS) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { gesto(k); if (touch) abre(false); }; $('#gestos').append(b); } const gesto = k => { if (jugando || c.mode !== 'pie') return; if (Y.fp && !Y.sit) Y.fp = false; Y.gesto(k); if (/anima|aplaude/.test(k)) M.fiesta = max(M.fiesta || 0, .1); };
  const abre = v => { $('#gestos').hidden = !v; $('#acciones').setAttribute('aria-expanded', v); }; $('#acciones').onclick = () => abre($('#gestos').hidden);
  function ui() { const p = c.mode === 'pie' && !fly, j = c.mode === 'juego'; $('#mando').hidden = !(p || j); $('#acciones').hidden = !p; if (!p) abre(false); $('#jbot').hidden = $('#marca').hidden = !j; $('#palanca').hidden = !((p || j) && touch); $('#ayuda').hidden = touch || !(p || j) || Date.now() - t00 > 45000 && ayVista; $('#ayuda').innerHTML = j ? '<b>W A S D</b> moverte <b>Mayús</b> esprintar <b>J</b> pasar o cambiar <b>Espacio</b> tirar <b>E</b> salir' : '<b>W A S D</b> andar <b>Mayús</b> correr <b>Ratón</b> mirar <b>E</b> usar <b>1-7</b> gestos <b>V</b> cámara'; $('#usa').hidden = !(j || (p && hay)); if (j) $('#usa').textContent = 'Dejar de jugar'; }
  const t00 = Date.now(); let ayVista = false; setTimeout(() => { ayVista = true; ui(); }, 45500);
  $('#usa').onclick = usa; $('#pasa').onclick = pasa; { const b = $('#tira'); let t = 0; b.addEventListener('pointerdown', e => { t = performance.now(); e.preventDefault(); }); b.addEventListener('pointerup', () => tira(.35 + (performance.now() - t) / 900)); } $('#sprint').addEventListener('pointerdown', e => { ctl.sp = true; e.preventDefault(); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) $('#sprint').addEventListener(t, () => { ctl.sp = false; });
  $('#quien').onclick = () => { Y.elige(Y.i + 1); $('#quien').textContent = 'Personaje: ' + Y.nombre; $('#camiseta').hidden = !Y.a.A.tinte; }; $('#quien').textContent = 'Personaje: ' + Y.nombre; $('#camiseta').onclick = () => { Y.blanca = !Y.blanca; Y.ropa(); $('#camiseta').textContent = Y.blanca ? 'Camiseta blanca' : 'Camiseta oscura'; };
  $('#sonido').onclick = () => { const o = SO.toggle(); $('#sonido').textContent = o ? 'Silenciar' : 'Sonido'; $('#sonido').setAttribute('aria-pressed', o); };

  // ---- Entrada
  const cv = $('#lienzo'), ptr = new Map(), keys = new Set(); let moved = 0, pinch = 0, tEsp = 0;
  const wake = () => { idle = performance.now(); stop(); };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; wake(); cv.focus({ preventScroll: true }); });
  cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); moved += abs(dx) + abs(dy); idle = performance.now(); if (fly) return;
    if (ptr.size === 2 && c.mode !== 'pie') { const [a, b] = [...ptr.values()], d = hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; return; }
    if (c.mode === 'pie') { const k = touch ? .0062 : .0042; Y.yaw -= dx * k; Y.pit = clamp(Y.pit - dy * k * .7, -.75, .85); if (Y.sit) Y.yaw = clamp(Y.yaw, -1.7, 1.7); return; } if (c.mode === 'juego') return;
    const k = c.mode === 'orbit' ? .0052 : .0021 * c.fov / 42; c.yaw += (c.mode === 'orbit' ? -1 : 1) * dx * k; c.pit = c.mode === 'orbit' ? clamp(c.pit + dy * k * .8, .03, 1.45) : clamp(c.pit + dy * k, -1.3, 1.4); });
  const upp = e => { if (!ptr.delete(e.pointerId)) return; if (e.type === 'pointerup' && moved < 7 && !fly) tap(e); }; cv.addEventListener('pointerup', upp); cv.addEventListener('pointercancel', upp);
  const zoom = f => { if (c.mode === 'orbit') c.d = clamp(c.d * f, 60, 760); else if (c.mode === 'pie') { Y.dist = clamp(Y.dist * f, 1.6, 8); } else if (c.mode === 'look') c.fov = clamp(c.fov * f, 16, 82); };
  cv.addEventListener('wheel', e => { e.preventDefault(); wake(); if (!fly) zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0013)); }, { passive: false });
  const ray = new THREE.Raycaster();
  function tap(e) { if (c.mode === 'juego') return; const r = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); if (!isIn(cam.position) || (c.mode === 'pie' && Y.reg !== 'campo' && !Y.sit)) return; const hit = ray.intersectObjects(E.stands, false)[0]; if (!hit || hit.object !== E.stands[0]) return;
    const p = hit.point; let b = null; TIERS.forEach((t, i) => { const dx = max(abs(p.x) - 53.5, 0), dz = max(abs(p.z) - 35.5, 0), d = (dx && dz ? hypot(dx, dz) : max(abs(p.x) - 53.5, abs(p.z) - 35.5)) - 7, k = Math.floor((d - t.d) / t.t + 1e-3); if (k >= 0 && k < t.n) { const q = abs(p.y - (t.y + k * t.r)); if (q < 1.1 && (!b || q < b[0])) b = [q, i, k]; } }); if (b) { mark(null); go({ ...seatView(b[1], b[2], p.x, p.z), fov: port() ? 78 : 66 }, 1900); } }
  addEventListener('keydown', e => { if (e.target.matches?.('input') || e.metaKey || e.ctrlKey || e.altKey) return; const m = c.mode === 'pie' || c.mode === 'juego'; if (!m) return; const k = e.code; if (/^(Key[WASD]|Arrow|Shift)/.test(k)) { keys.add(k); wake(); if (!/Shift/.test(k)) e.preventDefault(); return; } if (e.repeat) return; if (k === 'KeyE') usa(); else if (k === 'KeyV' && c.mode === 'pie') Y.fp = !Y.fp; else if (/^Digit[1-7]$/.test(k)) gesto(GESTOS[+k[5] - 1][0]); else if (jugando && k === 'KeyJ') pasa(); else if (jugando && k === 'Space') { tEsp = performance.now(); e.preventDefault(); } });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Space' && jugando && tEsp) { tira(.35 + (performance.now() - tEsp) / 900); tEsp = 0; } }); addEventListener('blur', () => keys.clear());
  { const pl = $('#palanca'), bo = $('#palanca i'); let id = null; const mv = e => { const r = pl.getBoundingClientRect(), R_ = r.width / 2; let x = (e.clientX - r.left - R_) / R_, y = (e.clientY - r.top - R_) / R_; const l = hypot(x, y); if (l > 1) { x /= l; y /= l; } ctl.jx = x; ctl.jy = -y; ctl.jr = l > .92; bo.style.transform = `translate(${x * 34}px,${y * 34}px)`; }; pl.addEventListener('pointerdown', e => { id = e.pointerId; pl.setPointerCapture(id); wake(); mv(e); e.preventDefault(); }); pl.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); for (const t of ['pointerup', 'pointercancel']) pl.addEventListener(t, () => { id = null; ctl.jx = ctl.jy = 0; ctl.jr = false; bo.style.transform = ''; }); pl.addEventListener('contextmenu', e => e.preventDefault()); }
  const lee = () => { const k = (...a) => a.some(x => keys.has(x)) ? 1 : 0; ctl.f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + (ctl.jy || 0); ctl.s = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + (ctl.jx || 0); ctl.run = !!(k('ShiftLeft', 'ShiftRight') || ctl.jr || ctl.sp); };

  // ---- Panel
  const mark = v => { st.view = v; for (const b of $$('[data-v]')) b.setAttribute('aria-pressed', b.dataset.v === v); $('#vista').textContent = names[v] ?? 'En la grada'; };
  const tween = (k, to, ms) => { for (let i = tw.length; i--;) if (tw[i].k === k) tw.splice(i, 1); tw.push({ k, a: st[k], b: to, t: 0, ms: calm ? 1 : ms }); };
  const lab = () => { $('#techo').textContent = st.roofTo ? 'Cerrar cubierta' : 'Abrir cubierta'; $('#campo').textContent = st.pitchTo ? 'Devolver césped' : 'Guardar césped'; }; st.roofTo = st.roof > .5; st.pitchTo = st.pitch > .5; lab();
  const roofBy = (v, ms = 6500) => { st.roofTo = v; tween('roof', +v, ms); lab(); }, pitchBy = (v, ms = 13000) => { st.pitchTo = v; tween('pitch', +v, ms); lab(); };
  for (const b of $$('[data-v]')) b.onclick = () => { stop(); const v = b.dataset.v; go(VIEWS[v](), v === 'campo' ? 2200 : 2600); mark(v); };
  $('#hora').value = st.h; const horaTxt = () => { const m = Math.round(lerp(15 * 60, 22.5 * 60, st.h) / 5) * 5; $('#reloj').textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; $('#hora').setAttribute('aria-valuetext', $('#reloj').textContent); }; horaTxt();
  $('#hora').oninput = e => { stop(); for (let i = tw.length; i--;) if (tw[i].k === 'h') tw.splice(i, 1); st.h = +e.target.value; horaTxt(); dirty(); };
  $('#techo').onclick = () => { stop(); if (c.mode === 'pie' && Y.reg === 'calle') { mark('aerea'); go(VIEWS.aerea()); } roofBy(!st.roofTo); };
  $('#campo').onclick = () => { stop(); if (!isIn(cam.position) || Y.reg === 'campo' || c.mode === 'juego') { Y.reg = 'grada'; mark(null); go({ ...seatView(2, 5, -38, -70), fov: port() ? 80 : 68 }); } pitchBy(!st.pitchTo); };
  let seq = null; const steps = [[0, () => { mark('calle'); tween('h', .5, 900); roofBy(true, 900); pitchBy(false, 900); go(VIEWS.calle(), 1200); }], [1600, () => { tween('h', .74, 11000); }], [12000, () => { mark('aerea'); go({ mode: 'orbit', tg: V(0, 34, 0), d: port() ? 400 : 245, yaw: .75, pit: .5, fov: 42 }, 5200); roofBy(false, 8000); tween('h', .88, 7000); }], [21500, () => { mark(null); go({ ...seatView(2, 5, -38, -70), fov: port() ? 80 : 68 }, 1, true); pitchBy(true, 12500); }], [35500, () => { pitchBy(false, 12000); stop(); }]];
  function stop() { if (!seq) return; seq = null; $('#play').textContent = 'Ver caer la noche'; $('#play').setAttribute('aria-pressed', false); }
  $('#play').onclick = () => { if (seq) return stop(); wake(); seq = { t: 0, i: 0 }; $('#play').textContent = 'Parar'; $('#play').setAttribute('aria-pressed', true); };
  $('#ajustes').onclick = () => { const o = $('#mas').hidden; $('#mas').hidden = !o; $('#ajustes').setAttribute('aria-expanded', o); document.body.classList.toggle('abierto', o); };
  $('#plegar').onclick = () => { const o = document.body.classList.toggle('limpio'); $('#plegar').textContent = o ? 'Mostrar controles' : 'Ocultar'; $('#plegar').setAttribute('aria-expanded', !o); };

  // ---- Postproceso
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 2 : 4 }), comp = new EffectComposer(R, rt), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .3, .5, 1.15); comp.addPass(new RenderPass(scene, cam)); let ao = null; if (!low) { ao = new GTAOPass(scene, cam, 256, 256); ao.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.3, thickness: 1.4, scale: 1.15, samples: 10, distanceFallOff: .6 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = .9; const hv = ao._overrideVisibility.bind(ao), rv = ao._restoreVisibility.bind(ao); let off = [], was = []; ao._overrideVisibility = () => { hv(); off = []; scene.traverse(o => { const m = o.material; if (m && (C.dyn.includes(o) || o.userData.vivo || m.transparent || m.alphaTest > 0 || m.isShaderMaterial)) off.push(o); }); was = off.map(o => o.visible); for (const o of off) o.visible = false; }; ao._restoreVisibility = () => { rv(); off.forEach((o, i) => { o.visible = was[i]; }); }; comp.addPass(ao); } comp.addPass(bloom); comp.addPass(new OutputPass());
  const refl = low ? null : new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: 960, textureHeight: 540, multisample: 0, clipBias: .003 }); if (refl) { refl.rotation.x = -PI / 2; refl.updateMatrixWorld(); refl.forceUpdate = true; GU.uRef.value = refl.getRenderTarget().texture; } let refOn = !!refl;
  const mirror = () => { const k = refOn && !isIn(cam.position) && cam.position.y < 30 && wet > .02; GU.uRefK.value = k ? 1 : 0; if (!k) return; const v = [C.ground, E.inside].map(o => [o, o.visible]); C.ground.visible = E.inside.visible = false; cam.updateMatrixWorld(); refl.onBeforeRender(R, scene, cam); for (const [o, a] of v) o.visible = a; GU.uRefM.value.copy(refl.material.uniforms.textureMatrix.value).multiply(invR); }; const invR = refl ? refl.matrixWorld.clone().invert().multiply(new THREE.Matrix4().makeRotationX(-PI / 2)) : null;
  const size = () => { const w = innerWidth, h = innerHeight; R.setPixelRatio(dpr); R.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

  // ---- Bucle
  let aoOn = !!ao, cercaT = 9, last = performance.now(), slow = 0, fr = 0, expN = 1, shadowT = 0, cel = 0, uTm = 0, pasoT = 0; const cercaP = V(0, 0, 9999), pv = V(0, 0, 0);
  const pinta = () => { const s = M.sec + 67 * 60; E.score(Math.floor(s / 60) % 90, Math.floor(s % 60), ...M.goals); $('#marca').textContent = `${M.goals[0]} - ${M.goals[1]}`; }; let marT = 0; pinta();
  function sombras(foco) { if (estatica) { estatica = 0; const L = vivos().map(o => [o, o.castShadow]); for (const [o] of L) o.castShadow = false; for (const o of fijos) o.castShadow = true; sun.shadow.needsUpdate = true; R.shadowMap.needsUpdate = true; R.setRenderTarget(null); R.render(scene, cam); for (const [o, v] of L) o.castShadow = v; for (const o of fijos) o.castShadow = false; } viv.target.position.copy(foco); viv.position.copy(foco).addScaledVector(sdir, 80); viv.updateMatrixWorld(); viv.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true; }
  function frame(now, fixed) {
    const dt = fixed ?? min(.05, (now - last) / 1000), real = now - last, mv = calm ? 0 : dt; last = now; uTP.value += mv; SK.u.t.value += mv; E.time.value += mv; GU.uTime.value += mv;
    if (seq) { seq.t += dt * 1000; while (seq && seq.i < steps.length && seq.t >= steps[seq.i][0]) steps[seq.i++][1](); }
    for (let i = tw.length; i--;) { const w = tw[i]; w.t += dt * 1000; const k = clamp(w.t / w.ms), e = w.k === 'pitch' ? k : k * k * (3 - 2 * k); st[w.k] = lerp(w.a, w.b, e); if (w.k === 'h') { $('#hora').value = st.h; horaTxt(); dirty(); } if (w.k === 'roof') { setRoof(); if (now - shadowT > 120 || k === 1) { shadowT = now; estatica = 1; dirty(); } } if (w.k === 'pitch') E.setPitch(st.pitch); if (k === 1) tw.splice(i, 1); }
    lee(); if (c.mode === 'pie' && !fly) Y.tick(dt, ctl, cel); else if (c.mode === 'pie') Y.tick(dt, { f: 0, s: 0 }, cel); else Y.tick(dt, { f: 0, s: 0 }, 0);
    if (c.mode === 'orbit' && !fly && !calm && !ptr.size && now - idle > 4000) c.yaw += dt * .022;
    const [p, q] = pose(c, dt); if (fly) { fly.t += dt * 1000; const k = clamp(fly.t / fly.ms), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, a = fly.p0.clone().lerp(fly.mid, e), b = fly.mid.clone().lerp(p, e); cam.position.copy(a.lerp(b, e)); cam.quaternion.copy(fly.q0).slerp(q, smooth(.05, .98, e)); cam.fov = lerp(fly.f0, c.fov, e); if (k === 1) { fly = null; cercaT = 9; ui(); } } else { cam.position.copy(p); cam.quaternion.copy(q); cam.fov += (c.fov - cam.fov) * min(1, dt * 12); } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const inn = isIn(cam.position); if (inn !== dentro) { dentro = inn; cercaT = 9; } const envIn = c.mode === 'pie' ? Y.reg !== 'calle' && Y.p.z < 80 : inn; for (const m of Y.mats) m.envMap = envIn ? rtI.texture : null; for (const m of Q.mats) m.envMap = inn ? rtI.texture : null;
    expN += ((inn ? expo[1] : expo[0]) - expN) * (fixed ? 1 : min(1, dt * 2.5)); R.toneMappingExposure = expN; bloom.strength = lerp(.08, inn ? .13 : .2, smooth(.45, .8, st.h));
    const cl = cam.position.y < 47 && !inn, tun = c.mode === 'pie' && Y.p.z < 96 && abs(Y.p.x - 30) < 9; E.inside.visible = !cl || !!fly || tun; for (const o of [...C.people, ...C.cars, ...C.trees]) o.visible = !inn; if (inn) Q.group.visible = true; if (E.blades) { E.blades.visible = inn && cam.position.y < 5 && st.pitch < .001; E.bladeCam.value.set(cam.position.x, cam.position.z); }
    // Partido y ambiente
    const campoOk = st.pitch < .01; M.group.visible = campoOk; if (campoOk && !calm || jugando) { M.eye = cam.position; if (E.inside.visible) M.tick(dt, { x: ctl.s, z: -ctl.f, run: ctl.run }); else M.sec += dt; } const cb = M.b.p, peli = !M.b.own ? 0 : abs(cb.x) > 34 ? .32 : .1, want = M.fiesta > 0 ? 1 : peli; cel += (want - cel) * min(1, dt * (want > cel ? 3 : .7)); for (const s of E.crowd) s.material.uniforms.uCel.value = calm ? 0 : cel;
    if (now - marT > 1000 || fixed) { marT = now; pinta(); } if (!calm) { E.led.map.offset.x += dt * .012; E.ads.map.offset.x += dt * .03; }
    SO.tick(dt, c.mode === 'pie' ? (Y.reg === 'calle' ? 0 : smooth(86, 58, Y.p.z)) : inn ? 1 : cam.position.y > 60 ? .25 : 0, cel);
    if (!inn) { C.eye.copy(cam.position); C.tick(mv, c.mode === 'pie' && Y.reg === 'calle' ? Y.p : null); } else if ((cercaT += dt) > .5) { cercaT = 0; E.cerca(cam.position, cel); }
    if (c.mode === 'pie' && Y.sp > .4) { pasoT += Y.sp * dt; if (pasoT > .74) { pasoT = 0; SO.paso(Y.reg === 'campo'); } }
    // Que se puede hacer aqui
    if ((uTm += dt) > .2) { uTm = 0; const h = c.mode === 'pie' && !fly ? Y.cerca(C.quien) : null; if ((h?.[1]) !== (hay?.[1])) { hay = h; if (h) { $('#usa').textContent = h[1]; $('#usa').dataset.k = h[0]; } ui(); } else hay = h; }
    if (bub) { pv.set(bub.o.x, bub.h, bub.o.z).project(cam); const g = $('#globo'); g.style.transform = `translate(-50%,-100%) translate(${(pv.x + 1) / 2 * innerWidth}px,${(1 - pv.y) / 2 * innerHeight}px)`; g.style.visibility = pv.z < 1 ? 'visible' : 'hidden'; }
    if (dirtyLight) light(); if (ao) ao.enabled = aoOn && !(c.mode === 'pie' && Y.reg === 'tunel') && cam.position.y < 60;
    sombras(c.mode === 'pie' ? Y.p : c.mode === 'juego' ? jl : pv.set(cam.position.x, 0, cam.position.z)); mirror(); comp.render(dt);
    if (fixed === undefined && document.visibilityState === 'visible' && fr++ > 40) { slow = real > 42 ? slow + 1 : max(0, slow - .5); if (slow > 24) { slow = 0; fr = 0; if (aoOn) aoOn = false; else if (refOn) refOn = false; else if (dpr > .8) { dpr = max(.75, dpr * .8); size(); } else if (Q.cap.l > 8) { Q.cap = { h: 2, m: 6, l: 8 }; Q.dist = Q.dist.map(d => d * .7); } } }
  }
  if (!VIEWS[st.view]) st.view = 'calle'; light(); go(VIEWS[st.view](), 1, true); mark(st.view); frame(performance.now(), 1 / 60); await say('Listo', 100); frame(performance.now(), 1 / 60);
  $('#carga').classList.add('fuera'); setTimeout(() => $('#carga').remove(), 900); idle = performance.now(); ui();
  if (!self.__manual) R.setAnimationLoop(t => frame(t)); self.__app = { frame, go, VIEWS, st, light, dirty, mark, setRoof, E, C, cam, seatView, R, c, steps, tap, look, V, Y, M, Q, P, keys, usa, ui, juega, jl, sim(n, dt = .033) { for (let i = 0; i < n; i++) { lee(); Y.tick(dt, c.mode === 'pie' ? ctl : { f: 0, s: 0 }, cel); M.tick(dt, { x: ctl.s, z: -ctl.f, run: ctl.run }); uTP.value += dt; C.tick(dt, Y.reg === 'calle' ? Y.p : null); } hay = Y.cerca(C.quien); if (hay) $('#usa').textContent = hay[1]; ui(); } };
  self.claude?.hot?.snapshot?.(() => ({ st: { h: st.h, roof: +st.roofTo, pitch: +st.pitchTo, view: st.view === 'aerea' ? 'aerea' : 'calle' } }));
}
const h = self.claude?.hot; h?.ready ? h.ready(start) : start(h?.data ?? {});
