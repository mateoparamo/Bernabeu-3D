// Envolvente de acero y rótulo de la Castellana.
import * as THREE from 'three';
import { ang, lower, upper, roof, tex, roughTex, grids, lerp, smooth, TAU, PI, sin, cos, rnd, beam, merge } from './geo.js';
import { rotulo } from './fuentes/rotulo.js';

// Mismo despiece de 16 × 16 que los mapas de color y rugosidad de geo.js.
// En cada chapa varían la curvatura del pliegue y la dirección del cepillado.
function relieve() {
  return tex(1024, 512, (ctx, w, h) => {
    const imagen = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const v = ((y % 32) + .5) / 32, cepillo = sin(y * 4.128) * .007;
      const pliegue = .105 * (v - .5) + .11 * (v ** 14 - (1 - v) ** 14);
      for (let x = 0; x < w; x++) {
        const u = ((x % 64) + .5) / 64;
        const fase = (x >> 6) * 2.71 + (y >> 5) * 5.63;
        const nx = .011 * sin(u * TAU + fase) + .082 * (u ** 24 - (1 - u) ** 24);
        const ny = cepillo - pliegue + .018 * sin(u * PI + fase);
        const i = 4 * (y * w + x);
        imagen.data[i] = 128 + 127 * nx;
        imagen.data[i + 1] = 128 + 127 * ny;
        imagen.data[i + 2] = 255;
        imagen.data[i + 3] = 255;
      }
    }
    ctx.putImageData(imagen, 0, 0);
  }, { data: true });
}

