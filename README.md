# carrear-kit

Marketplace de plugins de CarrEar.

## Plugins
- **carrear** 0.3.0 — kit de prueba de humo: `carrear-hola` (cascarón) y `carrear-instalar-humo` (mini-instalador según el onboarding de cliente: proyecto «Digital Brain», chat «📌 Instalador — CarrEar», carpeta «Digital Brain — <Nombre>» con 6 subcarpetas, «Digital Brain — Configuración», bitácora de pruebas aparte y tarea «⚙️ CarrEar — prueba de humo (diaria)»).

No contiene datos de ninguna persona.

## Instalar
En Claude Code: `/plugin install carrear --marketplace carrear-team/carrear-kit`
En claude.ai: Plugins › Agregar › Agregar marketplace › Agregar desde un repositorio › `carrear-team/carrear-kit` › Sincronizar; luego, en De tus marketplaces, «carrear» › Agregar (en Beta, «carrear-beta»; solo uno de los dos).

## Despliegue del conector (Cloudflare Workers Builds)
Cada cambio en `main` (carpeta `conector/`) se despliega solo en los tres workers:
- `carrear-conector` (Real, clientes): `npx wrangler deploy`
- `carrear-conector-beta` (Beta, cuenta de prueba): `npx wrangler deploy --env beta`
- `carrear-conector-lab` (Lab, cuenta de la empresa): `npx wrangler deploy --env lab`

Variables y secretos (GOOGLE_*, LICENCIAS_ACTIVAS, EQUIPO, GITHUB_TOKEN) viven en el panel de Cloudflare, nunca en el repo. Sin `EQUIPO`, nadie ve la herramienta «empresa».

Herramientas solo para el equipo (correos en `EQUIPO`): «empresa» (agentes de empresa en vivo desde carrear-fuente, todos los canales) «estado» (0.7.0, solo lectura: liberaciones, versiones beta/real y huellas; caché 60 s en el KV por canal) y «mejora» (registro compartido en carrear-estado), las tres en todos los canales desde el 9-dic. «empresa» y «estado» leen con `GITHUB_TOKEN` (solo lectura) y «mejora» escribe con `ESTADO_TOKEN` (solo carrear-estado; «decidir» solo para `DECISORES`): deben estar en el worker de cada canal donde se usen. Pruebas: `cd conector && npm test`.

## Licencias regalo (amigos y familia, piloto)
Acceso gratuito por invitación, sin Stripe (decisión del frente Onboarding, 9-dic-2026). **Solo las da Eric**, con wrangler desde su Mac; nadie más escribe en el KV.
- Clave `lic:<gmail en minúsculas>` con `{"estado":"activa","addons":["pro","nina","marco"],"hasta":"AAAA-MM-DD","origen":"regalo","updatedAt":"<hoy ISO>"}`. El Gmail es el mismo con el que la persona entrará en Claude y conectará CarrEar.
- Comando: `npx --yes wrangler kv key put --namespace-id 4d7a4765480a40a1a3d0575f258eeda1 --remote "lic:<gmail>" '<json>'`; comprobar con `kv key get`.
- La herramienta «licencia» la da por activa hasta «hasta» (origen «regalo»; **sin «hasta» no vale**), nunca consulta Stripe; al vencer pasa a inactiva con el enlace para suscribirse. «Mi cuenta» le dice que es regalo y hasta cuándo. Si la persona se suscribe después con el mismo Gmail, Stripe sobrescribe la licencia (origen pasa a «suscripcion»; la prueba de 30 días empieza ese día, no al acabar el regalo).
- No se da a quien ya tiene suscripción: `kv key put` sustituye el JSON entero y se perderían sus datos de Stripe.
- Vale en Real y en Beta (el KV es común). Registro de quién la tiene: en el Digital Brain de Eric (datos personales), nunca en este repo; en el Drive de la empresa solo el número y la fecha de fin.
