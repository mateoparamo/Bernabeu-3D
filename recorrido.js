import { TIERS } from './geo.js';
import { PASILLOS, posicionPasillo, pasilloCercano } from './pasillos.js';

const $ = s => document.querySelector(s);
const sector = ({nx,nz}) => [
  nx < -.1 ? 'Fondo norte' : nx > .1 ? 'Fondo sur' : '',
  nz < -.1 ? 'Lateral este' : nz > .1 ? 'Lateral oeste' : ''
].filter(Boolean).join(' · ');

// El gráfico es una proyección simplificada de las mismas escaleras del
// modelo 3D. No asigna números de sector ni conexiones de circulación.
export function recorrido({ situar, acceso, actual }) {
  const panel = $('#recorrido'), nivel = $('#nivel'), dibujo = $('#plano');
  let pasillo, fila;
  const orden = [...PASILLOS].sort((a,b) => {
    const ang = p => { const {x,z} = posicionPasillo(2,p,6); return Math.atan2(z,x); };
    return ang(a) - ang(b);
  });
  const puntos = orden.map((p,i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', sector(p) + ', opción ' + (i+1));
    b.onclick = () => elegir(p);
    dibujo.append(b);
    return b;
  });
  function elegir(p) {
    pasillo = p;
    const i = orden.indexOf(p);
    puntos.forEach((b,j) => b.setAttribute('aria-pressed',j === i));
    $('#sector').textContent = sector(p);
  }
  function dibujar() {
    // Ajuste a la banda central del SVG (300 × 210), manteniendo las curvas.
    orden.forEach((p,i) => {
      const b = puntos[i];
      b.style.left = (150 + 1.5*p.cx + 39*p.nx) / 3 + '%';
      b.style.top = (105 + 1.12*p.cz + 38*p.nz) / 2.1 + '%';
      b.style.setProperty('--giro', p.yaw + 'rad');
    });
  }
  TIERS.forEach((t,i) => nivel.add(new Option(t.name, i)));
  dibujar();
  function mover(delta) {
    elegir(orden[(orden.indexOf(pasillo)+delta+orden.length)%orden.length]);
  }
  $('#anterior').onclick = () => mover(-1);
  $('#siguiente').onclick = () => mover(1);
  $('#entrar').onclick = () => {
    const n = Number(nivel.value);
    panel.close();
    situar(n, posicionPasillo(n,pasillo,fila),fila);
  };
  $('#tunel').onclick = () => { panel.close(); acceso(); };
  $('#cerrar').onclick = () => panel.close();
  $('#mapa').onclick = () => {
    const pos = actual();
    nivel.value = pos.nivel;
    fila = pos.fila;
    elegir(pasilloCercano(pos.nivel,pos.x,pos.z));
    panel.showModal();
  };
}
