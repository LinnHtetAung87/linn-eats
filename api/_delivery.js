'use strict';
/* Linn Eats shared server helpers: DB pool, schema + seed, auth, pricing.
   Used by api/delivery.js (REST-ish) and api/mcp.js (JSON-RPC tools).
   Env: DATABASE_URL (Neon Postgres), ADMIN_PASSWORD (shared admin/MCP write
   password). Both optional at load time; handlers fail closed / report
   configured:false when unset so the frontend can run its bundled demo.
   Optional integrations (env-ready, keys never returned/logged):
   STRIPE_SECRET_KEY (Stripe Checkout, test mode with sk_test_ keys),
   STRIPE_WEBHOOK_SECRET (api/stripe-webhook.js signature verification),
   RESEND_API_KEY + EMAIL_FROM (Resend confirmation email). When unset,
   payment falls back to demo/cash and email stays in email_queue. */

const crypto = require('crypto');

/* ---------------- Seed data (also bundled in app.js as offline fallback) -- */
const SEED_RESTAURANTS = [
  { name: 'Shwe Myanmar Kitchen', slug: 'shwe-myanmar-kitchen', area: 'Stratford, East London', lat: 51.5416, lng: -0.0033, cuisine: 'Burmese', rating: 4.9, delivery_mins: 25, delivery_fee: 1.49, emoji: '🍜', gradient: 'linear-gradient(135deg,#f59e0b,#dc2626)', description: 'Mohinga, tea leaf salad and Shan noodles, just like home.' },
  { name: 'Sakura Sushi', slug: 'sakura-sushi', area: 'Soho, Central London', lat: 51.5136, lng: -0.1365, cuisine: 'Japanese', rating: 4.8, delivery_mins: 30, delivery_fee: 2.49, emoji: '🍣', gradient: 'linear-gradient(135deg,#f472b6,#7c3aed)', description: 'Fresh nigiri, maki rolls and miso soup made to order.' },
  { name: 'Bella Italia', slug: 'bella-italia', area: 'Islington, North London', lat: 51.5362, lng: -0.1033, cuisine: 'Italian', rating: 4.7, delivery_mins: 35, delivery_fee: 1.99, emoji: '🍕', gradient: 'linear-gradient(135deg,#ef4444,#f97316)', description: 'Wood-fired pizza and hand-made pasta.' },
  { name: 'Spice Route', slug: 'spice-route', area: 'Brick Lane, East London', lat: 51.5214, lng: -0.0719, cuisine: 'Indian', rating: 4.6, delivery_mins: 30, delivery_fee: 1.49, emoji: '🍛', gradient: 'linear-gradient(135deg,#b45309,#dc2626)', description: 'Curries, biryani and fresh naan from the tandoor.' },
  { name: 'Burger Barn', slug: 'burger-barn', area: 'Camden, North London', lat: 51.539, lng: -0.1426, cuisine: 'American', rating: 4.5, delivery_mins: 20, delivery_fee: 0.99, emoji: '🍔', gradient: 'linear-gradient(135deg,#facc15,#ea580c)', description: 'Smashed burgers, loaded fries and thick shakes.' },
  { name: 'Green Bowl', slug: 'green-bowl', area: 'Clapham, South London', lat: 51.4618, lng: -0.1384, cuisine: 'Healthy', rating: 4.7, delivery_mins: 25, delivery_fee: 1.29, emoji: '🥗', gradient: 'linear-gradient(135deg,#22c55e,#0d9488)', description: 'Buddha bowls, salads and cold-pressed juices.' },
];

/* menu: [name, description, price, category, emoji, is_veg] per restaurant index */
const SEED_MENUS = [
  [
    ['Mohinga', 'Catfish rice-noodle soup with banana stem and crispy fritters', 9.50, 'Mains', '🍜', false],
    ['Tea Leaf Salad (Laphet Thoke)', 'Fermented tea leaves, crunchy beans, tomato and chilli', 7.50, 'Starters', '🥗', true],
    ['Shan Noodles', 'Rice noodles with chicken, pickled mustard greens and peanuts', 10.00, 'Mains', '🍝', false],
    ['Vegetable Samosas (4)', 'Crisp pastry, spiced potato and pea, tamarind dip', 5.00, 'Starters', '🥟', true],
    ['Falooda', 'Rose milk dessert drink with jelly, basil seeds and ice cream', 5.50, 'Desserts', '🍧', true],
  ],
  [
    ['Salmon Nigiri (6 pc)', 'Fresh salmon on seasoned sushi rice', 11.00, 'Sushi', '🍣', false],
    ['Tuna Maki Roll (8 pc)', 'Tuna, spring onion and spicy mayo', 9.50, 'Sushi', '🍙', false],
    ['Vegetable Gyoza (6)', 'Pan-fried dumplings with ponzu dip', 6.50, 'Starters', '🥟', true],
    ['Chicken Katsu Curry', 'Panko chicken, Japanese curry and rice', 12.50, 'Mains', '🍛', false],
    ['Miso Soup', 'Tofu, wakame and spring onion', 3.50, 'Starters', '🍲', true],
  ],
  [
    ['Margherita Pizza', 'San Marzano tomato, mozzarella and basil', 10.00, 'Pizza', '🍕', true],
    ['Diavola Pizza', 'Spicy salami, chilli honey and mozzarella', 13.00, 'Pizza', '🌶️', false],
    ['Spaghetti Carbonara', 'Guanciale, pecorino, egg yolk and black pepper', 12.00, 'Pasta', '🍝', false],
    ['Burrata & Tomato Salad', 'Creamy burrata, heritage tomatoes, basil oil', 8.50, 'Starters', '🧀', true],
    ['Tiramisu', 'Espresso-soaked ladyfingers and mascarpone', 6.00, 'Desserts', '🍰', true],
  ],
  [
    ['Chicken Tikka Masala', 'Charred chicken in creamy tomato-fenugreek sauce', 11.50, 'Curries', '🍛', false],
    ['Lamb Biryani', 'Layered basmati, saffron and raita', 13.50, 'Mains', '🍚', false],
    ['Paneer Butter Masala', 'Cottage cheese in rich tomato-butter sauce', 10.50, 'Curries', '🧀', true],
    ['Vegetable Samosas (2)', 'Spiced potato pastry with mint chutney', 4.50, 'Starters', '🥟', true],
    ['Garlic Naan', 'Tandoor-baked flatbread with garlic butter', 3.50, 'Sides', '🫓', true],
  ],
  [
    ['Classic Smash Burger', 'Double smashed patties, American cheese, pickles', 10.50, 'Burgers', '🍔', false],
    ['BBQ Bacon Burger', 'Smoked bacon, BBQ sauce and crispy onions', 12.50, 'Burgers', '🥓', false],
    ['Halloumi Burger', 'Grilled halloumi, chilli jam and rocket', 10.00, 'Burgers', '🧀', true],
    ['Loaded Fries', 'Cheese sauce, jalapeños and spring onion', 6.00, 'Sides', '🍟', true],
    ['Vanilla Milkshake', 'Thick-spun with vanilla bean ice cream', 5.00, 'Drinks', '🥤', true],
  ],
  [
    ['Rainbow Buddha Bowl', 'Quinoa, roast veg, chickpeas and tahini', 10.00, 'Bowls', '🥗', true],
    ['Grilled Salmon Bowl', 'Salmon, brown rice, edamame and miso dressing', 13.00, 'Bowls', '🐟', false],
    ['Caesar Salad', 'Romaine, parmesan, sourdough croutons (add chicken in notes)', 8.50, 'Salads', '🥙', true],
    ['Green Detox Juice', 'Apple, cucumber, kale, ginger and lime', 5.50, 'Drinks', '🧃', true],
    ['Acai Berry Bowl', 'Acai, granola, banana and berries', 8.00, 'Desserts', '🫐', true],
  ],
];

