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

// Rutas de pantalla para poner al día el marketplace ya añadido (comprobadas el 9-dic-2026):
// - fr: comprobada por el CTO supervisor en claude.ai web (cuenta de prueba): Plug-ins › «De vos marketplaces» › Tout afficher › Ajouter ›
//   Gérer les marketplaces › tarjeta carrear-kit («Synchronisé», commit) › «⋯» › «Rechercher des mises à jour»; ahí está también el
//   interruptor «Synchroniser automatiquement» («Se resynchronise lors des modifications sur GitHub»).
// - es: comprobada por Eric en la app de escritorio (Configuración › Plugins › Explorar plugins › Agregar › Agregar marketplace;
//   «Gestionar marketplaces» aparece con un marketplace propio); opciones de la tarjeta: «Buscar actualizaciones» y
//   «Sincronizar automáticamente» (Eric, 9-dic).
// - en: comprobada por Eric (Settings › Plugins › Browse plugins › Add › Add marketplace); opciones de la tarjeta según la doc
//   oficial, con el mismo patrón que en francés: «Check for updates» y «Sync automatically» (Eric, 9-dic).
export const RUTA_SINCRONIZAR: Record<string, string> = {
  fr: `Plug-ins › De vos marketplaces › Tout afficher › Ajouter › Gérer les marketplaces › ${MARKETPLACE} › ⋯ › Rechercher des mises à jour`,
  es: `Configuración › Plugins › Explorar plugins › Agregar › Gestionar marketplaces › ${MARKETPLACE} › ⋯ › Buscar actualizaciones`,
  en: `Settings › Plugins › Browse plugins › Add › Manage marketplaces › ${MARKETPLACE} › ⋯ › Check for updates`,
};

const TEXTO: Record<string, (nombre: string, ruta: string) => string> = {
  es: (n, r) => `Tu equipo ${n} tiene una versión nueva. Para ponerla al día (2 min): ${r}. En ese mismo menú enciende «Sincronizar automáticamente» y no tendrás que repetirlo.`,
  fr: (n, r) => `Ton équipe ${n} a une nouvelle version. Pour la mettre à jour (2 min) : ${r}. Dans ce même menu, active « Synchroniser automatiquement » et tu n'auras plus à le refaire.`,
  en: (n, r) => `Your ${n} team has a new version. To update it (2 min): ${r}. In the same menu, turn on “Sync automatically” so you don't have to do this again.`,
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
