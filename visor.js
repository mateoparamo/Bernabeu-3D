// Iconos vectoriales del visor. Las etiquetas accesibles residen en los botones.
const paths = {
  camara: 'M3 6h4l2-3h6l2 3h4q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V7q0-1 1-1ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  vuelo: 'M2 10 22 2 14 22l-3.5-8.5ZM10.5 13.5 22 2',
  arriba: 'M12 20V4m-7 7 7-7 7 7',
  abajo: 'M12 4v16m-7-7 7 7 7-7',
  mapa: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16',
  anterior: 'M15 5l-7 7 7 7', siguiente: 'M9 5l7 7-7 7',
  cerrar: 'M5 5l14 14M19 5 5 19',
  sol: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z',
  luna: 'M20.9 13A9 9 0 0 1 11 3a9 9 0 1 0 9.9 10Z',
  bajar: 'M5 9l7 7 7-7',
  silencio: 'M11 4 5 9H2v6h3l6 5ZM16 10l5 5m0-5-5 5',
  sonido: 'M11 4 5 9H2v6h3l6 5ZM15 9q3 3 0 6M18 5q7 7 0 14',
  ampliar: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  reducir: 'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6',
  ver: 'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  oculto: 'M3 3l18 18M6 7q-2 2-4 5 6 9 14 6m-6-13q7-2 12 7l-3 4m-9-6a3 3 0 0 0 4 4',
  aerea: 'M2 9l10-6 10 6-10 6ZM2 13l10 6 10-6M2 17l10 6 10-6',
  andar: 'M15 4a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 1 1 3.4 0ZM5 13l2-4 5-2 4 5 4 1M12 7l-2 7 5 3 1 5m-6-8-2 5-4 2',
  grada: 'M5 13 4 5Q4 3 6 3H18Q20 3 20 5L19 13M2 10l1 7q0 1 2 1h14q2 0 2-1l1-7M3 15Q3 13 6 13h12Q21 13 21 15M7 18v3m10-3v3',
  balon: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 7l5 4-2 5H9l-2-5ZM12 7V2m5 9 4.5-1.5M15 16l2.5 4.2M9 16l-2.5 4.2M7 11 2.5 9.5',
  ajustes: 'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  mas: 'M5 12h14M12 5v14', menos: 'M5 12h14',
  aguja: 'M12 2 5 21l7-4 7 4Z'
};
const $ = s => document.querySelector(s);
function icon(el, id) {
  if (el.dataset.current === id) return;
  el.dataset.current = id;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="0 0 24 24" fill="${id === 'aguja' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`;
}
for (const el of document.querySelectorAll('[data-icon]')) icon(el, el.dataset.icon);

function title(el, text) {
  el.title = text;
  el.setAttribute('aria-label', text);
}

export function reloj(text, night) {
  $('#reloj').textContent = text;
  $('#hora').setAttribute('aria-valuetext', text);
  $('#tiempo').setAttribute('aria-label', 'Cambiar hora, ' + text);
  icon($('#tiempo i'), night ? 'luna' : 'sol');
}

export function visor({ zoom, north, sound }) {
  const paneles = [$('#ajustes'), $('#tiempo'), $('#objetivo')];
  function abrir(boton) {
    for (const b of paneles) {
      b.setAttribute('aria-expanded', b === boton);
      document.getElementById(b.getAttribute('aria-controls')).hidden = b !== boton;
    }
    document.body.classList.toggle('abierto', boton === $('#ajustes') || boton === $('#objetivo'));
  }
  for (const b of paneles) b.onclick = () => abrir(b.getAttribute('aria-expanded') === 'true' ? null : b);
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.flotante,#tiempo,#ajustes,#objetivo')) abrir(null);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || $('dialog[open]')) return;
    const b = paneles.find(b => b.getAttribute('aria-expanded') === 'true');
    if (b) { abrir(null); b.focus(); }
    else if (document.body.classList.contains('limpio')) $('#plegar').click();
    else if (!$('#gestos').hidden) $('#acciones').click();
  });
  for (const btn of document.querySelectorAll('[data-h]')) btn.onclick = () => {
    $('#hora').value = btn.dataset.h;
    $('#hora').dispatchEvent(new Event('input'));
  };
  for (const btn of document.querySelectorAll('[data-v],[data-modo],[data-lugar],#captura,#techo,#campo,#play,#mapa')) btn.addEventListener('click', () => abrir(null));
  $('#norte').onclick = north;
  $('#acercar').onclick = () => zoom(.83);
  $('#alejar').onclick = () => zoom(1/.83);
  $('#sonido').onclick = () => {
    const on = sound();
    $('#sonido').setAttribute('aria-pressed', on);
    title($('#sonido'), on ? 'Silenciar' : 'Activar sonido');
    icon($('#sonido i'), on ? 'sonido' : 'silencio');
  };
  $('#plegar').onclick = () => {
    abrir(null);
    const oculto = document.body.classList.toggle('limpio');
    title($('#plegar'), oculto ? 'Mostrar controles' : 'Ocultar controles');
    icon($('#plegar i'), oculto ? 'oculto' : 'ver');
    $('#plegar').setAttribute('aria-expanded', !oculto);
  };
  const full = $('#pantalla');
  full.hidden = !document.fullscreenEnabled;
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { full.hidden = true; }
  };
  document.addEventListener('fullscreenchange', () => {
    const on = !!document.fullscreenElement;
    full.setAttribute('aria-pressed', on);
    title(full, on ? 'Salir de pantalla completa' : 'Pantalla completa');
    icon(full.firstElementChild, on ? 'reducir' : 'ampliar');
  });
}
