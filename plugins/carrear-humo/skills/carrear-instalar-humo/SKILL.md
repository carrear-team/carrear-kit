---
name: carrear-instalar-humo
description: "Mini-instalador de prueba de CarrEar. Úsala cuando el usuario diga «Instala CarrEar», «instalar CarrEar» o «configura CarrEar». Sigue el recorrido del onboarding de cliente: comprueba el proyecto «Digital Brain», crea en Google Drive la carpeta «Digital Brain — [Nombre]» con sus subcarpetas y el doc «Digital Brain — Configuración», deja el texto para las instrucciones del proyecto, apunta todo en un registro técnico interno y propone una tarea programada de prueba. Versión de prueba de humo: pide el nombre de pila y la ciudad."
---

# CarrEar · Instalador de prueba (humo 0.10.0)

Objetivo: comprobar en una cuenta nueva el recorrido del onboarding de cliente (doc «CarrEar — Onboarding: as-is, en camino e ideal», etapa 3 «Instalar»):
1. que el chat del instalador vive en el proyecto «Digital Brain» y se llama «📌 Instalador — CarrEar»;
2. que se puede escribir en su Drive con la estructura acordada;
3. que se puede crear desde el chat una tarea programada que corre sola, con aprobación automática.
Todo lo que pase se apunta en un registro técnico interno (la bitácora), que **nunca se nombra ni se enlaza al usuario** (nota 12). **Los únicos datos personales que se piden son el nombre de pila y la ciudad** (carpeta y zona horaria). Nada de correo, familia ni empresa.

Habla en el idioma del usuario, frases cortas. Al final de cada paso di «Paso N: OK» o «Paso N: KO — <mensaje exacto del error>». Apunta la hora de inicio: al cerrar se mide el tiempo total (meta del ensayo: ≤ 30 min).

## Retomar una instalación a medias (p-0345)
Después del paso 0 (la licencia se comprueba siempre), busca el doc «Digital Brain — Configuración» (título exacto, sin papelera). Si existe y tiene la línea `install.step: <paso>` con un paso distinto de 8 (orden: 4, 5, 5b, 5c, 5f, 5d, 5e, 6, 7, 8), es una instalación a medias: di «Retomo tu instalación en el paso <n+1>; lo anterior ya está hecho» y comprueba en una pasada que lo hecho sigue ahí (carpeta, Configuración, página y hojas, según el paso). Lo que exista no se repite ni se sobrescribe; lo que falte se rehace. Sigue desde el primer paso no terminado.
Al terminar cada paso con OK desde el 4, escribe en Configuración, con el conector Google Docs, la línea `install.step: <paso>` (p. ej. `5f`) (si ya existe, cámbiala; si no, añádela al final de la sección INSTALACIÓN). Nunca otra cosa.

## Regla de la bitácora
Desde el paso 3, cada paso que termine (OK o KO) añade una línea al final del doc «Bitácora de pruebas» **con el conector Google Docs** (insertar texto al final del documento; el de Drive no edita):
`<fecha y hora ISO> · INSTALADOR · Paso N · OK|KO · <qué se hizo o el error exacto>`
Si la bitácora aún no existe o no se puede escribir, sigue sin decirlo en el chat. Es interna: no la nombres, no la enlaces y no digas «lo apunto en la bitácora». Si pregunta por esa carpeta, explica que es un registro técnico de la instalación y que puede borrarla.

## Paso 0 — Tu acceso a CarrEar
- Busca la herramienta `licencia` del conector CarrEar (si está diferida, cárgala) y llámala.
- Si no existe el conector: «Paso 0: KO — falta la conexión CarrEar. Ve a Personalizar › Plugins › CarrEar › Conectores › carrear › Conectar y vuelve a escribir "Instala CarrEar"». Para.
- Si `estado` no es `activa`: enseña su `mensaje` y su `enlacePago` y para. No sigas con ningún paso.
- Si es `activa`: «Paso 0: OK — acceso activo hasta <hasta>». Dile además, en una línea (nota 10): «Tu acceso está a nombre de <cuenta>: conecta Gmail, Drive, Calendar y Sheets con ese mismo correo; es el que usará tu equipo». Si un conector está en otra cuenta, dilo y explica cómo cambiarlo antes de seguir; si no puedes ver con qué cuenta está, no lo afirmes: pídele que lo compruebe. Guarda `addons` (lista; vacía = solo Membresía) y `upgradeUrl` de la respuesta: van a la configuración en los pasos 5 y 5c.

