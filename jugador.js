// Tu personaje: movimiento, camara en tercera o primera persona, choques, acciones y conversaciones.
import * as THREE from 'three';
import * as H from './personas.js';
import * as G from './geo.js';
import { apoyo, avanzar } from './aficion.js';
import { accesorios } from './accesorios.js';
import { PASILLOS, avance, lateral, peldaños, pasilloCercano, posicionPasillo, butacaJuntoA } from './pasillos.js';
const { sin, cos, PI, abs, min, max, hypot, floor, TAU, clamp, lerp, smooth, TIERS, rnd, pick } = G, atan2 = Math.atan2, wrap = a => atan2(sin(a), cos(a));
export const QUIEN = [['h08', 'Dani'], ['h16', 'Hugo'], ['h12', 'Samu'], ['h06', 'Álex'], ['h02', 'Marcos'], ['h04', 'Leo'], ['m01', 'Lucía'], ['m08', 'Carla'], ['m17', 'Nora'], ['m05', 'Inés']];
export const GESTOS = [
  ['saluda', 'Saludar'], ['aplaude', 'Aplaudir'], ['anima', 'Animar'],
  ['anima2', 'Saltar y cantar'], ['baila', 'Bailar'], ['foto', 'Hacer foto'],
  ['movil', 'Mirar el móvil'], ['rie', 'Reír'], ['mira', 'Mirar alrededor'],
  ['encoge', 'Encogerse de hombros']
];
const dePie = new Set(['anima', 'anima2', 'baila']);
const FRASES = ['Hoy ganamos, ya verás.', 'He quedado en la entrada y no aparece nadie.', '¿Entras ya? Yo me tomo algo antes.', 'Vengo desde Valencia, cuatro horas de coche.', 'Con la cubierta cerrada se oye muchísimo.', 'Es la primera vez que traigo a mi padre.', '¿Sabes si queda mucho para que empiece?', 'La fachada de noche impresiona más.', 'Mi abuelo ya venía al viejo Chamartín.', 'Dicen que el césped se guarda bajo tierra.', 'Hoy se cae el estadio, qué ambiente.', 'La cola de la entrada va rápida, tranquilo.', 'Yo firmo un dos a uno.', '¿Has visto la bufanda blanca? La quiero.'];
export const AISLES = PASILLOS.filter(p => p.acceso).map(p => p.cx).reverse();
export class Jugador {
  constructor(P, E, C, { inB, ST, bares }) { this.P = P; this.E = E; this.C = C; this.inB = inB; this.ST = ST; this.bares = bares || []; this.group = new THREE.Group(); this.p = new THREE.Vector3(-6, 0, 128); this.ry = PI; this.yaw = PI * .22; this.pit = .06; this.dist = 3.5; this.reg = 'calle'; this.v = 0; this.fp = false; this.vel = new THREE.Vector3(); this.act = null; this.sit = null; this.i = 0; this.cam = new THREE.Vector3(); this.scarf = false; this.blanca = true; this.bub = null;
    this.nivel = 0;
    this.pasillo = pasilloCercano(0, 35.4, 49);
    this.contacto = apoyo(this.group);
    this.sentado = H.newPose();
    this.mirada = 0;
    this.inclinacion = 0;
    this.reducir = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.animar = pose => this.ajustar(pose);
    // Bufanda: collar y dos caidas
    const c = document.createElement('canvas'); c.width = 64; c.height = 512; const g = c.getContext('2d'); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#4a2a86' : '#f2f0ea'; g.fillRect(0, i * 32, 64, 32); } for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .12})`; g.fillRect(Math.random() * 64, Math.random() * 512, 1, 5); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const ring = new THREE.TorusGeometry(.098, .038, 10, 26).rotateX(PI / 2).scale(1.08, 1.5, 1).rotateX(-.30).translate(0, 1.515, .012); { const u = ring.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i) * 1.4); } const tira = (x, l, y0) => { const q = new THREE.BoxGeometry(.105, l, .02, 1, 8).translate(x, y0 - l / 2, 0); const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const k = (y0 - p.getY(i)) / l; p.setZ(i, p.getZ(i) - .085 - .062 * smooth(0, .3, k) + .012 * k); } q.computeVertexNormals(); return q; }; this.bufG = G.merge([ring, tira(.062, .46, 1.49), tira(-.066, .36, 1.49)]); this.buf = new THREE.Mesh(this.bufG, new THREE.MeshStandardMaterial({ map: t, roughness: .95 })); this.buf.matrixAutoUpdate = false; this.buf.castShadow = true; this.buf.userData.vivo = 1; this.buf.visible = false; this.group.add(this.buf); this.mats = [this.buf.material];
    this.objetos = accesorios(this.group, this.mats);
    this.elige(0);
  }
  elige(i) {
    // En móvil sólo se cargan algunos modelos. Saltar los ausentes permite
    // conservar el nombre, las texturas y el esqueleto de cada personaje.
    this.i = (i + QUIEN.length) % QUIEN.length;
    while (!this.P.by[QUIEN[this.i][0]]) this.i = (this.i + 1) % QUIEN.length;
    const [id, nombre] = QUIEN[this.i], anterior = this.a;
    this.nombre = nombre;
    const A = this.P.by[id];
    this.a = new H.Actor(this.P, A);
    this.a.M.userData.vivo = 1;
    if (anterior) {
      this.a.cur = this.P.clips[anterior.cur.name][A.g];
      this.a.t = anterior.t * this.a.len / anterior.len;
      this.group.remove(anterior.M);
      this.mats = this.mats.filter(m => m !== anterior.mat);
      // Sólo se liberan los recursos propios del actor. Las texturas de
      // ropa y la geometría de referencia las comparte la multitud.
      anterior.M.dispose();
      anterior.M.geometry.dispose();
      anterior.M.customDepthMaterial.dispose();
      anterior.mat.dispose();
      anterior.tex.dispose();
    }
    this.ropa();
    this.group.add(this.a.M);
    this.mats.push(this.a.mat);
    this.onmat?.();
  }
  ropa() { this.a.color = !this.a.A.tinte ? [1, 1, 1, 0] : this.blanca ? [.89, .9, .92, 12] : [.036, .045, .12, 12]; }
  get pasilloYaw() { return this.pasillo.yaw; }
  get acceso() { return this.nivel === 0 && this.pasillo.acceso; }
  irPasillo(nivel, x, z, fila) {
    this.nivel = clamp(Math.floor(nivel), 0, TIERS.length - 1);
    this.pasillo = pasilloCercano(this.nivel, x, z);
    this.p.copy(posicionPasillo(this.nivel, this.pasillo, fila));
    this.ry = this.yaw = this.pasilloYaw;
    this.pit = -atan2(this.p.y + 1.25, hypot(this.p.x, this.p.z));
    this.sit = this.E.reserva = this.act = null;
    this.v = this.sp = this.lock = this.mirada = this.inclinacion = 0;
    this.reg = 'grada';
    this.fp = false;
    this.a.play('parado', { fade: .15 });
  }
  suelo(x, z) { if (this.reg === 'tunel') return z > 83 ? 0 : this.E.tunnelY(z); if (this.reg === 'grada') {
      const t = TIERS[this.nivel], d = clamp(avance(t, this.pasillo, x, z) / t.t, 0, t.n - 1);
      const n = abs(lateral(this.pasillo, x, z)) < .6 ? peldaños(t) : 1, paso = floor(d * n);
      return t.y + paso * t.r / n; } if (this.reg === 'campo') return .03; return 0; }
  libre(x, z) { const E = this.E; if (this.reg === 'calle') { if (abs(x) > 420 || abs(z) > 420 || this.inB(x, z)) return false; for (const s of this.ST) if (abs(x - s[0]) < 1.75 && abs(z - s[1]) < 1.75) return false; for (const sx of [-1, 1]) if (hypot(x - sx * 81.6, z - 77) < 13.7 || hypot(x - sx * 82, z + 76) < 10.6) return false; const t = atan2(-z, x), m = G.rad(t) * .905 - G.hueco(t) + .5; return hypot(x, z) > m + .75 || (abs(x - 30) < 1.65 && z > 80 && z < 100); }
    if (this.reg === 'tunel') { if (abs(x - 30) > 1.72) return false; if (abs(z - 85.1) < .78) return [29.07, 30, 30.92].some(c => abs(x - c) < .24); return true; }
    if (this.reg === 'grada') {
      const t = TIERS[this.nivel], d = avance(t, this.pasillo, x, z);
      // Únicamente estos dos pasillos comunican con la boca de la puerta 24.
      if (this.acceso && d > 12.95 && d < 15.6 && abs(x - 30) < 1.72) return true;
      if (d < .21 || d > t.n * t.t - .18) return false;
      if (this.acceso && d > 12.95 && x > AISLES[1] - .28 && x < AISLES[0] + .28) return true;
      return abs(lateral(this.pasillo, x, z)) <= .28;
    }
    return abs(x) < 58.5 && abs(z) < 41; }
  // ctl: { f, s, run }
  tick(dt, ctl, cel) {
    const E = this.E, a = this.a; if (this.lock > 0) this.lock -= dt; const l = min(1, hypot(ctl.f, ctl.s)); let sp = 0;
    if (this.act) {
      this.act.t += dt;
      if (this.act.d && this.act.t >= this.act.d) this.act = null;
    }
    if (this.sit) {
      const s = this.sit; s.t += dt;
      if (s.out) {
        if (s.t >= 1.15) {
          this.sit = null;
          this.p.copy(s.from);
          if (s.siguiente) this.gesto(s.siguiente);
        }
      } else {
        if (s.t > 1.33 && a.cur.name === 'sienta') a.play('sent', { fade: .27 });
        if (l > .1 && s.t > 1.6) this.levanta();
        else if (s.t > 1.6 && s.pendiente) {
          this.gesto(s.pendiente);
          s.pendiente = null;
        } else if (s.t > 1.6 && !this.act) a.play(cel > .55 ? 'aplaude' : 'sent', { fade: .36 });
      }
    }
    else if (l > .05 && !(this.lock > 0)) {
      this.act = null;
      const dir = atan2(-ctl.s, ctl.f), h = this.yaw + dir;
      const vmax = ctl.run ? (this.reg === 'grada' ? 2.6 : 5.6) : (this.reg === 'grada' ? 1.2 : 2.05);
      this.v += (vmax * l - this.v) * min(1, dt * 7);
      this.ry += wrap(h - this.ry) * min(1, dt * 10);
      const dx = -sin(h) * this.v * dt, dz = -cos(h) * this.v * dt, n = this.p, ox = n.x, oz = n.z;
      if (this.libre(n.x + dx, n.z + dz)) { n.x += dx; n.z += dz; }
      else if (this.reg === 'grada') {
        // Deslizar en el eje del tramo, también en las esquinas diagonales.
        const { nx, nz } = this.pasillo, paso = dx * nx + dz * nz;
        if (this.libre(n.x + nx * paso, n.z + nz * paso)) {
          n.x += nx * paso; n.z += nz * paso;
        } else if (this.acceso && this.libre(n.x + dx, n.z)) n.x += dx;
      } else if (this.libre(n.x + dx, n.z)) n.x += dx;
      else if (this.libre(n.x, n.z + dz)) n.z += dz;
      else if (this.reg === 'tunel' && abs(n.z - 85.1) < 1.1) {
        const c = [29.07, 30, 30.92].reduce((b, c) => abs(n.x - c) < abs(n.x - b) ? c : b);
        n.x += (c - n.x) * min(1, dt * 6);
      }
      sp = hypot(n.x - ox, n.z - oz) / max(dt, 1e-4);
      if (sp < .2 && this.v > 1) sp = 0;
    }
    else this.v *= max(0, 1 - dt * 9);
    // Cambio de zona
    if (this.reg === 'calle' && abs(this.p.x - 30) < 1.7 && this.p.z < E.doorZ + .2 && this.p.z > 80) this.pasa('tunel');
    else if (this.reg === 'tunel' && this.p.z > E.doorZ + .6) this.pasa('calle');
    else if (this.reg === 'tunel' && this.p.z < 57.7) {
      this.nivel = 0;
      this.pasillo = pasilloCercano(0, this.p.x, this.p.z);
      this.pasa('grada');
    } else if (this.reg === 'grada' && !this.sit && this.acceso && this.p.z > 55.45) {
      if (abs(this.p.x - 30) < 1.72 && this.p.z > 57.95) this.pasa('tunel');
      else this.pasillo = pasilloCercano(0, this.p.x, this.p.z);
    }
    if (!this.sit) E.reserva = null;
    const gy = this.sit ? this.sit.y : this.suelo(this.p.x, this.p.z); this.p.y += (gy - this.p.y) * (abs(gy - this.p.y) > 1.5 ? 1 : min(1, dt * 14));
    if (!this.sit) {
      if (sp > .15) avanzar(a, sp);
      else if (!this.act) a.play('parado', { fade: .29 });
    }
    const giro = wrap(this.yaw - this.ry);
    // La mirada anticipa el giro, sin girar el cuello al rodear al modelo.
    const mira = !this.act && !this.fp && !this.reducir && sp < .2;
    this.mirada += ((mira ? clamp(giro, -.61, .61) * (1 - smooth(1.45, 2.4, abs(giro))) : 0) - this.mirada) * (1 - Math.exp(-dt * 5));
    const curva = sp > 1 && !this.reducir ? wrap(this.yaw + atan2(-ctl.s, ctl.f) - this.ry) : 0;
    this.inclinacion += (clamp(curva * sp * .14, -.13, .13) - this.inclinacion) * (1 - Math.exp(-dt * 8));
    this.sp = sp;
    a.o.position.copy(this.p);
    a.o.rotation.y = this.ry;
    a.tick(dt, this.animar);
    a.M.visible = !this.fp;
    // H.huesos es compartido. Leerlo antes de actualizar la multitud.
    this.contacto(this);
    this.objetos(this);
    if (this.act?.n === 'foto' && !this.act.disparo && this.act.t >= 2.6) {
      this.act.disparo = true;
      this.onfoto?.();
    }
    if (this.scarf) { bm.fromArray(H.huesos[4]).multiply(iv.fromArray(a.A.inv[4])); this.buf.matrix.copy(a.o.matrix).multiply(bm); if (a.A.pel < .9) this.buf.matrix.multiply(sc.makeTranslation(0, a.A.g === 'f' ? -.055 : 0, 0)); } this.buf.visible = this.scarf && a.M.visible;
  }
  pasa(r) { this.reg = r; this.onreg?.(r); }
  ajustar(pose) {
    const a = this.a, s = this.sit;
    if (s?.out && a.k < 1 && a.prev?.name !== 'sent') {
      // Si se levanta a mitad de un aplauso, conservar el apoyo sentado
      // durante el inicio de la transición, en lugar de erguirse de golpe.
      H.sample(a.cur, a.t, this.sentado);
      pose.p.set(this.sentado.p);
      pose.q.set(this.sentado.q.subarray(0, 4));
      pose.q.set(this.sentado.q.subarray(80), 80);
    } else if (s && !s.out) {
      // La toma de sentarse empieza delante del asiento y termina 45 cm atrás.
      const k = smooth(0, 1, a.k);
      if (a.cur.name === 'sienta') pose.p[2] -= .45 * k;
      else {
        if (a.prev?.name === 'sienta') pose.p[2] -= .45 * (1 - k);
        // Los gestos usan la parte superior de una captura de pie.
        // Mantener la pelvis y las piernas sobre la butaca durante el gesto.
        if (a.cur.name !== 'sent' || (a.prev?.name !== 'sienta' && a.k < 1)) {
          H.sample(this.P.clips.sent[a.A.g], s.t, this.sentado);
          pose.p.set(this.sentado.p);
          pose.q.set(this.sentado.q.subarray(0, 4));
          pose.q.set(this.sentado.q.subarray(80), 80);
        }
      }
    }
    if (!this.act && !this.reducir) {
      H.twist(pose, H.HU.pecho, ejeX, this.mirada * .24);
      H.twist(pose, H.HU.cuello, ejeX, this.mirada * .62);
      H.twist(pose, H.HU.pecho, ejeY, -this.inclinacion);
      H.twist(pose, H.HU.cuello, ejeZ, -clamp(this.pit, -.48, .55) * .32);
    }
  }
  gesto(n) {
    if (this.sit?.out) return;
    if (this.sit && this.sit.t <= 1.6) {
      this.sit.pendiente = n;
      return;
    }
    if (this.sit && dePie.has(n)) {
      this.sit.siguiente = n;
      this.levanta();
      return;
    }
    if (n === 'movil' && this.act?.n === 'movil') {
      this.act = null;
      this.a.play(this.sit ? 'sent' : 'parado');
      return;
    }
    const c = this.P.clips[n][this.a.A.g];
    const repetir = dePie.has(n) || n === 'aplaude';
    this.act = { n, t: 0, d: n === 'movil' ? 0 : repetir ? 9 : c.n / c.fps };
    this.a.play(n, { fade: .25, force: true });
  }
  sienta() {
    const t = TIERS[this.nivel], p = this.pasillo;
    const k = clamp(floor(avance(t, p, this.p.x, this.p.z) / t.t), 0, t.n - 1);
    const lado = lateral(p, this.p.x, this.p.z);
    const asiento = butacaJuntoA(this.nivel, p, k, this.E.seatStep ?? .52, lado);
    if (!asiento) return;
    this.E.reserva = asiento;
    this.sit = { t: 0, y: asiento.y, from: this.p.clone(), k };
    this.act = null;
    this.p.copy(asiento);
    this.ry = asiento.yaw;
    const f = this.a.A.g === 'f';
    this.a.play('sienta', { fade: .26, force: true, t: f ? 1.03 : 0, rate: f ? 1.83 : 1.46 });
    this.lock = this.v = 0;
  }
  levanta() {
    if (!this.sit || this.sit.out) return;
    this.sit.out = true; this.sit.t = 0; this.act = null;
    this.a.play('levanta', { fade: .2, t: this.a.A.g === 'f' ? 1.02 : .31, rate: 1.49 });
  }
  // Que se puede hacer aqui
  cerca(people) { const p = this.p; if (this.sit) return this.sit.t > 1.5 ? ['levanta', 'Levantarte'] : null; if (this.reg === 'calle') { if (hypot(p.x - 30, p.z - E_z(this)) < 5.5) return ['nada', 'Entra andando por el túnel']; for (const s of this.ST) if (hypot(p.x - s[0], p.z - s[1]) < 3.4) return this.scarf ? ['quita', 'Guardar la bufanda'] : ['bufanda', 'Comprar una bufanda']; for (const b of this.bares) if (hypot(p.x - b.x, p.z - b.z) < 4.2) return ['bar', 'Pedir algo en ' + b.n, b]; const n = people?.(p, 2.1); if (n) return ['habla', 'Hablar', n]; }
    if (this.reg === 'grada') {
      if (this.acceso && p.z < 44) return ['campo', 'Saltar al campo'];
      if (abs(lateral(this.pasillo, p.x, p.z)) < .5) return ['sienta', 'Sentarte aquí'];
    }
    if (this.reg === 'campo') { if (p.z > 37.5 && abs(p.x - 30) < 12) return ['sube', 'Volver a la grada']; return ['juega', 'Jugar el partido']; } return null; }
  frase() { return pick(FRASES); }
  camara(cam, dt, snap) {
    const p = this.p, head = p.y + (this.sit ? 1.17 : 1.56) * (this.a.A.g === 'f' ? .965 : 1); if (this.fp) { tv.set(p.x - sin(this.ry) * .02, head + .06, p.z - cos(this.ry) * .02); this.cam.copy(tv); eu.set(this.pit, this.yaw, 0); return [this.cam, qt.setFromEuler(eu)]; }
    const sh = this.sit ? .5 : .36, cx = cos(this.yaw), cz = -sin(this.yaw); tv.set(p.x + cx * sh, head + (this.sit ? .5 : .10), p.z + cz * sh); const bx = sin(this.yaw) * cos(this.pit), bz = cos(this.yaw) * cos(this.pit), by = -sin(this.pit); let D = this.dist; if (this.reg === 'tunel') D = min(D, 2.2);
    for (let i = 0; i < 16; i++) {
      cp.set(tv.x + bx * D, tv.y + by * D, tv.z + bz * D);
      if (this.valida(cp)) break;
      D *= .8;
    }
    cp.y = max(cp.y, this.alt(cp) + .32);
    if (snap) this.cam.copy(cp);
    else this.cam.lerp(cp, min(1, dt * 14));
    this.cam.y = max(this.cam.y, this.alt(this.cam) + .25);
    if (this.reg === 'grada') {
      // En la última fila, incluso el desplazamiento del hombro puede
      // acercar demasiado la cámara a la pared posterior al girar.
      const t = TIERS[this.nivel], a = this.pasillo;
      const recorte = max(0, avance(t, a, this.cam.x, this.cam.z) - (t.n * t.t - .19));
      this.cam.x -= recorte * a.nx;
      this.cam.z -= recorte * a.nz;
      this.cam.y = min(this.cam.y, this.topeCamara - .01);
    }
    eu.set(this.pit - .02, this.yaw, 0);
    return [this.cam, qt.setFromEuler(eu)];
  }
  get topeCamara() {
    const superior = TIERS[this.nivel + 1];
    return superior ? superior.y - 1.55 : 45.7;
  }
  alt(c) { if (this.reg === 'grada') {
      const t = TIERS[this.nivel], d = avance(t, this.pasillo, c.x, c.z);
      if (d < 0) return 0;
      const enPasillo = abs(lateral(this.pasillo, c.x, c.z)) < .65 || (this.acceso && d > 12.95);
      return t.y + clamp(d / t.t, 0, t.n - 1) * t.r + (enPasillo ? 0 : 1.35);
    }
    if (this.reg === 'tunel') return this.E.tunnelY(min(c.z, 86)); return 0; }
  valida(c) { if (this.reg === 'calle') { if (this.inB(c.x, c.z)) return false; const t = atan2(-c.z, c.x), r = hypot(c.x, c.z), b = G.rad(t); if (c.y < 7.4) { if (r < b * .905 - G.hueco(t) + .35) return false; } else if (r < b + .4) return false; for (const sx of [-1, 1]) if (hypot(c.x - sx * 81.6, c.z - 77) < 13.6) return false; for (const s of this.ST) if (abs(c.x - s[0]) < 1.9 && abs(c.z - s[1]) < 1.9 && c.y < 3.4) return false; return true; } if (this.reg === 'tunel') return abs(c.x - 30) < 1.85 && c.y < this.E.tunnelY(min(c.z, 86)) + 2.6 && c.z > 57.3; if (this.reg === 'grada') {
      const t = TIERS[this.nivel];
      return avance(t, this.pasillo, c.x, c.z) < t.n * t.t - .18 && c.y < this.topeCamara;
    } return true; }
}
const E_z = j => j.E.doorZ + 1, bm = new THREE.Matrix4(), iv = new THREE.Matrix4(), sc = new THREE.Matrix4(), tv = new THREE.Vector3(), cp = new THREE.Vector3(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), qt = new THREE.Quaternion();

const ejeX = [1, 0, 0], ejeY = [0, 1, 0], ejeZ = [0, 0, 1];
