// Detalle urbano. Cada generador usa su propia secuencia para mantener estable el
// reparto de personas, tráfico y árboles al modificar el decorado.
import * as THREE from 'three';
import { tex, merge } from './geo.js';

// Una misma altura para la fachada, el tejado y el reflejo en el acero.
export const alturaEdificio = e => e[6].height ?? 4.2 + (e[2] - 1) * 3.05;

function random(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

// En la primera fila, cada vano tiene jambas, dintel y alféizar. El marco queda
// retranqueado respecto a la fábrica. El atlas se aplica de forma continua
// sobre las caras del hueco. En la distancia solo se envía un cuadrilátero.
export function walls(segments) {
  const pos = [], uv = [], idx = [], blocks = [], paint = [], color = new THREE.Color();
  for (const wall of segments) {
    const { id, height, tower, colour, detail } = wall;
    if (colour) color.set(colour);
    else color.setRGB(-1, -1, -1);
    const vertex = (u, t, depth = 0, shade = 1) => {
      const v = pos.length / 3, p = wall.f(u, t);
      if (depth) {
        p[0] -= detail.nx * depth;
        p[2] -= detail.nz * depth;
      }
      pos.push(...p);
      uv.push(...wall.uv(u, t));
      blocks.push(id, height, tower);
      paint.push(color.r, color.g, color.b, shade);
      return v;
    };
    const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);
    if (!detail) {
      quad(vertex(0, 0), vertex(1, 0), vertex(1, 1), vertex(0, 1));
      continue;
    }
    const { n, floors, first, k } = detail;
    for (let col = 0; col < n; col++) {
      const tall = k === 2 || (first + col) % 2 === 0;
      const half = [1.65, 1.8, 1.2, 1.55][k] * (tall ? 1 : 1.05) / 7.4;
      const bottom = (tall ? .46 : 1.29) / 3.05;
      for (let row = 0; row < floors; row++) {
        const rect = (w, low, high, depth, shade) => {
          const left = (col + .5 - w) / n, right = (col + .5 + w) / n;
          const base = (row + low) / floors, top = (row + high) / floors;
          return [vertex(left, base, depth, shade), vertex(right, base, depth, shade),
                  vertex(right, top, depth, shade), vertex(left, top, depth, shade)];
        };
        const frame = rect(.5, 0, 1, 0, 1);
        const outer = rect(half + .018, bottom - .012, .914, 0, 1);
        const inset = rect(half, bottom, .889, .18, .81);
        quad(...inset);
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          quad(frame[i], frame[j], outer[j], outer[i]);
          // Normales independientes en el dintel y las caras interiores.
          const side = pos.length / 3;
          for (const v of [outer[i], outer[j], inset[j], inset[i]]) {
            pos.push(pos[v*3], pos[v*3+1], pos[v*3+2]);
            uv.push(uv[v*2], uv[v*2+1]);
            blocks.push(id, height, tower);
            paint.push(color.r, color.g, color.b, i === 2 ? .38 : .68);
          }
          quad(side, side + 1, side + 2, side + 3);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aBlock', new THREE.Float32BufferAttribute(blocks, 3));
  g.setAttribute('aPaint', new THREE.Float32BufferAttribute(paint, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Una celda del atlas abarca una planta y un módulo de fachada. El mapa de
// rugosidad distingue vidrio, perfiles, persianas y fábrica incluso en móvil.
export function facade([map, emissiveMap, normalMap, roughnessMap]) {
  const mat = new THREE.MeshStandardMaterial({
    map, emissiveMap, emissive: '#fff', emissiveIntensity: 0, roughnessMap,
    normalMap, normalScale: new THREE.Vector2(1.05, 1.05), side: THREE.DoubleSide
  });
  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aBlock; attribute vec4 aPaint; varying vec4 vBlock, vPaint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlock = vec4(aBlock, position.y); vPaint = aPaint;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vBlock, vPaint;')
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        vec2 bay = 8.0 * vMapUv;
        vec2 slot = fract(bay);
        float finish = fract((vBlock.x + 1.) * .618034);
        vec2 seed = fract((floor(bay) + vBlock.x) * vec2(.31831, .41321));
        float lit = fract(41.7 * (seed.x + .21) * (seed.y + .17));
        float glazing = 1. - smoothstep(.19, .48, roughnessFactor);
        float fromRoof = vBlock.y - vBlock.w;
        vec3 paint = mix(vec3(.58,.65,.73), vec3(1.33,1.18,1.08), finish);
        if (vPaint.x >= 0.) paint = .27 + 1.22 * vPaint.rgb;
        diffuseColor.rgb *= mix(paint, vec3(1.), glazing);
        totalEmissiveRadiance *= .28 + 1.23 * lit;

        // Distinción aproximada de las tres torres. Suavizar las lamas al
        // ocupar menos de un píxel evita destellos durante la vista aérea.
        vec2 aa = clamp(fwidth(bay), vec2(.001), vec2(.4));
        if (vBlock.z > .5) {
          float pane = 0.;
          vec3 surround;
          if (vBlock.z < 1.5) {
            // Europa: vidrio frío y bandas metálicas.
            pane = smoothstep(.12-aa.y, .12+aa.y, min(slot.y, 1.-slot.y));
            surround = vPaint.rgb * .78;
          } else if (vBlock.z < 2.5) {
            // Picasso: montantes blancos continuos.
            float rib = abs(fract(bay.x * 2.) - .5);
            pane = 1. - smoothstep(.245-aa.x, .245+aa.x, rib);
            surround = vPaint.rgb * .78;
          } else {
            // Antigua torre del BBVA: franjas de acero patinado.
            pane = smoothstep(.21-aa.y, .21+aa.y, min(slot.y, 1.-slot.y));
            surround = vec3(.27,.094,.049);
          }
          diffuseColor.rgb = mix(surround, vec3(.019,.046,.069) + .21 * diffuseColor.rgb, pane);
          totalEmissiveRadiance *= pane;
          roughnessFactor = mix(.48,.16,pane);
          glazing = pane;
        }

        // Paralaje detrás del cristal. Proyectar el rayo sobre las paredes
        // de un volumen por vano. La luz interior conserva la máscara de
        // las persianas y los marcos del atlas original.
        if (glazing > .01) {
          vec3 eye = normalize(vViewPosition);
          vec3 upWall = viewMatrix[1].xyz;
          vec3 along = cross(upWall, nonPerturbedNormal);
          float depth = 1.55 + 1.4 * lit;
          vec2 offset = vec2(dot(eye, along), dot(eye, upWall));
          offset *= depth / max(.1, dot(eye, nonPerturbedNormal));
          vec2 rear = abs((slot - .5) - offset / vec2(3.7,3.05));
          float back = 1. - smoothstep(.45, .55, max(rear.x,rear.y));
          float side = smoothstep(-.05, .05, rear.x - rear.y);
          float light = mix(.72 - .29 * side, 1., back);
          float closeUp = 1. - smoothstep(85., 180., length(vViewPosition));
          float room = mix(.8, light, closeUp);
          vec3 tint = mix(vec3(.012,.026,.043), vec3(.047,.064,.073), lit);
          diffuseColor.rgb = mix(diffuseColor.rgb, (diffuseColor.rgb + tint) * room, glazing);
          totalEmissiveRadiance *= mix(1., room, glazing);
          metalnessFactor = .19 * glazing;
          roughnessFactor = max(.13, roughnessFactor);
        }
        float baseShade = .62 + .38 * smoothstep(0., 13., vBlock.w);
        float edgeShade = .57 + .43 * smoothstep(.06, .46, fromRoof);
        float upper = 1. - smoothstep(.015, .18, 1. - slot.y);
        float bayShadow = 1. - .23 * upper * (1.-glazing);
        float weather = .97 + .05 * fract(floor(bay.x) * .776 + finish);
        diffuseColor.rgb *= baseShade * edgeShade * bayShadow * vPaint.a * weather;`);
  };
  return mat;
}

export function storefront([map, emissiveMap]) {
  const mat = new THREE.MeshStandardMaterial({
    map, emissiveMap, emissive: '#fff', emissiveIntensity: 0, roughness: .8, side: THREE.DoubleSide
  });
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      // La imagen nocturna delimita los paños de cristal de los portales.
      float glass = smoothstep(.001, .018, dot(emissiveColor.rgb, vec3(.3333)));
      roughnessFactor = mix(.8, .16, glass);
      metalnessFactor = .19 * glass;
      float curb = .56 + .44 * smoothstep(.0, .13, vMapUv.y);
      float cornice = 1. - .47 * smoothstep(.74, .99, vMapUv.y);
      diffuseColor.rgb *= curb * cornice;
    `);
  };
  return mat;
}

// Los barrotes se recortan en tres planos por balcón. A través de ellos se
// ven las persianas, las ventanas iluminadas y la sombra del propio forjado.
export function railings(inst, balconies, guards) {
  const bars = tex(512, 128, g => {
    g.fillStyle = '#494945';
    for (let x = 0; x < 512; x += 16) {
      g.fillRect(x, 0, 4, 128);
      g.fillStyle = '#96948d';
      g.fillRect(x, 0, 1, 128);
      g.fillStyle = '#494945';
    }
    for (const y of [0, 11, 120]) g.fillRect(0, y, 512, y ? 4 : 7);
    g.fillStyle = '#b2afa7';
    g.fillRect(0, 0, 512, 2);
  }, { clamp: true });
  const side = sign => {
    const piece = new THREE.PlaneGeometry(1, 1).rotateY(sign * Math.PI / 2).translate(sign * .5, .5, 0);
    const uv = piece.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * .375);
    return piece;
  };
  const geometry = merge([new THREE.PlaneGeometry(1, 1).translate(0, .5, .5), side(-1), side(1)]);
  const material = new THREE.MeshStandardMaterial({
    map: bars, roughness: .48, metalness: .33, alphaTest: .32, side: THREE.DoubleSide
  });
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
  inst(geometry, material, balconies.concat(guards), (mesh, [x, y, z, angle, width], i) => {
    matrix.makeRotationY(angle).scale(scale.set(width || 2.97, .98, width ? .21 : 1.13));
    mesh.setMatrixAt(i, matrix.setPosition(x, y + .06, z));
  }, false);
}

export function awning() {
  const map = tex(256, 128, g => {
    const shade = g.createLinearGradient(0, 0, 0, 128);
    shade.addColorStop(0, '#898989');
    shade.addColorStop(.24, '#eee');
    shade.addColorStop(1, '#fff');
    g.fillStyle = shade;
    g.fillRect(0, 0, 256, 128);
    for (let x = 0; x < 256; x += 32) {
      g.fillStyle = '#271a0e44';
      g.fillRect(x, 0, 1, 128);
      g.fillStyle = '#69583f28';
      g.fillRect(x + 2, 0, 15, 128);
    }
  });
  const geometry = merge([
    new THREE.PlaneGeometry(2.9, 1.5).rotateX(-1.05).translate(0, 2.35, .05),
    new THREE.PlaneGeometry(2.9, .18).translate(0, 1.89, .7)
  ]);
  return [geometry, new THREE.MeshStandardMaterial({ map, roughness: .94, side: THREE.DoubleSide })];
}

// Azoteas. La textura contiene variación de árido y manchas de humedad.
// Las juntas se calculan en metros, alineadas con el paño más largo de la
// huella. El material y la edad aparente son interpretaciones del modelo.
export function roofMaterial(wet) {
  const rand = random(114);
  const map = tex(512, 512, g => {
    g.fillStyle = '#d1d1d1';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 270; i++) {
      const x = rand() * 512, y = rand() * 512, r = 5 + rand() * 65;
      const q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, rand() > .5 ? '#443d322e' : '#f8f6e533');
      q.addColorStop(1, '#ffffff00');
      g.fillStyle = q;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 46000; i++) {
      g.fillStyle = rand() > .55 ? '#28231f42' : '#fffaf84d';
      g.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2, 1 + rand());
    }
  });
  const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .88 });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uRoofRain = wet;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aDeck; varying vec2 vDeck;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeck=aDeck;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vDeck;
        uniform float uRoofRain;
        float deckNoise(vec2 p) {
          vec2 n = fract(p * vec2(.1031,.11369));
          return fract((n.x+n.y+13.) * (n.x*n.y+17.));
        }
        float deckSeam(vec2 p, float w) {
          vec2 aa = max(fwidth(p),vec2(.0001));
          vec2 d = abs(fract(p+.5)-.5);
          vec2 seam = (1.-smoothstep(vec2(w), vec2(w)+aa,d))*min(vec2(1.),w*2./aa);
          return max(seam.x,seam.y);
        }`)
      .replace('#include <roughnessmap_fragment>', `
        vec2 deck = vMapUv * 16.;
        float metalRoof = step(1.5,vDeck.x);
        float tileRoof = 1.-step(.5,vDeck.x);
        vec2 cell = deck / mix(vec2(1.3,4.),vec2(.53),tileRoof);
        cell = mix(cell,deck/vec2(.68,6.2),metalRoof);
        float edge = deckSeam(cell,.017);
        float lip = deckSeam(cell+vec2(.035,.025),.012);
        float joint = deckSeam(deck/4.5,.008);
        float grain = deckNoise(floor(cell) + vDeck.y);
        float weathering = deckNoise(floor(deck/4.5) + vDeck.y);
        float relief = (1. - edge * .47) * (1.-joint*.32) + lip * (.08 + .44*metalRoof);
        float moisture = uRoofRain * (.52 + .46*weathering);
        diffuseColor.rgb *= relief * (.81+.19*grain+.15*weathering) * (1.-.24*moisture);
        float roughnessFactor = mix(.91,.42,metalRoof) - .21*moisture;
      `)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalRoof * .48;');
  };
  return mat;
}

// Para cada azotea o patio, el borde exterior conserva exactamente la cota
// del edificio. Las caras interiores y el remate bajan hasta el pavimento.
function roofEdge(loop, boundaries, height, recess, rims) {
  const count = loop.length;
  const points = loop.map(([x, z], i) => {
    const [xa, za] = loop[(i + count - 1) % count], [xb, zb] = loop[(i + 1) % count];
    const a = Math.hypot(x - xa, z - za), b = Math.hypot(xb - x, zb - z);
    const ax = (x - xa) / a, az = (z - za) / a, bx = (xb - x) / b, bz = (zb - z) / b;
    // Unión a inglete, limitada en esquinas agudas y paños muy cortos.
    const vx = az + bz, vz = -(ax + bx);
    let s = Math.min(1, a * .58, b * .58) / Math.max(.74, 1 + ax*bx + az*bz);
    // Los cuerpos de Europa tienen franjas muy estrechas. Recortar el peto
    // al primer cruce con otro paño o patio, antes de alcanzar su eje medio.
    for (const ring of boundaries) {
      for (let j = 0; j < ring.length; j++) {
        const [u, v] = ring[j], [w, h] = ring[(j + 1) % ring.length];
        const dx = w - u, dz = h - v, det = vx * dz - vz * dx;
        if (Math.abs(det) < 1e-7) continue;
        const t = ((u - x) * dz - (v - z) * dx) / det;
        const f = ((u - x) * vz - (v - z) * vx) / det;
        if (t > .00001 && f >= 0 && f <= 1) s = Math.min(s, t * .48 / .62);
      }
    }
    return [x, z, vx * s, vz * s];
  });
  const profile = [[0, 0, .93], [.22, 0, 1], [.22, recess - .02, .15], [.62, recess - .012, .36]];
  rims.push({
    nu: count, nv: 3,
    f(u, v) {
      const [x, z, dx, dz] = points[Math.round(u * count) % count];
      const [d, y] = profile[Math.round(v * 3)];
      return [x + d * dx, height - y, z + d * dz];
    },
    c: (u, v) => profile[Math.round(v * 3)][2]
  });
}

export function rooftop(outline, holes, height, roofs, rims, meta, raised, id) {
  const path = loop => loop.map(([x, z]) => new THREE.Vector2(x, -z));
  const shape = new THREE.Shape(path(outline));
  for (const hole of holes) shape.holes.push(new THREE.Path(path(hole)));
  const rand = random(19487 * (id + 1));
  const office = meta.use === 'office' || meta.use === 'commercial' || meta.material === 'glass';
  const recess = raised ? .36 + rand() * .31 : 0;
  const boundaries = [outline, ...holes];
  if (recess) for (const loop of boundaries) roofEdge(loop, boundaries, height, recess, rims);
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, height - recess, 0);
  const { uv, position } = g.attributes;
  const [x0, z0] = outline[0];
  let max = 0, ux = 1, uz = 0;
  outline.forEach(([x, z], i) => {
    const [a, b] = outline[(i + 1) % outline.length], l = Math.hypot(a-x, b-z);
    if (l > max) { max = l; ux = (a-x)/l; uz = (b-z)/l; }
  });
  const surfaces = ['#dcb8a0', '#b48f7c', '#cb8368', '#d2c7b5', '#adaca4', '#b8b5b1', '#969594'];
  const surface = Math.floor(rand() * (office ? 3 : 7)) + (office ? 4 : 0);
  const color = new THREE.Color(meta.roof || surfaces[surface]);
  const finish = surface < 3 ? 0 : office && meta.material ? 2 : 1;
  const colors = new Float32Array(position.count * 3), deck = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) - x0, z = position.getZ(i) - z0;
    uv.setXY(i, (x * ux + z * uz) / 16, (z * ux - x * uz) / 16);
    deck.set([finish, id % 37], i * 2);
    color.toArray(colors, i * 3);
  }
  g.setAttribute('aDeck', new THREE.BufferAttribute(deck, 2));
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
