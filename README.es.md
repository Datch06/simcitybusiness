# <!-- name -->SimCityBusiness<!-- /name -->

[English](README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Italiano](README.it.md) · [Português (Brasil)](README.pt-BR.md)

**Organiza tus agentes de IA y gestiona tu empresa de la A a la Z.**

Un programa gratuito y de código abierto, instalado en tu ordenador. Cada uno de tus agentes de IA tiene su puesto y su mesa, se pasan el trabajo, lo preparan y tú dices que sí o que no. Ves toda la empresa de un vistazo, como un edificio visto desde arriba.

Los mensajes, las redes sociales y las facturas están en camino: todavía no están.

![Una secuencia corta: se lee y se aprueba un trabajo terminado, alguien trae una pregunta y una página web vuelve para corregir](docs/images/play.gif)


Versión temprana. La empresa de demostración funciona de principio a fin. El trabajo real con una clave de IA también funciona, pero solo se ha probado con cuatro encargos pequeños.
Las imágenes son de la versión en inglés.

Dos cosas que conviene saber antes de empezar. **Nadie lo ha usado todavía en un ordenador Windows real**: allí solo se ejecutan nuestras pruebas automáticas. Y ningún hablante nativo ha revisado los textos en español, alemán, italiano y portugués de Brasil. Si algo falla o suena mal, abre una incidencia («issue»).

## Para qué sirve

1. **Dar un encargo.** Elige una idea o escribe una frase en la casilla de abajo. Puedes adjuntar hasta cinco archivos de texto (`.txt`, `.md`, `.csv`, `.json`, `.html`, 200 KB cada uno): con el clip, o soltándolos sobre la casilla. El trabajo real los lee; la demostración solo dice que los ha recibido.
2. **Ver quién lo asume.** Haz clic en una persona para ver qué está haciendo.
3. **Contestar las preguntas que llegan hasta ti.** Los empleados preguntan primero a quien dirige su equipo.
4. **Juzgar el trabajo terminado.** Se muestra junto a lo que pediste; cada archivo se guarda entero, aunque uno muy largo se corte en pantalla. Apruébalo, pide una corrección o descártalo. Cuando vuelve corregido, la versión anterior todavía se puede guardar. Lo que apruebas se queda en la libreta, en la página Trabajos. En la demostración, algunos trabajos esconden un error: cazarlo se paga.
5. **Crecer.** El trabajo aprobado da monedas y niveles. Cada uno de los diez primeros niveles añade algo que se ve: un letrero, terreno donde construir, un food truck, un estanque. Con las monedas se contrata gente y se compran salas y adornos. No se pueden comprar con dinero. Tu próximo objetivo está siempre en la parte de arriba de tu mesa, y cada día vuelve uno pequeño.
6. **Traer un equipo.** Un pack es un equipo ya formado con su despacho. Antes de decir que sí, ves quién llega y una muestra de su trabajo.
7. **Dejar las cosas resueltas.** Marca «Responder siempre esto» para guardar una respuesta como norma de la casa. Una tarea periódica vuelve los días y a la hora que elijas.

En tu propia empresa trabajan dos personas a la vez (de 1 a 8, en los ajustes) y pueden empezar 20 encargos nuevos al día. La empresa de demostración tiene tres a la vez y 100 encargos.

Se puede usar con el teclado y sus controles tienen nombre para los lectores de pantalla; no se ha comprobado con un lector de pantalla de verdad. Si tu sistema pide menos animaciones, nadie camina por la oficina y no hay confeti.

![Un trabajo terminado, con las tres opciones](docs/images/review.png)

![Contratar a alguien](docs/images/hire.png)

![La pantalla de los packs: quién llega, qué sabe hacer y un trabajo terminado](docs/images/packs.png)

![La disposición para pantallas pequeñas](docs/images/phone.png)

La última imagen es la disposición para pantallas estrechas. Todavía no puedes abrir el programa desde el móvil: solo escucha en tu propio ordenador.

<!-- install -->
## Empezar en dos minutos

**Necesitas** macOS 13 o posterior, Windows 10 u 11 de 64 bits, o un Linux de 64 bits con escritorio. ¿No arranca? Mira [No arranca](docs/TROUBLESHOOTING.es.md).

### La aplicación, para Mac, Windows y Linux

