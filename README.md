<div align="center">

<img src="public/icon.svg" width="108" alt="Mi Cocina" />

# Mi Cocina

### Tu despensa, recetas y nutrición — **100 % en tu teléfono**, sin nube ni cuentas

[![CI](https://github.com/johnvergel-dev/App-cocina/actions/workflows/ci.yml/badge.svg)](https://github.com/johnvergel-dev/App-cocina/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/johnvergel-dev/App-cocina?color=16a34a&label=release&sort=semver)](https://github.com/johnvergel-dev/App-cocina/releases/latest)
[![Vue 3](https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white)](https://vuejs.org)
[![Capacitor 8](https://img.shields.io/badge/Capacitor-8-119EFF?logo=capacitor&logoColor=white)](https://capacitorjs.com)
[![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![Android](https://img.shields.io/badge/Android-APK-3DDC84?logo=android&logoColor=white)](https://github.com/johnvergel-dev/App-cocina/releases/latest)
[![License: MIT](https://img.shields.io/github/license/johnvergel-dev/App-cocina?color=yellow)](LICENSE)

<br/>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png" />
  <img src="docs/screenshot-light.png" alt="Pantallas Hoy, receta y Nutrición de Mi Cocina" width="100%" />
</picture>

</div>

---

> **🌐 English** · _Español abajo ↓_
>
> **Mi Cocina** is an offline-first mobile app & PWA to manage your pantry, recipes, shopping
> list and daily nutrition — no account, no subscription, no servers. Everything stays on your
> device via IndexedDB. Built with **Vue 3 · Vite · Capacitor 8**; installs as a native
> **Android APK** or as a **PWA** from any browser.
>
> [⬇️ Download APK](https://github.com/johnvergel-dev/App-cocina/releases/latest) · [✨ Features](#-funcionalidades) · [🛠 Stack](#-stack)

---

> **Offline-first · Sin cuenta · Sin suscripción · Sin servidores · Costo \$0**

**Mi Cocina** gestiona tu despensa, lista de compras, recetario y nutrición diaria
funcionando **completamente sin conexión**. No hay backend, ni Firebase, ni APIs externas:
todos tus datos viven en tu propio dispositivo usando IndexedDB. Se instala como **APK
nativo en Android** (Capacitor) y como **PWA** desde cualquier navegador.

---

## ⬇️ Descargar

| Plataforma | Cómo |
|-----------|------|
| **Android** | Descarga el `MiCocina.apk` desde la **[última release](https://github.com/johnvergel-dev/App-cocina/releases/latest)** e instálalo (permite "orígenes desconocidos"). |
| **PWA / Navegador** | Abre la app publicada y usa **"Agregar a la pantalla de inicio"**. Funciona offline tras la primera carga. |

---

## ✨ Funcionalidades

### 🏠 Hoy
La pantalla que une todo: **qué usar primero** (lo que vence), el **menú del día**, **qué podés
cocinar** con lo que hay en la despensa, cuánto falta comprar y las calorías de hoy. En el primer
uso, cargá lo básico de tu despensa y 8 recetas de ejemplo en un minuto.

### 🥫 Despensa
Productos con cantidad, unidad, foto y vencimiento. Modos **suelto/granel** y **multi-unidad**
(paquetes sellados + unidad abierta). Tocá un producto y cambiá su estado, *abrí una* o marcá
*se terminó* sin entrar al formulario. Filtro **Por vencer** (vencido · hoy · pronto), escaneo de
**código de barras** (BarcodeDetector nativo + ZXing de respaldo, o escribiendo el código) y avisos
3 días antes y el mismo día — también para la unidad abierta.

### 🛒 Compras
Se llena sola: lo que marcás como *se acabó* aparece en la lista. Alta rápida escribiendo,
sugerencias desde la despensa, **deslizar para borrar** con deshacer, compartir la lista y
**«Guardar la compra en la despensa»**: lo comprado vuelve a estar disponible, con su vencimiento.

### 📖 Recetario
Fichas con ingredientes, pasos, etiquetas, dificultad, tiempo, calorías y **foto del resultado**.
Ciclo de vida *por probar → aprobada / descartada* con estrellas. **Cocina con lo que tengo** ordena
las recetas según tu despensa y te dice qué falta. **Modo cocina paso a paso** con pantalla siempre
encendida y temporizadores que salen del texto («hervir 10 minutos»). Porciones ajustables, pegar
una receta desde un texto, compartirla y registrar lo cocinado como comida con un toque.

### 📅 Menú semanal
Desayuno, almuerzo y cena de cada día, con recetas enlazadas. Un toque arma **la lista de compras
de la semana** con lo que falta en la despensa. Repetir la semana anterior, compartir e imprimir.

### 🥗 Nutrición & 📊 Métricas
Registro de comidas de cualquier día con un **anillo de progreso** y meta diaria. Registrá con un
toque lo planificado y lo que comés seguido. Gráfico de 7 o 30 días con banda de meta, promedio
por día, días en meta y racha.

### 👤 Perfiles · 💾 Copia de seguridad · 🌗 Modo oscuro
Varios **perfiles** locales independientes (por ejemplo, otra casa). Guardá **toda** tu información
en un archivo y restaurala después: *sumar* (no pisa nada y no duplica) o *reemplazar*. Todo lo que
se borra se puede **deshacer**. Tema claro/oscuro que respeta la preferencia del sistema.

---

## 🔒 Privacidad por diseño

Mi Cocina **no tiene servidores**. No se crea ninguna cuenta, no se envía telemetría y la app no
manda tus datos a ningún lado. La única forma de moverlos es la copia de seguridad que tú controlas.
El permiso de internet en Android solo existe por requisito del WebView; la cámara se usa para
escanear códigos y tomar las fotos que elijas. (Si tienes activada la copia de seguridad de Android
en tu cuenta de Google, el sistema puede incluir los datos de la app en esa copia cifrada.)
Política completa: [`public/privacidad.html`](public/privacidad.html).

---

## 🛠 Stack

| Capa | Tecnología |
|------|-----------|
| UI | Vue 3 · Composition API · `<script setup>` |
| Build | Vite 8 (Rolldown) + `vite-plugin-pwa` (Workbox) |
| Móvil | Capacitor 8 — Android nativo |
| Datos | Dexie.js 4 sobre IndexedDB |
| Estado / Rutas | Pinia 3 · Vue Router 4 (hash) |
| Escaneo | BarcodeDetector API + `@zxing/library` |
| Nativo | Cámara, Hápticos, Notificaciones locales, Status bar, App (botón atrás), Compartir, Archivos, Pantalla encendida |
| Tests | `node:test` sobre la lógica pura (`src/lib`) — sin dependencias extra |

**Sin backend. Sin Firebase. Sin APIs externas. Costo mensual: \$0.**

---

## 🚀 Desarrollo

```bash
# Requisitos: Node.js ≥ 18 (Android Studio solo para el APK)
cd cocina-app
npm install
npm run dev          # http://localhost:5173
```

```bash
npm test             # tests de la lógica (fechas, coincidencia de ingredientes, despensa, copias…)
npm run build        # PWA estática → dist/
npm run build:android# build + sincroniza el proyecto Android
npm run apk          # genera android/app/build/outputs/apk/debug/MiCocina.apk
```

> ¿Vas a publicarla? **[docs/PUBLICAR.md](docs/PUBLICAR.md)** tiene la lista de pruebas en el
> teléfono, la firma del paquete, los textos de la ficha y los formularios de Play Console.

> Los íconos (launcher, adaptativo, splash y PWA) se generan desde `public/icon.svg`
> con `node scripts/gen-icons.mjs` + `npx capacitor-assets generate --android`.
> El build de Android por CLI requiere JDK 17+ (p. ej. el JBR de Android Studio).

---

## 📁 Estructura

```
cocina-app/
├── src/
│   ├── lib/          # lógica pura y testeada: fechas, coincidencia de nombres, despensa, recetas, nutrición, copias
│   ├── services/     # escrituras con efectos: despensa ↔ lista de compras ↔ avisos
│   ├── composables/  # useRouteState (hojas = historial), useNotifications, useShare, useBackup, useTimers, useTheme…
│   ├── components/   # SheetModal, RecipeDetail, RecipeForm, CookMode, BarcodeScanner, PhotoField, BottomNav…
│   ├── views/        # Hoy, Despensa, Compras, Recetario, Planificador, Nutrición, Métricas, Perfiles
│   ├── data/         # productos básicos y recetas de ejemplo del primer uso
│   ├── db/           # esquema Dexie (IndexedDB) y migraciones
│   ├── stores/       # Pinia — profileStore
│   ├── App.vue · main.js · style.css
├── tests/            # node:test
├── docs/             # PUBLICAR.md, capturas del README y de la tienda (docs/store/)
├── assets/           # fuentes de íconos para @capacitor/assets
├── scripts/          # gen-icons.mjs
├── android/          # proyecto nativo (Capacitor)
└── public/           # íconos PWA, favicon y política de privacidad
```

---

## 🗺 Roadmap

- [x] Copia de seguridad / restauración (JSON)
- [x] Foto del resultado en recetas
- [x] Registrar receta cocinada como comida
- [x] Ícono y splash de marca propios
- [x] Pantalla Hoy, modo cocina con temporizadores y menú semanal → lista de compras
- [x] Compartir recetas, lista y menú como texto
- [ ] Categorías / pasillos en la lista de compras
- [ ] Macros (proteínas, carbohidratos, grasas) además de calorías
- [ ] Compartir recetas como imagen o PDF
- [ ] Widget de Android en pantalla de inicio
- [ ] Otros idiomas (español neutro, inglés, portugués)
- [ ] Soporte iOS (requiere Mac + Xcode)

---

## 🤝 Contribuir

Las contribuciones son bienvenidas — lee **[CONTRIBUTING.md](CONTRIBUTING.md)** y el
**[CHANGELOG.md](CHANGELOG.md)**. Abre un issue para discutir cambios grandes antes de un PR.

## 📄 Licencia

[MIT](LICENSE) © johnvergel-dev

---

<div align="center">

Hecho con ❤️ y mucho café por **[johnvergel-dev](https://github.com/johnvergel-dev)**

</div>
