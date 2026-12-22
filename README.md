# El Bernabéu a pie de calle

Recreación 3D no oficial del estadio Santiago Bernabéu y su barrio, hecha con Three.js. Paseas con tu personaje por la calle, entras por la puerta 24, te sientas en la grada o juegas el partido.

## Arrancar

No hay que compilar nada, pero sí servirlo por HTTP (abrir `index.html` con doble clic no funciona):

```bash
npx serve .
# o bien
python3 -m http.server 8000
```

Para desplegarlo en Vercel: importa el repositorio, elige "Other" como framework y deja vacío el comando de compilación.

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

En el móvil aparece una palanca táctil y botones.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `index.html` | Página, estilos y controles |
| `main.js` | Arranque, luces, cámara, entrada, sombras y bucle |
| `jugador.js` | Tu personaje: movimiento, choques, zonas y acciones |
| `partido.js` | Los 22 futbolistas, la IA y la física del balón |
| `personas.js` | Esqueleto, animaciones y materiales de las personas |
| `multitud.js` | Público: cuerpos 3D cerca e imágenes planas lejos |
| `estadio.js` | Estadio: piel, gradas, cubierta, césped, marcador, túnel |
| `entorno.js` | Barrio: edificios, árboles, tráfico, puestos y gente |
| `locales.js` | Restaurantes, tiendas y puertas del estadio |
| `barrio/` | Imágenes de las fachadas: color, relieve, brillo y luz nocturna |
| `geo.js` | Medidas y utilidades de geometría |
| `sonido.js` | Sonido generado en el navegador |
| `gente/` | Modelos, texturas y animaciones de las personas |
| `zona.json`, `suelo.png` | Mapa del barrio, de OpenStreetMap |
| `coche.json` | Modelo de coche |
| `herramientas/` | Scripts de Python con los que se generaron los datos |

## Qué es real y qué es estimado

- Reales, de OpenStreetMap: calles, plantas de los edificios, y nombre y posición de los locales de la zona (consulta de diciembre de 2026).
- Confirmadas en fuentes oficiales: la puerta 28 para Arzábal y la 54 para Plaza Mahou y Bernabéu Market.
- Estimados: alturas y fachadas de los edificios, interiores, terrazas, colores de los rótulos y el resto de la numeración de puertas.

## Licencias

Lee [LICENCIAS.md](LICENCIAS.md) antes de publicarlo.
