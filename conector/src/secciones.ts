// Qué parte del método se sirve en «instrucciones» (m-20261218-gravedad-alta-aligerar-de-verdad-los-cha, 19-dic).
// Sin «paso»:
//  - si la cabecera del método trae «<!-- nucleo-chat: Quién eres | Paso 0 | … -->», se sirve SOLO ese núcleo (cabecera +
//    las secciones cuyo título contiene alguno de esos textos) y un índice de las demás, que se cargan con «paso».
//    Así un chat abre con ~1.000 palabras en vez de 5.000–20.000 (cuentas de Claude gratis: se agotaban a los 3 mensajes).
//  - si no lo trae (métodos viejos de Beta y Real), igual que siempre: todo menos BAJO_DEMANDA.
// Con «paso»: la cabecera y las secciones cuyo título lo contiene; «paso: "*"» devuelve el método entero.
// Nada se borra del método: solo cambia cuándo se carga (la puerta de regresión de carrear-fuente sigue viendo todo).

export const BAJO_DEMANDA = /^## (catálogo de reglas|núcleo para tareas frecuentes|\d+\. modo supermercado)/i;
const MARCA = /<!--\s*nucleo-chat:\s*([^>]*?)\s*-->/i;

export function nucleoDe(cabecera: string): string[] | null {
  const m = cabecera.match(MARCA);
  if (!m) return null;
  const xs = m[1].split('|').map((x) => x.trim().toLowerCase()).filter(Boolean);
  return xs.length ? xs : null;
}

export function seccion(texto: string, paso?: string, agente = ''): string | null {
  const partes = texto.split(/\n(?=## )/);
  const cab = partes[0];
  const titulo = (x: string) => x.split('\n')[0].replace(/^##\s*/, '');
  if (!paso) {
    const nucleo = nucleoDe(cab);
    if (!nucleo) return partes.filter((x, i) => i === 0 || !BAJO_DEMANDA.test(x.split('\n')[0])).join('\n');
    const dentro = partes.slice(1).filter((x) => nucleo.some((n) => titulo(x).toLowerCase().includes(n)));
    const fuera = partes.slice(1).filter((x) => !dentro.includes(x));
    const indice = fuera.length
      ? ['## Secciones bajo demanda (aún no cargadas)',
        `Este chat solo tiene cargado el núcleo. Cuando la conversación lo pida, carga la sección con «instrucciones» (agente: «${agente || 'el tuyo'}», paso: una palabra de su título, p. ej. «${titulo(fuera[0]).split(/[ —(]/)[0]}»). Antes de aplicar o afirmar una regla que no tienes cargada, cárgala. Nunca improvises lo que dice una sección que no has leído.`,
        ...fuera.map((x) => '- ' + titulo(x))].join('\n')
      : '';
    return [cab, ...dentro, indice].filter(Boolean).join('\n');
  }
  if (paso.trim() === '*') return texto;
  const p = paso.toLowerCase();
  const hit = partes.slice(1).filter((x) => x.split('\n')[0].toLowerCase().includes(p));
  return hit.length ? cab + '\n' + hit.join('\n') : null;
}
