'use strict';
/* Linn Eats MCP endpoint (JSON-RPC 2.0 over POST).
 * Methods: tools/list, tools/call, ping.
 * Tools:
 *   get_restaurants       (public)  all restaurants with menus
 *   get_menu              (public)  {restaurant_id}
 *   get_order_status      (public)  {id}
 *   get_orders            (password) recent orders, optional {status}
 *   get_analytics         (password) sales by day/restaurant + totals
 *   update_order_status   (password) {id, status, rider_name?}
 *   get_integrations      (public)  Stripe/Resend configured booleans (no keys)
 *   get_promos            (public)  active promo codes
 *   upsert_promo          (password) create/update a promo code
 *   get_popular_dishes    (public)  best-selling dishes from order history
 *   get_meal_plan         (public)  demo combos within budget (DB or seed menu)
 *   get_eta_estimate      (public)  demo prep+travel ETA breakdown
 *   export_orders_csv     (password) admin CSV, no customer PII
 *   get_group_split       (public)  demo exact-penny split of a total among people
 *   get_delivery_window   (public)  demo order-by planner for a desired time
 *   set_restaurant_open   (password) open/close a restaurant {id,is_open}
 *   search_dishes_by_diet (public)  demo allergen/calorie/veg/price dish filter
 *   get_restaurant_ranking(public)  demo score ranking (rating/speed/fee/veg)
 *   get_loyalty_value     (public)  demo points-to-reward tiers
 * 19 tools total.
 * Password = x-admin-password header vs ADMIN_PASSWORD env; fails closed
 * (error -32001) when unset or wrong. Unknown method/tool -> -32601,
 * bad params -> -32602, DB not configured -> -32002. */

const D = require('./_delivery');
const api = require('./delivery');