const SEED_PROMOS = [
  { code: 'WELCOME10', kind: 'percent', value: 10, description: '10% off your order' },
  { code: 'FREEDEL', kind: 'free_delivery', value: 0, description: 'Free delivery' },
];

const ORDER_STATUSES = ['pending_payment', 'placed', 'preparing', 'ready', 'on_the_way', 'delivered', 'cancelled'];
/* Allowed forward transitions (admin/rider). */
const TRANSITIONS = {
  pending_payment: ['placed', 'cancelled'],
  placed: ['preparing', 'cancelled'],
  preparing: ['ready', 'on_the_way', 'cancelled'],
  ready: ['on_the_way', 'cancelled'],
  on_the_way: ['delivered'],
  delivered: [],
  cancelled: [],
};

/* ---------------- DB pool ------------------------------------------------- */
let pool = null;
function isConfigured() {
  return typeof process.env.DATABASE_URL === 'string' && process.env.DATABASE_URL.trim() !== '';
}
function getPool() {
  if (pool) return pool;
  if (!isConfigured()) return null;
  const { Pool } = require('pg'); // lazy: module loads even without pg installed
  const connectionString = process.env.DATABASE_URL.trim();
  let ssl;
  try {
    const host = new URL(connectionString).hostname;
    if (host.endsWith('neon.tech')) ssl = { rejectUnauthorized: false };
  } catch (_) { /* let pg surface the error on first query */ }
  pool = new Pool({ connectionString, ssl, max: 3 });
  return pool;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS restaurants (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  cuisine TEXT NOT NULL DEFAULT '',
  rating NUMERIC(2,1) NOT NULL DEFAULT 4.5,
  delivery_mins INT NOT NULL DEFAULT 30,
  delivery_fee NUMERIC(6,2) NOT NULL DEFAULT 1.49,
  emoji TEXT NOT NULL DEFAULT '🍽️',
  gradient TEXT NOT NULL DEFAULT 'linear-gradient(135deg,#f97316,#dc2626)',
  description TEXT NOT NULL DEFAULT '',
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS menu_items (
  id SERIAL PRIMARY KEY,
  restaurant_id INT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(8,2) NOT NULL CHECK (price >= 0),
  category TEXT NOT NULL DEFAULT 'Mains',
  emoji TEXT NOT NULL DEFAULT '🍽️',
  is_veg BOOLEAN NOT NULL DEFAULT FALSE,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  restaurant_id INT REFERENCES restaurants(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'card',
  scheduled_for TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'placed',
  subtotal NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount NUMERIC(10,2) NOT NULL DEFAULT 0,
  delivery_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  total NUMERIC(10,2) NOT NULL DEFAULT 0,
  promo_code TEXT,
  distance_km NUMERIC(5,1) NOT NULL DEFAULT 2,
  loyalty_points INT NOT NULL DEFAULT 0,
  rider_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id INT REFERENCES menu_items(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  price NUMERIC(8,2) NOT NULL,
  qty INT NOT NULL CHECK (qty > 0)
);
CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  restaurant_id INT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  author TEXT NOT NULL DEFAULT 'Guest',
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  order_id INT REFERENCES orders(id) ON DELETE CASCADE,
  restaurant_id INT REFERENCES restaurants(id) ON DELETE CASCADE,
  sender TEXT NOT NULL DEFAULT 'customer',
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  order_id INT REFERENCES orders(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS promos (
  code TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  value NUMERIC(8,2) NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','owner')),
  restaurant_id INT REFERENCES restaurants(id) ON DELETE SET NULL,
  loyalty_points INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS email_queue (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  order_id INT REFERENCES orders(id) ON DELETE SET NULL,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'queued — no mail provider configured',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sms_queue (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  order_id INT REFERENCES orders(id) ON DELETE SET NULL,
  to_phone TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'queued — no SMS provider configured',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS area TEXT NOT NULL DEFAULT '';
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS user_id INT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'demo_paid';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_provider TEXT NOT NULL DEFAULT 'demo';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS stripe_session_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS email_status TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS points_awarded BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_email TEXT;
ALTER TABLE email_queue ADD COLUMN IF NOT EXISTS provider_id TEXT;
ALTER TABLE email_queue ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ;
ALTER TABLE email_queue ADD COLUMN IF NOT EXISTS attempts INT DEFAULT 0;
ALTER TABLE email_queue ADD COLUMN IF NOT EXISTS last_attempt_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_lat DOUBLE PRECISION;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_lng DOUBLE PRECISION;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS user_id INT REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_email_queue_created ON email_queue(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sms_queue_created ON sms_queue(created_at DESC);
CREATE TABLE IF NOT EXISTS api_logs (
  id SERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  action TEXT NOT NULL DEFAULT '',
  method TEXT NOT NULL DEFAULT 'GET',
  status INT NOT NULL DEFAULT 0,
  duration_ms INT NOT NULL DEFAULT 0,
  ip_hash TEXT,
  request_json JSONB,
  response_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_api_logs_created ON api_logs(created_at DESC);
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS allergens TEXT NOT NULL DEFAULT '';
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS calories INT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tip NUMERIC(8,2) NOT NULL DEFAULT 0;`;

/* Idempotent catalogue de-duplication (runs on every cold start inside the
   ensureSchema transaction, under an advisory lock). Two cold instances
   racing the original "seed when empty" check double-seeded the catalogue
   (12 restaurants = 6 unique x2, dishes duplicated too). Keep the lowest id
   per normalised restaurant name (and per dish name within the kept
   restaurant), re-point every foreign key at the kept row first — orders,
   reviews, chat messages, owner users, menu items, and order_items'
   menu_item_id — then delete the duplicate dishes/restaurants. Favourites
   are client-side localStorage ids only, so a favourite of a removed
   duplicate id simply stops matching. Safe to re-run: with no duplicates
   every statement is a no-op. */
const REST_MAP_CTE = `WITH rest_map AS (
  SELECT id, MIN(id) OVER (PARTITION BY lower(btrim(name))) AS keep_id FROM restaurants
)`;
const DISH_MAP_CTE = `${REST_MAP_CTE}, dish_map AS (
  SELECT m.id AS dup_id,
         MIN(m.id) OVER (PARTITION BY rm.keep_id, lower(btrim(m.name))) AS keep_id
  FROM menu_items m JOIN rest_map rm ON rm.id = m.restaurant_id
)`;
async function dedupeCatalogue(db) {
  /* Order lines pointing at a duplicate dish move to the kept dish. */
  await db.query(`${DISH_MAP_CTE}
    UPDATE order_items oi SET menu_item_id = dm.keep_id
    FROM dish_map dm WHERE oi.menu_item_id = dm.dup_id AND dm.dup_id <> dm.keep_id`);
  await db.query(`${DISH_MAP_CTE}
    DELETE FROM menu_items m USING dish_map dm
    WHERE m.id = dm.dup_id AND dm.dup_id <> dm.keep_id`);
  /* Surviving dishes of a duplicate restaurant move to the kept one. */
  await db.query(`${REST_MAP_CTE}
    UPDATE menu_items m SET restaurant_id = rm.keep_id
    FROM rest_map rm WHERE m.restaurant_id = rm.id AND rm.id <> rm.keep_id`);
  for (const table of ['orders', 'reviews', 'messages', 'users']) {
    await db.query(`${REST_MAP_CTE}
      UPDATE ${table} t SET restaurant_id = rm.keep_id
      FROM rest_map rm WHERE t.restaurant_id = rm.id AND rm.id <> rm.keep_id`);
  }
  await db.query(`${REST_MAP_CTE}
    DELETE FROM restaurants r USING rest_map rm
    WHERE r.id = rm.id AND rm.id <> rm.keep_id`);
  /* Backstops so duplicates can never be inserted again, by seed or admin. */
  await db.query(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_restaurants_name_unique ON restaurants (lower(btrim(name)))');
  await db.query(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_menu_items_restaurant_name_unique ON menu_items (restaurant_id, lower(btrim(name)))');
}

let schemaReady = null;
/* Create tables, de-duplicate the catalogue, and seed restaurants/menu/
   promos when empty. The whole pass runs in one transaction under a
   Postgres advisory lock, so concurrent cold starts serialise instead of
   double-seeding; seed inserts also use ON CONFLICT DO NOTHING against the
   unique name indexes. Memoised per function instance; a failure clears
   the memo so the next request retries. */
function ensureSchema(dbOverride) {
  if (!schemaReady) {
    schemaReady = (async () => {
      const pool = dbOverride || getPool();
      if (!pool) throw new Error('DATABASE_URL is not set');
      const db = typeof pool.connect === 'function' ? await pool.connect() : pool;
      const inTx = db !== pool;
      try {
        if (inTx) {
          await db.query('BEGIN');
          await db.query("SELECT pg_advisory_xact_lock(hashtext('linn-eats-catalogue-seed'))");
        }
        await db.query(SCHEMA_SQL);
        await dedupeCatalogue(db);
        const { rows } = await db.query('SELECT COUNT(*)::int AS n FROM restaurants');
        if (rows[0].n === 0) {
          for (let i = 0; i < SEED_RESTAURANTS.length; i++) {
            const r = SEED_RESTAURANTS[i];
            const ins = await db.query(
              `INSERT INTO restaurants (name, cuisine, rating, delivery_mins, delivery_fee, emoji, gradient, description, slug, area, lat, lng)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
               ON CONFLICT DO NOTHING RETURNING id`,
              [r.name, r.cuisine, r.rating, r.delivery_mins, r.delivery_fee, r.emoji, r.gradient, r.description, r.slug, r.area, r.lat, r.lng]);
            let restaurantId = ins.rows.length ? ins.rows[0].id : null;
            if (!restaurantId) {
              const found = await db.query(
                'SELECT id FROM restaurants WHERE lower(btrim(name)) = lower(btrim($1))', [r.name]);
              if (!found.rows.length) continue;
              restaurantId = found.rows[0].id;
            }
            for (const m of SEED_MENUS[i]) {
              await db.query(
                `INSERT INTO menu_items (restaurant_id, name, description, price, category, emoji, is_veg)
                 VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,
                [restaurantId, m[0], m[1], m[2], m[3], m[4], m[5]]);
            }
          }
        }
        for (const p of SEED_PROMOS) {
          await db.query(
            `INSERT INTO promos (code, kind, value, description) VALUES ($1,$2,$3,$4)
             ON CONFLICT (code) DO NOTHING`,
            [p.code, p.kind, p.value, p.description]);
        }
        /* Backfill location/slug on restaurants seeded before maps existed,
           then ensure one demo owner account per restaurant. */
        for (const r of SEED_RESTAURANTS) {
          await db.query(
            `UPDATE restaurants SET slug=COALESCE(slug,$2), area=CASE WHEN area='' THEN $3 ELSE area END,
               lat=COALESCE(lat,$4), lng=COALESCE(lng,$5) WHERE name=$1`,
            [r.name, r.slug, r.area, r.lat, r.lng]);
        }
        const rests = await db.query('SELECT id, name, slug FROM restaurants ORDER BY id');
        for (const r of rests.rows) {
          const slug = r.slug || slugify(r.name);
          if (!r.slug) await db.query('UPDATE restaurants SET slug=$1 WHERE id=$2', [slug, r.id]);
          const ownerEmail = `owner@${slug}.demo`;
          const existingOwner = await db.query('SELECT id FROM users WHERE email = $1', [ownerEmail]);
          if (!existingOwner.rows.length) {
            await db.query(
              `INSERT INTO users (email, password_hash, name, role, restaurant_id)
               VALUES ($1,$2,$3,'owner',$4) ON CONFLICT (email) DO NOTHING`,
              [ownerEmail, hashPassword('owner123'), `${r.name} Owner`, r.id]);
          }
        }
        if (inTx) await db.query('COMMIT');
      } catch (err) {
        if (inTx) { try { await db.query('ROLLBACK'); } catch (_) { /* keep original error */ } }
        throw err;
      } finally {
        if (inTx && typeof db.release === 'function') db.release();
      }
    })().catch((err) => { schemaReady = null; throw err; });
  }
  return schemaReady;
}

/* ---------------- Auth ---------------------------------------------------- */
function adminConfigured() {
  return typeof process.env.ADMIN_PASSWORD === 'string' && process.env.ADMIN_PASSWORD !== '';
}
/* Timing-safe-ish: compare SHA-256 digests so length never leaks via early
   exit. Fails closed when ADMIN_PASSWORD is unset. */
function checkPassword(req) {
  if (!adminConfigured()) return false;
  const given = (req && req.headers && req.headers['x-admin-password']) || '';
  if (typeof given !== 'string' || given === '') return false;
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(process.env.ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

/* Customer / owner accounts. Passwords: PBKDF2-HMAC-SHA256, random salt.
   Session tokens are random; only their SHA-256 hash is stored. */
const PBKDF2_ITERATIONS = 120000;
function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.pbkdf2Sync(String(password), salt, PBKDF2_ITERATIONS, 32, 'sha256');
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt.toString('base64')}$${hash.toString('base64')}`;
}
function verifyPassword(password, stored) {
  try {
    const [kind, iter, saltB64, hashB64] = String(stored || '').split('$');
    if (kind !== 'pbkdf2') return false;
    const expected = Buffer.from(hashB64, 'base64');
    const actual = crypto.pbkdf2Sync(String(password), Buffer.from(saltB64, 'base64'),
      Number(iter), expected.length, 'sha256');
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch (_) { return false; }
}
function newSessionToken() { return crypto.randomBytes(32).toString('base64url'); }
function hashToken(token) { return crypto.createHash('sha256').update(String(token)).digest('hex'); }
function slugify(name) {
  return String(name || 'restaurant').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'restaurant';
}
function validEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '')); }
function mapUser(u) {
  if (!u) return null;
  return {
    id: u.id, email: u.email, name: u.name, phone: u.phone, address: u.address,
    role: u.role, restaurant_id: u.restaurant_id,
    loyalty_points: Number(u.loyalty_points) || 0, created_at: u.created_at,
  };
}
async function createSession(db, userId) {
  const token = newSessionToken();
  await db.query(
    `INSERT INTO sessions (user_id, token_hash, expires_at)
     VALUES ($1,$2, now() + interval '30 days')`, [userId, hashToken(token)]);
  return token;
}
function bearerToken(req) {
  const h = (req && req.headers && req.headers.authorization) || '';
  const m = /^Bearer\s+(.+)$/i.exec(String(h));
  return m ? m[1].trim() : '';
}
async function userFromRequest(db, req) {
  const token = bearerToken(req);
  if (!token) return null;
  const { rows } = await db.query(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`, [hashToken(token)]);
  return rows[0] || null;
}

