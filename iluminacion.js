// Detalles visuales de los elementos luminosos ya presentes en la maqueta.
import * as THREE from 'three';
import { tex, box, merge, grids, beam, lerp, rnd } from './geo.js';

export function proyectores(add, inside, inMat) {
  // Cada carcasa contiene un panel inclinado hacia el terreno de juego.
  const cuerpos = [], difusores = [];
  function foco(x, z, giro, y, anclaje) {
    const emplazar = g => g.rotateX(.82).rotateY(giro).translate(x, y, z);
    cuerpos.push(emplazar(box(2.07, .81, .34)), beam([x, y, z], anclaje, .14));
    difusores.push(emplazar(new THREE.PlaneGeometry(1.91, .69).translate(0, 0, .173)));
  }
  // Las luminarias cuelgan de los cordones interiores, por delante del
  // marcador. Las de los extremos convergen ligeramente hacia el centro.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 34; i++) {
      const x = (i - 16.5) * 3;
      foco(x, s * 37.4, (s < 0 ? 0 : Math.PI) + s * x * .006, 45.7, [x, 46.4, s * 37.4]);
    }
    for (let i = 0; i < 16; i++) {
      const z = (i - 7.5) * 4;
      foco(s * 55.25, z, -s * Math.PI / 2 - s * z * .009, 46, [s * 56.5, 47.2, z]);
    }
  }
  add(merge(cuerpos), inMat({ color: '#566271', roughness: .52, metalness: .47 }), inside, false);
  const led = tex(192, 64, g => {
    g.fillStyle = '#303d49';
    g.fillRect(0, 0, 192, 64);
    for (let y=8; y<64; y+=16) for (let x=8; x<192; x+=16) {
      const q = g.createRadialGradient(x, y, 0, x, y, 8);
      q.addColorStop(0, '#fff');
      q.addColorStop(.68, '#f4f8ff');
      q.addColorStop(1, '#8894a8');
      g.fillStyle = q;
      g.fillRect(x-7, y-7, 14, 14);
    }
  });
  const mat = new THREE.MeshBasicMaterial({ map: led });
  add(merge(difusores), mat, inside, false);
  return mat;
}

function interiores() {
  // Cada vano tiene un falso techo iluminado, siluetas a contraluz,
  // carpintería y una barandilla a través del cristal.
  return tex(2048, 128, (g, w, h) => {
    g.fillStyle = '#181a23';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 32; i++) {
      const luz = rnd(.55, 1);
      g.save();
      g.translate(i * 64, 0);
      g.globalAlpha = luz;
      const pared = g.createLinearGradient(0, 14, 0, h);
      pared.addColorStop(0, '#ffefbf');
      pared.addColorStop(.24, '#d6a56c');
      pared.addColorStop(.66, '#8a664c');
      pared.addColorStop(1, '#2b2626');
      g.fillStyle = pared; g.fillRect(1, 6, 62, h - 12);
      g.fillStyle = '#795235'; g.fillRect(1, 6, 62, 12);
      g.fillStyle = '#fff4db'; g.fillRect(1, 15, 62, 5);
      g.fillRect(14, 8, 33, 3);
      if (i % 3 === 0) {
        g.fillStyle = '#363643'; g.fillRect(9, 33, 48, 25);
        g.fillStyle = '#5c7569'; g.fillRect(11, 35, 44, 21);
      }
      g.globalAlpha = 1;
      for (let k = 0; k < 4; k++) if (rnd() < .7) {
        const x = 10 + k * 14, y = 44 + (i * 13 + k * 7) % 17;
        g.fillStyle = ['#423737', '#1d2130', '#483d36'][(k + i) % 3];
        g.beginPath();
        g.arc(x, y, 4.7, 0, Math.PI * 2);
        g.moveTo(x - 9, 104);
        g.lineTo(x - 8, y + 14);
        g.quadraticCurveTo(x, y - 4, x + 8, y + 14);
        g.lineTo(x + 9, 104);
        g.fill();
      }
      g.fillStyle = '#161e2ad9'; g.fillRect(0, 99, 64, 25);
      g.fillStyle = '#171a24'; g.fillRect(0, 76, 64, 4);
      g.fillStyle = '#b7b9b9'; g.fillRect(0, 76, 64, 1);
      g.fillStyle = '#1d2332'; g.fillRect(0, 0, 3, 128);
      g.restore();
    }
  });
}