const TOOLS = [
  {
    name: 'get_restaurants',
    description: 'List all Linn Eats restaurants with their menus, ratings, delivery time and fee.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_menu',
    description: 'Get the menu items for one restaurant.',
    inputSchema: {
      type: 'object',
      properties: { restaurant_id: { type: 'integer', description: 'Restaurant id' } },
      required: ['restaurant_id'],
    },
  },
  {
    name: 'get_order_status',
    description: 'Get one order by id: status (pending_payment/placed/preparing/ready/on_the_way/delivered/cancelled), payment/email status, items and totals.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'integer', description: 'Order id' } },
      required: ['id'],
    },
  },
  {
    name: 'get_orders',
    description: 'List recent orders (admin, requires x-admin-password header). Optional status filter.',
    inputSchema: {
      type: 'object',
      properties: { status: { type: 'string', enum: D.ORDER_STATUSES } },
    },
  },
  {
    name: 'get_analytics',
    description: 'Sales analytics: last 14 days by day, sales by restaurant, totals (admin, requires x-admin-password).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'update_order_status',
    description: 'Move an order to a new status (admin/rider, requires x-admin-password). Valid flow: placed -> preparing -> ready -> on_the_way -> delivered (or cancelled early).',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'integer' },
        status: { type: 'string', enum: D.ORDER_STATUSES },
        rider_name: { type: 'string' },
      },
      required: ['id', 'status'],
    },
  },
  {
    name: 'get_promos',
    description: 'List active Linn Eats promo codes (percent off or free delivery).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'upsert_promo',
    description: 'Create or update a promo code (admin, requires x-admin-password). kind=percent needs value 1-90; kind=free_delivery ignores value. active=false disables the code.',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string' },
        kind: { type: 'string', enum: ['percent', 'free_delivery'] },
        value: { type: 'number' },
        description: { type: 'string' },
        active: { type: 'boolean' },
      },
      required: ['code'],
    },
  },
  {
    name: 'get_popular_dishes',
    description: 'Best-selling dishes by quantity sold (cancelled/pending orders excluded), with restaurant, price, allergens and calories where set.',
    inputSchema: {
      type: 'object',
      properties: { limit: { type: 'integer', description: 'Max dishes (1-50, default 10)' } },
    },
  },
  {
    name: 'get_meal_plan',
    description: 'DEMO meal planner: combo per restaurant within budgetGBP for people (optional vegOnly, cuisine), from current DB menus or the bundled seed menu when no DB. No order is placed, no external API call.',
    inputSchema: { type: 'object', properties: {
      budgetGBP: { type: 'number' }, people: { type: 'integer' },
      vegOnly: { type: 'boolean' }, cuisine: { type: 'string' } } },
  },
  {
    name: 'get_eta_estimate',
    description: 'DEMO delivery ETA estimate: prep + rider travel breakdown for distanceKm, itemCount and peak flag. Estimate only.',
    inputSchema: { type: 'object', properties: {
      distanceKm: { type: 'number' }, itemCount: { type: 'integer' }, peak: { type: 'boolean' } } },
  },
  {
    name: 'export_orders_csv',
    description: 'Export recent orders as CSV (admin, requires x-admin-password). Customer name/phone/address/email are excluded.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_group_split',
    description: 'DEMO group bill split: totalGBP (or subtotalGBP+deliveryFeeGBP+tipGBP-discountGBP) split among people, shares differ by at most 1p and sum exactly. No payment taken.',
    inputSchema: { type: 'object', properties: {
      totalGBP: { type: 'number' }, subtotalGBP: { type: 'number' },
      deliveryFeeGBP: { type: 'number' }, tipGBP: { type: 'number' },
      discountGBP: { type: 'number' }, people: { type: 'integer' } } },
  },
  {
    name: 'get_delivery_window',
    description: 'DEMO order-by planner: desiredTime HH:MM plus distanceKm/itemCount/peak gives safest and latest order times from the ETA window.',
    inputSchema: { type: 'object', properties: {
      desiredTime: { type: 'string' }, distanceKm: { type: 'number' },
      itemCount: { type: 'integer' }, peak: { type: 'boolean' } },
      required: ['desiredTime'] },
  },
  {
    name: 'set_restaurant_open',
    description: 'Open or close a restaurant for ordering (admin, requires x-admin-password). {id, is_open}.',
    inputSchema: { type: 'object', properties: {
      id: { type: 'integer' }, is_open: { type: 'boolean' } },
      required: ['id', 'is_open'] },
  },
  {
    name: 'search_dishes_by_diet',
    description: 'DEMO dietary dish search across open restaurants: avoidAllergens (comma list), maxCalories, maxPriceGBP, vegOnly. Missing allergen data is flagged, not assumed safe.',
    inputSchema: { type: 'object', properties: {
      avoidAllergens: { type: 'string' }, maxCalories: { type: 'number' },
      maxPriceGBP: { type: 'number' }, vegOnly: { type: 'boolean' },
      limit: { type: 'integer' } } },
  },
  {
    name: 'get_restaurant_ranking',
    description: 'DEMO restaurant ranking by score from rating, delivery speed, delivery fee and veg dishes.',
    inputSchema: { type: 'object', properties: { limit: { type: 'integer' } } },
  },
  {
    name: 'get_loyalty_value',
    description: 'DEMO loyalty points value: reward tiers, best reward now and points to next tier. No points are redeemed.',
    inputSchema: { type: 'object', properties: { points: { type: 'integer' } } },
  },
  {
    name: 'get_integrations',
    description: 'Stripe (test checkout) and Resend (email) integration status as configured booleans only — never keys or secrets.',
    inputSchema: { type: 'object', properties: {} },
  },
];
const PASSWORD_TOOLS = new Set(['get_orders', 'get_analytics', 'update_order_status', 'upsert_promo', 'export_orders_csv', 'set_restaurant_open']);