/* ---------------- Server-side API log ------------------------------------- */
/* Same redaction keys as the frontend log in app.js. Headers (admin
   password / Bearer token) are never logged at all. */
const API_LOG_TEXT_LIMIT = 4096;
function redactForLog(value, key) {
  if (key && /pass(word)?|token|secret|authorization|api[_-]?key|card|cvv|cvc|stripe|resend|session_id|checkout_?url/i.test(key)) return '[redacted]';
  if (Array.isArray(value)) return value.map((v) => redactForLog(v, ''));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = redactForLog(v, k);
    return out;
  }
  return value;
}
function truncateLogText(text) {
  const str = String(text == null ? '' : text);
  return str.length > API_LOG_TEXT_LIMIT
    ? str.slice(0, API_LOG_TEXT_LIMIT) + '…[truncated]'
    : str;
}
/* Pseudonymous client id: SHA-256 of the IP, truncated. The raw IP is
   never stored. */
function ipHash(req) {
  const headers = (req && req.headers) || {};
  const forwarded = String(headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || String(headers['x-real-ip'] || '').trim()
    || (req && req.socket && req.socket.remoteAddress) || '';
  if (!ip) return null;
  return crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
}
async function pruneApiLogs(db) {
  await db.query(`DELETE FROM api_logs WHERE created_at < now() - interval '30 days'`);
}
/* Insert one log row; ~2% of writes also prune rows older than 30 days.
   Callers fire-and-forget this and swallow errors so logging can never
   break (or delay) the actual API response. */
async function writeApiLog(db, entry) {
  const insert = () => db.query(
    `INSERT INTO api_logs (action, method, status, duration_ms, ip_hash, request_json, response_json)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)`,
    [entry.action || '', entry.method || 'GET', entry.status || 0,
     entry.duration_ms || 0, entry.ip_hash || null,
     entry.request_json == null ? null : JSON.stringify(entry.request_json),
     entry.response_json == null ? null : String(entry.response_json)]);
  try {
    await insert();
  } catch (_) {
    /* Table may not exist yet (e.g. very first request is action=status,
       which returns before ensureSchema). Create schema, retry once. */
    await ensureSchema(db);
    await insert();
  }
  if (Math.random() < 0.02) await pruneApiLogs(db);
}

/* ---------------- Pricing (mirrored in app.js) ---------------------------- */
/* Delivery fee = restaurant base fee + distance surcharge tier. */
function deliveryFeeFor(baseFee, distanceKm) {
  const d = Number(distanceKm) || 0;
  let extra = 0;
  if (d > 10) extra = 4.50;
  else if (d > 5) extra = 2.50;
  else if (d > 2) extra = 1.00;
  return round2((Number(baseFee) || 0) + extra);
}
function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
/* promo: {kind:'percent',value:10} | {kind:'free_delivery'} | null */
function applyPromo(subtotal, fee, promo) {
  let discount = 0;
  let finalFee = fee;
  if (promo && promo.kind === 'percent') discount = round2(subtotal * (Number(promo.value) || 0) / 100);
  if (promo && promo.kind === 'free_delivery') finalFee = 0;
  return { discount, delivery_fee: round2(finalFee), total: round2(subtotal - discount + finalFee) };
}

/* ---------------- HTTP helpers -------------------------------------------- */
function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    let data = '';
    req.on('data', (chunk) => { data += chunk; if (data.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch (_) { resolve(null); }
    });
    req.on('error', () => resolve(null));
  });
}
function queryParams(req) {
  try { return new URL(req.url, 'http://localhost').searchParams; }
  catch (_) { return new URLSearchParams(); }
}

