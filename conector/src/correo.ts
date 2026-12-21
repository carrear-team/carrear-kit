// Correos automáticos de CarrEar (10-dic-2026, Eric): bienvenida al comprar o al recibir un regalo, aviso 7 días antes del fin
// y aviso el día en que termina el acceso gratis. Salen de hello@carrearworks.com con Bird (POST /v1/email/messages).
// Sin BIRD_API_KEY no se manda nada (el Worker sigue igual). Cada correo se manda una sola vez: marca «mail:<tipo>:<canal>:<huella del correo>[:<fecha>]» (400 días).
// Solo correo transaccional del contrato (RGPD art. 6.1.b): nada de marketing.
import { canalDe, claveLic, MARKETPLACE, PLUGIN, type Lic, type WebEnv } from './web.ts';

type Tipo = 'bienvenida' | 'aviso7' | 'fin';
const hoy = () => new Date().toISOString().slice(0, 10);
const masDias = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10);
async function huella(email: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.toLowerCase()));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const esc = (v: any) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Idioma del cliente: el que trae la licencia (web o alta del regalo) si es es|fr|en; si no, el primero válido de Accept-Language; si no, es.
export function idioma(v?: any, accept?: string | null) {
  const ok = (x: any) => ['es', 'fr', 'en'].includes(x);
  const a = String(v ?? '').trim().toLowerCase().slice(0, 2);
  if (ok(a)) return a;
  for (const parte of String(accept || '').split(',')) { const x = parte.trim().toLowerCase().slice(0, 2); if (ok(x)) return x; }
  return 'es';
}

function fechaLarga(d: string, lang: string) {
  try { return new Date(d + 'T12:00:00Z').toLocaleDateString(lang === 'fr' ? 'fr-FR' : lang === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); } catch { return d; }
}

