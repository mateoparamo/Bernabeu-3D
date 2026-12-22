// Multitud: cuerpos 3D animados cerca de la camara y fotografias de esos mismos cuerpos (sprites por angulo) a lo lejos.
import * as THREE from 'three';
import * as H from './personas.js';
import { rnd, pick } from './geo.js';
const { floor, PI, min, max } = Math, TAU = PI * 2;
export const CLIPS = ['parado', 'parado2', 'mira', 'habla', 'habla2', 'escucha', 'rie', 'movil', 'anda', 'anda2', 'pasea', 'sent', 'sent2', 'sent3', 'aplaude', 'aplaude2', 'anima', 'anima2', 'anima4'];
export const POSES = [['sent', .5, 1], ['sent2', 2.5, 1], ['aplaude', .4, 1], ['anima2', 2.2, 1], ['parado', 1, 0], ['habla', 1.6, 0], ['anda', 0, 0], ['anda', .53, 0]];
const BL = [.84, .84, .82, 0], CUR = { blanco: BL, marino: [.045, .06, .14, 0], morado: [.16, .07, .30, 0], negro: [.035, .036, .042, 0], gris: [.24, .25, .27, 0], granate: [.26, .03, .045, 0], celeste: [.30, .45, .66, 0], verde: [.05, .13, .08, 0], camel: [.42, .29, .17, 0] };
export class Multitud {
  constructor(P, { low, R }) {
    this.P = P; this.low = low; this.av = P.av.filter(a => !/^(fut|seg|vende)/.test(a.id)); this.extra = P.av.filter(a => /^(seg|vende)/.test(a.id)); this.all = [...this.av, ...this.extra]; this.group = new THREE.Group(); this.mats = [];
    this.cap = low ? { h: 3, m: 9, l: 16 } : { h: 9, m: 26, l: 60 }; this.dist = low ? [7, 18, 32] : [13, 34, 62];
    for (const A of this.all) { A.b = H.bake(P, A, CLIPS); A.mat = H.bodyMaterial(A, A.b.tex); A.matL = H.bodyMaterial(A, A.b.tex, { interp: false }); this.mats.push(A.mat, A.matL); A.pool = {}; for (const l of 'hml') { const M = A.pool[l] = H.pool(A.geo[l], l === 'h' ? A.mat : A.matL, this.cap[l]); M.castShadow = l !== 'l'; M.receiveShadow = true; M.userData.vivo = 1; this.group.add(M); } }
    // Usar los mismos tejidos y colores en el atlas y en los cuerpos de cerca.
    // Los no teñibles conservan su fotografía. Las variantes no amplían las mallas.
    this.looks = [];
    const tintes = Object.values(CUR).slice(1);
    let tono = 0;
    for (const A of this.av) {
      this.looks.push([A, A.tinte ? BL : [1, 1, 1, 0]]);
      if (A.tinte) {
        this.looks.push([A, tintes[tono++ % tintes.length]]);
        this.looks.push([A, tintes[tono++ % tintes.length]]);
      }
    }
    this.blancos = this.looks.map((l, i) => l[1] === BL ? i : -1).filter(i => i >= 0); this.seg = this.looks.push([P.by.seg, [1, 1, 1, 0]]) - 1; this.vende = this.looks.push([P.by.vende, [1, 1, 1, 0]]) - 1; this.photograph(R);
  }
  look(white = .4) { return rnd() < white ? pick(this.blancos) : floor(rnd(this.seg)); }
  // Fotografia cada aspecto en varias posturas y 8 angulos
  photograph(R) {
    const cw = this.low ? 40 : 56, ch = this.low ? 70 : 98, W = this.low ? 2048 : 4096, cols = floor(W / cw), per = POSES.reduce((s, p) => s + (p[2] ? 16 : 8), 0), n = this.looks.length * per, rows = Math.ceil(n / cols), Hh = rows * ch; this.per = per; this.cols = cols; this.off = []; { let o = 0; for (const p of POSES) { this.off.push(o); o += p[2] ? 16 : 8; } }
    const rt = new THREE.WebGLRenderTarget(W, Hh, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 }), S = new THREE.Scene(), ww = W / cw * 1.2, hh = rows * 2.1, cam = new THREE.OrthographicCamera(0, ww, hh, 0, -10, 10); S.add(new THREE.HemisphereLight('#ffffff', '#8a8f86', 2.3)); const dl = new THREE.DirectionalLight('#ffffff', 1.1); dl.position.set(.2, 1, .8); S.add(dl);
    const by = new Map(); this.looks.forEach((l, i) => { if (!by.has(l[0])) by.set(l[0], []); by.get(l[0]).push(i); }); const m = new THREE.Matrix4(), a = new THREE.Matrix4(), b = new THREE.Matrix4();
    const keep = [H.uTP.value, R.toneMapping, R.getRenderTarget(), R.shadowMap.enabled]; H.uTP.value = 0; R.toneMapping = THREE.NoToneMapping;
    for (const [A, ids] of by) { const M = H.pool(A.geo[this.low ? 'l' : 'm'], A.matL, ids.length * per); let k = 0; for (const id of ids) { let c = id * per; for (const [clip, t, two] of POSES) for (let pt = 0; pt < (two ? 2 : 1); pt++) for (let y = 0; y < 8; y++, c++) { const x = (c % cols + .5) * 1.2, yy = (rows - 1 - floor(c / cols)) * 2.1 + .06, r = A.b.rows[clip], pit = pt ? .62 : .06; b.makeRotationX(pit); a.makeRotationY(PI - y * TAU / 8).premultiply(b); m.copy(a).setPosition(x, yy + (pt ? .16 : 0), 0); H.put(M, k++, m, [r[0] + min(floor(t * r[2]), r[1] - 1), 1, 0, 0], this.looks[id][1]); } } H.flush(M, k); S.add(M); }
    const old = new THREE.Color(); R.getClearColor(old); const oa = R.getClearAlpha(); R.setClearColor('#000000', 0); R.setRenderTarget(rt); R.clear(); R.render(S, cam); R.setRenderTarget(keep[2]); R.setClearColor(old, oa); H.uTP.value = keep[0]; R.toneMapping = keep[1]; S.traverse(o => { if (o.isInstancedMesh) o.geometry.dispose(); });
    this.rt = rt; this.uL = { value: new THREE.Color(1, 1, 1) }; this.uT = H.uTP; this.uCel = { value: 0 }; const g = new THREE.PlaneGeometry(1.2, 2.1).translate(0, .99, 0);
    const mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), fog: true, vertexShader: `
      attribute vec4 aS; attribute vec2 aT; uniform float uT, uCel; varying vec2 vU; varying float vS; varying float vV;
      #include <fog_pars_vertex>
      void main(){ vec3 p0=instanceMatrix[3].xyz; float esc=length(instanceMatrix[1].xyz); vec3 d=cameraPosition-p0; float yaw=atan(d.x,d.z), el=atan(d.y-1., length(d.xz)); float rel=yaw-aS.y+3.14159265; float b=mod(floor(rel/6.2831853*8.+.5),8.);
        float ps=floor(aS.z+.5), pz=ps; float f=fract(uT*aT.y+aT.x);
        if(ps>7.5){ pz = f<.5?6.:7.; } else if(ps<3.5){ if(fract(aT.x*7.7+floor(uT*.13+aT.x*9.)*.37)<uCel) pz = f<.5?2.:3.; }
        float o = pz<3.5 ? pz*16. : 64.+(pz-4.)*8.; float two=step(pz,3.5)*step(.34,el); float c=aS.x*${per}.+o+two*8.+b; float col=mod(c,${cols}.), row=floor(c/${cols}.);
        vU=(vec2(col,${rows}.-1.-row)+vec2(uv.x,uv.y)*vec2(.985,.985)+.0075)/vec2(${(W / cw).toFixed(6)},${rows}.); vS=aS.w; vV=uv.y;
        vec3 r=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])), u=normalize(mix(vec3(0.,1.,0.),vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),.75)); // Reacciones desfasadas entre aficionados, sin mover los pies sentados.
        float sway = .028*sin(1.7*uT + aT.x*55.) * smoothstep(.5,1.9,position.y);
        float jump=(pz>2.5&&pz<3.5)?abs(sin(uT*7.+aT.x*40.))*.12*uCel:0.;
        vec3 w=p0+(r*(position.x+sway)+u*(position.y+jump))*esc; vec4 mvPosition=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`, fragmentShader: `uniform sampler2D uM; uniform vec3 uL; varying vec2 vU; varying float vS; varying float vV;
      #include <fog_pars_fragment>
      void main(){ vec4 t=texture2D(uM,vU); if(t.a<.38) discard; gl_FragColor=vec4(t.rgb/max(t.a,.5)*uL*vS*mix(.62,1.,smoothstep(.0,.55,vV)),1.);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }` });
    mat.uniforms.uM = { value: rt.texture }; mat.uniforms.uL = this.uL; mat.uniforms.uT = this.uT; mat.uniforms.uCel = this.uCel; this.spr = mat; this.sprG = g;
  }
  // Cada grupo de sprites lleva su propia luz (calle o grada)
  sprites(n) { const g = this.sprG.clone(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)); const m = new THREE.ShaderMaterial({ vertexShader: this.spr.vertexShader, fragmentShader: this.spr.fragmentShader, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uM: this.spr.uniforms.uM, uT: this.uT, uCel: { value: 0 }, uL: { value: new THREE.Color(1, 1, 1) } } }); const M = new THREE.InstancedMesh(g, m, n); M.frustumCulled = false; M.count = 0; return M; }
  // Reparte los cuerpos 3D entre las personas mas cercanas. L: [{x,y,z,ry,s,look,clip,ph,rate}] ; marca p.on
  begin() { for (const A of this.all) for (const l of 'hml') A.pool[l].userData.n = 0; }
  body(p, d) {
    const [A, col] = this.looks[p.look], D = this.dist;
    let l = d < D[0] ? 'h' : d < D[1] ? 'm' : d < D[2] ? 'l' : null;
    while (l && A.pool[l].userData.n >= this.cap[l]) l = l === 'h' ? 'm' : l === 'm' ? 'l' : null;
    if (!l) return false;
    const M = A.pool[l], r = A.b.rows[p.clip];
    // Diferencias sutiles de complexión que se desvanecen al pasar al atlas.
    const cerca = Math.min(1, (D[2] - d) / (D[2] * .38));
    const forma = Math.sin(p.ph * 12.31) * cerca;
    const ancho = p.s * (1 + forma * .077), fondo = p.s * (1 + forma * .066);
    mm.makeRotationY(p.ry);
    escala.set(ancho, p.s, fondo);
    mm.scale(escala).setPosition(p.x,p.y,p.z);
    const luz = (p.sh ?? 1) * (1 + .105 * Math.cos(p.ph * 5.32) * cerca);
    const tinte = [col[0]*luz,col[1]*luz,col[2]*luz,0];
    H.put(M, M.userData.n++, mm, [r[0],r[1],r[2]*(p.rate || 1),p.ph], tinte);
    return true;
  }
  end() { for (const A of this.all) for (const l of 'hml') H.flush(A.pool[l], A.pool[l].userData.n); }
}
const mm = new THREE.Matrix4(), escala = new THREE.Vector3();