/* ---------------- Validation helpers -------------------------------------- */
function str(v, max) {
  return typeof v === 'string' ? v.trim().slice(0, max || 200) : '';
}
function posInt(v) {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}
function money(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 10000 ? round2(n) : null;
}

/* ---------------- Row mappers (numeric strings -> numbers) ---------------- */
function mapRestaurant(r) {
  return {
    id: r.id, name: r.name, cuisine: r.cuisine, rating: Number(r.rating),
    delivery_mins: r.delivery_mins, delivery_fee: Number(r.delivery_fee),
    emoji: r.emoji, gradient: r.gradient, description: r.description,
    is_open: r.is_open !== false, slug: r.slug || slugify(r.name), area: r.area || '',
    lat: r.lat === null || r.lat === undefined ? null : Number(r.lat),
    lng: r.lng === null || r.lng === undefined ? null : Number(r.lng),
  };
}
function mapMenuItem(m) {
  return {
    id: m.id, restaurant_id: m.restaurant_id, name: m.name,
    description: m.description, price: Number(m.price), category: m.category,
    emoji: m.emoji, is_veg: !!m.is_veg, available: m.available !== false,
    allergens: m.allergens || '',
    calories: m.calories === null || m.calories === undefined ? null : Number(m.calories),
  };
}
/* Allergens: comma list from a fixed vocabulary, anything else dropped. */
const ALLERGENS = ['gluten', 'milk', 'egg', 'peanuts', 'tree nuts', 'soy',
  'fish', 'shellfish', 'sesame', 'mustard', 'celery', 'sulphites'];
function cleanAllergens(v) {
  const list = Array.isArray(v) ? v : String(v || '').split(',');
  return [...new Set(list.map((a) => String(a).trim().toLowerCase())
    .filter((a) => ALLERGENS.includes(a)))].join(', ');
}
function cleanCalories(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= 5000 ? n : null;
}
function mapPromo(p) {
  return { code: p.code, kind: p.kind, value: Number(p.value),
    description: p.description || '', active: p.active !== false };
}
/* Validate an admin promo upsert. Returns {promo} or {error}. */
function validatePromo(body) {
  const b = body || {};
  const code = str(b.code, 30).toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z0-9][A-Z0-9_-]{1,29}$/.test(code)) {
    return { error: 'code must be 2-30 letters/numbers (e.g. STUDENT15)' };
  }
  const kind = b.kind === 'free_delivery' ? 'free_delivery' : 'percent';
  let value = 0;
  if (kind === 'percent') {
    value = Number(b.value);
    if (!Number.isFinite(value) || value <= 0 || value > 90) {
      return { error: 'percent value must be 1-90' };
    }
    value = round2(value);
  }
  return { promo: { code, kind, value,
    description: str(b.description, 120)
      || (kind === 'percent' ? value + '% off your order' : 'Free delivery'),
    active: b.active !== false } };
}
/* Best-selling dishes from real order_items (cancelled/pending excluded). */
async function popularDishes(db, limit) {
  const n = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const { rows } = await db.query(
    `SELECT oi.menu_item_id, oi.name, MAX(oi.price)::float AS price,
            SUM(oi.qty)::int AS sold, COUNT(DISTINCT oi.order_id)::int AS orders,
            r.id AS restaurant_id, r.name AS restaurant_name,
            m.emoji, m.allergens, m.calories, m.is_veg, m.available
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     LEFT JOIN restaurants r ON r.id = o.restaurant_id
     LEFT JOIN menu_items m ON m.id = oi.menu_item_id
     WHERE o.status NOT IN ('cancelled', 'pending_payment')
     GROUP BY oi.menu_item_id, oi.name, r.id, r.name, m.emoji, m.allergens,
              m.calories, m.is_veg, m.available
     ORDER BY sold DESC, orders DESC LIMIT $1`, [n]);
  return rows.map((r) => ({ menu_item_id: r.menu_item_id, name: r.name,
    price: Number(r.price), sold: r.sold, orders: r.orders,
    restaurant_id: r.restaurant_id, restaurant_name: r.restaurant_name,
    emoji: r.emoji || '🍽️', allergens: r.allergens || '',
    calories: r.calories === null || r.calories === undefined ? null : Number(r.calories),
    is_veg: !!r.is_veg, available: r.available !== false }));
}
function mapOrder(o, items) {
  return {
    id: o.id, restaurant_id: o.restaurant_id,
    restaurant_name: o.restaurant_name || null,
    customer_name: o.customer_name, phone: o.phone, address: o.address,
    payment_method: o.payment_method, scheduled_for: o.scheduled_for,
    payment_status: o.payment_status || null,
    payment_provider: o.payment_provider || null,
    email_status: o.email_status || null,
    customer_email: o.customer_email || null,
    status: o.status, subtotal: Number(o.subtotal), discount: Number(o.discount),
    delivery_fee: Number(o.delivery_fee), total: Number(o.total),
    promo_code: o.promo_code, distance_km: Number(o.distance_km),
    loyalty_points: o.loyalty_points, rider_name: o.rider_name,
    tip: Number(o.tip) || 0,
    user_id: o.user_id || null,
    customer_lat: o.customer_lat === null || o.customer_lat === undefined ? null : Number(o.customer_lat),
    customer_lng: o.customer_lng === null || o.customer_lng === undefined ? null : Number(o.customer_lng),
    restaurant_lat: o.restaurant_lat === null || o.restaurant_lat === undefined ? null : Number(o.restaurant_lat),
    restaurant_lng: o.restaurant_lng === null || o.restaurant_lng === undefined ? null : Number(o.restaurant_lng),
    restaurant_area: o.restaurant_area || null,
    created_at: o.created_at, updated_at: o.updated_at,
    items: items || [],
  };
}

