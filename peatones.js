// Grupos, circulación peatonal y contacto con el suelo de la explanada.
import * as THREE from 'three';
import { base, clamp, tex, TAU, smooth } from './geo.js';
import { uTP, HU, NB } from './personas.js';

const { sin, cos, abs, atan2, hypot, floor, PI } = Math;
const turn = (p, target, k) => {
  const d = target - p.ry;
  p.ry += atan2(sin(d), cos(d)) * k;
};
const stewards = [[27.2, 98], [32.9, 98], [27, 95.4], [-40, 101], [70, 100]];

// Índice espacial con celdas de dos metros. Las listas enlazadas se reutilizan
// en cada paso y las distancias se comprueban solo contra los vecinos.
function neighbors() {
  const heads = new Map(), key = (x, z) => floor(x / 2) + 1024 * floor(z / 2);
  return {
    clear() { heads.clear(); },
    add(p) {
      const k = key(p.x, p.z);
      p.next = heads.get(k);
      heads.set(k, p);
    },
    clearAt(x, z, margin) {
      const k = key(x, z);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        for (let p = heads.get(k + i + j * 1024); p; p = p.next) {
          if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.radius + margin) ** 2) return false;
        }
      }
      return true;
    },
    avoid(p) {
      const k = key(p.x, p.z);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        for (let o = heads.get(k + i + j * 1024); o; o = o.next) {
          const dx = p.x - o.x, dz = p.z - o.z, d2 = dx * dx + dz * dz;
          const min = o.radius + p.radius;
          if (d2 >= min * min) continue;
          const d = Math.sqrt(d2);
          if (d < .0001) { p.x += min; continue; }
          // Desvío preferentemente lateral para rebasar sin caminar hacia atrás.
          const side = dx * p.nz - dz * p.nx > 0 ? 1 : -1;
          const s = side * (min - d) * .68;
          p.x += s * p.nz;
          p.z -= s * p.nx;
          const x = p.x - o.x, z = p.z - o.z, r = hypot(x, z);
          if (r > .0001 && r < min) {
            p.x += x * (min / r - 1);
            p.z += z * (min / r - 1);
          }
        }
      }
    }
  };
}

// Dos sentidos por acera, conectados por curvas de radio constante. Se
// conserva la longitud de arco al girar y nadie salta entre extremos.
function path([x, z, x1, z1, width]) {
  const leg = hypot(x1 - x, z1 - z), ux = (x1 - x) / leg, uz = (z1 - z) / leg;
  return { x, z, leg, ux, uz, width };
}
function follow(p) {
  const { x, z, leg, ux, uz } = p.path;
  const half = leg + PI * p.r;
  const sign = p.q < half ? 1 : -1, u = p.q % half;
  const a = Math.max(0, u - leg) / p.r;
  const ahead = Math.min(leg, u) + sin(a) * p.r;
  const along = sign > 0 ? ahead : leg - ahead;
  const side = sign * p.r * cos(a);
  p.nx = sign * (ux * cos(a) + uz * sin(a));
  p.nz = sign * (uz * cos(a) - ux * sin(a));
  p.x = x + along * ux - side * uz;
  p.z = z + along * uz + side * ux;
}

