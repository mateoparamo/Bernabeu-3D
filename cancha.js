// Terreno de juego. Se genera una sola textura para mantener las líneas
// continuas sobre las seis bandejas y las briznas cercanas a la cámara.
import * as THREE from 'three';
import { tex, clamp, TAU, PI, cos, sin } from './geo.js';
import { PASILLOS, peldaños } from './pasillos.js';

export function cesped(low) {
  const w = low ? 1536 : 3072, h = Math.round(w * 76.5 / 113.5);
  // Semilla propia para que cambiar detalles del césped no cambie el barrio.
  let semilla = 753;
  const azar = () => (semilla = semilla * 16807 % 2147483647) / 2147483647;
  return tex(w, h, g => {
    g.translate(w / 2, h / 2);
    g.scale(w / 113.5, h / 76.5);
    g.fillStyle = '#35713b';
    g.fillRect(-57, -39, 114, 78);

    // Dieciocho pasadas de cortacésped, alineadas con las áreas.
    for (const s of [-1, 1]) {
      let x = 52.5;
      for (let i = 0; i < 9; i++) {
        const d = i < 6 ? 5.5 : 6.5;
        g.fillStyle = (i % 2 === 0) === (s > 0) ? '#508f40' : '#408137';
        g.fillRect(s * x, -34, -s * (d + .025), 68);
        // Solape mínimo de las ruedas entre pasadas.
        g.fillStyle = '#1436201a';
        g.fillRect(s * x, -34, -s * .075, 68);
        x -= d;
      }
    }
    // Zonas pisadas y pequeños desperfectos en las áreas de portería.
    for (const cx of [-51.8, 0, 51.8]) {
      g.save();
      g.translate(cx, 0);
      g.scale(cx ? 1.65 : 3.2, cx ? 4.7 : 2);
      const wear = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      wear.addColorStop(0, cx ? '#a68b547a' : '#a9a35138');
      wear.addColorStop(1, '#a68b5400');
      g.fillStyle = wear;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
      g.fillStyle = '#ab976849';
      for (let i = 0; i < 290; i++) {
        const a = azar() * TAU, d = azar() * azar();
        g.fillRect(cx + cos(a) * d * 3, sin(a) * d * 6, .03 + azar() * .15, .02 + azar() * .05);
      }
    }

    // IFAB, regla 1. Dimensiones exteriores de 105 × 68 m. La pintura
    // ocupa 12 cm, incluidos en la superficie que delimita cada línea.
    const ancho = .12, medio = ancho / 2, X = 52.5 - medio, Z = 34 - medio;
    g.lineWidth = ancho;
    g.strokeStyle = g.fillStyle = '#f6f7ed';
    const arco = (x, z, r, a = 0, b = TAU) => {
      g.beginPath(); g.arc(x, z, r, a, b); g.stroke();
    };
    const punto = x => { g.beginPath(); g.arc(x, 0, .13, 0, TAU); g.fill(); };
    g.strokeRect(-X, -Z, 2 * X, 2 * Z);
    g.beginPath(); g.moveTo(0, -Z); g.lineTo(0, Z); g.stroke();
    arco(0, 0, 9.15 - medio); punto(0);
    for (let i = 0; i < 2; i++) {
      g.save();
      g.rotate(i * PI);
      for (const fondo of [16.5, 5.5]) {
        const z = fondo + 3.66 - medio;
        g.strokeRect(X, -z, -fondo + ancho, 2 * z);
      }
      punto(41.5);
      const a = Math.acos((5.5 - medio) / (9.15 - medio));
      arco(41.5, 0, 9.15 - medio, PI - a, PI + a);
      arco(X, Z, 1, PI, PI * 1.5);
      arco(X, -Z, 1, PI / 2, PI);
      for (const s of [-1, 1]) {
        g.fillRect(52.62, s * (Z - 10.15) - medio, .28, ancho);
        g.fillRect(X - 10.15 - medio, s * 34.12, ancho, s * .28);
      }
      g.restore();
    }

    // Áreas técnicas frente a los banquillos de la Castellana.
    g.setLineDash([.54, .38]); g.lineWidth = .09;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(s * 7.8, 38.24); g.lineTo(s * 7.8, 35);
      g.lineTo(s * 20.4, 35); g.lineTo(s * 20.4, 38.24); g.stroke();
    }

    // Variaciones de pigmento y fibras también sobre la pintura.
    g.resetTransform();
    const pixels = g.getImageData(0, 0, w, h);
    const d = pixels.data;
    let state = 0x7d55;
    for (let i = 0; i < d.length; i += 4) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const v = (state >>> 24) / 10 - 12.75;
      d[i] += v + ((state >> 16) & 7) - 3;
      d[i + 1] += v;
      d[i + 2] += v * .6;
    }
    g.putImageData(pixels, 0, 0);
  }, { clamp: true, aniso: 16 });
}

