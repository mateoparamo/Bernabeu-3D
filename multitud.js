// Multitud: cuerpos 3D animados cerca de la camara y fotografias de esos mismos cuerpos (sprites por angulo) a lo lejos.
import * as THREE from 'three';
import * as H from './personas.js';
import { rnd, pick, grids, tex } from './geo.js';
const { floor, PI, min, max } = Math, TAU = PI * 2;
export const CLIPS = ['parado', 'parado2', 'mira', 'habla', 'habla2', 'escucha', 'rie', 'movil', 'anda', 'anda2', 'pasea', 'sent', 'sent2', 'sent3', 'aplaude', 'aplaude2', 'anima', 'anima2', 'anima4', 'saluda'];
export const POSES = [['sent', .5, 1], ['sent2', 2.5, 1], ['aplaude', .4, 1], ['anima2', 2.2, 1], ['parado', 1, 0], ['habla', 1.6, 0], ['anda', 0, 0], ['anda', .53, 0], ['sent3', 1.3, 1], ['mira', 2.3, 0]];
const BL = [.84, .84, .82, 0], CUR = { blanco: BL, marino: [.045, .06, .14, 0], morado: [.16, .07, .30, 0], negro: [.035, .036, .042, 0], gris: [.24, .25, .27, 0], granate: [.26, .03, .045, 0], celeste: [.30, .45, .66, 0], verde: [.05, .13, .08, 0], camel: [.42, .29, .17, 0] };
export class Multitud {
  constructor(P, { low, R }) {
    this.P = P; this.low = low; this.av = P.av.filter(a => !/^(fut|seg|vende)/.test(a.id)); this.extra = P.av.filter(a => /^(seg|vende)/.test(a.id)); this.all = [...this.av, ...this.extra]; this.group = new THREE.Group(); this.mats = [];
    this.cap = low ? { h: 3, m: 9, l: 16 } : { h: 9, m: 26, l: 60 }; this.dist = low ? [7, 18, 32] : [13, 34, 62];
    for (const A of this.all) { A.b = H.bake(P, A, CLIPS); A.mat = H.bodyMaterial(A, A.b.tex); A.matL = H.bodyMaterial(A, A.b.tex, { interp: false }); this.mats.push(A.mat, A.matL); A.pool = {}; for (const l of 'hml') { const M = A.pool[l] = H.pool(A.geo[l], l === 'h' ? A.mat : A.matL, this.cap[l]); M.castShadow = l !== 'l'; M.receiveShadow = true; M.userData.vivo = 1; this.group.add(M); } }
    // Usar los mismos tejidos y colores en el atlas y en los cuerpos de cerca.
    // Los no teñibles conservan su fotografía. Las variantes no amplían las mallas.
    this.looks = [];
    this.vecinos = new Map();
    const tintes = Object.values(CUR).slice(1);
    let tono = 0;
    for (const A of this.av) {
      this.looks.push([A, A.tinte ? BL : [1, 1, 1, 0]]);
      if (A.tinte) {
        this.looks.push([A, tintes[tono++ % tintes.length]]);
        this.looks.push([A, tintes[tono++ % tintes.length]]);
      }
    }
    this.blancos = this.looks.map((l, i) => l[1] === BL ? i : -1).filter(i => i >= 0);
    this.modelos = this.looks.map(([A]) => this.av.indexOf(A));
    this.distancia = new Float32Array(this.av.length);
    // Los pasos coprimos con el número de aspectos recorren la lista
    // completa sin volver a visitar el mismo aspecto antes de tiempo.
    const mcd = (a,b) => b ? mcd(b,a%b) : a;
    this.pasos = this.looks.map((_,i) => i+1).filter(i => mcd(i,this.looks.length)===1);
    this.seg = this.looks.push([P.by.seg, [1, 1, 1, 0]]) - 1;
    this.vende = this.looks.push([P.by.vende, [1, 1, 1, 0]]) - 1;
    this.apoyo = contactoGrada(this.group,low);
    this.bufandas = bufandas(this.av, this.group, this.mats, low);
    this.photograph(R);
  }
  // Las camisetas de distinto color que comparten modelo también comparten
  // cara. Repartir por proximidad en 3D evita repetirla en asientos vecinos.
  look(white = .4, x, z, y = 0) {
    const blanco = rnd() < white;
    const inicio = blanco ? pick(this.blancos) : floor(rnd(this.seg));
    if (x == null || z == null) return inicio;
    const radio = this.low ? 2.45 : 3.2, limite = Math.fround(radio*radio);
    const i = floor(x / radio), k = floor(z / radio);
    const cerca = this.distancia;
    cerca.fill(limite);
    for (let a = i - 1; a <= i + 1; a++) for (let b = k - 1; b <= k + 1; b++) {
      const grupo = this.vecinos.get(a * 4096 + b);
      if (!grupo) continue;
      for (const p of grupo) {
        const d = (p.x-x)**2 + (p.z-z)**2 + (p.y-y)**2;
        cerca[p.modelo] = min(cerca[p.modelo], d);
      }
    }
    let elegido = inicio, mejor = -1;
    // El orden cambia en cada asiento para evitar secuencias repetidas.
    const paso = this.pasos[Math.abs(floor(x*131 + z*61)) % this.pasos.length];
    for (let j = 0; j < this.seg; j++) {
      const id = (inicio + j*paso) % this.seg;
      const d = cerca[this.modelos[id]];
      // Prioridad al color local sin sentar dos personas idénticas juntas.
      const puntos = d + (blanco && this.looks[id][1] === BL ? min(1.35*d, 4.) : 0);
      if (puntos > mejor) { elegido = id; mejor = puntos; }
      if (puntos >= limite + (blanco ? 4 : 0)) break;
    }
    const clave = i * 4096 + k;
    if (!this.vecinos.has(clave)) this.vecinos.set(clave, []);
    this.vecinos.get(clave).push({x, z, y, modelo: this.modelos[elegido]});
    return elegido;
  }
  finReparto() { this.vecinos.clear(); }
  // Fotografia cada aspecto en varias posturas y 8 angulos
  photograph(R) {
    // Si la GPU tiene límite de 4096 o 2048 se reduce la celda, no el
    // número de personajes. El presupuesto incluye las posturas adicionales.
    const limite = R.capabilities?.maxTextureSize ?? 4096;
    const W = min(limite, this.low ? 2048 : 4096);
    const per = POSES.reduce((s,p) => s + (p[2] ? 16 : 8), 0);
    const n = this.looks.length * per;
    const altoMaximo = min(limite, this.low ? 2940 : 4760);
    let cw = this.low ? 40 : 56;
    while (Math.ceil(n / floor(W/cw)) * cw * 1.75 > altoMaximo) cw -= 4;
    const ch = cw * 1.75, cols = floor(W/cw), rows = Math.ceil(n / cols), Hh = rows * ch;
    this.per = per;
    this.cols = cols;
    this.off = [];
    let acumulado=0;
    for (const p of POSES) {
      this.off.push(acumulado);
      acumulado += p[2] ? 16 : 8;
    }
    const rt = new THREE.WebGLRenderTarget(W, Hh, {
      colorSpace: THREE.SRGBColorSpace, generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter, samples: 0, depthBuffer: true
    });
    const S = new THREE.Scene(), ww = W / cw * 1.2, hh = rows * 2.1;
    const cam = new THREE.OrthographicCamera(0, ww, hh, 0, -10, 10);
    S.add(new THREE.HemisphereLight('#f0f3ff', '#807268', 2.02));
    const dl = new THREE.DirectionalLight('#fff8eb', 1.28);
    dl.position.set(.56, 1, .67);
    S.add(dl);
    const contra = new THREE.DirectionalLight('#d8e6ff', .62);
    contra.position.set(-.45, .55, -.87);
    S.add(contra);
    const by = new Map(); this.looks.forEach((l, i) => { if (!by.has(l[0])) by.set(l[0], []); by.get(l[0]).push(i); }); const m = new THREE.Matrix4(), a = new THREE.Matrix4(), b = new THREE.Matrix4();
    const keep = [H.uTP.value, R.toneMapping, R.getRenderTarget(), R.shadowMap.enabled]; H.uTP.value = 0; R.toneMapping = THREE.NoToneMapping;
    for (const [A, ids] of by) { const M = H.pool(A.geo[this.low ? 'l' : 'm'], A.matL, ids.length * per); let k = 0; for (const id of ids) { let c = id * per; for (const [clip, t, two] of POSES) for (let pt = 0; pt < (two ? 2 : 1); pt++) for (let y = 0; y < 8; y++, c++) { const x = (c % cols + .5) * 1.2, yy = (rows - 1 - floor(c / cols)) * 2.1 + .06, r = A.b.rows[clip], pit = pt ? .62 : .06; b.makeRotationX(pit); a.makeRotationY(PI - y * TAU / 8).premultiply(b); m.copy(a).setPosition(x, yy + (pt ? .16 : 0), 0); H.put(M, k++, m, [r[0] + min(floor(t * r[2]), r[1] - 1), 1, 0, 0], this.looks[id][1]); } } H.flush(M, k); S.add(M); }
    const old = new THREE.Color(); R.getClearColor(old); const oa = R.getClearAlpha(); R.setClearColor('#000000', 0); R.setRenderTarget(rt); R.clear(); R.render(S, cam); R.setRenderTarget(keep[2]); R.setClearColor(old, oa); H.uTP.value = keep[0]; R.toneMapping = keep[1]; S.traverse(o => { if (o.isInstancedMesh) o.geometry.dispose(); });
    this.rt = rt; this.uL = { value: new THREE.Color(1, 1, 1) }; this.uT = H.uTP; this.uCel = { value: 0 }; const g = new THREE.PlaneGeometry(1.2, 2.1, 1, this.low ? 1 : 2).translate(0, .99, 0);
    const mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), fog: true, vertexShader: `
      attribute vec4 aS;
      attribute vec2 aT;
      uniform float uT, uCel;
      uniform vec2 uOla;
      varying vec2 vU;
      varying vec3 vLuz;
      varying float vV;
      #include <fog_pars_vertex>
      void main(){
        vec3 p0=instanceMatrix[3].xyz;
        float esc=length(instanceMatrix[1].xyz);
        if(esc<.001) {
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        vec3 d=cameraPosition-p0;
        float yaw=atan(d.x,d.z), el=atan(d.y-1., length(d.xz));
        float rel=yaw-aS.y+3.14159265;
        float b=mod(floor(rel/6.2831853*8.+.5),8.);
        float ps=floor(aS.z+.5), pz=ps;
        float fase=uT*aT.y+aT.x;
        float perfil=fract(aT.x*43.132);
        float animo=fract(aT.x*7.7+floor(uT*.13+aT.x*9.)*.37);
        if(ps>7.5) {
          pz=fract(fase)<.5 ? 6. : 7.;
        } else if(ps<3.5) {
          if(perfil>.66) pz=8.;
          if(animo<uCel) pz=perfil>.45 ? 2. : 3.;
        } else if(ps==4. && perfil>.61) pz=9.;
        float ola=0.;
        if(uOla.x>=0.) {
          float sector=fract(atan(p0.z,p0.x)/6.2831853-uOla.y);
          float retraso=sector*12.+perfil*.32+p0.y*.005;
          float t=uOla.x-retraso;
          ola=smoothstep(.0,.45,t)*(1.-smoothstep(1.05,1.65,t));
          if(ola>.03) pz=ola>.44 ? 3. : 4.;
        }
        float o=pz<3.5 ? pz*16. : pz<7.5 ? 64.+(pz-4.)*8. : pz<8.5 ? ${this.off[8]}. : ${this.off[9]}.;
        float dos=(pz<3.5 || pz==8.) ? step(.34,el) : 0.;
        float c=aS.x*${per}.+o+dos*8.+b;
        vec2 celda=vec2(mod(c,${cols}.) ,${rows}. - 1. - floor(c/${cols}.));
        vec2 borde=vec2(1./${cw}.,1./${ch}.);
        vU=(celda+mix(borde,1.-borde,uv))/vec2(${(W / cw).toFixed(6)},${rows}.);
        vV=uv.y;
        float matiz=fract(aT.x*81.3)-.5;
        vLuz=vec3(1.+matiz*.11,1.,1.-matiz*.14)*(aS.w*(.82+.31*fract(aT.x*26.7)));
        vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
        vec3 u=normalize(mix(vec3(0.,1.,0.),vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),.75));
        float sentado=(pz==0. || pz==1. || pz==8.) ? 1. : 0.;
        float torso=smoothstep(.49,1.71-.38*sentado,position.y);
        float pausa=smoothstep(.19,.96,sin(.71*fase+aT.x*40.));
        float sway=torso*(.026*sin(1.54*fase + aT.x*55.)+(.1+.077*pausa)*(perfil-.5));
        float reposo=torso*(.034*sentado*pausa+.015*sin(1.73*fase+aT.x*87.));
        float jump=pz==3. ? abs(sin(fase*7.+aT.x*40.))*.12*max(ola,uCel) : 0.;
        float ancho=.93+.15*fract(aT.x*15.3);
        vec3 w=p0+(r*(position.x*ancho+sway)+u*(position.y+jump-reposo))*esc;
        vec4 mvPosition=viewMatrix*vec4(w,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`, fragmentShader: `
      uniform sampler2D uM;
      uniform vec3 uL;
      varying vec2 vU;
      varying vec3 vLuz;
      varying float vV;
      #include <fog_pars_fragment>
      void main(){
        // En planos generales los mipmaps más pequeños mezclan caras de
        // celdas vecinas. Limitar la huella conserva los contornos.
        vec2 dx=dFdx(vU),dy=dFdy(vU);
        vec2 tam=vec2(textureSize(uM,0));
        float k=min(1.,${(cw*.18).toFixed(2)}/max(.001,max(length(dx*tam),length(dy*tam))));
        vec4 t=textureGrad(uM,vU,k*dx,k*dy);
        if(t.a<.36) discard;
        vec3 color=t.rgb/max(t.a,.52);
        float contacto=mix(.45,1.,smoothstep(.05,.71,vV));
        // El color del cielo o de los focos sigue la misma exposición
        // que los cuerpos sólidos al pasar de un nivel de detalle a otro.
        vec3 rebote=mix(vec3(.92,.93,.97),vec3(1.04,1.02,1.),vV);
        gl_FragColor=vec4(color*uL*vLuz*contacto*rebote,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
    mat.uniforms.uM = { value: rt.texture }; mat.uniforms.uL = this.uL; mat.uniforms.uT = this.uT; mat.uniforms.uCel = this.uCel; this.spr = mat; this.sprG = g;
  }
  // Cada grupo de sprites lleva su propia luz (calle o grada)
  sprites(n) { const g = this.sprG.clone(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)); const m = new THREE.ShaderMaterial({ vertexShader: this.spr.vertexShader, fragmentShader: this.spr.fragmentShader, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uM: this.spr.uniforms.uM, uT: this.uT, uCel: { value: 0 }, uOla: { value: new THREE.Vector2(-1, 0) }, uL: { value: new THREE.Color(1, 1, 1) } } }); const M = new THREE.InstancedMesh(g, m, n); M.frustumCulled = false; M.count = 0; return M; }
  // Reparte los cuerpos 3D entre las personas mas cercanas. L: [{x,y,z,ry,s,look,clip,ph,rate}] ; marca p.on
  begin() { this.apoyo.count=0; this.bufandas.begin(); for (const A of this.all) for (const l of 'hml') A.pool[l].userData.n = 0; }
  body(p, d) {
    // Marcar también el sprite como sustituido si el cuerpo tapa la cámara.
    if (p.oculto) return true;
    const [A, col] = this.looks[p.look], D = this.dist;
    let l = d < D[0] ? 'h' : d < D[1] ? 'm' : d < D[2] ? 'l' : null;
    while (l && A.pool[l].userData.n >= this.cap[l]) l = l === 'h' ? 'm' : l === 'm' ? 'l' : null;
    if (!l) return false;
    const M = A.pool[l], r = A.b.rows[p.clip];
    // Diferencias sutiles de complexión que se desvanecen al pasar al atlas.
    const cerca = Math.min(1, (D[2] - d) / (D[2] * .38));
    const id = p.ph0 ?? p.ph;
    const forma = Math.sin(id * 12.31) * cerca;
    const ancho = p.s * (1 + forma * .077), fondo = p.s * (1 + forma * .066);
    mm.makeRotationY(p.ry);
    let x = p.x, y = p.y, z = p.z;
    escala.set(ancho, p.s, fondo);
    if (p.M) {
      // En la grada hay 46 cm entre el origen del personaje y el canto
      // de la fila. Al ponerse de pie debe quedar delante de la butaca.
      const sentado = p.clip.startsWith('sent');
      const dz = sentado ? .037 : -.225;
      x += Math.sin(p.ry)*dz;
      z += Math.cos(p.ry)*dz;
      if (sentado) {
        escala.set(min(ancho,1.04),.971+.23*(p.s-1),.946+.32*(p.s-1));
        y += .009;
      }
      if (d<16 && this.apoyo.count<this.apoyo.instanceMatrix.count) {
        const suelo = sentado ? -.293 : -.026;
        const fade = min(1,(16-d)/4);
        mancha.copy(mm).scale(tamano.set(.58*fade,1,.42*fade))
          .setPosition(x+Math.sin(p.ry)*suelo,p.y+.006,z+Math.cos(p.ry)*suelo);
        this.apoyo.setMatrixAt(this.apoyo.count++,mancha);
      }
    }
    mm.scale(escala).setPosition(x,y,z);
    const luz = (p.sh ?? 1) * (1 + .128 * Math.cos(id * 5.32) * cerca);
    const semilla = id * .718314 - floor(id * .718314);
    const publico = p.look < this.seg;
    const tinte = [col[0]*luz,col[1]*luz,col[2]*luz,publico ? -semilla : 0];
    const anim = [r[0],r[1],r[2]*(p.rate || 1),p.ph+(p.wave ? 0 : p.desfase || 0)];
    H.put(M, M.userData.n++, mm, anim, tinte);
    if (publico && semilla < .26 && l !== 'l') this.bufandas.add(A,mm,anim,l==='h',semilla/.26);
    return true;
  }
  end() { if (this.apoyo.count) this.apoyo.instanceMatrix.needsUpdate=true; this.bufandas.end(); for (const A of this.all) for (const l of 'hml') H.flush(A.pool[l], A.pool[l].userData.n); }
}
const mm = new THREE.Matrix4(), escala = new THREE.Vector3();
const mancha = new THREE.Matrix4(), tamano = new THREE.Vector3();

function contactoGrada(grupo,low) {
  const map=tex(64,64,ctx=>{
    const grad=ctx.createRadialGradient(32,32,1,32,32,32);
    grad.addColorStop(0,'rgba(0,0,0,.60)');
    grad.addColorStop(.52,'rgba(0,0,0,.29)');
    grad.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=grad;
    ctx.fillRect(0,0,64,64);
  },{clamp:true});
  const geo=new THREE.PlaneGeometry(1,1).rotateX(-PI/2);
  const mat=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const mesh=new THREE.InstancedMesh(geo,mat,low?128:440);
  mesh.frustumCulled=false;
  mesh.count=0;
  grupo.add(mesh);
  return mesh;
}

// El cuello y los extremos de cada bufanda siguen el pecho de su propia
// animación. Solo se copian las tres filas de esa matriz al atlas común.
function bufandas(modelos, grupo, materiales, low) {
  const w = modelos.length * 3;
  const h = max(...modelos.map(A => A.b.tex.image.height));
  const filas = new Uint16Array(w * h * 4);
  modelos.forEach((A, id) => {
    A.columna = id * 3;
    const { data, height } = A.b.tex.image;
    for (let i = 0; i < height; i++) {
      const o = (i * H.NB + H.HU.pecho) * 12;
      filas.set(data.subarray(o, o + 12), (i*w + A.columna)*4);
    }
  });
  const atlas = new THREE.DataTexture(filas, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  atlas.needsUpdate = true;

  const cuello = {
    nu: 16, nv: 6,
    f(u, v) {
      const a = TAU*u, b = TAU*v;
      const r = .11 + .034*Math.cos(b);
      return [r*Math.cos(a), 1.53 + .048*Math.sin(b) + .038*Math.sin(a), .007 + 1.22*r*Math.sin(a)];
    },
    uv: (u,v) => [v, u*8]
  };
  const tira = lado => ({
    nu: 3, nv: 8,
    f(u,v) {
      const caida = (lado === 1 ? .395 : .32) * v;
      const x = .062*lado + (u-.5)*.097 + lado*.016*v;
      const z = -.115 - .05*Math.sin(min(v*3,1)*PI*.5) + .009*Math.sin(v*8 + lado) + .17*x*x;
      return [x, 1.507-caida, z + .008*Math.sin(u*PI*2)];
    },
    uv: (u,v) => [u,v*(lado === 1 ? 4.1 : 3.4)]
  });
  const g = grids([cuello,tira(-1),tira(1)]);
  const n = low ? 52 : 160;
  const datos = new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);
  const ajuste = new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);
  g.setAttribute('aDatos',datos); g.setAttribute('aAjuste',ajuste);
  const mapa = tex(64,128,(ctx,w,h) => {
    ctx.fillStyle = '#eceae6'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle = '#2c1f60'; ctx.fillRect(0,0,w,55);
    ctx.fillStyle = '#a58049'; ctx.fillRect(0,60,w,4); ctx.fillRect(0,h-8,w,4);
    ctx.fillStyle = '#00000024';
    for (let x=0;x<w;x+=3) ctx.fillRect(x,0,1,h);
  });
  const m = new THREE.MeshStandardMaterial({ map: mapa, roughness: .93, side: THREE.DoubleSide });
  m.onBeforeCompile = shader => {
    shader.uniforms.uPecho = {value: atlas};
    shader.uniforms.uReloj = H.uTP;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      uniform sampler2D uPecho;
      uniform float uReloj;
      attribute vec4 aDatos;
      attribute vec4 aAjuste;
      flat varying vec2 vTejido;
      vec4 fila(int columna, int a, int b, float t) {
        return mix(texelFetch(uPecho,ivec2(columna,a),0), texelFetch(uPecho,ivec2(columna,b),0),t);
      }`).replace('#include <beginnormal_vertex>', `
        float f=mod(uReloj*aDatos.z+aDatos.w,aDatos.y);
        int a=int(aDatos.x+floor(f));
        int b=int(aDatos.x+mod(floor(f)+1.,aDatos.y));
        int j=int(aAjuste.x);
        float k=fract(f)*aAjuste.z;
        mat4 torax=transpose(mat4(fila(j,a,b,k),fila(j+1,a,b,k),fila(j+2,a,b,k),vec4(0.,0.,0.,1.)));
        vec3 objectNormal=mat3(torax)*normal;`)
      .replace('#include <begin_vertex>', `
        // El extremo libre cae a distinta altura y oscila a partir del
        // nudo. La semilla permanece fija incluso al cambiar de animación.
        float id=aAjuste.w;
        vTejido=vec2(id,fract(id*23.42));
        vMapUv.y*=.81+.57*vTejido.y;
        vec3 base=position+vec3(0.,-.073,.056)*aAjuste.y;
        float cola=clamp((1.45-position.y)*3.,0.,1.);
        float oscilacion=cola*cola*sin(uReloj*3.1+id*57.+position.x*11.);
        base.x+=.011*oscilacion+.033*cola*(vTejido.y-.5);
        base.y+=cola*(id-.5)*.084;
        base.z-=.006*oscilacion;
        vec3 transformed=(torax*vec4(base,1.)).xyz;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>', '#include <common>\nflat varying vec2 vTejido;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float oscuro=1.-smoothstep(.029,.11,diffuseColor.g);
        vec3 color=mix(vec3(.29,.76,.78),vec3(1.43,1.08,1.12),vTejido.x);
        diffuseColor.rgb*=mix(vec3(1.),color,oscuro);
      `);
  };
  m.customProgramCacheKey = () => 'bufandaAficion2';
  const M = new THREE.InstancedMesh(g,m,n);
  M.count = 0;
  M.frustumCulled = false;
  M.receiveShadow = true;
  M.userData.vivo = 1;
  materiales.push(m);
  grupo.add(M);
  return {
    begin() { M.count=0; },
    add(A,pose,anim,interp,id) {
      if (M.count >= n) return;
      const i=M.count++;
      M.setMatrixAt(i,pose);
      datos.setXYZW(i,...anim);
      ajuste.setXYZW(i,A.columna,A.g==='f'?1:0,interp?1:0,id);
    },
    end() {
      if (!M.count) return;
      M.instanceMatrix.needsUpdate=datos.needsUpdate=ajuste.needsUpdate=true;
    }
  };
}
