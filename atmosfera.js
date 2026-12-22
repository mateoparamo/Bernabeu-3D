// Posición solar de referencia en el equinoccio de marzo. Hora peninsular CET.
// El eje del campo está girado respecto al meridiano.
import { giro } from './planta.js';
import { alturaEdificio } from './barrio.js';
import * as THREE from 'three';
import { PI, sin, cos, lerp } from './geo.js';

export const minutosMadrid = h => lerp(15 * 60, 22.5 * 60, h);

export function solMadrid(h) {
  const rad = PI / 180, lat = 40.45306 * rad, lon = -3.68835;
  // Declinación ~0°. Corrección por longitud y ecuación del tiempo (~−7,5 min).
  const solar = minutosMadrid(h) - 60 + 4 * lon - 7.5;
  const H = (solar / 4 - 180) * rad;
  const sur = sin(lat) * cos(H), oeste = sin(H);
  return new THREE.Vector3(
    sur * cos(giro) + oeste * sin(giro), cos(lat) * cos(H), oeste * cos(giro) - sur * sin(giro)
  );
}

// Una misma bóveda para el fondo visible y los reflejos prefiltrados del metal.
export function sky() {
  const u = {
    sun: { value: new THREE.Vector3(0, 1, 0) },
    zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() },
    gl: { value: new THREE.Color() }, night: { value: 0 }, t: { value: 0 }, env: { value: 0 }
  };
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: `
      varying vec3 d;
      void main() {
        d = position;
        vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      varying vec3 d;
      uniform vec3 sun, zen, hor, gl;
      uniform float night, t, env;
      float hash(vec2 p) {
        vec3 a = fract(p.xyx * vec3(.1031,.1030,.0973));
        a += dot(a,a.yzx + 33.33);
        return fract((a.x + a.y) * a.z);
      }
      float noise2d(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float fbm(vec2 p) {
        float a=.5, s=0.;
        for(int i=0;i<5;i++){
          s += a*noise2d(p);
          p = mat2(1.64,-1.23,1.23,1.64)*p+vec2(37.,19.);
          a *= .5;
        }
        return s;
      }
      vec3 clouds(vec3 col, vec3 v, float sd, float az) {
        vec2 p = v.xz / (v.y+.055);
        vec2 wind = t * vec2(.003,.0007);
        float cirrus = smoothstep(.47,.8,fbm(p*vec2(.52,3.8)+wind*.38));
        float haze = smoothstep(.01,.17,v.y);
        vec3 lit = mix(hor*1.42+gl*(.28+az), vec3(.038,.044,.069),night);
        col = mix(col,lit,cirrus*haze*.29);
        vec2 q = p*vec2(1.15,1.7)+wind;
        float density = fbm(q);
        float mass = smoothstep(.51,.76,density);
        float shade = fbm(q+sun.xz*.19);
        float edge = clamp((density-shade)*3.+.24,0.,1.);
        vec3 base = mix(zen*.68+hor*.42,vec3(.02,.022,.038),night);
        vec3 cloud = mix(base,lit,edge);
        cloud += gl*pow(sd,9.)*pow(1.-mass,2.)*2.;
        return mix(col,cloud,mass*haze*.91);
      }
      void main(){
        vec3 v=normalize(d);
        float y=max(v.y,0.), sd=clamp(dot(v,sun),0.,1.);
        float az=max(dot(normalize(v.xz+1e-4),normalize(sun.xz+1e-4)),0.);
        float sunset=1.-smoothstep(.0,.32,abs(sun.y));
        vec3 c=mix(hor,zen,1.-exp(-y*3.65));
        c += gl*(pow(az,4.)*exp(-y*7.)*.65+pow(sd,12.)*.5+pow(sd,140.)*1.7);
        c += sunset*(1.-night)*vec3(.32,.107,.064)*exp(-pow(abs(y-.084)*11.,2.));
        // Diámetro angular del sol ~0,53°. La luz direccional aporta el disco al metal.
        float arc=length(v-sun);
        if(env<.5) c+=gl*(1.-smoothstep(.0037,.0056,arc))*48.*smoothstep(-.014,.008,sun.y);
        if(v.y>.01) c=clouds(c,v,sd,az);
        if(env<.5 && night>.3 && v.y>.05) {
          vec2 g=v.xz/(v.y+.4)*210., f=fract(g)-.5;
          c+=step(.997,hash(floor(g)))*exp(-dot(f,f)*26.)*night*.36*smoothstep(.06,.32,y);
        }
        if(env>.5 && v.y<0.) {
          vec3 suelo = mix((hor+gl*.28)*vec3(.255,.239,.226), vec3(.041,.037,.035), night);
          c = mix(c, suelo, smoothstep(0.,.11,-v.y));
        }
        gl_FragColor=vec4(c,1.);
      }`
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m);
  mesh.frustumCulled = false;
  // Dibujar tras los opacos permite descartar el cielo oculto por el estadio.
  mesh.renderOrder = 20;
  return { mesh, u };
}

// Entorno simplificado para el acero. Se dibuja sólo al calcular los
// reflejos de una hora nueva. Las fachadas usan los contornos del mapa,
// las mismas alturas del barrio y una altura de observación de 19 metros.
export function reflejosUrbanos(zone, cielo) {
  const pos = [], uv = [], indices = [];
  for (const edificio of zone.e) {
    const planta = edificio[0], alto = alturaEdificio(edificio);
    for (let i = 0; i < planta.length; i++) {
      const [a,b] = planta[i], [c,d] = planta[(i+1) % planta.length];
      const ancho = Math.hypot(c-a,d-b);
      if (ancho < .4) continue;
      const k = pos.length / 3;
      pos.push(a,0,b, c,0,d, a,alto,b, c,alto,d);
      uv.push(0,0, ancho/3.6,0, 0,alto/3.1, ancho/3.6,alto/3.1);
      indices.push(k,k+1,k+2,k+2,k+1,k+3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const material = new THREE.ShaderMaterial({
    uniforms: cielo.u, side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 ventana;
      varying vec3 n, lugar;
      void main() {
        ventana = uv;
        n = normal;
        lugar = position;
        vec3 p = (position - vec3(0.,19.,0.)) / 16.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform vec3 sun, hor, gl;
      uniform float night;
      varying vec2 ventana;
      varying vec3 n, lugar;
      void main() {
        vec3 pared = n * (dot(n,lugar) > 0. ? -1. : 1.);
        float luz = max(0.,dot(pared,sun));
        vec2 celda = floor(ventana);
        float azar = fract(sin(dot(celda,vec2(34.15,71.69))) * 656.03);
        vec2 q = abs(fract(ventana)-.5);
        float vidrio = (1.-smoothstep(.31,.43,max(q.x,q.y)));
        vec3 color = hor * vec3(.32,.30,.275) + gl * luz * .21;
        color = mix(color,hor*(.16+.28*azar),vidrio);
        color += night * vidrio * smoothstep(.60,.78,azar) * vec3(.85,.54,.27);
        gl_FragColor = vec4(color,1.);
      }`
  });
  const edificio = new THREE.Mesh(geo,material);
  edificio.frustumCulled = false;
  return edificio;
}