Tiene su propia ventana: sin Node.js, sin terminal y sin navegador que abrir. Descarga el archivo de tu ordenador. [docs/DESKTOP.md](docs/DESKTOP.md) (en inglés) explica cómo se fabrican los archivos.

| Tu ordenador | Archivo |
|---|---|
| Mac con chip de Apple | [`SimCityBusiness-mac-apple-silicon.dmg`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-mac-apple-silicon.dmg) |
| Mac con procesador Intel | [`SimCityBusiness-mac-intel.dmg`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-mac-intel.dmg) |
| Windows (un ordenador con procesador ARM usa el mismo archivo) | [`SimCityBusiness-windows.exe`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-windows.exe) |
| Linux, Intel o AMD: Debian, Ubuntu y similares | [`SimCityBusiness-linux.deb`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-linux.deb) |
| Linux, Intel o AMD: los demás sistemas | [`SimCityBusiness-linux.tar.gz`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-linux.tar.gz) |

[Todas las versiones y las huellas de los archivos](https://github.com/Datch06/simcitybusiness/releases).

Todavía no hay nada firmado: tu ordenador te avisa la primera vez. Acepta solo un archivo obtenido de este repositorio.

- **Mac:** abre el archivo `.dmg`, arrastra el programa a **Aplicaciones** y ábrelo desde allí. Un mensaje dice que Apple no ha podido verificar el programa. Ciérralo sin pulsar el botón azul, que manda el programa a la papelera. Después abre **Ajustes del Sistema**, **Privacidad y seguridad**, pulsa **Abrir igualmente**, otra vez en la ventana siguiente, y confirma con Touch ID o la contraseña de tu Mac: es normal.
- **Windows:** abre el archivo. Espera «Windows protegió su PC»: pulsa **Más información** y luego **Ejecutar de todas formas**. **Hemos visto este aviso en una máquina de GitHub, en inglés, todavía no en un PC de verdad.** La instalación no pide administrador.
- **Linux:** para el `.deb`, haz doble clic en él, o escribe `sudo apt install ./SimCityBusiness-linux.deb` en una terminal abierta a su lado. Para el `.tar.gz`, descomprímelo donde se vaya a quedar y ejecuta `start.sh`; `add-to-menu.sh` añade el programa a tu menú. En un Ubuntu reciente, el `.tar.gz` pide una vez dos comandos con contraseña de administrador, y dice cuáles. Nada de esto se ha visto en un ordenador de verdad.

Por ahora solo máquinas automáticas han instalado y arrancado la aplicación, en un Mac con chip de Apple y en un Windows con procesador Intel o AMD. El archivo para Mac con Intel nunca se ha arrancado, y el de Windows nunca se ha probado en un procesador ARM. Una máquina de GitHub, con Ubuntu y una pantalla virtual, ha instalado, arrancado y quitado los archivos de Linux. **Nadie los ha probado en un ordenador de verdad**, ni en Debian ni en otro sistema, y no hay ningún archivo publicado para Linux en ARM.

**Una versión nueva:** elige **Buscar una versión nueva** en el menú (en Windows y Linux, pulsa Alt para verlo): se abre la página de las versiones. Instala el archivo nuevo encima del anterior: tu empresa no está dentro del programa, así que se queda.

**Dónde se guarda tu empresa:** en `~/.simcitybusiness/demo` en Mac, `%USERPROFILE%\.simcitybusiness\demo` en Windows, con tu clave de API si has dado una. La aplicación se queda en esa carpeta, también para el trabajo real.

**Para quitar el programa:** en Mac, mueve `SimCityBusiness.app` de Aplicaciones a la Papelera. En Windows, abre **Configuración**, **Aplicaciones**, busca <!-- name -->SimCityBusiness<!-- /name --> y elige **Desinstalar**. Tu empresa se queda. Para borrarla también, elimina la carpeta `.simcitybusiness` de tu carpeta personal. La ventana guarda además sus propios ajustes en `~/Library/Application Support/SimCityBusiness` o `%APPDATA%\SimCityBusiness`. En Linux, con el `.deb`, `sudo apt remove simcitybusiness`; con el `.tar.gz`, ejecuta `add-to-menu.sh --remove` y luego elimina su carpeta. Allí la empresa también está en `~/.simcitybusiness/demo`, y los ajustes de la ventana en `~/.config/SimCityBusiness`.

**En un teléfono:** la demostración como página web ([más abajo](#la-demostración-como-página-web)) está en línea: [simcitybusiness.com/play](https://simcitybusiness.com/play/). Un teléfono no ejecuta los agentes.

### Con Node.js, sin la aplicación

Necesitas [Node.js](https://nodejs.org/) 20 o posterior. El programa en sí no tiene nada que instalar.

### Sin git, con doble clic

1. En la página de este repositorio, pulsa el botón verde **Code** y después **Download ZIP**.
2. Descomprime el archivo. En Windows, haz clic derecho sobre él y elige **Extraer todo**: el programa no arranca desde dentro del ZIP.
3. En la carpeta, haz doble clic en `Start on Mac.command` o en `Start on Windows.bat`. En Linux, haz clic derecho en `start.sh` y elige **Ejecutar como un programa** si tu gestor de archivos lo ofrece, o escribe `sh start.sh` en una terminal abierta en esa carpeta.

Se abre una ventana de texto y después tu navegador, con la demostración. Al cerrar la ventana de texto, el programa se detiene. Si falta Node.js o es demasiado antiguo, la ventana dice dónde conseguirlo: no se descarga ni se instala nada por ti.

Puede que tu ordenador te avise, porque estos archivos vienen de internet y no están firmados. **Este camino del doble clic todavía no se ha probado en un ordenador de verdad**, y en el tuyo las palabras pueden ser otras:

- **Mac:** cierra el aviso sin pulsar el botón azul, que manda el archivo a la papelera. Abre **Ajustes del Sistema**, luego **Privacidad y seguridad**, pulsa **Abrir igualmente** y otra vez en la ventana siguiente. macOS te pide entonces Touch ID o la contraseña de tu ordenador: es normal. En un macOS más antiguo, haz clic derecho sobre el archivo, elige **Abrir** y otra vez **Abrir**.
- **Windows:** en «Windows protegió su PC», pulsa **Más información** y luego **Ejecutar de todas formas**. En «Abrir archivo - Advertencia de seguridad», pulsa **Ejecutar**.

Acepta solo si la copia la has descargado tú de este repositorio.

### Un solo archivo, con Node.js dentro

**Todavía no hay ningún paquete de este tipo publicado.** El repositorio sabe fabricar uno para cada sistema: se descomprime y se arranca con doble clic, sin instalar Node.js y sin Docker:

```
node scripts/package.js mac-arm64
```

Los sistemas son `mac-arm64` (chip de Apple), `mac-x64` (Mac con Intel), `windows-x64`, `windows-arm64`, `linux-x64` y `linux-arm64`. El comando descarga Node.js de [nodejs.org/dist](https://nodejs.org/dist/) y escribe una carpeta y un ZIP (`tar.gz` para Linux) en `dist-package/`. El workflow **package**, lanzado a mano en la pestaña Actions, fabrica los seis y los guarda como archivos de la ejecución.

**Qué lleva dentro:**

- el programa, sin sus pruebas;
- el Node.js oficial, sin cambios, en `runtime/`, con su licencia en `runtime/LICENSE` y la dirección de donde vino en `runtime/ORIGIN.txt`;
- el archivo de inicio de ese sistema. Usa primero el Node.js de `runtime/`, luego el de tu ordenador, y dice qué instalar cuando ninguno de los dos sirve.

Para el trabajo real, escribe `./runtime/node` (Mac y Linux) o `.\runtime\node.exe` (Windows) donde esta página pone `node`, en una terminal abierta en la carpeta del programa: `./runtime/node bin/cli.js key`.

**Comprueba el archivo que tienes.** Cada paquete viene con un segundo archivo, con el mismo nombre terminado en `.sha256`. Con los dos en la misma carpeta:

- Mac: `shasum -a 256 -c NOMBRE.zip.sha256`
- Linux: `sha256sum -c NOMBRE.tar.gz.sha256`
- Windows, en PowerShell: `Get-FileHash NOMBRE.zip` y compara con las letras y cifras de `NOMBRE.zip.sha256` (las mayúsculas no importan).

Esto demuestra que el archivo ha llegado entero, no quién lo ha hecho: coge los dos de un sitio de confianza. El Node.js que va dentro se comprueba al fabricar el paquete: su archivo tiene que tener la huella escrita en [scripts/node-pinned.json](scripts/node-pinned.json), o no se fabrica nada. Puedes comparar ese fichero con el `SHASUMS256.txt` que nodejs.org publica para la misma versión.

Los paquetes no están firmados, así que tu ordenador puede avisarte como se explica arriba. **Ningún paquete se ha fabricado con el Node.js real ni se ha probado todavía en un ordenador de verdad.**

### Con git

También necesitas [git](https://git-scm.com/):

```
git clone https://github.com/Datch06/simcitybusiness.git
cd simcitybusiness
node bin/cli.js --demo --lang es
```

Pulsa Ctrl+C en la terminal para parar. `--lang es` crea una empresa de demostración nueva en español. El idioma de una empresa se cambia en sus ajustes.

`node bin/cli.js --help` muestra las opciones. El programa usa el puerto 4870 o el siguiente que esté libre; `--port` elige otro, `--no-open` no abre el navegador y `--speed 2` hace que el equipo de demostración trabaje el doble de rápido.

### Después

Tu navegador se abre en una pequeña empresa que ya está trabajando. Si no, copia en él la dirección entera que aparece en la ventana de texto o en la terminal.

**Esa dirección es tu entrada.** Termina con un secreto de tu ordenador: no la compartas. Deja entrar a tu navegador y luego desaparece de la barra de direcciones. A partir de ahí basta `http://127.0.0.1:4870/` (con el puerto que aparece) en ese navegador: guárdala en favoritos si quieres, sigue funcionando después de reiniciar. Un navegador al que nunca se dejó entrar solo recibe una página que pide abrir el programa desde su ventana. Un navegador que borra los datos de los sitios al cerrarse, o una ventana privada, necesita otra vez la dirección entera. En Linux, si tu navegador es un «snap» (Firefox en Ubuntu), copia la dirección entera la primera vez: el programa no puede hacerlo entrar por sí solo. Lo que esto no protege está en [SECURITY.md](SECURITY.md#known-limits) (en inglés).

**La demostración no necesita IA, ni clave, ni cuenta, ni red.** Su trabajo es texto de ejemplo, hecho para enseñar cómo funciona.

## El trabajo real con tu propia clave

El programa puede llamar a la API de Anthropic con **tu** clave. En ese caso, Anthropic te cobra **a ti**.
**Con un plan Claude Max, Ultra o Team**, cada mes hay saldo de API incluido ([100 $ con Max, 200 $ con Ultra](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers), leído el 27 de diciembre de 2026, página en inglés). Vincúlalo una vez a tu cuenta de Console, en los ajustes de facturación de claude.ai: tus encargos se pagan primero con él. Los planes Free, Pro y Enterprise no lo tienen.

**Solo se ha probado con una clave de verdad durante un día**, el 24 de diciembre de 2026, por sus autores, en un Mac y con el modelo por defecto. Se entregaron los cuatro encargos inventados:

| Encargo | Contado por el programa | Tiempo |
|---|---|---|
| Una ficha de producto corta y luego una corrección | 0,11 $ | 18 s y luego 10 s |
| Una web de una página para un puesto de mercado | 0,15 $ | 41 s |
| Una tabla de precios, con búsquedas en la web | 0,39 $ | 55 s |
| Una tarjeta de Navidad, con una pregunta a dirección | 0,06 $ | 21 s, sin contar la espera de la respuesta |

Estas cantidades no se han comparado con la factura de Anthropic, y ningún encargo ha llegado a un límite con una clave de verdad. Así que revisa tu primera factura.

Escribe estos dos comandos en una terminal abierta en la carpeta del programa (sin git: la carpeta que has descomprimido):

```
node bin/cli.js key
node bin/cli.js
```

El primer comando pide la clave sin mostrarla. El segundo abre tu propia empresa, aparte de la demostración. Su página toma el idioma de tu navegador.
En el programa, abre **La libreta**, luego **Ajustes**, y elige **Trabajo real**. El programa dice qué se envía, cuánto suele costar un encargo y dónde se detiene, y espera tu sí.

También puedes pegar la clave en la página, en un campo oculto. La primera vez, la persona de recepción te hace las preguntas una a una: demostración o trabajo real, nombre de la empresa, clave, lo que el equipo puede leer y límite de gasto. Para volver: **La libreta**, **Ajustes**, **Accesos y útiles**. Estas preguntas todavía no se han probado en un navegador de verdad.

**Qué recibes.** Un archivo terminado, con la lista de lo que el empleado no ha podido comprobar. Cuando la sala tiene responsable, esa persona lee el trabajo de su equipo antes que tú (se puede desactivar), y la página lo dice cuando no ha podido. El empleado tiene la instrucción de marcar como `[por completar]` un dato que nadie le ha dado, en vez de inventarlo. Sigue siendo una IA: comprueba las cifras y los datos.

**Cuando algo se detiene** (sin red, clave rechazada, límite alcanzado), no se pierde nada. El programa dice por qué en una frase y el trabajo sigue donde estaba. Si la conexión se corta después de haber salido una petición, puede que se cobre igualmente: el encargo se para y tú decides si continúa.

**Cuánto puede costar.** Por defecto, el programa se detiene antes de pasar de 0,50 dólares en un encargo o 2 dólares en un día. Los dos límites se pueden cambiar. El precio se muestra antes, durante y después de cada encargo. Una cosa puede pasarse de estos límites: una búsqueda en la web, porque nadie sabe de antemano cuánto trae. Se cuenta y luego el programa se detiene.
Son estimaciones calculadas por el programa: solo vale la factura de Anthropic. Pon también un límite de gasto en tu cuenta de Anthropic.
Leer un archivo adjunto cuesta dinero, y uno grande puede parar un encargo: con el modelo por defecto, enviar un archivo de 200 KB a la IA obliga a reservar más que el límite por defecto de un encargo, así que el encargo se para y te pide más.

| Modelo | Entrada, por millón de tokens | Salida, por millón de tokens |
|---|---|---|
| `claude-opus-5-6` (por defecto) | 4 $ | 20 $ |
| `claude-sonnet-5-6` | 2 $ | 10 $ |
| `claude-haiku-5-5` (peticiones de hasta 100.000 tokens) | 0,10 $ | 0,50 $ |

Una búsqueda en la web cuesta 0,01 $. Precios leídos el 24/12/2026 en la [página oficial](https://platform.claude.com/docs/en/about-claude/pricing); pueden cambiar. Los detalles (en inglés), en [docs/ENGINES.md](docs/ENGINES.md).

### Carpetas abiertas al equipo

Solo con el trabajo real. En **Ajustes**, en **Carpetas abiertas al equipo**, escribe la ruta de una carpeta, o pulsa **Documentos**, **Escritorio** o **Descargas**. El programa avisa de que lo que el equipo lea ahí se envía a Anthropic con tu clave y espera tu sí. Tres carpetas como máximo.
En un Mac, el sistema puede negar una carpeta al programa. El programa dice entonces dónde permitirlo, se ofrece a abrir esos ajustes y vuelve a comprobarlo cuando se lo pidas. Esto todavía no se ha probado en un Mac.

No todos los encargos leen una carpeta: cuando escribas uno, marca **Puede leer** debajo de la casilla. Ese encargo **no tiene búsqueda en la web**. Puede ver la lista de la carpeta y leer sus archivos `.txt`, `.md`, `.csv`, `.json` y `.html`, de 200 KB cada uno. No puede cambiar nada en ella, y los archivos ocultos y los enlaces se rechazan. El trabajo entregado incluye la lista de los archivos leídos. Leer cuesta dinero, como los archivos adjuntos.

**Quitar** cierra una carpeta enseguida, también en mitad de un encargo. Lo que ya se envió no se puede recuperar, y vuelve a salir con cada petición de ese encargo hasta que lo detengas. La demostración y la página web no tienen esta opción, y todavía no se ha probado con una clave de verdad.

## Dónde se quedan tus datos

- Todo se escribe en `~/.simcitybusiness`, en tu carpeta personal. La demostración usa `~/.simcitybusiness/demo`. Con `--data CARPETA`, o con la variable `SIMCITYBUSINESS_DATA`, se elige otra: la demostración queda entonces en su subcarpeta `demo`.
- Tu clave está en el archivo `key` de esa carpeta. En Mac y Linux solo la puedes leer tú; en Windows, el programa no fija ni comprueba quién puede leerla. Si la pegas en la página, va una sola vez al programa de tu ordenador, que la escribe en ese archivo: el programa nunca la devuelve a la página ni la pone en su estado, su diario, sus mensajes o sus archivos guardados. Un gestor de contraseñas o tu navegador podrían ofrecerse a guardar lo que pegas.
- El archivo `page-secret` de esa carpeta es lo que deja entrar a un navegador en tu empresa. No lo compartas.
- Cuando la variable `ANTHROPIC_API_KEY` está definida, se usa en lugar de ese archivo. `node bin/cli.js key --forget` borra el archivo.
- Con la demostración, nada sale de tu ordenador.
- Con el trabajo real, se envía a Anthropic lo que el empleado necesita (el encargo, sus archivos, los que hayas adjuntado, tus normas de la casa y lo que lea en una carpeta que hayas dado a ese encargo).
- Los archivos que adjuntas se copian en la carpeta del encargo, dentro de `attached`. No forman parte del trabajo entregado salvo que el empleado los haya modificado.
- El programa no envía nada a sus autores. No hay telemetría.
- Para empezar de cero, detén el programa y borra la carpeta.

## La demostración como página web

Para quien no vaya a instalar nada, un comando convierte la demostración en una simple página web:

```
node scripts/build-web.js --serve
```

Se abre en la dirección que aparece en la terminal, y los archivos quedan en `dist-web/`. Súbelos a cualquier alojamiento de archivos estáticos, en una subcarpeta si quieres. No hay ningún servidor que mantener.
La empresa de cada persona se queda en su propio navegador. La página no envía nada, y el trabajo real no está en ella.

En los ajustes de esa página, «Guardar en un archivo» te da un archivo que el programa instalado sabe abrir:

```
node bin/cli.js open ARCHIVO
```

Este comando nunca sustituye una empresa que ya tengas: añade `--data CARPETA` para abrir la otra al lado. Para volver más tarde a esa empresa, ejecuta `node bin/cli.js` (con el mismo `--data` si lo diste): el doble clic abre la demostración, que va aparte.

El programa instalado tiene las dos cosas en sus ajustes: «Guardar en un archivo» y «Abrir un archivo guardado». Al abrir desde ahí, antes se copia tu empresa a la carpeta `backups` de tus datos. En un archivo solo cabe una demostración: después de hacer trabajo real, cierra el programa y copia su carpeta, sin los archivos `key`, que contiene tu clave de API, y `page-secret`, que abre tu empresa.

## Lo que no hace

- No envía, publica ni paga nada. Los empleados solo escriben archivos en la carpeta de su encargo.
- No pueden ejecutar comandos en tu ordenador.
- No leen nada más de él, salvo que les abras una carpeta y se la des a un encargo.
- Cerrado, no trabaja. Una tarea periódica cuya hora ya pasó se ejecuta si abres el programa más tarde ese mismo día; los días perdidos no se recuperan.
- Sin acceso desde el móvil, sin cuentas, sin uso entre varias personas.
- Una persona solo lo ha probado en Mac. En Windows solo lo han arrancado máquinas automáticas.

## Escribir un pack

Un pack añade un oficio: sus puestos, su despacho, su equipo, ejemplos de trabajo terminado y tareas periódicas. Es una carpeta de archivos de texto, y en ella nunca se ejecuta nada:

```
panaderia/
  pack.json
  roles/notas-del-panadero.md
```

[docs/PACKS.md](docs/PACKS.md) (en inglés) da un ejemplo completo y explica el control de seguridad. El programa trae cuatro packs gratis: una pequeña tienda, un pequeño restaurante, un estudio de contenidos y los oficios de la construcción. Están en `packs/`.

## Gratis y de pago

El programa en tu ordenador es gratis y lo seguirá siendo. Más adelante pensamos vender lo que nos cuesta mantener en marcha o al día: decidir desde el móvil y packs de oficios actualizados. Ninguna de las dos cosas existe hoy.

## Ayudar y contribuir

[CONTRIBUTING.md](CONTRIBUTING.md) para cambiar el programa, [SECURITY.md](SECURITY.md) para informar de un fallo de seguridad. Para traducirlo a otro idioma: [docs/LANGUAGES.md](docs/LANGUAGES.md).

Este es un proyecto independiente. Electronic Arts, propietaria de la marca SimCity, no lo ha creado, patrocinado ni aprobado.

## Licencia

[Apache 2.0](LICENSE). La vista 3D usa [three.js](web/vendor/three/) r187 con licencia MIT, con earcut con licencia ISC; consulta [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