// Vitrinas del anillo de palcos. Se conservan las ubicaciones y siluetas
// del proyecto, con un cristal que refleja el césped y el graderío.
export function cristaleras(puerta) {
  const mapa = interiores();
  const cristal = new THREE.MeshBasicMaterial({ map: mapa, side: THREE.DoubleSide });
  cristal.onBeforeCompile = shader => {
    puerta(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        vec2 vidrio = vec2(vMapUv.x * 32., vMapUv.y);
        float u = fract(vidrio.x), v = vidrio.y;
        vec3 haciaOjo = normalize(cameraPosition - vWp);
        vec3 n = normalize(cross(dFdx(vWp),dFdy(vWp)));
        vec3 r = reflect(-haciaOjo, n);
        float fresnel = pow(1.-clamp(abs(dot(n,haciaOjo)),0.,1.),4.);
        vec3 reflejo = mix(vec3(.028,.073,.039), vec3(.085,.126,.207), smoothstep(-.4,.15,r.y));
        // Brillo azulado del halo en el cristal inclinado respecto al ojo.
        float banda = smoothstep(.10,.15,r.y) * (1.-smoothstep(.20,.24,r.y));
        reflejo += vec3(.018,.073,.24) * banda;
        reflejo += vec3(.37,.45,.62)*smoothstep(.4,.8,r.y);
        float marco = smoothstep(.025,.055,min(u,1.-u))*smoothstep(.054,.092,min(v,1.-v));
        float brillo = smoothstep(.8,.96, v) * .19 + .025*smoothstep(.22,.6,u);
        outgoingLight = mix(vec3(.024,.033,.046),mix(outgoingLight*.83,reflejo+brillo,.22+.6*fresnel),marco);
        #include <opaque_fragment>
      `);
  };
  return cristal;
}

// El Halo consta de cuatro rectas y cuatro esquinas curvas hacia el campo.
// Las diez pantallas traseras sirven a los anfiteatros superiores. El reparto
// por lado y las dimensiones traseras son aproximaciones para la maqueta.
export function halo(add, inside, inMat, pantalla) {
  const paneles = [], cuerpo = [], soporte = [];
  const cota = 45.9, radio = 15.1, pendiente = Math.tan(8 * Math.PI / 180);
  const fondo = 11, lateral = 6.5, espesor = .86;

  function tramo(planta, alto, largo, curva, cantidad) {
    // Mismo radio a la misma altura en toda la pantalla. Así se conserva la
    // inclinación de 8° incluso en la unión de los fondos con las esquinas.
    const punto = (u, caida, d = 0) => {
      const [x, z] = planta(u, radio + pendiente * caida + d);
      return [x, cota - caida, z];
    };
    const malla = (f, uv) => ({ nu: curva ? 20 : 1, nv: 1, f, uv });
    const imagenes = cantidad === 3 ? 2 : 1;
    for (let i = 0; i < imagenes; i++) {
      paneles.push(malla((u, v) => punto((i + u) / imagenes, alto * (1 - v)),
        (u, v) => [curva ? lerp(pantalla.corte, 1, u) : u * pantalla.corte, v]));
    }
    const uv = (u, v) => [u * largo / 2.2, v * alto / 6.5];
    const canto = (u, v) => [u * largo / 2.2, v * .12];
    cuerpo.push(malla((u, v) => punto(u, alto * v, espesor), uv));
    for (const y of [0, alto]) {
      cuerpo.push(malla((u, v) => punto(u, y, v * espesor), canto));
    }
    if (alto === fondo) {
      // Los fondos descienden 4,5 m más que el resto del anillo.
      for (const lado of [0, 1]) cuerpo.push(malla((u, v) =>
        punto(lado, lerp(lateral, fondo, v), espesor * u), (u, v) => [u * .4, v]));
    }
    // El reverso se recorre en sentido contrario para leer el marcador desde
    // las gradas. Se reutilizan el reloj y los goles de la misma textura.
    for (let i = 0; i < cantidad; i++) {
      const centro = (i + .5) / cantidad;
      const cara = (w, h, d) => (u, v) => punto(centro + (.5 - u) * w / largo, alto / 2 + (.5 - v) * h, d);
      const base = cara(12.68, 5.2, espesor), marco = cara(12.55, 5.09, espesor + .24);
      for (const lado of [0, 1]) {
        cuerpo.push(malla((u, v) => (v ? marco : base)(u, lado), canto));
        cuerpo.push(malla((u, v) => (v ? marco : base)(lado, u), canto));
      }
      cuerpo.push(malla(marco, canto));
      paneles.push(malla(cara(12.2, 4.75, espesor + .27), pantalla.uvTrasera));
    }
    const n = Math.round(largo / 10);
    for (let i = 0; i < n; i++) {
      const p = punto((i + .5) / n, 0, espesor / 2);
      const altoAnclaje = 47.2;
      const anclaje = Math.abs(p[2]) < 38.2
        ? [Math.sign(p[0]) * 56.5, altoAnclaje, p[2]]
        : [Math.round((p[0] + 65) / 10) * 10 - 65, altoAnclaje, Math.sign(p[2]) * Math.max(39, Math.abs(p[2]))];
      soporte.push(beam(p, anclaje, .19), box(.52, .23, .52, p[0], p[1] + .1, p[2]));
    }
  }

  for (const s of [1, -1]) {
    const esquina = radio * Math.PI / 2;
    tramo((u, r) => [s * (41 + r), s * (58 * u - 29)], fondo, 58, false, 2);
    tramo((u, r) => [s * (41 + r * Math.cos(u * Math.PI / 2)), s * (29 + r * Math.sin(u * Math.PI / 2))], lateral, esquina, true, 0);
    tramo((u, r) => [s * (41 - 82 * u), s * (29 + r)], lateral, 82, false, 3);
    tramo((u, r) => [-s * (41 + r * Math.sin(u * Math.PI / 2)), s * (29 + r * Math.cos(u * Math.PI / 2))], lateral, esquina, true, 0);
  }
  const led = new THREE.MeshBasicMaterial({ map: pantalla.mapa });
  add(grids(paneles), led, inside, false, false).name = 'Videomarcador 360°';
  const dorso = tex(192, 384, (g, w, h) => {
    g.fillStyle = '#141820'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 96) {
      const metal = g.createLinearGradient(0, y, 0, y + 96);
      metal.addColorStop(0, '#525b68');
      metal.addColorStop(.13, '#373f4a');
      metal.addColorStop(1, '#2b3038');
      g.fillStyle = metal; g.fillRect(2, y + 2, w - 4, 92);
      g.fillStyle = '#20252d';
      for (let j = 0; j < 8; j++) g.fillRect(16, y + 18 + j * 5, w - 32, 2);
      g.fillStyle = '#626974'; g.fillRect(2, y + 2, 2, 92);
    }
  });
  const carcasa = inMat({ map: dorso, side: THREE.DoubleSide, metalness: .36, roughness: .68 });
  add(grids(cuerpo), carcasa, inside, false);
  add(merge(soporte), inMat({ color: '#9299a1', metalness: .54, roughness: .51 }), inside, false);
  return led;
}
