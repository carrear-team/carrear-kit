# carrear-kit

Marketplace de plugins de CarrEar.

## Plugins
- **carrear** 0.3.0 — kit de prueba de humo: `carrear-hola` (cascarón) y `carrear-instalar-humo` (mini-instalador según el onboarding de cliente: proyecto «Digital Brain», chat «📌 Instalador — CarrEar», carpeta «Digital Brain — <Nombre>» con 6 subcarpetas, «Digital Brain — Configuración», bitácora de pruebas aparte y tarea «⚙️ CarrEar — prueba de humo (diaria)»).

No contiene datos de ninguna persona.

## Instalar
En Claude Code: `/plugin install carrear --marketplace carrear-team/carrear-kit`
En claude.ai: Personalizar › Plugins › Añadir marketplace › `carrear-team/carrear-kit` › instalar «carrear».

## Despliegue del conector (Cloudflare Workers Builds)
Cada cambio en `main` (carpeta `conector/`) se despliega solo en los tres workers:
- `carrear-conector` (Real, clientes): `npx wrangler deploy`
- `carrear-conector-beta` (Beta, cuenta de prueba): `npx wrangler deploy --env beta`
- `carrear-conector-lab` (Lab, cuenta de la empresa): `npx wrangler deploy --env lab`

Variables y secretos (GOOGLE_*, LICENCIAS_ACTIVAS, EQUIPO, GITHUB_TOKEN) viven en el panel de Cloudflare, nunca en el repo. Sin `EQUIPO`, nadie ve la herramienta «empresa».