export function piel(add, out, low, color) {
  const alto = { value: 1024 };
  const acero = new THREE.MeshStandardMaterial({
    color: '#e0e5ed', metalness: .94, roughness: .425, envMapIntensity: 1.20,
    map: color, normalMap: relieve(), roughnessMap: roughTex(), vertexColors: true, side: THREE.DoubleSide
  });
  acero.onBeforeCompile = shader => {
    shader.uniforms.uFachada = out.glow;
    shader.uniforms.uAlto = alto;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `
        #include <common>
        attribute vec4 aCierre;
        uniform float uAlto;
        varying vec3 vChapa;
        varying float vRanura;`)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        // Las ranuras subpíxel se integran en la chapa para evitar el muaré.
        float paso = length(cameraPosition - position)*2./(uAlto*projectionMatrix[1][1]);
        float filtro = smoothstep(.29,.83,paso);
        transformed += filtro*aCierre.xyz;
        vRanura = filtro*aCierre.w;
        vChapa = transformed;`);
    // El mapa de entorno está en el centro del campo, a 19 m. Para las
    // direcciones próximas al horizonte, reproyectar el rayo reflejado hacia
    // el primer anillo de fachadas. El cielo conserva su distancia infinita.
    const ibl = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
      'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );', `
        vec2 dir = normalize(reflectVec.xz + 1e-6);
        float radio = mix(162., 226., abs(dir.y));
        float a = dot(vChapa.xz, dir);
        float tramo = sqrt(max(1., a*a + radio*radio - dot(vChapa.xz,vChapa.xz))) - a;
        vec3 calle = vChapa - vec3(0.,19.,0.) + reflectVec*(tramo/max(.1,length(reflectVec.xz)));
        float urbano = 1. - smoothstep(.18,.62,abs(reflectVec.y));
        vec3 rayo = normalize(mix(reflectVec,normalize(calle),urbano));
        vec4 envMapColor = textureCubeUV(envMap,envMapRotation*rayo,roughness);`
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vChapa; varying float vRanura; uniform float uFachada;')
      .replace('#include <envmap_physical_pars_fragment>', ibl)
      .replace('#include <map_fragment>', `
        #include <map_fragment>
        // Realce del pliegue y de la junta. El filtro por derivadas evita
        // que las líneas de cepillado parpadeen en vistas lejanas.
        vec2 panelUV = vMapUv * 16.;
        vec2 fc = fract(panelUV);
        vec2 huella = max(fwidth(panelUV),vec2(.0001));
        float escala = 1. - smoothstep(.05,.46,huella.y);
        float estria = sin(panelUV.y*430.) * (1.-smoothstep(.001,.012,huella.y));
        float canto = smoothstep(.83,.98,fc.y) - (1.-smoothstep(.02,.14,fc.y));
        float junta = (1.-smoothstep(.001,.004 + huella.x*.52,min(fc.x,1.-fc.x))) *
          (1.-smoothstep(.008,.14,huella.x));
        diffuseColor.rgb *= 1. + estria*.035 + escala*(canto*.10 - junta*.19);
      `)
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        // El cepillado difunde el brillo según el ángulo respecto a la lama.
        vec3 mirada = normalize(cameraPosition - vChapa);
        vec3 eje = normalize(vec3(vChapa.z,0.,-vChapa.x));
        roughnessFactor += .058*abs(dot(eje,mirada)) + .07*vRanura;
      `)
      .replace('#include <opaque_fragment>', `
        // El canto y la hendidura proyectan una sombra larga en la lama inferior.
        // Fundir hacia su valor medio cuando ocupa menos de un píxel.
        float sombra = mix(.91, .99 - .40 * pow(fc.y, 5.), escala);
        outgoingLight *= mix(1., sombra, 1.-smoothstep(46.,52.,vChapa.y));
        outgoingLight = mix(outgoingLight,vec3(.045,.044,.042) + uFachada*vec3(.16,.12,.08),vRanura);
        // Compresión de los destellos especulares del acero a contraluz.
        float valor = max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
        float exceso = max(valor-.78,0.);
        outgoingLight *= (.78 + exceso/(1.+1.6*exceso)) / max(.78,valor);
        #include <opaque_fragment>
      `)
      .replace('#include <emissivemap_fragment>', `
        // Luz rasante desde el zócalo y reflejo de la cinta de accesos.
        float azimut = atan(vChapa.z, vChapa.x), altura = max(0., vChapa.y - 9.);
        float haz = .5 + .5 * cos(azimut * 48.);
        float base = exp(-altura * .12);
        float luz = .18 + .16 * sin(azimut * 8. + altura * .055);
        vec3 led = vec3(.32, .51, 1.) * luz + vec3(.68, .83, 1.) * (.14 + haz * haz) * base;
        totalEmissiveRadiance += diffuseColor.rgb * uFachada * led *
          (.34 + .66 * base) * (1. - smoothstep(42., 56., vChapa.y));`);
  };
  const nu = low ? 208 : 336;
  const T = u => ang(-PI / 2 + u * TAU);
  // Distancia real recorrida en planta para no estirar las chapas en las esquinas.
  const distancia = [0];
  let anterior = lower(T(0), 1, 0);
  for (let i = 1; i <= nu; i++) {
    const p = lower(T(i / nu), 1, 0);
    distancia.push(distancia[i - 1] + Math.hypot(p[0] - anterior[0], p[2] - anterior[2]));
    anterior = p;
  }
  const lamas = [], cierre = [];
  function bandas(superficie, filas, paneles, fondo) {
    for (let j = 0; j < filas; j++) {
      const fila = Math.floor(rnd(16)), inicio = Math.floor(rnd(16));
      const uv = (u, v) => [
        (distancia[Math.round(u * nu)] / distancia[nu] * paneles + inicio) / 16,
        (fila + .02 + v * .96) / 16
      ];
      // Perfil de la lama. Se abre en las esquinas y se cierra tras el rótulo.
      const puntos = [];
      for (let i = 0; i <= nu; i++) {
        const t = T(i / nu), esquina = sin(2 * t) ** 2;
        let ancho, caida;
        if (superficie === lower) {
          const frente = smooth(.66, .22, Math.abs(Math.atan2(sin(t + 1.22), cos(t + 1.22)))) * smooth(8, 13, j);
          const giro = .5 + .5 * sin(3 * t + j * .19);
          ancho = lerp(j === 0 ? .98 : .79 - esquina * .135 - giro * .07, .916, frente);
          caida = lerp(.16 + .28 * giro, .095, frente);
        } else if (superficie === upper) {
          ancho = .935 - .055 * esquina;
          caida = .075;
        } else {
          ancho = .975 - .014 * esquina;
          caida = -.055;
        }
        puntos.push([t, ancho, caida]);
      }
      const punto = (u, v, profundidad) => {
        const [t, ancho, caida] = puntos[Math.round(u * nu)];
        const p = superficie(t, (j + v * ancho) / filas, v * caida + profundidad * fondo);
        const q = superficie(t, (j + v) / filas, profundidad * fondo);
        cierre.push(q[0] - p[0], q[1] - p[1], q[2] - p[2], 1 - ancho);
        return p;
      };
      // Una leve convexidad da continuidad al reflejo entre ambas aristas.
      lamas.push({ nu, nv: low ? 1 : 3,
        f: (u, v) => punto(u, v, -.039 * 4 * v * (1 - v)), uv });
      // Cantos plegados. La parte remetida recibe menos luz del cielo.
      for (const arriba of [0, 1]) {
        const interior = v => arriba ? v : 1 - v;
        lamas.push({
          nu, nv: 1, f: (u, v) => punto(u, arriba, interior(v)),
          uv: (u, v) => uv(u, .4 + .2 * v), c: (u, v) => lerp(.59, .09, interior(v))
        });
      }
    }
  }
  bandas(lower, 24, 128, .26);
  bandas(upper, 8, 128, .18);
  bandas(roof, 23, 112, .18);
  const malla = grids(lamas);
  malla.setAttribute('aCierre', new THREE.Float32BufferAttribute(cierre, 4));
  const pantalla = new THREE.Vector2();
  const envolvente = add(malla, acero);
  envolvente.name = 'Lamas de acero';
  envolvente.onBeforeRender = renderer => {
    alto.value = renderer.getDrawingBufferSize(pantalla).y;
  };

  // Perfiles tras las juntas. Se reparten por distancia a lo largo de las
  // mismas chapas, de manera que la estructura conserva profundidad al girar.
  const soporte = [];
  let i = 1;
  for (let k = 0; k < 128; k++) {
    const d = distancia[nu] * k / 128;
    while (distancia[i] < d) i++;
    const t = T((i - 1 + (d - distancia[i - 1]) / (distancia[i] - distancia[i - 1])) / nu);
    const n = low ? 4 : 8;
    for (let j = 0; j < n; j++) {
      const a = lower(t, j / n, .82), b = lower(t, (j + 1) / n, .82);
      soporte.push(beam(a, b, .14));
      if (!low && j % 2 === 0) soporte.push(beam(a, lower(t, j / n, 3.9 - j / n), .12));
    }
  }
  // Tramo central de la viga corona de Castellana. El club documenta los
  // diez módulos piramidales. Su sección y sus cotas aquí son aproximadas.
  const cordon = x => [x, 47.8, 92];
  for (let k = 0; k < 10; k++) {
    const x = (k - 5) * 14.4, punta = cordon(x + 7.2);
    for (const z of [86, 97]) {
      const a = [x, 44.8, z], b = [x + 14.4, 44.8, z];
      soporte.push(beam(a, b, .43), beam(a, punta, .32), beam(b, punta, .32));
    }
    soporte.push(beam([x, 44.8, 86], [x, 44.8, 97], .36));
    if (k) soporte.push(beam(cordon(x - 7.2), punta, .42));
  }
  soporte.push(beam([72, 44.8, 86], [72, 44.8, 97], .36));
  const m = new THREE.MeshStandardMaterial({ color: '#81868c', roughness: .48, metalness: .56 });
  add(merge(soporte), m).name = 'Soportes de las lamas y viga corona';
}

