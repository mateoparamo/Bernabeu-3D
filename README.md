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

- **Aérea** permite girar y acercar la cámara. La brújula vuelve a orientar la vista hacia el norte geográfico.
- **Calle** sitúa al personaje en la explanada de la Castellana.
- **Grada** te lleva a pie a la grada baja. **Pasillos** abre un esquema de las escaleras del modelo. Elige un nivel y toca una línea o usa las flechas. Pulsa **Ir al pasillo** para aparecer allí, subir, bajar y sentarte. Los saltos entre sectores son cambios de posición virtuales.
- **Visitar el túnel de acceso** inicia el recorrido ante los tornos del acceso simulado. Avanza hasta la grada y gira a la izquierda o derecha al final de la rampa para encontrar los escalones.
- **Jugar** te permite controlar al equipo de blanco. El videomarcador muestra la posición de los jugadores y el balón de la simulación.
- En el **reloj** puedes elegir fecha y hora o pulsar **Ahora** para usar las de Madrid en ese instante. Pulsa **Alba** u **Ocaso** para ver el sol junto al horizonte. La opción **Pavimento mojado** simula otra condición de la superficie y se puede activar a cualquier hora. El botón de **ajustes** controla la cubierta, las bandejas de césped y el personaje.

## Cámara y acciones

Pulsa el icono de cámara junto al reloj. La opción **Con personaje** muestra a tu avatar. En **Primera persona** recorres los mismos caminos a la altura de los ojos, con el cuerpo, los accesorios y su sombra ocultos. La elección se conserva al cambiar de pasillo o entrar en el túnel durante la visita.

