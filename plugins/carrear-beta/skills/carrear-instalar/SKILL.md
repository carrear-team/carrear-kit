---
name: carrear-instalar
description: "(CarrEar Beta) Instalador de CarrEar (canal Beta). Úsala cuando el usuario diga «Instala CarrEar», «instalar CarrEar», «configura CarrEar», «Actualiza CarrEar», «actualizar CarrEar» o quiera retomar una instalación a medias o poner al día su CarrEar. Crea su carpeta, su configuración, sus hojas y su página CarrEar, y deja a cada agente en su chat."
---

# CarrEar · Instalador (Beta) — cascarón

Esta skill no lleva el método: lo sirve el conector CarrEar con licencia activa y en la versión de su cuenta, igual que a los agentes. En esta carpeta solo están los archivos que el método publica (`carrear.html` y, si hace falta, `carrear-piloto.html`).

1. Llama a la herramienta `licencia` del conector **CarrEar** con `{"plugin": {"nombre": "carrear-beta", "version": "1.1.3"}}`. Si dice «inactiva», muestra su mensaje y su enlace, y para. Si trae `plugin.aviso`, no lo muestres tú: lo trata el método (Claire o el Instalador) donde le toca; los demás agentes lo ignoran.
2. Llama a `instrucciones` del conector CarrEar con `{"agente": "instalador"}`. Sigue el texto que devuelve de principio a fin, en este chat. Cuando diga «carpeta de esta skill», es esta carpeta.
3. No copies ese texto a archivos, documentos, artefactos ni mensajes: es el método con licencia.

Si el conector CarrEar no aparece, la herramienta `instrucciones` no existe o devuelve «Agente desconocido: instalador», di en una línea: «El conector CarrEar Beta no está conectado o necesita actualizarse: abre Plugins › carrear-beta › Conectores.» y para. No improvises la instalación sin su método.
