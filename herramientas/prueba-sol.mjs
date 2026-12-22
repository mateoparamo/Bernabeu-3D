// Desde la raíz del proyecto, ejecutar node herramientas/prueba-sol.mjs
import assert from 'node:assert/strict';
import { ahoraMadrid, diaSolar, textoHora } from '../sol.js';

const marzo = diaSolar('2026-03-29'), octubre = diaSolar('2026-10-25');
assert.equal(marzo.duracion, 1380);
assert.equal(octubre.duracion, 1500);
assert.equal(textoHora(marzo.civil(120)), '03:00');
assert.equal(textoHora(octubre.civil(180)), '02:00');
assert.equal(ahoraMadrid(new Date('2026-03-29T01:00Z')).minutos, 180);
assert.equal(ahoraMadrid(new Date('2026-10-25T01:00Z')).minutos, 120);
for (const [instante, transcurrido] of [
  ['2026-10-24T22:00Z', 0], ['2026-10-25T00:30Z', 150], ['2026-10-25T01:30Z', 210],
  ['2026-10-25T22:59Z', 1499]
]) {
  const ahora = ahoraMadrid(new Date(instante));
  assert.equal(ahora.fecha, '2026-10-25');
  assert.equal(octubre.desdeUTC(ahora.utc), transcurrido);
  assert.equal(octubre.civil(transcurrido), ahora.minutos);
}
for (const fecha of ['2026-03-20', '2026-06-21', '2026-12-21', '2028-02-29']) {
  const d = diaSolar(fecha);
  for (let m = 0; m < d.duracion; m++) {
    assert.equal(d.transcurrido(d.civil(m)), m);
    assert.ok(Math.abs(Math.hypot(...d.posicion(m)) - 1) < 1e-10);
  }
  assert.ok(d.posicion(d.salida)[2] < 0 && d.posicion(d.puesta)[2] > 0);
  assert.ok(d.posicion(d.salida - 1)[1] < -.014 && d.posicion(d.puesta + 1)[1] < -.014);
  assert.ok(d.posicion(d.salida + 1)[1] > -.015 && d.posicion(d.puesta - 1)[1] > -.015);
  console.log(fecha, textoHora(d.civil(d.salida)), textoHora(d.civil(d.puesta)));
}
const dia = fecha => { const d = diaSolar(fecha); return d.puesta - d.salida; };
assert.ok(dia('2026-06-21') > 900 && dia('2026-12-21') < 565);
