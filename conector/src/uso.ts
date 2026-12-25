// CarrEar · último uso por cuenta y corrida EN SECO del borrado a los 12 meses sin uso
// (m-20261218-borrado-automatico-de-cuentas-sin-uso-a-; Eric 21-dic «lo puedes construir»; condiciones del Arquitecto, 19-dic).
// La política de privacidad promete borrar las cuentas sin suscripción activa ni uso durante 12 meses. Paso 1 (esta PR):
//   - registrarUso: clave propia «uso:<canal>:<huella>» (huella SHA-256 recortada del correo, nunca el correo), valor = fecha del
//     último uso anotado, con TTL deslizante. No reutiliza la telemetría (otra finalidad, y a quien se opuso no lo anota).
//     Como mucho 1 escritura por cuenta cada USO_REFRESCO_DIAS (el KV gratis da 1.000 escrituras al día para todo).
//   - revisarSinUso: la corre el cron diario que ya existe (sin cron nuevo). SOLO CUENTA: no borra nada, no escribe nada
//     y el registro lleva recuentos, nunca correos ni huellas. El borrado de verdad es otra PR, con firma de DPO y SG
//     después de unas semanas de recuentos en seco (condición 3 del Arquitecto).
// Fuera siempre: canal lab, cuentas del EQUIPO y suscripción activa. Nunca rompe la llamada: cualquier error se ignora.
import { huellaTel } from './telemetria.ts';

type KV = {
  get(k: string, t?: any): Promise<any>;
  put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void>;
  list?: (o: any) => Promise<any>;
};

export const USO_TTL_S = 400 * 86400;     // algo más de 12 meses: la corrida aún ve la fecha cuando se cumple el plazo
export const USO_REFRESCO_DIAS = 30;      // reescribe la fecha como mucho una vez al mes por cuenta
export const SIN_USO_DIAS = 365;          // 12 meses (política de privacidad)
const DIA = 86400000;
const fecha = (d: Date) => d.toISOString().slice(0, 10);
const prefijoLic = (canal: string) => (canal === 'real' ? 'lic:' : `lic:${canal}:`);
export const claveUso = (canal: string, huella: string) => `uso:${canal}:${huella}`;

export async function registrarUso(kv: KV, canal: string, email: string, equipo = false, now = new Date()): Promise<boolean> {
  try {
    if (canal === 'lab' || equipo || !email) return false;
    const clave = claveUso(canal, await huellaTel(email));
    const prev = String((await kv.get(clave)) || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(prev) && now.getTime() - Date.parse(prev + 'T00:00:00Z') < USO_REFRESCO_DIAS * DIA) return false;
    await kv.put(clave, fecha(now), { expirationTtl: USO_TTL_S });
    return true;
  } catch { return false; }
}

type LicMin = { estado?: string; origen?: string; hasta?: string; stripeStatus?: string; updatedAt?: string };
// Suscripción activa: de pago y en vigor (o Stripe la da por activa). Un regalo no es suscripción.
export function suscripcionActiva(l: LicMin, hoy: string): boolean {
  if (l.origen === 'regalo') return false;
  if (l.stripeStatus === 'active' || l.stripeStatus === 'trialing' || l.stripeStatus === 'past_due') return true;
  return l.estado === 'activa' && !!l.hasta && l.hasta >= hoy;
}

export type Recuento = { canal: string; seco: true; revisadas: number; equipo: number; conSuscripcion: number; candidatas: number; regalo: number; otras: number };

export async function revisarSinUso(kv: KV, canal: string, equipo: string[] = [], now = new Date()): Promise<Recuento> {
  const r: Recuento = { canal, seco: true, revisadas: 0, equipo: 0, conSuscripcion: 0, candidatas: 0, regalo: 0, otras: 0 };
  try {
    if (canal === 'lab' || !kv.list) return r;
    const hoy = fecha(now); const limite = now.getTime() - SIN_USO_DIAS * DIA;
    const eq = new Set(equipo.map((e) => String(e).trim().toLowerCase()).filter(Boolean));
    const prefijo = prefijoLic(canal); let cursor: string | undefined;
    do {
      const pag: any = await kv.list({ prefix: prefijo, cursor });
      for (const k of pag.keys || []) {
        const email = String(k.name).slice(prefijo.length);
        if (!email || email.includes(':')) continue; // en Real, «lic:beta:…» es de otro canal
        r.revisadas++;
        if (eq.has(email.toLowerCase())) { r.equipo++; continue; }
        const l = ((await kv.get(k.name, 'json')) || {}) as LicMin;
        if (suscripcionActiva(l, hoy)) { r.conSuscripcion++; continue; }
        const uso = String((await kv.get(claveUso(canal, await huellaTel(email)))) || '');
        // Última señal de vida: el último uso anotado, el último cambio de la licencia o su fin, la más reciente.
        const ultima = Math.max(...[uso, l.updatedAt, l.hasta].map((x) => (x ? Date.parse(String(x).length === 10 ? x + 'T00:00:00Z' : String(x)) : NaN)).filter((n) => !Number.isNaN(n)), 0);
        if (ultima >= limite) continue;
        r.candidatas++; if (l.origen === 'regalo') r.regalo++; else r.otras++;
      }
      cursor = pag.list_complete ? undefined : pag.cursor;
    } while (cursor);
  } catch { /* nunca rompe el cron */ }
  return r;
}
