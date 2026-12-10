# Escenas del vídeo de instalación de My CarrEar (solo tarjetas, sin voz) en EN / ES / FR.
# Cada escena: chip, título, maqueta (tipo + datos) y texto de la banda inferior.
# Etiquetas de claude.ai: FR comprobadas en pantalla el 9-dic-2026; EN según la documentación
# y las capturas de Eric; ES las que Eric vio («Configuración», «Plugins», «Agregar»,
# «Agregar marketplace») y el resto supuestas (ver LABELS_UNVERIFIED).

MKT = "carrear-team/carrear-kit"
# Nombre con el que el plugin aparece en Claude (el «name» de marketplace.json); Beta muestra «carrear-beta» (la página lo dice).
PLUGIN = "carrear"

L = {
 "en": dict(
  chip_before="Before", chip_start="Start", chip_tip="Tip", chip_s1="Step 1", chip_s2="Step 2", chip_s3="Step 3", chip_done="Done",
  new="New chat", search="Search", projects="Projects", artifacts="Artifacts", tasks="Scheduled tasks", plugins="Plugins",
  add="Add", import_="Upload plugin", custom="Add custom connector", create="Create plugin", addmkt="Add marketplace", managemkt="Manage marketplaces",
  browse_src="Browse Anthropic sources", browse_src_d="Plugin marketplaces curated by Anthropic and its partners",
  from_repo="Add from a repository", from_repo_d="Sync a plugin marketplace from a GitHub repository or a Git URL",
  url="URL", url_hint="A GitHub owner/repo or a Git repository URL.", cancel="Cancel", sync="Sync",
  your_plugins="Your plugins", from_mkts="From your marketplaces", see_all="See all", plugin_desc="Your career team: Claire, Leo, Helena, Nina, Marco and Maya.",
  connectors_and_skills="Connector and skills", finish="Finish setup", connect="Connect", allow="Allow",
  sync_auto="Sync automatically", check_upd="Check for updates", all="All", connectors="Connectors", skills="Skills",
  google_t="CarrEar wants to access your account", google_s="Signing in with Google",
  new_project="New project", project_name="Digital Brain", type_here="Install CarrEar", installer="Install CarrEar",
  always="Always allow",
 ),
 "es": dict(
  chip_before="Antes", chip_start="Inicio", chip_tip="Consejo", chip_s1="Paso 1", chip_s2="Paso 2", chip_s3="Paso 3", chip_done="Listo",
  new="Nuevo chat", search="Buscar", projects="Proyectos", artifacts="Artefactos", tasks="Tareas programadas", plugins="Plugins",
  add="Agregar", import_="Importar un plugin", custom="Agregar un conector personalizado", create="Crear un plugin", addmkt="Agregar marketplace", managemkt="Gestionar marketplaces",
  browse_src="Explorar las fuentes de Anthropic", browse_src_d="Marketplaces de plugins seleccionados por Anthropic y sus socios",
  from_repo="Agregar desde un repositorio", from_repo_d="Sincroniza un marketplace de plugins desde un repositorio de GitHub o una URL de Git",
  url="URL", url_hint="Un owner/repo de GitHub o la URL de un repositorio Git.", cancel="Cancelar", sync="Sincronizar",
  your_plugins="Tus plugins", from_mkts="De tus marketplaces", see_all="Ver todo", plugin_desc="Tu equipo de carrera: Claire, Leo, Helena, Nina, Marco y Maya.",
  connectors_and_skills="Conector y skills", finish="Terminar la configuración", connect="Conectar", allow="Permitir",
  sync_auto="Sincronizar automáticamente", check_upd="Buscar actualizaciones", all="Todos", connectors="Conectores", skills="Skills",
  google_t="CarrEar quiere acceder a tu cuenta", google_s="Inicia sesión con Google",
  new_project="Nuevo proyecto", project_name="Digital Brain", type_here="Instala CarrEar", installer="Instala CarrEar",
  always="Permitir siempre",
 ),
 "fr": dict(
  chip_before="Avant", chip_start="Départ", chip_tip="Astuce", chip_s1="Étape 1", chip_s2="Étape 2", chip_s3="Étape 3", chip_done="C'est prêt",
  new="Créer", search="Rechercher", projects="Projets", artifacts="Artéfacts", tasks="Tâches planifiées", plugins="Plug-ins",
  add="Ajouter", import_="Importer un plug-in", custom="Ajouter un connecteur personnalisé", create="Créer un plug-in", addmkt="Ajouter une marketplace", managemkt="Gérer les marketplaces",
  browse_src="Parcourir les sources Anthropic", browse_src_d="Marketplaces de plug-ins sélectionnées par Anthropic et ses partenaires",
  from_repo="Ajouter depuis un dépôt", from_repo_d="Synchroniser une marketplace de plug-ins à partir d'un dépôt GitHub ou d'une URL Git",
  url="URL", url_hint="Un owner/repo GitHub ou une URL de dépôt Git.", cancel="Annuler", sync="Synchro",
  your_plugins="Vos plug-ins", from_mkts="De vos marketplaces", see_all="Tout afficher", plugin_desc="Votre équipe carrière : Claire, Leo, Helena, Nina, Marco et Maya.",
  connectors_and_skills="Connecteur et skills", finish="Terminer la configuration", connect="Connecter", allow="Autoriser",
  sync_auto="Synchroniser automatiquement", check_upd="Rechercher des mises à jour", all="Tous", connectors="Connecteurs", skills="Skills",
  google_t="CarrEar souhaite accéder à votre compte", google_s="Connexion avec Google",
  new_project="Nouveau projet", project_name="Digital Brain", type_here="Installe CarrEar", installer="Installe CarrEar",
  always="Toujours autoriser",
 ),
}