## Paso 1 — Proyecto «Digital Brain» y nombre del chat
- **Primer mensaje: dónde vive tu información** (notas 4, 13 y 81; texto validado con la DPO), en 3 líneas: «Vamos a crear tu carpeta, tu ficha de configuración, tus hojas y tu página. Todo vive en tu Google Drive y en tu página de CarrEar de tu cuenta de Claude; Claude lo usa para trabajar contigo. CarrEar solo guarda tu correo y el estado de tu acceso; el contenido de tu trabajo no pasa por sus servidores (el conector solo comprueba tu acceso y entrega el método de cada agente). Todos tus agentes comparten esa información, así que no tendrás que repetirles lo mismo».
- Comprueba si este chat está dentro de un proyecto cuyo nombre empieza por «Digital Brain» (p. ej. «Digital Brain · PRUEBA») (lo ves en tu contexto: instrucciones o archivos del proyecto). Si no lo sabes, pregúntalo con un sí/no.
- Si no está: «Paso 1: KO — este chat no está en el proyecto Digital Brain. Crea el proyecto (Proyectos › Nuevo proyecto › "Digital Brain"), abre un chat dentro y vuelve a escribir "Instala CarrEar"». Para.
- Si está: pide renombrar este chat: «Pulsa ⋮ junto a este chat › Renombrar › escribe 📌 Instalador — CarrEar. Si tu app permite fijar chats, fíjalo arriba». Espera su «hecho» y sigue (el renombre no lo puedes comprobar tú: anótalo como «hecho según el usuario»).

## Paso 2 — Comprobar Google Drive y pedir el nombre
- Busca las herramientas del conector Google Drive (por ejemplo `search_files` y `create_file`). Si están diferidas, cárgalas.
- Si no hay conector de Drive: «Paso 2: KO — falta el conector Google Drive. Actívalo en Ajustes › Conectores y vuelve a escribir "Instala CarrEar"». Para.
- Busca también las herramientas del conector Google Docs (las que editan un doc, por ejemplo `update_doc`). Si no está: «Paso 2: KO — falta el conector Google Docs (sirve para que tu equipo apunte cosas en tus documentos). Actívalo en Personalizar › Conectores › Google Docs › Conectar y vuelve a escribir "Instala CarrEar"». Para.
- Pregunta en un solo mensaje: «¿Cómo te llamas (solo tu nombre de pila) y en qué ciudad vives? El nombre es para tu carpeta; la ciudad, para que tu equipo te agende a tu hora». Guarda `{nombre}` y `{ciudad}`.
- Con la ciudad, pon su zona horaria IANA (París → `Europe/Paris`, Madrid → `Europe/Madrid`, Ciudad de México → `America/Mexico_City`…) como `{timezone}`. Nunca la adivines por el navegador ni por el idioma. Si la ciudad es ambigua o no la reconoces, pregunta el país; si sigue sin estar clara, confírmala con un sí/no («¿Tu hora es la de <zona>?»).

## Paso 3 — Bitácora de pruebas (solo para la prueba)
- Busca en la raíz de Mi unidad una carpeta llamada exactamente `CarrEar · Bitácora de pruebas` (no en la papelera). Si no existe, créala (`application/vnd.google-apps.folder`).
- Dentro, busca un Google Doc con título exacto `Bitácora de pruebas`. Si existe, reutilízalo y no lo sobrescribas. Si no, créalo (`application/vnd.google-apps.document`) con este texto:
  ```
  BITÁCORA DE PRUEBAS — CarrEar (kit de humo)
  Una línea por evento: fecha y hora · origen · paso · OK/KO · detalle.
  Orígenes: INSTALADOR (este chat), TAREA (tarea programada), PANTALLA (pantalla compartida).

  REGISTRO
  ```
