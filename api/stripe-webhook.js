'use strict';
/* Stripe webhook: POST /api/stripe-webhook
   Point a Stripe webhook endpoint (test mode: dashboard.stripe.com/test/
   webhooks) at this URL subscribed to checkout.session.completed, and set
   its signing secret as STRIPE_WEBHOOK_SECRET. The raw body is verified
   (HMAC-SHA256, timing-safe, 5-minute timestamp tolerance) before any JSON
   is trusted; the secret is never returned or logged. When the secret is
   unset this returns 503 {configured:false} and nothing is confirmed.
   A paid session confirms its pending_payment order exactly once
   (conditional UPDATE to 'placed'): repeats/concurrent deliveries and the
   browser stripe_return path cannot double-award points or double-send
   the confirmation email. Unlike stripe_return, a cancelled order is not
   resurrected here. Non-matching events are acked 200 so Stripe does not
   retry them for days. */

const D = require('./_delivery');
const deliveryApi = require('./delivery'); // fetchOrder + notifyOrderPlaced

function createHandler(deps) {
  const d = deps || {};
  return async (req, res) => {
    try {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return D.sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      }
      const raw = await D.readRawBody(req);
      const verified = D.verifyStripeWebhook(raw,
        req.headers && req.headers['stripe-signature'],
        { env: d.env, toleranceSec: d.toleranceSec, nowSec: d.nowSec });
      if (!verified.configured) {
        return D.sendJson(res, 503, { ok: false, configured: false, error: verified.note });
      }
      const event = verified.event;
      if (!event || event.type !== 'checkout.session.completed') {
        return D.sendJson(res, 200, {
          ok: true, received: true, ignored: true, type: (event && event.type) || null,
        });
      }
      const session = (event.data && event.data.object) || {};
      if (session.payment_status !== 'paid') {
        return D.sendJson(res, 200, {
          ok: true, received: true, confirmed: false, reason: 'payment_status is not paid',
        });
      }

      const db = d.db || D.getPool();
      if (!db) {
        return D.sendJson(res, 503, {
          ok: false, configured: false, error: 'Database not configured (DATABASE_URL unset)',
        });
      }
      if (!d.db) await D.ensureSchema();

      const ref = (session.metadata && session.metadata.order_id) || session.client_reference_id || null;
      let row = null;
      const orderId = D.posInt(ref);
      if (orderId) {
        row = (await db.query('SELECT * FROM orders WHERE id = $1', [orderId])).rows[0] || null;
      }
      if (!row && session.id) {
        row = (await db.query('SELECT * FROM orders WHERE stripe_session_id = $1', [session.id])).rows[0] || null;
      }
      if (!row) {
        return D.sendJson(res, 200, {
          ok: true, received: true, confirmed: false, reason: 'order not found',
        });
      }
      if (row.payment_status === 'paid' && row.status !== 'pending_payment') {
        return D.sendJson(res, 200, {
          ok: true, received: true, confirmed: true, alreadyConfirmed: true, orderId: row.id,
        });
      }
      if (row.status !== 'pending_payment') {
        return D.sendJson(res, 200, {
          ok: true, received: true, confirmed: false, orderId: row.id, reason: 'order is ' + row.status,
        });
      }
      if (row.stripe_session_id && session.id && row.stripe_session_id !== session.id) {
        return D.sendJson(res, 200, {
          ok: true, received: true, confirmed: false, orderId: row.id,
          reason: 'Stripe session does not match this order',
        });
      }
      if (session.currency && session.currency !== 'gbp') {
        return D.sendJson(res, 200, {
          ok: true, received: true, confirmed: false, orderId: row.id,
          reason: 'Stripe currency does not match order currency',
        });
      }
      if (session.amount_total != null
          && session.amount_total !== Math.round(Number(row.total) * 100)) {
        return D.sendJson(res, 200, {
          ok: true, received: true, confirmed: false, orderId: row.id,
          reason: 'Stripe amount does not match order total',
        });
      }

      /* Only the first delivery (or browser return) wins this transition. */
      const upd = await db.query(
        `UPDATE orders SET status = 'placed', payment_status = 'paid',
           stripe_session_id = $1, points_awarded = TRUE, updated_at = now()
         WHERE id = $2 AND status = 'pending_payment' RETURNING id`,
        [session.id || row.stripe_session_id, row.id]);
      if (!upd.rows.length) {
        return D.sendJson(res, 200, {
          ok: true, received: true, confirmed: true, alreadyConfirmed: true, orderId: row.id,
        });
      }

      if (row.user_id && !row.points_awarded && row.loyalty_points) {
        await db.query(
          'UPDATE users SET loyalty_points = loyalty_points + $1, updated_at=now() WHERE id=$2',
          [row.loyalty_points, row.user_id]);
      }
      const confirmedOrder = await deliveryApi.fetchOrder(db, row.id);
      const email = await deliveryApi.notifyOrderPlaced(db, confirmedOrder, session.livemode === false
        ? 'Stripe TEST payment completed — no real money was taken.'
        : 'Stripe payment completed.');
      if (!d.db) {
        Promise.resolve()
          .then(() => D.writeApiLog(db, {
            action: 'stripe_webhook', method: 'POST', status: 200,
            ip_hash: D.ipHash(req),
            request_json: { type: event.type, order_id: row.id },
            response_json: JSON.stringify({ confirmed: true, orderId: row.id }),
          }))
          .catch(() => { /* logging must never break the webhook */ });
      }
      return D.sendJson(res, 200, {
        ok: true, received: true, confirmed: true, orderId: row.id,
        email: { sent: !!email.sent, queued: !!email.queued },
      });
    } catch (e) {
      return D.sendJson(res, e.status || 500,
        { ok: false, error: D.stripSecrets(e.message, d.env) });
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler; // test hook: inject db/env
/* Web-standard handler: Vercel routes named method exports with a Web
   Request, whose arrayBuffer() yields the exact signed bytes. (The legacy
   Node handler above remains for tests/local use; on Vercel its req.body
   is pre-parsed JSON, which cannot verify the Stripe signature.) */
async function webHandler(request) {
  const raw = request.method === 'POST'
    ? Buffer.from(await request.arrayBuffer()) : Buffer.alloc(0);
  const headers = {};
  request.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
  let status = 500;
  let payload = '{"ok":false,"error":"Internal error"}';
  const res = {
    statusCode: 200,
    setHeader() {},
    end(body) { status = this.statusCode; payload = body; },
  };
  await module.exports({ method: request.method, headers, body: raw }, res);
  return new Response(payload, {
    status, headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
module.exports.POST = webHandler;
module.exports.GET = webHandler;
module.exports.config = { api: { bodyParser: false } }; // raw body for signature verification
