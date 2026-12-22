// Detalle de primer plano para el personaje que recorre el estadio.
import * as THREE from 'three';
import { huesos } from './personas.js';
import { tex, smooth, clamp, TIERS } from './geo.js';
import { avance, lateral, peldaños } from './pasillos.js';

// Tres manchas en una sola malla. La sombra ambiental ancha permanece en
// los saltos y cada sombra de contacto sigue la planta de su propio pie.
export function apoyo(grupo) {
  const mapa = tex(96, 96, g => {
    const grad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    grad.addColorStop(0, '#000');
    grad.addColorStop(.36, 'rgba(0,0,0,.68)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 96, 96);
  }, { clamp: true });
  const geo = new THREE.BufferGeometry(), indices = [], uv = [];
  const pos = new THREE.BufferAttribute(new Float32Array(36), 3).setUsage(THREE.DynamicDrawUsage);
  const color = new THREE.BufferAttribute(new Float32Array(48).fill(1), 4).setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < 12; i += 4) {
    uv.push(0, 0, 1, 0, 0, 1, 1, 1);
    indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
  }
  geo.setIndex(indices);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', color);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const sombra = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    map: mapa, transparent: true, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1
  }));
  sombra.frustumCulled = false;
  grupo.add(sombra);

  function mancha(j, inicio, x, z, ancho, largo, ang, alfa) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const grada = j.reg === 'grada', t = TIERS[j.nivel], p = j.pasillo;
    const n = j.sit || Math.abs(lateral(p, x, z)) > .6 ? 1 : peldaños(t);
    const paso = t.t / n;
    const fila = clamp(Math.floor(avance(t, p, x, z) / paso), 0, (t.n - 1) * n);
    for (let k = 0; k < 4; k++) {
      const u = k & 1 ? ancho : -ancho, v = k & 2 ? largo : -largo;
      let X = x + c * u + s * v, Z = z - s * u + c * v;
      // Recortar en los peldaños, proyectar sobre la pendiente en el túnel.
      if (grada) {
        const d = avance(t, p, X, Z);
        const correccion = clamp(d, fila * paso, (fila + 1) * paso) - d;
        X += p.nx * correccion;
        Z += p.nz * correccion;
      }
      const y = grada ? t.y + t.r * fila * paso / t.t : j.suelo(X, Z);
      pos.setXYZ(inicio + k, X, y + .014, Z);
      color.setW(inicio + k, alfa);
    }
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  return jugador => {
    sombra.visible = !jugador.fp;
    if (!sombra.visible) return;
    const { p, ry, sit } = jugador;
    mancha(jugador, 0, p.x, p.z, .57, .51, ry, sit ? .12 : .23);
    for (let k = 0; k < 2; k++) {
      const i = 22 + 4 * k;
      a.fromArray(huesos[i], 12).applyMatrix4(jugador.a.o.matrix);
      b.fromArray(huesos[i + 1], 12).applyMatrix4(jugador.a.o.matrix);
      const vuelo = smooth(.015, .24, Math.min(a.y - .089, b.y) - p.y);
      mancha(jugador, 4 + k * 4, (a.x + b.x) / 2, (a.z + b.z) / 2,
        .125 + .13 * vuelo, .222 + .05 * vuelo, Math.atan2(a.x - b.x, a.z - b.z), .63 * (1 - vuelo));
    }
    pos.needsUpdate = color.needsUpdate = true;
  };
}

// Momento del apoyo izquierdo en cada captura de Rocketbox, como fracción
// de la zancada. Mantiene el pie adelantado al pasar de un ritmo a otro.
const apoyos = {
  m: { pasea: .72, anda: .22, corre: .26, esprinta: .72 },
  f: { pasea: .31, anda: .24, corre: .24, esprinta: .19 }
};

export function avanzar(a, velocidad) {
  const { g, pel } = a.A, previo = a.cur.name;
  const fases = apoyos[g];
  const sprint = velocidad > (previo === 'esprinta' ? 4.1 : 4.55);
  const carrera = velocidad > (previo === 'corre' ? 2.26 : 2.55);
  const lento = velocidad < (previo === 'pasea' ? 1.13 : .94);
  const modo = sprint ? 'esprinta' : carrera ? 'corre' : lento ? 'pasea' : 'anda';
  const clip = a.P.clips[modo][g];
  const escala = pel / (g === 'f' ? .917 : .902);
  const ritmo = clamp(velocidad / (clip.v * escala), .47, 1.72);
  if (modo !== previo) {
    const fase = previo in fases ? a.t / a.len - fases[previo] : -.25;
    const t = ((fase + fases[modo] + 1) % 1) * clip.n / clip.fps;
    a.play(modo, { t, fade: previo in fases ? .15 : .2, rate: ritmo });
  } else a.rate = ritmo;
}