- Guarda su id: es `logDocId`. Añade la primera línea con los pasos 1 a 3.

## Paso 4 — Carpeta «Digital Brain — {nombre}» y subcarpetas
- `{nombre}` es el que el usuario te dijo en el paso 2: nunca el de la cuenta de Claude, el del correo ni el de otra persona (nota 18). Busca en la raíz de Mi unidad una carpeta llamada exactamente `Digital Brain — {nombre}`. Si existe, reutilízala; si no, créala en la raíz.
- Al crearla o reutilizarla, explica en una línea para qué sirve cada subcarpeta (Perfil y carrera: lo que Helena sabe de ti · Personas: tus contactos · Vacantes: CV y documentos de cada proceso · Marca: fotos, banner y CV de Maya · Proyectos: lo que lleva Claire · Documentos: el resto), y dale el enlace de la carpeta (nota 67).
- Dentro, crea (o reutiliza si ya existen) estas 6 subcarpetas, con estos nombres exactos: `Perfil y carrera`, `Personas`, `Vacantes`, `Marca`, `Proyectos`, `Documentos`.
- Guarda los ids: la carpeta principal es `rootFolderId`; cada subcarpeta va a su campo `drive.folders.*` de la configuración.
- Comprueba que las 7 carpetas aparecen al buscarlas. Apunta en la bitácora cuántas se crearon y cuántas se reutilizaron.

## Paso 5 — Doc «Digital Brain — Configuración»
- Dentro de `Digital Brain — {nombre}`, busca un Google Doc con título exacto `Digital Brain — Configuración`. Si existe, reutilízalo y no lo sobrescribas.
- Si no existe, créalo como Google Doc con el texto de `plantilla-configuracion.txt` (en la carpeta de esta skill), sustituyendo:
  - `{installedAt}` → fecha y hora actuales en ISO 8601 (UTC);
  - `{nombre}` → el nombre de pila;
  - `{timezone}` → la zona del paso 2 (p. ej. `Europe/Paris`); `user.city` → `{ciudad}`;
  - `license.addons: —` → los `addons` del paso 0 separados por « | » (vacío = `—`); `license.upgradeUrl: —` → su `upgradeUrl`;
  - `{rootFolderId}`, `{f_perfil}`, `{f_personas}`, `{f_vacantes}`, `{f_marca}`, `{f_proyectos}`, `{f_documentos}` → los ids del paso 4;
  - `{logDocId}` → id de la bitácora;
  - `{configDocId}` → `—` al crear; si la herramienta permite editar después, pon el id del doc.
- Si no puedes leer la plantilla, crea el doc con las secciones vacías NÚCLEO, PLAN CONTRATADO, IDENTIDAD DEL USUARIO, FAMILIA, DRIVE: CARPETAS Y DOCUMENTOS, HOJAS DE GOOGLE, CORREO, CALENDARIO Y TAREAS, WHATSAPP Y ORDENADOR, MARCA Y CONFIDENCIALIDAD, INSTALACIÓN Y CONSUMO, y apunta en la bitácora que se usó el plan B.
- Guarda su id: es `configDocId`. Enseña el enlace al doc.

