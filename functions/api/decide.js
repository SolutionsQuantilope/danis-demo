// The owner's Confirm / Refuse buttons (Telegram or email). The per-order secret token authorises the change.
// Confirm acts on the first tap. Refuse first shows a form (preset reasons or a free text), so a link pre-loader can never refuse an order.
import { REASONS, customerLink } from '../_notify.js';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const page = (body, status = 200) => new Response(
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Danis</title>' +
  '<style>body{font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:1.4rem;color:#2b1646}h2{color:#592b89}' +
  'label{display:block;padding:.7rem .8rem;margin:.4rem 0;border:1px solid #e3d8f0;border-radius:10px}textarea{width:100%;box-sizing:border-box;font:inherit;padding:.6rem;border:1px solid #e3d8f0;border-radius:10px}' +
  '.btn{display:block;width:100%;box-sizing:border-box;text-align:center;font:700 1rem system-ui;padding:.9rem;border:0;border-radius:12px;margin:.6rem 0;text-decoration:none;cursor:pointer}' +
  '.red{background:#c0392b;color:#fff}.wa{background:#25d366;color:#073b1b}.err{color:#c0392b;font-weight:700}</style><body>' + body,
  { status, headers: { 'content-type': 'text/html; charset=utf-8' } });

const getOrder = (env, id, t) => env.DB.prepare('SELECT id,name,phone,total,status,refuse_reason FROM orders WHERE id=? AND token=?').bind(id, t).first();
const waBtn = (o, kind, reason) => `<a class="btn wa" href="${esc(customerLink(o, kind, reason))}">💬 Écrire à ${esc(o.name)} sur WhatsApp</a>`;

function refuseForm(o, q, error, picked, other) {
  const radios = REASONS.map((r) => `<label><input type="radio" name="reason" value="${r.id}" ${picked === r.id ? 'checked' : ''}> ${esc(r.fr)}</label>`).join('');
  return page(`<h2>Refuser la commande ${esc(o.id)}</h2><p>${esc(o.name)} · ${esc(o.total)} FCFA</p>${error ? `<p class="err">${esc(error)}</p>` : ''}
<form method="post" action="/api/decide?id=${encodeURIComponent(q.id)}&t=${encodeURIComponent(q.t)}&a=refuse">${radios}
<label><input type="radio" name="reason" value="other" ${picked === 'other' ? 'checked' : ''}> Autre motif :<br><textarea name="other" rows="3" maxlength="200" placeholder="Écrivez le motif">${esc(other)}</textarea></label>
<button class="btn red" type="submit">Refuser la commande</button></form>`);
}

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), q = { id: u.searchParams.get('id'), t: u.searchParams.get('t') }, a = u.searchParams.get('a');
  if (!q.id || !q.t || !['confirm', 'refuse'].includes(a)) return page('<h2>Lien invalide</h2>', 400);
  const o = await getOrder(env, q.id, q.t);
  if (!o) return page('<h2>Commande introuvable</h2>', 404);
  if (a === 'refuse') {
    if (o.status !== 'pending') return page(`<h2>Commande ${esc(o.id)} déjà traitée</h2>${o.status === 'refused' ? waBtn(o, 'refuse', o.refuse_reason) : ''}`, 409);
    return refuseForm(o, q, '', '', '');
  }
  if (o.status === 'pending') await env.DB.prepare("UPDATE orders SET status='confirmed' WHERE id=? AND token=? AND status='pending'").bind(q.id, q.t).run();
  else if (o.status !== 'confirmed') return page(`<h2>Commande ${esc(o.id)} déjà traitée</h2>`, 409);
  return page(`<h2>Commande ${esc(o.id)} confirmée ✔</h2><p>Prévenez le client en un clic :</p>${waBtn(o, 'confirm')}`);
}

export async function onRequestPost({ request, env }) {
  const u = new URL(request.url), q = { id: u.searchParams.get('id'), t: u.searchParams.get('t') };
  if (u.searchParams.get('a') !== 'refuse') return page('<h2>Lien invalide</h2>', 400);
  const o = q.id && q.t ? await getOrder(env, q.id, q.t) : null;
  if (!o) return page('<h2>Commande introuvable</h2>', 404);
  if (o.status !== 'pending') return page(`<h2>Commande ${esc(o.id)} déjà traitée</h2>`, 409);
  const f = await request.formData();
  const picked = String(f.get('reason') || ''), other = String(f.get('other') || '').trim().slice(0, 200);
  const preset = REASONS.find((r) => r.id === picked);
  const reason = picked === 'other' ? other : preset ? preset.fr : '';
  if (!reason) return refuseForm(o, q, picked === 'other' ? 'Écrivez le motif du refus.' : 'Choisissez un motif.', picked, other);
  await env.DB.prepare("UPDATE orders SET status='refused', refuse_reason=? WHERE id=? AND token=? AND status='pending'").bind(reason, q.id, q.t).run();
  return page(`<h2>Commande ${esc(o.id)} refusée</h2><p>Motif : ${esc(reason)}</p><p>Prévenez le client en un clic :</p>${waBtn(o, 'refuse', reason)}`);
}
