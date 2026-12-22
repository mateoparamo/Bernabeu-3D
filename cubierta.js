// Cubierta retráctil. Cada mitad recoge cinco paños entre seis cerchas.
// Las cotas del mecanismo y la forma de los pliegues son aproximadas.
import * as THREE from 'three';
import { TAU, PI, sin, roof, grids, box, beam, merge, lerp } from './geo.js';

export function cubierta(add, out, low) {
  const metal = new THREE.MeshStandardMaterial({ color: '#b7bdc3', metalness: .65, roughness: .42 });
  const oscuro = new THREE.MeshStandardMaterial({ color: '#414952', roughness: .6, side: THREE.DoubleSide });
  const chapa = new THREE.MeshStandardMaterial({ color: '#d8dce2', roughness: .42, side: THREE.DoubleSide, metalness: .6 });
  const borde = (u, r, h) => roof(u * TAU, 1 - r, h);
  const nu = low ? 160 : 256;
  // Remate continuo de la boca, con tapajuntas y franja en sombra bajo el vuelo.
  add(grids([
    { nu, nv: 1, f: (u, v) => borde(u, .018 * v, -.14) },
    { nu, nv: 1, f: (u, v) => borde(u, 0, -.14 + v * .55) }
  ]), chapa);
  add(grids([{ nu, nv: 1, f: (u, v) => borde(u, .001, .36 + v * .82) }]), oscuro);

  const maxZ = 36.9, inicio = .21, paso = 10.83;
  const arco = z => 51.9 + 1.52 * (1 - (z / maxZ) ** 2);
  const vias = [], celosia = [];
  for (const z of [-maxZ, maxZ]) {
    vias.push(box(129, .52, .78, 0, 50.84, z), box(129, .18, .38, 0, 51.19, z));
    for (let k = -10; k <= 10; k++) vias.push(box(.38, 1.28, 1.55, k * 6.3, 50.21, z));
  }
  add(merge(vias), metal);
  // Todas las cerchas comparten la misma geometría y conservan su sección al plegar.
  const p = (i, h, x = 0) => {
    const z = maxZ * (i / 10 - 1);
    // El cordón inferior sube al alcanzar el carro para salvar el carril.
    const peralte = h < 0 ? Math.min(1, .31 + .42 * Math.min(i, 20 - i)) : 1;
    return [x, arco(z) + h * peralte, z];
  };
  for (let i = 0; i < 20; i++) {
    // Chapa de cierre entre paños. En el centro cubre la junta de las dos hojas.
    celosia.push(beam(p(i, .15), p(i + 1, .15), .058).scale(.42 / .058, 1, 1),
      beam(p(i, 0), p(i + 1, 0), .3));
    if (low) {
      celosia.push(beam(p(i, -1.08), p(i + 1, -1.08), .24),
        beam(p(i, 0), p(i + .5, -1.08), .135),
        beam(p(i + .5, -1.08), p(i + 1, 0), .135));
    } else {
      for (const x of [-.23, .23]) {
        celosia.push(beam(p(i, -1.08, x), p(i + 1, -1.08, x), .16),
          beam(p(i, 0), p(i + .5, -1.08, x), .11),
          beam(p(i + .5, -1.08, x), p(i + 1, 0), .11));
      }
    }
  }
  for (const z of [-maxZ, maxZ]) {
    celosia.push(box(1.02, .38, .72, 0, 51.78, z));
    for (const x of [-.31, .31]) {
      const rueda = new THREE.CylinderGeometry(.18, .18, .48, low ? 8 : 16);
      celosia.push(rueda.rotateX(PI / 2).translate(x, 51.46, z));
    }
  }
  const cerchas = new THREE.InstancedMesh(merge(celosia), chapa, 12);
  cerchas.castShadow = cerchas.receiveShadow = true;
  out.group.add(cerchas);

  // La lámina se tensa al cerrar y cae en pliegues al agrupar las cerchas
  // debajo de los fondos. Se interpola en la GPU, sin regenerar las mallas.
  const pano = plegado => grids(Array.from({ length: 5 }, (_, k) => ({
    nu: low ? 16 : 24, nv: low ? 24 : 40,
    f: (u, v) => {
      const z = (2 * v - 1) * maxZ;
      // Al recogerse, los cuatro pliegues alojan la longitud del tejido
      // bajo el vuelo. Se acortan junto a los carriles de rodadura.
      const pliegue = -Math.abs(sin(4 * PI * u)) * (.44 + .89 * Math.min(1, v * 20, (1 - v) * 20));
      const curva = sin(PI * u) * (.49 + .14 * sin(3 * PI * v) ** 2 + .03 * sin(20 * PI * v));
      return [(k + u) * paso, arco(z) + .11 + (plegado ? pliegue : curva), z];
    }
  })));
  const lona = pano(false), pliegue = pano(true);
  lona.morphAttributes.position = [pliegue.attributes.position];
  lona.morphAttributes.normal = [pliegue.attributes.normal];
  const tejido = new THREE.MeshStandardMaterial({
    color: '#e5e9ec', roughness: .68, side: THREE.DoubleSide
  });
  // La lámina difunde la luz del estadio, sin dejar ver con nitidez las
  // gradas y el videomarcador desde el aire. Sombra junto a cada cercha.
  tejido.onBeforeCompile = shader => {
    shader.uniforms.uFocos = out.glow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPano;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPano=uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPano; uniform float uFocos;')
      .replace('#include <emissivemap_fragment>', `
        float centro = 1. - abs(2. * vPano.x - 1.);
        float remate = 1. - abs(2. * vPano.y - 1.);
        float libre = smoothstep(0., .25, centro) * smoothstep(0., .16, remate);
        // Juntas transversales con filtrado para evitar parpadeos a distancia.
        float franja = 24. * vPano.y;
        float pixel = max(.001, fwidth(franja));
        float junta = 1. - smoothstep(.008, .015 + pixel, abs(fract(franja + .5) - .5));
        float costura = 1. - .27 * junta * min(1., .07 / pixel);
        diffuseColor.rgb *= (.68 + .32 * libre) * costura;
        totalEmissiveRadiance += vec3(.30, .34, .39) * uFocos * libre * costura;`);
  };
  out.panels = [1, -1].map(s => [add(lona, tejido, out.group, false), s]);
  const transform = new THREE.Matrix4();
  out.setRoof = apertura => {
    const x = lerp(inicio, 54.9, apertura), dx = lerp(paso, 1.56, apertura);
    let i = 0;
    for (const [malla, s] of out.panels) {
      malla.position.x = s * x;
      malla.scale.x = s * dx / paso;
      malla.morphTargetInfluences[0] = apertura;
      for (let k = 0; k <= 5; k++) cerchas.setMatrixAt(i++, transform.makeTranslation(s * (x + k * dx), 0, 0));
    }
    cerchas.instanceMatrix.needsUpdate = true;
    cerchas.computeBoundingSphere();
  };
  out.setRoof(1);
}