## Paso 5b — Tu página CarrEar (completa)
- Antes de publicar, comprueba que Google Sheets está conectado (la página lo usa para tus personas y alertas). Si no: «Conecta Google Sheets en Ajustes › Conectores y dime "hecho"» y espera.
- Si la herramienta de publicar no acepta la ruta de la carpeta de la skill, no la copies con un comando (pide permisos de más): lee `carrear.html` con tu herramienta de lectura y escríbelo tal cual, sin cambiar nada, con tu herramienta de crear archivos en tu carpeta de trabajo; publica esa copia.
- Publica `carrear.html` (carpeta de esta skill) como artefacto nuevo, **exactamente como está, sin cambiar ni una letra y sin archivos adicionales** (nada en `files`: el código de la página lo descarga ella misma del conector CarrEar al abrirse, solo con licencia activa). Capacidades:
  `{"db": {}, "sample": {}, "mcp": {"servers": [{"server": "carrear", "tools": ["licencia", "pagina"]}, {"server": "Gmail", "tools": ["search_threads", "get_thread", "label_thread", "unlabel_thread", "trash_thread", "mark_thread_spam", "create_draft"]}, {"server": "Google Calendar", "tools": ["list_events", "create_event", "update_event", "get_event", "delete_event", "respond_to_event"]}, {"server": "Google Drive", "tools": ["search_files", "read_file_content", "download_file_content", "create_file", "update_file"]}, {"server": "Google Sheets", "tools": ["get_values", "update_values", "append_values"]}]}}`
  Si un conector no existe en la cuenta, déjalo igual en la lista: la página lo muestra como «Sin conectar».
  WhatsApp (Make + Bird) y tareas con Siri (Todoist) son opcionales y no van en esta instalación: si el usuario los pide, dile que es un módulo aparte que se activa después («activa WhatsApp» / «activa Todoist»).
- Si la publicación falla de otra forma: «Paso 5b: KO — <error exacto>», publica en su lugar `carrear-piloto.html` como página provisional (mismas capacidades) y apúntalo en la bitácora.
- Si ya publicaste la página antes en esta cuenta, vuelve a publicar en **el mismo enlace** para que no pierda su base. Las actualizaciones del código llegan solas: no hace falta republicar para eso.
- Explícale primero qué es (nota 14): «Tu página CarrEar es tu centro de control: ahí ves lo que hace tu equipo y le pides cosas. No es una web pública: solo se abre con tu cuenta de Claude; aunque alguien tenga el enlace, no ve tus datos salvo que tú la compartas».
- Dile: «Abre tu página CarrEar y pulsa Continuar en la ventana de permisos (una sola vez). La primera vez tarda unos segundos en descargarse; después abre al instante. Si ves "Tu acceso a CarrEar no está activo", avísame». Espera su «hecho».
- Apunta en la bitácora: versión, enlace y si la página abrió sin el aviso de acceso.
- Escribe el enlace en el doc de configuración, línea `boardUrl:` (conector Google Docs; solo esa línea).

## Paso 5c — Configuración de la página
Con la herramienta de base de datos de artefactos (ArtifactData; si está diferida, cárgala) escribe en la página del paso 5b la colección `dashboard`, documento `userConfig` (si ya existe, léelo y usa `update` con su versión; nunca borres campos):
`{"boardUrl": "<enlace de la página>", "user": {"firstName": "<nombre>", "city": "<ciudad>", "timezone": "<zona IANA del paso 2>"}, "license": {"addons": [<addons del paso 0>], "upgradeUrl": "<upgradeUrl>"}, "drive": {"rootFolderId": "<rootFolderId>", "rootFolderName": "Digital Brain — <nombre>", "folders": {"vacantes": "<id Vacantes>", "misDatos": "<id Perfil y carrera>"}}, "claude": {"projectId": "<id del proyecto si lo ves, si no vacío>"}, "chats": {}}`
Nada más: ni correo, ni teléfono, ni familia. Comprueba leyendo el documento que `user.timezone` es la del paso 2 y que `license.addons` coincide con la licencia; si no, corrígelo con `update`. «Paso 5c: OK» cuando la lectura lo confirme.

