'use strict';
/* Linn Eats REST-ish API. One endpoint, action via ?action= (or body.action).
 *
 * Public:
 *   GET  ?action=status                          -> {configured, admin_configured}
 *   GET  ?action=restaurants                     -> restaurants, each with menu[]
 *   GET  ?action=menu&restaurant_id=N            -> menu items for one restaurant
 *   GET  ?action=promos                          -> active promo codes
 *   GET  ?action=popular[&limit=N]               -> best-selling dishes
 *   POST ?action=meal_plan {budgetGBP,people,vegOnly,cuisine} -> demo combos within budget (seed menu when DB unset)
 *   POST ?action=eta_estimate {distanceKm,itemCount,peak}     -> demo prep+travel ETA breakdown
 *   POST ?action=group_split {totalGBP|subtotalGBP+...,people} -> demo exact-penny group split
 *   POST ?action=delivery_window {desiredTime,distanceKm,...}  -> demo order-by planner
 *   POST ?action=admin_restaurant_open {id,is_open} (admin)    -> open/close a restaurant
 *   POST ?action=cancel_order {id,phone}         -> customer cancel (placed
 *      only, phone must match; Stripe-paid orders are refused — no refund
 *      is faked, contact the restaurant)
 *   POST ?action=tip_order {id,phone,amount}     -> demo rider tip recorded
 *      on a delivered order (no real money moves)
 *   POST ?action=order                           -> place order (prices re-checked in DB).
 *      payment_method: 'cash' | 'card' (demo) | 'stripe'. Stripe only when
 *      STRIPE_SECRET_KEY is set: order is created pending_payment and the
 *      response carries stripe.checkoutUrl to redirect to; unconfigured
 *      falls back to demo payment (configured:false, order placed).
 *   POST ?action=stripe_return {order_id,result,session_id}
 *      -> browser return from Stripe Checkout (?payment=success|cancel&
 *         order=N&session_id=cs_...). Success is verified server-side
 *         (session paid + amount + currency + order ref) before the order
 *         becomes placed/paid and the confirmation email is sent/queued;
 *         cancel marks a pending order cancelled. Idempotent on repeat.
 *   GET  ?action=order&id=N                      -> one order + items (tracking)
 *   GET  ?action=reviews&restaurant_id=N         -> reviews for a restaurant
 *   POST ?action=review                          -> add review {restaurant_id,author,rating,comment}
 *   GET  ?action=messages&order_id=N             -> chat thread (or restaurant_id=N)
 *   POST ?action=message                         -> send chat msg; customer is public
 *      (and gets a canned reply), while sender=rider|restaurant requires the
 *      x-admin-password header or an owner token for that restaurant
 *   GET  ?action=notifications[&order_id=N]      -> latest notifications
 *   POST ?action=notification_read {id}          -> mark read
 * Accounts (Authorization: Bearer <token>):
 *   POST ?action=register {email,password,name,phone,address}
 *   POST ?action=login {email,password}  POST ?action=logout
 *   GET  ?action=me   POST ?action=profile_update {name,phone,address}
 *   GET  ?action=my_orders
 * Restaurant owners (role=owner; demo owner@<slug>.demo / owner123):
 *   GET  ?action=owner_dashboard  GET ?action=owner_orders
 *   POST ?action=owner_order_status {id,status,rider_name?}
 *   POST/DELETE ?action=owner_menu_item   POST ?action=owner_restaurant {is_open,...}
 *   GET  ?action=owner_analytics
 * Email: Resend when RESEND_API_KEY + EMAIL_FROM are set (order confirmation
 * sent for real, email_queue row status 'sent'); otherwise queued only in
 * email_queue with status 'queued — no mail provider configured'. SMS is
 * queue-only. Admin reads both via ?action=admin_queues. Nothing is faked
 * as sent, and integration keys never appear in responses or logs.
 * Admin / rider (header x-admin-password, fails closed if ADMIN_PASSWORD unset):
 *   GET  ?action=orders[&status=ready]           -> all orders + items
 *   POST ?action=order_status {id,status,rider_name?}
 *   POST ?action=admin_restaurant {id?,name,cuisine,...}   (upsert)
 *   DELETE ?action=admin_restaurant&id=N
 *   POST ?action=admin_menu_item {id?,restaurant_id,name,price,...} (upsert)
 *   DELETE ?action=admin_menu_item&id=N
 *   GET  ?action=admin_promos                    -> all promos incl. inactive
 *   POST ?action=admin_promo {code,kind,value,description,active} (upsert)
 *   DELETE ?action=admin_promo&code=X
 *   POST ?action=retry_email_queue {limit?}      -> resend queued emails via Resend
 *      (admin; batch capped at 50, no-op when Resend is unconfigured)
 *   GET  ?action=analytics                       -> sales by day / restaurant, totals
 *   GET  ?action=api_log[&filter=all|errors|ok]  -> latest 200 server API logs
 *   DELETE ?action=api_log_clear                 -> delete all server API logs
 *   GET  ?action=export_orders_csv               -> admin CSV (no customer PII)
 *
 * Every action (except api_log / api_log_clear themselves) is written to
 * the api_logs table by the wrapper below: action, method, status,
 * duration, hashed IP, redacted request JSON and truncated response JSON.
 * Logging is fire-and-forget and can never break the response; rows older
 * than 30 days are pruned occasionally. Passwords/tokens are redacted and
 * headers are never logged.
 *
 * If DATABASE_URL is unset every action except status returns
 * 503 {configured:false,...} so the frontend can fall back to bundled seeds.
 * All queries are parameterised; inputs are validated before use. */

const D = require('./_delivery');

async function fetchRestaurantsWithMenu(db) {
  const rests = await db.query('SELECT * FROM restaurants ORDER BY rating DESC, id');
  const items = await db.query('SELECT * FROM menu_items ORDER BY restaurant_id, category, id');
  const byRest = new Map();
  for (const m of items.rows) {
    if (!byRest.has(m.restaurant_id)) byRest.set(m.restaurant_id, []);
    byRest.get(m.restaurant_id).push(D.mapMenuItem(m));
  }
  return rests.rows.map((r) => ({ ...D.mapRestaurant(r), menu: byRest.get(r.id) || [] }));
}

async function fetchOrder(db, id) {
  const { rows } = await db.query(
    `SELECT o.*, r.name AS restaurant_name, r.lat AS restaurant_lat, r.lng AS restaurant_lng, r.area AS restaurant_area FROM orders o
     LEFT JOIN restaurants r ON r.id = o.restaurant_id WHERE o.id = $1`, [id]);
  if (!rows.length) return null;
  const items = await db.query('SELECT * FROM order_items WHERE order_id = $1 ORDER BY id', [id]);
  return D.mapOrder(rows[0], items.rows.map((i) => ({
    id: i.id, menu_item_id: i.menu_item_id, name: i.name, price: Number(i.price), qty: i.qty,
  })));
}

async function fetchOrders(db, status, filters) {
  const params = [];
  const clauses = [];
  if (status && D.ORDER_STATUSES.includes(status)) { params.push(status); clauses.push(`o.status = $${params.length}`); }
  if (filters && filters.restaurant_id) { params.push(filters.restaurant_id); clauses.push(`o.restaurant_id = $${params.length}`); }
  if (filters && filters.user_id) { params.push(filters.user_id); clauses.push(`o.user_id = $${params.length}`); }
  const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';
  const { rows } = await db.query(
    `SELECT o.*, r.name AS restaurant_name, r.lat AS restaurant_lat, r.lng AS restaurant_lng, r.area AS restaurant_area FROM orders o
     LEFT JOIN restaurants r ON r.id = o.restaurant_id ${where}
     ORDER BY o.created_at DESC LIMIT 200`, params);
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const items = await db.query(
    'SELECT * FROM order_items WHERE order_id = ANY($1::int[]) ORDER BY id', [ids]);
  const byOrder = new Map();
  for (const i of items.rows) {
    if (!byOrder.has(i.order_id)) byOrder.set(i.order_id, []);
    byOrder.get(i.order_id).push({ id: i.id, menu_item_id: i.menu_item_id, name: i.name, price: Number(i.price), qty: i.qty });
  }
  return rows.map((o) => D.mapOrder(o, byOrder.get(o.id) || []));
}

