# Publicar Mi Cocina en Google Play

Guía práctica: qué probar en el teléfono, cómo generar el paquete firmado y qué poner en
cada casilla de Play Console. Los requisitos de Google cambian; los enlaces van a la fuente
oficial para confirmarlos el día que publiques.

---

## 1. Antes de nada: probar el APK en un teléfono real

Estas partes dependen del sistema Android y **no se pueden comprobar desde el navegador**.
Generá el APK (`npm run apk`), instalalo y recorré la lista:

| # | Qué probar | Qué debería pasar |
|---|------------|-------------------|
| 1 | Despensa → ícono de escáner | Pide permiso de cámara y abre la cámara trasera. Con linterna si el teléfono la tiene. |
| 2 | Perfiles y ajustes → **Guardar copia** | Se abre la hoja de compartir de Android con un archivo `mi-cocina-copia-AAAA-MM-DD.json` (Drive, WhatsApp, correo…). |
| 3 | **Restaurar copia** con ese archivo | Muestra el resumen y deja elegir *Sumar* o *Reemplazar*. |
| 4 | Botón/gesto **atrás** con un formulario abierto | Cierra el formulario. Desde una pestaña vuelve a *Hoy*; en *Hoy*, minimiza la app. |
| 5 | Producto nuevo con fecha de vencimiento | La primera vez pide permiso de notificaciones (no al abrir la app). |
| 6 | Cambiar la fecha del teléfono a 3 días antes del vencimiento, 9:00 | Llega el aviso, con el ícono de la olla. |
| 7 | Receta → **Cocinar paso a paso** | La pantalla no se apaga. Iniciá un temporizador, salí de la app: al terminar llega la notificación. |
| 8 | Compartir lista / receta / menú | Hoja de compartir con el texto. |
| 9 | Foto en un producto y en una receta | Cámara o galería; se guarda comprimida. |
| 10 | Android 15 o 16 | La barra inferior no queda tapada por la barra de navegación del sistema, y el encabezado no queda bajo la barra de estado. |

Si algo de esto falla, es lo primero a corregir: son los puntos que más reseñas de una estrella generan.

---

## 2. Cuenta de desarrollador

- Registro único de USD 25 en <https://play.google.com/console>.
- **Cuentas personales nuevas** (creadas después del 13 de noviembre de 2023): antes de poder publicar
  en producción hay que hacer una **prueba cerrada con al menos 12 testers inscritos durante 14 días
  seguidos**. Planificalo: suma unas tres semanas al primer lanzamiento.
  Fuente: <https://support.google.com/googleplay/android-developer/answer/14151465>
- Las cuentas de organización no tienen ese requisito, pero piden un número D-U-N-S.

---

## 3. Paquete firmado (AAB)

Play Store no acepta APK para apps nuevas: pide un **Android App Bundle** firmado.

**a) Crear la clave de subida (una sola vez). Guardala fuera del repositorio y con copia: si la perdés, no podés actualizar la app.**

```bash
keytool -genkeypair -v -keystore mi-cocina-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

**b) Crear `android/keystore.properties`** (ya está en `.gitignore`):

```properties
storeFile=C:/ruta/segura/mi-cocina-upload.jks
storePassword=••••••
keyAlias=upload
keyPassword=••••••
```

**c) Agregar la firma en `android/app/build.gradle`:**

```groovy
def keystorePropsFile = rootProject.file('keystore.properties')
def keystoreProps = new Properties()
if (keystorePropsFile.exists()) keystoreProps.load(new FileInputStream(keystorePropsFile))

android {
    // …lo que ya está…
    signingConfigs {
        release {
            if (keystorePropsFile.exists()) {
                storeFile file(keystoreProps['storeFile'])
                storePassword keystoreProps['storePassword']
                keyAlias keystoreProps['keyAlias']
                keyPassword keystoreProps['keyPassword']
            }
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            // …lo que ya está…
        }
    }
}
```

**d) Generar el bundle:**

```bash
npm run build:android
cd android
.\gradlew.bat bundleRelease
# → android/app/build/outputs/bundle/release/app-release.aab
```

**e) En cada versión nueva** subí `versionCode` (+1) y `versionName` en `android/app/build.gradle`,
y `version` en `package.json` (es la que muestra «Acerca de»).

Requisito vigente de nivel de API: las apps nuevas y las actualizaciones deben apuntar a
**Android 16 (API 36)**; el proyecto ya está en `targetSdkVersion = 36`.
Fuente: <https://support.google.com/googleplay/android-developer/answer/11926878>

---

## 4. Ficha de Play Store

**Nombre de la app** (máx. 30)

```
Mi Cocina: despensa y recetas
```

**Descripción breve** (máx. 80)

```
Despensa, compras, recetas y menú semanal. Sin cuenta y sin conexión.
```

**Descripción completa** (máx. 4000)

```
Mi Cocina te dice qué tenés, qué se está por vencer y qué podés cocinar con eso. Todo en tu
teléfono: sin crear cuenta, sin internet y sin que tus datos salgan del dispositivo.

🥫 DESPENSA
• Cargá lo básico en un minuto o escaneá el código de barras.
• Avisos antes de que algo venza, y «usá esto primero» al abrir la app.
• Productos por unidades: cuántas selladas quedan y cuál está abierta.
• Un toque para marcar que algo se está acabando o se acabó.

🛒 LISTA DE COMPRAS QUE SE ARMA SOLA
• Lo que se acaba pasa a la lista automáticamente.
• Al volver del mercado, guardá la compra en la despensa con su vencimiento.
• Compartila por WhatsApp con quien va a comprar.