export function crowd({ low, shops, stalls, lamps, trees, benches, bins }, Q) {
  let seed = 9246;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pick = a => a[floor(rand() * a.length)];
  const grid = neighbors(), fixtures = [], all = [], groups = [];
  const reserve = (x, z, radius) => fixtures.push({ x, z, radius });
  for (const [x, z] of [...lamps, ...trees, ...bins]) reserve(x, z, .37);
  for (const [x, z] of benches) for (const dx of [-.7, 0, .7]) reserve(x + dx, z, .39);
  for (const [x, z] of stalls) for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) reserve(x + dx, z + dz, 1.03);
  for (const [x, z] of stewards) reserve(x, z, .44);
  for (const f of fixtures) grid.add(f);
  const gates = shops.puertas.map(g => {
    g.computeBoundingSphere();
    return g.boundingSphere.center;
  });
  const open = (x, z) => {
    if (z < -95 - (x + 122) * .515 || (abs(x - 30) < 3.2 && z > 0 && z < 104)) return false;
    // Reservar espacio tanto al visitante como a su cámara al llegar a Calle.
    if (hypot(x + 17, z - 134) < 2.4 || hypot(x + 19, z - 136.5) < 2) return false;
    if (hypot(abs(x) - 81.6, z - 77) < 14.3) return false;
    const [a, , b] = base(atan2(-z, x), 0, -2);
    return x * x + z * z > a * a + b * b &&
      !gates.some(g => (x - g.x) ** 2 + (z - g.z) ** 2 < 53) &&
      !shops.bares.some(o => (x - o.x) ** 2 + (z - o.z) ** 2 < 44);
  };
  const make = (x, z, ry, clip, pose, look = Q.look(.36, x, z, 0)) => ({
    x, y: 0, z, ry, clip, pose, look, x0: x, z0: z, ry0: ry, ph: rand() * 400,
    rate: .88 + rand() * .22, s: .94 + rand() * .11, radius: .34
  });

  // Los recorridos no entran en la calzada ni en el pasillo de la puerta 24.
  const routes = [
    [-98, 105, 99, 105, 2.4], [-106, 113, 103, 113, 2.7],
    [-97, 121, 104, 121, 2.6], [-106, 136, 94, 136, 1.3],
    [108, 120, 108, -137, 1.6], [-110, 117, -110, -80, 1.55],
    [-87, -101, 41, -167, 1.55]
  ].map(path);
  const length = routes.reduce((n, lane) => n + lane.leg, 0);
  for (const lane of routes) {
    const n = Math.round((low ? 260 : 1100) * lane.leg / length);
    for (let i = 0; i < n; i++) {
      const speed = .91 + .72 * rand(), walk = speed < 1.04 ? 'pasea' : pick(['anda', 'anda2']);
      const p = make(0, 0, 0, walk, 8, null);
      p.path = lane;
      p.r = .48 + rand() * (lane.width - .48);
      p.period = 2 * lane.leg + TAU * p.r;
      p.q = (i + .16 + .68 * rand()) / n * p.period;
      p.speed = speed;
      follow(p);
      p.ry = atan2(-p.nx, -p.nz);
      if (!open(p.x, p.z) || !grid.clearAt(p.x, p.z, .41)) continue;
      p.look = Q.look(.36, p.x, p.z, 0);
      const anim = Q.looks[p.look][0].b.rows[walk];
      p.rate = speed / (p.s * anim[3]);
      all.push(p);
      grid.add(p);
    }
  }

  // Distancia conversacional y un solo interlocutor activo en cada corrillo.
  const target = low ? 420 : 1500;
  let count = 0;
  for (let guard = 0; count < target && guard < 30000; guard++) {
    const west = rand() < .59, x = -116 + rand() * 232, z = west ? 87 + rand() * 49 : -171 + rand() * 306;
    if (!open(x, z) || !grid.clearAt(x, z, 1.1)) continue;
    const n = Math.min(target - count, 1 + floor(rand() * 5));
    const a0 = rand() * TAU, group = { members: [], left: 3 + rand() * 4, speaker: 0 };
    for (let j = 0; j < n; j++) {
      const a = a0 + TAU * j / n + .28 * (rand() - .5);
      const r = n === 1 ? 0 : .46 + .12 * n + rand() * .15;
      const X = x + cos(a) * r, Z = z + sin(a) * r;
      if (!open(X, Z) || !grid.clearAt(X, Z, .59)) break;
      const yaw = n > 1 ? atan2(X - x, Z - z) : a0;
      const clip = n === 1 ? pick(['movil', 'parado', 'parado2', 'mira']) : j ? 'escucha' : 'habla';
      group.members.push(make(X, Z, yaw, clip, clip === 'habla' ? 5 : 4, null));
    }
    if (group.members.length !== n) continue;
    if (n > 1) groups.push(group);
    for (const p of group.members) {
      p.look = Q.look(.36, p.x, p.z, 0);
      p.fan = true;
      all.push(p);
      grid.add(p);
    }
    count += n;
  }
  for (const [x, z, a] of stalls) all.push(make(x - .45 * sin(a), z - .45 * cos(a), a + PI, 'parado2', 4, Q.vende));
  for (const [x, z] of stewards) all.push(make(x, z, PI, 'parado', 4, Q.seg));
  for (const [x, z, a] of shops.sentados) {
    const p = make(x, z, a, pick(['sent', 'sent2', 'sent3']), pick([0, 1]));
    p.s = 1;
    all.push(p);
  }
  const moving = all.filter(p => p.path), waiting = all.filter(p => p.fan);
  const visitor = { x: 0, z: 0, radius: .49 };
  let waving = null;
  function finishWave(p) {
    if (!p.wave) return;
    p.clip = p.wave.clip;
    p.rate = p.wave.rate;
    p.ph = p.ph0;
    p.wave = p.ph0 = waving = null;
  }
  // El reloj de animación se comparte en la GPU. Cambiamos la fase de una
  // sola instancia para comenzar el gesto desde el reposo, sin repetirlo.
  function waveFrame(p, frame) {
    const [, count, fps] = Q.looks[p.look][0].b.rows.saluda;
    p.ph = ((frame - uTP.value * fps * p.rate) % count + count) % count;
  }
  const projection = new THREE.Vector3();
  function greet(me, yaw, eye, cam) {
    const nx = -sin(yaw), nz = -cos(yaw);
    // La cámara al hombro está por detrás y a un lado del visitante. Si el
    // propio cuerpo u otro viandante tapan la respuesta, preferir otro vecino.
    const camera = hypot(eye.x - me.x, eye.z - me.z) < 6 ? eye : me;
    const blocked = p => {
      const x = p.x - camera.x, z = p.z - camera.z, len = x * x + z * z;
      const across = o => {
        const dx = o.x - camera.x, dz = o.z - camera.z;
        const t = (dx * x + dz * z) / len;
        return t > .03 && t < .99 && (dx - t * x) ** 2 + (dz - t * z) ** 2 < .33 ** 2;
      };
      return across(me) || all.some(across);
    };
    let best = Infinity, chosen = null;
    for (const p of all) {
      if ((!p.fan && !p.path) || p.talk) continue;
      const x = p.x - me.x, z = p.z - me.z, d2 = x * x + z * z;
      if (d2 > 144 || d2 < .42) continue;
      const d = Math.sqrt(d2), front = (nx * x + nz * z) / d;
      let score = d + 13 * (1 - front);
      if (front < .68 || score >= best) continue;
      if (cam) {
        projection.set(p.x, 2.02, p.z).project(cam);
        if (projection.z > 1 || abs(projection.x) > .89 || abs(projection.y) > .94) continue;
      }
      // Evitar que alguien conteste al otro lado de un puesto de venta.
      if (stalls.some(([sx, sz]) => {
        const u = clamp(((sx - me.x) * x + (sz - me.z) * z) / d2);
        return (sx - me.x - u * x) ** 2 + (sz - me.z - u * z) ** 2 < 4;
      })) continue;
      if (blocked(p)) score += 6;
      if (score >= best) continue;
      chosen = p;
      best = score;
    }
    if (!chosen || waving === chosen) return chosen;
    if (waving) finishWave(waving);
    const p = waving = chosen;
    const A = Q.looks[p.look][0], [, , fps] = A.b.rows.saluda;
    // Los dos gestos capturados levantan y bajan las manos en momentos
    // distintos. Reproducir la primera secuencia completa de cada uno.
    const [start, stop, speed] = A.g === 'f' ? [10, 52, .94] : [1, 81, 1.24];
    p.wave = { end: uTP.value + (stop - start) / (fps * speed), clip: p.clip, rate: p.rate, until: performance.now() + 3700 };
    p.ph0 = p.ph;
    p.clip = 'saluda';
    p.rate = speed;
    waveFrame(p, start);
    return p;
  }
  function step(dt, me) {
    grid.clear();
    for (const f of fixtures) grid.add(f);
    if (me) {
      visitor.x = me.x;
      visitor.z = me.z;
      grid.add(visitor);
    }
    const ease = 1 - Math.exp(-4.3 * dt);
    if (waving) {
      const p = waving;
      if (!me || uTP.value >= p.wave.end || (!dt && performance.now() > p.wave.until)
          || (me.x - p.x) ** 2 + (me.z - p.z) ** 2 > 196) finishWave(p);
      else {
        // En movimiento reducido el reloj de las poses está parado.
        if (!dt) waveFrame(p, 24);
        turn(p, atan2(p.x - me.x, p.z - me.z), dt ? ease : 1);
        if (p.path) {
          grid.avoid(p);
          grid.add(p);
        }
      }
    }
    for (const group of groups) {
      const peers = group.members;
      if ((group.left -= dt) <= 0) {
        group.speaker = (group.speaker + 1) % peers.length;
        group.left = 4 + rand() * 4;
        for (let j = 0; j < peers.length; j++) {
          const p = peers[j], talking = j === group.speaker;
          const clip = talking ? pick(['habla', 'habla2']) : pick(['escucha', 'escucha', 'parado2', 'rie']);
          if (p.wave) p.wave.clip = clip;
          else if (p.talk) p.clip0 = clip;
          else p.clip = clip;
          p.pose = talking ? 5 : 4;
        }
      }
      const speaker = peers[group.speaker];
      const greeting = waving && peers.includes(waving);
      for (const p of peers) {
        const to = greeting ? me : p === speaker ? peers[(group.speaker + 1) % peers.length] : speaker;
        const a = atan2(p.x - to.x, p.z - to.z) - p.ry0;
        p.heading = p.ry0 + .62 * atan2(sin(a), cos(a));
      }
    }
    for (const p of waiting) {
      p.x += (p.x0 - p.x) * ease;
      p.z += (p.z0 - p.z) * ease;
      if (p.talk && ((p.talk -= dt) <= 0 || !me || (p.x - me.x) ** 2 + (p.z - me.z) ** 2 > 13)) {
        p.talk = 0;
        p.clip = p.clip0;
      }
      const heading = p.talk ? atan2(p.x - me.x, p.z - me.z) : p.heading ?? p.ry0;
      if (!p.wave) turn(p, heading, ease);
      if (me && (p.x - me.x) ** 2 + (p.z - me.z) ** 2 < 2) {
        p.nx = p.nz = 0;
        grid.avoid(p);
      }
      grid.add(p);
    }
    for (const p of moving) {
      if (p.wave) continue;
      const x = p.x, z = p.z;
      p.q = (p.q + dt * p.speed) % p.period;
      follow(p);
      // Arrastre lateral: después de ceder el paso se vuelve a la trayectoria
      // con suavidad, sin cruzar de golpe al otro lado de un obstáculo.
      const idealX = p.x, idealZ = p.z;
      p.x += (p.offsetX || 0) * (1 - ease);
      p.z += (p.offsetZ || 0) * (1 - ease);
      grid.avoid(p);
      const dx = p.x - x, dz = p.z - z, distance = hypot(dx, dz);
      if (dt > 0 && distance > .0001) {
        const k = Math.min(1, dt * 2.12 / distance);
        p.x = x + dx * k;
        p.z = z + dz * k;
        turn(p, atan2(-dx, -dz), Math.min(1, dt * 10));
      }
      p.offsetX = p.x - idealX;
      p.offsetZ = p.z - idealZ;
      grid.add(p);
    }
  }
  return { all, step, greet, finishWave };
}