const T: Record<string, any> = {
  es: {
    bienvenida: { asunto: 'Bienvenido a My CarrEar: así instalas tu equipo', titulo: '¡Bienvenido a tu equipo!' },
    aviso7: { asunto: 'Tu acceso gratis a My CarrEar termina en 7 días' },
    fin: { asunto: 'Tu acceso gratis a My CarrEar termina hoy' },
    acceso: (h: string, regalo: boolean, real: boolean) => regalo ? `Tu acceso gratis está activo hasta el ${h}. Como entraste en la prueba, mantienes 12 meses el precio de fundador si decides seguir.` : real ? `Tu mes gratis está activo hasta el ${h}; ese día es el primer cobro.` : `Tu mes gratis está activo hasta el ${h}.`,
    intro: 'La instalación son unos 20 minutos y después unos 10 por agente (unos 90 en total; puedes hacerlo en dos ratos). Hazlo en tu computadora, en la app de Claude o en claude.ai, con la misma cuenta de Google de este correo. Para las tareas automáticas necesitas Claude Pro o superior.',
    piloto: {
      asunto: 'Bienvenido a la prueba de My CarrEar: tu equipo te espera', titulo: 'Gracias por entrar en la prueba',
      intro: (h: string) => `Eres de las primeras personas en probar tu equipo de agentes, y lo que nos cuentes decide cómo será My CarrEar. Tu acceso es gratis hasta el ${h} y, si decides seguir, mantienes 12 meses el precio de fundador.`,
      antesT: 'Antes de empezar',
      antes: ['Claude Pro o superior (en Free funciona, pero sin las tareas que tu equipo hace solo).', 'La app de Claude en tu computadora.', 'Este mismo Gmail para todo: Claude, Gmail, Drive, Calendar y Sheets.'],
      tiempo: '<b>Cuánto tarda:</b> unos 20 minutos para instalar y luego unos 10 por agente (unos 90 en total, mejor en dos ratos: hoy instalas y conoces a Helena, tu coach; otro día, los otros 5 agentes). Tarda porque tu equipo aprende de ti; cuanto más le cuentas, mejor trabaja.',
      aviso14: (web: string) => `Recibes este correo porque hay una licencia regalo de CarrEar con esta dirección: la pediste tú en un formulario o alguien nos la dio para regalártela. CarrEar la usa solo para activar tu acceso y avisarte de él (más en <a href="${web}/privacidad/">${web.replace(/^https?:\/\//, '')}/privacidad</a>). Si no la quieres, responde «No, gracias» y borramos tu dirección y tu licencia.`,
      pasosT: 'Instálalo en 4 pasos',
      mision: '<b>Tu misión de la primera semana:</b> una cosa con cada agente. Con Helena, termina tus criterios de trabajo ideal · a Claire, pídele tus prioridades de mañana · con Leo, agenda una cita real · con Nina, revisa 3 vacantes · con Marco, abre la ficha de un proceso · a Maya, pídele que revise tu CV.',
      ayuda: '<b>Si algo no funciona,</b> responde a este correo y cuéntanos qué intentabas y qué pasó: lo lee nuestro equipo de soporte. Solemos contestar en menos de 24 horas (antes si estás bloqueado) y te contamos lo que cambia gracias a ti.',
    },
    pasos: (p: string) => [
      `<b>Añade CarrEar a tu Claude.</b> En la barra izquierda: Plugins › Agregar › Agregar marketplace › Agregar desde un repositorio. Pega <code>${MARKETPLACE}</code>, haz clic en Sincronizar y luego, en «De tus marketplaces», abre «${p}» y haz clic en Agregar.`,
      `<b>Conecta tu acceso.</b> En Plugins, junto a «${p}»: Terminar la configuración › Conectar, entra con Google con este mismo correo y haz clic en Permitir.`,
      '<b>Crea tu proyecto.</b> Proyectos › Nuevo proyecto, llámalo «Digital Brain» y escribe en el cuadro de mensaje del proyecto (si trabaja con hilos, el instalador se abre como un hilo).',
      '<b>Escribe «Instala CarrEar».</b> Tu instalador hace el resto.',
    ],
    boton: 'Ver los pasos con imágenes',
    aviso7txt: (h: string, regalo: boolean) => regalo
      ? `Tu acceso gratis a My CarrEar termina el ${h}. Para seguir con tu equipo, suscríbete con este mismo Gmail; como entraste en la prueba, mantienes 12 meses el precio de fundador. Tus datos se quedan donde están, en tu Drive y tu Claude. ¿Qué te haría seguir? Responde a este correo y nos lo cuentas.`
      : `Tu mes gratis termina el ${h}; ese día se hace el primer cobro de tu suscripción. Si quieres cambiar de plan o cancelar, puedes hacerlo antes en Mi cuenta.`,
    fintxt: 'Tu acceso gratis a My CarrEar termina hoy. Para seguir con tu equipo, suscríbete con este mismo Gmail; como entraste en la prueba, mantienes 12 meses el precio de fundador. Tus datos no se pierden. ¿Qué te haría seguir? Responde a este correo y nos lo cuentas.',
    seguir: 'Seguir con My CarrEar', cuenta: 'Mi cuenta',
    pie: 'Este correo te llega porque tienes acceso a My CarrEar. ¿Dudas? Responde a este correo.',
  },
  fr: {
    bienvenida: { asunto: 'Bienvenue sur My CarrEar : installez votre équipe', titulo: 'Bienvenue dans votre équipe !' },
    aviso7: { asunto: 'Votre accès gratuit à My CarrEar se termine dans 7 jours' },
    fin: { asunto: 'Votre accès gratuit à My CarrEar se termine aujourd’hui' },
    acceso: (h: string, regalo: boolean, real: boolean) => regalo ? `Votre accès gratuit est actif jusqu’au ${h}. Comme vous avez participé à l’essai, vous gardez pendant 12 mois le prix fondateur si vous continuez.` : real ? `Votre mois gratuit est actif jusqu’au ${h} ; ce jour-là a lieu le premier prélèvement.` : `Votre mois gratuit est actif jusqu’au ${h}.`,
    intro: 'L’installation prend environ 20 minutes, puis environ 10 par agent (environ 90 au total ; vous pouvez le faire en deux fois). Faites-le sur votre ordinateur, dans l’application Claude ou sur claude.ai, avec le même compte Google que cet e-mail. Pour les tâches automatiques, il faut Claude Pro ou supérieur.',
    piloto: {
      asunto: 'Bienvenue dans l’essai My CarrEar : votre équipe vous attend', titulo: 'Merci de participer à l’essai',
      intro: (h: string) => `Vous faites partie des premières personnes à tester votre équipe d’agents, et vos retours décident de ce que sera My CarrEar. Votre accès est gratuit jusqu’au ${h} et, si vous continuez, vous gardez pendant 12 mois le prix fondateur.`,
      antesT: 'Avant de commencer',
      antes: ['Claude Pro ou supérieur (en Free cela fonctionne, mais sans les tâches que votre équipe fait seule).', 'L’application Claude sur votre ordinateur.', 'Ce même Gmail pour tout : Claude, Gmail, Drive, Agenda et Sheets.'],
      tiempo: '<b>Durée :</b> environ 20 minutes pour l’installation, puis environ 10 par agent (environ 90 au total, de préférence en deux fois : aujourd’hui, l’installation et la rencontre avec Helena, votre coach ; un autre jour, les 5 autres agents). Cela prend du temps parce que votre équipe apprend de vous : plus vous lui en dites, mieux elle travaille.',
      aviso14: (web: string) => `Vous recevez ce message car une licence CarrEar offerte est liée à cette adresse : vous l’avez demandée dans un formulaire, ou une personne nous l’a donnée pour vous l’offrir. CarrEar l’utilise uniquement pour activer votre accès et vous en informer (détails sur <a href="${web}/privacidad/">${web.replace(/^https?:\/\//, '')}/privacidad</a>). Si vous n’en voulez pas, répondez « Non merci » et nous supprimerons votre adresse et votre licence.`,
      pasosT: 'Installez-le en 4 étapes',
      mision: '<b>Votre mission de la première semaine :</b> une chose avec chaque agent. Avec Helena, terminez vos critères de poste idéal · demandez à Claire vos priorités de demain · avec Leo, planifiez un vrai rendez-vous · avec Nina, passez en revue 3 offres · avec Marco, ouvrez la fiche d’un processus · demandez à Maya de relire votre CV.',
      ayuda: '<b>Si quelque chose ne marche pas,</b> répondez à cet e-mail en nous disant ce que vous essayiez de faire et ce qui s’est passé : notre équipe de support le lit. Nous répondons en général sous 24 heures (plus vite si vous êtes bloqué) et nous vous racontons ce qui change grâce à vous.',
    },
    pasos: (p: string) => [
      `<b>Ajoutez CarrEar à Claude.</b> Dans la barre de gauche : Plug-ins › Ajouter › Ajouter une marketplace › Depuis un dépôt. Collez <code>${MARKETPLACE}</code>, cliquez sur Synchroniser puis, dans vos marketplaces, ouvrez « ${p} » et cliquez sur Ajouter.`,
      `<b>Connectez votre accès.</b> Dans Plug-ins, à côté de « ${p} » : Terminer la configuration › Connecter, connectez-vous avec Google avec ce même e-mail et cliquez sur Autoriser.`,
      '<b>Créez votre projet.</b> Projets › Nouveau projet, nommez-le « Digital Brain » et écrivez dans la zone de message du projet (s’il fonctionne avec des fils, l’installateur s’ouvre dans un fil).',
      '<b>Écrivez « Instala CarrEar ».</b> Votre installateur fait le reste.',
    ],
    boton: 'Voir les étapes en images',
    aviso7txt: (h: string, regalo: boolean) => regalo
      ? `Votre accès gratuit à My CarrEar se termine le ${h}. Pour garder votre équipe, abonnez-vous avec ce même Gmail ; comme vous avez participé à l’essai, vous gardez pendant 12 mois le prix fondateur. Vos données restent dans votre Drive et votre Claude. Qu’est-ce qui vous ferait continuer ? Répondez à cet e-mail pour nous le dire.`
      : `Votre mois gratuit se termine le ${h} ; ce jour-là a lieu le premier prélèvement. Pour changer d’offre ou résilier, rendez-vous avant dans Mon compte.`,
    fintxt: 'Votre accès gratuit à My CarrEar se termine aujourd’hui. Pour garder votre équipe, abonnez-vous avec ce même Gmail ; comme vous avez participé à l’essai, vous gardez pendant 12 mois le prix fondateur. Vos données ne sont pas perdues. Qu’est-ce qui vous ferait continuer ? Répondez à cet e-mail pour nous le dire.',
    seguir: 'Continuer avec My CarrEar', cuenta: 'Mon compte',
    pie: 'Vous recevez cet e-mail car vous avez un accès à My CarrEar. Une question ? Répondez à cet e-mail.',
  },
  en: {
    bienvenida: { asunto: 'Welcome to My CarrEar: set up your team', titulo: 'Welcome to your team!' },
    aviso7: { asunto: 'Your free access to My CarrEar ends in 7 days' },
    fin: { asunto: 'Your free access to My CarrEar ends today' },
    acceso: (h: string, regalo: boolean, real: boolean) => regalo ? `Your free access is active until ${h}. As an early tester, you keep the founder price for 12 months if you continue.` : real ? `Your free month is active until ${h}; your first payment is on that day.` : `Your free month is active until ${h}.`,
    intro: 'Setup takes about 20 minutes, then about 10 per agent (about 90 in total; you can split it in two). Do it on your computer, in the Claude app or at claude.ai, with the same Google account as this email. You need Claude Pro or higher for the automatic tasks.',
    piloto: {
      asunto: 'Welcome to the My CarrEar trial: your team is waiting', titulo: 'Thank you for joining the trial',
      intro: (h: string) => `You are one of the first people to try your team of agents, and what you tell us shapes what My CarrEar becomes. Your access is free until ${h} and, if you continue, you keep the founder price for 12 months.`,
      antesT: 'Before you start',
      antes: ['Claude Pro or higher (Free works, but without the tasks your team runs on its own).', 'The Claude app on your computer.', 'This same Gmail for everything: Claude, Gmail, Drive, Calendar and Sheets.'],
      tiempo: '<b>How long it takes:</b> about 20 minutes to install, then about 10 per agent (about 90 in total, best in two sittings: today, install and meet Helena, your coach; another day, the other 5 agents). It takes time because your team learns from you; the more you tell it, the better it works.',
      aviso14: (web: string) => `You get this email because a CarrEar gift licence is linked to this address: you asked for it in a form, or someone gave it to us for you. CarrEar uses it only to activate your access and tell you about it (details at <a href="${web}/privacidad/">${web.replace(/^https?:\/\//, '')}/privacidad</a>). If you don't want it, reply "No, thanks" and we delete your address and licence.`,
      pasosT: 'Install it in 4 steps',
      mision: '<b>Your first-week mission:</b> one thing with each agent. With Helena, finish your ideal-job criteria · ask Claire for tomorrow’s priorities · with Leo, book a real meeting · with Nina, review 3 job offers · with Marco, open a process card · ask Maya to review your CV.',
      ayuda: '<b>If something doesn’t work,</b> reply to this email and tell us what you were trying to do and what happened: our support team reads it. We usually answer within 24 hours (sooner if you are blocked) and tell you what changes thanks to you.',
    },
    pasos: (p: string) => [
      `<b>Add CarrEar to Claude.</b> In the left bar: Plugins › Add › Add marketplace › Add from a repository. Paste <code>${MARKETPLACE}</code>, click Sync, then under your marketplaces open “${p}” and click Add.`,
      `<b>Connect your access.</b> In Plugins, next to “${p}”: Finish setup › Connect, sign in with Google using this same email and click Allow.`,
      '<b>Create your project.</b> Projects › New project, name it “Digital Brain” and type in the project’s message box (if it works with threads, the installer opens as a thread).',
      '<b>Type “Instala CarrEar”.</b> Your installer does the rest.',
    ],
    boton: 'See the steps with pictures',
    aviso7txt: (h: string, regalo: boolean) => regalo
      ? `Your free access to My CarrEar ends on ${h}. To keep your team, subscribe with this same Gmail; as an early tester you keep the founder price for 12 months. Your data stays where it is, in your Drive and your Claude. What would make you stay? Reply to this email and tell us.`
      : `Your free month ends on ${h}; your first payment is on that day. To change plan or cancel, go to My account before then.`,
    fintxt: 'Your free access to My CarrEar ends today. To keep your team, subscribe with this same Gmail; as an early tester you keep the founder price for 12 months. Your data is not lost. What would make you stay? Reply to this email and tell us.',
    seguir: 'Continue with My CarrEar', cuenta: 'My account',
    pie: 'You get this email because you have access to My CarrEar. Questions? Just reply.',
  },
};