📖 RECETARIO
• Tus recetas con ingredientes, pasos, fotos y notas. Pegá una receta escrita y se completa sola.
• «Cocina con lo que tengo»: ves al instante cuáles podés hacer y qué te falta.
• Ajustá las porciones y las cantidades se recalculan.
• Modo cocina paso a paso: letra grande, pantalla siempre encendida y temporizadores
  que salen del texto de la receta.

📅 MENÚ SEMANAL
• Planificá desayuno, almuerzo y cena.
• Un toque y tenés la lista de lo que falta comprar para toda la semana.

🥗 NUTRICIÓN
• Registrá comidas y calorías con un toque, también las de días anteriores.
• Meta diaria, racha y gráfico de los últimos 7 o 30 días.

🔒 TUS DATOS SON TUYOS
• Sin cuenta, sin servidores, sin rastreadores.
• Copia de seguridad en un archivo que vos guardás donde quieras.
• Varios perfiles en el mismo teléfono (por ejemplo, otra casa).
• Modo claro y oscuro.

Mi Cocina es de código abierto.
```

**Categoría:** Comer y beber · **Etiquetas:** Planificador de comidas, Recetas, Listas de compras.

**Gráficos**
- Ícono 512 × 512: `public/pwa-512.png`.
- Gráfico de funciones 1024 × 500: pendiente (logo + una frase + una captura).
- Capturas de teléfono (mín. 2, recomendadas 6–8): están en `docs/store/`, generadas desde la app real.
  Orden sugerido: Hoy → Despensa → Compras → Receta → Modo cocina → Menú semanal → Nutrición.

**Política de privacidad:** hace falta una URL pública. El archivo `public/privacidad.html` se
publica junto con la PWA (por ejemplo en GitHub Pages:
`https://johnvergel-dev.github.io/App-cocina/privacidad.html`).

---

## 5. Formularios de Play Console

**Seguridad de los datos**
- ¿La app recopila o comparte datos de usuario? → **No.** Todo se guarda en el dispositivo;
  lo que no sale del dispositivo no cuenta como «recopilado».
- Las fotos y el escaneo se procesan en el teléfono.

**Permisos:** la cámara se declara para escanear códigos y tomar fotos; explicalo en la ficha
(ya está en la política de privacidad).

**Clasificación de contenido:** cuestionario → sin violencia, sin contenido sensible → «Para todos».

**Público objetivo:** mayores de 13 años. No marques que está dirigida a niños: eso activa la
política de Familias, con requisitos extra.

**Anuncios:** «No, la app no contiene anuncios» (cambia si los agregás; ver abajo).

---

## 6. Si más adelante querés monetizar con anuncios

La app promete «sin cuenta y sin que tus datos salgan del teléfono». Los anuncios son
compatibles con una buena experiencia, pero **rompen esa promesa tal como está escrita**, así
que hay que cambiar varias cosas el mismo día:

1. **Textos:** la ficha, `public/privacidad.html` y la pantalla «Privacidad» de la app dejan de
   poder decir que no hay rastreadores ni publicidad.
2. **Seguridad de los datos:** el SDK de anuncios recopila identificadores del dispositivo →
   hay que declararlo.
3. **Consentimiento:** en Europa y Reino Unido hace falta un mensaje de consentimiento certificado
   (el SDK de mensajes de Google, UMP) antes de pedir el primer anuncio.
4. **Permiso de internet real:** hoy la app no necesita conexión; con anuncios, sin conexión no
   hay ingresos pero la app tiene que seguir funcionando igual.

**Dónde sí y dónde no** (política de anuncios de Google Play:
<https://support.google.com/googleplay/android-developer/answer/9857753> y
<https://support.google.com/googleplay/android-developer/answer/12271244>):

| Lugar | Recomendación |
|-------|---------------|
| Banner fijo al pie de *Despensa*, *Recetario* y *Métricas* | ✅ El menos molesto. Reservá el alto para que el contenido no salte. |
| Anuncio nativo cada N tarjetas en el recetario | ✅ Marcado claramente como «Anuncio». |
| Intersticial al terminar el modo cocina o tras «Guardar la compra» | ⚠️ Solo en pausas naturales, como mucho uno por sesión, y que se pueda cerrar enseguida. |
| Al abrir la app, al salir, o al tocar un botón | ❌ Prohibido por la política (anuncios inesperados). |
| En el modo cocina, la lista de compras o el escáner | ❌ Son momentos de manos ocupadas: un toque accidental es una reseña de una estrella. |
| Dentro de formularios | ❌ |

**Alternativa que encaja mejor con esta app:** versión gratis completa + un pago único
«Apoyar / quitar anuncios» (Google Play Billing), o directamente una app de pago barato sin
anuncios. Con usuarios que eligieron una app sin cuentas ni nube, la conversión de un pago
único suele ser mejor negocio que el banner, y no obliga a tocar la política de privacidad.

---

## 7. Después de publicar

- **Informe previo al lanzamiento** (Play Console lo corre solo en varios teléfonos): revisá
  fallos, accesibilidad (tamaños de toque, contraste) y capturas.
- **Android vitals:** fallos y ANR por debajo del 1 %.
- Respondé reseñas; las primeras definen el promedio.
- Pedí la valoración dentro de la app solo después de un momento bueno (por ejemplo, tras
  cocinar la tercera receta), con la API de reseñas en la app de Google.
