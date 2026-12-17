# Entornos y despliegue

## Los tres entornos

| | Dev | Staging | Producción |
|---|---|---|---|
| Nombre en el código | `lab` | `beta` | `real` |
| Para quién | Equipo | Quien prueba | Clientes |
| Rama | `main` | `beta` | `real` |
| Worker | `carrear-conector-lab` | `carrear-conector-beta` | `carrear-conector` |
| Dirección | La de `PUBLIC_URL` en `wrangler.toml` | beta.mycarrear.com | mycarrear.com |
| Plugin | Ninguno en este repositorio | `carrear-beta` | `carrear` |
| Método de los agentes | En vivo, de `carrear-fuente` | El publicado en el KV | El publicado en el KV |

## Qué llega a cada sitio y cuándo

Hay tres cosas que se publican por separado:

| Qué | Dónde está | Cómo se publica |
|---|---|---|
| **Conector y web** | `conector/` | Desplegando el Worker |
| **Método y página** | `carrear-fuente` | Eric sube las claves al KV. Cambia al momento, sin desplegar nada |
| **Plugin** | `plugins/` y el catálogo | Al unir a `main` |

> **El plugin no tiene Staging.** Los dos plugins salen de `main`. Al unir un cambio, llega a quien sincroniza el catálogo, clientes incluidos. No unas un cambio de `plugins/carrear-humo/` hasta que lo que necesita esté en Producción.

### Qué despliega cada rama

Comprobado el 17-dic-2026 con los resultados que Cloudflare deja en GitHub y comparando la web publicada con cada rama:

| Al unir a | Pasa esto |
|---|---|
| `main` | Se despliega **Dev**, solo |
| `beta` | Se despliega **Staging**, solo |
| `real` | **No se despliega solo.** Cloudflare intenta construir `carrear-conector` y termina en error en todas las promociones revisadas. La web publicada sí coincide con la rama, así que se sube a mano |

Cloudflare también intenta construir Producción al unir a `main` y a `beta`, y también termina en error. Por eso la marca roja «Workers Builds: carrear-conector» aparece casi siempre.

**Sin confirmar**, porque solo se ve en el panel de Cloudflare: por qué falla, qué rama tiene configurada Producción y con qué orden construye. Hasta saberlo, **no arregles esa construcción a ciegas**: si está configurada para `main`, arreglarla enviaría `main` a los clientes.

## Subir un cambio del conector o de la web

1. **Propuesta a `main`.** Pruebas en verde y una revisión. Al unirla, queda en Dev.
2. **Probar en Dev** con una cuenta del equipo.
3. **Promoción a `beta`:** una propuesta con **solo ese cambio**, no todo `main`. Al unirla, se despliega Staging.
4. **Probar en Staging.** El tiempo mínimo lo fijan las reglas del equipo, en `carrear-fuente`.
5. **Promoción a `real`,** con el sí de Eric y, otra vez, solo ese cambio.
6. **Desplegar Producción a mano,** desde la rama `real` limpia y al día:

```
git switch real && git pull --ff-only && git status
cd conector && npm ci && npm test
npx wrangler deploy --env=
```

`--env=` deja claro que es Producción. **Desde otra rama, esta orden envía esa rama a los clientes.** Los otros dos, si algún día hicieran falta a mano, llevan `--env beta` o `--env lab`.

7. **Comprobar:** la portada abre, `hola` dice la versión esperada y una cuenta de prueba ve `licencia` activa.

### Qué comprobar antes de desplegar

- Las variables nuevas están puestas en ese Worker. Lista en [arquitectura](arquitectura.md#variables-y-secretos).
- `wrangler.toml` avisa de que, en Dev, un despliegue puede borrar variables puestas en el panel aunque exista `keep_vars`. Compruébalo después de desplegar. **Sin confirmar** si afecta también a Staging.
- Si cambió `version` en `package.json`, cambió también `VERSION` en `index.ts`: es la que se ve.

## Volver atrás

| Qué falla | Qué hacer |
|---|---|
| Conector o web | `npx wrangler rollback` con `--env=`, `--env beta` o `--env lab`. También desde el panel de Cloudflare |
| Método en Staging | Borrar la clave `metodo:beta:…`: vuelve a leer la de Producción |
| Método en Producción | Reponer el texto anterior en el KV |
| Página | Poner en `pagina:<entorno>` la versión anterior. Sus partes siguen guardadas si nadie las borró |
| Versión de una sola cuenta | `fijar_version` a la anterior, dentro de los 7 días |
| Plugin | Revertir en `main` **y subir el número de versión**. Quien ya lo sincronizó tiene que volver a sincronizar |

Volver atrás el conector **no** cambia el KV: las licencias, los métodos y las páginas se quedan como están. Después hay que revertir también el cambio en su rama. Si no, el siguiente despliegue lo trae de vuelta.

## Versiones: cuatro números distintos

| Número | Dónde | Cuándo se sube |
|---|---|---|
| Conector | `VERSION` en `index.ts` y `package.json` | Al cambiar el Worker |
| Plugin | `plugin.json`, el catálogo y cada skill | Al cambiar un cascarón |
| Plugin mínimo | `PLUGIN_MINIMO` en `plugin.ts` | Solo si el cambio es obligatorio para todos |
| Método y página | `carrear-fuente` | Allí |