// Letras corpóreas sin emblema. El frente y los cantos tienen acabados
// distintos. Sólo el frente está retroiluminado al caer la noche.
export function nombre(add, out) {
  const puntos = contorno => {
    const p = [];
    for (let i = 0; i < contorno.length; i += 2) p.push(new THREE.Vector2(
      13 + contorno[i] * .0105, contorno[i + 1] * .0105
    ));
    return p;
  };
  const letras = rotulo.map(([exterior, ...huecos]) => {
    const forma = new THREE.Shape(puntos(exterior));
    forma.holes = huecos.map(h => new THREE.Path(puntos(h)));
    return forma;
  });
  const g = new THREE.ExtrudeGeometry(letras, {
    depth: .77, bevelSegments: 1, bevelSize: .038, bevelThickness: .04
  });
  const pos = g.attributes.position, frente = [], canto = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), s = .58 + pos.getY(i) / 32.5, d = -.075 - pos.getZ(i);
    if (i % 3 === 0) (g.attributes.normal.getZ(i) > .99 ? frente : canto).push(i, i + 1, i + 2);
    // Proyección sobre la fachada, conservando el ancho de cada letra.
    let t = -PI / 2 + x / 104;
    for (let n = 0; n < 4; n++) {
      const p = lower(t, s, d);
      t += (x - p[0]) / p[2];
    }
    pos.setXYZ(i, ...lower(t, s, d));
  }
  g.clearGroups();
  g.setIndex([...frente, ...canto]);
  g.addGroup(0, frente.length, 0);
  g.addGroup(frente.length, canto.length, 1);
  g.computeVertexNormals();
  const luz = new THREE.MeshStandardMaterial({ color: '#fcfdff', emissive: '#ffffff', roughness: .34 });
  out.signs.push(luz);
  add(g, [luz, new THREE.MeshStandardMaterial({ color: '#4d5460', metalness: .67, roughness: .38 })]);
}
