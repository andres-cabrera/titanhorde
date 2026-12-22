# Titan Horde en Android

Se comparó la versión web de la app con el commit `bb352a0c721e6f1347ce8db9dacefb7c04e088a8`. Las pruebas se ejecutan en local y no requieren una cuenta ni envían telemetría. El cambio se preparó sobre 0.39.9 alpha.

## Cambios de producción candidatos

- En pantallas táctiles, el planificador conserva el tiempo sobrante de cada refresco. Si la pantalla funciona a 90 Hz y hay suficiente tiempo para dibujar, alterna uno y dos refrescos por cuadro para aproximar 60 FPS. A 120 Hz usa dos. Después de una pausa larga vuelve a tomar como referencia la hora actual. El modo de 30 FPS y la recuperación automática se mantienen.
- La navegación reutiliza columnas de la grilla, los rayos puntúan cada pareja de objetivos una sola vez y el modo automático consulta los enemigos cercanos y el jefe en la misma pasada.
- El dibujo reutiliza la posición del enemigo entre la sombra, el cuerpo y la barra. Se mantiene el orden entre enemigos, jefes y efectos. El piso opaco evita pintar dos veces el fondo. Se reutilizan las imágenes de comida y equipo.
- En pantallas bajas, las estadísticas pasan a la franja de consejos. Al girar el dispositivo se suelta el joystick y se recalcula la posición de los controles. El texto explicativo de la demo compacta se pliega a los nueve segundos.
- En mapas continuos con vista táctil horizontal, la escala normal baja como máximo un 20 % y conserva la distancia de aparición. La invasión de la demo automática tiene un segundo encuadre, solo visual. Se abre durante los últimos 1,25 segundos del aviso y vuelve después de la animación de derrota. El paladín sigue centrado. La cámara de escritorio y la vista vertical conservan su escala.

## Medición en Chromium

Se usaron Node 24.24, Chromium 158.0.8127.0 sin aceleración física y Playwright. Las pruebas usan entrada táctil simulada, DPR 2 o 3, lienzo real y la ruta de Android. La ralentización de CPU es relativa al equipo de prueba. La [emulación de Chrome](https://developer.chrome.com/docs/devtools/device-mode) no reproduce la GPU, el calor, el consumo ni la composición de pantalla de un teléfono.

| Escena | Pantalla CSS | CPU | FPS base | FPS candidato | Paso JS base → candidato |
| --- | --- | --- | ---: | ---: | ---: |
| Praderas · 32 | 360 × 800 | 4× | 57,0 | 60,0 | 3,26 → 2,68 ms |
| Praderas · 87 | 800 × 360 | 4× | 53,8 | 60,0 | 5,75 → 4,12 ms |
| Retro · 110 | 800 × 360 | 4× | 19,5 | 24,1 | 12,11 → 10,37 ms |
| Portada · 110 | 800 × 360 | 4× | 19,2 | 23,7 | 11,43 → 10,23 ms |
| Portada · 110 | 412 × 915 | 1× | 59,4 | 60,0 | 2,37 → 1,91 ms |
| Invasión · 110 y 5 titanes | 915 × 412 | 4× | 14,2 | 17,6 | 15,53 → 13,79 ms |
| Invasión · efectos reducidos | 915 × 412 | 4× | 14,6 | 18,6 | 15,22 → 12,96 ms |
| Estrés · 180 con vida aumentada | 640 × 360 | 6× | 16,9 | 21,4 | 18,14 → 15,98 ms |

Cada fila resume tres ejecuciones por versión. Se alternó el orden de las versiones, con 36 cuadros de calentamiento y 96 medidos en cada ejecución. Los FPS son la mediana de las tres tasas observadas con `requestAnimationFrame`. El paso JS es el promedio de tiempo de `gameStep`, incluida la emisión de órdenes de dibujo. El tiempo de simulación avanza en pasos de 1/60 de segundo y la calidad se fija durante la comparación. Los recuentos de enemigos son iniciales. La invasión introduce los cinco titanes juntos para forzar la carga máxima. La escena de 180 enemigos supera la población normal de la demo.

En los 24 pares coincidieron las bajas, la vida final, la cantidad media de entidades, el estado final del generador aleatorio de combate y el factor de aparición. Se usaron generadores separados para efectos y simulación dentro del banco de pruebas. El modo de reloj real deja que la actividad y la calidad varíen. En ese modo los resultados de combate pueden divergir entre corridas.

## Cómo repetir las pruebas

Usar una copia local del repositorio y una segunda carpeta con la base de comparación. Playwright se instala solo para la prueba de navegador. La suite habitual sigue funcionando con las dependencias del proyecto.

```sh
npm ci
npm test
git worktree add --detach ../titanhorde-base bb352a0c721e6f1347ce8db9dacefb7c04e088a8
export BASE=../titanhorde-base
export OUT="$(mktemp -d)"
node scripts/android-compare.cjs "$BASE" . --bench
node scripts/android-geometry.cjs "$BASE" .
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node scripts/android-canvas.cjs "$BASE/public/titan-horde.js" public/titan-horde.js public
node scripts/android-sprites.cjs "$BASE/public/titan-horde.js" public/titan-horde.js public
node scripts/android-ui.cjs
REPS=3 FRAMES=96 node scripts/android-fps.cjs
LIVE=1 REPS=1 FRAMES=260 ONLY=1,3,4,5 node scripts/android-fps.cjs
```

Para usar otro Chromium, definir `CHROMIUM_PATH` con su ruta. Ejecutar las mediciones de tiempo en serie y con la máquina libre. Los JSON en `OUT` incluyen tiempos por cuadro y geometría. `d` contiene intervalos entre cuadros y `cpu` guarda la duración de cada paso, en milisegundos. En `levels` figuran los cuadros en cada uno de los cuatro niveles de calidad. Las capturas de geometría se hacen con el reloj detenido y el contador oculto. La medición de solapamientos sí incluye el contador activo.

## Verificación pendiente en teléfono

La [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity) usa el navegador instalado. Verificar la compilación de prueba en un Android físico a 60 y 120 Hz, incluyendo el cambio de orientación. Probar Praderas y las rutas `/?app=android&demo=retro&fps=1` y `/?app=android&demo=portada&fps=1`. Registrar cuadros lentos y el nivel de calidad en la primera invasión y al cabo de 15 minutos. Comprobar los márgenes del recorte de cámara, la barra de navegación del sistema, la respuesta de dos dedos y la temperatura. En el ensayo de CPU 4× las invasiones aún bajaron de 30 FPS.
