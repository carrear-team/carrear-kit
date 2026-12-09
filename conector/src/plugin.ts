// CarrEar · versión del plugin (nota 8, 8-dic-2026). Autor: Eric Alexandre Pulido · escrito por el CTO (carrear-cto).
// Problema: una cuenta que ya tenía la marketplace no recibió sola la versión nueva del plugin; hubo que sincronizarla a mano.
// Según la documentación de Claude (claude.com/docs/plugins/overview › Manage installed plugins), una marketplace que el usuario
// añade él mismo se pone al día con «Check for updates» o con el interruptor «Sync automatically», que hay que encender.
// Solución: cada cascarón del plugin manda su versión al llamar a «licencia»; si es más vieja que la mínima, el usuario recibe
// una línea con los pasos para sincronizar. Sin versión (otros llamadores: página, tareas, cascarones antiguos) no se dice nada.

// Versión mínima de cada plugin. Súbela solo cuando un cambio de los cascarones sea obligatorio para todos.
export const PLUGIN_MINIMO: Record<string, string> = {
  'carrear': '1.1.2',
  'carrear-beta': '1.1.1',
};

const MARKETPLACE = 'carrear-kit';

// Rutas de pantalla para sincronizar la marketplace, por idioma (fuentes comprobadas el 8-dic-2026):
// - fr: comprobada por Eric en su pantalla.
// - en: etiquetas de la doc oficial (support.claude.com/en/articles/13837440 y claude.com/docs/plugins/overview), POR CONFIRMAR en pantalla.
// - es: comprobado por Eric el 9-dic en la app de escritorio: «Configuración › Plugins › Explorar plugins» abre «Plugins» con el botón
//   «Agregar» (menú: … · Agregar marketplace). Dice «marketplace», no «mercado», y no existe «Personalizar». POR CONFIRMAR: qué hay en
//   el «⋯» de un marketplace ya añadido (sincronizar); de momento se nombra el marketplace sin inventar el botón.
// Eric (9-dic): en queda «por confirmar» sin bloquear el PR; es se cierra con lo que se vea en la cuenta de prueba.
export const RUTA_SINCRONIZAR: Record<string, string> = {
  fr: `+ Ajouter › Gérer les marketplaces › ${MARKETPLACE} › Synchroniser`,
  es: `Configuración › Plugins › Explorar plugins › marketplace ${MARKETPLACE} › «⋯» › sincronizar`,
  en: `Customize › Plugins › Add › Manage marketplaces › ${MARKETPLACE} › Check for updates`,
};

const TEXTO: Record<string, (nombre: string, ruta: string) => string> = {
  es: (n, r) => `Tu equipo ${n} tiene una versión nueva. Para ponerla al día (2 min): ${r}. Si ves la opción de sincronizar automáticamente ese marketplace, actívala y no tendrás que repetirlo.`,
  fr: (n, r) => `Ton équipe ${n} a une nouvelle version. Pour la mettre à jour (2 min) : ${r}. Si tu vois l'option de synchronisation automatique, active-la et tu n'auras plus à le refaire.`,
  en: (n, r) => `Your ${n} team has a new version. To update it (2 min): ${r}. If you see the option to sync automatically, turn it on so you don't have to do this again.`,
};

const VALIDA = /^\d+(\.\d+){0,3}$/;

function cmp(a: string, b: string): number {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

// arg = lo que manda el cascarón: {nombre, version}. Devuelve null si no hay nada que decir sobre el plugin.
export function estadoPlugin(arg: any): any {
  if (!arg || typeof arg !== 'object') return null;
  const nombre = String(arg.nombre || '').trim().toLowerCase();
  const instalada = String(arg.version || '').trim();
  const minima = PLUGIN_MINIMO[nombre];
  if (!minima || !VALIDA.test(instalada)) return null;
  const desactualizado = cmp(instalada, minima) < 0;
  const out: any = { nombre, instalada, minima, desactualizado };
  if (desactualizado) {
    const titulo = nombre === 'carrear-beta' ? 'CarrEar Beta' : 'CarrEar';
    out.titulo = titulo;
    out.aviso = Object.fromEntries(Object.keys(TEXTO).map((l) => [l, TEXTO[l](titulo, RUTA_SINCRONIZAR[l])]));
    out.nota = 'Lo muestra el método (Claire o el Instalador), no el cascarón: una línea en el idioma del usuario; si su idioma no está, usa «en».';
  }
  return out;
}