function marco(cuerpo: string, pie: string) {
  return `<!doctype html><html><body style="margin:0;background:#f6f4ef;font-family:Helvetica,Arial,sans-serif;color:#1d1d1b">
<div style="max-width:560px;margin:0 auto;padding:28px 22px;background:#fff">
<p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#7a756c;margin:0 0 18px">My CarrEar</p>
${cuerpo}
<p style="font-size:12px;color:#7a756c;margin-top:28px;border-top:1px solid #eee;padding-top:14px">${esc(pie)}</p>
</div></body></html>`;
}
const boton = (href: string, txt: string) => `<p style="margin:22px 0"><a href="${href}" style="background:#1d1d1b;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;display:inline-block">${esc(txt)}</a></p>`;

export function armarCorreo(tipo: Tipo, l: Lic, base: string) {
  const lang = idioma(l.lang);
  const t = T[lang];
  const regalo = l.origen === 'regalo';
  const h = fechaLarga(l.hasta, lang);
  const plugin = /\/\/beta\./.test(base) ? 'carrear-beta' : PLUGIN;
  if (tipo === 'bienvenida' && regalo) { // clientes de prueba (piloto): bienvenida propia
    const q = t.piloto;
    const pasos = t.pasos(plugin).map((x: string) => `<li style="margin:0 0 12px">${x}</li>`).join('');
    const antes = q.antes.map((x: string) => `<li style="margin:0 0 6px">${esc(x)}</li>`).join('');
    const h2 = (x: string) => `<p style="font-weight:bold;margin:20px 0 8px">${esc(x)}</p>`;
    const html = marco(`<h1 style="font-size:22px;margin:0 0 10px">${esc(q.titulo)}</h1>
<p>${esc(q.intro(h))}</p>${h2(q.antesT)}<ul style="padding-left:20px">${antes}</ul><p>${q.tiempo}</p>
${h2(q.pasosT)}<ol style="padding-left:20px">${pasos}</ol>${boton(base + '/#gracias&lang=' + lang, t.boton)}<p>${q.mision}</p><p>${q.ayuda}</p>
<p style="font-size:12px;color:#7a756c;margin-top:22px">${q.aviso14(base)}</p>`, t.pie); // aviso RGPD art. 13/14 (texto de la DPO, 11-dic; neutro desde el 21-dic: vale para quien la pidió en un formulario y para quien se la regalaron)
    return { asunto: q.asunto, html };
  }
  if (tipo === 'bienvenida') {
    const pasos = t.pasos(plugin).map((x: string) => `<li style="margin:0 0 12px">${x}</li>`).join('');
    const html = marco(`<h1 style="font-size:22px;margin:0 0 10px">${esc(t.bienvenida.titulo)}</h1>
<p>${esc(t.acceso(h, regalo, l.modo === 'real'))}</p><p style="color:#555">${esc(t.intro)}</p>
<ol style="padding-left:20px">${pasos}</ol>${boton(base + '/#gracias&lang=' + lang, t.boton)}`, t.pie);
    return { asunto: t.bienvenida.asunto, html };
  }
  const txt = tipo === 'aviso7' ? t.aviso7txt(h, regalo) : t.fintxt;
  const destino = regalo || tipo === 'fin' ? base + '/#c7' : base + '/cuenta';
  const html = marco(`<p>${esc(txt)}</p>${boton(destino, regalo || tipo === 'fin' ? t.seguir : t.cuenta)}`, t.pie);
  return { asunto: t[tipo].asunto, html };
}

