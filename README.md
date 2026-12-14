# Racing Spain

Prototipo jugable (*vertical slice*) de un juego de carreras arcade 3D de estética **low poly** ambientado en carreteras míticas de España. Diseñado desde el inicio para funcionar en **orientación horizontal (landscape)** con tecnologías web ligeras (**Three.js + Vite + ES Modules**), preparado para empaquetarse posteriormente en **Android** (y en el futuro **iOS**) mediante **Capacitor**.

---

## Concepto y tramo actual

- **Tramo incluido:** **La Rabassada (`BP-1417`)** — Collserola, Barcelona.
- **Trazado procedural:** ~800 metros cronometrados (`798,8 m` hasta el arco de meta + zona de frenada) con curvas enlazadas, rasantes y un desnivel positivo constante de ~46,5 m.
- **Entorno low poly (`flatShading: true`):**
  - Calzada de asfalto con líneas de borde y línea discontinua central.
  - Arcenes de grava y bordillos rojo/blanco automáticos en curvas.
  - Quitamiedos metálicos con postes y paneles reflectantes en las curvas exteriores.
  - Laderas mediterráneas facetadas, pinar mediterráneo instanciado, rocas calizas y silueta de montañas al fondo.
- **Conducción arcade:** aceleración rápida, freno/marcha atrás, **derrape controlado** que recarga la barra de **nitro/boost**, cámara de seguimiento con anticipación de curva y FOV dinámico.

---

## Arquitectura del proyecto

```text
RacingSpain/
├── index.html                  # Punto de entrada optimizado para móvil en landscape
├── package.json                # Dependencias mínimas (three, vite)
├── vite.config.js              # Configurado con base: './' para WebView / Capacitor
├── .gitignore                  # Ignora node_modules, dist, .env, IDE y android/ios
├── public/
│   ├── favicon.svg             # Icono vectorial del proyecto
│   └── manifest.json           # Manifest fullscreen + orientation: landscape
└── src/
    ├── main.js                 # Escena Three.js, iluminación, cielo, bucle principal y estado
    ├── styles/
    │   └── main.css            # Estilos HUD, botones táctiles landscape y overlay de meta
    ├── tracks/
    │   ├── index.js            # Registro central de tramos disponibles
    │   ├── rabassada.js        # Datos, paleta mediterránea y spline 3D (x, y, z) de BP-1417
    │   └── trackBuilder.js     # Generador procedural de calzada, bordillos, quitamiedos y pinar
    ├── vehicle/
    │   ├── carModel.js         # Coche rally low poly, ruedas articuladas, llamas nitro y humo
    │   ├── carPhysics.js       # Física arcade, drift, boost, proyección y colisión con guardarraíl
    │   └── chaseCamera.js      # Cámara de seguimiento horizontal con anticipación de curva
    └── ui/
        ├── controls.js         # Controles duales (teclado PC + multitouch táctil horizontal)
        └── hud.js              # Velocímetro, barra de boost, progreso, cronómetro y mejor marca
```

---

## Controles

### PC (Teclado)

| Acción | Tecla |
| :--- | :--- |
| Acelerar | `W` o `↑` |
| Frenar / Marcha atrás | `S` o `↓` |
| Girar izquierda / derecha | `A` / `D` o `←` / `→` |
| Derrape controlado (*Drift*) | `Espacio` |
| Nitro / Boost | `Shift` |
| Reiniciar tramo | `R` |

### Móvil / Tablet (Orientación horizontal)

- **Lado izquierdo:** botones grandes **`◀ IZQ`** y **`▶ DER`**.
- **Lado derecho:** **`GAS`**, **`FRENO / DRIFT`** (si se pulsa mientras giras a velocidad, inicia derrape controlado; en recta o baja velocidad, frena) y **`NITRO`**.

---

## Ejecución en local

Requisitos previos: **Node.js 20+** y **npm**.

```bash
# 1. Instalar dependencias
npm install

# 2. Arrancar servidor de desarrollo (accesible también desde el móvil en la misma red local)
npm run dev

# 3. Generar build de producción en dist/
npm run build

# 4. Previsualizar la build de producción
npm run preview
```

---

## Empaquetado futuro con Capacitor (Android / iOS)

El proyecto ya usa `base: './'` en `vite.config.js` y metaetiquetas móviles para integrarse directamente con Capacitor:

```bash
npm run build
npm install @capacitor/core
npm install -D @capacitor/cli
npx cap init "Racing Spain" "com.racingspain.game" --web-dir dist
npm install @capacitor/android
npx cap add android
npx cap sync
```

En `android/app/src/main/AndroidManifest.xml`, fija `android:screenOrientation="sensorLandscape"` para bloquear la orientación horizontal nativa.

---

## Cómo añadir nuevos tramos de carreteras

Cada carretera vive como un módulo de datos independiente dentro de `src/tracks/`:

1. Crea un archivo nuevo, por ejemplo `src/tracks/arrabassada_norte.js` o `src/tracks/desfiladero_gaitanes.js`, siguiendo la estructura de `src/tracks/rabassada.js`:

   ```js
   export const nuevoTramoTrack = {
     id: 'mi-tramo',
     name: 'Nombre del Puerto',
     code: 'N-340',
     region: 'Provincia',
     description: 'Descripción breve del tramo.',
     roadWidth: 10.5,
     shoulderWidth: 1.4,
     finishRunoff: 35,
     theme: {
       // Colores hexadecimales para cielo, niebla, asfalto, vegetación y quitamiedos
     },
     points: [
       { x: 0, y: 0, z: 0 },
       { x: 0, y: 1.5, z: -36 }
       // Puntos 3D (x, y, z) separados ~30–40 m entre sí con radios de curva >= 22 m
     ]
   };
   ```

2. Regístralo en `src/tracks/index.js` añadiéndolo al array `TRACKS`.
3. Pasa el identificador en `getTrackById('mi-tramo')` dentro de `src/main.js` (o conecta un futuro selector de tramos en la interfaz).