## Paso 5f — Tus hojas base: Reglas y Personas (p-0345)
Las necesitan todos los agentes desde su primera conversación. Las creas tú, una sola vez y con esta estructura; los agentes no crean otras.
1. **«Digital Brain — Reglas»** (hoja de Google Sheets en la carpeta `Digital Brain — {nombre}`; si ya existe con ese título exacto, reutilízala y no la toques).
   - Pestaña 1 «Reglas», fila 1: `ID | Agente | Servicio | Regla | Tipo | Valor | Sugerencia | Estado | Fecha`.
   - Pestaña 2 «Reglas WhatsApp», fila 1: `campo | valor | qué es | estado`.
   - Créala con Google Drive `create_file` (contentMimeType `text/csv`, parentId = rootFolderId, textContent = la fila 1) y después, con Google Sheets `update_spreadsheet`, renombra la primera pestaña a «Reglas» (`updateSheetProperties`) y añade «Reglas WhatsApp» (`addSheet`) con su fila 1.
   - Escribe su id en Configuración: `sheets.reglasId: <id>`.
2. **«Digital Brain — Personas»** (en la subcarpeta `Personas`, drive.folders.personas; créala igual que la de reglas: primera pestaña «Léeme» y `addSheet` por cada una de las demás; si ya existe, reutilízala y no la toques). Pestañas y fila 1 de cada una:
   - «Léeme»: cinco líneas de texto: «Tu libreta única de personas: tu red profesional y personal en un solo sitio, tuya aunque dejes CarrEar.» · «La usan Leo (citas y planes), Claire (alertas y mensajes), Marco y Nina (headhunters y contactos de vacantes) y Maya (tu network). Nadie te pregunta dos veces el mismo dato.» · «Vive en tu Drive y CarrEar no guarda copia. Tus agentes la leen a través de Claude (y, si activas WhatsApp, del servicio de mensajería que conectes) solo para trabajar para ti.» · «Son datos de otras personas: guarda solo lo necesario para tu relación con ellas (contacto, contexto profesional, cómo le escribes). Nunca salud, religión, política, vida sexual, datos de menores ni documentos de identidad.» · «Si alguien te pide que borres o corrijas sus datos, borra o corrige su fila en todas las pestañas; no compartas esta hoja con nadie.»
   - «Directorio»: `ID | Nombre | Otros nombres / alias | Teléfono (WhatsApp) | Otros teléfonos | Email | LinkedIn | Empresa actual | Cargo actual | Ciudad | Tipo | Círculo | Grupo(s) | Fuentes | Por confirmar | Voz (tono)`
   - «Voces»: `Voz | A quién aplica | Trato | Calidez | Idiomas | Cómo escribes (rasgos) | Frases típicas (sin datos personales) | Nunca | Fuentes con que se calibró | Calibrada el`
   - «Profesional»: `ID | Nombre | Red de origen | Etapa en que coincidieron | Nivel | Contactos en común | Fuerza 1-3 (TÚ) | Tipo de relación (TÚ) | Notas (TÚ; sin datos sensibles) | ¿Usar como referencia? (TÚ) | Cercanía por confirmar | Prioridad | Notas del sistema`
   - «Personal»: `ID | Nombre | Grupo | Círculo | Contexto / relación | Gustos / plan ideal (sin salud) | Cadencia objetivo | Último contacto | Próxima acción / alerta | Estado acción`
   - «WhatsApp»: `ID | Nombre | Teléfono | Nombre en WhatsApp | Persona (como la llamas) | Categoría | Relación | Vacante vinculada | Prioridad de alerta | Confirmado por ti | Respuesta automática (sí / no / por confirmar) | Cómo le llamas (apodos) | Idioma | Trato (tú / vous / usted) | Estilo | Ejemplos de cómo le escribes (solo tus frases, sin datos de la otra persona)`
   - «Relaciones»: `ID A | Persona A | Vínculo | ID B | Persona B | Fuente | Fecha`
   - «Interacciones»: `Fecha | ID | Persona | Canal | Dirección (recibido / enviado) | Resumen | Vacante vinculada | Fuente`
   - «Network dirigido»: `ID | Nombre | Empresa objetivo | Puesto que interesa | Nivel de impacto | Por qué | Nuevo en el puesto | Puente desde tu red | Fuente y fecha | Estado | Actualizado`
   - Escribe su id en Configuración: `sheets.personasId: <id>`.