async function enviar(env: WebEnv, para: string, asunto: string, html: string, idem: string) {
  const key = String(env.BIRD_API_KEY || '');
  if (!key) return { ok: false, motivo: 'sin BIRD_API_KEY' };
  const region = /^b[km]_(eu1|us1)_/.exec(key)?.[1] || 'eu1';
  const from = env.MAIL_FROM || 'My CarrEar <hello@carrearworks.com>';
  const r = await fetch(`https://${region}.platform.bird.com/v1/email/messages`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'Idempotency-Key': idem.slice(0, 200) },
    body: JSON.stringify({ from, to: [para], reply_to: ['hello@carrearworks.com'], subject: asunto, html, category: 'transactional', track_opens: false, track_clicks: false, tags: [{ name: 'tipo', value: idem.split('/')[0] }] }),
  });
  return { ok: r.ok, motivo: r.ok ? '' : 'Bird ' + r.status };
}

// Manda un correo una sola vez por persona (y por fecha de fin en los avisos). Nunca lanza: un fallo de correo no rompe la compra.
export async function correoUnaVez(env: WebEnv, tipo: Tipo, email: string, l: Lic, base: string) {
  try {
    if (canalDe(env) === 'lab' || !l || !email) return { ok: false, motivo: 'no aplica' };
    const marca = `mail:${tipo}:${canalDe(env)}:${await huella(email)}` + (tipo === 'bienvenida' ? '' : ':' + l.hasta); // huella, no el correo en claro (DPO)
    if (await env.OAUTH_KV.get(marca)) return { ok: false, motivo: 'ya enviado' };
    // Candado corto (Arquitecto, 11-dic, cond. c): dos corridas que se cruzan (cron de 15 min, cron diario, web o Stripe) no mandan dos veces.
    // El KV tarda en propagarse; la Idempotency-Key de Bird (la misma marca) cubre el hueco que quede.
    const candado = marca + ':envio';
    if (await env.OAUTH_KV.get(candado)) return { ok: false, motivo: 'envío en curso' };
    await env.OAUTH_KV.put(candado, '1', { expirationTtl: 120 });
    const { asunto, html } = armarCorreo(tipo, l, base);
    const r = await enviar(env, email, asunto, html, `${tipo}/${marca}`);
    if (r.ok) await env.OAUTH_KV.put(marca, new Date().toISOString(), { expirationTtl: 400 * 86400 });
    else await env.OAUTH_KV.delete(candado); // si falló, la siguiente corrida lo reintenta
    return r;
  } catch (e: any) { return { ok: false, motivo: String(e?.message || e) }; }
}