// Se elige un punto de apoyo en el talón y otro en la punta de cada zapato
// del avatar, usando la malla de reposo una sola vez por modelo.
const soles = new WeakMap();
function supports(A) {
  if (!soles.has(A)) {
    const { position, aJ } = A.geo.h.attributes;
    const points = [HU.pieI, HU.pieD].map(joint => {
      const sole = new THREE.Box3();
      const p = new THREE.Vector3();
      for (let i = 0; i < position.count; i++) {
        const j = aJ.getX(i);
        if ((j === joint || j === joint + 1) && position.getY(i) < .035)
          sole.expandByPoint(p.fromBufferAttribute(position, i));
      }
      const x = (sole.min.x + sole.max.x) * .5;
      return [[joint, x, sole.min.y, sole.max.z - .03], [joint + 1, x, sole.min.y, sole.min.z + .03]];
    });
    soles.set(A, points);
  }
  return soles.get(A);
}

// Las transformaciones ya están calculadas en la textura de animación.
// Interpolamos únicamente los cuatro puntos de apoyo, sin recalcular el rig.
function project(data, row, next, mix, [joint, x, y, z], target) {
  let a = (row * NB + joint) * 12, b = (next * NB + joint) * 12;
  const half = THREE.DataUtils.fromHalfFloat;
  for (let axis = 0; axis < 3; axis++, a += 4, b += 4) {
    const p0 = half(data[a]) * x + half(data[a + 1]) * y + half(data[a + 2]) * z + half(data[a + 3]);
    const p1 = half(data[b]) * x + half(data[b + 1]) * y + half(data[b + 2]) * z + half(data[b + 3]);
    target[axis] = p0 + (p1 - p0) * mix;
  }
}