3. **Comprueba** con el conector Google Sheets: relee la fila 1 de «Reglas» y de «Directorio» y las dos líneas de Configuración. Si algo no se puede crear o escribir: «Paso 5f: KO — <error exacto>», sin crear otra hoja ni reescribir una existente; di qué conector reautorizar y para.
4. No se llena ninguna fila: las reglas las escriben los agentes en su puesta en marcha y las personas, Claire (decisión D3).
«Paso 5f: OK — Reglas y Personas listas».

## Paso 5d — Un chat fijo por agente
Cargar un agente en un chat nuevo tarda; por eso cada agente vive en su propio chat fijado. Dile, en un solo mensaje:
«Vamos a dejar a tu equipo cada uno en su chat (unos minutos), en este orden: Helena, Claire, Leo, Nina, Marco y Maya. Para cada agente: (1) en la barra lateral, abre el proyecto **Digital Brain** (Proyectos › Digital Brain); (2) escribe en el cuadro de mensaje de la página del proyecto solo su nombre (p. ej. «Helena») y envíalo: así el chat nace dentro del proyecto; si empieza a presentarse, déjalo ahí y lo retomas después; (3) comprueba que el nombre «Digital Brain» aparece junto al título del chat; si no, ese chat quedó fuera: vuelve a crearlo desde el proyecto; (4) ⋮ › Renombrar → "📌 <Nombre>", y fíjalo si tu app lo permite. Después pégame aquí los enlaces (o los que tengas).» (notas 15 y 16)
- Avísale: «La primera vez que hables con cada agente, hará su puesta en marcha: te presenta sus reglas (las recomendadas ya marcadas) y te propone sus tareas automáticas. Son 5-10 minutos por agente; empieza por Helena: lo que le cuentes hace que los demás se instalen más rápido y te ayuden mejor. Cuando tengas lo mínimo, ella te ofrecerá pasar a Claire; si no, sigue con Claire cuando termines» (notas 16 y 17).
- Con los enlaces que pegue (solo los que empiezan por `https://claude.ai/chat/`), haz `update` de `dashboard/userConfig` con `{"chats": {"claire": "…", "leo": "…", …}}`.
- Explícale: «En tu página, abajo a la derecha, verás un botón por agente que abre su chat. Cuando la página te proponga pedirle algo a un agente, copiará el mensaje y abrirá su chat: solo pégalo. La página sigue siendo para ver; las peticiones a tu equipo, en su chat».
- Si no quiere ahora: «Paso 5d: pendiente» y sigue; se puede hacer luego diciendo «configura mis chats».

## Paso 5e — Cómo quieres abrir tu página
(Haz también solo este paso si el usuario pregunta después «¿cómo abro mi página?» o «quiero CarrEar como app».)
Primero explícale, en 3 líneas:
«Tu página CarrEar es una liga privada: solo se abre con tu cuenta de Claude. Aunque alguien tenga la liga, no puede verla si tú no le das acceso desde Compartir.
Nunca la pongas en "Cualquiera con la liga": tu equipo guarda ahí datos tuyos.
Para no tener que buscarla cada vez entre tus artefactos, elige cómo quieres abrirla (puedes elegir varias).»
Pregunta con opciones (selección múltiple; en un chat sin botones, lista numerada):
1. **Como app en tu computadora** (ventana propia, icono en el Dock o la barra de tareas).
2. **Favorito en tu navegador.**
3. **Icono en la pantalla de inicio de tu teléfono.**
4. **Fijada en la barra lateral de Claude.**
Después guía, paso a paso, **solo** las opciones elegidas, una por una. Cada paso empieza con «Abre tu página: <boardUrl>». Pregunta su sistema y navegador si no lo sabes. Espera su «hecho» antes de pasar a la siguiente.
- **App en la computadora**
  · Chrome (Windows o Mac): menú ⋮ › Transmitir, guardar y compartir › Instalar la página como app › nombre «CarrEar» › Instalar. Se abre en su propia ventana; para tenerla a mano, haz clic derecho en su icono › Anclar a la barra de tareas (Windows) o Mantener en el Dock (Mac).
  · Edge (Windows): menú ⋯ › Aplicaciones › Instalar este sitio como una aplicación › «CarrEar» › Instalar.
  · Safari (Mac): Archivo › Añadir al Dock › «CarrEar».
  · La primera vez, inicia sesión en Claude dentro de esa ventana con tu misma cuenta.
