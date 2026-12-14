<div align="center">
  <h1>⚡ Lattice iCE40 WebUSB Flasher & Mini IDE ⚡</h1>

  [![Estado](https://img.shields.io/badge/Estado-Activo-success?style=for-the-badge&logoSize=auto)]()
  [![Licencia: MIT](https://img.shields.io/badge/Licencia-MIT-yellow.svg?style=for-the-badge&logoSize=auto)](LICENSE)
  [![Vue.js](https://img.shields.io/badge/_-Vue.js_3-4FC08D.svg?style=for-the-badge&logo=vuedotjs&logoColor=white&logoSize=auto)](https://vuejs.org/)
  [![TypeScript](https://img.shields.io/badge/_-TypeScript-3178C6.svg?style=for-the-badge&logo=typescript&logoColor=white&logoSize=auto)](https://www.typescriptlang.org/)
  [![Tailwind CSS](https://img.shields.io/badge/_-Tailwind_CSS-06B6D4.svg?style=for-the-badge&logo=tailwindcss&logoColor=white&logoSize=auto)](https://tailwindcss.com/)
  [![Vite](https://img.shields.io/badge/_-Vite-646CFF.svg?style=for-the-badge&logo=vite&logoColor=white&logoSize=auto)](https://vite.dev/)
  [![WebAssembly](https://img.shields.io/badge/_-WebAssembly-654FF0.svg?style=for-the-badge&logo=webassembly&logoColor=white&logoSize=auto)](https://webassembly.org/)
  [![WebUSB](https://img.shields.io/badge/_-WebUSB-005C84.svg?style=for-the-badge&logo=usb&logoColor=white&logoSize=auto)]()
  [![Docker](https://img.shields.io/badge/_-Docker-2496ED.svg?style=for-the-badge&logo=docker&logoColor=white&logoSize=auto)](https://www.docker.com/)
  [![Yosys](https://img.shields.io/badge/_-Yosys-FF8000.svg?style=for-the-badge&logoSize=auto)](https://yosyshq.net/yosys/)
  [![nextpnr](https://img.shields.io/badge/_-nextpnr-339933.svg?style=for-the-badge&logoSize=auto)](https://github.com/YosysHQ/nextpnr)
  [![FTDI](https://img.shields.io/badge/_-FT2232H-E31B23.svg?style=for-the-badge&logoSize=auto)](https://ftdichip.com/)
  [![Github](https://img.shields.io/badge/_-Github-181717.svg?style=for-the-badge&logo=github&logoColor=white&logoSize=auto)](https://github.com/)
</div>

[Español](#español) | [English](#english)

---

# Español

## 📄 Descripción general

**Lattice iCE40 WebUSB Flasher & Mini IDE** es un mini entorno de desarrollo integrado (IDE), sintetizador y grabador WebUSB/WebSerial que se ejecuta **100% en el navegador web**. Permite editar código Verilog, realizar síntesis lógica y *Place & Route* con la suite de herramientas abiertas (Yosys y nextpnr-ice40 compilados a WebAssembly), programar la memoria Flash SPI o la SRAM de FPGAs Lattice iCE40 directamente por USB y monitorear la comunicación serie UART en tiempo real.

El ícono de carpeta abre una **biblioteca de 25 ejemplos** para Azukar v2, que va de LEDs fijos y compuertas hasta UART, máquinas de estados, contador BCD, dos relojes y PLL. Cada ejemplo trae su `pins.pcf` listo para compilar. Alhambra II y EDU-CIAA-FPGA arrancan con un ejemplo inicial (contador en los LEDs y mensajes por UART). Con la placa enchufada por USB alcanza con **Compilar** y **Grabar**. La primera compilación descarga las herramientas a la caché del navegador (alrededor de 300 MB), así que las siguientes son casi instantáneas. Desde el panel **Usar sin conexión** también se puede bajar todo de una vez, con el progreso por grupo; después la aplicación compila y graba sin internet, aunque reinicies la computadora o el navegador.

El proyecto no se guarda solo: vive en la pestaña del navegador. Para conservarlo se exporta en `.zip`, se guarda en una carpeta del disco o se comparte por link.

El proyecto está diseñado con fines educativos y de laboratorio para la carrera de **Ingeniería Electrónica en la UTN-FRT**, orientado a simplificar radicalmente el flujo de trabajo en diseño digital: sin necesidad de instalar suites EDA pesadas, cadenas de compilación locales ni configuraciones complejas de drivers. Además, en muchos laboratorios universitarios e institucionales no se permite la instalación de ningún software (por restricciones de permisos de administrador o congelamiento de terminales), por lo que alternativas tradicionales como Apio, OSS CAD Suite o incluso entornos locales con Docker complican el uso cotidiano. Esta herramienta viene a solucionar directamente estas dificultades ofreciendo una experiencia inmediata y sin fricción desde el navegador.

Proyecto funcionando en https://grabadorice40.maxisimonazzi.com.ar/

---

## 🎯 Características principales

- **📝 Editor Verilog completo y análisis en tiempo real:**
  - Resaltado de sintaxis y autocompletado inteligente (palabras clave, primitivas `SB_*`, señales del archivo, instancias de módulos y snippets: `module`, `always`, `counter`, `fsm`, `debounce`, `pwm`, `rom`, `pll`).
  - Linter en tiempo real y subrayado de errores directamente en el código. En consola cada error aparece por separado con su número de línea; al hacer clic en el error te lleva directo a la línea correspondiente en el editor.
  - **Comprobación rápida sin compilar (`read_verilog` + `hierarchy -check`):** Valida la sintaxis, módulos faltantes y puertos en segundos sin tener que esperar el *Place & Route*.
  - **Validación inteligente de pines (`.pcf`):** Cruza en tiempo real las restricciones del archivo PCF contra los puertos del módulo *top*, alertando sobre puertos sin asignar, señales inexistentes o pines físicos duplicados antes de compilar.
  - **Explicaciones didácticas en lenguaje claro (`hints.ts`):** Traduce automáticamente los avisos y errores crípticos del sintetizador (latches inferidos, señales sin driver, identificadores implícitos, módulos no encontrados, etc.) a explicaciones sencillas con recomendaciones prácticas para corregirlos.
  - **Vista dividida y pestañas:** Dos archivos lado a lado, pestañas que se reordenan arrastrando, renombrado con doble clic y tamaño de letra ajustable.

- **⚙️ Síntesis, Place & Route y análisis en el navegador (WebAssembly / YoWASP):**
  - Cadena EDA completa ejecutada en el cliente con `@yowasp/yosys` y `@yowasp/nextpnr-ice40`.
  - Generación de bitstreams `.bin` con `icepack`.
  - **Reporte interactivo de recursos y timing:** Ocupación de celdas lógicas (LC), bloques BRAM, pads IO y PLLs; análisis de frecuencia máxima operativa (**Fmax**) frente a la requerida (`set_frequency`), camino crítico e historial de compilaciones.
  - **Cancelación instantánea:** Posibilidad de abortar compilaciones en curso reiniciando el Web Worker en tiempo real.

- **🔌 Programación WebUSB de FPGAs (Canal A del FTDI FT2232H / MPSSE):**
  - **Grabado en memoria Flash SPI:** Escritura rápida optimizada con MPSSE, borrado por bloques/chip y **verificación byte a byte** contra el bitstream. Con **Verificar al grabar** tildado, la flash se relee una sola vez después de cada grabado.
  - **Grabado directo en SRAM (volátil):** Programación ultrarrápida sin desgaste de Flash mediante bitbang por ADBUS2.
  - Control de líneas de estado y reset de hardware (`CRESET_B`, `CDONE`, `CS`).
  - **Herramientas avanzadas por pestañas:** Flash SPI (grabar un `.bin` externo, leer y volcar, verificar, borrar), SRAM, EEPROM del FTDI, utilidades EDA y archivos.
  - Lectura y volcado de la memoria Flash y de la EEPROM del FT2232H a archivo binario, Intel HEX o visor hexadecimal integrado.

- **📡 Monitor Serie UART integrado (WebSerial / Canal B del FTDI FT2232H):**
  - Terminal serie integrada a 115200 baudios (8N1).
  - Vistas configurables: texto con marca de tiempo, visor hexadecimal, y **graficador en tiempo real** de señales numéricas.
  - Envío interactivo de comandos con búfer de historial (↑/↓) y exportación de logs.

- **🖥️ Interfaz:**
  - Barra de herramientas al estilo de un IDE: revisar, compilar (el mismo botón cancela), grabar en flash o SRAM, reset, conectar y desconectar.
  - Avisos flotantes de progreso, éxito y error que no mueven el editor.
  - Tema claro u oscuro, ocho paletas de color, español e inglés, Ayuda y **Acerca de**.

- **🧰 Herramientas de productividad y utilidades:**
  - **Biblioteca de 25 ejemplos con buscador:** De valores fijos y compuertas a contadores, PWM, antirrebote, máquinas de estados, UART, contador BCD, dos relojes (12 y 100 MHz) y PLL.
  - **Abrir proyecto:** Un ejemplo, uno o varios archivos (también un `.zip` exportado), una carpeta del disco o un proyecto en blanco.
  - **Placas personalizadas:** Alta, ayuda con el pinout y borrado con confirmación.
  - **Asistente de PLL (`icepll`):** Cálculo automatizado de divisores e instanciación del módulo `SB_PLL40_*` en Verilog.
  - **Reemplazo rápido de BRAM (`icebram`):** Actualización instantánea del contenido de tablas ROM dentro del bitstream en menos de un segundo sin necesidad de volver a sintetizar.
  - **Descarga de artefactos intermedios:** Descarga directa de `.bin`, `.asc`, `.json` y `.pnr`.
  - **Importación y exportación a `.zip`:** Respaldo completo del proyecto (archivos `.v` y `.pcf`) en un archivo comprimido.
  - **Compartir proyectos por URL:** Enlace autocontenido comprimido en el hash (`#p=...`) para clonar el proyecto completo en otro navegador sin almacenar datos en servidores.
  - **File System Access API:** Apertura y sincronización directa con carpetas del disco local (Chrome/Edge).

- **🔒 Privacidad y funcionamiento offline:**
  - El código Verilog nunca abandona la máquina del usuario; el servidor sólo entrega archivos estáticos.
  - Panel **Usar sin conexión**: descarga el compilador, las herramientas iCE40 y la aplicación completa, muestra el progreso por grupo y permite borrar todo lo descargado.
  - En el navegador sólo quedan las preferencias (idioma, tema, paleta, tamaño de letra, opciones de revisión y de la UART) y las placas personalizadas. El proyecto se conserva exportándolo, guardándolo en una carpeta o compartiéndolo por link.

---

## 🧩 Placas soportadas

La aplicacion soporta cualquier placa que tenga una FPGA iCE40 y un chip FTDI FT2232H. El usuario puede dar de alta otras placas para usarla con la aplicacion y los datos quedan guardados en su navegador. Para el que decida hospedar la aplicacion no hay problema de agregar placas adicionales en el repositorio, solo hay que definir los archivos de perfil para que la aplicacion sepa que pines usar y como programar el chip FTDI.

Por defecto vienen cargada 3 placas como ejemplo:

| Placa | FPGA | Encapsulado | Chip USB / Interfaz | Archivos de Perfil |
| :--- | :--- | :--- | :--- | :--- |
| **Azukar v2** | Lattice iCE40-HX4K | TQFP-144 | FTDI FT2232H (MPSSE + UART) | [`web/src/programmer/boards/azukar-v2/`](web/src/programmer/boards/azukar-v2/) |
| **Alhambra II** | Lattice iCE40-HX4K | TQFP-144 | FTDI FT2232H (MPSSE + UART) | [`web/src/programmer/boards/alhambra-ii/`](web/src/programmer/boards/alhambra-ii/) |
| **EDU-CIAA-FPGA** | Lattice iCE40-HX4K | TQFP-144 | FTDI FT2232H (MPSSE + UART) | [`web/src/programmer/boards/edu-ciaa-fpga/`](web/src/programmer/boards/edu-ciaa-fpga/) |
| **Placas personalizadas** | iCE40 (LP/HX/UP) | *Cualquiera* | FTDI FT2232H / compatible | *Configurable desde la UI* |

> [!NOTE]
> La definición de pines del FPGA se gestiona mediante el archivo `pins.pcf` propio de cada proyecto, otorgando total flexibilidad para reasignar señales y etiquetas.

---

## 🛠 Tecnologías utilizadas

- **Frontend:** [Vue.js 3](https://vuejs.org/) (Composition API), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS v4](https://tailwindcss.com/), [Vite](https://vite.dev/), [vue-i18n](https://vue-i18n.intlify.dev/).
- **Editor de código:** [CodeMirror 6](https://codemirror.net/) (`@codemirror/autocomplete`, `@codemirror/lint`, `@codemirror/search`).
- **EDA & Síntesis WebAssembly:** [YoWASP Project](https://yowasp.org/) ([Yosys](https://yosyshq.net/yosys/), [nextpnr-ice40](https://github.com/YosysHQ/nextpnr), [Project IceStorm](https://github.com/YosysHQ/icestorm)).
- **Hardware & Web APIs:** [WebUSB API](https://developer.mozilla.org/es/docs/Web/API/USB), [Web Serial API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API), [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API).
- **Servidor & Despliegue:** [Docker](https://www.docker.com/), [Docker Compose](https://docs.docker.com/compose/), [Nginx](https://nginx.org/), [Caddy Server](https://caddyserver.com/) (TLS / HTTPS edge proxy).

---

## 🚀 Instalación y ejecución

Podes usar la aplicacion directamente en tu navegador desde este enlace: https://grabadorice40.maxisimonazzi.com.ar/. Si optas por hospedar tu propia instancia de la aplicacion o si queres probarla para integrarla en tu aplicacion, podes hacerlo facilmente.

### Requisitos previos

- Navegador compatible con **WebUSB** y **WebSerial**: **Google Chrome** o **Microsoft Edge** (versión 89 o superior).
- Para correrlo en tu PC: [Node.js](https://nodejs.org/) 22 o superior.
- Para servirlo como en producción: [Docker](https://www.docker.com/) con [Docker Compose v2](https://docs.docker.com/compose/).

### 💻 Ejecución local

```bash
git clone https://github.com/maxisimonazzi/azukar-webusb-flasher.git
cd azukar-webusb-flasher/web
npm install
npm run dev        # http://127.0.0.1:5173
```

> [!TIP]
> En `localhost`, los navegadores permiten WebUSB y WebSerial sobre HTTP.

El modo dev no registra el service worker, así que el panel **Usar sin conexión** aparece apagado. Para probarlo, compilá y serví el build: `npm run build` y después `npm run preview` (http://127.0.0.1:4173). `dist/` sale completo, con YoWASP adentro: es lo mismo que sirve nginx en producción.

Pruebas:

```bash
npm test                          # pruebas unitarias e invariantes del standalone
npm run typecheck                 # vue-tsc
npm run test:programmer:examples  # compila los 25 ejemplos con YoWASP en Node
```

### 🐳 Con Docker, igual que en el VPS

Desde la raíz del repo:

```bash
cp .env.example .env            # en Windows: copy .env.example .env
docker compose up -d --build    # http://127.0.0.1:8083
```

[`web/Dockerfile`](web/Dockerfile) compila la app con Node y copia `dist/` a la imagen oficial de nginx. El contenedor escucha solo en `127.0.0.1`.

### 🌐 Despliegue en el VPS, detrás de Caddy

Fuera de `localhost`, WebUSB y WebSerial piden **HTTPS**. En el VPS lo pone el Caddy central: la app no publica nada hacia Internet, solo su nginx en un puerto de `127.0.0.1`. Vive en la raíz de su propio subdominio, así que `BASE_PATH` queda vacío. El subdominio tiene que resolver a la IP del VPS (en Cloudflare, un CNAME al dominio raíz en modo *DNS only*) para que Caddy pida el certificado.

1. Clonar y levantar, con el puerto en `.env`:
   ```bash
   git clone https://github.com/maxisimonazzi/azukar-webusb-flasher.git grabador-lattice
   cd grabador-lattice
   cp .env.example .env    # WEB_PORT=8083
   docker compose up -d --build
   curl -I http://127.0.0.1:8083/
   ```

2. En el Caddyfile, un bloque para el subdominio:
   ```caddyfile
   grabadorice40.maxisimonazzi.com.ar {
   	import seguridad
   	import registro
   	encode zstd gzip
   	reverse_proxy 127.0.0.1:8083
   }
   ```

Para servirlo bajo un prefijo de otro dominio, poné el prefijo en `BASE_PATH` (por ejemplo `/grabador`) y, dentro del bloque de ese dominio, `redir /grabador /grabador/ permanent` y `handle_path /grabador/* { reverse_proxy 127.0.0.1:8083 }`. Caddy recorta el prefijo y nginx sigue sirviendo desde la raíz.

Para actualizar: `git pull` y `docker compose up -d --build`.

---

## 🔄 Sincronizar con Azukar Toolbox

Este grabador se integró en Azukar Toolbox como el **Programador**, y ahí siguió creciendo. Esta versión es la del Toolbox: la carpeta [`web/src/programmer/`](web/src/programmer/) es una copia de `frontend/src/programmer/` y alrededor hay un shell chico que la hace andar sola.

- **Lo que se copia tal cual:** toda la carpeta, menos `integration.test.ts`, que prueba cosas del Toolbox. Su equivalente acá es [`web/src/standalone.test.ts`](web/src/standalone.test.ts).
- **Los dos archivos adaptados dentro de la copia:**
  - `lib/offline.ts`: el scope y el service worker salen de `import.meta.env.BASE_URL` en lugar de `/programmer/`, y las cachés usan el prefijo `lattice-`.
  - `fpga/yowaspWorker.ts`: las URLs de YoWASP salen de `BASE_URL`.
- **Lo que el programador importa de afuera:** [`web/src/components/ui/buttonStyles.ts`](web/src/components/ui/buttonStyles.ts), [`web/src/prefs/theme.ts`](web/src/prefs/theme.ts), [`web/src/i18n/index.ts`](web/src/i18n/index.ts) y [`web/src/playground/starter.ts`](web/src/playground/starter.ts) (solo un tipo).
- **El shell:** [`App.vue`](web/src/App.vue), [`AppHeader.vue`](web/src/components/AppHeader.vue), [`style.css`](web/src/style.css), [`public/sw.js`](web/public/sw.js) y el plugin del manifiesto offline en [`vite.config.ts`](web/vite.config.ts). Los textos propios del standalone pisan los del programador desde [`web/src/i18n/locales/`](web/src/i18n/locales/).

Para traer una versión nueva:

1. Reemplazar `web/src/programmer/` con `frontend/src/programmer/` del Toolbox, sin `integration.test.ts`, con finales de línea LF.
2. Volver a aplicar las adaptaciones de `lib/offline.ts` y `fpga/yowaspWorker.ts`.
3. Si en el Toolbox cambiaron `frontend/public/programmer/sw.js` o el plugin `programmerOfflineManifestPlugin` de su `vite.config.ts`, pasar esos cambios a `web/public/sw.js` y `web/vite.config.ts`.
4. Correr `npm test`, `npm run typecheck` y `npm run build`. `standalone.test.ts` avisa si el programador importa algo de afuera que no tiene shim, si una traducción del shell apunta a una clave que ya no existe o si las versiones de caché no coinciden.

---

## 🔌 Configuración de drivers en Windows

Para que WebUSB pueda comunicarse con el Canal A del chip FTDI FT2232H, el sistema operativo debe utilizar el driver genérico **WinUSB**.

### Opción recomendada (Instalador automatizado)
1. Conectar la placa FPGA por USB a la PC.
2. Ejecutar el instalador incluido: [`driver/driver_azukar.exe`](driver/driver_azukar.exe).
3. Aceptar la elevación de permisos (UAC). El script configurará automáticamente el **Canal A** en modo WinUSB sin alterar el **Canal B** (puerto COM serie).

### Opción alternativa (Zadig)
1. Abrir [Zadig](https://zadig.akeo.ie/).
2. Ir a **Options → List All Devices**.
3. Seleccionar **`USB Serial Converter A`** (Interface 0).
4. Elegir **WinUSB** como driver de destino y presionar **Replace Driver** (o *Install Driver*).
5. **No modificar** el driver de `USB Serial Converter B` para conservar el puerto serie UART.

---

## 📜 Atribuciones y agradecimientos

Este proyecto se apoya en el trabajo pionero del ecosistema de hardware abierto y herramientas EDA libres:

- **[Project IceStorm](https://github.com/YosysHQ/icestorm)** (Claire Xenia Wolf, Piotr Esden-Tempski, YosysHQ) por la herramienta `iceprog`, base del protocolo MPSSE.
- **[YoWASP Project](https://yowasp.org/)** (Catherine / *whitequark*) por las compilaciones WebAssembly de Yosys y nextpnr.
- **[Juan González-Gómez (*Obijuan*) / FPGAwars](https://github.com/Obijuan/Web-iceprog)** por el concepto de programación de FPGAs desde la web con `Web-iceprog`.
- **Jesús Arias** por diagnosticar y resolver el flujo de programación de la SRAM con `iceram.c`.

El detalle completo de licencias y créditos de terceros se encuentra en [ATTRIBUTIONS.md](ATTRIBUTIONS.md).

## Optimizaciones y features pendientes

- [X] Write-enable + page program viajan en un solo envío USB.
- [X] La espera de WIP arranca a fondo y solo después se espacia: el sleep fijo de 10 ms por página se comía ~4-5 s por bitstream.
- [X] La verificación pasó de comparar los primeros 256 bytes a comparar el bitstream entero, que ahora cuesta menos de un segundo.
- [X] Cada tarea reporta cuánto tardó y a qué velocidad.
- [ ] Tiempos de SRAM. Ya se bajo hasta 2,6s y el techo está medido: es WebUSB. Para bajarlo hay que encontrar cómo sacarle más throughput de escritura a Chrome, o aceptar el peaje del navegador.
- [X] Una galería de ejemplos listos para abrir: la biblioteca de 25 ejemplos de **Abrir proyecto → Ejemplos**.
- [ ] Los PCF ya son un archivo del proyecto, con chequeo contra los puertos del top y autocompletado de pines, pero se siguen editando a mano: falta poder definirlos de forma visual, en tabla aunque estoy evaluando si eso no rompe el flujo normal de trabajo.
- [ ] iceunpack e icemulti. Son las dos herramientas de IceStorm que todavía no están: volver del bitstream para atrás, e imágenes multiboot.
- [ ] Un gemelo digital virtual. Agradecimiento especial a @lmcapacho, la idea es suya, me encanta, y sus avances me parecen maravillosos. No se me había ocurrido y me quiero sentar a pensarla para compartirla con mis alumnos que usan Azukar.

## Agradezco feedback

Si pueden y tienen ganas, ingresen a https://grabadorice40.maxisimonazzi.com.ar/, se abre y ya está, no hay que instalar nada. Con la primera compilada o grabada se descarga la toolchain y queda en cache para futuros usos. Me encantaría que la prueben y me den feedback:

- ¿Les resulta útil? ¿Le ven sentido para dar clase o para prototipar rápido?
- ¿Qué le sobra? Hay cosas que puse porque las necesitaba yo y capaz molestan.
- ¿Qué le falta para que la usen de verdad?
- Si tienen una Alhambra II o una iCEstick (o placas con FPGA ice40 y conexion por FTDI): ¿les anda el bit-bang de SRAM?
- Reportes de cualquier cosa rara con el driver en Windows.

---

## 📄 Licencia

Este proyecto está bajo la Licencia **MIT**. Para más información, consulte el archivo [LICENSE](LICENSE).

---

## ⚠️ Descargo de responsabilidad

Este software es un desarrollo independiente para herramientas de hardware libre. No está patrocinado, avalado ni afiliado oficialmente a Lattice Semiconductor ni a FTDI Chip.

---

# English

## 📄 Overview

**Lattice iCE40 WebUSB Flasher & Mini IDE** is a mini integrated development environment (IDE), synthesizer, and WebUSB/WebSerial flasher that runs **100% in the web browser**. It allows you to edit Verilog code, perform logic synthesis and *Place & Route* with the open-source toolchain (Yosys and nextpnr-ice40 compiled to WebAssembly), program the SPI Flash memory or SRAM of Lattice iCE40 FPGAs directly via USB, and monitor UART serial communication in real time.

The folder icon opens a **library of 25 examples** for Azukar v2, from fixed LEDs and logic gates to UART, state machines, a BCD counter, two clocks and a PLL. Each example comes with its `pins.pcf`, ready to compile. Alhambra II and EDU-CIAA-FPGA start with an initial example (a counter on the LEDs and UART messages). With the board plugged in over USB, just click **Compile** and then **Program**. The first compile downloads the tools to the browser cache (around 300 MB), so later builds are almost instantaneous. The **Use offline** panel can also download everything at once, with progress per group; after that the app compiles and flashes without internet, even after restarting your computer or browser.

The project is not saved automatically: it lives in the browser tab. To keep it, export it as a `.zip`, save it to a folder on disk, or share it as a link.

The project is designed for educational and laboratory purposes for the **Electronic Engineering degree at UTN-FRT**, aimed at radically simplifying the digital design workflow: without the need to install heavy EDA suites, local build chains, or complex driver configurations. Furthermore, in many university and institutional computer labs, installing software is strictly prohibited (due to lack of administrative privileges or disk freeze policies), making traditional alternatives such as Apio, OSS CAD Suite, or even local Docker setups difficult or impractical to use. This tool directly overcomes these hurdles by providing an instant, friction-free experience straight from the browser.

Live project running at https://grabadorice40.maxisimonazzi.com.ar/

---

## 🎯 Key Features

- **📝 Full Verilog Editor and Real-Time Analysis:**
  - Syntax highlighting and smart autocompletion (keywords, `SB_*` primitives, file signals, module instances, and snippets: `module`, `always`, `counter`, `fsm`, `debounce`, `pwm`, `rom`, `pll`).
  - Real-time linter and error underlining directly in the code. In the console, each error is displayed separately with its line number; clicking on an error takes you directly to that line in the editor.
  - **Quick check without compiling (`read_verilog` + `hierarchy -check`):** Validates syntax, missing module instances, and port connections in seconds without waiting for *Place & Route*.
  - **Smart pin validation (`.pcf`):** Cross-checks PCF file constraints in real time against the *top* module's ports, warning about unassigned ports, non-existent signals, or duplicate physical pins before compiling.
  - **Educational explanations in plain language (`hints.ts`):** Automatically translates cryptic synthesis warnings and errors (inferred latches, undriven signals, implicit identifiers, missing modules, etc.) into clear explanations with actionable tips to fix them.
  - **Split view and tabs:** Two files side by side, tabs you reorder by dragging, double-click to rename, and an adjustable font size.

- **⚙️ In-Browser Synthesis, Place & Route, and Analysis (WebAssembly / YoWASP):**
  - Complete EDA toolchain executed on the client side with `@yowasp/yosys` and `@yowasp/nextpnr-ice40`.
  - Bitstream generation (`.bin`) with `icepack`.
  - **Interactive resource utilization and timing report:** Logic cells (LC), BRAM blocks, IO pads, and PLLs; maximum operating frequency analysis (**Fmax**) against requested clock constraints (`set_frequency`), critical path inspection, and build history.
  - **Instant cancellation:** Ability to abort running synthesis jobs by recreating the Web Worker in real time.

- **🔌 WebUSB FPGA Programming (FTDI FT2232H Channel A / MPSSE):**
  - **SPI Flash memory programming:** Fast write optimized with MPSSE, block/chip erase, and **byte-by-byte verification** against the bitstream. With **Verify after flashing** checked, the flash is read back once after each write.
  - **Direct SRAM programming (volatile):** Ultra-fast programming without Flash wear via bitbang over ADBUS2.
  - Status lines and hardware reset control (`CRESET_B`, `CDONE`, `CS`).
  - **Tabbed advanced tools:** SPI Flash (program an external `.bin`, read and dump, verify, erase), SRAM, FTDI EEPROM, EDA utilities, and files.
  - Read and dump the Flash memory and the FT2232H EEPROM to a binary file, Intel HEX, or the integrated hexadecimal viewer.

- **📡 Integrated UART Serial Monitor (WebSerial / FTDI FT2232H Channel B):**
  - Integrated serial terminal at 115200 baud (8N1).
  - Configurable views: timestamped text, hexadecimal viewer, and **real-time plotting** of numerical signals.
  - Command sender with interactive history buffer (↑/↓) and log export.

- **🖥️ Interface:**
  - IDE-style toolbar: check, compile (the same button cancels), program flash or SRAM, reset, connect and disconnect.
  - Floating progress, success and error notices that never push the editor around.
  - Light or dark theme, eight color palettes, Spanish and English, Help and **About**.

- **🧰 Productivity Tools and Utilities:**
  - **Searchable library of 25 examples:** From fixed values and logic gates to counters, PWM, debouncing, state machines, UART, a BCD counter, two clocks (12 and 100 MHz), and a PLL.
  - **Open project:** An example, one or more files (including an exported `.zip`), a folder on disk, or a blank project.
  - **Custom boards:** Add one, open its pinout help, and delete it with confirmation.
  - **PLL Assistant (`icepll`):** Automated divisor calculation and instantiation of the `SB_PLL40_*` Verilog module.
  - **Fast BRAM replacement (`icebram`):** Instant update of ROM table contents inside the bitstream in under a second without resynthesizing.
  - **Intermediate artifact download:** Direct download of `.bin`, `.asc`, `.json`, and `.pnr`.
  - **Zip Import and Export:** Complete project backup (`.v` and `.pcf` files) into a compressed `.zip` archive.
  - **Share projects via URL:** Self-contained link compressed in the hash (`#p=...`) to clone the complete workspace in another browser without server storage.
  - **File System Access API:** Direct opening and synchronization with local disk folders (Chrome/Edge).

- **🔒 Privacy and Offline Operation:**
  - Verilog code never leaves the user's computer; the server only serves static files.
  - **Use offline** panel: downloads the compiler, the iCE40 tools, and the whole app, shows progress per group, and can clear everything it downloaded.
  - The browser only keeps preferences (language, theme, palette, font size, check and UART options) and custom boards. Keep a project by exporting it, saving it to a folder, or sharing it as a link.

---

## 🧩 Supported Boards

The application supports any board with a Lattice iCE40 FPGA and an FTDI FT2232H chip. Users can add custom boards to use with the application, and the settings remain saved in their browser. For anyone hosting the application, additional boards can easily be added to the repository by defining the profile files so the app knows which pins to use and how to program the FTDI chip.

By default, 3 boards are pre-configured as examples:

| Board | FPGA | Package | USB Chip / Interface | Profile Files |
| :--- | :--- | :--- | :--- | :--- |
| **Azukar v2** | Lattice iCE40-HX4K | TQFP-144 | FTDI FT2232H (MPSSE + UART) | [`web/src/programmer/boards/azukar-v2/`](web/src/programmer/boards/azukar-v2/) |
| **Alhambra II** | Lattice iCE40-HX4K | TQFP-144 | FTDI FT2232H (MPSSE + UART) | [`web/src/programmer/boards/alhambra-ii/`](web/src/programmer/boards/alhambra-ii/) |
| **EDU-CIAA-FPGA** | Lattice iCE40-HX4K | TQFP-144 | FTDI FT2232H (MPSSE + UART) | [`web/src/programmer/boards/edu-ciaa-fpga/`](web/src/programmer/boards/edu-ciaa-fpga/) |
| **Custom Boards** | iCE40 (LP/HX/UP) | *Any* | FTDI FT2232H / compatible | *Configurable from the UI* |

> [!NOTE]
> FPGA pin definitions are managed via the project's own `pins.pcf` file, giving total flexibility to reassign signals and labels.

---

## 🛠 Built With / Technologies

- **Frontend:** [Vue.js 3](https://vuejs.org/) (Composition API), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS v4](https://tailwindcss.com/), [Vite](https://vite.dev/), [vue-i18n](https://vue-i18n.intlify.dev/).
- **Code Editor:** [CodeMirror 6](https://codemirror.net/) (`@codemirror/autocomplete`, `@codemirror/lint`, `@codemirror/search`).
- **EDA & WebAssembly Synthesis:** [YoWASP Project](https://yowasp.org/) ([Yosys](https://yosyshq.net/yosys/), [nextpnr-ice40](https://github.com/YosysHQ/nextpnr), [Project IceStorm](https://github.com/YosysHQ/icestorm)).
- **Hardware & Web APIs:** [WebUSB API](https://developer.mozilla.org/en-US/docs/Web/API/USB), [Web Serial API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API), [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API).
- **Server & Deployment:** [Docker](https://www.docker.com/), [Docker Compose](https://docs.docker.com/compose/), [Nginx](https://nginx.org/), [Caddy Server](https://caddyserver.com/) (TLS / HTTPS edge proxy).

---

## 🚀 Installation and Deployment

You can use the application directly in your browser at this link: https://grabadorice40.maxisimonazzi.com.ar/. If you choose to host your own instance or test it for integration into your app, you can easily do so.

### Prerequisites

- Browser compatible with **WebUSB** and **WebSerial**: **Google Chrome** or **Microsoft Edge** (version 89 or higher).
- To run it on your machine: [Node.js](https://nodejs.org/) 22 or newer.
- To serve it as in production: [Docker](https://www.docker.com/) with [Docker Compose v2](https://docs.docker.com/compose/).

### 💻 Local Execution

```bash
git clone https://github.com/maxisimonazzi/azukar-webusb-flasher.git
cd azukar-webusb-flasher/web
npm install
npm run dev        # http://127.0.0.1:5173
```

> [!TIP]
> On `localhost`, browsers allow WebUSB and WebSerial over HTTP.

Dev mode does not register the service worker, so the **Use offline** panel shows as off. To try it, build and serve the bundle: `npm run build`, then `npm run preview` (http://127.0.0.1:4173). `dist/` comes out complete, YoWASP included: it is exactly what nginx serves in production.

Tests:

```bash
npm test                          # unit tests and standalone invariants
npm run typecheck                 # vue-tsc
npm run test:programmer:examples  # compiles the 25 examples with YoWASP in Node
```

### 🐳 With Docker, as on the VPS

From the repository root:

```bash
cp .env.example .env            # on Windows: copy .env.example .env
docker compose up -d --build    # http://127.0.0.1:8083
```

[`web/Dockerfile`](web/Dockerfile) builds the app with Node and copies `dist/` into the official nginx image. The container listens on `127.0.0.1` only.

### 🌐 VPS Deployment behind Caddy

Outside `localhost`, WebUSB and WebSerial require **HTTPS**. On the VPS the central Caddy provides it: the app publishes nothing to the Internet, only its nginx on a `127.0.0.1` port. It lives at the root of its own subdomain, so `BASE_PATH` stays empty. The subdomain must resolve to the VPS IP (on Cloudflare, a CNAME to the root domain set to *DNS only*) so Caddy can get the certificate.

1. Clone and start it, with the port in `.env`:
   ```bash
   git clone https://github.com/maxisimonazzi/azukar-webusb-flasher.git grabador-lattice
   cd grabador-lattice
   cp .env.example .env    # WEB_PORT=8083
   docker compose up -d --build
   curl -I http://127.0.0.1:8083/
   ```

2. In the Caddyfile, a block for the subdomain:
   ```caddyfile
   grabadorice40.maxisimonazzi.com.ar {
   	import seguridad
   	import registro
   	encode zstd gzip
   	reverse_proxy 127.0.0.1:8083
   }
   ```

To serve it under a prefix of another domain, set the prefix in `BASE_PATH` (for example `/grabador`) and, inside that domain's block, add `redir /grabador /grabador/ permanent` and `handle_path /grabador/* { reverse_proxy 127.0.0.1:8083 }`. Caddy strips the prefix and nginx keeps serving from the root.

To update: `git pull`, then `docker compose up -d --build`.

---

## 🔄 Syncing with Azukar Toolbox

This flasher was folded into Azukar Toolbox as the **Programmer** and kept growing there. This version is the Toolbox one: [`web/src/programmer/`](web/src/programmer/) is a copy of `frontend/src/programmer/`, wrapped in a small shell that runs it on its own.

- **Copied as is:** the whole folder except `integration.test.ts`, which tests Toolbox-specific wiring. Its counterpart here is [`web/src/standalone.test.ts`](web/src/standalone.test.ts).
- **The two adapted files inside the copy:** `lib/offline.ts` (scope and service worker come from `import.meta.env.BASE_URL` instead of `/programmer/`, caches use the `lattice-` prefix) and `fpga/yowaspWorker.ts` (YoWASP URLs come from `BASE_URL`).- **What the programmer imports from outside:** `web/src/components/ui/buttonStyles.ts`, `web/src/prefs/theme.ts`, `web/src/i18n/index.ts`, and `web/src/playground/starter.ts` (a type only).
- **The shell:** `App.vue`, `components/AppHeader.vue`, `style.css`, `public/sw.js`, and the offline manifest plugin in `vite.config.ts`. Standalone wording overrides the programmer's strings from `web/src/i18n/locales/`.

To bring in a new version, replace `web/src/programmer/` with the Toolbox folder (without `integration.test.ts`, LF line endings), re-apply the two adaptations, port any change to the Toolbox `frontend/public/programmer/sw.js` or its `programmerOfflineManifestPlugin`, and run `npm test`, `npm run typecheck`, and `npm run build`.

---

## 🔌 Windows Driver Setup

For WebUSB to communicate with Channel A of the FTDI FT2232H chip, the operating system must use the generic **WinUSB** driver.

### Recommended Option (Automated Installer)
1. Connect the FPGA board to the PC via USB.
2. Run the included installer: [`driver/driver_azukar.exe`](driver/driver_azukar.exe).
3. Accept the permission elevation (UAC). The script will automatically configure **Channel A** in WinUSB mode without altering **Channel B** (serial COM port).

### Alternative Option (Zadig)
1. Open [Zadig](https://zadig.akeo.ie/).
2. Go to **Options → List All Devices**.
3. Select **`USB Serial Converter A`** (Interface 0).
4. Choose **WinUSB** as the target driver and click **Replace Driver** (or *Install Driver*).
5. **Do not modify** the driver for `USB Serial Converter B` to preserve the UART serial port.

---

## 📜 Attributions and Acknowledgments

This project relies on the pioneering work of the open hardware and free EDA tool ecosystem:

- **[Project IceStorm](https://github.com/YosysHQ/icestorm)** (Claire Xenia Wolf, Piotr Esden-Tempski, YosysHQ) for the `iceprog` tool, the foundation of the MPSSE protocol.
- **[YoWASP Project](https://yowasp.org/)** (Catherine / *whitequark*) for the WebAssembly builds of Yosys and nextpnr.
- **[Juan González-Gómez (*Obijuan*) / FPGAwars](https://github.com/Obijuan/Web-iceprog)** for the concept of programming FPGAs from the web with `Web-iceprog`.
- **Jesús Arias** for diagnosing and solving the SRAM programming flow with `iceram.c`.

Full details of third-party licenses and credits can be found in [ATTRIBUTIONS.md](ATTRIBUTIONS.md).

## Optimizations & Pending Features

- [X] Write-enable + page program are batched into a single USB transfer.
- [X] WIP polling starts aggressively and backs off: the fixed 10 ms sleep per page used to take ~4-5 s per bitstream.
- [X] Verification now compares the entire bitstream instead of just the first 256 bytes, taking under a second.
- [X] Every long task reports elapsed time and throughput.
- [ ] SRAM flashing times. It has already been reduced to 2.6s and the bottleneck is known: it is WebUSB. To lower it further, we need to find how to get higher write throughput out of Chrome, or accept the browser overhead.
- [X] A ready-to-open examples gallery: the 25-example library under **Open project → Examples**.
- [ ] PCFs are already project files with top module port checking and pin autocomplete, but are still edited manually: a visual table-based pin editor is missing (though evaluating if this would break the natural workflow).
- [ ] `iceunpack` and `icemulti`. The two IceStorm tools not yet integrated: bitstream reversal and multiboot images.
- [ ] A virtual digital twin. Special thanks to @lmcapacho; the idea is theirs, I love it, and their progress is amazing. I hadn't thought of it and want to explore it to share with my students using Azukar.

## Feedback Welcome

If you'd like to test it out, visit https://grabadorice40.maxisimonazzi.com.ar/ — just open it and go, nothing to install. The toolchain downloads on the first compile or flash and stays cached for future use. I'd love for you to try it and give feedback:

- Is it useful to you? Does it make sense for teaching or rapid prototyping?
- What is unnecessary? There are things I added for my own needs that might get in the way.
- What is missing for you to use it in real workflows?
- If you have an Alhambra II or an iCEstick (or any board with an iCE40 FPGA and FTDI connection): does SRAM bit-banging work for you?
- Reports of anything unusual with the Windows driver.

---

## 📄 License

This project is licensed under the **MIT License**. For more information, see the [LICENSE](LICENSE) file.

---

## ⚠️ Disclaimer

This software is an independent development for open-source hardware tools. It is not officially sponsored, endorsed, or affiliated with Lattice Semiconductor or FTDI Chip.