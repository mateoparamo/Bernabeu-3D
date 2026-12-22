// El partido: 22 futbolistas con esqueleto, balon con fisica y una inteligencia sencilla. Puedes llevar a uno de los de blanco.
import * as THREE from 'three';
import * as H from './personas.js';
import { rnd, clamp, lerp, merge } from './geo.js';
const { hypot, abs, min, max, sin, cos, PI, atan2, floor } = Math, HX = 52.5, HZ = 34, GW = 3.66, GH = 2.44;
const F = [[-49, 0], [-34, -21], [-37, -7], [-37, 7], [-34, 21], [-20, 0], [-14, -12], [-14, 12], [2, -22], [7, 0], [2, 22]], DOR = [1, 2, 4, 3, 22, 14, 8, 5, 7, 9, 11], DOR2 = [13, 2, 5, 6, 3, 16, 8, 20, 7, 9, 10];
const wrap = a => atan2(sin(a), cos(a));
class Vivos { // varios personajes con el mismo cuerpo, una fila de matrices cada uno
  constructor(P, A, n) { this.A = A; this.n = n; this.d = new Float32Array(n * H.NB * 12); this.tex = new THREE.DataTexture(this.d, H.NB * 3, n, THREE.RGBAFormat, THREE.FloatType); this.mat = H.bodyMaterial(A, this.tex, { interp: false }); this.L = ['h', 'm'].map(l => { const M = H.pool(A.geo[l], this.mat, n); M.castShadow = M.receiveShadow = true; M.userData.vivo = 1; return M; }); }
}
export class Partido {
  constructor(P, { SO, score, low }) {
    this.P = P; this.SO = SO; this.score = score; this.group = new THREE.Group(); this.V = ['fut1', 'fut2'].map(k => new Vivos(P, P.by[k], 11)); for (const v of this.V) this.group.add(...v.L); this.mats = this.V.map(v => v.mat); this.goals = [0, 0]; this.sec = 0; this.min0 = 0; this.me = null; this.msg = null; this.low = low;
    this.J = []; for (let e = 0; e < 2; e++) F.forEach((f, i) => { const k = (i + e) % 2, v = this.V[k], row = v.used = (v.used ?? -1) + 1; this.J.push({ e, i, s: e ? -1 : 1, home: f, x: 0, z: 0, vx: 0, vz: 0, ry: e ? PI / 2 : -PI / 2, v, row, pose: H.newPose(), b: H.newPose(), cur: P.clips.parado.m, prev: null, t: rnd(5), pt: 0, k: 1, rate: 1, num: (e ? DOR2 : DOR)[i], kick: 9, cd: 0, think: rnd(1), sp: rnd(6.6, 7.6), col: e ? [.30, .035, .06, (e ? DOR2 : DOR)[i]] : [.86, .86, .85, DOR[i]] }); });
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, 256, 128); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const x = i * 42.7 + (j % 2) * 21, y = 16 + j * 32; g.fillStyle = (i + j) % 3 ? '#1b1d25' : '#5a2a90'; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k * PI * .4 - PI / 2, r = 9 / max(.35, sin((y / 128) * PI)); g.lineTo(x + cos(a) * r, y + sin(a) * 9); } g.fill(); } const bt = new THREE.CanvasTexture(c); bt.colorSpace = THREE.SRGBColorSpace;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(.112, 24, 16), new THREE.MeshStandardMaterial({ map: bt, roughness: .45 })); this.ball.castShadow = true; this.ball.userData.vivo = 1; this.group.add(this.ball); this.mats.push(this.ball.material); this.b = { p: new THREE.Vector3(0, .112, 0), v: new THREE.Vector3(), own: null, last: null, free: 0 };
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.42, .54, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: .9, depthWrite: false })); this.ring.visible = false; this.group.add(this.ring); this.kickoff(0);
  }
  kickoff(e) { this.wait = 1.6; this.koTeam = e; for (const j of this.J) { const [x, z] = this.base(j); j.x = min(x * j.s, -1.2) * j.s; j.z = z; j.vx = j.vz = 0; j.ry = j.e ? PI / 2 : -PI / 2; } const k = this.J.find(j => j.e === e && j.i === 9); k.x = -k.s * .5; k.z = .1; this.b.p.set(0, .112, 0); this.b.v.set(0, 0, 0); this.b.own = null; this.b.free = 0; }
  base(j) { const bx = this.b.p.x * j.s, bz = this.b.p.z; if (!j.i) return [clamp(-50.6 + max(0, bx) * .12, -51, -42) , clamp(bz * .16, -3, 3)]; const has = this.b.own?.e === j.e; return [clamp(j.home[0] + bx * .52 + (has ? 14 : -3), -44, 46), j.home[1] * (has ? 1.02 : .82) + bz * .25]; }
  take(on) { if (!on) { this.me = null; this.ring.visible = false; return; } this.me = this.near(0); this.ring.visible = true; }
  near(e, not) { let b = null, d = 1e9; for (const j of this.J) if (j.e === e && j.i && j !== not) { const q = hypot(j.x - this.b.p.x, j.z - this.b.p.z); if (q < d) { d = q; b = j; } } return b; }
  swap() { const n = this.b.own?.e === 0 && this.b.own.i ? this.b.own : this.near(0, this.me); if (n) this.me = n; }
  shoot(j, tx, ty, tz, sp, up = 0) { const b = this.b, dx = tx - b.p.x, dz = tz - b.p.z, d = hypot(dx, dz) || 1, t = d / sp; b.v.set(dx / d * sp, max(0, (ty - .1) / t + 4.9 * t) * (up ? 1 : 0), dz / d * sp); b.own = null; b.last = j; b.to = null; b.free = .28; j.kick = 0; j.cd = .55; j.ry = atan2(-dx, -dz); this.SO?.kick?.(sp); }
  pass(j, dir) { let best = null, bs = -1e9; for (const m of this.J) if (m.e === j.e && m !== j) { const dx = m.x - j.x, dz = m.z - j.z, d = hypot(dx, dz); if (d < 5 || d > 42) continue; let s = dx * j.s * .5 - d * .25 - (m.i ? 0 : 22); if (dir) s = (dx * dir[0] + dz * dir[1]) / d * 40 - d * .3; for (const o of this.J) if (o.e !== j.e) { const t = clamp(((o.x - j.x) * dx + (o.z - j.z) * dz) / (d * d)), q = hypot(j.x + dx * t - o.x, j.z + dz * t - o.z); if (q < 2.2) s -= dir ? 9 : 22; if (hypot(o.x - m.x, o.z - m.z) < 3) s -= 5; } s += rnd(4); if (s > bs) { bs = s; best = m; } } if (!best) return false; const d = hypot(best.x - j.x, best.z - j.z), sp = clamp(8 + d * .55, 10, 24), t = d / sp, air = d > 26; this.shoot(j, best.x + best.vx * t * .8, air ? .6 : 0, best.z + best.vz * t * .8, sp, air ? 1 : 0); this.b.to = best; if (j === this.me) { this.me = best; } return true; }
  goalShot(j, pw = .75) { const gx = HX * j.s, corner = rnd() < .5 ? -1 : 1; this.shoot(j, gx + j.s, rnd(.3, 2.1), corner * rnd(1.3, 3.2) + rnd(-1, 1) * (1.6 - pw), 17 + pw * 14, 1); }
  play(j, n, fade = .2) { const c = this.P.clips[n].m; if (j.cur === c) return; j.prev = j.cur; j.pt = j.t; j.cur = c; if (n !== 'corre' && n !== 'esprinta' && n !== 'anda') j.t = rnd(1); else j.t = j.t % (c.n / c.fps); j.k = 0; j.kd = fade; }
  // ctl: { x, z (direccion en el mundo, -1..1), run }
  tick(dt, ctl) {
    const b = this.b, J = this.J; this.sec += dt; if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0 && this.after) { const f = this.after; this.after = null; f(); } }
    const idle = this.wait > 0; const press = [this.near(0), this.near(1)];
    if (this.me && !this.me.i) this.me = this.near(0);
    for (const j of J) {
      j.cd -= dt; j.kick += dt; let tx, tz, v = 0; const d = hypot(b.p.x - j.x, b.p.z - j.z);
      if (this.party && j.e === this.party.e) { tx = this.party.x + cos(j.i * 1.7) * 2.2; tz = this.party.z + sin(j.i * 1.7) * 2.2; v = 5.4; }
      else if (j === this.me && !idle) { const l = hypot(ctl.x, ctl.z); if (l > .05) { tx = j.x + ctl.x * 6; tz = j.z + ctl.z * 6; v = (ctl.run ? 7.9 : 4.7) * min(1, l); } else { tx = j.x; tz = j.z; } }
      else if (idle) { tx = j.x; tz = j.z; }
      else if (b.own === j) {
        const gx = HX * j.s; let sz = j.z * .985; let near = null, nd = 99; for (const o of J) if (o.e !== j.e) { const q = hypot(o.x - j.x, o.z - j.z); if (q < nd) { nd = q; near = o; } } if (near && nd < 5) sz = j.z + (j.z - near.z > 0 ? 5 : -5); tx = j.x + j.s * 8; tz = clamp(sz, -31, 31); v = j.sp * .9; j.think -= dt;
        const gd = hypot(gx - j.x, j.z); if (j.think <= 0) { j.think = rnd(.35, .9); if (gd < 27 && abs(j.z) < 21 && rnd() < (gd < 18 ? .9 : .5)) this.goalShot(j, rnd(.5, .95)); else if (!j.i || nd < 2.3 || rnd() < .2) this.pass(j); }
      } else {
        const chase = press[j.e] === j && b.own?.e !== j.e, mate = b.own?.e === j.e;
        if (!j.i) { const [hx, hz] = this.base(j); tx = hx * j.s; tz = hz; v = 5; if (!b.own && b.v.x * -j.s > 6 && abs(b.p.x - j.x) < 30) { const t = (j.x - b.p.x) / (b.v.x || 1e-3); tz = clamp(b.p.z + b.v.z * t, -4, 4); v = 6.3; } else if (!b.own && d < 9 && abs(b.p.x) > 38) { tx = b.p.x; tz = b.p.z; v = 7; } }
        else if (chase || (!b.own && (b.to === j || (d < 7 && b.last !== j)))) { const t = min(1, d / 9); tx = b.p.x + b.v.x * t * .7; tz = b.p.z + b.v.z * t * .7; v = j.sp; }
        else { const [hx, hz] = this.base(j); tx = hx * j.s; tz = hz; const q = hypot(tx - j.x, tz - j.z); v = clamp(q * .7, 0, mate ? j.sp * .9 : j.sp * .82); if (q < 1) v = 0; }
      }
      const dx = tx - j.x, dz = tz - j.z, q = hypot(dx, dz); if (q < .25) v = 0; const wx = q > 1e-3 ? dx / q * v : 0, wz = q > 1e-3 ? dz / q * v : 0, a = min(1, dt * 5.5); j.vx += (wx - j.vx) * a; j.vz += (wz - j.vz) * a;
    }
    for (let i = 0; i < 22; i++) for (let k = i + 1; k < 22; k++) { const p = J[i], o = J[k], dx = o.x - p.x, dz = o.z - p.z, q = dx * dx + dz * dz; if (q < .55 && q > 1e-5) { const l = Math.sqrt(q), f = (.74 - l) * .5 / l; p.x -= dx * f; p.z -= dz * f; o.x += dx * f; o.z += dz * f; } }
    for (const j of J) { j.x = clamp(j.x + j.vx * dt, -56, 56); j.z = clamp(j.z + j.vz * dt, -37.5, 37.5); const sp = hypot(j.vx, j.vz); const face = sp > .5 ? atan2(-j.vx, -j.vz) : atan2(-(b.p.x - j.x), -(b.p.z - j.z)); if (j.kick > .3) j.ry += wrap(face - j.ry) * min(1, dt * (sp > .5 ? 9 : 4)); }
    this.balon(dt); this.pinta(dt);
    if (this.me) { this.ring.position.set(this.me.x, .06, this.me.z); }
  }
  balon(dt) {
    const b = this.b, p = b.p, v = b.v; b.free -= dt; if (this.wait > 0 && !this.after && !b.own) return;
    if (b.own) { const j = b.own, sp = hypot(j.vx, j.vz), k = .52 + min(.42, sp * .05) + sin(this.sec * 9) * .07 * min(1, sp * .3), hx = -sin(j.ry), hz = -cos(j.ry), nx = j.x + hx * k + cos(j.ry) * .10, nz = j.z + hz * k - sin(j.ry) * .10; const ox = p.x, oz = p.z; p.x = lerp(p.x, nx, min(1, dt * 14)); p.z = lerp(p.z, nz, min(1, dt * 14)); p.y = max(.112, p.y - dt * 4); v.set((p.x - ox) / dt, 0, (p.z - oz) / dt);
      if (this.wait <= 0) for (const o of this.J) if (o.e !== j.e && o.cd <= 0) { const q = hypot(o.x - p.x, o.z - p.z); if (q < .75 && rnd() < dt * (o === this.me ? 5.5 : j === this.me ? 1.1 : 1.5)) { b.own = o; b.last = o; j.cd = .8; o.think = .4; if (o.e === 0 && this.me) this.me = o; break; } } }
    else { const n = p.y < .13 ? 1 : 0; v.y -= 9.8 * dt; const dr = Math.exp(-dt * (n ? .62 : .10)); v.x *= dr; v.z *= dr; p.addScaledVector(v, dt); if (p.y < .112) { p.y = .112; v.y = abs(v.y) < 1.2 ? 0 : -v.y * .56; v.x *= .97; v.z *= .97; }
      if (b.free <= 0 && this.wait <= 0) for (const j of this.J) { if (j.cd > 0) continue; const q = hypot(j.x - p.x, j.z - p.z), gk = !j.i && abs(j.x) > 34, sp = v.length(), r = gk ? 1.25 : j === this.me ? 1.15 : .85; if (q < r && p.y < (gk ? 2.5 : 1.7)) { if (gk && sp > 12 && b.last?.e !== j.e) { const save = rnd() < .62 - max(0, sp - 22) * .02; if (!save) { j.cd = .7; continue; } this.say('¡Paradón!'); this.SO?.uy?.(); } if (sp > 21 && !gk) { v.multiplyScalar(.35); j.cd = .3; continue; } b.own = j; b.last = j; j.think = rnd(.3, .8); if (j.e === 0 && this.me && j.i) this.me = j; break; } } }
    if (this.wait > 0) return;
    // Goles, postes y fuera
    if (abs(p.x) > HX + .11) { const s = Math.sign(p.x); if (abs(p.z) < GW && p.y < GH && !b.own) return this.gol(s > 0 ? 0 : 1, s); if (!b.own && abs(abs(p.z) - GW) < .14 && p.y < GH && abs(p.x) < HX + .5) { v.x *= -.55; p.x = s * (HX - .05); return; } const def = s > 0 ? 1 : 0, corner = b.last?.e === def; this.fuera(corner ? 1 - def : def, corner ? s * 51.8 : s * 47, corner ? Math.sign(p.z || 1) * 33.4 : 0, corner ? 'Saque de esquina' : 'Saque de puerta', corner ? 0 : 1); }
    else if (abs(p.z) > HZ + .11) this.fuera(1 - (b.last?.e ?? 0), p.x, Math.sign(p.z) * 33.8, 'Saque de banda');
  }
  fuera(e, x, z, t, gk) { this.say(t); this.wait = 1.5; this.b.own = null; this.b.v.multiplyScalar(.4); this.after = () => { const b = this.b; b.p.set(x, .112, z); b.v.set(0, 0, 0); const j = gk ? this.J.find(o => o.e === e && !o.i) : this.near(e); j.x = x - j.s * .4; j.z = z + Math.sign(z || 1) * .3 * (gk ? 0 : 1); j.ry = atan2(j.x, j.z); b.own = j; b.last = j; j.think = .7; for (const o of this.J) if (o.e !== e) { const q = hypot(o.x - x, o.z - z); if (q < 6) { o.x += (o.x - x) / (q || 1) * (6 - q); o.z += (o.z - z) / (q || 1) * (6 - q); } } if (e === 0 && this.me && j.i) this.me = j; }; }
  gol(e, s) { this.goals[e]++; this.score?.(...this.goals); const j = this.b.last; this.say(e === 0 ? (j && j === this.me ? '¡GOL! ¡Lo has metido tú!' : '¡GOOOL!') : 'Gol del visitante'); this.SO?.roar?.(e === 0 ? 1 : .35); this.fiesta = e === 0 ? 6 : 2; this.b.v.multiplyScalar(.15); this.party = { e, x: s * 46, z: 24 * Math.sign(j?.z || 1) }; this.wait = 5.5; this.after = () => { this.party = null; this.kickoff(1 - e); const k = this.J.find(q => q.e === 1 - e && q.i === 9); this.after = () => { this.b.own = k; this.b.last = k; k.think = .3; }; }; }
  start() { const k = this.J.find(q => q.e === 0 && q.i === 9); this.after = () => { this.b.own = k; this.b.last = k; k.think = .3; }; }
  say(t) { this.msg = { t, u: performance.now() }; this.onmsg?.(t); }
  pinta(dt) {
    const E = this.eye, cnt = new Map(); for (const v of this.V) for (const M of v.L) M.userData.n = 0; this.fiesta = max(0, (this.fiesta || 0) - dt);
    for (const j of this.J) {
      const sp = hypot(j.vx, j.vz), fest = this.party && j.e === this.party.e && sp < 1.5; if (fest) { this.play(j, ['anima', 'anima2', 'anima4'][j.i % 3]); j.rate = 1.1; } else if (sp < .35) { this.play(j, !j.i ? 'parado2' : 'parado'); j.rate = 1; } else if (sp < 2.1) { this.play(j, 'anda'); j.rate = sp / 1.4; } else if (sp < 4.4) { this.play(j, 'corre'); j.rate = sp / 3.07; } else { this.play(j, 'esprinta'); j.rate = clamp(sp / 5.84, .8, 1.35); }
      j.t += dt * j.rate; H.sample(j.cur, j.t, j.pose); if (j.k < 1) { j.k = min(1, j.k + dt / (j.kd || .2)); j.pt += dt; H.sample(j.prev, j.pt, j.b); H.blend(j.pose, j.b, 1 - j.k * j.k * (3 - 2 * j.k)); } if (j.kick < .55) H.golpeo(j.pose, j.kick / .55);
      H.skin(j.v.A, j.pose, j.v.d, j.row * H.NB * 12); const d = E ? (E.x - j.x) ** 2 + (E.y - 1) ** 2 + (E.z - j.z) ** 2 : 0, M = j.v.L[d < 500 && !this.low ? 0 : 1]; mt.makeRotationY(j.ry).setPosition(j.x, .03, j.z); H.put(M, M.userData.n++, mt, [j.row, 1, 0, 0], j.col);
    }
    for (const v of this.V) { v.tex.needsUpdate = true; for (const M of v.L) H.flush(M, M.userData.n); }
    const b = this.b, sp = b.v.length(); if (sp > .05) { ax.set(b.v.z, 0, -b.v.x).normalize(); q1.setFromAxisAngle(ax, sp * dt / .112); this.ball.quaternion.premultiply(q1); } this.ball.position.copy(b.p); this.ball.position.y += .02;
  }
}
const mt = new THREE.Matrix4(), ax = new THREE.Vector3(), q1 = new THREE.Quaternion();