async function notify(db, orderId, title, body, userId) {
  await db.query('INSERT INTO notifications (order_id, title, body, user_id) VALUES ($1,$2,$3,$4)',
    [orderId || null, title, body || '', userId || null]);
}
async function orderEmailAddress(db, order) {
  if (order.customer_email) return order.customer_email;
  if (order.user_id) {
    const u = await db.query('SELECT email FROM users WHERE id = $1', [order.user_id]);
    if (u.rows.length) return u.rows[0].email;
  }
  return null;
}
/* Send via Resend when configured, else queue. Always records an
   email_queue row ('sent' + provider_id/sent_at, or the honest queued
   status) and mirrors the outcome onto orders.email_status. */
async function queueOrSendEmail(db, order, mail) {
  const to = mail.to || await orderEmailAddress(db, order);
  if (!to) {
    await db.query('UPDATE orders SET email_status = $1 WHERE id = $2', ['no_email', order.id]);
    return { configured: D.integrationsStatus().emailConfigured, queued: false, sent: false, note: 'no account/guest email' };
  }
  const result = await D.sendEmail({ to, subject: mail.subject, text: mail.text, html: mail.html });
  const status = result.sent ? 'sent' : result.note;
  await db.query(
    `INSERT INTO email_queue (user_id, order_id, to_email, subject, body, status, provider_id, sent_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7, CASE WHEN $8 THEN now() ELSE NULL END)`,
    [order.user_id || null, order.id, to, mail.subject, mail.text || '', status,
     result.providerId || null, !!result.sent]);
  await db.query('UPDATE orders SET email_status = $1 WHERE id = $2',
    [result.sent ? 'sent' : 'queued', order.id]);
  return result;
}
/* Order-confirmed fan-out: in-app notification + confirmation email
   (Resend or queue) + queued SMS. Returns the email outcome. */
async function notifyOrderPlaced(db, order, paymentNote) {
  const title = `Order #${order.id} placed 🎉`;
  const body = `${order.restaurant_name || 'Linn Eats'} · £${Number(order.total).toFixed(2)}`
    + (order.loyalty_points ? ` · +${order.loyalty_points} loyalty points` : '');
  await notify(db, order.id, title, body, order.user_id || null);
  const content = D.orderEmailContent({ order, restaurantName: order.restaurant_name, paymentNote });
  const email = await queueOrSendEmail(db, order, content);
  if (order.phone) {
    await db.query(
      `INSERT INTO sms_queue (user_id, order_id, to_phone, body, status)
       VALUES ($1,$2,$3,$4,'queued — no SMS provider configured')`,
      [order.user_id || null, order.id, order.phone, `${title} — ${body}`]);
  }
  return email;
}
/* In-app notification + email/SMS for status updates. Email goes via Resend
   when configured, else stays queued; SMS is queue-only. */
async function notifyOrder(db, order, title, body) {
  await notify(db, order.id, title, body, order.user_id || null);
  await queueOrSendEmail(db, order, {
    subject: `Linn Eats: ${title}`, text: body || '',
    html: '<div style="font-family:system-ui,sans-serif;line-height:1.6"><p>'
      + D.escHtml(body || '') + '</p></div>',
  });
  if (order.phone) {
    await db.query(
      `INSERT INTO sms_queue (user_id, order_id, to_phone, body, status)
       VALUES ($1,$2,$3,$4,'queued — no SMS provider configured')`,
      [order.user_id || null, order.id, order.phone, `${title} — ${body || ''}`.trim()]);
  }
}

/* Shared with api/mcp.js */
async function updateOrderStatus(db, id, status, riderName) {
  const { rows } = await db.query('SELECT * FROM orders WHERE id = $1', [id]);
  if (!rows.length) return { error: 'order not found', code: 404 };
  const current = rows[0].status;
  if (status !== current && !(D.TRANSITIONS[current] || []).includes(status)) {
    return { error: `cannot move order from ${current} to ${status}`, code: 409 };
  }
  await db.query(
    `UPDATE orders SET status = $1,
       rider_name = COALESCE($2, rider_name),
       payment_status = CASE WHEN $1 = 'cancelled' AND payment_status = 'pending'
                             THEN 'cancelled' ELSE payment_status END,
       updated_at = now() WHERE id = $3`,
    [status, riderName || null, id]);
  const labels = {
    preparing: 'Your order is being prepared 🍳',
    ready: 'Your order is ready for pickup 🛍️',
    on_the_way: 'Your rider is on the way 🛵',
    delivered: 'Delivered — enjoy your meal! 😋',
    cancelled: 'Your order was cancelled',
  };
  const order = await fetchOrder(db, id);
  if (labels[status] && status !== current) {
    await notifyOrder(db, { ...rows[0], ...order }, `Order #${id}`, labels[status]);
  }
  return { order };
}

async function analytics(db, restaurantId) {
  const rid = restaurantId || null;
  const byDay = await db.query(
    `SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
            COUNT(*)::int AS orders, COALESCE(SUM(total),0)::float AS sales
     FROM orders WHERE status NOT IN ('cancelled','pending_payment')
       AND created_at >= now() - interval '14 days'
       AND ($1::int IS NULL OR restaurant_id = $1)
     GROUP BY 1 ORDER BY 1`, [rid]);
  const byRest = await db.query(
    `SELECT COALESCE(r.name,'(deleted)') AS restaurant,
            COUNT(*)::int AS orders, COALESCE(SUM(o.total),0)::float AS sales
     FROM orders o LEFT JOIN restaurants r ON r.id = o.restaurant_id
     WHERE o.status NOT IN ('cancelled','pending_payment') AND ($1::int IS NULL OR o.restaurant_id = $1)
     GROUP BY 1 ORDER BY sales DESC`, [rid]);
  const totals = await db.query(
    `SELECT COUNT(*)::int AS orders,
            COALESCE(SUM(total) FILTER (WHERE status NOT IN ('cancelled','pending_payment')),0)::float AS sales,
            COALESCE(AVG(total) FILTER (WHERE status NOT IN ('cancelled','pending_payment')),0)::float AS avg_order
     FROM orders WHERE ($1::int IS NULL OR restaurant_id = $1)`, [rid]);
  const byStatus = await db.query(
    `SELECT status, COUNT(*)::int AS n FROM orders
     WHERE ($1::int IS NULL OR restaurant_id = $1) GROUP BY status ORDER BY status`, [rid]);
  return {
    sales_by_day: byDay.rows.map((r) => ({ day: r.day, orders: r.orders, sales: D.round2(r.sales) })),
    sales_by_restaurant: byRest.rows.map((r) => ({ restaurant: r.restaurant, orders: r.orders, sales: D.round2(r.sales) })),
    totals: {
      orders: totals.rows[0].orders,
      sales: D.round2(totals.rows[0].sales),
      avg_order: D.round2(totals.rows[0].avg_order),
    },
    orders_by_status: byStatus.rows,
  };
}