function rpcResult(res, id, result) {
  D.sendJson(res, 200, { jsonrpc: '2.0', id, result });
}
function rpcError(res, id, code, message) {
  D.sendJson(res, 200, { jsonrpc: '2.0', id, error: { code, message } });
}
function toolText(res, id, data) {
  rpcResult(res, id, {
    content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }],
  });
}

async function callTool(req, res, id, name, args) {
  if (!TOOLS.some((t) => t.name === name)) {
    return rpcError(res, id, -32601, `unknown tool: ${name}`);
  }
  if (PASSWORD_TOOLS.has(name)) {
    if (!D.adminConfigured()) return rpcError(res, id, -32001, 'ADMIN_PASSWORD is not set on the server');
    if (!D.checkPassword(req)) return rpcError(res, id, -32001, 'unauthorized: wrong or missing x-admin-password');
  }
  if (name === 'get_integrations') {
    /* Booleans only, works without a DB — keys are never exposed. */
    return toolText(res, id, {
      app: 'linn-eats', configured: D.isConfigured(),
      integrations: D.integrationsStatus(),
    });
  }
  if (name === 'get_eta_estimate') return toolText(res, id, { eta: D.etaEstimate(args) });
  if (name === 'get_group_split') return toolText(res, id, { split: D.groupSplit(args) });
  if (name === 'get_delivery_window') {
    const w = D.deliveryWindow(args);
    if (w.error) return rpcError(res, id, -32602, w.error);
    return toolText(res, id, { window: w });
  }
  if (name === 'get_loyalty_value') return toolText(res, id, { loyalty: D.loyaltyValue(args) });
  if ((name === 'search_dishes_by_diet' || name === 'get_restaurant_ranking') && !D.isConfigured()) {
    const seed = D.seedRestaurantsWithMenu();
    return toolText(res, id, { demo: true, configured: false,
      ...(name === 'search_dishes_by_diet'
        ? { dietary: D.dietarySearch(seed, args) }
        : { ranking: D.restaurantRanking(seed, args) }) });
  }
  if (name === 'get_meal_plan' && !D.isConfigured()) {
    return toolText(res, id, { demo: true, configured: false,
      mealPlan: D.mealPlan(D.seedRestaurantsWithMenu(), args) });
  }
  if (!D.isConfigured()) {
    return rpcError(res, id, -32002, 'DATABASE_URL is not set (configured:false)');
  }
  const db = D.getPool();
  await D.ensureSchema();

  switch (name) {
    case 'get_restaurants':
      return toolText(res, id, { restaurants: await api.fetchRestaurantsWithMenu(db) });
    case 'get_menu': {
      const rid = D.posInt(args.restaurant_id);
      if (!rid) return rpcError(res, id, -32602, 'restaurant_id (positive integer) required');
      const { rows } = await db.query(
        'SELECT * FROM menu_items WHERE restaurant_id = $1 ORDER BY category, id', [rid]);
      return toolText(res, id, { restaurant_id: rid, menu: rows.map(D.mapMenuItem) });
    }
    case 'get_order_status': {
      const oid = D.posInt(args.id);
      if (!oid) return rpcError(res, id, -32602, 'id (positive integer) required');
      const order = await api.fetchOrder(db, oid);
      if (!order) return rpcError(res, id, -32602, `order ${oid} not found`);
      return toolText(res, id, { order });
    }
    case 'get_orders': {
      const status = typeof args.status === 'string' ? args.status : null;
      if (status && !D.ORDER_STATUSES.includes(status)) {
        return rpcError(res, id, -32602, `status must be one of ${D.ORDER_STATUSES.join(', ')}`);
      }
      return toolText(res, id, { orders: await api.fetchOrders(db, status) });
    }
    case 'get_analytics':
      return toolText(res, id, { analytics: await api.analytics(db) });
    case 'update_order_status': {
      const oid = D.posInt(args.id);
      const status = D.str(args.status, 30);
      if (!oid || !D.ORDER_STATUSES.includes(status)) {
        return rpcError(res, id, -32602, `id and status (${D.ORDER_STATUSES.join('|')}) required`);
      }
      const result = await api.updateOrderStatus(db, oid, status, D.str(args.rider_name, 80) || null);
      if (result.error) return rpcError(res, id, -32602, result.error);
      return toolText(res, id, { order: result.order });
    }
    case 'get_promos': {
      const { rows } = await db.query(
        'SELECT * FROM promos WHERE active ORDER BY code');
      return toolText(res, id, { promos: rows.map(D.mapPromo) });
    }
    case 'upsert_promo': {
      const { promo, error } = D.validatePromo(args);
      if (error) return rpcError(res, id, -32602, error);
      const { rows } = await db.query(
        `INSERT INTO promos (code, kind, value, description, active)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (code) DO UPDATE SET kind=$2, value=$3, description=$4, active=$5
         RETURNING *`,
        [promo.code, promo.kind, promo.value, promo.description, promo.active]);
      return toolText(res, id, { promo: D.mapPromo(rows[0]) });
    }
    case 'get_meal_plan':
      return toolText(res, id, { mealPlan: D.mealPlan(await api.fetchRestaurantsWithMenu(db), args) });
    case 'search_dishes_by_diet':
      return toolText(res, id, { dietary: D.dietarySearch(await api.fetchRestaurantsWithMenu(db), args) });
    case 'get_restaurant_ranking':
      return toolText(res, id, { ranking: D.restaurantRanking(await api.fetchRestaurantsWithMenu(db), args) });
    case 'export_orders_csv': {
      const orders = await api.fetchOrders(db, null);
      return toolText(res, id, { filename: 'linn-eats-orders.csv', rows: orders.length,
        csv: D.ordersCsv(orders), note: 'Customer name/phone/address/email excluded.' });
    }
    case 'set_restaurant_open': {
      const rid = D.posInt(args.id);
      if (!rid || typeof args.is_open !== 'boolean') {
        return rpcError(res, id, -32602, 'id (positive integer) and is_open (boolean) required');
      }
      const { rows } = await db.query(
        'UPDATE restaurants SET is_open=$1 WHERE id=$2 RETURNING *', [args.is_open, rid]);
      if (!rows.length) return rpcError(res, id, -32602, `restaurant ${rid} not found`);
      return toolText(res, id, { restaurant: D.mapRestaurant(rows[0]) });
    }
    case 'get_popular_dishes':
      return toolText(res, id, { dishes: await D.popularDishes(db, args.limit) });
    default:
      return rpcError(res, id, -32601, `unknown tool: ${name}`);
  }
}

