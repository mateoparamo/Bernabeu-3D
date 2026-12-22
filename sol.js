// Posición geométrica del sol en el césped. Ecuaciones de NOAA/Meeus
// https://gml.noaa.gov/grad/solcalc/calcdetails.html
import { giro } from './planta.js';

const { PI, sin, cos, tan, asin } = Math;
const rad = PI / 180, lat = 40.453056275 * rad, lon = -3.688350408333;
const zona = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'Europe/Madrid', hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
  day: '2-digit', month: '2-digit', year: 'numeric'
});
const partes = fecha => Object.fromEntries(zona.formatToParts(fecha).map(p => [p.type, p.value]));
export function ahoraMadrid(instante = new Date()) {
  const { year, month, day, hour, minute } = partes(instante);
  const fecha = [year, month, day].join('-');
  // La hora civil sola no distingue las dos 02:30 del cambio de octubre.
  const utc = Math.floor((+instante - Date.parse(fecha + 'T00:00:00Z')) / 60000);
  return { fecha, minutos: 60 * +hour + +minute, utc };
}
export const textoHora = m => [Math.floor(m / 60), m % 60].map(n => String(n).padStart(2, '0')).join(':');

export function diaSolar(fecha) {
  const origen = Date.parse(fecha + 'T00:00:00Z');
  const inicio = Number(partes(origen).hour) * 60;
  const final = (Number(partes(origen + 43200000).hour) - 12) * 60;
  // En primavera se salta de las 01:59 a las 03:00. En otoño se recorren
  // las dos horas 02:00 consecutivas en su orden cronológico.
  const duracion = 1440 + inicio - final;
  const cambio = 60 + inicio;
  const civil = m => m + (m >= cambio ? final - inicio : 0);
  const transcurrido = m => m >= 60 + Math.max(inicio, final) ? m + inicio - final : m;
  function posicion(m) {
    const utc = m - inicio;
    const t = (origen / 86400000 + utc / 1440 - 10957.5) / 36525;
    const l = ((280.46646 + t * (36000.76983 + t * .0003032)) % 360) * rad;
    const g = (357.52911 + t * (35999.05029 - .0001537 * t)) * rad;
    const e = .016708634 - t * (.000042037 + t * .0000001267);
    const c = (1.914602 - t * (.004817 + t * .000014)) * sin(g)
      + (.019993 - .000101 * t) * sin(2 * g) + .000289 * sin(3 * g);
    const omega = (125.04 - 1934.136 * t) * rad;
    const lambda = l + (c - .00569 - .00478 * sin(omega)) * rad;
    const eps = (23.439291 - .0130042 * t + .00256 * cos(omega)) * rad;
    const dec = asin(sin(eps) * sin(lambda));
    const y = tan(eps / 2) ** 2;
    const eq = 4 / rad * (y * sin(2 * l) - 2 * e * sin(g) + 4 * e * y * sin(g) * cos(2 * l)
      - .5 * y * y * sin(4 * l) - 1.25 * e * e * sin(2 * g));
    const h = ((utc + eq + lon * 4) / 4 - 180) * rad;
    const sur = sin(lat) * cos(dec) * cos(h) - cos(lat) * sin(dec);
    const oeste = cos(dec) * sin(h);
    const alto = sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(h);
    return [sur * cos(giro) + oeste * sin(giro), alto, oeste * cos(giro) - sur * sin(giro)];
  }
  // Salida y puesta con horizonte plano, radio solar y refracción estándar.
  function cruce(tarde) {
    let a = tarde ? transcurrido(14 * 60) : 0, b = tarde ? duracion : transcurrido(12 * 60);
    for (let k = 0; k < 13; k++) {
      const m = (a + b) / 2;
      if ((posicion(m)[1] > sin(-.833 * rad)) === tarde) a = m;
      else b = m;
    }
    return Math.round((a + b) / 2);
  }
  return { duracion, civil, transcurrido, desdeUTC: m => m + inicio, posicion, salida: cruce(false), puesta: cruce(true) };
}
