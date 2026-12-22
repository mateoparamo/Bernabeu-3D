// Desde la consola del visor, con la escena cargada. Al acabar vuelve a la vista aérea.
import { TIERS } from '../geo.js';
import { PASILLOS, avance } from '../pasillos.js';

export function probar() {
  const { Y, E } = window.__app;
  const $ = id => document.getElementById(id);
  const botones = [...$('plano').querySelectorAll('button')];
  let contexto = 'selector', recorridos = 0;
  function comprobar(ok, mensaje) {
    if (!ok) throw new Error(contexto + ' · ' + mensaje);
  }
  function mover(f, pasos) {
    const mando = { f, s: 0, run: true };
    for (let i = 0; i < pasos; i++) Y.tick(.05, mando, 0);
  }
  comprobar(TIERS.length === $('nivel').length, 'Faltan niveles');
  comprobar(botones.length === PASILLOS.length, 'Faltan pasillos');
  try {
    for (const [nivel, t] of TIERS.entries()) {
      const visitados = new Set();
      for (const [i, boton] of botones.entries()) {
        contexto = t.name + ', opción ' + (i + 1);
        $('mapa').click();
        $('nivel').value = nivel;
        boton.click();
        $('entrar').click();
        comprobar(Y.reg === 'grada' && Y.nivel === nivel, 'Destino incorrecto');
        comprobar(!visitados.has(Y.pasillo), 'Destino repetido');
        visitados.add(Y.pasillo);
        const distancia = () => avance(t, Y.pasillo, Y.p.x, Y.p.z);
        mover(1, 132);
        comprobar(Y.reg === 'grada' && distancia() < .37, 'No llega abajo');
        mover(-1, 132);
        comprobar(Y.reg === 'grada' && distancia() > t.n * t.t - .35, 'No llega arriba');
        comprobar(Y.valida(Y.camara(null, .016, true)[0]), 'Cámara fuera de la grada');
        Y.sienta();
        mover(0, 38);
        comprobar(Y.sit && E.reserva && Y.a.cur.name === 'sent', 'Asiento no disponible');
        Y.levanta();
        mover(0, 30);
        comprobar(!Y.sit && !E.reserva, 'Asiento ocupado tras levantarse');
        recorridos++;
      }
    }
    contexto = 'túnel';
    $('mapa').click();
    $('tunel').click();
    comprobar(Y.reg === 'tunel' && Y.group.visible !== Y.fp, 'Entrada incorrecta');
    mover(1, 240);
    comprobar(Y.reg === 'grada' && Y.nivel === 0, 'No llega a la grada baja');
    return { niveles: TIERS.length, recorridos, tunel: true };
  } finally {
    $('recorrido').close();
    document.querySelector('[data-v="aerea"]').click();
  }
}