export function grounding(max, Q) {
  const map = tex(64, 64, g => {
    const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, 'rgba(0,0,0,.68)');
    q.addColorStop(.38, 'rgba(0,0,0,.46)');
    q.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  }, { clamp: true });
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), mat, max * 3);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.count = 0;
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
  const feet = Array.from({ length: 4 }, () => new Float32Array(3));
  function shadow(x, z, angle, width, length) {
    matrix.makeRotationY(angle).scale(scale.set(width, 1, length)).setPosition(x, .006, z);
    mesh.setMatrixAt(mesh.count++, matrix);
  }
  function place(p) {
    const k = p.s * (1 - smooth(65, 85, Math.sqrt(p.d)));
    shadow(p.x, p.z, p.ry, k * 1.05, k * .86);
    p.y = 0;
    if (p.d >= 18 * 18 || p.pose < 4) return;
    const A = Q.looks[p.look][0], { rows, tex } = A.b;
    const [start, count, fps] = rows[p.clip];
    const f = (uTP.value * fps * p.rate + p.ph) % count;
    const a = start + floor(f), b = start + (floor(f) + 1) % count;
    const sole = supports(A);
    let at = 0, minY = Infinity;
    for (const foot of sole) for (const point of foot) {
      const v = feet[at++];
      project(tex.image.data, a, b, f % 1, point, v);
      minY = Math.min(minY, v[1]);
    }
    const fade = 1 - smooth(12, 18, Math.sqrt(p.d));
    p.y = clamp(-minY, -.06, .06) * p.s * fade;
    const c = cos(p.ry), s = sin(p.ry);
    for (let i = 0; i < 4; i += 2) {
      const heel = feet[i], toe = feet[i + 1];
      const contact = 1 - smooth(.025, .16, Math.min(heel[1], toe[1]) - minY);
      if (contact === 0) continue;
      const x = (heel[0] + toe[0]) * p.s * .5, z = (heel[2] + toe[2]) * p.s * .5;
      const angle = p.ry + atan2(heel[0] - toe[0], heel[2] - toe[2]);
      shadow(p.x + x * c + z * s, p.z + z * c - x * s, angle, .24 * fade * contact, .49 * p.s);
    }
  }
  return { mesh, place };
}