// Megacerchas longitudinales de 144 m entre los ejes de los fondos.
// La sección, los arriostramientos y las cotas son aproximaciones.
export function estructuraCubierta(add, inside, inMat, low) {
  const barras = [], mitad = 144 / 2;
  function cercha(a, b, n, y0, y1, ancho) {
    const p = (k, y) => [lerp(a[0], b[0], k / n), y, lerp(a[1], b[1], k / n)];
    for (const y of [y0, y1]) barras.push(beam(p(0, y), p(n, y), ancho));
    for (let k = 0; k <= n; k++) {
      barras.push(beam(p(k, y0), p(k, y1), ancho * .52));
      if (k < n) barras.push(beam(p(k, k % 2 ? y1 : y0), p(k + 1, k % 2 ? y0 : y1), ancho * .57));
    }
  }
  for (const s of [-1, 1]) {
    const x = s * mitad;
    // Cerchas transversales y soporte del videomarcador sobre cada fondo.
    for (const d of [-.9, .9]) cercha([x + d, -88], [x + d, 88], 20, 45.9, 50.2, .55);
    cercha([s * 56.5, -38.2], [s * 56.5, 38.2], 12, 47.2, 49.75, .33);
    for (const z of [38.2 * s, 70 * s]) {
      for (const d of [-.8, .8]) cercha([-mitad, z + d], [mitad, z + d], 18, 46.4, 50.4, .5);
      // Enlazar los cordones inferiores de ambas caras.
      for (let j = 0; j <= 18; j++) {
        const centro = j * 8 - mitad;
        barras.push(box(.28, .26, 1.6, centro, 46.4, z));
        if (!low && j < 18) {
          const lado = j % 2 ? -.8 : .8;
          barras.push(beam([centro, 46.4, z + lado], [centro + 8, 46.4, z - lado], .17));
        }
      }
    }
    for (let k = 0; k < 14; k++) {
      const t = -65 + k * 10;
      cercha([t, s * 39], [t, s * 88], 7, 47.2, 50, .28);
    }
    barras.push(box(144, .43, .44, 0, 47.2, s * 88));
    for (let z = -32; z <= 32; z += 8) {
      cercha([s * 56.5, z], [x, z], 3, 47.2, 49.75, .24);
    }
  }
  const acero = inMat({ color: '#c6cdd3', roughness: .49, metalness: .34, envMapIntensity: .72 });
  add(merge(barras), acero, inside).name = 'Estructura interior de la cubierta';
}