async function handler(req, res) {
  if ((req.method || 'GET').toUpperCase() !== 'POST') {
    return D.sendJson(res, 405, {
      jsonrpc: '2.0', id: null,
      error: { code: -32600, message: 'POST JSON-RPC requests to this endpoint' },
    });
  }
  const body = await D.readBody(req);
  if (!body || typeof body !== 'object') {
    return rpcError(res, null, -32700, 'parse error: invalid JSON');
  }
  const id = body.id === undefined ? null : body.id;
  const params = (body.params && typeof body.params === 'object') ? body.params : {};
  try {
    switch (body.method) {
      case 'ping':
        return rpcResult(res, id, {});
      case 'tools/list':
        return rpcResult(res, id, { tools: TOOLS });
      case 'tools/call': {
        const name = typeof params.name === 'string' ? params.name : '';
        const args = (params.arguments && typeof params.arguments === 'object') ? params.arguments : {};
        if (!name) return rpcError(res, id, -32602, 'params.name required');
        return await callTool(req, res, id, name, args);
      }
      default:
        return rpcError(res, id, -32601, `method not found: ${body.method}`);
    }
  } catch (err) {
    console.error('mcp error', err);
    return rpcError(res, id, -32603, 'internal error');
  }
}

module.exports = handler;
module.exports.TOOLS = TOOLS;
