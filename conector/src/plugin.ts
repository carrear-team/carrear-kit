// CarrEar · versión del plugin (nota 8, cambio piloto del segundo desarrollador, 8-dic-2026).
// Problema: una cuenta que ya tenía la marketplace no recibió sola la versión nueva del plugin; hubo que sincronizarla a mano.
// Según la documentación de Claude (claude.com/docs/plugins/overview › Manage installed plugins), una marketplace que el usuario
// añade él mismo se pone al día con «Check for updates» o con el interruptor «Sync automatically», que hay que encender.
// Solución: cada cascarón del plugin manda su versión al llamar a «licencia»; si es más vieja que la mínima, el usuario recibe
// una línea con los pasos para sincronizar. Sin versión (otros llamadores: página, tareas, cascarones antiguos) no se dice nada.

// Versión mínima de cada plugin. Súbela solo cuando un cambio de los cascarones sea obligatorio para todos.
export const PLUGIN_MINIMO: Record<string, string> = {
  'carrear': '1.1.4',
  'carrear-beta': '1.1.2',
};

const MARKETPLACE = 'carrear-kit';

// Rutas de pantalla para sincronizar la marketplace, por idioma.
// fr: comprobada por Eric en su pantalla (8-dic-2026). es y en: POR CONFIRMAR en pantalla antes de fusionar.
export const RUTA_SINCRONIZAR: Record<string, string> = {
  fr: `+ Ajouter › Gérer les marketplaces › ${MARKETPLACE} › Synchroniser`,
  es: `+ Añadir › Gestionar marketplaces › ${MARKETPLACE} › Sincronizar`,
  en: `Customize › Plugins › ${MARKETPLACE} › Check for updates`,
};

const TEXTO: Record<string, (nombre: string, inst: string, min: string, ruta: string) => string> = {
  es: (n, i, m, r) => `Tu plugin ${n} está desactualizado (v${i}; hace falta v${m}). Para ponerlo al día: ${r}. Si ves la opción de sincronizar automáticamente esa marketplace, actívala y no tendrás que repetirlo.`,
  fr: (n, i, m, r) => `Ton plugin ${n} n'est pas à jour (v${i} ; il faut la v${m}). Pour le mettre à jour : ${r}. Si tu vois l'option de synchronisation automatique de cette marketplace, active-la et tu n'auras plus à le refaire.`,
  en: (n, i, m, r) => `Your ${n} plugin is out of date (v${i}; v${m} is required). To update it: ${r}. If you see the option to sync that marketplace automatically, turn it on so you don't have to do this again.`,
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
    out.aviso = Object.fromEntries(Object.keys(TEXTO).map((l) => [l, TEXTO[l](nombre === 'carrear-beta' ? 'CarrEar Beta' : 'CarrEar', instalada, minima, RUTA_SINCRONIZAR[l])]));
    out.nota = 'Muestra al usuario, en una línea y en su idioma, el texto de «aviso»; después sigue con el trabajo. No lo repitas más de una vez al día.';
  }
  return out;
}