function requireAdmin(req, res) {
  if (!D.adminConfigured()) {
    D.sendJson(res, 503, { configured: true, admin_configured: false, error: 'ADMIN_PASSWORD is not set on the server' });
    return false;
  }
  if (!D.checkPassword(req)) {
    D.sendJson(res, 401, { error: 'unauthorized: wrong or missing x-admin-password' });
    return false;
  }
  return true;
}

async function requireUser(db, req, res) {
  const user = await D.userFromRequest(db, req);
  if (!user) { D.sendJson(res, 401, { error: 'unauthorized: login required' }); return null; }
  return user;
}
async function requireOwner(db, req, res) {
  const user = await requireUser(db, req, res);
  if (!user) return null;
  if (user.role !== 'owner' || !user.restaurant_id) {
    D.sendJson(res, 403, { error: 'forbidden: restaurant owner account required' });
    return null;
  }
  return user;
}
function coord(v, min, max) {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

async function handleRequest(req, res, pre) {
  const q = pre.q;
  const action = pre.action;
  const method = pre.method;
  const body = pre.body;
  if (pre.bodyInvalid) return D.sendJson(res, 400, { error: 'invalid JSON body' });

  if (action === 'status' || action === '') {
    const integ = D.integrationsStatus();
    return D.sendJson(res, 200, {
      ok: true, app: 'linn-eats',
      configured: D.isConfigured(), admin_configured: D.adminConfigured(),
      accounts: true,
      integrations: integ,
      stripe_configured: integ.stripeConfigured,
      stripe_test_mode: integ.stripeTestMode,
      email_provider_configured: integ.emailConfigured,
      sms_provider_configured: false,
    });
  }
  /* Round-2 free features that also work on the bundled seed menu. */
  if (action === 'eta_estimate') {
    return D.sendJson(res, 200, { configured: D.isConfigured(), eta: D.etaEstimate({ ...Object.fromEntries(q), ...body }) });
  }
  if (action === 'group_split') {
    return D.sendJson(res, 200, { configured: D.isConfigured(), split: D.groupSplit({ ...Object.fromEntries(q), ...body }) });
  }
  if (action === 'delivery_window') {
    const w = D.deliveryWindow({ ...Object.fromEntries(q), ...body });
    return D.sendJson(res, w.error ? 400 : 200, { configured: D.isConfigured(), window: w, ...(w.error ? { error: w.error } : {}) });
  }
  if (action === 'loyalty_value') {
    return D.sendJson(res, 200, { configured: D.isConfigured(), loyalty: D.loyaltyValue({ ...Object.fromEntries(q), ...body }) });
  }
  if ((action === 'dietary_search' || action === 'restaurant_ranking') && !D.isConfigured()) {
    const seed = D.seedRestaurantsWithMenu();
    return D.sendJson(res, 200, { configured: false, demo: true,
      ...(action === 'dietary_search'
        ? { dietary: D.dietarySearch(seed, { ...Object.fromEntries(q), ...body }) }
        : { ranking: D.restaurantRanking(seed, { ...Object.fromEntries(q), ...body }) }) });
  }
  if (action === 'meal_plan' && !D.isConfigured()) {
    return D.sendJson(res, 200, { configured: false, demo: true,
      mealPlan: D.mealPlan(D.seedRestaurantsWithMenu(), { ...Object.fromEntries(q), ...body }) });
  }
  if (!D.isConfigured()) {
    return D.sendJson(res, 503, {
      configured: false,
      error: 'DATABASE_URL is not set; showing bundled demo data',
    });
  }

  const db = D.getPool();
  try {
    await D.ensureSchema();

    switch (action) {
      case 'register': {
        const email = D.str(body.email, 160).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        if (!D.validEmail(email)) return D.sendJson(res, 400, { error: 'valid email required' });
        if (password.length < 6) return D.sendJson(res, 400, { error: 'password must be at least 6 characters' });
        const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
        if (existing.rows.length) return D.sendJson(res, 409, { error: 'email already registered — please log in' });
        const ins = await db.query(
          `INSERT INTO users (email, password_hash, name, phone, address, role)
           VALUES ($1,$2,$3,$4,$5,'customer') RETURNING *`,
          [email, D.hashPassword(password), D.str(body.name, 80), D.str(body.phone, 30), D.str(body.address, 300)]);
        const token = await D.createSession(db, ins.rows[0].id);
        return D.sendJson(res, 201, { configured: true, token, user: D.mapUser(ins.rows[0]) });
      }
      case 'login': {
        const email = D.str(body.email, 160).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
        if (!rows.length || !D.verifyPassword(password, rows[0].password_hash)) {
          return D.sendJson(res, 401, { error: 'invalid email or password' });
        }
        const token = await D.createSession(db, rows[0].id);
        return D.sendJson(res, 200, { configured: true, token, user: D.mapUser(rows[0]) });
      }
      case 'logout': {
        const token = D.bearerToken(req);
        if (token) await db.query('DELETE FROM sessions WHERE token_hash = $1', [D.hashToken(token)]);
        return D.sendJson(res, 200, { configured: true, ok: true });
      }
      case 'me': {
        const user = await requireUser(db, req, res); if (!user) return;
        return D.sendJson(res, 200, { configured: true, user: D.mapUser(user) });
      }
      case 'profile_update': {
        const user = await requireUser(db, req, res); if (!user) return;
        const { rows } = await db.query(
          `UPDATE users SET name=$1, phone=$2, address=$3, updated_at=now()
           WHERE id=$4 RETURNING *`,
          [D.str(body.name, 80), D.str(body.phone, 30), D.str(body.address, 300), user.id]);
        return D.sendJson(res, 200, { configured: true, user: D.mapUser(rows[0]) });
      }
      case 'my_orders': {
        const user = await requireUser(db, req, res); if (!user) return;
        return D.sendJson(res, 200, {
          configured: true, user: D.mapUser(user),
          orders: await fetchOrders(db, null, { user_id: user.id }),
        });
      }
      case 'restaurants': {
        return D.sendJson(res, 200, { configured: true, integrations: D.integrationsStatus(), restaurants: await fetchRestaurantsWithMenu(db) });
      }
      case 'menu': {
        const rid = D.posInt(q.get('restaurant_id'));
        if (!rid) return D.sendJson(res, 400, { error: 'restaurant_id required' });
        const { rows } = await db.query(
          'SELECT * FROM menu_items WHERE restaurant_id = $1 ORDER BY category, id', [rid]);
        return D.sendJson(res, 200, { configured: true, menu: rows.map(D.mapMenuItem) });
      }
      case 'promos': {
        const { rows } = await db.query(
          'SELECT code, kind, value, description FROM promos WHERE active ORDER BY code');
        return D.sendJson(res, 200, {
          configured: true,
          promos: rows.map((p) => ({ code: p.code, kind: p.kind, value: Number(p.value), description: p.description })),
        });
      }
      case 'order': {
        if (method === 'GET') {
          const id = D.posInt(q.get('id'));
          if (!id) return D.sendJson(res, 400, { error: 'id required' });
          const order = await fetchOrder(db, id);
          if (!order) return D.sendJson(res, 404, { error: 'order not found' });
          return D.sendJson(res, 200, { configured: true, order });
        }
        /* POST: place order. Prices/fees are recomputed from the DB. */
        const restaurantId = D.posInt(body.restaurant_id);
        const name = D.str(body.customer_name, 80);
        const phone = D.str(body.phone, 30);
        const address = D.str(body.address, 300);
        const wantStripe = body.payment_method === 'stripe';
        const payment = body.payment_method === 'cash' ? 'cash'
          : wantStripe ? 'stripe' : 'card';
        const customerEmail = D.str(body.customer_email, 160).toLowerCase() || null;
        if (customerEmail && !D.validEmail(customerEmail)) {
          return D.sendJson(res, 400, { error: 'customer_email is not a valid email' });
        }
        const distanceKm = Math.min(30, Math.max(0, Number(body.distance_km) || 2));
        const promoCode = D.str(body.promo_code, 30).toUpperCase() || null;
        const customerLat = coord(body.customer_lat, -90, 90);
        const customerLng = coord(body.customer_lng, -180, 180);
        let accountUser = null;
        if (D.bearerToken(req)) {
          accountUser = await D.userFromRequest(db, req);
          if (!accountUser) return D.sendJson(res, 401, { error: 'session expired — log in again or continue as guest' });
        }
        let scheduledFor = null;
        if (body.scheduled_for) {
          const d = new Date(body.scheduled_for);
          if (Number.isNaN(d.getTime())) return D.sendJson(res, 400, { error: 'invalid scheduled_for' });
          scheduledFor = d.toISOString();
        }
        if (!restaurantId || !name || !phone || !address) {
          return D.sendJson(res, 400, { error: 'restaurant_id, customer_name, phone and address are required' });
        }
        if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
          return D.sendJson(res, 400, { error: 'items must be a non-empty array' });
        }
        const wanted = new Map();
        for (const it of body.items) {
          const mid = D.posInt(it && it.menu_item_id);
          const qty = D.posInt(it && it.qty);
          if (!mid || !qty || qty > 50) return D.sendJson(res, 400, { error: 'each item needs menu_item_id and qty 1-50' });
          wanted.set(mid, (wanted.get(mid) || 0) + qty);
        }
        const rest = await db.query('SELECT * FROM restaurants WHERE id = $1', [restaurantId]);
        if (!rest.rows.length) return D.sendJson(res, 404, { error: 'restaurant not found' });
        if (rest.rows[0].is_open === false) return D.sendJson(res, 409, { error: 'restaurant is closed' });
        const menuRows = await db.query(
          'SELECT * FROM menu_items WHERE restaurant_id = $1 AND id = ANY($2::int[])',
          [restaurantId, [...wanted.keys()]]);
        if (menuRows.rows.length !== wanted.size) {
          return D.sendJson(res, 400, { error: 'some items do not belong to this restaurant' });
        }
        let subtotal = 0;
        const lines = menuRows.rows.map((m) => {
          const qty = wanted.get(m.id);
          subtotal += Number(m.price) * qty;
          return { menu_item_id: m.id, name: m.name, price: Number(m.price), qty };
        });
        subtotal = D.round2(subtotal);
        let promo = null;
        if (promoCode) {
          const p = await db.query('SELECT * FROM promos WHERE code = $1 AND active', [promoCode]);
          if (!p.rows.length) return D.sendJson(res, 400, { error: `promo code ${promoCode} is not valid` });
          promo = { kind: p.rows[0].kind, value: Number(p.rows[0].value) };
        }
        const fee = D.deliveryFeeFor(Number(rest.rows[0].delivery_fee), distanceKm);
        const priced = D.applyPromo(subtotal, fee, promo);
        const points = Math.floor(priced.total);
        const integ = D.integrationsStatus();
        /* Stripe only when configured; otherwise demo fallback (order placed
           straight away, clearly labelled). Loyalty + confirmation email
           wait until the Stripe return is verified server-side. */
        const useStripe = wantStripe && integ.stripeConfigured && priced.total > 0;
        const effectivePayment = useStripe ? 'stripe' : payment === 'cash' ? 'cash' : 'card';
        const paymentProvider = useStripe ? 'stripe' : payment === 'cash' ? 'cash' : 'demo';
        const paymentStatus = useStripe ? 'pending'
          : payment === 'cash' ? 'cash_on_delivery' : 'demo_paid';
        const ins = await db.query(
          `INSERT INTO orders (restaurant_id, customer_name, phone, address, payment_method,
             scheduled_for, status, subtotal, discount, delivery_fee, total, promo_code,
             distance_km, loyalty_points, user_id, customer_lat, customer_lng,
             payment_status, payment_provider, customer_email, points_awarded)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) RETURNING id`,
          [restaurantId, name, phone, address, effectivePayment, scheduledFor,
           useStripe ? 'pending_payment' : 'placed', subtotal,
           priced.discount, priced.delivery_fee, priced.total, promoCode, distanceKm, points,
           accountUser ? accountUser.id : null, customerLat, customerLng,
           paymentStatus, paymentProvider,
           customerEmail || (accountUser ? accountUser.email : null), !useStripe]);
        const orderId = ins.rows[0].id;
        for (const line of lines) {
          await db.query(
            'INSERT INTO order_items (order_id, menu_item_id, name, price, qty) VALUES ($1,$2,$3,$4,$5)',
            [orderId, line.menu_item_id, line.name, line.price, line.qty]);
        }
        if (useStripe) {
          try {
            const checkout = await D.createStripeCheckout({
              order: { id: orderId, total: priced.total },
              restaurantName: rest.rows[0].name,
              customerEmail: customerEmail || (accountUser ? accountUser.email : null),
              origin: D.str(body.origin, 200),
            });
            await db.query('UPDATE orders SET stripe_session_id = $1, updated_at = now() WHERE id = $2',
              [checkout.sessionId, orderId]);
            return D.sendJson(res, 201, {
              configured: true, order: await fetchOrder(db, orderId), loyalty_balance: null,
              demoPayment: false,
              stripe: {
                configured: true, testMode: checkout.testMode,
                sessionId: checkout.sessionId, checkoutUrl: checkout.checkoutUrl,
              },
              email: {
                configured: integ.emailConfigured, queued: false, sent: false,
                note: 'Confirmation email sends after Stripe payment completes.',
              },
            });
          } catch (e) {
            await db.query(
              `UPDATE orders SET status = 'cancelled', payment_status = 'failed', updated_at = now()
               WHERE id = $1`, [orderId]);
            return D.sendJson(res, e.status || 502, {
              configured: true, error: D.stripSecrets(e.message), order_id: orderId,
            });
          }
        }
        let loyaltyBalance = null;
        if (accountUser) {
          const upd = await db.query(
            'UPDATE users SET loyalty_points = loyalty_points + $1, updated_at=now() WHERE id=$2 RETURNING loyalty_points',
            [points, accountUser.id]);
          loyaltyBalance = upd.rows[0].loyalty_points;
        }
        const placedOrder = await fetchOrder(db, orderId);
        const paymentNote = wantStripe && !integ.stripeConfigured
          ? 'Stripe is not configured yet, so demo payment was used — no real money was taken.'
          : payment === 'cash'
            ? 'Cash on delivery — please have £' + priced.total.toFixed(2) + ' ready.'
            : 'Demo payment — no real money was taken.';
        const email = await notifyOrderPlaced(db, placedOrder, paymentNote);
        return D.sendJson(res, 201, {
          configured: true, order: await fetchOrder(db, orderId),
          loyalty_balance: loyaltyBalance, demoPayment: payment !== 'cash',
          stripe: wantStripe
            ? { configured: false, note: 'Stripe not configured (STRIPE_SECRET_KEY unset) — demo payment used.' }
            : { configured: integ.stripeConfigured, testMode: integ.stripeTestMode },
          email,
          notification_channels: {
            in_app: true,
            email: email.sent ? 'sent via Resend' : email.note,
            sms: 'queued — no SMS provider configured',
          },
        });
      }
      case 'stripe_return': {
        const orderId = D.posInt(body.order_id || body.order || q.get('order'));
        const result = D.str(body.result || body.payment || q.get('payment') || '', 20);
        if (!orderId) return D.sendJson(res, 400, { error: 'order_id required' });
        const found = await db.query('SELECT * FROM orders WHERE id = $1', [orderId]);
        if (!found.rows.length) return D.sendJson(res, 404, { error: 'order not found' });
        const row = found.rows[0];
        if (result === 'cancel') {
          if (row.status === 'pending_payment') {
            await db.query(
              `UPDATE orders SET status = 'cancelled', payment_status = 'cancelled', updated_at = now()
               WHERE id = $1`, [orderId]);
            return D.sendJson(res, 200, {
              configured: true, cancelled: true, order: await fetchOrder(db, orderId),
              note: 'Stripe checkout cancelled — order cancelled, no payment taken.',
            });
          }
          return D.sendJson(res, 200, {
            configured: true, cancelled: false, order: await fetchOrder(db, orderId),
            note: 'Order was not pending payment; nothing changed.',
          });
        }
        if (row.payment_status === 'paid' && row.status !== 'pending_payment') {
          return D.sendJson(res, 200, {
            configured: true, paid: true, alreadyConfirmed: true,
            order: await fetchOrder(db, orderId),
          });
        }
        const sessionId = D.str(body.session_id || q.get('session_id') || '', 200) || row.stripe_session_id;
        let verified;
        try {
          verified = await D.verifyStripeSession(sessionId);
        } catch (e) {
          return D.sendJson(res, e.status || 502, { configured: true, error: D.stripSecrets(e.message) });
        }
        if (!verified.configured) {
          return D.sendJson(res, 503, { configured: true, error: verified.note });
        }
        if (verified.orderId && String(verified.orderId) !== String(orderId)) {
          return D.sendJson(res, 400, { configured: true, error: 'Stripe session does not match this order' });
        }
        if (row.stripe_session_id && verified.sessionId !== row.stripe_session_id) {
          return D.sendJson(res, 400, { configured: true, error: 'Stripe session does not match this order' });
        }
        if (!verified.paid) {
          return D.sendJson(res, 200, {
            configured: true, paid: false, order: await fetchOrder(db, orderId),
            note: 'Stripe payment not completed yet.',
          });
        }
        if (verified.currency && verified.currency !== 'gbp') {
          return D.sendJson(res, 400, { configured: true, error: 'Stripe currency does not match order currency' });
        }
        if (verified.amountTotal != null
            && verified.amountTotal !== Math.round(Number(row.total) * 100)) {
          return D.sendJson(res, 400, { configured: true, error: 'Stripe amount does not match order total' });
        }
        /* Conditional update: only the first verified return confirms the
           order, awards points and sends the confirmation email. */
        const upd = await db.query(
          `UPDATE orders SET status = 'placed', payment_status = 'paid',
             stripe_session_id = $1, points_awarded = TRUE, updated_at = now()
           WHERE id = $2 AND status IN ('pending_payment', 'cancelled') RETURNING id`,
          [verified.sessionId, orderId]);
        if (!upd.rows.length) {
          return D.sendJson(res, 200, {
            configured: true, paid: true, alreadyConfirmed: true,
            order: await fetchOrder(db, orderId),
          });
        }
        let loyaltyBalance = null;
        if (row.user_id && !row.points_awarded && row.loyalty_points) {
          const u = await db.query(
            'UPDATE users SET loyalty_points = loyalty_points + $1, updated_at=now() WHERE id=$2 RETURNING loyalty_points',
            [row.loyalty_points, row.user_id]);
          if (u.rows.length) loyaltyBalance = u.rows[0].loyalty_points;
        }
        const confirmedOrder = await fetchOrder(db, orderId);
        const email = await notifyOrderPlaced(db, confirmedOrder, verified.testMode
          ? 'Stripe TEST payment completed — no real money was taken.'
          : 'Stripe payment completed.');
        return D.sendJson(res, 200, {
          configured: true, paid: true, testMode: verified.testMode,
          order: await fetchOrder(db, orderId), loyalty_balance: loyaltyBalance, email,
        });
      }
      case 'orders': {
        if (!requireAdmin(req, res)) return;
        return D.sendJson(res, 200, { configured: true, orders: await fetchOrders(db, q.get('status')) });
      }
      case 'order_status': {
        if (!requireAdmin(req, res)) return;
        const id = D.posInt(body.id);
        const status = D.str(body.status, 30);
        if (!id || !D.ORDER_STATUSES.includes(status)) {
          return D.sendJson(res, 400, { error: `id and status (${D.ORDER_STATUSES.join('|')}) required` });
        }
        const result = await updateOrderStatus(db, id, status, D.str(body.rider_name, 80) || null);
        if (result.error) return D.sendJson(res, result.code || 400, { error: result.error });
        return D.sendJson(res, 200, { configured: true, order: result.order });
      }
      case 'reviews': {
        const rid = D.posInt(q.get('restaurant_id'));
        if (!rid) return D.sendJson(res, 400, { error: 'restaurant_id required' });
        const { rows } = await db.query(
          'SELECT * FROM reviews WHERE restaurant_id = $1 ORDER BY created_at DESC LIMIT 100', [rid]);
        return D.sendJson(res, 200, { configured: true, reviews: rows });
      }
      case 'review': {
        const rid = D.posInt(body.restaurant_id);
        const rating = D.posInt(body.rating);
        const author = D.str(body.author, 60) || 'Guest';
        const comment = D.str(body.comment, 500);
        if (!rid || !rating || rating > 5) return D.sendJson(res, 400, { error: 'restaurant_id and rating 1-5 required' });
        const { rows } = await db.query(
          `INSERT INTO reviews (restaurant_id, author, rating, comment)
           VALUES ($1,$2,$3,$4) RETURNING *`, [rid, author, rating, comment]);
        /* Keep the restaurant's headline rating roughly in sync. */
        await db.query(
          `UPDATE restaurants SET rating = LEAST(5, GREATEST(1,
             (SELECT ROUND(AVG(rating)::numeric, 1) FROM reviews WHERE restaurant_id = $1)))
           WHERE id = $1 AND (SELECT COUNT(*) FROM reviews WHERE restaurant_id = $1) >= 3`, [rid]);
        return D.sendJson(res, 201, { configured: true, review: rows[0] });
      }
      case 'messages': {
        const oid = D.posInt(q.get('order_id'));
        const rid = D.posInt(q.get('restaurant_id'));
        if (!oid && !rid) return D.sendJson(res, 400, { error: 'order_id or restaurant_id required' });
        const { rows } = oid
          ? await db.query('SELECT * FROM messages WHERE order_id = $1 ORDER BY created_at, id LIMIT 200', [oid])
          : await db.query('SELECT * FROM messages WHERE restaurant_id = $1 AND order_id IS NULL ORDER BY created_at, id LIMIT 200', [rid]);
        return D.sendJson(res, 200, { configured: true, messages: rows });
      }
      case 'message': {
        const oid = D.posInt(body.order_id);
        let rid = D.posInt(body.restaurant_id);
        const text = D.str(body.body, 1000);
        const sender = ['customer', 'restaurant', 'rider'].includes(body.sender) ? body.sender : 'customer';
        if (!text || (!oid && !rid)) return D.sendJson(res, 400, { error: 'body and order_id or restaurant_id required' });
        if (sender !== 'customer') {
          /* Staff replies are privileged. Resolve the restaurant from the
             order itself (never trust a mismatched restaurant_id), then
             require the shared admin/rider password or a session token for
             the owner of that exact restaurant. */
          if (oid) {
            const ord = await db.query('SELECT restaurant_id FROM orders WHERE id = $1', [oid]);
            if (!ord.rows.length) return D.sendJson(res, 404, { error: 'order not found' });
            if (rid && rid !== ord.rows[0].restaurant_id) {
              return D.sendJson(res, 400, { error: 'restaurant_id does not match order' });
            }
            rid = ord.rows[0].restaurant_id;
          }
          if (!rid) return D.sendJson(res, 400, { error: 'restaurant_id required' });
          const isAdmin = D.checkPassword(req);
          let isOwner = false;
          let hasToken = false;
          if (!isAdmin && D.bearerToken(req)) {
            hasToken = true;
            const user = await D.userFromRequest(db, req);
            isOwner = !!(user && user.role === 'owner' && user.restaurant_id === rid);
          }
          if (!isAdmin && !isOwner) {
            return D.sendJson(res, hasToken ? 403 : 401, {
              error: hasToken
                ? 'forbidden: owner token is not for this restaurant'
                : 'unauthorized: admin password or restaurant owner login required',
            });
          }
        }
        const ins = await db.query(
          'INSERT INTO messages (order_id, restaurant_id, sender, body) VALUES ($1,$2,$3,$4) RETURNING *',
          [oid, rid, sender, text]);
        let reply = null;
        if (sender === 'customer') {
          const canned = D.CANNED_REPLIES[Math.floor(Math.random() * D.CANNED_REPLIES.length)];
          const r = await db.query(
            'INSERT INTO messages (order_id, restaurant_id, sender, body) VALUES ($1,$2,$3,$4) RETURNING *',
            [oid, rid, oid ? 'rider' : 'restaurant', canned]);
          reply = r.rows[0];
        }
        return D.sendJson(res, 201, { configured: true, message: ins.rows[0], reply });
      }
      case 'notifications': {
        const oid = D.posInt(q.get('order_id'));
        const me = D.bearerToken(req) ? await D.userFromRequest(db, req) : null;
        let rows;
        if (oid) {
          ({ rows } = await db.query(
            'SELECT * FROM notifications WHERE order_id = $1 ORDER BY created_at DESC LIMIT 50', [oid]));
        } else if (me) {
          ({ rows } = await db.query(
            'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50', [me.id]));
        } else {
          ({ rows } = await db.query(
            'SELECT * FROM notifications WHERE user_id IS NULL ORDER BY created_at DESC LIMIT 50'));
        }
        return D.sendJson(res, 200, { configured: true, notifications: rows });
      }
      case 'notification_read': {
        const id = D.posInt(body.id);
        if (!id) return D.sendJson(res, 400, { error: 'id required' });
        const me = D.bearerToken(req) ? await D.userFromRequest(db, req) : null;
        if (me) {
          await db.query('UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2', [id, me.id]);
        } else {
          await db.query('UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id IS NULL', [id]);
        }
        return D.sendJson(res, 200, { configured: true, ok: true });
      }
      case 'admin_restaurant': {
        if (!requireAdmin(req, res)) return;
        if (method === 'DELETE') {
          const id = D.posInt(q.get('id'));
          if (!id) return D.sendJson(res, 400, { error: 'id required' });
          await db.query('DELETE FROM restaurants WHERE id = $1', [id]);
          return D.sendJson(res, 200, { configured: true, ok: true, deleted: id });
        }
        const name = D.str(body.name, 100);
        if (!name) return D.sendJson(res, 400, { error: 'name required' });
        const vals = [
          name, D.str(body.cuisine, 60) || 'Mixed',
          Math.min(5, Math.max(1, Number(body.rating) || 4.5)),
          Math.min(180, Math.max(5, Math.round(Number(body.delivery_mins) || 30))),
          D.money(body.delivery_fee) ?? 1.49,
          D.str(body.emoji, 8) || '🍽️',
          D.str(body.gradient, 120) || 'linear-gradient(135deg,#f97316,#dc2626)',
          D.str(body.description, 300),
          body.is_open !== false,
        ];
        const id = D.posInt(body.id);
        const { rows } = id
          ? await db.query(
              `UPDATE restaurants SET name=$1, cuisine=$2, rating=$3, delivery_mins=$4,
                 delivery_fee=$5, emoji=$6, gradient=$7, description=$8, is_open=$9
               WHERE id=$10 RETURNING *`, [...vals, id])
          : await db.query(
              `INSERT INTO restaurants (name, cuisine, rating, delivery_mins, delivery_fee, emoji, gradient, description, is_open)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`, vals);
        if (!rows.length) return D.sendJson(res, 404, { error: 'restaurant not found' });
        return D.sendJson(res, id ? 200 : 201, { configured: true, restaurant: D.mapRestaurant(rows[0]) });
      }
      case 'admin_menu_item': {
        if (!requireAdmin(req, res)) return;
        if (method === 'DELETE') {
          const id = D.posInt(q.get('id'));
          if (!id) return D.sendJson(res, 400, { error: 'id required' });
          await db.query('DELETE FROM menu_items WHERE id = $1', [id]);
          return D.sendJson(res, 200, { configured: true, ok: true, deleted: id });
        }
        const rid = D.posInt(body.restaurant_id);
        const name = D.str(body.name, 100);
        const price = D.money(body.price);
        if (!rid || !name || price === null) {
          return D.sendJson(res, 400, { error: 'restaurant_id, name and valid price required' });
        }
        const vals = [
          rid, name, D.str(body.description, 300), price,
          D.str(body.category, 60) || 'Mains', D.str(body.emoji, 8) || '🍽️',
          !!body.is_veg, body.available !== false,
          D.cleanAllergens(body.allergens), D.cleanCalories(body.calories),
        ];
        const id = D.posInt(body.id);
        const { rows } = id
          ? await db.query(
              `UPDATE menu_items SET restaurant_id=$1, name=$2, description=$3, price=$4,
                 category=$5, emoji=$6, is_veg=$7, available=$8, allergens=$9, calories=$10 WHERE id=$11 RETURNING *`,
              [...vals, id])
          : await db.query(
              `INSERT INTO menu_items (restaurant_id, name, description, price, category, emoji, is_veg, available, allergens, calories)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`, vals);
        if (!rows.length) return D.sendJson(res, 404, { error: 'menu item not found' });
        return D.sendJson(res, id ? 200 : 201, { configured: true, menu_item: D.mapMenuItem(rows[0]) });
      }
      case 'admin_restaurant_open': {
        if (!requireAdmin(req, res)) return;
        const rid = D.posInt(body.id);
        if (!rid || typeof body.is_open !== 'boolean') {
          return D.sendJson(res, 400, { error: 'id (positive integer) and is_open (boolean) required' });
        }
        const { rows } = await db.query(
          'UPDATE restaurants SET is_open=$1 WHERE id=$2 RETURNING *', [body.is_open, rid]);
        if (!rows.length) return D.sendJson(res, 404, { error: 'restaurant not found' });
        return D.sendJson(res, 200, { configured: true, restaurant: D.mapRestaurant(rows[0]) });
      }
      case 'meal_plan': {
        const rests = await fetchRestaurantsWithMenu(db);
        return D.sendJson(res, 200, { configured: true,
          mealPlan: D.mealPlan(rests, { ...Object.fromEntries(q), ...body }) });
      }
      case 'dietary_search': {
        const rests = await fetchRestaurantsWithMenu(db);
        return D.sendJson(res, 200, { configured: true,
          dietary: D.dietarySearch(rests, { ...Object.fromEntries(q), ...body }) });
      }
      case 'restaurant_ranking': {
        const rests = await fetchRestaurantsWithMenu(db);
        return D.sendJson(res, 200, { configured: true,
          ranking: D.restaurantRanking(rests, { ...Object.fromEntries(q), ...body }) });
      }
      case 'export_orders_csv': {
        if (!requireAdmin(req, res)) return;
        const orders = await fetchOrders(db, null);
        return D.sendJson(res, 200, { configured: true, demo: true,
          filename: 'linn-eats-orders.csv', rows: orders.length, csv: D.ordersCsv(orders),
          note: 'Admin export. Customer name/phone/address/email are excluded.' });
      }
      case 'analytics': {
        if (!requireAdmin(req, res)) return;
        return D.sendJson(res, 200, { configured: true, analytics: await analytics(db) });
      }

      case 'owner_dashboard': {
        const owner = await requireOwner(db, req, res); if (!owner) return;
        const rests = await fetchRestaurantsWithMenu(db);
        const restaurant = rests.find((r) => r.id === owner.restaurant_id) || null;
        return D.sendJson(res, 200, {
          configured: true, user: D.mapUser(owner), restaurant,
          orders: await fetchOrders(db, null, { restaurant_id: owner.restaurant_id }),
          analytics: await analytics(db, owner.restaurant_id),
        });
      }
      case 'owner_orders': {
        const owner = await requireOwner(db, req, res); if (!owner) return;
        return D.sendJson(res, 200, {
          configured: true,
          orders: await fetchOrders(db, q.get('status'), { restaurant_id: owner.restaurant_id }),
        });
      }
      case 'owner_order_status': {
        const owner = await requireOwner(db, req, res); if (!owner) return;
        const id = D.posInt(body.id);
        const status = D.str(body.status, 30);
        if (!id || !D.ORDER_STATUSES.includes(status)) {
          return D.sendJson(res, 400, { error: `id and status (${D.ORDER_STATUSES.join('|')}) required` });
        }
        const chk = await db.query('SELECT restaurant_id FROM orders WHERE id = $1', [id]);
        if (!chk.rows.length) return D.sendJson(res, 404, { error: 'order not found' });
        if (chk.rows[0].restaurant_id !== owner.restaurant_id) {
          return D.sendJson(res, 403, { error: 'forbidden: not your restaurant order' });
        }
        const result = await updateOrderStatus(db, id, status, D.str(body.rider_name, 80) || null);
        if (result.error) return D.sendJson(res, result.code || 400, { error: result.error });
        return D.sendJson(res, 200, { configured: true, order: result.order });
      }
      case 'owner_restaurant': {
        const owner = await requireOwner(db, req, res); if (!owner) return;
        const cur = await db.query('SELECT * FROM restaurants WHERE id = $1', [owner.restaurant_id]);
        if (!cur.rows.length) return D.sendJson(res, 404, { error: 'restaurant not found' });
        const c = cur.rows[0];
        const { rows } = await db.query(
          `UPDATE restaurants SET name=$1, cuisine=$2, delivery_mins=$3, delivery_fee=$4,
             emoji=$5, description=$6, is_open=$7 WHERE id=$8 RETURNING *`,
          [D.str(body.name, 100) || c.name, D.str(body.cuisine, 60) || c.cuisine,
           Math.min(180, Math.max(5, Math.round(Number(body.delivery_mins) || c.delivery_mins))),
           D.money(body.delivery_fee) ?? Number(c.delivery_fee),
           D.str(body.emoji, 8) || c.emoji,
           body.description === undefined ? c.description : D.str(body.description, 300),
           body.is_open === undefined ? c.is_open : !!body.is_open,
           owner.restaurant_id]);
        return D.sendJson(res, 200, { configured: true, restaurant: D.mapRestaurant(rows[0]) });
      }
      case 'owner_menu_item': {
        const owner = await requireOwner(db, req, res); if (!owner) return;
        if (method === 'DELETE') {
          const id = D.posInt(q.get('id'));
          if (!id) return D.sendJson(res, 400, { error: 'id required' });
          const del = await db.query(
            'DELETE FROM menu_items WHERE id = $1 AND restaurant_id = $2 RETURNING id',
            [id, owner.restaurant_id]);
          if (!del.rows.length) return D.sendJson(res, 404, { error: 'menu item not found for your restaurant' });
          return D.sendJson(res, 200, { configured: true, ok: true, deleted: id });
        }
        const name = D.str(body.name, 100);
        const price = D.money(body.price);
        if (!name || price === null) return D.sendJson(res, 400, { error: 'name and valid price required' });
        const vals = [
          owner.restaurant_id, name, D.str(body.description, 300), price,
          D.str(body.category, 60) || 'Mains', D.str(body.emoji, 8) || '🍽️',
          !!body.is_veg, body.available !== false,
          D.cleanAllergens(body.allergens), D.cleanCalories(body.calories),
        ];
        const id = D.posInt(body.id);
        const { rows } = id
          ? await db.query(
              `UPDATE menu_items SET restaurant_id=$1, name=$2, description=$3, price=$4,
                 category=$5, emoji=$6, is_veg=$7, available=$8, allergens=$9, calories=$10
               WHERE id=$11 AND restaurant_id=$1 RETURNING *`, [...vals, id])
          : await db.query(
              `INSERT INTO menu_items (restaurant_id, name, description, price, category, emoji, is_veg, available, allergens, calories)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`, vals);
        if (!rows.length) return D.sendJson(res, 404, { error: 'menu item not found for your restaurant' });
        return D.sendJson(res, id ? 200 : 201, { configured: true, menu_item: D.mapMenuItem(rows[0]) });
      }
      case 'owner_analytics': {
        const owner = await requireOwner(db, req, res); if (!owner) return;
        return D.sendJson(res, 200, { configured: true, analytics: await analytics(db, owner.restaurant_id) });
      }
      case 'admin_queues': {
        if (!requireAdmin(req, res)) return;
        const emails = await db.query('SELECT * FROM email_queue ORDER BY created_at DESC LIMIT 100');
        const sms = await db.query('SELECT * FROM sms_queue ORDER BY created_at DESC LIMIT 100');
        const integ = D.integrationsStatus();
        return D.sendJson(res, 200, {
          configured: true, integrations: integ,
          email_provider_configured: integ.emailConfigured, sms_provider_configured: false,
          note: integ.emailConfigured
            ? 'Resend configured — confirmation emails are sent; failed/unconfigured ones stay queued. SMS is queue-only.'
            : 'Queued only — no mail/SMS provider configured; nothing has been sent.',
          email_queue: emails.rows, sms_queue: sms.rows,
        });
      }
      case 'retry_email_queue': {
        if (!requireAdmin(req, res)) return;
        const retry = await D.retryEmailQueue(db, { limit: body.limit });
        return D.sendJson(res, 200, {
          ...retry, configured: true, ok: true, email_configured: retry.configured,
        });
      }
      case 'api_log': {
        if (!requireAdmin(req, res)) return;
        const filter = ['errors', 'ok'].includes(q.get('filter')) ? q.get('filter') : 'all';
        const forAction = D.str(q.get('for_action') || '', 60);
        const limit = Math.min(200, D.posInt(q.get('limit')) || 200);
        const clauses = [];
        const params = [];
        if (filter === 'errors') clauses.push('(status < 200 OR status >= 300)');
        if (filter === 'ok') clauses.push('(status >= 200 AND status < 300)');
        if (forAction) { params.push(forAction); clauses.push(`action = $${params.length}`); }
        params.push(limit);
        const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';
        const { rows } = await db.query(
          `SELECT id, created_at, action, method, status, duration_ms, ip_hash,
                  request_json, response_json
           FROM api_logs ${where} ORDER BY created_at DESC, id DESC LIMIT $${params.length}`,
          params);
        return D.sendJson(res, 200, { configured: true, filter, logs: rows });
      }
      case 'api_log_clear': {
        if (!requireAdmin(req, res)) return;
        if (method !== 'DELETE') {
          return D.sendJson(res, 405, { error: 'api_log_clear requires DELETE' });
        }
        const del = await db.query('DELETE FROM api_logs');
        return D.sendJson(res, 200, {
          configured: true, ok: true, deleted: del.rowCount == null ? null : del.rowCount,
        });
      }
      case 'popular': {
        return D.sendJson(res, 200, {
          configured: true, dishes: await D.popularDishes(db, q.get('limit')),
        });
      }
      case 'admin_promos': {
        if (!requireAdmin(req, res)) return;
        const { rows } = await db.query('SELECT * FROM promos ORDER BY code');
        return D.sendJson(res, 200, { configured: true, promos: rows.map(D.mapPromo) });
      }
      case 'admin_promo': {
        if (!requireAdmin(req, res)) return;
        if (method === 'DELETE') {
          const code = D.str(q.get('code') || '', 30).toUpperCase();
          if (!code) return D.sendJson(res, 400, { error: 'code required' });
          const del = await db.query('DELETE FROM promos WHERE code = $1 RETURNING code', [code]);
          if (!del.rows.length) return D.sendJson(res, 404, { error: 'promo not found' });
          return D.sendJson(res, 200, { configured: true, ok: true, deleted: code });
        }
        const { promo, error } = D.validatePromo(body);
        if (error) return D.sendJson(res, 400, { error });
        const { rows } = await db.query(
          `INSERT INTO promos (code, kind, value, description, active)
           VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (code) DO UPDATE SET kind=$2, value=$3, description=$4, active=$5
           RETURNING *`,
          [promo.code, promo.kind, promo.value, promo.description, promo.active]);
        return D.sendJson(res, 200, { configured: true, promo: D.mapPromo(rows[0]) });
      }
      case 'cancel_order': {
        const id = D.posInt(body.id);
        const phone = String(body.phone || '').replace(/\D/g, '');
        if (!id || !phone) return D.sendJson(res, 400, { error: 'id and phone required' });
        const { rows } = await db.query('SELECT * FROM orders WHERE id = $1', [id]);
        if (!rows.length) return D.sendJson(res, 404, { error: 'order not found' });
        const order = rows[0];
        if (String(order.phone || '').replace(/\D/g, '') !== phone) {
          return D.sendJson(res, 403, { error: 'phone does not match this order' });
        }
        if (order.status !== 'placed') {
          return D.sendJson(res, 409, {
            error: `order is ${order.status}; only a just-placed order can be cancelled here — chat with the restaurant`,
          });
        }
        if (order.payment_status === 'paid') {
          return D.sendJson(res, 409, {
            error: 'this order was paid via Stripe test checkout; no refund is processed here — contact the restaurant',
          });
        }
        const result = await updateOrderStatus(db, id, 'cancelled', null);
        if (result.error) return D.sendJson(res, result.code || 400, { error: result.error });
        return D.sendJson(res, 200, {
          configured: true, cancelled: true, order: result.order,
          note: 'Order cancelled. Demo/cash payment — no real money was taken or refunded.',
        });
      }
      case 'tip_order': {
        const id = D.posInt(body.id);
        const phone = String(body.phone || '').replace(/\D/g, '');
        const amount = D.money(body.amount);
        if (!id || !phone || amount === null || amount < 0.5 || amount > 50) {
          return D.sendJson(res, 400, { error: 'id, phone and tip amount £0.50–£50 required' });
        }
        const { rows } = await db.query('SELECT * FROM orders WHERE id = $1', [id]);
        if (!rows.length) return D.sendJson(res, 404, { error: 'order not found' });
        if (String(rows[0].phone || '').replace(/\D/g, '') !== phone) {
          return D.sendJson(res, 403, { error: 'phone does not match this order' });
        }
        if (rows[0].status !== 'delivered') {
          return D.sendJson(res, 409, { error: 'you can tip the rider after delivery' });
        }
        await db.query('UPDATE orders SET tip = $1, updated_at = now() WHERE id = $2', [amount, id]);
        return D.sendJson(res, 200, {
          configured: true, order: await fetchOrder(db, id),
          note: 'Demo tip recorded — no real money moves.',
        });
      }
      default:
        return D.sendJson(res, 400, { error: `unknown action: ${action}` });
    }
  } catch (err) {
    /* Unique restaurant-name / dish-name-per-restaurant indexes (and the
       users email unique constraint): a duplicate create/rename is a
       client conflict, not a server error. */
    if (err && err.code === '23505') {
      return D.sendJson(res, 409, {
        configured: true,
        error: 'already exists — restaurant names and dish names within a restaurant must be unique',
      });
    }
    console.error('delivery api error', err);
    return D.sendJson(res, 500, { configured: true, error: 'server error' });
  }
}

