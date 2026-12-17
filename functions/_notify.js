// Notify the shop of a new order: Telegram and/or email (Resend), whichever is configured.
// Env vars (Pages secrets): TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, RESEND_API_KEY, OWNER_EMAIL, FROM_EMAIL, OWNER_WHATSAPP.
export function orderText(o, names) {
  const lines = Object.entries(o.items).map(([id, q]) => ` - ${q} x ${names[id]}`);
  return `Nouvelle commande ${o.id}\n${lines.join('\n')}${o.discount ? '\nRemise jeu: -' + o.discount + ' FCFA' : ''}\nTotal: ${o.total} FCFA\n` +
    `${o.mode === 'delivery' ? 'Livraison: ' + o.addr : 'Retrait en boutique'}${o.due ? '\nPour: ' + o.due : ''}\n` +
    `Client: ${o.name} ${o.phone}\nPaiement: ${o.pay}${o.note ? '\nMessage: ' + o.note : ''}`;
}

const PAY_LABEL = { wave: 'Wave', om: 'Orange Money', card: 'Carte bancaire', cash: 'Espèces' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// wa.me needs the full international number. Local Senegalese numbers (9 digits, 7x or 3x) get 221.
export function waNumber(phone) {
  const raw = String(phone).trim();
  let d = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) return d;
  if (d.startsWith('00')) return d.slice(2);
  return d.length === 9 && /^[37]/.test(d) ? '221' + d : d;
}

// Reasons offered when the shop refuses an order (the owner can also type their own).
export const REASONS = [
  { id: 'stock', fr: 'Rupture de stock' },
  { id: 'zone', fr: 'Adresse hors de notre zone de livraison' },
  { id: 'slot', fr: 'Créneau demandé indisponible' },
  { id: 'closed', fr: 'Boutique fermée à cette date' },
  { id: 'unreachable', fr: 'Client injoignable' },
  { id: 'payment', fr: 'Paiement non reçu' }
];

// One-click WhatsApp link to the customer, with a ready-made French message.
export function customerLink(o, kind, reason) {
  const sig = ' - Danis';
  const text = kind === 'confirm'
    ? `Bonjour ${o.name}, bonne nouvelle : votre commande ${o.id} (${o.total} FCFA) est confirmée. Merci de votre confiance !${sig}`
    : kind === 'refuse'
      ? `Bonjour ${o.name}, nous sommes désolés : nous ne pouvons pas honorer votre commande ${o.id}. Motif : ${reason}. N'hésitez pas à nous écrire ou à repasser commande.${sig}`
      : `Bonjour ${o.name}, ici Danis. Nous avons bien reçu votre commande ${o.id} (${o.total} FCFA).`;
  return `https://wa.me/${waNumber(o.phone)}?text=${encodeURIComponent(text)}`;
}

export function telegramMessage(o, names) {
  const items = Object.entries(o.items).map(([id, q]) => `• ${q} × ${esc(names[id])}`);
  return [
    `🧁 <b>Nouvelle commande ${o.id}</b>`, '',
    ...items, '',
    o.discount ? `🦀 Remise jeu : -${o.discount} FCFA` : null,
    o.delivery ? `Frais de livraison : ${o.delivery} FCFA` : null,
    `<b>Total : ${o.total} FCFA</b>`,
    `Paiement : ${PAY_LABEL[o.pay] || o.pay}`, '',
    o.mode === 'delivery' ? `🛵 Livraison : ${esc(o.addr)}` : '🏪 Retrait en boutique',
    o.due ? `📅 Pour le : ${esc(o.due.split('-').reverse().join('/'))}` : null,
    o.note ? `📝 Message : ${esc(o.note)}` : null, '',
    `👤 ${esc(o.name)}`,
    `📞 <a href="${customerLink(o)}">${esc(o.phone)}</a> (touchez pour écrire sur WhatsApp)`
  ].filter((l) => l !== null).join('\n');
}

async function sendTelegram(env, o, names, confirm, refuse) {
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    // Confirm/Refuse stay as buttons: Telegram never pre-loads button URLs, so they cannot fire by themselves.
    body: JSON.stringify({
      chat_id: env.TELEGRAM_CHAT_ID, text: telegramMessage(o, names), parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [
        [{ text: '💬 Écrire au client sur WhatsApp', url: customerLink(o) }],
        [{ text: '✅ Confirmer', url: confirm }, { text: '❌ Refuser', url: refuse }]
      ] }
    })
  });
  if (!r.ok) console.error('telegram failed', r.status, await r.text());
  return r.ok;
}

async function sendEmail(env, o, text, confirm, refuse) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.FROM_EMAIL || 'Danis <onboarding@resend.dev>', to: [env.OWNER_EMAIL], subject: 'Commande ' + o.id + ' - ' + o.total + ' FCFA',
      html: `<pre>${esc(text)}</pre><p><a href="${confirm}">Confirmer</a> | <a href="${refuse}">Refuser</a></p><p><a href="${customerLink(o)}">Écrire au client sur WhatsApp</a></p>`
    })
  });
  if (!r.ok) console.error('email failed', r.status);
  return r.ok;
}

export async function notifyShop(env, o, origin, names) {
  const text = orderText(o, names);
  const confirm = `${origin}/api/decide?id=${o.id}&t=${o.token}&a=confirm`;
  const refuse = `${origin}/api/decide?id=${o.id}&t=${o.token}&a=refuse`;
  const sends = [];
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) sends.push(sendTelegram(env, o, names, confirm, refuse));
  if (env.RESEND_API_KEY && env.OWNER_EMAIL) sends.push(sendEmail(env, o, text, confirm, refuse));
  if (!sends.length) { console.log(text, confirm, refuse, customerLink(o)); return false; }
  const results = await Promise.allSettled(sends);
  return results.some((r) => r.status === 'fulfilled' && r.value);
}
