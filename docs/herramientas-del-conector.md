# Herramientas del conector

Lo que Claude y la página pueden pedir en `/mcp`. Siempre responden sobre **la cuenta de Google conectada**: no se puede preguntar por otra.

## Quién ve qué

| Herramienta | Producción y Staging | Dev | Necesita acceso activo |
|---|---|---|---|
| `hola`, `licencia` | Cualquier cuenta conectada | Solo equipo | No |
| `instrucciones`, `pagina`, `cambios`, `fijar_version` | Cualquier cuenta conectada | Solo equipo | Sí |
| `empresa`, `estado`, `mejora` | Solo equipo | Solo equipo | Sí |

«Equipo» son las cuentas de la variable `EQUIPO`. A los demás no les aparecen y, si las piden, reciben un aviso. Sin acceso activo, la respuesta es la misma que da `licencia`, con el enlace para activarlo.

Todas responden con un texto que contiene JSON, y con el mismo objeto en `structuredContent`. `instrucciones`, `empresa`, `estado` y `mejora` devuelven texto normal. Un problema de uso llega como `{"error": "…"}`.

## `hola`

Comprueba la conexión. Sin datos de entrada. Devuelve `ok`, `mensaje` (con la versión del conector) y `cuenta`.

## `licencia`

Dice si la cuenta tiene acceso. Es la primera llamada de cualquier trabajo.

- **Entrada:** `plugin` (opcional) con `nombre` y `version`. Lo mandan las skills.
- **Activa:** `estado: "activa"`, `hasta`, `cuenta`, `producto` (`mycarrear` o `works`), `addons`, `origen` (`suscripcion`, `regalo` o `piloto`), enlaces para gestionarla y `version`.
- **`version`:** `instalada` y `canal`. Si hay una nueva, también `disponible`, `novedades`, `fechaLimite`, `vencida` y `queHacer`. Durante los 7 días siguientes a actualizar, `puedeVolverA` y `vueltaAtrasHasta`.
- **Inactiva:** `estado: "inactiva"`, `mensaje` y `enlacePago`.
- **`plugin`:** si el plugin está por debajo de la versión mínima, `desactualizado: true` y `aviso` en español, francés e inglés.

## `instrucciones`

Devuelve el método de un agente en la versión que tiene la cuenta.

- **Entrada:** `agente` (obligatorio): `claire`, `leo`, `helena`, `nina`, `marco`, `maya`, `reglas`, `instalador`, `nina-business` o `marco-works`.
- `paso` (opcional): parte del título de una sección, para recibir solo esa.
- `version` (opcional): solo para el Instalador. Admite la instalada o la disponible.
- **Salida:** texto, con una línea de aviso y el método.
- `nina-business` y `marco-works` necesitan licencia de Works. Hoy solo funcionan en Dev.
- El catálogo de reglas no llega con el texto completo: hay que pedirlo con `paso`.
- En Dev se lee de GitHub, con una espera máxima de un minuto. Si GitHub falla, entrega la última copia y lo dice.

## `cambios`

Qué cambia en la versión nueva. La usa el Instalador para actualizar una cuenta.

- **Entrada:** `version` (opcional) y `parte` (opcional): `procedimiento`, `reglas`, `tareas`, `config` o `novedades`.
- **Salida:** sin `parte`, la lista de `partes` y las `novedades`. Con ella, su `texto`.
- En Dev da error: allí no hay versiones.

## `fijar_version`

Cambia la versión de la cuenta. **Escribe.**

- **Entrada:** `version` y `confirmado`, los dos obligatorios. Sin `confirmado: true` no hace nada. El sí tiene que darlo la persona en el chat.
- Solo permite pasar a la versión disponible, o volver a la anterior durante 7 días.
- **Salida:** `ok`, `instalada`, `anterior` y `mensaje`.
- En Dev da error.

## `pagina`

Entrega el código de la página. La llama la propia página al abrirse, no hace falta usarla en un chat.

- **Entrada:** `parte` (opcional, desde 0) y `producto` (`mycarrear` por defecto, o `works`).
- **Salida:** sin `parte`, `version`, `partes` y `sha`. Con ella, también el `texto` de esa parte.
- La página de Works necesita licencia de Works. Hoy solo está en Dev.

## `empresa`

Solo equipo. Devuelve el método de un agente interno, leído de GitHub.

- **Entrada:** `agente` (obligatorio; la lista está en `EMPRESA`, en `lab.ts`) y `paso` (opcional).

## `estado`

Solo equipo, solo lectura. Resume liberaciones, versiones publicadas y huellas de los agentes.

- **Entrada:** `que` (opcional): `liberaciones`, `versiones` o `todo`. Guarda la respuesta 60 segundos.
- La lista de liberaciones es una foto que se actualiza a mano. No dice qué código tiene desplegado cada Worker: solo el del entorno que responde.

## `mejora`

Solo equipo. Registro compartido de mejoras, en un repositorio privado. **Escribe.**

| `accion` | Necesita | Qué hace |
|---|---|---|
| `listar` | `estado` (opcional) | Enseña las mejoras |
| `ver` | `id` | Enseña una con su historial |
| `pedir` | `titulo` | Crea una. `id` y `texto` son opcionales |
| `comentar` | `id`, `texto` | Añade un comentario |
| `firmar` | `id`, `agente`, `ok` | Guarda la firma, a favor o en contra |
| `decidir` | `id`, `decision` | `aprobada`, `rechazada` o `aparcada`. Solo las cuentas de `DECISORES` |
| `tomar` | `id` | La reserva 48 horas. Repetirlo renueva la reserva |
| `soltar` | `id` | Quita la reserva. Solo quien la tiene o quien decide |
| `terminar` | `id`, `texto` | La marca como hecha, con la evidencia |

Rechaza textos de más de 1.500 caracteres y los que parecen llevar correos, teléfonos, cuentas bancarias o importes. Si dos cuentas escriben a la vez, lo reintenta.