/* Wrapper: parse once, capture the response, then fire-and-forget a
   server-side api_logs row for every action except api_log /
   api_log_clear themselves (logging those would pollute / resurrect the
   log being read or cleared). Logging errors are swallowed — the API
   response is already sent and is never delayed or broken by the log. */
const pendingApiLogs = new Set();
async function handler(req, res) {
  const started = Date.now();
  const q = D.queryParams(req);
  const method = (req.method || 'GET').toUpperCase();
  let action = q.get('action') || '';
  let body = {};
  let bodyInvalid = false;
  if (method !== 'GET' && method !== 'DELETE') {
    body = await D.readBody(req);
    if (body === null) { body = {}; bodyInvalid = true; }
    if (!action && typeof body.action === 'string') action = body.action;
  }

  let responseText = '';
  const originalEnd = res.end.bind(res);
  res.end = (chunk, ...rest) => {
    if (chunk != null) responseText += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);
    return originalEnd(chunk, ...rest);
  };

  try {
    await handleRequest(req, res, { q, action, method, body, bodyInvalid });
  } catch (err) {
    console.error('delivery api wrapper error', err);
    if (!res.writableEnded) {
      try { D.sendJson(res, 500, { configured: D.isConfigured(), error: 'server error' }); } catch (_) {}
    }
  } finally {
    if (D.isConfigured() && action !== 'api_log' && action !== 'api_log_clear') {
      let responseJson = responseText;
      try {
        responseJson = JSON.stringify(D.redactForLog(JSON.parse(responseText), ''));
      } catch (_) { /* non-JSON response: log raw text, truncated below */ }
      const query = {};
      for (const [k, v] of q.entries()) query[k] = v;
      const entry = {
        action: action || 'status',
        method,
        status: res.statusCode || 0,
        duration_ms: Math.max(0, Date.now() - started),
        ip_hash: D.ipHash(req),
        request_json: D.redactForLog({ query, body: bodyInvalid ? null : body }, ''),
        response_json: D.truncateLogText(responseJson),
      };
      const pending = Promise.resolve()
        .then(() => D.writeApiLog(D.getPool(), entry))
        .catch(() => { /* logging must never break the API */ })
        .finally(() => pendingApiLogs.delete(pending));
      pendingApiLogs.add(pending);
    }
  }
}

module.exports = handler;
module.exports._pendingApiLogs = pendingApiLogs; // test hook: await flush
module.exports.fetchRestaurantsWithMenu = fetchRestaurantsWithMenu;
module.exports.fetchOrder = fetchOrder;
module.exports.fetchOrders = fetchOrders;
module.exports.updateOrderStatus = updateOrderStatus;
module.exports.analytics = analytics;
module.exports.notifyOrder = notifyOrder;
module.exports.notifyOrderPlaced = notifyOrderPlaced;
module.exports.queueOrSendEmail = queueOrSendEmail;
