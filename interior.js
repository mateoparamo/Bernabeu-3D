// Acabados del graderío y del acceso simulado. Las distancias están en metros.
import * as THREE from 'three';
import { beam, box, grids, lerp, merge, speckle, tex } from './geo.js';

// Árido compartido por los anillos y las escaleras. Semilla local para que
// los detalles del hormigón no cambien la distribución de los espectadores.
export function hormigon() {
  let semilla = 47;
  const azar = () => (semilla = semilla * 16807 % 2147483647) / 2147483647;
  return tex(256, 256, (g, w, h) => {
    const imagen = g.createImageData(w, h), a = imagen.data;
    for (let i = 0; i < a.length; i += 4) {
      const v = 218 + 37 * azar() - (azar() < .045 ? 78 * azar() : 0);
      a[i] = a[i + 1] = a[i + 2] = v;
      a[i + 3] = 255;
    }
    g.putImageData(imagen, 0, 0);
    for (let i = 0; i < 340; i++) {
      g.fillStyle = azar() < .45 ? '#39352620' : '#ffffff8a';
      g.fillRect(azar() * w, azar() * h, 1 + azar() * 3, 1 + azar() * 2);
    }
    g.fillStyle = '#211f1a38';
    g.fillRect(0, 0, 1.4, h);
    g.fillStyle = '#ffffffce';
    g.fillRect(1.4, 0, 1, h);
  }, { aniso: 4 });
}

// Pasamanos tubular de sección redonda. Las normales suaves recogen reflejos
// estrechos incluso en los tramos rectos de la primera fila.
const vertical = new THREE.Vector3(0, 1, 0);
export function tubo(a, b, radio = .027) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const tubo = new THREE.CylinderGeometry(radio, radio, d.length(), 8, 1, true);
  tubo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vertical, d.normalize()));
  return tubo.translate(...a.map((v, i) => (v + b[i]) / 2));
}

const periodo = 3.6, lateral = 1.1;
const pared = [0, 320], techo = [320, 320], suelo = [640, 384];

