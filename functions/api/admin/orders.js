import { REASONS, customerLink } from '../../_notify.js';
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT id,created,status,name,phone,mode,addr,due,note,pay,items,total,discount,refuse_reason FROM orders ORDER BY created DESC LIMIT 100').all();
  const names = {};
  (await env.DB.prepare('SELECT id,fr FROM products').all()).results.forEach((p) => { names[p.id] = p.fr; });
  const kind = (o) => (o.status === 'refused' ? 'refuse' : o.status === 'confirmed' || o.status === 'done' ? 'confirm' : 'hello');
  return json({
    names, reasons: REASONS.map((r) => r.fr),
    orders: results.map((o) => ({ ...o, items: JSON.parse(o.items), wa: customerLink(o, kind(o), o.refuse_reason || '') }))
  });
}

export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400); }
  if (!['pending', 'confirmed', 'refused', 'done', 'cancelled'].includes(b.status)) return json({ error: 'status' }, 400);
  const reason = String(b.reason == null ? '' : b.reason).trim().slice(0, 200);
  if (b.status === 'refused' && !reason) return json({ error: 'reason' }, 400);
  const r = await env.DB.prepare('UPDATE orders SET status=?, refuse_reason=? WHERE id=?').bind(b.status, b.status === 'refused' ? reason : null, b.id).run();
  return r.meta.changes ? json({ ok: true }) : json({ error: 'not_found' }, 404);
}
