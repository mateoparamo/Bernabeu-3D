// Detalles visuales de los elementos luminosos ya presentes en la maqueta.
import * as THREE from 'three';
import { tex, box, merge } from './geo.js';

export function proyectores(add, inside, inMat) {
  // Cada carcasa contiene un panel inclinado hacia el terreno de juego.
  const cuerpos = [], difusores = [];
  function foco(x, z, giro, y) {
    const emplazar = g => g.rotateX(.82).rotateY(giro).translate(x, y, z);
    cuerpos.push(emplazar(box(2.07, .81, .34)));
    difusores.push(emplazar(new THREE.PlaneGeometry(1.91, .69).translate(0, 0, .173)));
  }
  for (const s of [-1,1]) {
    for (let i=0; i<34; i++) foco(-66 + i*4, s*38.2, s<0 ? 0 : Math.PI, 45.7);
    for (let i=0; i<16; i++) foco(s*71, -34 + i*4.5, -s*Math.PI/2, 45.5);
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

// Vitrinas del anillo de palcos. Se conservan las ubicaciones y siluetas
// del proyecto, con un cristal que refleja el césped y el graderío.
export function cristaleras(mapa, puerta) {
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
        reflejo += vec3(.37,.45,.62)*smoothstep(.4,.8,r.y);
        float marco = smoothstep(.025,.055,min(u,1.-u))*smoothstep(.054,.092,min(v,1.-v));
        float brillo = smoothstep(.8,.96, v) * .19 + .025*smoothstep(.22,.6,u);
        outgoingLight = mix(vec3(.024,.033,.046),mix(outgoingLight*.83,reflejo+brillo,.22+.6*fresnel),marco);
        #include <opaque_fragment>
      `);
  };
  return cristal;
}
