// Detalle urbano. Cada generador usa su propia secuencia para mantener estable el
// reparto de personas, tráfico y árboles al modificar el decorado.
import * as THREE from 'three';
import { tex, merge } from './geo.js';

function random(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

// Baldosas, juntas de dilatación y registros en las azoteas planas.
export function roofMaterial() {
  const rand = random(114);
  const map = tex(512, 512, g => {
    for (let x = 0; x < 512; x += 16) for (let y = 0; y < 512; y += 16) {
      const v = 186 + 30 * rand();
      g.fillStyle = `rgb(${v},${v - 5},${v - 9})`;
      g.fillRect(x, y, 16, 16);
      g.fillStyle = x % 128 ? '#76695d44' : '#41393299';
      g.fillRect(x, y, 1, 16);
      g.fillStyle = y % 128 ? '#76695d44' : '#41393299';
      g.fillRect(x, y, 16, 1);
    }
    for (let i = 0; i < 10; i++) {
      const x = Math.floor(rand() * 30) * 16, y = Math.floor(rand() * 30) * 16;
      g.fillStyle = '#584b44';
      g.fillRect(x, y, 16, 16);
      g.fillStyle = '#a49d98';
      g.fillRect(x + 2, y + 3, 12, 12);
    }
  });
  return new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .88, side: THREE.DoubleSide });
}

export function rooftop(outline, holes, height, roofs) {
  const path = loop => loop.map(([x, z]) => new THREE.Vector2(x, -z));
  const shape = new THREE.Shape(path(outline));
  for (const hole of holes) shape.holes.push(new THREE.Path(path(hole)));
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, height, 0);
  const { uv, position } = g.attributes;
  const [x0, z0] = outline[0], rand = random(Math.floor(2e6 + x0 * 431 + z0 * 773));
  const surfaces = ['#d3c7b9', '#ad9182', '#c48268', '#cbc3b7', '#adaca4'];
  const color = new THREE.Color(surfaces[Math.floor(rand() * surfaces.length)]);
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / 16, position.getZ(i) / 16);
    color.toArray(colors, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  roofs.push(g);
}

// Las ramas de primer plano se afinan al bifurcarse. A distancia basta el
// tronco, que queda casi totalmente oculto bajo la copa.
export function planeTree(low) {
  const rand = random(9318);
  const bark = tex(256, 512, g => {
    g.fillStyle = '#786f5f';
    g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 1600; i++) {
      const x = rand() * 256, y = rand() * 512;
      g.fillStyle = rand() < .5 ? '#d0ccad5a' : '#44382769';
      g.beginPath();
      g.ellipse(x, y, 1 + 8 * rand(), 2 + 11 * rand(), rand() * .55 - .275, 0, 2 * Math.PI);
      g.fill();
    }
  });
  const trunk = new THREE.CylinderGeometry(.13, .23, 4.65, 8, 1, true).translate(0, 2.325, 0);
  const pieces = [trunk];
  const branch = (a, b, r) => {
    const dir = b.clone().sub(a);
    const rod = new THREE.CylinderGeometry(r * .33, r, dir.length(), 5, 1, true);
    rod.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    pieces.push(rod.translate(...a.clone().lerp(b, .5).toArray()));
  };
  for (let i = 0; i < 5; i++) {
    const theta = i * 2.4, x = Math.cos(theta), z = Math.sin(theta);
    const start = new THREE.Vector3(0, 3.2 + i * .32, 0), end = new THREE.Vector3(1.9 * x, 6 + rand() * 2, 1.9 * z);
    branch(start, end, .105);
    if (!low) branch(start.lerp(end, .54), end.add(new THREE.Vector3(z * 1.35, .9, -x * 1.35)), .063);
  }
  return { trunk, near: merge(pieces), material: new THREE.MeshStandardMaterial({ map: bark, roughness: .96 }) };
}

// Oclusión de contacto para la sombra blanda y corta bajo objetos estáticos.
// No depende de la altura solar ni requiere una pasada de oclusión en móvil.
export function contact(inst, trees, lamps, stalls, benches, bins, posts) {
  const bases = [];
  function place(points, w, d) {
    for (const [x, z] of points) if (Math.hypot(x, z) < 245) bases.push([x, z, w, d]);
  }
  place(trees, 5, 5);
  place(lamps, 1.75, 1.75);
  place(stalls, 6.4, 6.4);
  place(benches, 3.1, 1.4);
  place(bins, 1.4, 1.4);
  place(posts, .74, .74);
  const map = tex(64, 64, g => {
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(0,0,0,.68)');
    gradient.addColorStop(.21, 'rgba(0,0,0,.33)');
    gradient.addColorStop(.64, 'rgba(0,0,0,.09)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, 64, 64);
  }, { clamp: true });
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const matrix = new THREE.Matrix4();
  const shadows = inst(plane, m, bases, (mesh, [x, z, w, d], i) => {
    mesh.setMatrixAt(i, matrix.makeScale(w, 1, d).setPosition(x, .009, z));
  }, false);
  shadows.receiveShadow = false;
}

// Silueta de perfil para vehículos que solo ocupan unos píxeles. Al cerrar
// el paso de rueda con el mismo contorno se evitan cuatro cilindros por coche.
export function distantCar() {
  const shape = new THREE.Shape();
  shape.moveTo(-2.16, .36);
  shape.lineTo(-1.78, .29);
  for (const x of [-1.32, 1.32]) {
    shape.lineTo(x - .32, .3);
    shape.lineTo(x - .22, .02);
    shape.lineTo(x + .22, .02);
    shape.lineTo(x + .32, .3);
  }
  shape.lineTo(2.2, .4);
  shape.lineTo(2.12, .8);
  shape.lineTo(1.02, .99);
  shape.lineTo(.18, 1.42);
  shape.lineTo(-1.2, 1.39);
  shape.lineTo(-1.84, .99);
  shape.lineTo(-2.16, .83);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1.7, bevelEnabled: false });
  g.deleteAttribute('uv');
  return g.translate(0, 0, -.85);
}

export function vehicleShade() {
  // El mapa de sombras estático no puede seguir a los coches. Se desplaza
  // junto al chasis una huella difusa que también sirve de noche.
  const map = tex(128, 64, g => {
    g.fillStyle = '#000';
    g.filter = 'blur(6px)';
    g.fillRect(15, 13, 98, 38);
  }, { clamp: true });
  const mat = new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, opacity: .68, polygonOffset: true, polygonOffsetFactor: -1
  });
  return (length, width) => [new THREE.PlaneGeometry(length, width).rotateX(-Math.PI / 2).translate(0, .04, 0), mat];
}
