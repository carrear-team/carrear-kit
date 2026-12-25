# carrear-kit

Marketplace de plugins de CarrEar.

## Plugins
- **carrear** 0.3.0 — kit de prueba de humo: `carrear-hola` (cascarón) y `carrear-instalar-humo` (mini-instalador según el onboarding de cliente: proyecto «Digital Brain», chat «📌 Instalador — CarrEar», carpeta «Digital Brain — <Nombre>» con 6 subcarpetas, «Digital Brain — Configuración», bitácora de pruebas aparte y tarea «⚙️ CarrEar — prueba de humo (diaria)»).

No contiene datos de ninguna persona.

## Instalar
En Claude Code: `/plugin install carrear --marketplace carrear-team/carrear-kit`
En claude.ai: Plugins › Agregar › Agregar marketplace › Agregar desde un repositorio › `carrear-team/carrear-kit` › Sincronizar; luego, en De tus marketplaces, «carrear» › Agregar (en Beta, «carrear-beta»; solo uno de los dos).

## Despliegue del conector (Cloudflare Workers Builds)
Cada worker se publica solo desde su rama (regla de Eric, 17-dic-2026, tras el incidente del 16-dic):
- `carrear-conector-lab` (Lab, cuenta de la empresa): rama `main` (`npx wrangler deploy --env lab`).
- `carrear-conector-beta` (Beta): rama `beta`. Para publicar, se fusiona la PR en `beta` y Workers Builds lo despliega.
- `carrear-conector` (Real, clientes): rama `real`. Igual: PR fusionada en `real`.

Nadie da ni teclea comandos de despliegue escritos a mano (carrear-reglas §20). Aun así, `wrangler.toml` lleva un candado (`scripts/rama.mjs`): si Beta o Real se intentan publicar desde otra rama, con cambios sin guardar o con la rama atrasada respecto a GitHub, el despliegue se para con un mensaje. Las compilaciones de vista previa de otras ramas en los workers de Beta y Real también se paran, a propósito.

Variables y secretos (GOOGLE_*, LICENCIAS_ACTIVAS, EQUIPO, GITHUB_TOKEN) viven en el panel de Cloudflare, nunca en el repo. Sin `EQUIPO`, nadie ve la herramienta «empresa».

Herramientas solo para el equipo (correos en `EQUIPO`): «empresa» (agentes de empresa en vivo desde carrear-fuente, todos los canales) «estado» (0.7.0, solo lectura: liberaciones, versiones beta/real y huellas; caché 60 s en el KV por canal; «estado» › liberaciones lee además carrear-estado con `ESTADO_TOKEN`) y «mejora» (registro compartido en carrear-estado; desde 0.8.9 lee `mejoras.json` de más de 1 MB por el blob de su sha, avisa a partir de ~900 KB y consulta, sin escribir nunca, el archivo de cerradas `mejoras-archivo.json`), las tres en todos los canales desde el 9-dic. «empresa» y «estado» leen con `GITHUB_TOKEN` (solo lectura) y «mejora» escribe con `ESTADO_TOKEN` (solo carrear-estado; «decidir» solo para `DECISORES`): deben estar en el worker de cada canal donde se usen. Pruebas: `cd conector && npm test`.

## Correos automáticos (10-dic-2026)
Salen de hello@carrearworks.com con Bird (`src/correo.ts`): bienvenida con el enlace a `/#gracias` y los pasos de instalación (al comprar, y a los regalos en la corrida diaria), aviso 7 días antes de que termine el acceso gratis y aviso el día que termina un regalo. Una sola vez cada uno (marca `mail:*` con huella del correo, 400 días). El aviso de «primer cobro» solo va a suscripciones en modo real. Cron diario 8:37 UTC en Real y Beta; Lab no manda correos.
Para encenderlos (Eric): verificar `carrearworks.com` en Bird (registros SPF/DKIM en el DNS), crear una clave de API del workspace y ponerla como secreto `BIRD_API_KEY` en `carrear-conector` y `carrear-conector-beta`. Sin la clave no sale nada. Orden de despliegue de este cambio: Beta, migración de las compras de prueba hechas desde Beta (de `lic:` a `lic:beta:`), y al final Real.

## Licencias regalo (amigos y familia, piloto)
Acceso gratuito por invitación, sin Stripe (decisión del frente Onboarding, 9-dic-2026). **Solo las da Eric**, con el script `generador/licencia_regalo.py` de carrear-fuente desde su Mac (reglas de empresa §20: nunca un comando de KV tecleado a mano); nadie más escribe en el KV.
- Clave `lic:<gmail en minúsculas>` (Real; los clientes de prueba van a Real, decisión de Eric 10-dic) con `{"estado":"activa","addons":["pro","nina","marco"],"hasta":"AAAA-MM-DD","origen":"regalo","lang":"es","updatedAt":"<hoy ISO>"}`. `lang` (es, fr o en) es el idioma de sus correos. El Gmail es el mismo con el que la persona entrará en Claude y conectará CarrEar.
- Cómo: `python3 generador/licencia_regalo.py <gmail> <real|beta|lab> --hasta AAAA-MM-DD --subir` (lee antes de escribir, no pisa una suscripción, comprueba y borra el archivo local). Vuelta atrás: el mismo comando con `--hasta` de ayer. Supresión a petición de la persona: `--borrar` (quita licencia regalo, versión y enlace de página de ese canal y lo comprueba).
- La herramienta «licencia» la da por activa hasta «hasta» (origen «regalo»; **sin «hasta» no vale**), nunca consulta Stripe; al vencer pasa a inactiva con el enlace para suscribirse. «Mi cuenta» le dice que es regalo y hasta cuándo. Si la persona se suscribe después con el mismo Gmail, Stripe sobrescribe la licencia (origen pasa a «suscripcion»; la prueba de 30 días empieza ese día, no al acabar el regalo).
- No se da a quien ya tiene suscripción: el script lo comprueba y se para (escribir la clave sustituiría el JSON entero y se perderían sus datos de Stripe).
- Vale en Real, y también en Beta (que lee la de Real en solo lectura); Lab solo la suya. Al revés no: desde el 10-dic cada canal guarda sus licencias aparte (Real `lic:<correo>`, Beta `lic:beta:<correo>`, Lab `lic:lab:<correo>`), así que una compra de prueba con 4242 en Beta ya no abre Real.
- En Real, quien tiene un regalo vigente y entra por «Empezar mi mes gratis» va directo a la bienvenida, sin Stripe. En Beta no (solo equipo: compra con 4242). El enlace directo a la bienvenida es `https://mycarrear.com/#gracias`. Registro de quién la tiene: en el Digital Brain de Eric (datos personales), nunca en este repo; en el Drive de la empresa solo el número y la fecha de fin.

## Puerta de no regresión (1.3)

`conector/test/regresion.test.ts` (corre con `npm test`) comprueba que cada arreglo publicado del kit sigue en main. **Cada arreglo nuevo añade su línea en la misma PR que lo construye.** Pareja de `generador/regresion_check.py` en carrear-fuente.
