# Changelog

Todas las novedades notables de **Mi Cocina**. El formato sigue
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa
[Versionado Semántico](https://semver.org/lang/es/).

## [1.2.0] — 2026-12-26

### 🐛 Correcciones importantes
- **Las recetas con ingredientes no se guardaban.** Cualquier receta con al menos un ingrediente
  fallaba al guardar (`DataCloneError`: IndexedDB no admite los objetos reactivos de Vue) y el
  formulario se quedaba abierto sin avisar. Ahora todo lo que se escribe en la base pasa antes por
  una copia plana, en un solo lugar (`src/db/index.js`).
- **Fechas corridas un día.** La app usaba el día UTC: en Colombia, lo registrado después de las
  7 p. m. caía en el día siguiente, y un vencimiento del 18 se mostraba como «17». Todas las fechas
  son ahora días locales (`src/lib/dates.js`). Al actualizar, las comidas ya guardadas se corrigen
  una sola vez (y los menús semanales, que al este de Greenwich quedaban un día antes). Una copia
  hecha con la v1.1 recibe la misma corrección al restaurarla.
- **Android: el escáner no podía abrir la cámara** (faltaba el permiso `CAMERA` en el manifiesto).
- **Android: «Exportar copia» no generaba ningún archivo** aunque avisaba que sí. Ahora usa la hoja
  de compartir del sistema.
- **Android: el botón atrás cerraba la app** desde cualquier pantalla, incluso con un formulario a
  medio llenar. Ahora cierra lo que esté encima, vuelve a *Hoy* y recién ahí minimiza.
- **Importar una copia podía pisar datos:** «combinar» sobrescribía registros que coincidían por
  id. Ahora empareja por nombre, nunca sobrescribe y se puede repetir sin duplicar. Además se puede
  cancelar (antes solo había «reemplazar» o «combinar»).
- **Lista de compras:** arrastrar sobre un ítem no hacía scroll.
- **Métricas → Mes** promediaba totales semanales como si fueran diarios («9650 kcal/día»).
- **Modo oscuro:** los contadores de los filtros eran invisibles (blanco sobre claro).
- Al cocinar, la despensa ya no marca todo como «acabando» por defecto: nada cambia salvo lo que indiques.
- La coincidencia de ingredientes ignora acentos y plurales y ya no confunde «sal» con «salsa»
  ni «leche» con «dulce de leche».
- Se quitó el borrado silencioso de comidas con más de 180 días.
- Los filtros «Por vencer» distinguen vencido / vence hoy / vence pronto, e incluyen la unidad abierta.

### ✨ Nuevo
- **Pantalla Hoy:** qué usar primero, el menú del día, qué podés cocinar con lo que tenés (priorizando
  lo que está por vencer), pendientes de compra y calorías. Reemplaza al menú «Más».
- **Primer uso en un minuto:** marcá los productos básicos que ya tenés y sumá 8 recetas de ejemplo.
- **Despensa:** acciones rápidas al tocar un producto (estado en un toque, *abrir una*, *se terminó*,
  contador de selladas), escáner para buscar un producto, atajos de fecha y aviso de duplicados.
- **Compras:** alta rápida escribiendo, sugerencias desde la despensa, cantidad o nota por ítem,
  compartir la lista y **«Guardar la compra en la despensa»** (repone productos y crea los nuevos,
  con su vencimiento).
- **Recetas:** modo cocina paso a paso (pantalla siempre encendida, temporizadores detectados en el
  texto, checklist de ingredientes), porciones ajustables, pegar una receta desde texto, compartir,
  calificar desde la ficha y aviso antes de descartar cambios.
- **Menú semanal:** una tarjeta por día, recetas enlazadas, **lista de compras de la semana** con lo
  que falta, repetir la semana anterior y compartir.
- **Nutrición:** cualquier día (no solo hoy), editar comidas, registrar con un toque lo planificado y
  lo habitual, y cambiar la meta desde ahí. Métricas de 7 y 30 días con racha y vista en tabla.
- **Deshacer** al eliminar productos, recetas, comidas e ítems, en lugar de borrar sin vuelta atrás.
- Avisos de vencimiento también el mismo día y para la unidad abierta; el permiso se pide al cargar
  la primera fecha, no al abrir la app. Ícono propio en las notificaciones.
- Fotos también en la versión web.

### ♿ Accesibilidad
- Áreas de toque más grandes, foco visible con teclado, etiquetas en todos los botones de ícono,
  campos asociados a sus etiquetas y el gráfico ya no depende solo del color (verde/rojo).

### 🔧 Mantenimiento
- 77 tests unitarios de la lógica (`npm test`, sin dependencias nuevas) y CI que los corre.
- Dependencias al día con los avisos de seguridad que tenían corrección compatible.
- Plugins oficiales de Capacitor: `app`, `share`, `filesystem`; y `keep-awake` de la comunidad.
- El build usa rutas relativas: funciona en una subcarpeta (GitHub Pages) y en el WebView.
- `docs/PUBLICAR.md` (guía para Play Store), política de privacidad y capturas reales en `docs/store/`.

## [1.1.0] — 2026-06-11

### ✨ Nuevo
- **Copia de seguridad** completa: exportar e importar todos los datos como JSON
  (modos *combinar* y *reemplazar*), desde Perfiles.
- **Foto del resultado** en las recetas, con la misma compresión a ≈ 20 KB de la despensa.
- **Registrar comida desde una receta**: un toque lleva las calorías a Nutrición.
- Rediseño visual completo ("design system v2"): paleta verde más rica, profundidad y
  sombras suaves, encabezado con logo, navegación translúcida, botón flotante y micro-interacciones.

### 🎨 Marca
- Ícono propio de **Mi Cocina** en el lanzador, ícono adaptativo, redondo y splash de Android,
  reemplazando el ícono por defecto de Capacitor.
- Íconos PWA `192/512` + **maskable** y `apple-touch-icon`; íconos generados desde `public/icon.svg`.

### 🐛 Correcciones
- Umbral "acabando" de productos multi-unidad: el valor vacío ahora vale 1 (antes 0).
- `--accent-text` se autorreferenciaba y rompía el texto de los chips ámbar en modo claro.
- Guarda contra una posible doble escritura del planificador al editar dos celdas muy rápido.

### ♿ Accesibilidad
- `aria-label` en botones de solo ícono (FAB, búsqueda, navegación, impresión, editar/eliminar).
- Ícono de impresora real en el planificador y `lang: es` en el manifiesto PWA.

### 🔧 Mantenimiento
- Vue actualizado a 3.5.37; 0 vulnerabilidades en dependencias de producción.
- README profesional con capturas claro/oscuro; este CHANGELOG.

## [1.0.0] — 2026-06

### ✨ Primer lanzamiento
- App offline-first con 7 módulos: Despensa, Compras, Recetario, Nutrición, Métricas,
  Planificador y Perfiles.
- Vue 3 + Vite 8 + Capacitor 8, Dexie/IndexedDB, escaneo de código de barras,
  notificaciones locales, hápticos, cámara y modo oscuro.

[1.2.0]: https://github.com/johnvergel-dev/App-cocina/releases/tag/v1.2.0
[1.1.0]: https://github.com/johnvergel-dev/App-cocina/releases/tag/v1.1.0
[1.0.0]: https://github.com/johnvergel-dev/App-cocina/releases/tag/v1.0.0