En **Cámara → Fachadas y entorno** puedes saltar a la Castellana, Sagrados Corazones o cualquiera de las dos esquinas de Rafael Salgado. Esos cuatro lugares son los que señala la [página del estadio del Real Madrid](https://www.realmadrid.com/es-ES/santiago-bernabeu). Dos vistas adicionales muestran la parada de autobús 44 en la Castellana y la Torre Europa. Las alturas de cámara y los encuadres son propios del visor. Puedes moverte, hacer fotos y volver a tu posición anterior sin perder tu butaca.

En **Cámara libre** vuelas por la maqueta sin desplazar a tu personaje. **Sobre el césped** sitúa la cámara dentro del estadio. **Seguir balón** orienta la vista hacia la pelota hasta que arrastres para mirar en otra dirección. Al volver recuperas la vista anterior o tu posición y asiento. El vuelo puede atravesar superficies y no representa un itinerario físico.

Puedes tomar una foto desde el menú de cámara o con el móvil del personaje en **Acciones**. **Descargar foto** guarda el encuadre en JPEG con la atribución del mapa. En la calle, mira a alguien cercano y pulsa **Saludar** para que te devuelva el saludo. En la grada, **Iniciar la ola** hace que el público se levante por sectores durante una vuelta.

## Controles

| Tecla | Acción |
| --- | --- |
| W A S D o flechas | Andar |
| Mayús | Correr |
| Arrastrar el ratón | Mirar |
| Rueda | Acercar o alejar |
| E | Usar: hablar, comprar, sentarse, saltar al campo, jugar |
| 1 a 7 | Saludar, aplaudir, animar, saltar y cantar, bailar, hacer foto, usar o guardar el móvil |
| 8, 9 y 0 | Reír, mirar alrededor, encogerse de hombros |
| O | Iniciar la ola en la grada |
| P | Hacer foto y abrir la vista previa |
| F | Entrar o salir de la cámara libre |
| W A S D, E y Q | En vuelo, desplazarse, subir y bajar. Mayús acelera |
| V | Primera o tercera persona |
| J / Espacio | Jugando: pasar o cambiar de jugador / tirar |

En el móvil aparecen una palanca táctil y botones. Para cambiar el punto de vista, arrastra sobre la imagen. Puedes ampliar la vista aérea y la cámara libre con dos dedos. Para subir o bajar mientras vuelas, mantén pulsadas las flechas de altura. Al caminar, abre **Acciones** y pulsa **Cambiar cámara** para alternar entre primera y tercera persona.

## Comprobar el recorrido

Con la escena cargada, esta prueba en la consola del navegador selecciona cada pasillo, sube y baja los escalones, comprueba la cámara, se sienta y vuelve a levantarse. Por último, recorre el túnel y regresa a la vista aérea.

```js
await import('./herramientas/prueba-recorrido.js').then(m => m.probar())
```

Para comprobar los tres modos, las seis vistas exteriores, los gestos por teclado y la vuelta a la butaca después del vuelo, ejecuta también la prueba de cámara.

```js
await import('./herramientas/prueba-camara.js').then(m => m.probarCamara())
```

Para comprobar los cambios de hora legales, los solsticios y el año bisiesto, ejecuta `node herramientas/prueba-sol.mjs`.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `index.html`, `visor.css`, `visor.js` | Interfaz, controles táctiles y accesibilidad |
| `camara.js` | Movimiento independiente, seguimiento del balón y fotografías |
| `sol.js`, `atmosfera.js` | Posición solar, nubes y entorno de los reflejos |
| `recorrido.js`, `pasillos.js` | Selector y geometría de los pasillos escalonados |
| `main.js` | Arranque, luces, cámara, entrada, sombras y bucle |
| `jugador.js`, `aficion.js`, `accesorios.js` | Tu personaje: movimiento, choques, zonas y acciones |
| `partido.js` | Los 22 futbolistas, la IA y la física del balón |
| `personas.js` | Esqueleto, animaciones y materiales de las personas |
| `multitud.js` | Público: cuerpos 3D cerca e imágenes planas lejos |
| `estadio.js`, `fachada.js`, `cubierta.js`, `cancha.js`, `interior.js`, `iluminacion.js` | Estadio: piel, gradas, cubierta, césped, marcador, túnel |
| `entorno.js`, `barrio.js`, `peatones.js` | Barrio: edificios, árboles, tráfico, puestos y gente |
| `locales.js` | Restaurantes, tiendas y puertas del estadio |
| `barrio/` | Imágenes de las fachadas: color, relieve, brillo y luz nocturna |
| `geo.js`, `planta.js` | Geometría y proyección del contorno del estadio |
| `sonido.js` | Sonido generado en el navegador |
| `gente/` | Modelos, texturas y animaciones de las personas |
| `zona.json`, `suelo.png` | Mapa del barrio, de OpenStreetMap |
| `calle-osm.js`, `paseo.js` | Árboles, mobiliario y paradas de transporte público |
| `coche.json` | Modelo de coche |
| `herramientas/` | Generación de datos y pruebas del visor |

## Fuentes y límites de la recreación

La maqueta **no sirve para localizar una entrada o una butaca real**. Los nombres de los niveles, el recuento de butacas y los 44 pasillos por cada uno de los cuatro niveles describen la geometría del proyecto. No se dispone de planos verificados de circulación entre plantas, ascensores, áreas VIP o corredores de servicio. No se han trazado recorridos por esas zonas.

| Elemento | Base y alcance |
| --- | --- |
| Planta del estadio | El visor usa los 84 vértices del [contorno de OpenStreetMap](https://www.openstreetmap.org/way/1507411898) y la orientación del [terreno de juego](https://www.openstreetmap.org/way/1446479375). El eje norte-sur del campo se desvía unos 4,21° del meridiano. El contorno en planta se suaviza para dar continuidad a los reflejos. |
| Barrio | El [recorte de OpenStreetMap](https://www.openstreetmap.org/#map=17/40.45306/-3.68835) aporta 1.485 volúmenes y 83 patios. Algunos edificios se componen de varias partes. Los acabados, ventanales y balcones son interpretaciones. El tráfico y la luz en las ventanas se simulan. Se usa el material y color del edificio cuando constan en los datos. |
| Transporte | En un radio de 250 m desde el centro del campo se representan diez paradas de autobús y se marcan dos accesos al metro de la Castellana, [pares](https://www.openstreetmap.org/node/1753722822) e [impares](https://www.openstreetmap.org/node/11837233994). El nombre, la referencia y la presencia de marquesina, banco o pavimento táctil proceden del mapa cuando constan. La orientación y el diseño de los elementos son aproximados. No se simulan los pasillos del metro. |
| Vegetación y mobiliario | `calle-osm.js` aporta 327 árboles, 104 bancos y 76 farolas en el recorte de 1.200 × 1.200 m. Se conservan las alineaciones cartografiadas, con separación estimada entre árboles. Se completan las zonas con pocos datos mediante el arbolado y mobiliario simulados del proyecto. |
| Torres | Máximos del conjunto de datos para [Torre Europa](https://www.openstreetmap.org/way/11089756), [Torre Picasso](https://www.openstreetmap.org/way/11089668) y [la antigua sede del BBVA](https://www.openstreetmap.org/way/11090048) de 121, 157 y 108 m respectivamente. |
| Accesos | La documentación original asocia la puerta 28 con Arzábal y la 54 con Plaza Mahou y Bernabéu Market. No acredita la posición exacta del resto de accesos. La numeración interna se mantiene para construir el modelo, pero se omiten los números sin respaldo en el visor. |
| Campo | Superficie de juego del proyecto de 105 × 68 m. Las áreas, el círculo central, los puntos de penalti y las porterías de 7,32 × 2,44 m de luz siguen la [Regla 1 de IFAB](https://www.theifab.com/laws/latest/the-field-of-play/). Los tonos del césped y las huellas son procedimentales. |
| Fachada y cubierta | El club describe las [bandas de acero](https://www.realmadrid.com/es-ES/noticias/futbol/primer-equipo/especiales/el-santiago-bernabeu-del-siglo-xxi), las [diez pirámides de la viga corona y las torres de la Castellana](https://www.realmadrid.com/es-ES/noticias/club/actualidad/toda-la-actualidad-del-santiago-bernabeu-del-siglo-xxi) y la [megacercha longitudinal de 144 m](https://www.realmadrid.com/es-ES/noticias/club/actualidad/el-santiago-bernabeu-del-siglo-xxi-el-espectacular-izado-de-la-primera-megacercha-longitudinal). Las alturas de fachada, el despiece de lamas, las secciones de los apoyos, el mecanismo móvil y los pliegues son aproximados. |
| Videomarcador | El club documenta [18 pantallas LED](https://www.realmadrid.com/es-ES/noticias/club/patrocinadores/daktronics-nuevo-patrocinador-oficial-del-real-madrid), con [6,5 m de altura en los laterales y esquinas, 11 m en fondos, 8° de inclinación y diez pantallas traseras](https://www.realmadrid.com/es-ES/noticias/club/actualidad/el-santiago-bernabeu-estrena-su-espectacular-videomarcador-360-21-04-2024). El tamaño y la ubicación exactos de las traseras y los gráficos son recreaciones. |
| Hora | Posición solar en Madrid (40,45306° N, 3,68835° O) calculada con las [ecuaciones solares de NOAA/Meeus](https://gml.noaa.gov/grad/solcalc/calcdetails.html) y la zona horaria `Europe/Madrid`. La salida y la puesta se calculan para un horizonte plano a −0,833°. La sombra de los edificios puede ocultar antes el sol. Las nubes, el pavimento mojado y la luz artificial son efectos simulados. No se consultan datos meteorológicos en directo. |
| Personas | Cuerpos y capturas de movimiento de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox). El parpadeo, las miradas, la respiración y el movimiento de las bufandas se calculan durante la visita. Los personajes son ficticios. El público lejano se representa con imágenes de esos mismos modelos. |

### Cómo verificar las alturas

Cada elemento de `zona.json` guarda en la posición 6 el identificador de OSM y el origen de su altura. Las fachadas y sus reflejos comparten la misma cota.

| Campo `source` | Volúmenes | Cálculo |
| --- | ---: | --- |
| `height` o `both` | 41 | Altura en metros que consta en OSM |
| `levels` | 390 | Número de plantas de OSM, con 4,2 m de bajo y 3,05 m por planta adicional en la maqueta |
| `scaled` | 39 | Altura proporcional al número de plantas de cada parte del edificio, a partir de la cota del edificio completo |
| `estimated` | 1.015 | Mediana de cinco volúmenes comparables del entorno, salvo dos accesos ferroviarios modelados con una planta |

Para regenerar los datos desde la raíz del proyecto, descarga el [XML de OSM](https://www.openstreetmap.org/api/0.6/map?bbox=-3.69785,40.44584,-3.67885,40.46028) como `madrid.osm`. El importador de edificios requiere Python 3 con GDAL/OGR y GEOS. Los tres scripts usan la misma proyección local. Los recuentos pueden cambiar con futuras ediciones de OpenStreetMap.

```bash
python3 herramientas/mapa/estadio.py madrid.osm
python3 herramientas/mapa/edificios.py madrid.osm
python3 herramientas/mapa/calle.py madrid.osm
```

## Licencias

Lee [LICENCIAS.md](LICENCIAS.md) antes de publicarlo.