const CANNED_REPLIES = [
  'Thanks for your message! Your food is being prepared with care. 🍳',
  'Got it! We will pass that to the kitchen right away.',
  'Your rider is on the way and will be with you soon. 🛵',
  'Thank you for ordering from us — enjoy your meal! 😊',
];

/* ---------------- Stripe (test) + Resend integrations -------------------- */
/* Env-ready, no SDK: plain fetch, form-encoded Stripe API. Keys are read
   from env only and never returned, logged, or embedded in error text
   (stripSecrets scrubs them, plus any sk_/re_ shaped token, from messages). */
function integrationsStatus(env) {
  const e = env || process.env;
  const stripeKey = String(e.STRIPE_SECRET_KEY || '').trim();
  const resendKey = String(e.RESEND_API_KEY || '').trim();
  const emailFrom = String(e.EMAIL_FROM || '').trim();
  return {
    stripeConfigured: !!stripeKey,
    stripeTestMode: stripeKey.startsWith('sk_test_'),
    stripeWebhookConfigured: !!String(e.STRIPE_WEBHOOK_SECRET || '').trim(),
    resendConfigured: !!resendKey,
    emailFromConfigured: !!emailFrom,
    emailConfigured: !!(resendKey && emailFrom),
  };
}
function safeOrigin(origin) {
  try {
    const u = new URL(String(origin || ''));
    if (u.protocol === 'https:' || u.hostname === 'localhost' || u.hostname === '127.0.0.1') return u.origin;
  } catch (_) { /* fall through */ }
  return 'https://linn-eats.vercel.app';
}
function stripSecrets(text, env) {
  let out = String(text == null ? '' : text);
  for (const k of ['STRIPE_SECRET_KEY', 'RESEND_API_KEY', 'STRIPE_WEBHOOK_SECRET']) {
    const v = String(((env || process.env)[k]) || '').trim();
    if (v) out = out.split(v).join('[redacted]');
  }
  return out.replace(/sk_(test|live)_[A-Za-z0-9]+/g, '[redacted]')
    .replace(/re_[A-Za-z0-9_]+/g, '[redacted]')
    .replace(/whsec_[A-Za-z0-9]+/g, '[redacted]');
}
function escHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* Create a Stripe Checkout Session for an order (GBP, one line item for the
   order total). Unconfigured -> {configured:false, demoPayment:true} so the
   caller can fall back to demo payment. Success/cancel return to
   /?payment=success|cancel&order=<id>[&session_id={CHECKOUT_SESSION_ID}]. */
async function createStripeCheckout(opts) {
  const o = opts || {};
  const env = o.env || process.env;
  const key = String(env.STRIPE_SECRET_KEY || '').trim();
  if (!key) {
    return {
      configured: false, demoPayment: true,
      note: 'Stripe not configured (STRIPE_SECRET_KEY unset) — demo payment used. Free test mode: dashboard.stripe.com/test/apikeys',
    };
  }
  const order = o.order || {};
  const total = Number(order.total);
  if (!(total > 0)) return { configured: true, skipped: true, note: 'Nothing to pay (total £0).' };
  const origin = safeOrigin(o.origin);
  const params = new URLSearchParams();
  params.set('mode', 'payment');
  params.set('success_url', origin + '/?payment=success&order=' + encodeURIComponent(order.id)
    + '&session_id={CHECKOUT_SESSION_ID}');
  params.set('cancel_url', origin + '/?payment=cancel&order=' + encodeURIComponent(order.id));
  if (o.customerEmail) params.set('customer_email', o.customerEmail);
  params.set('client_reference_id', String(order.id));
  params.set('metadata[order_id]', String(order.id));
  params.set('payment_intent_data[metadata][order_id]', String(order.id));
  params.set('line_items[0][quantity]', '1');
  params.set('line_items[0][price_data][currency]', 'gbp');
  params.set('line_items[0][price_data][unit_amount]', String(Math.round(total * 100)));
  params.set('line_items[0][price_data][product_data][name]',
    ('Linn Eats — ' + (o.restaurantName || 'food order')).slice(0, 120));
  params.set('line_items[0][price_data][product_data][description]',
    ('Order #' + order.id + (key.startsWith('sk_test_') ? ' · Stripe TEST mode (no real money)' : '')).slice(0, 250));
  const fetchImpl = o.fetchImpl || fetch;
  const r = await fetchImpl('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(), signal: AbortSignal.timeout(15000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.url) {
    const err = new Error('Stripe checkout failed: '
      + stripSecrets((j.error && j.error.message) || ('HTTP ' + r.status), env));
    err.status = 502;
    throw err;
  }
  return { configured: true, testMode: key.startsWith('sk_test_'), sessionId: j.id, checkoutUrl: j.url };
}

/* Server-side verify of a returned Checkout Session. Caller must still check
   paid + amountTotal + currency + orderId against the stored order before
   confirming it — the browser return alone proves nothing. */
