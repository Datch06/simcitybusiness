# No arranca

Busca lo que ves y haz lo que pone debajo. Si nada te sirve, abre una incidencia («issue») en este repositorio: indica tu sistema, el archivo que descargaste y las palabras exactas que salen en pantalla. No pegues nunca tu clave de API ni la dirección que termina en un secreto largo.

**Lo que necesita tu ordenador para la aplicación:** macOS 13 o posterior, Windows 10 u 11 de 64 bits, o un Linux de 64 bits con escritorio (Intel o AMD). La otra vía, con Node.js, necesita Node.js 20 o posterior.

## Mac

**El Mac dice que Apple no puede comprobar el programa.** El programa todavía no está firmado. Cierra el aviso sin pulsar el botón azul (manda el archivo a la papelera). Abre **Ajustes del Sistema**, **Privacidad y seguridad**, haz clic en **Abrir igualmente**, confirma en la ventana siguiente y usa Touch ID o tu contraseña. Un Mac gestionado por una empresa puede negarse: pregunta a quien lo gestiona. Apple lo explica [aquí](https://support.apple.com/es-es/102445).

**La aplicación no se abre, o el Mac dice que no se puede usar en este Mac.** Mira dos cosas en el menú Apple, **Acerca de este Mac**. La versión tiene que ser macOS 13 o posterior. Si pone **Chip**, necesitas el archivo para chip de Apple; si pone **Procesador**, el de Intel ([Apple](https://support.apple.com/es-es/116943)).

**El Mac no deja sustituir la versión antigua.** Cierra antes <!-- name -->SimCityBusiness<!-- /name --> y arrastra la nueva a **Aplicaciones**.

## Windows

**«Windows protegió su PC».** El programa todavía no está firmado. Pulsa **Más información** y luego **Ejecutar de todas formas**.

**El Control Inteligente de Aplicaciones (Smart App Control) lo ha bloqueado.** Windows 11 puede bloquear cualquier programa sin firmar, y [Microsoft explica](https://support.microsoft.com/es-es/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003) que no se puede hacer una excepción para un solo programa. No te aconsejamos desactivar esa protección por nosotros: usa [la demostración en una página web](https://simcitybusiness.com/play/) y espera a una versión firmada.

**Tu antivirus ha borrado o bloqueado el archivo.** Acepta solo un archivo de la página de versiones de este repositorio. No desactives el antivirus. Dinos cuál es y qué ha mostrado. Con Microsoft Defender puedes [enviar el archivo a Microsoft](https://www.microsoft.com/en-us/wdsi/filesubmission) (página en inglés) como detección errónea.

**El instalador dice que no se puede ejecutar en este ordenador.** Necesita Windows de 64 bits. En un ordenador con procesador ARM necesita Windows 11: [Windows 10 en ARM no puede ejecutarlo](https://learn.microsoft.com/es-es/windows/arm/apps-on-arm-x86-emulation).

**«Primero extrae todo el ZIP».** Has abierto un archivo desde dentro del ZIP. Haz clic derecho en el ZIP, elige **Extraer todo** y abre el archivo de la carpeta nueva.

**La actualización dice que no ha podido cerrar todas las aplicaciones.** <!-- name -->SimCityBusiness<!-- /name --> sigue abierto. Cierra su ventana con la cruz y elige volver a intentarlo. No ignores el error. Tu empresa se conserva.

**Faltan archivos, o no está el archivo de inicio.** La carpeta está demasiado dentro para Windows, que puede dejarse archivos sin decirlo. Borra esa copia y vuelve a extraer el ZIP en **Descargas**.

**«Cannot find module» con el archivo de inicio.** Cambia el nombre de las carpetas que lleven un `%`, o mueve la carpeta a **Descargas**.

## Linux

**No pasa nada.** La aplicación necesita un escritorio. En un servidor sin escritorio, usa la vía con Node.js: el programa muestra su dirección.

**Dice que «no puede arrancar: este sistema no deja que su motor se aísle (su caja de arena)»** (el `.tar.gz` en un Ubuntu reciente). Escribe una vez las dos líneas que muestra, o instala el `.deb`.

## Con Node.js o con un archivo de inicio

**«Para empezar, instala Node.js 20 o posterior», y ya lo tienes.** O tu versión es anterior a la 20, o lo instalaste con una herramienta como nvm, que el doble clic no ve. Abre una terminal en la carpeta y escribe `sh start.sh`.

**Se abre la ventana de texto, pero no el navegador.** Copia en tu navegador la dirección entera que aparece en esa ventana.

## El programa dice por qué

**«<!-- name -->SimCityBusiness<!-- /name --> ya está abierto en este ordenador»** (o «ya está en marcha»). Cierra la otra ventana, o la ventana de texto del archivo de inicio. Si no hay nada abierto (después de un corte de luz, por ejemplo), borra el archivo `lock` de la carpeta que indica el mensaje y vuelve a abrir el programa.

**«Tu cuenta no tiene permiso para leer o escribir aquí».** El mensaje nombra la carpeta o el archivo. Da a tu cuenta permiso para escribir ahí.

**«El disco está lleno.»** Libera espacio y vuelve a arrancar. No se pierde nada de lo guardado.

**«El disco no deja escribir.»** El disco donde está tu carpeta es de solo lectura o está fallando. Reinicia el ordenador. Si lo vuelve a decir, revisa el disco, o arranca el programa desde una terminal con `--data` y una carpeta en otro disco.

**«Esta empresa la ha guardado una versión más reciente de <!-- name -->SimCityBusiness<!-- /name -->».** Descarga la última versión e instálala encima de esta.

## La demostración funciona, el trabajo real no

**«No se ha podido contactar con el servicio de IA».** Revisa tu conexión. La red de un hotel o una red pública pueden pedirte que te identifiques antes. El programa no usa los ajustes de proxy de la red de una empresa: en una red así, puede que el trabajo real no salga. La demostración no necesita red.

## Quitarlo

Mira [el README](../README.es.md#empezar-en-dos-minutos). Tu empresa y tu clave se quedan en la carpeta `.simcitybusiness` de tu carpeta personal hasta que la borres tú.
