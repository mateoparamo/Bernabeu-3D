# Guía para agentes de programación

- Web estática sin compilación ni dependencias instaladas. Three.js 0.186.1 llega por `importmap` desde jsDelivr.
- Unidades en metros, Y hacia arriba. El eje X va de norte (-) a sur (+) y la Castellana (oeste) queda en +Z. Una persona con giro 0 mira hacia -Z.
- Medidas del estadio en `geo.js`: `rad(t)` es el radio exterior, `lower`/`upper` son puntos de la piel y `TIERS` define las gradas.
- Modos de cámara en `main.js`: `orbit` (aérea), `look` (asiento elegido), `pie` (personaje) y `juego` (partido).
- Zonas del personaje en `jugador.js`: `calle`, `tunel`, `grada`, `campo`. Cada una tiene su suelo (`suelo`) y sus choques (`libre`).
- Locales y puertas: se editan en las listas `CALLE`, `ESTADIO` y `PUERTAS` de `locales.js`. Cada local de calle se apoya solo en la fachada más cercana a su posición.
- Sombras: la luz 0 es el sol y solo se recalcula al cambiar la hora o la cubierta. La luz 1 sigue al personaje y solo dibuja mallas con `userData.vivo`. `main.js` modifica `lights_fragment_begin` para combinarlas.
- Depuración: `window.__app` expone la escena. Con `window.__manual = 1` antes de cargar no arranca el bucle: usa `__app.sim(n)` para avanzar la lógica sin dibujar y `__app.frame(performance.now(), 1/60)` para dibujar un fotograma.
- No añadas el escudo ni los logotipos del club, ni caras de jugadores reales: son marcas y derechos de imagen de terceros. Mantén visible la atribución a OpenStreetMap.
