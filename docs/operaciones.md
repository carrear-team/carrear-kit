# Operaciones: licencias regalo y correos

Reúne lo que estaba en el README. Lo hace Eric, que es quien escribe en el KV y guarda los secretos. Para desplegar, ver [entornos y despliegue](entornos-y-despliegue.md).

## Licencias regalo (amigos y familia, piloto)

Acceso gratuito por invitación, sin Stripe (decisión del frente Onboarding, 9-dic-2026). **Solo las da Eric**, con wrangler desde su Mac; nadie más escribe en el KV.
- Clave `lic:<gmail en minúsculas>` (Real; los clientes de prueba van a Real, decisión de Eric 10-dic) con `{"estado":"activa","addons":["pro","nina","marco"],"hasta":"AAAA-MM-DD","origen":"regalo","lang":"es","updatedAt":"<hoy ISO>"}`. `lang` (es, fr o en) es el idioma de sus correos. El Gmail es el mismo con el que la persona entrará en Claude y conectará CarrEar.
- Comando: `npx --yes wrangler kv key put --namespace-id 4d7a4765480a40a1a3d0575f258eeda1 --remote "lic:<gmail>" '<json>'`; comprobar con `kv key get`.
- La herramienta «licencia» la da por activa hasta «hasta» (origen «regalo»; **sin «hasta» no vale**), nunca consulta Stripe; al vencer pasa a inactiva con el enlace para suscribirse. «Mi cuenta» le dice que es regalo y hasta cuándo. Si la persona se suscribe después con el mismo Gmail, Stripe sobrescribe la licencia (origen pasa a «suscripcion»; la prueba de 30 días empieza ese día, no al acabar el regalo).
- No se da a quien ya tiene suscripción: `kv key put` sustituye el JSON entero y se perderían sus datos de Stripe.
- Vale en Real y también en Beta, que lee la de Real en solo lectura. En Lab no (desde el 16-dic, kit #61). Al revés tampoco: desde el 10-dic cada canal guarda sus licencias aparte (Real `lic:<correo>`, Beta `lic:beta:<correo>`, Lab `lic:lab:<correo>`), así que una compra de prueba con 4242 en Beta ya no abre Real.
- En Real, quien tiene un regalo vigente y entra por «Empezar mi mes gratis» va directo a la bienvenida, sin Stripe. En Beta no (solo equipo: compra con 4242). El enlace directo a la bienvenida es `https://mycarrear.com/#gracias`. Registro de quién la tiene: en el Digital Brain de Eric (datos personales), nunca en este repo; en el Drive de la empresa solo el número y la fecha de fin.

## Correos automáticos

Salen de hello@carrearworks.com con Bird (`src/correo.ts`): bienvenida con el enlace a `/#gracias` y los pasos de instalación (al comprar, y a los regalos en la corrida diaria), aviso 7 días antes de que termine el acceso gratis y aviso el día que termina un regalo. Una sola vez cada uno (marca `mail:*` con huella del correo, 400 días). El aviso de «primer cobro» solo va a suscripciones en modo real. Cron diario 8:37 UTC en Real y Beta; Lab no manda correos.
Para encenderlos (Eric): verificar `carrearworks.com` en Bird (registros SPF/DKIM en el DNS), crear una clave de API del workspace y ponerla como secreto `BIRD_API_KEY` en `carrear-conector` y `carrear-conector-beta`. Sin la clave no sale nada. Orden de despliegue de este cambio: Beta, migración de las compras de prueba hechas desde Beta (de `lic:` a `lic:beta:`), y al final Real.
