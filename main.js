import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import * as G from './geo.js';
import { giro } from './planta.js';
import { stadium } from './estadio.js';
import { vueloLibre, album } from './camara.js';
import { recorrido } from './recorrido.js';
import { avance } from './pasillos.js';
import { visor, reloj } from './visor.js';
import { sky, reflejosUrbanos } from './atmosfera.js';
import { ahoraMadrid, diaSolar, textoHora } from './sol.js';
import { city, fachadas, GU } from './entorno.js';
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

// La cartografía local llega a 750 m. Desvanecerla en coordenadas del
// mundo evita llenar el horizonte de manzanas ficticias al mover la cámara.
THREE.ShaderChunk.fog_pars_vertex += '\nvarying vec2 planoXZ;\n';
THREE.ShaderChunk.fog_vertex += '\nplanoXZ = (cameraPosition + mvPosition.xyz * mat3(viewMatrix)).xz;\n';
THREE.ShaderChunk.fog_pars_fragment += '\nvarying vec2 planoXZ;\n';
THREE.ShaderChunk.fog_fragment += `
  #ifdef USE_FOG
    float bordeMapa = smoothstep(410., 730., max(abs(planoXZ.x),abs(planoXZ.y)));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, bordeMapa);
  #endif
`;

async function start(saved) {
  let R; try { R = new THREE.WebGLRenderer({ canvas: $('#lienzo'), antialias: false, powerPreference: 'high-performance' }); } catch { $('#paso').textContent = 'Este navegador no tiene activado WebGL, que hace falta para ver el estadio en 3D.'; $('#barra').hidden = true; return; }
  let dpr = min(devicePixelRatio, low ? 1.5 : 1.8); R.setPixelRatio(dpr); R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .1, 3000); scene.fog = new THREE.Fog('#fff', 185, 1640);
  await Promise.race([document.fonts.load('600 40px Outfit').then(() => document.fonts.load('700 40px Outfit')), new Promise(r => setTimeout(r, 2500))]).catch(() => { });
  let ph = 0; const J = u => fetch(u).then(r => r.json()), datos = Promise.all([J('zona.json'), new THREE.TextureLoader().loadAsync('suelo.png'), J('coche.json'), fachadas(low), people({ low, paso: k => { ph = k; if (st0) say('Llega la gente', 66 + k * 14); } })]); datos.catch(() => { }); let st0 = false;
  await say('Trazando el cielo de Madrid', 10); const SK = sky(); scene.add(SK.mesh);
  await say('Montando la piel de acero y las gradas', 20); const E = stadium({ low }); scene.add(E.group);
  st0 = true; await say('Llega la gente', 66 + ph * 14); const [zone, ground, coche, fach, P] = await datos; ground.anisotropy = 4;
  await say('Levantando el barrio', 82); const C = city({ low, zone, ground, coche, fach }); scene.add(C.group);
  await say('Llenando el estadio', 90); const Q = new Multitud(P, { low, R }); C.poblar(Q); E.poblar(Q); Q.finReparto(); const SO = sound();
  const near = zone.e.filter(e => hypot(...e[5]) < 520).map(e => { const P = e[0]; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of P) { a = min(a, x); b = max(b, x); c = min(c, z); d = max(d, z); } return [P, a, b, c, d]; }), inB = (x, z) => C.obstaculos.some(([a,b,r]) => (x-a)**2 + (z-b)**2 < (r+.28)**2) || near.some(([P, a, b, c, d]) => { if (x < a || x > b || z < c || z > d) return false; let q = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) q = !q; return q; });
  const M = new Partido(P, { SO, low, score: () => pinta() }); E.gear.add(M.group); M.onmsg = t => aviso(t, 2600); M.start();
  const Y = new Jugador(P, E, C, { inB, ST: C.ST, bares: C.bares }); scene.add(Y.group);
  await say('Encendiendo la luz', 96);

  // ---- Luces
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(low ? 2048 : 4096, low ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -215, right: 215, top: 190, bottom: -190, near: 50, far: 900 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = low ? .21 : .12; sun.shadow.radius = 1.65; sun.shadow.autoUpdate = false; scene.add(sun, sun.target);
  const viv = new THREE.DirectionalLight('#fff', 0); viv.castShadow = true; viv.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); const VR = low ? 16 : 26; Object.assign(viv.shadow.camera, { left: -VR, right: VR, top: VR, bottom: -VR, near: 1, far: 160 }); viv.shadow.bias = -.0006; viv.shadow.normalBias = .03; scene.add(viv, viv.target); const sdir = new THREE.Vector3(0, 1, 0);
  const pm = new THREE.PMREMGenerator(R), envS = new THREE.Scene(), sk2 = sky(); envS.add(sk2.mesh, reflejosUrbanos(zone, sk2)); sk2.u.env.value = 1;
  const inS = new THREE.Scene(), B = (c, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); inS.add(m); return m.material.color; };
  const eW = B('#fff', 20, 8, 16, 0, 1, 0), eO = B('#fff', 9, .1, 6.4, 0, 4.9, 0), eF = B('#fff', 14, .1, 11, 0, -2.9, 0), eL = [B('#fff', 12, .12, .7, 0, 4.7, 3.9), B('#fff', 12, .12, .7, 0, 4.7, -3.9), B('#fff', .7, .12, 7, 6.5, 4.7, 0), B('#fff', .7, .12, 7, -6.5, 4.7, 0)];
  let rtO, rtI, expo = [1, 1], wet = 0, dentro = false;
  const fechaInicial = ahoraMadrid().fecha.slice(0, 4) + '-03-20';
  const st = { h: 1140 / 1439, fecha: fechaInicial, mojado: false, roof: 1, pitch: 0, view: 'aerea', ...saved?.st }, tw = []; let dirtyLight = true, lastEnv = -9, estatica = 2;
  let dia = diaSolar(st.fecha), noche = 0;
  const minuto = () => Math.round(st.h * (dia.duracion - 1));
  const K = (arr, t) => { let i = 0; while (i < arr.length - 2 && t > arr[i + 1][0]) i++; const [a, x] = arr[i], [b, y] = arr[i + 1], k = clamp((t - a) / (b - a)); return Array.isArray(x) ? x.map((v, j) => lerp(v, y[j], k)) : lerp(x, y, k); };
  const peopleMats = () => [...Q.mats, ...Y.mats], fijaEnv = () => { for (const m of peopleMats()) { m.envMap = dentro ? rtI.texture : null; } };
  function light() {
    const dir = new THREE.Vector3(...dia.posicion(st.h * (dia.duracion - 1)));
    const altitude = Math.asin(dir.y) * 180 / PI;
    // Curva de color por elevación solar, incluidos los dos crepúsculos.
    const h = K([[-18,1],[-12,.86],[-6,.73],[0,.62],[7,.48],[18,.34],[49,0]], altitude);
    const nt = smooth(.59,.82,h);
    noche = smooth(.49,.72,h);
    const zen = K([[0,[.048,.21,.54]],[.44,[.06,.185,.44]],[.62,[.063,.127,.32]],[.73,[.022,.052,.17]],[.9,[.006,.012,.043]],[1,[.003,.006,.02]]],h);
    const hor = K([[0,[.72,.87,1.04]],[.4,[.70,.79,.94]],[.51,[.84,.68,.59]],[.62,[.77,.385,.26]],[.72,[.21,.154,.24]],[.86,[.057,.059,.102]],[1,[.032,.034,.064]]],h);
    const gl = K([[0,[.52,.47,.42]],[.4,[1,.69,.38]],[.54,[1.34,.66,.28]],[.64,[1,.34,.12]],[.74,[.18,.07,.06]],[.84,[0,0,0]]],h);
    for (const { u } of [SK,sk2]) {
      u.sun.value.copy(dir);
      u.zen.value.setRGB(...zen);
      u.hor.value.setRGB(...hor);
      u.gl.value.setRGB(...gl);
      u.night.value = nt;
    }
    const mo = altitude < -6;
    const sc = mo ? [.53,.67,1] : K([[0,[1,.96,.89]],[.4,[1,.83,.62]],[.54,[1,.65,.36]],[.62,[1,.39,.17]]],h);
    const si = mo ? smooth(.73,.92,h)*.15 : K([[0,4.35],[.4,5.25],[.5,4.8],[.59,2.4],[.63,0]],h);
    sun.color.setRGB(...sc);
    sun.intensity = si;
    const sd = mo ? new THREE.Vector3(-.4,.75,.5).normalize() : dir.clone().setY(max(dir.y,.015)).normalize();
    sun.target.position.set(0,10,0);
    sun.position.copy(sun.target.position).addScaledVector(sd,430);
    sdir.copy(sd);
    scene.fog.color.setRGB(...hor);
    scene.fog.far = lerp(1640,1270,nt);
    const art = smooth(.36, .74, h), op = lerp(.42, 1, st.roof), dl = lerp(1, 0, nt) * op, fl = art * 13;
    { const m = zen.reduce((a, b) => a + b) / 3; eO.setRGB(...zen.map((v, i) => (lerp(v, m, .72) * 1.4 + lerp(hor[i], (hor[0] + hor[1] + hor[2]) / 3, .45) * 1.5) * dl * 1.7)); } eW.setRGB(...[.17, .19, .25].map((v, i) => v * (dl * (.45 + hor[i] * .3) + art * .62))); eF.setRGB(...[.16, .27, .09].map(v => v * (dl * .5 + art * 1.5))); for (const c of eL) c.setRGB(fl * 1, fl * .97, fl * .92);
    E.flood.color.setRGB(1, .98, .94).multiplyScalar(lerp(.7, 7, art)); E.warm.color.set('#ffc27a').multiplyScalar(lerp(.12, 1.7, nt)); E.terrace.color.set('#c98a48').multiplyScalar(lerp(.12, .95, smooth(.5, .8, h))); E.glow.value = smooth(.5, .72, h); E.down.color.set('#ffe9c8').multiplyScalar(lerp(.6, 4.5, smooth(.5, .68, h))); E.gates.color.setScalar(lerp(.6, .8, smooth(.45, .7, h))); C.shop.emissiveIntensity = lerp(.12, 1.5, smooth(.5, .72, h)); C.busWin.emissiveIntensity = lerp(0, .8, smooth(.55, .72, h)); C.stallBulb.color.set('#fff0d0').multiplyScalar(lerp(.7, 7, smooth(.5, .68, h))); C.scarfM.emissiveIntensity = lerp(0, .5, smooth(.55, .72, h)); C.interior.value = lerp(.42, .95, smooth(.5, .72, h)); C.nums.color.setScalar(lerp(.8, 1.1, smooth(.45, .7, h))); C.cruz?.color.set('#19ff6a').multiplyScalar(lerp(.7, 2.2, smooth(.5, .72, h))); wet = +st.mojado; GU.uWet.value = wet; for (const m of C.rotulos || []) m.emissiveIntensity = lerp(.08, .75, smooth(.5, .7, h));
    for (const s of E.signs) s.emissiveIntensity = lerp(.18, .52, smooth(.55, .8, h)); for (const w of C.win) w.emissiveIntensity = lerp(0, 1.25, smooth(.52, .78, h)); C.bulb.color.set('#ffd9a0').multiplyScalar(lerp(.55, 5, smooth(.55, .7, h))); C.pool.opacity = smooth(.58, .82, h) * .26; scene.environmentIntensity = lerp(1, 2.1, nt); C.head.color.set('#fff6e4').multiplyScalar(lerp(.8, 5, smooth(.5, .7, h))); C.tail.color.set('#ff1c10').multiplyScalar(lerp(.35, 2.6, smooth(.5, .7, h)));
    E.vip.color.setScalar(lerp(.6, 1.15, art)); E.led.color.setScalar(lerp(.85, 1.5, art)); E.ads.color.setScalar(lerp(.8, 1.3, art)); E.video.color.setScalar(lerp(.95, 1.55, art));
    // Luz de los sprites: la misma que reciben los cuerpos 3D
    { const s = min(si, 5.2) * max(.25, sd.y) * .30, L = C.spr.material.uniforms.uL.value; L.setRGB(...[0, 1, 2].map(i => (zen[i] * .55 + hor[i] * .5) * lerp(.9, 1.5, nt) + sc[i] * s + nt * [.10, .075, .05][i])); const g = dl * .62 + art * .92; for (const M of E.crowd) M.material.uniforms.uL.value.setRGB(g, g * .985, g * .96); }
    expo = [K([[0, .78], [.4, .92], [.56, 1.02], [.68, 1.35], [.85, 1.5], [1, 1.5]], h), lerp(1.0, .95, art)];
    const now = performance.now(); if (now - lastEnv > 90 || !rtO || !tw.length) { lastEnv = now; dirtyLight = false; const a = pm.fromScene(envS, 0, .1, 100), b = pm.fromScene(inS, .02, .1, 100); rtO?.dispose(); rtI?.dispose(); rtO = a; rtI = b; scene.environment = a.texture; for (const m of [...E.inMats, ...M.mats]) { if (!m.envMap) m.needsUpdate = true; m.envMap = b.texture; m.envMapIntensity = m.userData.env ?? 1; } fijaEnv(); estatica = max(estatica, 1); }
  }
  Y.onmat = () => { if (rtI) fijaEnv(); };
  const setRoof = () => E.setRoof(st.roof), dirty = () => { dirtyLight = true; }; setRoof(); E.setPitch(st.pitch);
  // Sombras: las del edificio se calculan solo cuando cambia la luz
  const fijos = []; scene.traverse(o => { if (o.castShadow && o.isMesh && !o.userData.vivo) fijos.push(o); }); const vivos = () => { const L = []; scene.traverse(o => { if (o.userData.vivo && o.isMesh) L.push(o); }); return L; };

  // ---- Camara
  const V = (x, y, z) => new THREE.Vector3(x, y, z), port = () => innerWidth / innerHeight < .8;
  const c = { mode: 'orbit', tg: V(0, 24, 0), d: 330, yaw: .5, pit: .42, pos: V(0, 2, 0), fov: 42 };
  const look = (pos, to) => { const d = to.clone().sub(pos).normalize(); return { mode: 'look', pos, yaw: Math.atan2(-d.x, -d.z), pit: Math.asin(d.y) }; };
  const vuelo = vueloLibre();
  let preferencia = null, regreso = null;
  const pie = () => ({ mode: 'pie', fov: port() ? 74 : 60 });
  const aerial = () => {
    const aspect = innerWidth / innerHeight;
    // Mismo encuadre horizontal en pantallas estrechas sin alejar la cámara hasta las torres.
    const fov = clamp(2 * Math.atan(.47 / aspect) * 180 / PI, 34, 79);
    return { mode: 'orbit', tg: V(0, 15, -5), d: max(351, 165 / (aspect * Math.tan(fov * PI / 360))), yaw: .85, pit: .298, fov };
  };
  const VIEWS = { aerea: aerial,
    calle: () => { Y.sit = Y.act = null; Y.reg = 'calle'; Y.p.set(-17, 0, 134); Y.ry = Y.yaw = -.85; Y.pit = .247; Y.fp = false; Y.v = 0; return { ...pie(), fov: port() ? 78 : 65 }; },
    grada: () => { Y.irPasillo(0,35.4,49,7); Y.yaw = .28; return pie(); },
    campo: () => { Y.sit = null; Y.reg = 'campo'; Y.p.set(6, .03, 33); Y.yaw = .3; Y.pit = 0; Y.ry = 0; Y.fp = false; juega(true); return { mode: 'juego', fov: port() ? 66 : 50 }; } };
  const names = { libre: 'Cámara libre', aerea: 'Vista aérea', calle: 'En la explanada, junto a la Castellana', grada: 'En la grada baja', campo: 'Juegas con el equipo de blanco', tunel: 'Túnel de acceso · Simulación', cesped: 'Sobre el césped' };
  function seatView(i, k, x, z) { const t = TIERS[i], d = t.d + k * t.t + .5; let best = null, bd = 1e9; G.walk(d, E.seatStep, (X, Z, nx, nz, ais) => { const q = hypot(X - x, Z - z); if (!ais && q < bd) { bd = q; best = [X, Z, nx, nz]; } }); const [X, Z, nx, nz] = best, p = V(X - nx * .05, t.y + k * t.r + 1.25, Z - nz * .05); info(i, k, p); return { ...look(p, V(X * .1, i > 1 ? 4 : 2, Z * .1)), seat: true, nivel: i, fila: k }; }
  function info(i, k, p) { $('#dato').innerHTML = `<b>${TIERS[i].name}, fila ${k + 1}</b><span>A ${Math.round(hypot(p.x, p.z))} m del centro del campo y ${Math.round(p.y)} m de altura</span>`; }
  let fly = null, idle = 0; const jc = V(0, 8, 60), jl = V(0, 0, 0), e0 = new THREE.Euler(0, 0, 0, 'YXZ'), m0 = new THREE.Matrix4(), up = V(0, 1, 0);
  // Mantén las trayectorias aéreas por encima de las torres si cruzan la línea de visión.
  function inclinacion(s) {
    let a = s.pit;
    for (const [x, z, height] of C.torres) {
      const dx = x - s.tg.x, dz = z - s.tg.z;
      const along = dx * sin(s.yaw) + dz * cos(s.yaw);
      if (along <= 0) continue;
      const lado = abs(dx * cos(s.yaw) - dz * sin(s.yaw));
      const cerca = smooth(125, 34, lado) * smooth(along - 75, along - 24, s.d);
      a = max(a, cerca * Math.atan2(height + 6 - s.tg.y, along - 33));
    }
    return a;
  }
  const pose = (s, dt = .016, snap) => { if (s.mode === 'pie') { const [p, q] = Y.camara(cam, dt, snap); return [p.clone(), q.clone()]; } if (s.mode === 'juego') { const b = M.b.p, me = M.me, fx = me ? lerp(b.x, me.x, .5) : b.x, fz = me ? lerp(b.z, me.z, .5) : b.z, a = snap ? 1 : min(1, dt * 3.2); jl.x += (fx + 3 - jl.x) * a; jl.z += (fz * .85 - jl.z) * a; jc.set(clamp(jl.x, -44, 44), port() ? 13 : 10, jl.z + (port() ? 16 : 16.5)); return [jc.clone(), new THREE.Quaternion().setFromRotationMatrix(m0.lookAt(jc, V(clamp(jl.x, -47, 47), .6, jl.z - 1.5), up))]; } const p = V(), q = new THREE.Quaternion(); if (s.mode === 'orbit') { const angle = inclinacion(s); p.set(sin(s.yaw) * cos(angle), sin(angle), cos(s.yaw) * cos(angle)).multiplyScalar(s.d).add(s.tg); e0.set(-angle, s.yaw, 0); } else { p.copy(s.pos); e0.set(s.pit, s.yaw, 0); } return [p, q.setFromEuler(e0)]; };
  // Sigue el vuelo de la piel a la altura de los anfiteatros. El último
  // pasillo de los fondos llega al 96 % del radio exterior.
  const isIn = p => {
    if (p.y >= 54) return false;
    const t = Math.atan2(-p.z, p.x), r = G.rad(t);
    const retranqueo = G.hueco(t) * (1 - smooth(6, 12, p.y));
    return hypot(p.x, p.z) < r * (.905 + .072 * smooth(8, 34, p.y) - .05 * smooth(46, 52, p.y)) - retranqueo;
  };
  function go(s, ms = 2600, cut) { const p0 = cam.position.clone(), q0 = cam.quaternion.clone(), f0 = cam.fov; c.seat = false; Object.assign(c, s); $('#dato').hidden = !c.seat; if (s.mode !== 'juego') juega(false);
    vuelo.parar();
    vuelo.mando.seguir = false;
    if (s.mode !== 'libre') regreso = null;
    if (s.mode === 'pie' && preferencia !== null) Y.fp = preferencia;
    Y.group.visible = s.mode === 'pie' && !Y.fp;
    if (bub) { bub = null; $('#globo').hidden = true; }
    abre(false);
    hay = null;
    uTm = 1;
    $('#usa').dataset.k = '';
    if (s.mode !== 'pie' && s.mode !== 'libre') {
      Y.sit = null;
      E.reserva = s.seat ? { x: s.pos.x, y: s.pos.y - 1.25, z: s.pos.z } : null;
    }
     if (cut || calm) { const [p, q] = pose(c, 1, true); cam.position.copy(p); cam.quaternion.copy(q); cam.fov = c.fov; cam.updateProjectionMatrix(); fly = null; cercaT = 9; ui(); return; }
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
  const limitarGiro = limite => {
    const centro = Y.pasilloYaw ?? 0, d = Y.yaw - centro;
    Y.yaw = centro + clamp(Math.atan2(sin(d), cos(d)), -limite, limite);
  };
  let hay = null;
  function usa() {
    if (jugando) return salir();
    if (!hay || c.mode !== 'pie' || fly) return;
    const [k, , x] = hay;
    if (k === 'bufanda') {
      Y.scarf = true;
      Y.gesto('saluda');
      aviso('Ya llevas la bufanda puesta');
    } else if (k === 'quita') {
      Y.scarf = false;
      aviso('Bufanda guardada');
    } else if (k === 'habla') {
      C.hablar(x);
      Y.ry = Math.atan2(Y.p.x - x.x, Y.p.z - x.z);
      Y.gesto('habla');
      Y.act.d = 3;
      globo(x, Y.frase());
    } else if (k === 'bar') {
      Y.gesto('bebe');
      aviso((x.cafe ? 'Tu café, en ' : 'Marchando una caña en ') + x.n);
    } else if (k === 'sienta' && !Y.sit) {
      Y.sienta();
      const asiento = Y.sit;
      Y.pit = -Math.atan2(Y.p.y + 1.25, hypot(Y.p.x,Y.p.z));
      limitarGiro(1);
      cercaT = 9;
      setTimeout(() => {
        if (!asiento || Y.sit !== asiento || asiento.out || c.mode !== 'pie') return;
        if (preferencia === null) vistaPersona(true);
        aviso('Disfruta del partido. Puedes aplaudir o animar');
      }, calm ? 0 : 1500);
    } else if (k === 'levanta') {
      vistaPersona(preferencia ?? false);
      Y.levanta();
    } else if (k === 'campo') {
      Y.reg = 'campo';
      Y.p.set(Y.p.x, 1.6, 39.6);
      Y.ry = Y.yaw = 0;
      aviso('Estás en el césped del Bernabéu');
      reg('campo');
    } else if (k === 'sube') {
      Y.irPasillo(0,35.4,43.4,1);
      vistaPersona(preferencia ?? false);
      Y.yaw = Y.ry = PI;
      reg('grada');
    } else if (k === 'juega') {
      go({ mode: 'juego', fov: port() ? 66 : 50 }, 900);
      jl.set(M.b.p.x, 0, M.b.p.z);
      juega(true);
      mark('campo');
    }
    uTm = 1;
  }
  const salir = () => { const m = M.me; if (m) { Y.p.set(clamp(m.x, -50, 50), .03, clamp(m.z, -33, 36)); Y.ry = Y.yaw = m.ry; } Y.reg = 'campo'; Y.pit = 0; go(pie(), 900); mark('cesped'); };
  const reg = r => { cercaT = 9; if (c.mode === 'pie') { st.view = r; $('#vista').textContent = { calle: names.calle, tunel: names.tunel, grada: names.grada, campo: names.cesped }[r]; } }; Y.onreg = r => { reg(r); if (r === 'grada') aviso('Baja por las escaleras y elige asiento', 3400); if (r === 'tunel') aviso('Acceso simulado a la grada baja', 1800); };
  const fotos = album($('#lienzo'), aviso);
  function foto() {
    abre(false);
    keys.clear();
    vuelo.parar();
    fotos.pedir();
    const f = $('#flash');
    f.classList.remove('ya');
    void f.offsetWidth;
    f.classList.add('ya');
    SO.kick(2);
  }
  // El móvil fotografía lo que ve el personaje. La cámara del menú
  // conserva en cambio el encuadre completo, también en tercera persona.
  let fotoDesdeMovil = false;
  Y.onfoto = () => {
    fotoDesdeMovil = true;
    foto();
  };
  $('#captura').onclick = foto;

  function iniciarOla() {
    if (c.mode !== 'pie' || fly || Y.reg !== 'grada') return;
    abre(false);
    if (E.ola.x >= 0) { aviso('La ola ya está recorriendo la grada'); return; }
    E.ola.set(0, Math.atan2(Y.p.z, Y.p.x)/TAU);
    Y.gesto(Y.sit ? 'aplaude' : 'anima2');
    SO.roar(.55);
    cercaT = 9;
    aviso('¡La ola sale de tu sector!');
  }
  $('#ola').onclick = iniciarOla;
  function gesto(k) {
    if (jugando || c.mode !== 'pie' || fly) return;
    Y.gesto(k);
    if (k === 'saluda' && Y.reg === 'calle') {
      const vecino = C.saludar(Y.p, Y.yaw, cam);
      if (vecino) {
        Y.ry = Math.atan2(Y.p.x - vecino.x, Y.p.z - vecino.z);
        globo(vecino, '¡Hola!', 1800);
      }
    }
    if (/anima|aplaude/.test(k)) M.fiesta = max(M.fiesta || 0, .1);
    abre(false);
  }
  GESTOS.forEach(([k, t], i) => {
    const b = document.createElement('button');
    const tecla = (i + 1) % 10;
    b.dataset.gesto = k;
    b.setAttribute('aria-keyshortcuts', tecla);
    b.textContent = t;
    if (!touch) {
      const key = document.createElement('kbd');
      key.textContent = tecla;
      b.prepend(key);
    }
    b.onclick = () => gesto(k);
    $('#listaGestos').append(b);
  });
  function abre(v) {
    $('#ola').hidden = Y.reg !== 'grada';
    $('#gestos').hidden = !v;
    $('#acciones').setAttribute('aria-expanded', v);
  }
  $('#acciones').onclick = () => abre($('#gestos').hidden);
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('#gestos,#acciones')) abre(false);
  });

  function vistaPersona(primera) {
    Y.fp = primera;
    Y.group.visible = c.mode === 'pie' && !primera;
    cercaT = 9;
    ui();
  }
  function modoCamara(modo) {
    wake();
    abre(false);
    keys.clear();
    if (modo === 'libre') {
      if (c.mode === 'libre') return;
      if (c.mode === 'juego') salir();
      regreso = { vista: st.view, titulo: $('#vista').textContent, estado: { ...c }, fp: Y.fp };
      go(vuelo.desde(cam), 0, true);
      mark('libre');
      return;
    }
    const primera = modo === 'primera';
    preferencia = primera;
    if (c.mode === 'libre' && regreso?.estado.mode === 'pie') {
      const r = regreso;
      go(r.estado, 0, true);
      mark(r.vista);
      $('#vista').textContent = r.titulo;
    } else if (c.mode === 'juego') {
      salir();
    } else if (c.mode !== 'pie') {
      const v = isIn(cam.position) ? 'grada' : 'calle';
      go(VIEWS[v](), 950);
      mark(v);
    }
    vistaPersona(primera);
    aviso(primera ? 'Primera persona' : 'Con personaje', 1200);
  }
  function volver() {
    if (regreso && regreso.estado.mode !== 'pie') {
      const r = regreso;
      keys.clear();
      go(r.estado, 0, true);
      mark(r.vista);
      $('#vista').textContent = r.titulo;
      return;
    }
    modoCamara((regreso?.fp ?? preferencia) ? 'primera' : 'tercera');
  }
  function cambiarCamara() {
    if (c.mode === 'libre') return volver();
    modoCamara(c.mode === 'pie' && Y.fp ? 'tercera' : 'primera');
  }
  for (const b of $$('[data-modo]')) b.onclick = () => modoCamara(b.dataset.modo);
  $('#camara').onclick = cambiarCamara;
  $('#volver').onclick = volver;
  function seguimiento(v) {
    vuelo.mando.seguir = v;
    $('#seguir').setAttribute('aria-pressed', v);
    $('#seguir').textContent = v ? 'Dejar de seguir' : 'Seguir balón';
  }
  function sobreCampo() {
    if (st.pitchTo) pitchBy(false, 900);
    vuelo.parar();
    seguimiento(false);
    c.pos.set(-24, 9.5, 24);
    c.fov = port() ? 77 : 63;
    vuelo.enfocar(c, V(0, 0, 0), 1);
    cercaT = 9;
  }
  // Cuatro lugares de la web del club y dos referencias de OpenStreetMap. Los encuadres son virtuales.
  const fachadasEstadio = {
    principal: [[-25, 16, 179], [19, 26, 104], 58],
    plaza: [[119, 26, -206], [49, 26, -98], 60],
    oeste: [[-124, 34, 158], [-48, 29, 86], 68],
    este: [[-141, 38, -127], [-78, 26, -81], 75],
    bus: [[10, 1.63, 173], [16, 2.45, 168], 64],
    torre: [[58, 42, 165], [184, 53, 264], 62]
  };
  for (const b of $$('[data-lugar]')) b.onclick = () => {
    modoCamara('libre');
    const [pos, destino, fov] = fachadasEstadio[b.dataset.lugar];
    vuelo.parar();
    seguimiento(false);
    c.pos.set(...pos);
    c.fov = port() ? 85 : fov;
    cam.fov = c.fov;
    cam.updateProjectionMatrix();
    vuelo.enfocar(c, V(...destino), 1);
    cercaT = 9;
    aviso(b.textContent);
  };
  $('#pista').onclick = sobreCampo;
  $('#seguir').onclick = () => {
    if (!isIn(c.pos) || st.pitchTo) sobreCampo();
    seguimiento(!vuelo.mando.seguir);
    if (vuelo.mando.seguir) vuelo.enfocar(c, M.b.p, 1);
  };
  for (const [id, sentido] of [['subir',1],['bajar',-1]]) {
    const b = $('#' + id);
    b.onpointerdown = e => {
      b.setPointerCapture(e.pointerId);
      vuelo.mando.altura = sentido;
    };
    b.onlostpointercapture = b.onpointerup = b.onpointercancel = () => {
      if (vuelo.mando.altura === sentido) vuelo.mando.altura = 0;
    };
    b.onclick = e => {
      if (!e.detail) c.pos.y = clamp(c.pos.y + sentido, .35, 360);
    };
  }
  function ui() {
    const orbit = c.mode === 'orbit', libre = c.mode === 'libre';
    const p = c.mode === 'pie' && !fly, j = c.mode === 'juego';
    const modo = libre ? 'libre' : c.mode === 'pie' ? Y.fp ? 'primera' : 'tercera' : null;
    for (const b of $$('[data-modo]')) b.setAttribute('aria-pressed', b.dataset.modo === modo);
    $('#objetivo span').textContent = ({ libre: 'Cámara libre', primera: 'Primera persona', tercera: 'Con personaje' })[modo] ?? 'Cámara';
    $('#orbita').hidden = !orbit;
    $('#guia').textContent = orbit ? (touch ? 'Arrastra para girar · Pellizca para acercar' : 'Arrastra para girar · Rueda para acercar') :
      libre ? (touch ? 'Usa la palanca y las flechas de altura' : 'W A S D para volar · E subir · Q bajar') :
      c.mode === 'look' ? 'Elige otra butaca en la grada' :
      p && !touch && innerWidth <= 1160 ? 'W A S D para andar · Arrastra para mirar' : '';
    $('#mando').hidden = !(p || j || libre);
    $('#acciones').hidden = !p;
    if (!p) abre(false);
    $('#jbot').hidden = $('#marca').hidden = !j;
    $('#altura').hidden = $('#vuelo').hidden = !libre;
    if (libre) {
      seguimiento(vuelo.mando.seguir);
      $('#volver').textContent = regreso?.estado.mode === 'pie' ? 'Volver a pie' : 'Volver a la vista';
    }
    $('#palanca').hidden = !((p || j || libre) && touch);
    $('#ayuda').hidden = touch || !(p || j) || Date.now() - t00 > 45000 && ayVista;
    $('#ayuda').innerHTML = j ? '<b>W A S D</b> moverte <b>Mayús</b> esprintar <b>J</b> pasar o cambiar <b>Espacio</b> tirar <b>E</b> salir' :
      '<b>W A S D</b> andar <b>Mayús</b> correr <b>E</b> usar <b>1–0</b> gestos <b>V</b> cámara <b>F</b> volar';
    $('#usa').hidden = !(j || (p && hay));
    if (j) $('#usa').textContent = 'Dejar de jugar';
  }
  const t00 = Date.now(); let ayVista = false; setTimeout(() => { ayVista = true; ui(); }, 45500);
  $('#usa').onclick = usa; $('#pasa').onclick = pasa; { const b = $('#tira'); let t = 0; b.addEventListener('pointerdown', e => { t = performance.now(); e.preventDefault(); }); b.addEventListener('pointerup', () => tira(.35 + (performance.now() - t) / 900)); } $('#sprint').addEventListener('pointerdown', e => { ctl.sp = true; e.preventDefault(); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) $('#sprint').addEventListener(t, () => { ctl.sp = false; });
  $('#quien').onclick = () => { Y.elige(Y.i + 1); $('#quien').textContent = 'Personaje: ' + Y.nombre; $('#camiseta').hidden = !Y.a.A.tinte; }; $('#quien').textContent = 'Personaje: ' + Y.nombre; $('#camiseta').onclick = () => { Y.blanca = !Y.blanca; Y.ropa(); $('#camiseta').textContent = Y.blanca ? 'Camiseta blanca' : 'Camiseta oscura'; };

  // ---- Entrada
  const cv = $('#lienzo'), ptr = new Map(), keys = new Set(); let moved = 0, pinch = 0, tEsp = 0;
  const wake = () => { idle = performance.now(); stop(); };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; wake(); cv.focus({ preventScroll: true }); });
  cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); moved += abs(dx) + abs(dy); idle = performance.now(); if (fly) return;
    if (ptr.size === 2 && c.mode !== 'pie') { const [a, b] = [...ptr.values()], d = hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; return; }
    if (c.mode === 'pie') { const k = touch ? .0062 : .0042; Y.yaw -= dx * k; Y.pit = clamp(Y.pit - dy * k * .7, -.75, .85); if (Y.sit) limitarGiro(1.7); return; } if (c.mode === 'juego') return;
    if (c.mode === 'libre' && vuelo.mando.seguir) seguimiento(false);
    const k = c.mode === 'orbit' ? .0052 : .0021 * c.fov / 42; c.yaw += (c.mode === 'orbit' ? -1 : 1) * dx * k; c.pit = c.mode === 'orbit' ? clamp(c.pit + dy * k * .8, .03, 1.45) : clamp(c.pit + dy * k, -1.3, 1.4); });
  const upp = e => { if (!ptr.delete(e.pointerId)) return; if (e.type === 'pointerup' && moved < 7 && !fly) tap(e); }; cv.addEventListener('pointerup', upp); cv.addEventListener('pointercancel', upp);
  const zoom = f => { if (c.mode === 'orbit') c.d = clamp(c.d * f, 60, 760); else if (c.mode === 'pie') { Y.dist = clamp(Y.dist * f, 1.6, 8); } else if (c.mode === 'look' || c.mode === 'libre') c.fov = clamp(c.fov * f, 16, 82); };
  cv.addEventListener('wheel', e => { e.preventDefault(); wake(); if (!fly) zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0013)); }, { passive: false });
  const ray = new THREE.Raycaster();
  function tap(e) { if (c.mode === 'juego' || c.mode === 'libre') return; const r = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); if (!isIn(cam.position) || (c.mode === 'pie' && Y.reg !== 'campo' && !Y.sit)) return; const hit = ray.intersectObjects(E.stands, false)[0]; if (!hit || hit.object !== E.stands[0]) return;
    const p = hit.point; let b = null; TIERS.forEach((t, i) => { const dx = max(abs(p.x) - 53.5, 0), dz = max(abs(p.z) - 35.5, 0), d = (dx && dz ? hypot(dx, dz) : max(abs(p.x) - 53.5, abs(p.z) - 35.5)) - 7, k = Math.floor((d - t.d) / t.t + 1e-3); if (k >= 0 && k < t.n) { const q = abs(p.y - (t.y + k * t.r)); if (q < 1.1 && (!b || q < b[0])) b = [q, i, k]; } }); if (b) { mark(null); go({ ...seatView(b[1], b[2], p.x, p.z), fov: port() ? 78 : 66 }, 1900); } }
  addEventListener('keydown', e => {
    if ($('dialog[open]') || e.target.matches?.('input,select') || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.code, libre = c.mode === 'libre';
    if (!e.repeat) {
      if (k === 'KeyF') return libre ? volver() : modoCamara('libre');
      if (k === 'KeyV') return cambiarCamara();
      if (k === 'KeyP') return foto();
    }
    if (!libre && c.mode !== 'pie' && c.mode !== 'juego') return;
    if (/^(Key[WASD]|Arrow|Shift)/.test(k) || (libre && /^(KeyQ|KeyE)$/.test(k))) {
      keys.add(k);
      wake();
      if (!k.startsWith('Shift')) e.preventDefault();
      return;
    }
    if (e.repeat || libre) return;
    if (k === 'KeyE') usa();
    else if (k === 'KeyO') iniciarOla();
    else if (/^Digit[0-9]$/.test(k)) gesto(GESTOS[(+k[5] + 9) % 10][0]);
    else if (jugando && k === 'KeyJ') pasa();
    else if (jugando && k === 'Space') { tEsp = performance.now(); e.preventDefault(); }
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Space' && jugando && tEsp) { tira(.35 + (performance.now() - tEsp) / 900); tEsp = 0; } }); addEventListener('blur', () => {
    keys.clear(); vuelo.parar();
    ctl.jx = ctl.jy = 0;
    ctl.jr = ctl.sp = false;
    $('#palanca i').style.transform = '';
  });
  { const pl = $('#palanca'), bo = $('#palanca i'); let id = null; const mv = e => { const r = pl.getBoundingClientRect(), R_ = r.width / 2; let x = (e.clientX - r.left - R_) / R_, y = (e.clientY - r.top - R_) / R_; const l = hypot(x, y); if (l > 1) { x /= l; y /= l; } ctl.jx = x; ctl.jy = -y; ctl.jr = l > .92; bo.style.transform = `translate(${x * 34}px,${y * 34}px)`; }; pl.addEventListener('pointerdown', e => { id = e.pointerId; pl.setPointerCapture(id); wake(); mv(e); e.preventDefault(); }); pl.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); for (const t of ['pointerup', 'pointercancel']) pl.addEventListener(t, () => { id = null; ctl.jx = ctl.jy = 0; ctl.jr = false; bo.style.transform = ''; }); pl.addEventListener('contextmenu', e => e.preventDefault()); }
  const lee = () => { const k = (...a) => a.some(x => keys.has(x)) ? 1 : 0; ctl.f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + (ctl.jy || 0); ctl.s = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + (ctl.jx || 0); ctl.run = !!(k('ShiftLeft', 'ShiftRight') || ctl.jr || ctl.sp); };

  // ---- Panel
  const mark = v => { st.view = v; for (const b of $$('[data-v]')) b.setAttribute('aria-pressed', b.dataset.v === v); $('#vista').textContent = names[v] ?? 'En la grada'; };
  const tween = (k, to, ms) => { for (let i = tw.length; i--;) if (tw[i].k === k) tw.splice(i, 1); tw.push({ k, a: st[k], b: to, t: 0, ms: calm ? 1 : ms }); };
  const lab = () => { $('#techo').textContent = st.roofTo ? 'Cerrar cubierta' : 'Abrir cubierta'; $('#campo').textContent = st.pitchTo ? 'Devolver césped' : 'Guardar césped'; }; st.roofTo = st.roof > .5; st.pitchTo = st.pitch > .5; lab();
  const roofBy = (v, ms = 6500) => { st.roofTo = v; tween('roof', +v, ms); lab(); }, pitchBy = (v, ms = 13000) => { st.pitchTo = v; tween('pitch', +v, ms); lab(); };
  for (const b of $$('[data-v]')) b.onclick = () => { stop(); const v = b.dataset.v; go(VIEWS[v](), v === 'campo' ? 2200 : 2600); mark(v); };
  const hora = $('#hora'), fecha = $('#fecha');
  function horaTxt() {
    const m = minuto(), texto = textoHora(dia.civil(m));
    reloj(texto, m < dia.salida || m >= dia.puesta);
    $('#horaElegida').textContent = texto;
  }
  function calendario() {
    fecha.value = st.fecha;
    const fin = dia.duracion - 1;
    hora.step = 1 / fin;
    hora.value = st.h;
    const marcas = [dia.salida, dia.transcurrido(14 * 60), dia.puesta, fin - 44];
    $$('[data-h]').forEach((boton, i) => {
      boton.dataset.h = marcas[i] / fin;
      boton.querySelector('small').textContent = textoHora(dia.civil(marcas[i]));
    });
    hora.style.setProperty('--alba', (100 * dia.salida / fin) + '%');
    hora.style.setProperty('--ocaso', (100 * dia.puesta / fin) + '%');
    horaTxt();
  }
  function cambiarHora(h) {
    stop();
    for (let i = tw.length; i--;) if (tw[i].k === 'h') tw.splice(i, 1);
    st.h = h;
    hora.value = h;
    horaTxt();
    dirty();
  }
  function elegirFecha(valor, minutos, utc) {
    st.fecha = valor;
    dia = diaSolar(valor);
    const m = utc == null ? dia.transcurrido(minutos) : dia.desdeUTC(utc);
    cambiarHora(m / (dia.duracion - 1));
    calendario();
  }
  fecha.onchange = () => {
    if (!fecha.value || !fecha.validity.valid) { fecha.value = st.fecha; return; }
    elegirFecha(fecha.value, dia.civil(minuto()));
  };
  $('#ahora').onclick = () => {
    const hoy = ahoraMadrid();
    elegirFecha(hoy.fecha, hoy.minutos, hoy.utc);
  };
  hora.oninput = () => cambiarHora(+hora.value);
  $('#mojado').checked = st.mojado;
  $('#mojado').onchange = e => { st.mojado = e.target.checked; dirty(); };
  calendario();
  const alOcaso = desfase => clamp((dia.puesta + desfase) / (dia.duracion - 1));
  $('#techo').onclick = () => { stop(); if (c.mode === 'pie' && Y.reg === 'calle') { mark('aerea'); go(VIEWS.aerea()); } roofBy(!st.roofTo); };
  $('#campo').onclick = () => { stop(); if (c.mode === 'libre') seguimiento(false); else if (!isIn(cam.position) || Y.reg === 'campo' || c.mode === 'juego') { mark(null); go({ ...seatView(2, 5, -38, -70), fov: port() ? 80 : 68 }); } pitchBy(!st.pitchTo); };
  let seq = null; const steps = [[0, () => { mark('calle'); tween('h', alOcaso(-52), 900); roofBy(true, 900); pitchBy(false, 900); go(VIEWS.calle(), 1200); }], [1600, () => { tween('h', alOcaso(36), 11000); }], [12000, () => { mark('aerea'); go({ mode: 'orbit', tg: V(0, 34, 0), d: port() ? 400 : 245, yaw: .75, pit: .5, fov: 42 }, 5200); roofBy(false, 8000); tween('h', alOcaso(112), 7000); }], [21500, () => { mark(null); go({ ...seatView(2, 5, -38, -70), fov: port() ? 80 : 68 }, 1, true); pitchBy(true, 12500); }], [35500, () => { pitchBy(false, 12000); stop(); }]];
  function stop() { if (!seq) return; seq = null; $('#play').textContent = 'Ver caer la noche'; $('#play').setAttribute('aria-pressed', false); }
  $('#play').onclick = () => { if (seq) return stop(); wake(); seq = { t: 0, i: 0 }; $('#play').textContent = 'Parar'; $('#play').setAttribute('aria-pressed', true); };

  visor({
    zoom: scale => { wake(); zoom(scale); },
    north: () => { wake(); go({ ...c, yaw: PI / 2 + giro }, 650); },
    sound: () => SO.toggle()
  });
  const aguja = $('#norte i');

  recorrido({
    actual() {
      wake();
      keys.clear();
      vuelo.parar();
      abre(false);
      if (c.seat) return { nivel: c.nivel, fila: c.fila, x: c.pos.x, z: c.pos.z };
      if (c.mode === 'pie' && Y.reg === 'grada') {
        const { nivel, pasillo, p } = Y, t = TIERS[nivel];
        return { nivel, fila: Math.floor(avance(t,pasillo,p.x,p.z)/t.t), x: p.x, z: p.z };
      }
      return { nivel: 0, fila: 7, x: 35.4, z: 49 };
    },
    situar(nivel, p, fila) {
      Y.irPasillo(nivel, p.x, p.z, fila);
      go(pie(), 0, true);
      mark('grada');
      $('#vista').textContent = TIERS[nivel].name;
    },
    acceso() {
      Y.sit = Y.act = E.reserva = null;
      Y.reg = 'tunel';
      Y.a.play('parado', { fade: .01 });
      Y.p.set(30,0,85.99);
      Y.pit = .11;
      Y.yaw = Y.ry = Y.v = 0;
      Y.fp = true;
      go(pie(),0,true);
      mark('tunel');
    }
  });

  // ---- Postproceso
  const rt = new THREE.WebGLRenderTarget(4,4,{
    type: THREE.HalfFloatType, samples: low ? 2 : 4,
    depthTexture: low ? null : new THREE.DepthTexture(4,4)
  });
  const comp = new EffectComposer(R,rt);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256,256),.3,.5,1.15);
  comp.addPass(new RenderPass(scene,cam));
  let ao = null;
  if (!low) {
    ao = new GTAOPass(scene,cam,256,256);
    // Usar la profundidad del fotograma, incluidos pelo y cuerpos animados.
    // Una segunda pasada sin público estampaba las sombras de las butacas
    // en las camisetas. El compositor intercambia los dos búferes al dibujar.
    const renderAO = ao.render.bind(ao);
    ao.render = (renderer,write,read,dt,mask) => {
      if (ao.depthTexture !== read.depthTexture) ao.setGBuffer(read.depthTexture);
      renderAO(renderer,write,read,dt,mask);
    };
    ao.updateGtaoMaterial({radius: .92, distanceExponent: 1.3, thickness: .5, scale: 1, samples: 10, distanceFallOff: .6});
    ao.updatePdMaterial({lumaPhi: 10,depthPhi: 2,normalPhi: 3,radius: 5,rings: 2,samples: 8});
    ao.blendIntensity = .68;
    comp.addPass(ao);
  }
  comp.addPass(bloom);
  comp.addPass(new OutputPass());
  const refl = low ? null : new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: 960, textureHeight: 540, multisample: 0, clipBias: .003 }); if (refl) { refl.rotation.x = -PI / 2; refl.updateMatrixWorld(); refl.forceUpdate = true; GU.uRef.value = refl.getRenderTarget().texture; } let refOn = !!refl;
  const mirror = () => { const k = refOn && !isIn(cam.position) && cam.position.y < 30 && wet > .02; GU.uRefK.value = k ? 1 : 0; if (!k) return; const v = [C.ground, E.inside].map(o => [o, o.visible]); C.ground.visible = E.inside.visible = false; cam.updateMatrixWorld(); refl.onBeforeRender(R, scene, cam); for (const [o, a] of v) o.visible = a; GU.uRefM.value.copy(refl.material.uniforms.textureMatrix.value).multiply(invR); }; const invR = refl ? refl.matrixWorld.clone().invert().multiply(new THREE.Matrix4().makeRotationX(-PI / 2)) : null;
  let prevAerial = aerial();
  const size = () => {
    const w = innerWidth, h = innerHeight, view = aerial();
    if (c.mode === 'orbit') {
      c.d = clamp(c.d * view.d / prevAerial.d, 60, 760);
      c.fov = view.fov;
    }
    prevAerial = view;
    R.setPixelRatio(dpr); R.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

  // ---- Bucle
  let aoOn = !!ao, cercaT = 9, last = performance.now(), slow = 0, fr = 0, expN = 1, shadowT = 0, cel = 0, uTm = 0, pasoT = 0; const cercaP = V(0, 0, 9999), pv = V(0, 0, 0);
  const pinta = () => { const s = M.sec + 67 * 60; E.score(Math.floor(s / 60) % 90, Math.floor(s % 60), ...M.goals); $('#marca').textContent = `${M.goals[0]} - ${M.goals[1]}`; }; let marT = 0; pinta();
  // El sol solo necesita su mapa de profundidad, no otra imagen a resolución completa.
  const pruebaSombras = new THREE.WebGLRenderTarget(1,1,{ type: THREE.HalfFloatType });
  function sombras(foco) { if (estatica) { estatica = 0; const L = vivos().map(o => [o, o.castShadow]); for (const [o] of L) o.castShadow = false; for (const o of fijos) o.castShadow = true; sun.shadow.needsUpdate = true; R.shadowMap.needsUpdate = true; R.setRenderTarget(pruebaSombras); R.render(scene, cam); R.setRenderTarget(null); for (const [o, v] of L) o.castShadow = v; for (const o of fijos) o.castShadow = false; } viv.target.position.copy(foco); viv.position.copy(foco).addScaledVector(sdir, 80); viv.updateMatrixWorld(); viv.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true; }
  function frame(now, fixed) {
    const dt = fixed ?? min(.05, (now - last) / 1000), real = now - last, mv = calm ? 0 : dt; last = now; uTP.value += mv; SK.u.t.value += mv; E.time.value += mv; GU.uTime.value += mv;
    if (seq) { seq.t += dt * 1000; while (seq && seq.i < steps.length && seq.t >= steps[seq.i][0]) steps[seq.i++][1](); }
    for (let i = tw.length; i--;) { const w = tw[i]; w.t += dt * 1000; const k = clamp(w.t / w.ms), e = w.k === 'pitch' ? k : k * k * (3 - 2 * k); st[w.k] = lerp(w.a, w.b, e); if (w.k === 'h') { $('#hora').value = st.h; horaTxt(); dirty(); } if (w.k === 'roof') { setRoof(); if (now - shadowT > 120 || k === 1) { shadowT = now; estatica = 1; dirty(); } } if (w.k === 'pitch') E.setPitch(st.pitch); if (k === 1) tw.splice(i, 1); }
    lee();
    if (c.mode === 'libre' && !fly && !$('dialog[open]')) {
      vuelo.mover(c, dt, ctl, keys, M.b.p, calm);
      const valor = Math.round(c.pos.y) + ' m';
      if ($('#altura output').textContent !== valor) $('#altura output').textContent = valor;
    }
    if (c.mode === 'pie') {
      const sentada = !!Y.sit;
      Y.tick(dt, fly ? { f: 0, s: 0 } : ctl, cel);
      if (sentada && !Y.sit && preferencia === null) vistaPersona(false);
    }
    if (E.ola.x >= 0) {
      E.ola.x += dt;
      if (E.ola.x > 14.2) E.ola.x = -1;
      for (const publico of E.crowd) publico.material.uniforms.uOla.value.copy(E.ola);
    }
    if (c.mode === 'orbit' && !fly && !calm && !ptr.size && now - idle > 7500) c.yaw += dt * .012;
    const [p, q] = pose(c, dt); if (fly) { fly.t += dt * 1000; const k = clamp(fly.t / fly.ms), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, a = fly.p0.clone().lerp(fly.mid, e), b = fly.mid.clone().lerp(p, e); cam.position.copy(a.lerp(b, e)); cam.quaternion.copy(fly.q0).slerp(q, smooth(.05, .98, e)); cam.fov = lerp(fly.f0, c.fov, e); if (k === 1) { fly = null; cercaT = 9; ui(); } } else { cam.position.copy(p); cam.quaternion.copy(q); cam.fov += (c.fov - cam.fov) * min(1, dt * 12); } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (fotoDesdeMovil && c.mode === 'pie') {
      Y.group.visible = false;
      cam.position.copy(Y.p);
      cam.position.y += Y.sit ? 1.23 : 1.62;
      cam.rotation.set(Y.pit, Y.yaw, 0, 'YXZ');
      cam.updateMatrixWorld();
      cercaT = 9;
    }
    if (c.mode === 'orbit') aguja.style.transform = 'rotate(' + (c.yaw - PI / 2 - giro) + 'rad)';
    const inn = (c.mode === 'pie' && Y.reg !== 'calle' && !fly) || isIn(cam.position); if (inn !== dentro) { dentro = inn; cercaT = 9; } const envIn = c.mode === 'pie' ? Y.reg !== 'calle' && Y.p.z < 80 : inn; for (const m of Y.mats) m.envMap = envIn ? rtI.texture : null; for (const m of Q.mats) m.envMap = inn ? rtI.texture : null;
    expN += ((inn ? expo[1] : expo[0]) - expN) * (fixed ? 1 : min(1, dt * 2.5)); R.toneMappingExposure = expN; bloom.strength = lerp(.08, inn ? .13 : .2, noche);
    const cl = cam.position.y < 47 && !inn, tun = c.mode === 'pie' && Y.p.z < 96 && abs(Y.p.x - 30) < 9; E.inside.visible = (!cl || !!fly || tun) && (inn || st.roof > .001 || !!fly); for (const o of [...C.people, ...C.cars, ...C.trees]) o.visible = !inn; if (inn) Q.group.visible = true; if (E.blades) { E.blades.visible = inn && cam.position.y < 5 && st.pitch < .001; E.bladeCam.value.set(cam.position.x, cam.position.z); }
    // Partido y ambiente
    const campoOk = st.pitch < .01; M.group.visible = campoOk; if (campoOk && E.inside.visible) {
      M.eye = cam.position;
      if (calm && !jugando) M.pinta(0);
      else M.tick(dt, { x: ctl.s, z: -ctl.f, run: ctl.run });
      E.partido?.(M);
    } else if (campoOk && !calm) M.sec += dt;
    const cb = M.b.p, peli = !M.b.own ? 0 : abs(cb.x) > 34 ? .32 : .1, want = M.fiesta > 0 ? 1 : peli; cel += (want - cel) * min(1, dt * (want > cel ? 3 : .7)); for (const s of E.crowd) s.material.uniforms.uCel.value = calm ? 0 : cel;
    if (now - marT > 1000 || fixed) { marT = now; pinta(); } if (!calm) { E.led.map.offset.x += dt * .012; E.ads.map.offset.x += dt * .03; }
    SO.tick(dt, c.mode === 'pie' ? (Y.reg === 'calle' ? 0 : smooth(86, 58, Y.p.z)) : inn ? 1 : cam.position.y > 60 ? .25 : 0, cel);
    if (!inn) {
      C.eye.copy(cam.position);
      C.tick(mv, c.mode === 'pie' && Y.reg === 'calle' ? Y.p : null);
    } else {
      const rampa = c.mode === 'libre' && abs(cam.position.x-30) < 2.1 &&
        cam.position.z > 57.7 && cam.position.z < 86 &&
        abs(cam.position.y - E.tunnelY(cam.position.z) - 1.38) < 1.38;
      const enTunel = rampa || (c.mode === 'pie' && Y.reg === 'tunel');
      if ((cercaT += dt) > (E.ola.x >= 0 ? .18 : .36) || enTunel) {
        cercaT = 0;
        E.cerca(cam.position, cel, enTunel, cam);
      }
    }
    if (c.mode === 'pie' && Y.sp > .4) { pasoT += Y.sp * dt; if (pasoT > .74) { pasoT = 0; SO.paso(Y.reg === 'campo'); } }
    // Que se puede hacer aqui
    if ((uTm += dt) > .2) { uTm = 0; const h = c.mode === 'pie' && !fly ? Y.cerca(C.quien) : null; if ((h?.[1]) !== (hay?.[1])) { hay = h; if (h) { $('#usa').textContent = h[1]; $('#usa').dataset.k = h[0]; } ui(); } else hay = h; }
    if (bub) {
      pv.set(bub.o.x, bub.h, bub.o.z).project(cam);
      const g = $('#globo'), margen = g.offsetWidth * .5 + 6;
      const x = clamp((pv.x + 1) / 2 * innerWidth, margen, innerWidth - margen);
      const y = max(g.offsetHeight + 8, (1 - pv.y) / 2 * innerHeight);
      g.style.transform = `translate(-50%,-100%) translate(${x}px,${y}px)`;
      g.style.visibility = abs(pv.z) < 1 && abs(pv.x) < 1.15 && pv.y > -1 ? 'visible' : 'hidden';
    }
    if (dirtyLight) light(); if (ao) ao.enabled = aoOn && !(c.mode === 'pie' && Y.reg === 'tunel') && cam.position.y < 60;
    sombras(c.mode === 'pie' ? Y.p : c.mode === 'juego' ? jl : pv.set(cam.position.x, 0, cam.position.z)); mirror(); comp.render(dt); fotos.dibujar();
    if (fotoDesdeMovil) {
      Y.group.visible = c.mode === 'pie' && !Y.fp;
      fotoDesdeMovil = false;
      cercaT = 9;
    }
    if (fixed === undefined && document.visibilityState === 'visible' && fr++ > 40) { slow = real > 42 ? slow + 1 : max(0, slow - .5); if (slow > 24) { slow = 0; fr = 0; if (aoOn) aoOn = false; else if (refOn) refOn = false; else if (dpr > .8) { dpr = max(.75, dpr * .8); size(); } else if (Q.cap.l > 8) { Q.cap = { h: 2, m: 6, l: 8 }; Q.dist = Q.dist.map(d => d * .7); } } }
  }
  if (!VIEWS[st.view]) st.view = 'aerea'; light(); go(VIEWS[st.view](), 1, true); mark(st.view); frame(performance.now(), 1 / 60); await say('Listo', 100);
  $('#carga').classList.add('fuera'); setTimeout(() => $('#carga').remove(), 900); idle = performance.now(); ui();
  if (!self.__manual) R.setAnimationLoop(t => frame(t));
  self.__app = {
    frame, go, VIEWS, st, light, dirty, mark, setRoof, E, C, cam, seatView, R, c, steps, tap, look, V, Y, M, Q, P, keys, usa, ui, juega, jl,
    sim(n, dt = .033) {
      for (let i = 0; i < n; i++) {
        lee();
        if (c.mode === 'libre') vuelo.mover(c, dt, ctl, keys, M.b.p, calm);
        if (c.mode === 'pie') Y.tick(dt, ctl, cel);
        M.tick(dt, { x: ctl.s, z: -ctl.f, run: ctl.run });
        uTP.value += dt;
        if (c.mode === 'pie' && Y.reg === 'calle') C.tick(dt, Y.p);
      }
      cercaT = 9;
      hay = c.mode === 'pie' ? Y.cerca(C.quien) : null;
      if (hay) $('#usa').textContent = hay[1];
      ui();
    }
  };
  self.claude?.hot?.snapshot?.(() => ({ st: { h: st.h, fecha: st.fecha, mojado: st.mojado, roof: +st.roofTo, pitch: +st.pitchTo, view: st.view === 'aerea' ? 'aerea' : 'calle' } }));
}
const h = self.claude?.hot; h?.ready ? h.ready(start) : start(h?.data ?? {});