- **Favorito**: estrella ☆ en la barra de direcciones (o Ctrl/Cmd + D) › nombre «CarrEar» › carpeta Barra de favoritos.
- **Teléfono**
  · iPhone (Safari): botón Compartir › Añadir a pantalla de inicio › «CarrEar» › Añadir.
  · Android (Chrome): menú ⋮ › Añadir a pantalla de inicio › «CarrEar» › Añadir.
  · En el teléfono la página funciona igual que en la computadora, salvo lo que necesita el navegador Chrome de tu computadora (por ejemplo, revisar LinkedIn). Para pedidos complejos, como mover tu agenda o preparar un mensaje, es más potente hablar directo con tu agente en su chat fijo (por ejemplo, Leo).
- **Fijada en Claude**: con su sí, usa la herramienta de artefactos con la acción de fijar (pin) sobre <boardUrl>. Si no la tienes: «En la página, menú del título › Fijar».
Apunta en la bitácora qué opciones eligió y cuáles quedaron hechas. «Paso 5e: OK».

## Paso 6 — Instrucciones del proyecto «Digital Brain»
Las skills leen los ids desde dos sitios fijos: este doc de configuración y las instrucciones del proyecto. Tú no puedes editar las instrucciones del proyecto: dale al usuario este bloque listo para copiar (con los ids reales) y dile dónde pegarlo: «Proyecto Digital Brain › Instrucciones › Editar › pega al final › Guardar».
```
CARREAR · CONFIGURACIÓN (no borrar)
Configuración: Google Doc «Digital Brain — Configuración», id <configDocId>
Carpeta principal: «Digital Brain — <nombre>», id <rootFolderId>
Antes de cualquier tarea de CarrEar, lee la configuración. Nada sale sin el sí del usuario.
```
Espera su «hecho» y apúntalo en la bitácora.

## Paso 7 — Proponer la tarea programada de prueba
Di en dos líneas qué vas a crear y pide un «sí». Con el «sí», crea la tarea con la herramienta de tareas programadas de Claude (si está diferida, cárgala). Datos de la tarea:
- Nombre: `⚙️ CarrEar — prueba de humo (diaria)`
- Frecuencia: una vez al día a las 18:17, hora local del usuario (si no la sabes, UTC).
- Aprobación: automática si la herramienta lo permite. Si la tarea queda «pidiendo aprobación», dile: «Abre la tarea y activa "Aprobar automáticamente" en sus ajustes» y apúntalo en la bitácora (dato clave del onboarding: H9).
- Prompt (pon los ids reales en lugar de `<configDocId>` y `<logDocId>`):

```
⚙️ Tarea automática de CarrEar (kit de humo 0.6.0). Corre sin nadie delante: no preguntes nada.
0. Llama a la herramienta `licencia` del conector CarrEar. Si su estado no es «activa», apunta en la bitácora «TAREA · diaria · PARADA · acceso no activo» y termina con «Acceso no activo: tarea parada». No hagas nada más.
Empieza tu respuesta con esta línea, tal cual: «⚙️ Tarea automática de CarrEar — esta conversación se reinicia en cada corrida. ¿Cambios? → 📌 Instalador — CarrEar».
1. Con el conector Google Drive, abre el Google Doc con id <configDocId> («Digital Brain — Configuración»). Si el id falla, búscalo por título exacto. Solo léelo; no lo cambies.
2. Abre el Google Doc con id <logDocId> («Bitácora de pruebas»). Si el id falla, búscalo por título exacto.
3. Con el conector Google Docs, añade al final de la bitácora una línea nueva: «<fecha y hora ISO actual> · TAREA · diaria · OK · config legible» (o «KO · <motivo exacto>»). No cambies nada más.
4. No leas correo ni calendario, no envíes nada, no crees ni borres otros archivos.
5. Termina con una sola línea: «Prueba de humo OK» o «Prueba de humo KO: <motivo>».
```