async function verifyStripeSession(sessionId, opts) {
  const o = opts || {};
  const env = o.env || process.env;
  const key = String(env.STRIPE_SECRET_KEY || '').trim();
  if (!key) return { configured: false, paid: false, note: 'Stripe not configured (STRIPE_SECRET_KEY unset).' };
  if (!/^cs_[A-Za-z0-9_]+$/.test(String(sessionId || ''))) {
    const err = new Error('Invalid Stripe session id');
    err.status = 400;
    throw err;
  }
  const fetchImpl = o.fetchImpl || fetch;
  const r = await fetchImpl('https://api.stripe.com/v1/checkout/sessions/' + encodeURIComponent(sessionId), {
    headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(15000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error('Stripe session check failed: '
      + stripSecrets((j.error && j.error.message) || ('HTTP ' + r.status), env));
    err.status = 502;
    throw err;
  }
  return {
    configured: true, testMode: key.startsWith('sk_test_'), sessionId: j.id,
    paid: j.payment_status === 'paid', paymentStatus: j.payment_status || null,
    status: j.status || null, amountTotal: j.amount_total, currency: j.currency,
    orderId: (j.metadata && j.metadata.order_id) || j.client_reference_id || null,
  };
}

function orderEmailContent(opts) {
  const o = opts || {};
  const order = o.order || {};
  const subject = 'Linn Eats order #' + order.id + ' confirmed 🎉';
  const itemLines = (order.items || []).map(
    (i) => '• ' + i.name + ' × ' + i.qty + ' — £' + (Number(i.price) * i.qty).toFixed(2));
  const lines = [
    'Hello ' + (order.customer_name || 'there') + ',',
    '',
    'Your order from ' + (o.restaurantName || order.restaurant_name || 'Linn Eats') + ' is confirmed.',
    '',
    ...itemLines,
    '',
    'Subtotal: £' + Number(order.subtotal || 0).toFixed(2),
    Number(order.discount) > 0 ? 'Discount: −£' + Number(order.discount).toFixed(2) : '',
    'Delivery fee: £' + Number(order.delivery_fee || 0).toFixed(2),
    'Total: £' + Number(order.total || 0).toFixed(2),
    order.loyalty_points ? 'Loyalty points earned: +' + order.loyalty_points : '',
    'Delivery to: ' + (order.address || ''),
    order.scheduled_for ? 'Scheduled for: ' + new Date(order.scheduled_for).toLocaleString('en-GB') : '',
    '',
    o.paymentNote || 'Demo payment — no real money was taken.',
    'Track your order in the Linn Eats app. Enjoy your meal! 😋',
  ];
  const text = lines.filter((x) => x !== '').join('\n');
  const html = '<div style="font-family:system-ui,sans-serif;line-height:1.6"><h2>'
    + escHtml(subject) + '</h2>'
    + lines.filter(Boolean).map((l) => '<p>' + escHtml(l) + '</p>').join('') + '</div>';
  return { subject, text, html };
}

/* Send one email via Resend when RESEND_API_KEY + EMAIL_FROM are set.
   Otherwise (or on provider failure) report queued — the caller stores the
   email_queue row; nothing is ever faked as sent. */
async function sendEmail(opts) {
  const o = opts || {};
  const env = o.env || process.env;
  const key = String(env.RESEND_API_KEY || '').trim();
  const from = String(env.EMAIL_FROM || '').trim();
  if (!key || !from) {
    return {
      configured: false, queued: true, sent: false,
      note: 'queued — no mail provider configured',
    };
  }
  if (!validEmail(o.to)) {
    return { configured: true, queued: true, sent: false, note: 'queued — recipient email invalid' };
  }
  try {
    const fetchImpl = o.fetchImpl || fetch;
    const r = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from, to: [o.to], subject: o.subject, html: o.html || undefined, text: o.text || undefined,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      return {
        configured: true, queued: true, sent: false,
        note: 'queued — Resend send failed: ' + stripSecrets(j.message || j.name || ('HTTP ' + r.status), env),
      };
    }
    return {
      configured: true, queued: false, sent: true, providerId: j.id || null,
      note: 'Confirmation email sent via Resend.',
    };
  } catch (e) {
    return {
      configured: true, queued: true, sent: false,
      note: 'queued — Resend unreachable: ' + stripSecrets(e.message, env),
    };
  }
}
/* Verify a Stripe webhook delivery against STRIPE_WEBHOOK_SECRET: HMAC-SHA256
   over "<t>.<rawBody>", timing-safe compare (any v1 candidate, for secret
   rotation), timestamp tolerance (default 300s, both directions). The raw
   body must be the exact bytes received — never re-serialised JSON. Returns
   {configured:false} when the secret is unset; throws 400 on any mismatch.
   The secret is never returned or logged. */
function verifyStripeWebhook(rawBody, signatureHeader, opts) {
  const o = opts || {};
  const env = o.env || process.env;
  const secret = String(env.STRIPE_WEBHOOK_SECRET || '').trim();
  if (!secret) {
    return { configured: false, ok: false, note: 'Stripe webhook not configured (STRIPE_WEBHOOK_SECRET unset).' };
  }
  const fail = (msg) => { const e = new Error(msg); e.status = 400; throw e; };
  let t = null;
  const sigs = [];
  for (const part of String(signatureHeader || '').split(',')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k === 't') t = v;
    else if (k === 'v1' && v) sigs.push(v);
  }
  if (!t || !sigs.length) fail('Invalid Stripe webhook signature header');
  const ts = Number(t);
  if (!Number.isFinite(ts)) fail('Invalid Stripe webhook timestamp');
  const tolerance = o.toleranceSec == null ? 300 : Number(o.toleranceSec);
  const now = o.nowSec == null ? Math.floor(Date.now() / 1000) : Number(o.nowSec);
  if (tolerance > 0 && Math.abs(now - ts) > tolerance) fail('Stripe webhook timestamp outside tolerance');
  const payload = Buffer.isBuffer(rawBody)
    ? Buffer.concat([Buffer.from(t + '.', 'utf8'), rawBody])
    : Buffer.from(t + '.' + String(rawBody == null ? '' : rawBody), 'utf8');
  const expected = crypto.createHmac('sha256', secret).update(payload).digest();
  const ok = sigs.some((sig) => {
    const given = Buffer.from(sig, 'hex');
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
  });
  if (!ok) fail('Stripe webhook signature verification failed');
  let event;
  try {
    event = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || ''));
  } catch (_) { fail('Invalid Stripe webhook JSON'); }
  return { configured: true, ok: true, event };
}

/* Exact request bytes for webhook signature verification (bodyParser is
   disabled on api/stripe-webhook.js). Fails closed if a platform already
   parsed the body into an object — re-serialising would break the HMAC. */
async function readRawBody(req, limit) {
  const max = limit || 1024 * 1024;
  const tooLarge = () => { const e = new Error('Body too large'); e.status = 413; return e; };
  /* Read the request stream FIRST: on Vercel, merely accessing req.body
     triggers its JSON body parser and destroys the exact signed bytes. */
  if (req && typeof req.on === 'function'
      && typeof req[Symbol.asyncIterator] === 'function' && req.readable !== false) {
    const chunks = [];
    let total = 0;
    for await (const chunk of req) {
      const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      total += b.length;
      if (total > max) throw tooLarge();
      chunks.push(b);
    }
    if (total > 0) return Buffer.concat(chunks);
    /* Empty stream: fall through — a test/mock req may carry body instead. */
  }
  if (Buffer.isBuffer(req.body)) {
    if (req.body.length > max) throw tooLarge();
    return req.body;
  }
  if (typeof req.body === 'string') {
    const b = Buffer.from(req.body, 'utf8');
    if (b.length > max) throw tooLarge();
    return b;
  }
  if (req.body && typeof req.body === 'object' && Object.keys(req.body).length) {
    const e = new Error('Raw body unavailable (body already parsed) — cannot verify webhook signature');
    e.status = 400;
    throw e;
  }
  if (!req || typeof req[Symbol.asyncIterator] !== 'function') {
    const e = new Error('Raw body unavailable — cannot verify webhook signature');
    e.status = 400;
    throw e;
  }
  return Buffer.alloc(0); /* stream existed but was empty */
}

const EMAIL_RETRY_DEFAULT = 20;
const EMAIL_RETRY_MAX = 50;
function emailRetryLimit(v) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? Math.min(EMAIL_RETRY_MAX, n) : EMAIL_RETRY_DEFAULT;
}

