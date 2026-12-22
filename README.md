# El Bernabéu a pie de calle

Recreación 3D no oficial del estadio Santiago Bernabéu y su barrio, hecha con Three.js. La visita comienza sobre el estadio. Puedes bajar a la calle, recorrer el túnel de la maqueta, caminar por las gradas, elegir una butaca y jugar un partido.

## Arrancar

No hay que compilar nada, pero sí servirlo por HTTP (abrir `index.html` con doble clic no funciona):

```bash
npx serve .
# o bien
python3 -m http.server 8000
```

## Publicar en GitHub Pages

[Ver Bernabéu 3D](https://mateoparamo.github.io/Bernabeu-3D/). En **Settings → Pages**, elige **Deploy from a branch**, la rama `main` y la carpeta `/ (root)`. El archivo `.nojekyll` permite servir los archivos estáticos directamente. Comprueba el resultado de cada despliegue en [Actions](https://github.com/mateoparamo/Bernabeu-3D/actions). La web carga Three.js desde jsDelivr y necesita WebGL 2.

Para desplegarlo en Vercel, importa el repositorio, elige "Other" como framework y deja vacío el comando de compilación.

## Recorrido

- **Aérea** permite girar y acercar la cámara. La brújula vuelve a orientar la vista hacia el norte del modelo.
- **Calle** sitúa al personaje en la explanada de la Castellana.
- **Grada** te lleva a pie a la grada baja. **Pasillos** abre un esquema de las escaleras del modelo. Elige un nivel y toca una línea o usa las flechas. Pulsa **Ir al pasillo** para aparecer allí, subir, bajar y sentarte. Los saltos entre sectores son cambios de posición virtuales.
- **Visitar el túnel de acceso** inicia el recorrido ante los tornos del acceso simulado. Avanza hasta la grada y gira a la izquierda o derecha al final de la rampa para encontrar los escalones.
- **Jugar** te permite controlar al equipo de blanco. El videomarcador muestra la posición de los jugadores y el balón de la simulación.
- El **reloj** cambia la hora de la escena. El botón de **ajustes** controla la cubierta, las bandejas de césped y el personaje.

## Controles

| Tecla | Acción |
| --- | --- |
| W A S D o flechas | Andar |
| Mayús | Correr |
| Arrastrar el ratón | Mirar |
| Rueda | Acercar o alejar |
| E | Usar: hablar, comprar, sentarse, saltar al campo, jugar |
| 1 a 7 | Gestos: saludar, aplaudir, animar, saltar, bailar, foto, móvil |
| V | Primera o tercera persona |
| J / Espacio | Jugando: pasar o cambiar de jugador / tirar |

En el móvil aparecen una palanca táctil y botones. Para cambiar el punto de vista, arrastra sobre la imagen. Puedes ampliar la vista aérea con dos dedos. Al caminar, abre **Acciones** y pulsa **Cambiar cámara** para alternar entre primera y tercera persona.

## Comprobar el recorrido

Con la escena cargada, esta prueba en la consola del navegador selecciona cada pasillo, sube y baja los escalones, comprueba la cámara, se sienta y vuelve a levantarse. Por último, recorre el túnel y regresa a la vista aérea.

```js
await import('./herramientas/prueba-recorrido.js').then(m => m.probar())
```

## Archivos

| Archivo | Contenido |
| --- | --- |
| `index.html`, `visor.css`, `visor.js` | Interfaz, controles táctiles y accesibilidad |
| `atmosfera.js` | Posición solar, nubes y entorno de los reflejos |
| `recorrido.js`, `pasillos.js` | Selector y geometría de los pasillos escalonados |
| `main.js` | Arranque, luces, cámara, entrada, sombras y bucle |
| `jugador.js`, `aficion.js` | Tu personaje: movimiento, choques, zonas y acciones |
| `partido.js` | Los 22 futbolistas, la IA y la física del balón |
| `personas.js` | Esqueleto, animaciones y materiales de las personas |
| `multitud.js` | Público: cuerpos 3D cerca e imágenes planas lejos |
| `estadio.js`, `fachada.js`, `cubierta.js`, `cancha.js` | Estadio: piel, gradas, cubierta, césped, marcador, túnel |
| `entorno.js`, `barrio.js`, `peatones.js` | Barrio: edificios, árboles, tráfico, puestos y gente |
| `locales.js` | Restaurantes, tiendas y puertas del estadio |
| `barrio/` | Imágenes de las fachadas: color, relieve, brillo y luz nocturna |
| `geo.js` | Medidas y utilidades de geometría |
| `sonido.js` | Sonido generado en el navegador |
| `gente/` | Modelos, texturas y animaciones de las personas |
| `zona.json`, `suelo.png` | Mapa del barrio, de OpenStreetMap |
| `coche.json` | Modelo de coche |
| `herramientas/` | Scripts de Python con los que se generaron los datos |

## Fuentes y límites de la recreación

La maqueta **no sirve para localizar una entrada o una butaca real**. Los nombres de los niveles, el recuento de butacas y los 44 pasillos por cada uno de los cuatro niveles describen la geometría del proyecto. No se dispone de planos verificados de circulación entre plantas, ascensores, áreas VIP o corredores de servicio. No se han trazado recorridos por esas zonas.

| Elemento | Base y alcance |
| --- | --- |
| Barrio | [OpenStreetMap](https://www.openstreetmap.org/#map=17/40.45306/-3.68835), datos locales en `zona.json`, `suelo.png` y `herramientas/mapa/locales.json`. Hay 612 huellas simplificadas con sus patios. Las alturas, las fachadas, las posiciones de los árboles, el tráfico y el mobiliario son estimaciones o simulaciones. |
| Accesos | La documentación original asocia la puerta 28 con Arzábal y la 54 con Plaza Mahou y Bernabéu Market. No acredita la posición exacta del resto de accesos. La numeración interna se mantiene para construir el modelo, pero se omiten los números sin respaldo en el visor. |
| Campo | Superficie de juego del proyecto de 105 × 68 m. Las áreas, el círculo central, los puntos de penalti y las porterías de 7,32 × 2,44 m de luz siguen la [Regla 1 de IFAB](https://www.theifab.com/laws/latest/the-field-of-play/). Los tonos del césped y las huellas son procedimentales. |
| Fachada y cubierta | Contorno, secciones y abertura de la maqueta en `geo.js`. Las juntas, la forma de plegado, las cotas de los mecanismos y el acabado de los palcos visibles son interpretaciones gráficas. |
| Hora | Día de referencia en el equinoccio de marzo, en Madrid (40,45306° N, 3,68835° O). Hora CET, declinación solar aproximada de 0° y corrección de la ecuación del tiempo de −7,5 min. La atmósfera y la iluminación artificial son simuladas. |
| Personas | Cuerpos y capturas de movimiento de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox). Las personas, las equipaciones, la animación del público, los diálogos y el partido son ficticios. |

## Licencias

Lee [LICENCIAS.md](LICENCIAS.md) antes de publicarlo.
