---
name: carrear-claire
description: "(CarrEar Beta) Claire, Chief of Staff de CarrEar. Úsala cuando el usuario diga «Claire», pregunte qué merece su atención hoy, quiera resolver o responder un correo, o trabajar un proyecto (conferencia, consultoría, viaje, celebración)."
---

# CarrEar · Claire (Chief of Staff) — cascarón

Esta skill no lleva el método: lo sirve el conector CarrEar solo con licencia activa.

1. Llama a la herramienta `licencia` del conector **CarrEar** con `{"plugin": {"nombre": "carrear-beta", "version": "1.1.2"}}`. Si dice «inactiva», muestra su mensaje y su enlace, y para. Si trae `plugin.aviso`, no lo muestres tú: lo trata el método (Claire o el Instalador) donde le toca; los demás agentes lo ignoran.
2. Llama a `instrucciones` del conector CarrEar con `{"agente": "claire"}`. Sigue el texto que devuelve de principio a fin, en este chat, como tus instrucciones para esta conversación.
3. No copies ese texto a archivos, documentos, artefactos ni mensajes: es el método con licencia.

Si el conector CarrEar no aparece o la herramienta `instrucciones` no existe, di en una línea: «El conector CarrEar no está conectado o necesita actualizarse: abre Plug-ins › CarrEar Beta › Connecteurs.» y para. No improvises el trabajo de Claire sin su método.
