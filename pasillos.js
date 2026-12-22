// Ejes de las escaleras del modelo. La normal (nx, nz) apunta hacia las
// filas altas. Un personaje con este yaw mira en sentido opuesto, al campo.
import { TIERS, clamp, walk } from './geo.js';

export const PASILLOS = [];
function eje(cx, cz, nx, nz, acceso = false) {
  PASILLOS.push({ cx, cz, nx, nz, yaw: Math.atan2(nx, nz), acceso });
}
for (const lado of [-1, 1]) {
  for (let i = -4; i <= 4; i++) eje(i * 11.8, lado * 35.5, 0, lado, lado === 1 && (i === 2 || i === 3));
  for (let i = -2; i <= 2; i++) eje(lado * 53.5, i * 11.8, lado, 0);
  for (const fondo of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = (i + .5) * Math.PI / 8;
    eje(lado * 53.5, fondo * 35.5, lado * Math.cos(a), fondo * Math.sin(a));
  }
}

export const peldaños = t => Math.ceil(t.r / .22);
export const avance = (t, p, x, z) => (x - p.cx) * p.nx + (z - p.cz) * p.nz - 7 - t.d;
export const lateral = (p, x, z) => (x - p.cx) * p.nz - (z - p.cz) * p.nx;

export function posicionPasillo(nivel, p, fila) {
  const t = TIERS[nivel], n = peldaños(t);
  const k = clamp(Math.floor(fila), 0, t.n - 1);
  const d = 7 + t.d + (k + .4) * t.t;
  const alto = Math.min(t.n - 1, k + Math.floor(.4 * n) / n);
  return { x: p.cx + d * p.nx, y: t.y + alto * t.r, z: p.cz + d * p.nz };
}

export function pasilloCercano(nivel, x, z) {
  const t = TIERS[nivel];
  let mejor, minimo = Infinity;
  for (const p of PASILLOS) {
    const d = avance(t, p, x, z), fuera = d - clamp(d, 0, t.n * t.t);
    const distancia = fuera ** 2 + lateral(p, x, z) ** 2;
    if (distancia < minimo) { mejor = p; minimo = distancia; }
  }
  return mejor;
}

// Buscar la butaca que realmente se dibujó junto al pasillo. El muestreo
// varía con la calidad gráfica y la anchura de las filas en las esquinas.
export function butacaJuntoA(nivel, p, fila, paso, lado) {
  const t = TIERS[nivel], objetivo = posicionPasillo(nivel, p, fila);
  let mejor, minimo = Infinity;
  walk(t.d + fila * t.t + .52, paso, (x, z, nx, nz, pasillo) => {
    if (pasillo || (nivel === 0 && fila > 14 && Math.abs(x - 30) < 6.7 && z > 0)) return;
    const ladoOpuesto = lado * lateral(p, x, z) < 0;
    const distancia = (x - objetivo.x) ** 2 + (z - objetivo.z) ** 2 + (ladoOpuesto ? .45 : 0);
    if (distancia < minimo) {
      mejor = { x: x - .06 * nx, y: t.y + fila * t.r, z: z - .06 * nz, yaw: Math.atan2(nx, nz) };
      minimo = distancia;
    }
  });
  return mejor;
}
