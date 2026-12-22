// Posiciones OSM, mobiliario de dimensiones aproximadas. El acceso de metro
// se señala a nivel de calle, sin representar un itinerario subterráneo.
import * as THREE from 'three';
import { arboles, bancos, farolas, hileras, metro, paradas } from './calle-osm.js';
import { box, merge, tex, lerp } from './geo.js';

const cerca = ([x, z], puntos, r) => puntos.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < r * r);
const estaciones = [...paradas, ...metro];
const claros = [...estaciones, ...bancos, ...farolas];

export function arbolado(estimados) {
  // Se conservan los puntos individuales, luego se muestrean las alineaciones
  // y sólo se completan zonas sin detalle con la vegetación del mapa de suelo.
  const conocidos = [...arboles];
  for (const linea of hileras) {
    let paso = 3.8;
    for (let i = 1; i < linea.length; i++) {
      const [x, z] = linea[i - 1], [a, b] = linea[i];
      const longitud = Math.hypot(a - x, b - z);
      for (; paso < longitud; paso += 7.6) {
        const p = [lerp(x, a, paso / longitud), lerp(z, b, paso / longitud)];
        if (Math.hypot(...p) < 600 && !cerca(p, claros, 3) && !cerca(p, conocidos, 4)) conocidos.push(p);
      }
      paso -= longitud;
    }
  }
  return conocidos.concat(estimados.filter(p => !cerca(p, conocidos, 5) && !cerca(p, claros, 3)));
}

export function completar(lista, tipo) {
  const puntos = tipo === 'luz' ? farolas : bancos;
  return puntos.concat(lista.filter(p => !cerca(p, puntos, 12) && !cerca(p, estaciones, 3)));
}

export function transporte(add) {
  const hierro = [], vidrio = [], rojo = [], rotulos = [], suelo = [], asiento = [], limites = [];
  const atlas = tex(1024, 128 * estaciones.length, g => {
    estaciones.forEach(([, , , ref, nombre], i) => {
      const bus = i < paradas.length, y = i * 128;
      g.fillStyle = bus ? '#143c63' : '#284372';
      g.fillRect(0, y, 1024, 128);
      g.fillStyle = '#b42c33';
      g.fillRect(0, y, 206, 128);
      g.fillStyle = '#fff';
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.font = 'bold 60px sans-serif';
      g.fillText(bus ? ref : 'Metro', 103, y + 66, 180);
      let tam = 67;
      const texto = bus ? nombre : ref;
      do { g.font = '600 ' + tam-- + 'px sans-serif'; } while (g.measureText(texto).width > 768);
      g.fillText(texto, 616, y + 66, 782);
    });
  }, { clamp: true });

  estaciones.forEach(([x, z, giro, , , marquesina, banco, tactil], i) => {
    const bus = i < paradas.length, ancho = marquesina ? 4.25 : bus ? 1.45 : 2.85;
    const poner = g => g.rotateY(giro).translate(x, 0, z);
    const pieza = (lista, ...args) => lista.push(poner(box(...args)));
    const obstaculo = (u, v, r) => limites.push([
      x + Math.cos(giro) * u + Math.sin(giro) * v, z - Math.sin(giro) * u + Math.cos(giro) * v, r
    ]);
    const letrero = new THREE.PlaneGeometry(ancho, ancho / 8).translate(0, 2.48, .055);
    const uv = letrero.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / estaciones.length);
    rotulos.push(poner(letrero));
    pieza(hierro, ancho + .05, ancho / 8 + .04, .1, 0, 2.48, 0);
    if (!marquesina) {
      for (const u of bus ? [0] : [-1.34, 1.34]) {
        pieza(bus ? rojo : hierro, .095, 2.5, .095, u, 1.25, 0);
        pieza(hierro, .18, .24, .18, u, .12, 0);
        obstaculo(u, 0, .14);
      }
      return;
    }
    pieza(hierro, 4.35, .1, 1.68, 0, 2.77, -.71);
    pieza(rojo, 4.36, .061, 1.69, 0, 2.81, -.71);
    for (const u of [-2, 0, 2]) {
      pieza(hierro, .085, 2.72, .11, u, 1.36, -1.32);
      pieza(hierro, .08, .08, 1.45, u, 2.65, -.70);
    }
    pieza(vidrio, 4, 2.27, .036, 0, 1.38, -1.32);
    pieza(vidrio, .035, 2.27, 1.16, -2, 1.38, -.74);
    for (const y of [1.12, 1.22]) pieza(rojo, 4, .024, .044, 0, y, -1.32);
    for (let k = 0; k <= 8; k++) obstaculo(-2 + k * .5, -1.32, .22);
    for (let k = 1; k <= 3; k++) obstaculo(-2, -1.32 + k * .38, .2);
    if (banco) {
      for (let k = 0; k < 5; k++) pieza(asiento, 2.35, .043, .08, 0, .47, -1.03 + k * .095);
      for (const u of [-.9, .9]) pieza(hierro, .11, .45, .29, u, .225, -.84);
      for (let k = -2; k <= 2; k++) obstaculo(.47 * k, -.85, .37);
    }
    if (tactil) for (let k = 0; k < 7; k++) pieza(suelo, 3.9, .012, .049, 0, .016, .15 + k * .07);
  });
  const pintar = (gs, color, metalness, roughness) => {
    if (gs.length) add(merge(gs), new THREE.MeshStandardMaterial({ color, metalness, roughness }));
  };
  pintar(hierro, '#5b626a', .63, .37);
  pintar(rojo, '#bd2934', .34, .4);
  pintar(asiento, '#a5aaab', .65, .42);
  pintar(suelo, '#d7bd77', 0, .96);
  add(merge(vidrio), new THREE.MeshStandardMaterial({
    color: '#b3d3de', transparent: true, opacity: .31, depthWrite: false, roughness: .09, metalness: .35
  }), false);
  const panel = new THREE.MeshStandardMaterial({ map: atlas, roughness: .42, emissive: '#fff', emissiveMap: atlas });
  add(merge(rotulos), panel, false);
  return { limites, panel };
}
