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
  const p = (i, h) => {
    const z = maxZ * (i / 10 - 1);
    return [0, arco(z) + h, z];
  };
  for (let i = 0; i < 20; i++) {
    celosia.push(beam(p(i, 0), p(i + 1, 0), .38),
      beam(p(i, -1.08), p(i + 1, -1.08), .24),
      beam(p(i, 0), p(i + .5, -1.08), .135),
      beam(p(i + .5, -1.08), p(i + 1, 0), .135));
  }
  for (const z of [-maxZ, maxZ]) celosia.push(box(.42, .62, .72, 0, 51.59, z));
  const cerchas = new THREE.InstancedMesh(merge(celosia), chapa, 12);
  cerchas.castShadow = cerchas.receiveShadow = true;
  out.group.add(cerchas);

  // La lámina se tensa al cerrar y cae en pliegues al agrupar las cerchas
  // debajo de los fondos. Se interpola en la GPU, sin regenerar las mallas.
  const pano = plegado => grids(Array.from({ length: 5 }, (_, k) => ({
    nu: low ? 8 : 16, nv: 24,
    f: (u, v) => {
      const z = (2 * v - 1) * maxZ;
      const curva = sin(PI * u) * (.52 + .16 * sin(3 * PI * v) ** 2);
      return [(k + u) * paso, arco(z) + .11 + (plegado ? -1.5 : 1) * curva, z];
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
        float transmision = smoothstep(0., .18, centro) * smoothstep(0., .15, remate);
        totalEmissiveRadiance += vec3(.32, .35, .39) * uFocos * transmision;`);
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