/* Admin retry of queued emails. Claims a capped batch (queued -> 'sending',
   stale 'sending' rows reclaimable after 10 minutes) so concurrent admins
   cannot double-send; success -> status 'sent' + provider_id/sent_at,
   failure -> back to the queued note. Mirrors the outcome onto
   orders.email_status. Unconfigured Resend is a no-op: rows untouched. */
async function retryEmailQueue(db, opts) {
  const o = opts || {};
  const env = o.env || process.env;
  const limit = emailRetryLimit(o.limit);
  if (!integrationsStatus(env).emailConfigured) {
    return {
      configured: false, attempted: 0, sent: 0, failed: 0, skipped: 0, limit, results: [],
      note: 'Email not configured (RESEND_API_KEY + EMAIL_FROM unset) — queued rows left untouched.',
    };
  }
  const claimed = (await db.query(
    `UPDATE email_queue SET status = 'sending', attempts = COALESCE(attempts, 0) + 1, last_attempt_at = now()
     WHERE id IN (SELECT id FROM email_queue
                  WHERE status LIKE 'queued%'
                     OR (status = 'sending' AND last_attempt_at < now() - interval '10 minutes')
                  ORDER BY created_at ASC, id ASC LIMIT $1)
     RETURNING *`, [limit])).rows;
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  const results = [];
  for (const row of claimed) {
    const text = row.body || '';
    if (!text) {
      skipped++;
      await db.query('UPDATE email_queue SET status = $1 WHERE id = $2',
        ['queued — no stored body; cannot resend', row.id]);
      results.push({ id: row.id, to: row.to_email, status: 'queued', note: 'skipped — no stored body' });
      continue;
    }
    const html = '<div style="font-family:system-ui,sans-serif;line-height:1.6"><p>'
      + escHtml(text).replace(/\n/g, '<br>') + '</p></div>';
    const r = await sendEmail({
      env, fetchImpl: o.fetchImpl, to: row.to_email, subject: row.subject, text, html,
    });
    if (r.sent) {
      sent++;
      await db.query(
        `UPDATE email_queue SET status = 'sent', provider_id = $1, sent_at = now() WHERE id = $2`,
        [r.providerId || null, row.id]);
      if (row.order_id) {
        await db.query("UPDATE orders SET email_status = 'sent' WHERE id = $1", [row.order_id]);
      }
      results.push({ id: row.id, to: row.to_email, status: 'sent', providerId: r.providerId || null });
    } else {
      failed++;
      await db.query('UPDATE email_queue SET status = $1 WHERE id = $2', [r.note, row.id]);
      results.push({ id: row.id, to: row.to_email, status: 'queued', note: r.note });
    }
  }
  return { configured: true, attempted: claimed.length, sent, failed, skipped, limit, results };
}

async function sendOrderEmail(opts) {
  const o = opts || {};
  const content = orderEmailContent(o);
  const result = await sendEmail({
    env: o.env, fetchImpl: o.fetchImpl, to: o.to,
    subject: content.subject, text: content.text, html: content.html,
  });
  return { ...result, subject: content.subject, text: content.text };
}


/* ===== Round-2 free features: meal planner, ETA estimate, CSV export =====
   Pure/seed-or-DB-menu logic only — no external/paid API calls. */
function seedRestaurantsWithMenu(){
  return SEED_RESTAURANTS.map((r,i)=>({...r,id:i+1,is_open:true,
    menu:(SEED_MENUS[i]||[]).map((m,j)=>({id:(i+1)*100+j+1,name:m[0],description:m[1],
      price:m[2],category:m[3],emoji:m[4],is_veg:!!m[5],available:true}))}));
}
/* Combo per restaurant within budget: one main per person (cheapest mains
   first) + best extra that still fits. Items come from DB menus when the
   caller has them, else the bundled seed menu (labelled demo). */
function mealPlan(restaurants,opts){
  opts=opts||{};
  const budget=Math.max(5,Math.min(500,Number(opts.budgetGBP)||30));
  const people=Math.max(1,Math.min(12,parseInt(opts.people,10)||2));
  const vegOnly=!!opts.vegOnly;
  const cuisine=String(opts.cuisine||'').trim().toLowerCase();
  const plans=[];
  for(const r of (restaurants||[])){
    if(cuisine&&String(r.cuisine||'').toLowerCase()!==cuisine)continue;
    const menu=(r.menu||[]).filter(m=>m.available!==false&&(!vegOnly||m.is_veg));
    const mains=menu.filter(m=>!['Drinks','Desserts','Sides','Starters'].includes(m.category))
      .sort((a,b)=>Number(a.price)-Number(b.price));
    const extras=menu.filter(m=>['Drinks','Desserts','Sides','Starters'].includes(m.category))
      .sort((a,b)=>Number(b.price)-Number(a.price));
    if(!mains.length)continue;
    const items=[];let total=0;
    for(let i=0;i<people;i++){const m=mains[i%mains.length];
      items.push({name:m.name,category:m.category,price:Number(m.price),is_veg:!!m.is_veg});total+=Number(m.price);}
    const fee=Number(r.delivery_fee)||0;
    if(total+fee>budget)continue;
    const extra=extras.find(m=>total+Number(m.price)+fee<=budget);
    if(extra){items.push({name:extra.name,category:extra.category,price:Number(extra.price),is_veg:!!extra.is_veg});total+=Number(extra.price);}
    plans.push({restaurant_id:r.id,restaurant:r.name,cuisine:r.cuisine,rating:Number(r.rating)||null,
      delivery_mins:r.delivery_mins,delivery_fee:fee,items,
      subtotal:round2(total),total_with_delivery:round2(total+fee),
      per_person:round2((total+fee)/people),within_budget:true});
  }
  plans.sort((a,b)=>(b.rating||0)-(a.rating||0)||a.total_with_delivery-b.total_with_delivery);
  return {budgetGBP:budget,people,vegOnly,cuisine:cuisine||null,plans:plans.slice(0,6),
    demo:true,note:'DEMO meal planner over current menus — prices/fees as listed; no order is placed.'};
}
function etaEstimate(opts){
  opts=opts||{};
  const distanceKm=Math.max(0.2,Math.min(30,Number(opts.distanceKm)||3));
  const itemCount=Math.max(1,Math.min(40,parseInt(opts.itemCount,10)||2));
  const peak=!!opts.peak;
  const prepMins=Math.round(8+itemCount*2+(peak?8:0));
  const travelMins=Math.round(distanceKm*4+(peak?6:2)); // ~15km/h rider + handover
  const totalMins=prepMins+travelMins;
  return {distanceKm,itemCount,peak,prepMins,travelMins,totalMins,
    windowMins:[Math.max(5,totalMins-5),totalMins+10],demo:true,
    note:'DEMO ETA estimate (prep + rider travel). Real times vary with kitchen/rider load and traffic.'};
}
function csvCell(v){const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
/* Admin CSV of orders WITHOUT customer name/phone/address/email. */
function ordersCsv(orders){
  const head=['id','created_at','status','restaurant','payment_method','payment_status','subtotal_gbp','discount_gbp','delivery_fee_gbp','total_gbp','promo_code','distance_km','tip_gbp'];
  const lines=[head.join(',')];
  for(const o of (orders||[]))lines.push([o.id,o.created_at?new Date(o.created_at).toISOString():'',o.status,
    o.restaurant_name||'',o.payment_method||'',o.payment_status||'',Number(o.subtotal)||0,Number(o.discount)||0,
    Number(o.delivery_fee)||0,Number(o.total)||0,o.promo_code||'',Number(o.distance_km)||0,Number(o.tip)||0].map(csvCell).join(','));
  return lines.join('\n')+'\n';
}

/* ===== Round-3 free features: group split, order-by window (demo, pure) ===== */
function groupSplit(opts){
  opts=opts||{};
  const people=Math.max(1,Math.min(50,parseInt(opts.people,10)||2));
  let total=Number(opts.totalGBP);
  if(!Number.isFinite(total)) total=(Number(opts.subtotalGBP)||0)+(Number(opts.deliveryFeeGBP)||0)
    +(Number(opts.tipGBP)||0)-(Number(opts.discountGBP)||0);
  total=Math.max(0,Math.min(10000,total));
  const pennies=Math.round(total*100), base=Math.floor(pennies/people), rem=pennies-base*people;
  const shares=Array.from({length:people},(_,i)=>({person:i+1,
    amountGBP:round2((base+(i<rem?1:0))/100)}));
  return {totalGBP:round2(total),people,perPersonGBP:round2(total/people),shares,
    remainderPennies:rem,demo:true,
    note:'DEMO group split — shares differ by at most 1p so they sum exactly to the total. No payment is taken.'};
}
function deliveryWindow(opts){
  opts=opts||{};
  const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(opts.desiredTime||'').trim());
  if(!m) return {error:'desiredTime must be HH:MM (24h), e.g. 19:30'};
  const eta=etaEstimate(opts), desired=Number(m[1])*60+Number(m[2]);
  const fmt=mins=>{const w=((mins%1440)+1440)%1440;
    return String(Math.floor(w/60)).padStart(2,'0')+':'+String(w%60).padStart(2,'0');};
  const orderBy=desired-eta.windowMins[1], latest=desired-eta.windowMins[0];
  return {desiredTime:fmt(desired),orderByTime:fmt(orderBy),latestOrderTime:fmt(latest),
    orderPreviousDay:orderBy<0,eta,demo:true,
    note:'DEMO order-by planner from the ETA estimate window — order by orderByTime for the safest arrival; real times vary.'};
}


