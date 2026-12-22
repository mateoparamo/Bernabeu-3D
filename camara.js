// Cámara independiente. Sólo modifica la pose de la cámara y nunca la
// posición, el asiento, los gestos ni el sentido de marcha del personaje.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './geo.js';

export function vueloLibre() {
  const velocidad = new THREE.Vector3(), direccion = new THREE.Vector3();
  const angulos = new THREE.Euler(0, 0, 0, 'YXZ');
  const mando = { altura: 0, seguir: false };

  function parar() {
    velocidad.set(0, 0, 0);
    mando.altura = 0;
  }
  function desde(cam) {
    parar();
    mando.seguir = false;
    angulos.setFromQuaternion(cam.quaternion, 'YXZ');
    return { mode: 'libre', pos: cam.position.clone(),
      yaw: angulos.y, pit: angulos.x, fov: cam.fov };
  }
  function enfocar(c, objetivo, k) {
    direccion.subVectors(objetivo, c.pos);
    if (direccion.lengthSq() < .04) return;
    const a = Math.atan2(-direccion.x, -direccion.z) - c.yaw;
    c.yaw += k * Math.atan2(Math.sin(a), Math.cos(a));
    c.pit = lerp(c.pit, Math.atan2(direccion.y, Math.hypot(direccion.x, direccion.z)), k);
  }
  function mover(c, dt, ctl, keys, balon, reducido) {
    const { yaw, pit, pos } = c;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const frente = ctl.f * Math.cos(pit);
    const altura = +keys.has('KeyE') - keys.has('KeyQ') + mando.altura;
    direccion.set(ctl.s * cos - frente * sin,
      altura + ctl.f * Math.sin(pit), -ctl.s * sin - frente * cos);
    // Control fino a ras de suelo y desplazamientos más largos sobre el barrio.
    const ritmo = lerp(4, 36, smooth(2, 95, pos.y)) * (ctl.run ? 3 : 1);
    direccion.clampLength(0, 1).multiplyScalar(ritmo);
    velocidad.lerp(direccion, reducido ? 1 : 1 - Math.exp(-dt * 13));
    pos.addScaledVector(velocidad, dt);
    pos.x = clamp(pos.x, -500, 500);
    pos.z = clamp(pos.z, -500, 500);
    pos.y = clamp(pos.y, .35, 360);
    if (mando.seguir) enfocar(c, balon, reducido ? 1 : 1 - Math.exp(-dt * 7));
  }
  return { mando, parar, desde, mover, enfocar };
}

// El lienzo de WebGL se copia justo después de renderizar, sin mantener
// preserveDrawingBuffer activo ni incluir los botones del visor en la foto.
export function album(lienzo, aviso) {
  const dialogo = document.querySelector('#postal');
  const foto = dialogo.querySelector('canvas'), boton = dialogo.querySelector('a');
  let pendiente = false, enlace, toma = 0;
  dialogo.querySelector('button').onclick = () => dialogo.close();
  dialogo.onclose = () => {
    if (enlace) URL.revokeObjectURL(enlace);
    enlace = null;
    boton.removeAttribute('href');
    foto.width = foto.height = 1;
  };
  return {
    pedir() { if (!dialogo.open) pendiente = true; },
    dibujar() {
      if (!pendiente) return;
      pendiente = false;
      if (document.querySelector('dialog[open]')) return;
      foto.width = lienzo.width;
      foto.height = lienzo.height;
      const ctx = foto.getContext('2d');
      ctx.drawImage(lienzo, 0, 0);
      const px = clamp(Math.round(foto.width / 85), 11, 34);
      ctx.font = '500 ' + px + 'px Outfit, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = 'white';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = px * .3;
      ctx.fillText(document.querySelector('#cred').textContent, foto.width - px, foto.height - px);
      dialogo.showModal();
      const numero = ++toma;
      foto.toBlob(blob => {
        if (!dialogo.open || numero !== toma) return;
        if (!blob) { dialogo.close(); aviso('La foto no se pudo guardar'); return; }
        enlace = URL.createObjectURL(blob);
        boton.href = enlace;
        boton.download = 'Bernabeu-' + Date.now() + '.jpg';
      }, 'image/jpeg', .96);
    }
  };
}