LABELS_UNVERIFIED = {
 "en": ["browse_src", "from_repo", "sync", "finish", "always", "your_plugins", "from_mkts"],
 "es": ["import_", "custom", "create", "browse_src", "from_repo", "sync", "your_plugins", "from_mkts", "finish", "sync_auto", "check_upd", "always"],
 "fr": ["always"],
}

# Texto de cada escena: (chip, título, banda). {x} = etiqueta de L resaltada en ámbar.
T = {
 "en": {
  "intro": ("", "Install your My CarrEar team", "Welcome! In about 10 minutes your team will be working for you. I'll show you every click."),
  "check": ("chip_before", "Check you have this", "Missing something? Pause the video and get it ready. We'll wait for you."),
  "access": ("chip_start", "Your access is active", "Keep this page open and press «Open Claude in another tab». You'll copy one address from here."),
  "lang": ("chip_tip", "Your Claude may be in another language", "The buttons sit in the same place. Each step shows the exact words, and you can pause at any time."),
  "s1_side": ("chip_s1", "Add the CarrEar package", "In Claude, on the left bar, open {plugins}."),
  "s1_menu": ("chip_s1", "Add the CarrEar package", "Press {add} (top right), then {addmkt}."),
  "s1_repo": ("chip_s1", "Add the CarrEar package", "Choose {from_repo}."),
  "s1_url": ("chip_s1", "Paste the address", "Paste carrear-team/carrear-kit (you copied it on the «Thank you» page) and press {sync}."),
  "s1_install": ("chip_s1", "Install My CarrEar", "In {from_mkts}, open «carrear» and press {add}."),
  "s1_auto": ("chip_s1", "Get updates on their own", "{add} › {managemkt} › ⋯ next to carrear-kit › turn on {sync_auto}."),
  "s2_finish": ("chip_s2", "Connect CarrEar to your account", "In {plugins}, next to «carrear», press {finish}, then {connect}."),
  "s2_google": ("chip_s2", "Sign in with your Gmail", "Choose the same Gmail you paid with and press {allow}. CarrEar only sees your address to recognise you."),
  "s2_conn": ("chip_s2", "Connect your Google tools", "In {plugins} › {connectors}: connect Gmail, Google Drive, Google Calendar, Google Docs and Google Sheets."),
  "s2_perm": ("chip_s2", "Google asks to read and send", "That's normal: your team only leaves drafts and never sends anything without your yes."),
  "s3_proj": ("chip_s3", "Create «Digital Brain»", "{projects} › {new_project}. Call it «Digital Brain»."),
  "s3_chat": ("chip_s3", "Start the Installer", "Inside the project, open a chat and type: {installer}"),
  "done": ("chip_done", "The Installer guides you", "When Claude asks, choose {always}. In a few minutes you'll see your first result. Your data stays in your account."),
 },
 "es": {
  "intro": ("", "Instala tu equipo My CarrEar", "¡Te damos la bienvenida a CarrEar! En unos 10 minutos tu equipo estará trabajando para ti. Te enseño cada clic."),
  "check": ("chip_before", "Comprueba que tienes esto", "Si te falta algo, pausa el video y prepáralo. Te esperamos."),
  "access": ("chip_start", "Tu acceso está activo", "Deja esta página abierta y haz clic en «Abrir Claude en otra pestaña». De aquí copiarás una dirección."),
  "lang": ("chip_tip", "Tu Claude puede estar en otro idioma", "Los botones están en el mismo sitio. Cada paso te dice las palabras exactas y puedes pausar cuando quieras."),
  "s1_side": ("chip_s1", "Añade el paquete CarrEar", "En Claude, en la barra izquierda, abre {plugins}."),
  "s1_menu": ("chip_s1", "Añade el paquete CarrEar", "Haz clic en {add} (arriba a la derecha) y luego en {addmkt}."),
  "s1_repo": ("chip_s1", "Añade el paquete CarrEar", "Elige {from_repo}."),
  "s1_url": ("chip_s1", "Pega la dirección", "Pega carrear-team/carrear-kit (la copiaste en la página «Gracias») y haz clic en {sync}."),
  "s1_install": ("chip_s1", "Instala My CarrEar", "En {from_mkts}, abre «carrear» y haz clic en {add}."),
  "s1_auto": ("chip_s1", "Recibe las novedades solas", "{add} › {managemkt} › ⋯ junto a carrear-kit › activa {sync_auto}."),
  "s2_finish": ("chip_s2", "Conecta CarrEar a tu cuenta", "En {plugins}, junto a «carrear», haz clic en {finish} y luego en {connect}."),
  "s2_google": ("chip_s2", "Entra con tu Gmail", "Elige el mismo Gmail con el que pagaste y haz clic en {allow}. CarrEar solo ve tu correo para reconocerte."),
  "s2_conn": ("chip_s2", "Conecta tus herramientas de Google", "En {plugins} › {connectors}: conecta Gmail, Google Drive, Google Calendar, Google Docs y Google Sheets."),
  "s2_perm": ("chip_s2", "Google pide permiso para leer y enviar", "Es normal: tu equipo solo deja borradores y nunca envía nada sin tu sí."),
  "s3_proj": ("chip_s3", "Crea «Digital Brain»", "{projects} › {new_project}. Llámalo «Digital Brain»."),
  "s3_chat": ("chip_s3", "Arranca el Instalador", "Dentro del proyecto, abre un chat y escribe: {installer}"),
  "done": ("chip_done", "Te guía el Instalador", "Cuando Claude te pregunte, elige {always}. En unos minutos verás tu primer resultado. Tus datos se quedan en tu cuenta."),
 },
 "fr": {
  "intro": ("", "Installez votre équipe My CarrEar", "Bienvenue ! Dans une dizaine de minutes, votre équipe travaillera pour vous. Je vous montre chaque clic."),
  "check": ("chip_before", "Vérifiez que vous avez ceci", "Il vous manque quelque chose ? Mettez la vidéo en pause et préparez-le. On vous attend."),
  "access": ("chip_start", "Votre accès est actif", "Gardez cette page ouverte et cliquez sur « Ouvrir Claude dans un autre onglet ». Vous y copierez une adresse."),
  "lang": ("chip_tip", "Votre Claude est peut-être dans une autre langue", "Les boutons sont au même endroit. Chaque étape montre les mots exacts, et vous pouvez mettre en pause à tout moment."),
  "s1_side": ("chip_s1", "Ajoutez le paquet CarrEar", "Dans Claude, barre de gauche, ouvrez {plugins}."),
  "s1_menu": ("chip_s1", "Ajoutez le paquet CarrEar", "Cliquez sur {add} (en haut à droite), puis {addmkt}."),
  "s1_repo": ("chip_s1", "Ajoutez le paquet CarrEar", "Choisissez {from_repo}."),
  "s1_url": ("chip_s1", "Collez l'adresse", "Collez carrear-team/carrear-kit (copiée sur la page « Merci ») et cliquez sur {sync}."),
  "s1_install": ("chip_s1", "Installez My CarrEar", "Dans {from_mkts}, ouvrez « carrear » et cliquez sur {add}."),
  "s1_auto": ("chip_s1", "Recevez les nouveautés toutes seules", "{add} › {managemkt} › ⋯ à côté de carrear-kit › activez {sync_auto}."),
  "s2_finish": ("chip_s2", "Connectez CarrEar à votre compte", "Dans {plugins}, à côté de « carrear », cliquez sur {finish}, puis {connect}."),
  "s2_google": ("chip_s2", "Connectez-vous avec votre Gmail", "Choisissez le Gmail avec lequel vous avez payé et cliquez sur {allow}. CarrEar ne voit que votre adresse pour vous reconnaître."),
  "s2_conn": ("chip_s2", "Connectez vos outils Google", "Dans {plugins} › {connectors} : connectez Gmail, Google Drive, Google Agenda, Google Docs et Google Sheets."),
  "s2_perm": ("chip_s2", "Google demande de lire et d'envoyer", "C'est normal : votre équipe ne laisse que des brouillons et n'envoie rien sans votre accord."),
  "s3_proj": ("chip_s3", "Créez « Digital Brain »", "{projects} › {new_project}. Appelez-le « Digital Brain »."),
  "s3_chat": ("chip_s3", "Lancez l'Installateur", "Dans le projet, ouvrez un chat et écrivez : {installer}"),
  "done": ("chip_done", "L'Installateur vous guide", "Quand Claude vous le demande, choisissez {always}. Dans quelques minutes, vous verrez votre premier résultat. Vos données restent dans votre compte."),
 },
}