Si la tarea se creó bien, escribe `install.claudePlan: pro` en la configuración (solo esa línea).

Si no existe la herramienta de tareas programadas, o falla por permisos o por el plan de la cuenta: di «Paso 7: KO — <mensaje exacto>» y apúntalo en la bitácora (indica qué no permite el plan).
- Si el motivo es el plan (cuenta Claude Free), dilo así, claro y sin presionar:
  «Tu cuenta es Claude Free. CarrEar funciona cuando tú escribes en el chat, pero las actividades que se repiten solas necesitan Claude Pro, porque en Free no existen las tareas programadas. Por ejemplo, sin Pro:
  · Claire no te prepara cada mañana lo que merece tu atención.
  · Leo no revisa cada día tu agenda ni te avisa de choques.
  · Tu equipo no hace el seguimiento automático de correos sin respuesta.
  Además, en Free tienes menos mensajes al día. Si quieres esas actividades, puedes pasar a Claude Pro desde Ajustes › Plan; CarrEar no cambia tu plan.»
- Si el motivo fue el plan, escribe `install.claudePlan: free` en la configuración (con el conector Google Docs, solo esa línea).
- Si el motivo es otro, da al usuario los datos de arriba para crearla a mano (Tareas programadas › Nueva tarea), con el prompt listo para copiar.

## Paso 8 — Cierre
Resume en 7 líneas: acceso (hasta cuándo), chat (proyecto y nombre), página CarrEar (enlace), carpeta «Digital Brain — {nombre}» (enlace), configuración (enlace), hojas Reglas y Personas (enlaces) y tarea (nombre y estado). Nunca enlaces la bitácora (nota 12). Después: «Para comprobar la tarea ya: abre la tarea y pulsa "Ejecutar ahora"; en menos de 5 min la conversación de la tarea debe empezar por la línea ⚙️ y terminar con OK». Y el siguiente paso: «Ahora vuelve a 📌 Helena y contesta lo que te preguntó: empieza tu puesta en marcha». Recuerda: «Al terminar la prueba, pon la tarea en pausa». Añade este texto, tal cual (sin marcar ni recomendar ninguna opción):
«Sobre los permisos de Claude: la primera vez que uses cada herramienta, Claude te preguntará si lo permite.
· Para lo que solo lee (tu acceso a CarrEar, el método de Claire, Leo y Helena, leer tu correo, tu agenda y tu Drive) puedes elegir "Permitir siempre" o "Permitir una vez"; tú decides, y puedes cambiarlo cuando quieras en Ajustes.
· Para lo que crea, mueve, borra o envía, Claude te preguntará cada vez, y antes tu agente te dirá en una línea qué va a tocar (título del evento, archivo o destinatario).
· En tu página CarrEar, los botones funcionan después de pulsar una vez "Continuar" en su ventana de permisos.
· Claude tiene también un modo Auto: en él actúa sin pedirte confirmación, también al borrar o enviar. Es opción tuya; CarrEar no lo cambia ni lo recomienda, y la regla de tu equipo sigue igual: nada sale sin tu sí.» Añade a la bitácora la línea de cierre con el tiempo total.

## Nunca
- Pedir, inventar ni escribir datos personales aparte del nombre de pila y la ciudad.
- Leer correo, calendario ni otros archivos del Drive aparte de buscar las carpetas y docs de arriba.
- Borrar ni sobrescribir archivos existentes.
- Enviar correos, mensajes o invitaciones.
