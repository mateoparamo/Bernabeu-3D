// Ejecutar con la escena cargada. Recorre las opciones reales del visor.
export function probarCamara() {
  const { Y, E, c, sim, keys } = window.__app;
  const pulsar = id => document.querySelector(id).click();
  const tecla = code => {
    dispatchEvent(new KeyboardEvent('keydown', { code }));
    dispatchEvent(new KeyboardEvent('keyup', { code }));
  };
  function comprobar(ok, detalle) {
    if (!ok) throw new Error(detalle);
  }
  try {
    pulsar('#mapa');
    pulsar('#entrar');
    pulsar('[data-modo=tercera]');
    comprobar(Y.group.visible && !Y.fp, 'Falta el personaje');
    tecla('KeyV');
    comprobar(!Y.group.visible && Y.fp, 'Personaje visible en primera persona');
    for (const [digito, nombre] of [['8', 'rie'], ['9', 'mira'], ['0', 'encoge']]) {
      tecla('Digit' + digito);
      comprobar(Y.act?.n === nombre && !Y.group.visible, 'Gesto en primera persona, ' + nombre);
    }
    pulsar('#mapa');
    pulsar('#entrar');
    comprobar(Y.fp && !Y.group.visible, 'Se perdió la primera persona al cambiar de posición');
    Y.sienta();
    sim(58);
    const asiento = E.reserva, origen = Y.p.clone();
    comprobar(Y.sit && asiento, 'No se pudo reservar la butaca');
    tecla('KeyF');
    comprobar(c.mode === 'libre' && !Y.group.visible, 'Error al volar');
    const arranque = c.pos.clone();
    keys.add('KeyE');
    sim(12);
    keys.delete('KeyE');
    comprobar(c.pos.y > arranque.y + .5, 'Fallo en el ascenso');
    keys.add('KeyQ');
    keys.add('KeyW');
    sim(36);
    keys.clear();
    comprobar(c.pos.y < arranque.y && c.pos.distanceTo(arranque) > 1, 'Fallo en el descenso');
    const lugares = [...document.querySelectorAll('[data-lugar]')];
    comprobar(lugares.length === 6, 'Faltan vistas exteriores');
    for (const lugar of lugares) {
      pulsar('#objetivo');
      lugar.click();
      comprobar(c.mode === 'libre' && document.querySelector('#camaras').hidden, 'Menú de cámara');
      comprobar(Math.hypot(c.pos.x, c.pos.z) > 160 && c.pos.y > 0, 'Posición exterior');
      comprobar(!Y.group.visible && Y.p.equals(origen) && E.reserva === asiento, 'Se perdió la butaca');
    }
    pulsar('#pista');
    pulsar('#seguir');
    comprobar(document.querySelector('#seguir').getAttribute('aria-pressed') === 'true', 'Fallo del seguimiento');
    comprobar(Y.p.equals(origen) && Y.sit && E.reserva === asiento, 'La cámara ha movido al personaje');
    pulsar('#volver');
    comprobar(c.mode === 'pie' && Y.fp && Y.sit && Y.p.equals(origen), 'Error al volver al asiento');
    pulsar('[data-modo=tercera]');
    comprobar(Y.group.visible && Y.sit && !Y.fp, 'No se ve al personaje en su asiento');
    return { camaras: 3, exteriores: lugares.length, gestos: document.querySelectorAll('[data-gesto]').length, asiento: true };
  } finally {
    keys.clear();
    pulsar('[data-v=aerea]');
  }
}