/* ===== Round-4 free features: dietary search, ranking, loyalty value ===== */
function dietarySearch(restaurants, opts) {
  opts = opts || {};
  const avoid = cleanAllergens(opts.avoidAllergens || opts.avoid || '')
    .split(',').filter(Boolean);
  const maxCalories = Number(opts.maxCalories) > 0 ? Number(opts.maxCalories) : null;
  const maxPrice = Number(opts.maxPriceGBP) > 0 ? Number(opts.maxPriceGBP) : null;
  const vegOnly = opts.vegOnly === true || opts.vegOnly === 'true';
  const limit = Math.max(1, Math.min(50, parseInt(opts.limit, 10) || 20));
  const dishes = [];
  for (const r of (restaurants || [])) {
    if (r.is_open === false) continue;
    for (const m of (r.menu || [])) {
      if (m.available === false) continue;
      if (vegOnly && !m.is_veg) continue;
      if (maxPrice !== null && Number(m.price) > maxPrice) continue;
      const allergens = cleanAllergens(m.allergens || '').split(',').filter(Boolean);
      if (avoid.some((a) => allergens.includes(a))) continue;
      const calories = m.calories === null || m.calories === undefined || m.calories === ''
        ? null : Number(m.calories);
      if (maxCalories !== null && (calories === null || calories > maxCalories)) continue;
      dishes.push({ restaurant_id: r.id, restaurant: r.name, dish: m.name,
        category: m.category, price: round2(m.price), is_veg: !!m.is_veg,
        allergens, allergenInfoKnown: allergens.length > 0, calories });
    }
  }
  dishes.sort((a, b) => a.price - b.price || a.dish.localeCompare(b.dish));
  return { avoidAllergens: avoid, maxCalories, maxPriceGBP: maxPrice, vegOnly,
    count: Math.min(dishes.length, limit), dishes: dishes.slice(0, limit), demo: true,
    note: 'DEMO dietary filter over listed menu data. Allergen/calorie data may be missing (allergenInfoKnown:false) — always check with the restaurant before ordering.' };
}
function restaurantRanking(restaurants, opts) {
  opts = opts || {};
  const limit = Math.max(1, Math.min(50, parseInt(opts.limit, 10) || 10));
  const openOnly = opts.openOnly !== false && opts.openOnly !== 'false';
  const ranked = (restaurants || [])
    .filter((r) => !openOnly || r.is_open !== false)
    .map((r) => {
      const rating = Number(r.rating) || 0;
      const mins = Number(r.delivery_mins) || 45;
      const fee = Number(r.delivery_fee) || 0;
      const vegDishes = (r.menu || []).filter((m) => m.is_veg && m.available !== false).length;
      const score = Math.round((rating * 14
        + Math.max(0, 20 - Math.max(0, mins - 15) * 0.5)
        + Math.max(0, 10 - fee * 3)
        + Math.min(5, vegDishes)) * 10) / 10;
      return { restaurant_id: r.id, restaurant: r.name, cuisine: r.cuisine,
        rating, delivery_mins: mins, delivery_fee: round2(fee),
        vegDishes, is_open: r.is_open !== false, score };
    })
    .sort((a, b) => b.score - a.score || b.rating - a.rating)
    .slice(0, limit)
    .map((r, i) => ({ rank: i + 1, ...r }));
  return { ranked, demo: true,
    note: 'DEMO ranking score = rating, delivery speed, fee and veg choice. Not a review or endorsement.' };
}
function loyaltyValue(opts) {
  opts = opts || {};
  const points = Math.max(0, Math.min(1000000, Math.floor(Number(opts.points) || 0)));
  const tiers = [
    { points: 100, rewardGBP: 1, label: '£1 off (demo)' },
    { points: 250, rewardGBP: 3, label: '£3 off (demo)' },
    { points: 500, rewardGBP: 7, label: '£7 off (demo)' },
    { points: 1000, rewardGBP: 15, label: '£15 off (demo)' },
  ].map((t) => ({ ...t, affordable: points >= t.points,
    pointsNeeded: Math.max(0, t.points - points) }));
  const best = tiers.filter((t) => t.affordable).pop() || null;
  const next = tiers.find((t) => !t.affordable) || null;
  return { points, earnRate: '1 point per £1 spent', tiers,
    bestRewardNow: best, nextTier: next, demo: true,
    note: 'DEMO loyalty value only — no real money, points are not redeemed by this tool.' };
}

module.exports = {
  SEED_RESTAURANTS, SEED_MENUS, SEED_PROMOS, ORDER_STATUSES, TRANSITIONS,
  CANNED_REPLIES, isConfigured, getPool, ensureSchema, dedupeCatalogue,
  adminConfigured, checkPassword, hashPassword, verifyPassword, newSessionToken,
  hashToken, slugify, validEmail, mapUser, createSession, bearerToken, userFromRequest,
  redactForLog, truncateLogText, ipHash, pruneApiLogs, writeApiLog,
  deliveryFeeFor, applyPromo, round2,
  sendJson, readBody, queryParams, str, posInt, money,
  mapRestaurant, mapMenuItem, mapOrder,
  ALLERGENS, cleanAllergens, cleanCalories, mapPromo, validatePromo, popularDishes,
  integrationsStatus, safeOrigin, stripSecrets, escHtml,
  createStripeCheckout, verifyStripeSession, verifyStripeWebhook, readRawBody,
  orderEmailContent, sendEmail, sendOrderEmail, retryEmailQueue, emailRetryLimit,
  seedRestaurantsWithMenu, mealPlan, etaEstimate, ordersCsv, groupSplit, deliveryWindow,
  dietarySearch, restaurantRanking, loyaltyValue,
};