CHECK = {
 "en": [("A computer", "(Windows or Mac). You install it there, not on your phone."), ("Your personal Gmail", "(@gmail.com). It already includes Google Drive and Google Calendar."), ("Your calendar in Google Calendar", "on that same Gmail."), ("Claude Pro", "created with that same Gmail."), ("Recommended:", "your CV in your Google Drive.")],
 "es": [("Una computadora", "(Windows o Mac). La instalación no se hace desde el celular."), ("Tu Gmail personal", "(@gmail.com). Ya incluye Google Drive y Google Calendar."), ("Tu calendario", "en Google Calendar de ese mismo Gmail."), ("Claude Pro", "creado con ese mismo Gmail."), ("Recomendado:", "tu CV en tu Google Drive.")],
 "fr": [("Un ordinateur", "(Windows ou Mac). L'installation ne se fait pas sur le téléphone."), ("Votre Gmail personnel", "(@gmail.com). Il inclut déjà Google Drive et Google Agenda."), ("Votre agenda", "dans Google Agenda, sur ce même Gmail."), ("Claude Pro", "créé avec ce même Gmail."), ("Recommandé :", "votre CV dans votre Google Drive.")],
}
ACCESS = {
 "en": ("Done! Your CarrEar access is active.", "Linked to your account m...@gmail.com. Use this same account everywhere.", "Open Claude in another tab"),
 "es": ("¡Listo! Tu acceso a CarrEar está activo.", "Unido a tu cuenta m...@gmail.com. Usa esta misma cuenta en todo.", "Abrir Claude en otra pestaña"),
 "fr": ("C'est fait ! Votre accès CarrEar est actif.", "Lié à votre compte m...@gmail.com. Utilisez ce même compte partout.", "Ouvrir Claude dans un autre onglet"),
}
INSTALLER_MSG = {
 "en": ("Hi! I'm the Installer. Shall we start with your level? I'll ask you a few things; when Claude asks, choose «Always allow».", "Claire: I found 5 important emails without a reply. I left the answers as drafts."),
 "es": ("¡Hola! Soy el Instalador. ¿Empezamos por tu nivel? Te haré unas preguntas; cuando Claude te pregunte, elige «Permitir siempre».", "Claire: encontré 5 correos importantes sin contestar. Te dejo las respuestas en borrador."),
 "fr": ("Bonjour ! Je suis l'Installateur. On commence par votre niveau ? Je vous pose quelques questions ; quand Claude vous le demande, choisissez « Toujours autoriser ».", "Claire : j'ai trouvé 5 e-mails importants sans réponse. Je vous laisse les réponses en brouillon."),
}
ORDER = ["intro", "check", "access", "lang", "s1_side", "s1_menu", "s1_repo", "s1_url", "s1_install", "s1_auto",
         "s2_finish", "s2_google", "s2_conn", "s2_perm", "s3_proj", "s3_chat", "done"]
DUR = {"intro": 7, "check": 10, "access": 8, "lang": 8, "s1_side": 7, "s1_menu": 8, "s1_repo": 7, "s1_url": 10, "s1_install": 9,
       "s1_auto": 10, "s2_finish": 9, "s2_google": 9, "s2_conn": 10, "s2_perm": 8, "s3_proj": 8, "s3_chat": 9, "done": 10}
