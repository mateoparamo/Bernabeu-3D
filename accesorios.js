// Objetos que lleva el aficionado. Se construyen una sola vez y se colocan
// en la pose capturada del fotograma, después de calcular el esqueleto.
import * as THREE from 'three';
import { huesos } from './personas.js';
import { tex, merge, PI } from './geo.js';

function pantalla(foto) {
  const map = tex(128, 256, (g, w, h) => {
    const fondo = g.createLinearGradient(0, 0, w, h);
    fondo.addColorStop(0, '#21497c'); fondo.addColorStop(1, '#101925');
    g.fillStyle = fondo; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e2efff';
    if (foto) {
      g.fillRect(0, 44, w, 2); g.fillRect(0, h - 46, w, 2);
      g.beginPath(); g.arc(w / 2, h - 22, 14, 0, PI * 2); g.fill();
      g.strokeStyle = '#fdd18c'; g.lineWidth = 3; g.strokeRect(45, 110, 38, 38);
    } else {
      g.fillRect(16, 20, w - 32, 6);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? '#4b98ee' : '#e5e9f2';
        g.beginPath(); g.roundRect(i % 2 ? 42 : 10, 58 + i * 36, 76, 25, 9); g.fill();
      }
      g.fillStyle = '#96a0b7'; g.fillRect(12, h - 32, w - 24, 14);
    }
  }, { clamp: true });
  return new THREE.MeshBasicMaterial({ map });
}

function carcasa() {
  const forma = new THREE.Shape(), w = .039, h = .078, r = .009;
  forma.moveTo(-w + r, -h);
  forma.lineTo(w - r, -h); forma.quadraticCurveTo(w, -h, w, -h + r);
  forma.lineTo(w, h - r); forma.quadraticCurveTo(w, h, w - r, h);
  forma.lineTo(-w + r, h); forma.quadraticCurveTo(-w, h, -w, h - r);
  forma.lineTo(-w, -h + r); forma.quadraticCurveTo(-w, -h, -w + r, -h);
  return new THREE.ExtrudeGeometry(forma, {
    depth: .008, bevelThickness: .0015, bevelSize: .001, bevelSegments: 1, curveSegments: 4
  }).translate(0, 0, -.004);
}

export function accesorios(grupo, materiales) {
  const movil = new THREE.Group(), vaso = new THREE.Group();
  movil.name = 'Móvil';
  vaso.name = 'Vaso';
  const pieza = (padre, geo, color, brillo, metal = 0) => {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: brillo, metalness: metal });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.vivo = 1;
    mesh.castShadow = true;
    padre.add(mesh);
    materiales.push(mat);
  };
  pieza(movil, carcasa(), '#596370', .37, .82);
  pieza(movil, merge([.038, .059].map(y => new THREE.CylinderGeometry(.009, .009, .004, 12)
    .rotateX(PI / 2).translate(.021, y, -.007))), '#0d1016', .16, .55);
  const visor = pantalla(true), mensajes = pantalla(false);
  const cristal = new THREE.Mesh(new THREE.PlaneGeometry(.071, .147).translate(0, 0, .0057), visor);
  movil.add(cristal);

  // Vaso de cartón con banda aislante. La base está en el eje -Y local.
  pieza(vaso, merge([
    new THREE.CylinderGeometry(.041, .03, .121, 24),
    new THREE.TorusGeometry(.041, .0028, 6, 24).rotateX(PI / 2).translate(0, .061, 0)
  ]), '#eee5d6', .78);
  pieza(vaso, new THREE.CylinderGeometry(.039, .035, .044, 24, 1, true), '#b78354', .95);
  pieza(vaso, new THREE.CircleGeometry(.039, 24).rotateX(-PI / 2).translate(0, .061, 0), '#532b14', .22);
  movil.visible = vaso.visible = false;
  grupo.add(movil, vaso);

  const der = new THREE.Vector3(), izq = new THREE.Vector3(), centro = new THREE.Vector3();
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
  const orientacion = new THREE.Matrix4();
  const arriba = new THREE.Vector3(0, 1, 0);
  return jugador => {
    const { a, act, fp } = jugador;
    const foto = act?.n === 'foto';
    movil.visible = !fp && (foto ? act.t > .25 && act.t < 7.8 : act?.n === 'movil');
    vaso.visible = !fp && act?.n === 'bebe';
    if (!movil.visible && !vaso.visible) return;
    // Los huesos 11 y 18 son las bases de los dedos de ambas manos.
    der.fromArray(huesos[18], 12);
    x.fromArray(huesos[16], 0);
    y.fromArray(huesos[16], 4);
    z.fromArray(huesos[16], 8);
    if (vaso.visible) {
      centro.copy(der).addScaledVector(y, .038).addScaledVector(z, .016).addScaledVector(x, -.012);
      vaso.position.copy(centro).applyMatrix4(a.o.matrix);
      vaso.quaternion.setFromUnitVectors(arriba, z.normalize()).premultiply(a.o.quaternion);
      return;
    }
    cristal.material = foto ? visor : mensajes;
    if (foto) {
      // Sujetar el borde derecho entre los dedos, inclinando la pantalla
      // con las dos manos cuando se juntan para encuadrar.
      izq.fromArray(huesos[11], 12);
      y.subVectors(der, izq).normalize();
      centro.copy(der).addScaledVector(y, -.086);
      z.fromArray(huesos[5], 12).sub(centro).normalize();
      x.crossVectors(y, z).normalize();
      z.crossVectors(x, y).normalize();
    } else {
      centro.copy(der).addScaledVector(y, .046).addScaledVector(z, .018);
      z.fromArray(huesos[5], 12).sub(centro).normalize();
      x.crossVectors(arriba, z).normalize();
      y.crossVectors(z, x).normalize();
    }
    movil.position.copy(centro).applyMatrix4(a.o.matrix);
    movil.quaternion.setFromRotationMatrix(orientacion.makeBasis(x, y, z)).premultiply(a.o.quaternion);
  };
}