// Corrida diaria (cron del Worker): recorre las licencias de SU canal y manda bienvenida (regalos dados a mano),
// el aviso 7 días antes del fin y el aviso del día del fin. Solo licencias de prueba gratis: regalo o suscripción en periodo de prueba.
export async function correosDelDia(env: WebEnv, base: string, ahora = hoy()) {
  const c = canalDe(env);
  if (c === 'lab') return { revisadas: 0, enviados: 0 };
  const prefijo = c === 'real' ? 'lic:' : `lic:${c}:`;
  let cursor: string | undefined; let revisadas = 0, enviados = 0;
  do {
    const pag: any = await (env.OAUTH_KV as any).list({ prefix: prefijo, cursor });
    for (const k of pag.keys) {
      const email = k.name.slice(prefijo.length);
      if (!email || email.includes(':')) continue; // en Real, las claves «lic:beta:…» son de otro canal
      const l = (await env.OAUTH_KV.get(k.name, 'json')) as Lic | null;
      if (!l || !l.hasta) continue;
      revisadas++;
      // Aviso de suscripción solo si habrá cobro de verdad (modo real); las de prueba (4242) no cobran nada.
      const gratis = l.origen === 'regalo' || (l.stripeStatus === 'trialing' && l.modo === 'real');
      if (l.estado === 'activa' && l.origen === 'regalo' && l.hasta >= ahora) {
        const r = await correoUnaVez(env, 'bienvenida', email, l, base); if (r.ok) enviados++;
      }
      if (!gratis) continue;
      if (l.hasta === masDias(ahora, 7)) { const r = await correoUnaVez(env, 'aviso7', email, l, base); if (r.ok) enviados++; }
      if (l.origen === 'regalo' && l.hasta === ahora) { const r = await correoUnaVez(env, 'fin', email, l, base); if (r.ok) enviados++; }
    }
    cursor = pag.list_complete ? undefined : pag.cursor;
  } while (cursor);
  return { revisadas, enviados };
}

