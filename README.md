# carrear-kit

Lo que una persona instala y usa para tener CarrEar en su Claude: la web, el conector y los plugins.

> **Este repositorio es público.** Aquí no van datos de personas, claves ni el método de los agentes. El método vive en el repositorio privado `carrear-fuente`.

> **Cuidado con `plugins/` y con el catálogo.** Al unir un cambio a `main`, llega a los clientes que sincronizan el plugin, sin pasar por Staging. Se revisa como si fuera Producción.

## Qué hay

| Carpeta | Qué es |
|---|---|
| `conector/` | El Worker de Cloudflare: web, inicio de sesión, licencias, pagos, correos y herramientas para Claude |
| `plugins/carrear-humo/` | El plugin **carrear**, el de los clientes. La carpeta conserva su nombre antiguo |
| `plugins/carrear-beta/` | El plugin **carrear-beta**, el de Staging |
| `.claude-plugin/marketplace.json` | El catálogo: qué plugins se ofrecen y en qué versión |
| `pagina/` | Páginas de arranque que pide el código al conector, y la página provisional |
| `tools/video-instalacion/` | Cómo se genera el vídeo de instalación |

## Documentación

1. [Arquitectura](docs/arquitectura.md): las piezas, cómo se hablan y qué se guarda.
2. [Entornos y despliegue](docs/entornos-y-despliegue.md): Dev, Staging y Producción, cómo se sube y cómo se vuelve atrás.
3. [Herramientas del conector](docs/herramientas-del-conector.md): qué puede pedirle Claude y quién puede usar cada una.
4. [Operaciones](docs/operaciones.md): licencias regalo y correos automáticos.

## Instalar el plugin

- **claude.ai**: Plugins › Agregar › Agregar marketplace › Agregar desde un repositorio › `carrear-team/carrear-kit` › Sincronizar. Después, en «De tus marketplaces», «carrear» › Agregar. En Staging, «carrear-beta». Solo uno de los dos.
- **Claude Code**: `/plugin install carrear --marketplace carrear-team/carrear-kit`

## Cambiar algo

Hace falta Node 22 (`conector/.nvmrc`).

```
cd conector
npm ci
npm test            # conector, no regresión y coherencia
npm run tipos       # el código encaja entre sí
npm run compilar    # los tres Workers se construyen, sin subir nada
```

GitHub corre lo mismo en cada cambio.

| Prueba | Qué vigila |
|---|---|
| `test/*.test.ts` | Licencias, versiones, páginas, correos, estado y mejoras |
| `test/regresion.test.ts` | Que cada arreglo ya publicado siga aquí. **Cada arreglo nuevo añade su línea en el mismo cambio** |
| `test/coherencia.test.ts` | Que el catálogo, los plugins, las skills, la web y estos documentos digan lo mismo y no apunten a nada que no exista |

**Qué no demuestran:** que Google, Stripe o el correo respondan, ni que Claude siga las instrucciones. Eso se prueba en Staging.

Si añades una herramienta, una variable o un tipo de clave del KV, las pruebas piden que la documentes en `docs/`.