// Una repetición longitudinal por pareja de lámparas. Se hornean el rebote
// difuso y las sombras de las uniones en el mismo atlas de las tres superficies.
function acabados(ancho) {
  return tex(512, 1024, (g, w, h) => {
    function superficie([y, alto], color, dibujar) {
      g.save();
      g.translate(0, y);
      g.beginPath();
      g.rect(0, 0, w, alto);
      g.clip();
      g.fillStyle = color;
      g.fillRect(0, 0, w, alto);
      dibujar(alto);
      const sombra = g.createLinearGradient(0, 0, 0, alto);
      for (const [k, opacidad] of [[0, .44], [.04, .16], [.18, 0], [.82, 0], [.96, .16], [1, .44]]) {
        sombra.addColorStop(k, 'rgba(11,14,18,' + opacidad + ')');
      }
      g.fillStyle = sombra;
      g.fillRect(0, 0, w, alto);
      g.fillStyle = '#171a2080';
      g.fillRect(0, 0, 1.6, alto);
      g.fillStyle = '#ffffff3d';
      g.fillRect(1.6, 0, 1.3, alto);
      g.restore();
    }
    function luz(y, rx, ry, intensidad) {
      g.save();
      g.translate(w / 2, y);
      g.scale(rx, ry);
      const l = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      l.addColorStop(0, 'rgba(255,251,238,' + intensidad + ')');
      l.addColorStop(1, 'rgba(255,251,238,0)');
      g.fillStyle = l;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    superficie(pared, '#9d9f9e', alto => {
      g.fillStyle = '#777c80';
      g.fillRect(0, alto * .59, w, alto * .41);
      g.fillStyle = '#1c3986';
      g.fillRect(0, alto * .52, w, alto * .07);
      g.fillRect(0, alto * .50, w, 2);
      g.fillStyle = '#31373b';
      g.fillRect(0, alto - 19, w, 19);
      g.fillStyle = '#2427334d';
      g.fillRect(w / 2, 0, 1.4, alto);
      const sombra = g.createLinearGradient(0, alto * .66, 0, alto * .74);
      sombra.addColorStop(0, '#1b1e2510');
      sombra.addColorStop(.4, '#1b1e2577');
      sombra.addColorStop(1, '#1b1e2500');
      g.fillStyle = sombra;
      g.fillRect(0, alto * .66, w, alto * .08);
      luz(alto * .21, w / 2, alto * .80, .55);
    });
    superficie(techo, '#7b8083', alto => {
      for (let i = 1; i < 7; i++) {
        g.fillStyle = '#2c333788';
        g.fillRect(0, i * alto / 7, w, 1.4);
        g.fillStyle = '#f6f7f740';
        g.fillRect(0, i * alto / 7 + 1.4, w, 1);
      }
      for (const s of [-1, 1]) luz(alto * (.5 + s * lateral / ancho), 205, 43, .73);
    });
    superficie(suelo, '#686d72', alto => {
      for (const s of [-1, 1]) luz(alto * (.5 + s * lateral / ancho), 255, 164, .27);
    });
    speckle(g, w, h, 16000, .13);
  }, { aniso: 4 });
}

export function tunel(add, z0, z1, mitad, altura) {
  const inicio = z0 + .2, primerFoco = z0 - 2, ancho = mitad * 2;
  const mapa = acabados(ancho);
  const material = new THREE.MeshStandardMaterial({
    map: mapa, roughness: .78, side: THREE.DoubleSide, envMapIntensity: .28,
    emissive: '#fff5e9', emissiveMap: mapa, emissiveIntensity: .32
  });
  const tramo = (zona, x, y) => ({
    nu: 96, nv: 1,
    f(u, v) {
      const z = lerp(inicio, z1, u);
      return [30 + x(v), altura(z) + y(v), z];
    },
    uv: (u, v, p) => [.5 + (primerFoco - p[2]) / periodo, 1 - (zona[0] + lerp(zona[1] - 3, 3, v)) / mapa.image.height]
  });
  const transversal = v => (v - .5) * ancho;
  add(grids([
    tramo(pared, () => -mitad, v => 2.75 * v),
    tramo(pared, () => mitad, v => 2.75 * v),
    tramo(techo, transversal, () => 2.75),
    tramo(suelo, transversal, () => .01)
  ]), material, undefined, false);

  const metal = [], luz = [];
  for (const s of [-1, 1]) {
    const eje = 30 + s * lateral, borde = 30 + s * mitad, rail = borde - s * .105;
    // El desnivel se evalúa en ambos extremos de cada luminaria.
    for (let i = 0; i < 8; i++) {
      const z = primerFoco - i * periodo;
      const a = altura(z - .75), b = altura(z + .75);
      const foco = (w, h, l, y) => new THREE.BoxGeometry(w, h, Math.hypot(l, (b - a) * l / 1.5))
        .rotateX(-Math.atan2(b - a, 1.5)).translate(eje, y + (a + b) / 2, z);
      metal.push(foco(.18, .07, 1.54, 2.72));
      luz.push(foco(.14, .027, 1.5, 2.675));
    }
    const punto = (z, y) => [rail, altura(z) + y, z];
    const intervalos = 32;
    for (let i = 0; i <= intervalos; i++) {
      const z = lerp(z1 + .18, z0, i / intervalos);
      if (i) metal.push(tubo(punto(lerp(z1 + .18, z0, (i - 1) / intervalos), .96), punto(z, .96), .024));
      if (i === 0 || i === intervalos) {
        metal.push(tubo(punto(z, .96), [borde, altura(z) + .96, z], .024));
      } else if (i % 2 === 0) {
        metal.push(beam([borde, altura(z) + .87, z], punto(z, .87), .03),
          box(.03, .09, .03, rail, altura(z) + .915, z));
      }
    }
  }
  add(merge(metal), new THREE.MeshStandardMaterial({
    color: '#b7bdc2', roughness: .31, metalness: .68, envMapIntensity: .48, emissive: '#292c31'
  }), undefined, false);
  add(merge(luz), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.1, 2.85) }), undefined, false, false).name = 'Difusores del túnel';
  return material;
}