// Una llamada de dibujo para los 22 jugadores y otra para el balón.
// Cada jugador proyecta una sombra de contacto
// y penumbras tenues opuestas a las cuatro líneas de focos. El balón se
// separa de su sombra al elevarse y la penumbra se ensancha.
export function sombrasDePartido(gear) {
  const sombra = tex(128, 128, g => {
    g.translate(64, 64);
    function mancha(x, y, rx, ry, opacidad) {
      g.save(); g.translate(x, y); g.scale(rx, ry);
      const fade = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      fade.addColorStop(0, 'rgba(0,0,0,' + opacidad + ')');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fade; g.fillRect(-1, -1, 2, 2); g.restore();
    }
    for (let i = 0; i < 4; i++) {
      mancha(0, 23, 9, 37, .16);
      g.rotate(PI / 2);
    }
    mancha(0, 0, 14, 14, .48);
  }, { clamp: true });
  const mat = new THREE.MeshBasicMaterial({
    map: sombra, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
  });
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2);
  const sombras = new THREE.InstancedMesh(plane, mat, 22);
  sombras.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sombras.frustumCulled = false;
  const pelota = new THREE.Mesh(plane, mat.clone());
  gear.add(sombras, pelota);
  const pose = new THREE.Matrix4().makeScale(5, 1, 5);
  return partido => {
    for (let i = 0; i < partido.J.length; i++) {
      const j = partido.J[i];
      sombras.setMatrixAt(i, pose.setPosition(j.x, .031, j.z));
    }
    sombras.instanceMatrix.needsUpdate = true;
    const p = partido.b.p, altura = clamp(p.y - .112, 0, 6);
    pelota.position.set(p.x, .034, p.z);
    pelota.scale.setScalar(1.7 + altura * .7);
    pelota.material.opacity = 1 / (1 + altura);
  };
}

