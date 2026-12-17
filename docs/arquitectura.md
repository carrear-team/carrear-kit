# Arquitectura

## En una frase

Los agentes de CarrEar trabajan dentro del Claude de cada persona. Este repositorio pone la puerta: comprueba quién tiene acceso y entrega el método de cada agente y el código de la página.

```mermaid
flowchart LR
  subgraph C["Claude de la persona"]
    P["Plugin CarrEar<br/>instalador y agentes"]
    H["Página CarrEar"]
  end
  N["Navegador<br/>mycarrear.com"]
  subgraph W["Worker de Cloudflare (conector/)"]
    WEB["Web y alta"]
    MCP["Herramientas en /mcp"]
    MAIL["Correos programados"]
  end
  KV[("KV<br/>licencias, métodos, páginas")]
  G["Google<br/>quién eres"]
  S["Stripe<br/>pagos de prueba"]
  B["Bird<br/>correo"]
  F["GitHub privado<br/>métodos y estado"]
  P -->|licencia, instrucciones| MCP
  H -->|licencia, pagina| MCP
  N --> WEB
  WEB --> G
  MCP --> G
  WEB <--> S
  WEB --> KV
  MCP --> KV
  MAIL --> KV
  MAIL --> B
  MCP -->|"Dev y equipo"| F
```

El correo, el calendario y los documentos de la persona **no pasan por aquí**: Claude los lee con los conectores de Google de esa persona.

## Las piezas

| Pieza | Dónde | Qué hace |
|---|---|---|
| Entrada | `conector/src/index.ts` | Inicio de sesión con Google, permisos, `/mcp` y reparto de herramientas |
| Web y pagos | `conector/src/web.ts` | Alta, pago, «Mi cuenta», bienvenida y avisos de Stripe. También lee y guarda las licencias |
| Web estática | `conector/public/` | Portada, condiciones, privacidad, vídeos y fuentes. Cloudflare la sirve tal cual |
| Correo | `conector/src/correo.ts` | Bienvenida y avisos de fin de acceso, una sola vez cada uno |
| Versiones | `conector/src/versiones.ts` | Qué versión del método tiene cada cuenta, cuál hay disponible y cómo se vuelve atrás |
| Páginas | `conector/src/paginas.ts` | Entrega el código de My CarrEar o de Works por partes |
| Método en vivo | `conector/src/lab.ts` | En Dev lee el método de GitHub. También carga los agentes de empresa |
| Aviso de plugin viejo | `conector/src/plugin.ts` | Versión mínima de cada plugin y el texto para actualizarlo |
| Equipo | `conector/src/estado.ts`, `compartido.ts` | Herramientas «estado» y «mejora» |

### El plugin

Cada skill es un **cascarón**: no lleva el método. Pide `licencia`, después `instrucciones`, y sigue lo que recibe. Por eso el método cambia sin reinstalar el plugin, y solo hace falta una versión nueva del plugin cuando cambia el propio cascarón.

El conector se llama `carrear` en los dos plugins, porque es el nombre que busca la página. Por eso no se instalan los dos en la misma cuenta.

### La página

Claude guarda en la cuenta de la persona una página de arranque (`carrear.html`). Al abrirla, pide `licencia` y `pagina`, descarga el código por partes y lo guarda en ese navegador. Si ya tiene esa versión, no la vuelve a descargar.

## Recorridos

**Darse de alta:** portada → `/web/entrar` → Google → pago en Stripe → `/gracias`, que guarda la licencia → bienvenida. El aviso de Stripe (`/stripe/webhook`) guarda lo mismo, por si la persona cierra antes.

**Conectar Claude:** Claude abre `/authorize` → la persona pulsa Permitir → Google → vuelta a Claude con una llave propia de CarrEar. Solo se pide su correo (`openid email`).

**Abrir un agente:** skill → `licencia` → `instrucciones` → el método de la versión que tiene esa cuenta.

**Decidir si hay acceso** (`licencia()` en `index.ts`), en este orden:
1. Licencia guardada, activa y sin vencer. Un regalo sin fecha de fin no vale.
2. Cuenta apuntada a mano en `LICENCIAS_ACTIVAS`.
3. Si no, «inactiva», con el enlace para activarla.

Si la licencia viene de Stripe y lleva más de 6 horas sin confirmar, se vuelve a preguntar a Stripe. Si Stripe no responde, se mantiene lo guardado.

**Pagos:** el código solo admite claves de **prueba** de Stripe. Con una clave real no crea ningún pago y descarta los avisos reales. Cobrar de verdad exige cambiar el código.

## Qué se guarda: el KV

Los tres entornos usan **el mismo almacén**. Lo que los separa es el nombre de la clave, que es `tipo:resto` en Producción y `tipo:beta:resto` en Staging.