// Bienvenida inmediata de los regalos (m-20261210-bienvenida-inmediata-al-dar-una-licencia; Eric 10-dic, firmas 11-dic):
// cron cada 15 min (wrangler.toml, Real y Beta) que SOLO manda la bienvenida de los regalos dados a mano; el resto sigue en correosDelDia.
// Para no leer todo el KV (Arquitecto, cond. b): dos listados (marcas de bienvenida ya enviadas y licencias del canal) y solo se lee
// la licencia de quien aún no tiene marca. Misma vía y misma marca que todo lo demás: correoUnaVez.
async function listarTodo(env: WebEnv, prefix: string) {
  const out: string[] = []; let cursor: string | undefined;
  do {
    const pag: any = await (env.OAUTH_KV as any).list({ prefix, cursor });
    for (const k of pag.keys) out.push(k.name);
    cursor = pag.list_complete ? undefined : pag.cursor;
  } while (cursor);
  return out;
}
// Ventana de envío 9:30–21:30 en París (carrear-reglas §2): fuera de ella espera a la primera corrida de las 9:30.
export function enVentana(d = new Date()) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
  return p >= '09:30' && p <= '21:30';
}
export async function bienvenidasPendientes(env: WebEnv, base: string, ahora = hoy(), momento = new Date()) {
  const c = canalDe(env);
  if (c === 'lab' || !enVentana(momento)) return { pendientes: 0, enviados: 0 };
  const pref = `mail:bienvenida:${c}:`;
  const enviadas = new Set((await listarTodo(env, pref)).map((k) => k.slice(pref.length)).filter((h) => !h.includes(':')));
  const prefijo = c === 'real' ? 'lic:' : `lic:${c}:`;
  let pendientes = 0, enviados = 0;
  for (const k of await listarTodo(env, prefijo)) {
    const email = k.slice(prefijo.length);
    if (!email || email.includes(':')) continue; // en Real, las claves «lic:beta:…» son de otro canal
    if (enviadas.has(await huella(email))) continue;
    const l = (await env.OAUTH_KV.get(k, 'json')) as Lic | null;
    if (!l || l.estado !== 'activa' || l.origen !== 'regalo' || !l.hasta || l.hasta < ahora) continue;
    pendientes++;
    const r = await correoUnaVez(env, 'bienvenida', email, l, base); if (r.ok) enviados++;
  }
  return { pendientes, enviados };
}

export { claveLic };
