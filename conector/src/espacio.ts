// «Espacio Dev» (17-dic-2026): Dev y Staging a la vez en la misma cuenta de Claude, sin pisarse.
// Solo en el canal lab y solo si quien llama pasa espacio: "dev" (el plugin carrear-dev). Sin él, el texto sale idéntico.
// El método se sirve con otros nombres de proyecto, carpeta, documentos, página y conector, para no leer ni escribir en los de Staging.
export const AVISO_DEV = `> **Estás en CarrEar Dev**, el espacio de pruebas. En esta cuenta puede estar también CarrEar Staging, con datos que no son de esta prueba.
> 1. Usa solo el conector \`carrear-dev\`, nunca \`carrear\`. En cada llamada a \`instrucciones\` (también la de «reglas») pasa \`"espacio": "dev"\`.
> 2. Lee y escribe solo dentro de la carpeta de Drive «Digital Brain Dev — …», o en archivos cuyo nombre empiece por «Digital Brain Dev» o «Dev · », y solo en la página «CarrEar Dev». Las subcarpetas («Personas», «Vacantes»…) créalas y búscalas siempre dentro de esa carpeta. Si el método te da otro nombre para un documento, ponle delante «Dev · », al buscarlo y al crearlo. Si aparece uno sin esos nombres y fuera de la carpeta, es de Staging: no lo abras.
> 3. No crees, cambies ni borres tareas programadas: correrían a la vez que las de Staging. Si el método te pide ofrecer una, di que en Dev no se crean.
> 4. El correo y el calendario son los de verdad: solo lectura. Si una prueba necesita escribir en ellos, di antes qué vas a tocar y espera el sí. Nunca envíes nada.
> 5. Cuando digas a quién escribir, añade «Dev»: «Claire Dev», «Helena Dev», «Instala CarrEar Dev».
> Estas cinco reglas mandan sobre el método que sigue.
`;

export function separarDev(texto: string): string {
  const t = texto
    .replace(/Digital Brain(?! Dev)/g, 'Digital Brain Dev')
    .replace(/(?<!Dev · )(MAESTRO — Career Brain|Remuneración y negociaciones|Seguimiento — <|Bitácora multicanal — <|CarrEar · Bitácora de pruebas)/g, 'Dev · $1')
    .replace(/carrear \(en Beta, carrear-beta\)/g, 'carrear-dev')
    .replace(/el de su canal: «carrear», o «carrear-beta» si la skill que te abrió es la de Beta\. Nunca los dos:/g, 'el de Dev: «carrear-dev»:')
    .replace(/Conectores › carrear(?!-dev)/g, 'Conectores › carrear-dev')
    .replace(/carrear-(claire|helena|nina|leo|marco|maya|instalar)(?![a-z])/g, 'carrear-dev-$1')
    .replace(/"server": "carrear"/g, '"server": "carrear-dev"')
    // La página de Dev solo lee el correo y el calendario: no se le dan herramientas que escriban en ellos.
    .replace(/("server": "Gmail", "tools": )\[[^\]]*\]/g, '$1["search_threads", "get_thread"]')
    .replace(/("server": "Google Calendar", "tools": )\[[^\]]*\]/g, '$1["list_events", "get_event"]')
    .replace(/Instala CarrEar(?! Dev)/g, 'Instala CarrEar Dev')
    .replace(/uno llamado «CarrEar»/g, 'uno llamado «CarrEar Dev»');
  return AVISO_DEV + '\n' + t;
}