| Clave | Qué guarda | Quién la escribe |
|---|---|---|
| `lic:<correo>` · `lic:beta:…` · `lic:lab:…` | Licencia: estado, plan, fecha de fin, idioma y datos de Stripe | La web y Stripe. Los regalos, Eric |
| `sub:<id>` · `sub:beta:…` · `sub:lab:…` | De qué correo es cada suscripción de Stripe | La web |
| `ver:<correo>` · `ver:beta:…` | Versión que tiene la cuenta, la anterior y su historial | El conector |
| `version:real` · `version:beta` | Versión publicada, para quién y el plazo para posponerla | Eric |
| `metodo:<versión>:<agente>` · `metodo:beta:…` | Texto del método. `metodo:<agente>` es la versión antigua 0.2 | Eric |
| `cambios:<versión>` · `cambios:beta:…` | Qué cambia en esa versión, para actualizar una cuenta | Eric |
| `pagina:real` · `pagina:beta` · `pagina:lab` | Qué versión de la página sirve cada entorno. `pagina:actual` es el respaldo común | Eric |
| `pagina:lab:<rama>` | La página de una rama, para la cuenta que la prueba en Dev | Eric |
| `pagina:<versión>:<n>` | Cada parte del código de la página. **Comunes a los tres entornos** | Eric |
| `works:<entorno>` · `works:<versión>:<n>` | Lo mismo para la página de Works. Hoy solo en Dev | Eric |
| `lab:ultimo:<agente>` | Última copia buena del método leído de GitHub, por si GitHub no responde | El conector |
| `estado:cache:<entorno>:<qué>` | Respuesta de «estado» durante 60 segundos | El conector |
| `mail:<tipo>:<entorno>:<huella>` | Marca de correo ya enviado, sin el correo en claro. 400 días | El conector |
| `webst:<código>` | Inicio de sesión a medias en la web. 15 minutos | La web |
| `gr:<código>` | Paso a la bienvenida de quien ya tiene acceso. 15 minutos | La web |
| `stripe:portal:v2:…` | Configuración de «Mi cuenta» en Stripe | La web |

La biblioteca de inicio de sesión (`@cloudflare/workers-oauth-provider`) guarda además sus propias claves en el mismo almacén.

**Cómo lee Staging:** busca su clave y, si no existe, usa la de Producción. Al revés, nunca. Vale para `metodo:`, `cambios:`, `ver:` y `lic:`. **No** vale para `version:` ni `pagina:`, que cada entorno lleva por su cuenta.

## Variables y secretos

Se ponen en el panel de Cloudflare de cada Worker, nunca en el repositorio. Las de Dev que no son secretas están en `wrangler.toml`.

| Variable | Para qué | Si falta |
|---|---|---|
| `CANAL` | Entorno: `beta` o `lab` | Se comporta como Producción |
| `PUBLIC_URL` | Dirección pública del entorno | Usa mycarrear.com o la dirección de la visita |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (secreto) | Entrar con Google | Nadie puede conectar ni darse de alta |
| `STRIPE_SECRET_KEY` (secreto) | Pagos de prueba | La web dice que el pago aún no está activado |
| `STRIPE_WEBHOOK_SECRET` (secreto) | Comprobar que un aviso es de Stripe | Los avisos se rechazan |
| `LICENCIAS_ACTIVAS` | Cuentas con acceso puesto a mano | Solo valen las licencias guardadas |
| `LICENCIA_EXTRAS` | Extras de esas cuentas | Tienen todos |
| `PAGO_URL` | Enlace para activar el acceso | Usa `/empezar` |
| `BIRD_API_KEY` (secreto), `MAIL_FROM` | Correo y remitente | Sin la clave no sale ningún correo |
| `EQUIPO` | Cuentas que ven las herramientas internas | Nadie las ve, y Dev no sirve nada a nadie |
| `GITHUB_TOKEN` (secreto) | Leer `carrear-fuente` | Fallan «empresa» y «estado». Dev usa la última copia |
| `FUENTE_REPO`, `FUENTE_RAMA`, `FUENTE_RAMAS` | De dónde lee Dev, y qué cuenta prueba otra rama | `carrear-fuente`, rama `main` |
| `ESTADO_TOKEN` (secreto), `ESTADO_REPO` | Leer y escribir las mejoras | Falla «mejora» |
| `DECISORES` | Quién puede decidir una mejora | Nadie puede decidir |

## Tareas programadas

| Hora | Dónde | Qué hace |
|---|---|---|
| 8:37 UTC, cada día | Producción y Staging | Avisos de 7 días antes y de fin de regalo. Repasa las bienvenidas pendientes |
| Cada 15 minutos | Producción y Staging | Bienvenida de los regalos nuevos, entre las 9:30 y las 21:30 de París |

El código de Dev no manda correos.