// El marcador entero comparte dos paneles de una textura. Los fondos y
// laterales muestran el mismo partido, las curvas llevan la cinta continua.
export function marcador(fuente) {
  const panel = 1280, ancho = 2048, alto = 256;
  const mapa = tex(ancho, alto, g => {
    const fondo = g.createLinearGradient(0, 0, 0, alto);
    fondo.addColorStop(0, '#254ec2'); fondo.addColorStop(.55, '#122a84'); fondo.addColorStop(1, '#091849');
    g.fillStyle = fondo; g.fillRect(0, 0, ancho, alto);
    g.strokeStyle = '#6f94ff66'; g.lineWidth = 3;
    for (let i = 0; i < 13; i++) {
      g.beginPath(); g.moveTo(0, 126 + i * 6);
      g.bezierCurveTo(750, 452 - i * 10, 1280, -180 + i * 26, ancho, 126 + i * 6);
      g.stroke();
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.font = '700 110px ' + fuente;
    g.fillText('BERNABÉU', (panel + ancho) / 2, 128, 710);
    for (const [x, nombre, color] of [[420, 'LOCAL', '#fff'], [860, 'VISITANTE', '#ff4263']]) {
      g.fillStyle = color; g.fillRect(x - 78, 18, 156, 7);
      g.fillStyle = '#fff'; g.font = '600 35px ' + fuente;
      g.fillText(nombre, x, 217, 164);
    }
    g.fillStyle = '#081442'; g.fillRect(536, 70, 208, 86);
    g.fillStyle = '#e5c37b'; g.fillRect(604, 162, 72, 4);
    g.strokeStyle = '#819edb'; g.lineWidth = 3;
    for (const x of [180, 1100]) {
      g.fillStyle = '#091d52'; g.fillRect(x - 143, 28, 286, 200);
      g.strokeRect(x - 131.25, 43, 262.5, 170);
      g.beginPath(); g.arc(x, 128, 22.875, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(x, 43); g.lineTo(x, 213); g.stroke();
      g.fillStyle = g.strokeStyle;
      for (const s of [-1, 1]) {
        const linea = x + s * 131.25;
        g.strokeRect(linea, 77.6, -s * 41.25, 100.8);
        g.strokeRect(linea, 105.1, -s * 13.75, 45.8);
        g.fillRect(linea - s * 27.5 - 1.6, 126.4, 3.2, 3.2);
      }
    }
  }, { clamp: true, aniso: 4 });
  const g = mapa.image.getContext('2d');
  const fijo = document.createElement('canvas');
  fijo.width = panel; fijo.height = alto;
  fijo.getContext('2d').drawImage(mapa.image, 0, 0);
  function actualizar(min, seg, local, visitante, partido) {
    g.drawImage(fijo, 0, 0);
    g.fillStyle = '#fff'; g.font = '700 160px ' + fuente;
    g.fillText(local, 420, 116, 164); g.fillText(visitante, 860, 116, 164);
    g.font = '600 61px ' + fuente;
    g.fillText(String(min).padStart(2, '0') + ':' + String(seg).padStart(2, '0'), 640, 118, 198);
    if (partido) {
      const punto = (x, z, color, r) => {
        g.fillStyle = color;
        for (const cx of [180, 1100]) {
          g.beginPath(); g.arc(cx + x * 2.5, 128 + z * 2.5, r, 0, TAU); g.fill();
        }
      };
      for (const j of partido.J) punto(j.x, j.z, j.e ? '#ff4263' : '#fff', 5.8);
      punto(partido.b.p.x, partido.b.p.z, '#ffd141', 7);
    }
    mapa.needsUpdate = true;
  }
  const uvTrasera = (u, v) => [(328 + 624 * u) / ancho, v];
  return { mapa, actualizar, corte: panel / ancho, uvTrasera };
}

// Asiento de plástico moldeado. La sección de la carcasa forma el respaldo,
// el canto y la pata con el mismo presupuesto de triángulos que dos cajas.
export function butaca() {
  const puntos = [], tonos = [], caras = [];
  // ancho medio, altura, fondo y oclusión local
  const perfil = [
    [.19, .39, -.22, .65], [.216, .445, -.20, 1], [.218, .418, .105, .62],
    [.21, .46, .155, .62], [.216, .79, .205, 1], [.18, .86, .21, 1],
    [.174, .865, .267, 1.15], [.216, .80, .27, .93], [.211, .388, .207, .74],
    [.195, .376, .07, .5], [.19, .39, -.22, .65],
  ];
  for (const [i, [x, y, z, c]] of perfil.entries()) {
    puntos.push(-x, y, z, x, y, z);
    tonos.push(c, c, c, c, c, c);
    const a = i * 2;
    if (i) caras.push(a - 2, a, a - 1, a - 1, a, a + 1);
  }
  const i = puntos.length / 3;
  puntos.push(-.12, .39, .17, .12, .39, .17, -.08, 0, .13, .08, 0, .13);
  tonos.push(...Array(12).fill(.23));
  caras.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(puntos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(tonos, 3));
  geo.setIndex(caras);
  geo.computeVertexNormals();
  return geo;
}

// El desnivel entre filas se reparte en peldaños en los pasillos. Los ejes
// coinciden con los huecos de G.walk y quedan libres para el personaje.
export function escaleras(gradas, grupo, material) {
  const piezas = [], pose = new THREE.Matrix4(), giro = new THREE.Matrix4();
  const escalon = new THREE.Color('#8a8c91'), borde = new THREE.Color('#fae6ab');
  for (const t of gradas) {
    const n = peldaños(t), paso = t.t / n;
    function tramo(cx, cz, nx, nz) {
      giro.makeRotationY(Math.atan2(nx, nz));
      function pieza(d, y, alto, fondo, color) {
        pose.makeScale(1.19, alto, fondo).premultiply(giro);
        pose.setPosition(cx + nx * d, y, cz + nz * d);
        piezas.push([pose.clone(), color]);
      }
      for (let k = 0; k < t.n - 1; k++) {
        const d = 7 + t.d + k * t.t, y = t.y + k * t.r;
        for (let j = 0; j < n; j++) {
          const alto = t.r * j / n;
          if (j) pieza(d + paso * (j + .5), y + alto / 2, alto, paso, escalon);
          pieza(d + paso * j + .025, y + alto, .014, .053, borde);
        }
      }
    }
    for (const p of PASILLOS) tramo(p.cx, p.cz, p.nx, p.nz);
  }
  // La contrahuella se oscurece junto a la huella inferior. Los cantos de
  // contraste conservan su propio color por instancia y la misma geometría.
  const caja = new THREE.BoxGeometry(), { position, normal, uv } = caja.attributes;
  const color = [];
  for (let i = 0; i < position.count; i++) {
    const tono = normal.getY(i) > .5 ? 1 : position.getY(i) > 0 ? .9 : .53;
    color.push(tono, tono, tono);
    uv.setXY(i, .09 + .7 * uv.getX(i), .28 + .2 * uv.getY(i));
  }
  caja.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  material.vertexColors = true;
  const m = new THREE.InstancedMesh(caja, material, piezas.length);
  piezas.forEach(([p, color], i) => { m.setMatrixAt(i, p); m.setColorAt(i, color); });
  m.receiveShadow = true;
  grupo.add(m);
}
