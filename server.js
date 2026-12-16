import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

try {
  process.loadEnvFile?.();
} catch {
  // .env optional in production (Vercel injects env vars directly)
}
import express from 'express';
import cors from 'cors';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { BRAND_INFO, SEED_MENU, SEED_ORDERS, SEED_TABLES, TABLE_ZONES } from './src/data/seedData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATABASE_URL =
  process.env.FIREBASE_DATABASE_URL || 'https://hmmm-9ec32-default-rtdb.firebaseio.com';

let credSource = 'MISSING';
function loadServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    credSource = 'FIREBASE_SERVICE_ACCOUNT_JSON';
    return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  }
  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    credSource = 'FIREBASE_PROJECT_ID+CLIENT_EMAIL+PRIVATE_KEY';
    return {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    };
  }
  const candidates = [
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH,
    path.join(__dirname, 'serviceAccountKey.json'),
    path.join(__dirname, 'server', 'serviceAccountKey.json'),
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) {
      credSource = path.basename(p);
      return JSON.parse(fs.readFileSync(p, 'utf8'));
    }
  }
  return null;
}

const serviceAccount = loadServiceAccount();
if (serviceAccount && getApps().length === 0) {
  initializeApp({
    credential: cert(serviceAccount),
    databaseURL: DATABASE_URL,
  });
  console.log(`[BOOT] Firebase Admin READY | creds=${credSource} | env=${process.env.VERCEL ? 'vercel' : 'local'}`);
} else if (!serviceAccount) {
  console.error(`[BOOT] Firebase Admin NOT READY | creds=MISSING | set FIREBASE_SERVICE_ACCOUNT_JSON`);
}

const AUTH_SECRET =
  process.env.AUTH_SECRET ||
  crypto
    .createHash('sha256')
    .update(serviceAccount?.private_key || serviceAccount?.privateKey || 'rudra-inn-dev-fallback')
    .digest('hex');

function getDb() {
  if (getApps().length === 0) {
    throw new Error('Database unavailable');
  }
  return getDatabase();
}

function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (v !== undefined) out[k] = clean(v);
    }
    return out;
  }
  return value;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password, storedHash, legacyPlain) {
  if (typeof storedHash === 'string' && storedHash.startsWith('scrypt:')) {
    const [, salt, hex] = storedHash.split(':');
    if (!salt || !hex) return false;
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  }
  if (typeof legacyPlain === 'string') {
    const a = Buffer.from(String(password));
    const b = Buffer.from(legacyPlain);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  return false;
}

function signToken(user) {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeUser(u) {
  return {
    id: u.id,
    username: u.username,
    name: u.name,
    role: u.role,
    active: Boolean(u.active),
    isDefault: Boolean(u.isDefault),
  };
}

function sanitizeStateForGuest(state) {
  if (!state || typeof state !== 'object') return state;
  return {
    ...state,
    orders: Array.isArray(state.orders)
      ? state.orders.map((o) => ({
          ...o,
          customerPhone: undefined,
        }))
      : [],
  };
}

function getDefaultUsersSeed() {
  return [
    {
      id: 'usr-kitchen-1',
      username: 'kitchen',
      passwordHash: hashPassword(process.env.SEED_KITCHEN_PASSWORD || 'kitchen123'),
      name: 'Chef Ramesh',
      role: 'kitchen',
      active: true,
      isDefault: true,
    },
    {
      id: 'usr-admin-1',
      username: 'admin',
      passwordHash: hashPassword(process.env.SEED_ADMIN_PASSWORD || 'admin123'),
      name: 'Priya Sharma',
      role: 'admin',
      active: true,
      isDefault: true,
    },
    {
      id: 'usr-super-1',
      username: 'superadmin',
      passwordHash: hashPassword(process.env.SEED_SUPERADMIN_PASSWORD || 'super123'),
      name: 'Vikram Singh',
      role: 'super_admin',
      active: true,
      isDefault: true,
    },
  ];
}

let seededOnce = false;
async function ensureSeeded() {
  if (seededOnce) return;
  const db = getDb();
  const stateRef = db.ref('oms/state');
  const usersRef = db.ref('oms/users');
  const [stateSnap, usersSnap] = await Promise.all([
    stateRef.once('value'),
    usersRef.once('value'),
  ]);

  if (!stateSnap.exists()) {
    await stateRef.set(
      clean({
        tables: SEED_TABLES,
        tableZones: TABLE_ZONES,
        menu: SEED_MENU,
        orders: SEED_ORDERS,
        version: 1,
      })
    );
  }

  if (!usersSnap.exists()) {
    await usersRef.set(clean(getDefaultUsersSeed()));
  } else {
    // Migrate any legacy plaintext password entries to scrypt hashes
    const existing = usersSnap.val();
    if (Array.isArray(existing) && existing.some((u) => u.password && !u.passwordHash)) {
      const migrated = existing.map((u) => {
        if (u.passwordHash) {
          const { password: _p, ...rest } = u;
          return rest;
        }
        const { password, ...rest } = u;
        return { ...rest, passwordHash: hashPassword(password || 'changeme123') };
      });
      await usersRef.set(clean(migrated));
    }
  }
  seededOnce = true;
}

function createRateLimiter(windowMs, maxRequests) {
  const hits = new Map();
  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = hits.get(ip);
    if (!entry || now > entry.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please slow down.' });
    }
    return next();
  };
}

function extractBearer(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

function requireAuth(allowedRoles) {
  return async (req, res, next) => {
    const token = extractBearer(req);
    const claims = verifyToken(token);
    if (!claims) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (allowedRoles && !allowedRoles.includes(claims.role)) {
      return res.status(403).json({ error: 'Forbidden for your role.' });
    }
    req.authUser = claims;
    return next();
  };
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    const tag = res.statusCode >= 500 ? 'ERR' : res.statusCode >= 400 ? 'WARN' : 'OK';
    const note = res.locals.logNote ? ` | ${res.locals.logNote}` : '';
    console.log(`[API:${tag}] ${req.method} ${req.originalUrl || req.url} -> ${res.statusCode} (${ms}ms)${note}`);
  });
  next();
});

app.use(express.json({ limit: '2mb' }));
app.use('/api', createRateLimiter(60_000, 180));

const loginLimiter = createRateLimiter(5 * 60_000, 20);

// SSE clients for local real-time updates (never broadcasts user credentials)
const sseClients = new Set();

if (!process.env.VERCEL && getApps().length > 0) {
  getDb()
    .ref('oms/state')
    .on('value', (snap) => {
      const stateVal = snap.val();
      for (const client of sseClients) {
        const data = client.isStaff ? stateVal : sanitizeStateForGuest(stateVal);
        client.res.write(`data: ${JSON.stringify({ state: data })}\n\n`);
      }
    });
}

app.get('/api/health', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    await getDb().ref('oms/state/version').once('value');
    res.locals.logNote = 'rtdb=CONNECTED';
    return res.json({ ok: true, status: 'connected' });
  } catch (err) {
    res.locals.logNote = `rtdb=DISCONNECTED (${err?.message || 'error'})`;
    return res.status(503).json({ ok: false, status: 'disconnected' });
  }
});

app.post('/api/auth/login', loginLimiter, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    await ensureSeeded();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!username || !password) {
      res.locals.logNote = 'login=missing_fields';
      return res.status(400).json({ error: 'Username and password are required.' });
    }
    const snap = await getDb().ref('oms/users').once('value');
    const users = Array.isArray(snap.val()) ? snap.val() : [];
    const user = users.find((u) => String(u.username || '').toLowerCase() === username);
    if (!user || !verifyPassword(password, user.passwordHash, user.password)) {
      res.locals.logNote = `login=FAILED user=${username}`;
      return res.status(401).json({ error: 'Invalid username or password.' });
    }
    if (!user.active) {
      res.locals.logNote = `login=DISABLED user=${username}`;
      return res.status(403).json({ error: 'This profile is disabled. Contact Super Admin.' });
    }
    const token = signToken(user);
    res.locals.logNote = `login=SUCCESS user=${user.username} role=${user.role}`;
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    res.locals.logNote = `login=ERROR (${err.message})`;
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/me', requireAuth(), async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const snap = await getDb().ref('oms/users').once('value');
    const users = Array.isArray(snap.val()) ? snap.val() : [];
    const user = users.find((u) => u.id === req.authUser.sub && u.active);
    if (!user) return res.status(401).json({ error: 'Session expired.' });
    return res.json({ user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/oms/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const claims = verifyToken(req.query?.token ? String(req.query.token) : null);
  const client = { res, isStaff: Boolean(claims) };
  sseClients.add(client);
  try {
    await ensureSeeded();
    const snap = await getDb().ref('oms/state').once('value');
    const stateVal = snap.val();
    const data = client.isStaff ? stateVal : sanitizeStateForGuest(stateVal);
    res.write(`data: ${JSON.stringify({ state: data })}\n\n`);
  } catch {
    // ignore
  }

  req.on('close', () => {
    sseClients.delete(client);
  });
});

app.get('/api/oms/state', requireAuth(['kitchen', 'admin', 'super_admin']), async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    await ensureSeeded();
    const snap = await getDb().ref('oms/state').once('value');
    const state = snap.val() || {};
    return res.json({
      tables: Array.isArray(state.tables) ? state.tables : [],
      tableZones: Array.isArray(state.tableZones) && state.tableZones.length > 0 ? state.tableZones : TABLE_ZONES,
      menu: Array.isArray(state.menu) ? state.menu : [],
      orders: Array.isArray(state.orders) ? state.orders : [],
      version: state.version || 1,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Scoped public menu & table catalog (zero orders, zero customer PII)
app.get('/api/public/menu', async (_req, res) => {
  try {
    await ensureSeeded();
    const snap = await getDb().ref('oms/state').once('value');
    const state = snap.val() || {};
    return res.json({
      tables: Array.isArray(state.tables) ? state.tables : [],
      tableZones: Array.isArray(state.tableZones) ? state.tableZones : TABLE_ZONES,
      menu: Array.isArray(state.menu) ? state.menu : [],
      orders: [],
      version: state.version || 1,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Scoped public active orders for a single table (no phone numbers, no other tables)
app.get('/api/public/table-orders', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const tableCode = String(req.query?.table || '').trim();
    if (!tableCode) return res.json({ orders: [] });
    await ensureSeeded();
    const snap = await getDb().ref('oms/state/orders').once('value');
    const orders = Array.isArray(snap.val()) ? snap.val() : [];
    const scoped = orders
      .filter((o) => o.tableCode === tableCode && !o.settled)
      .map(({ customerPhone: _p, ...rest }) => rest);
    return res.json({ orders: scoped });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Public guest order endpoint — server validates table & computes authoritative prices from menu
app.post('/api/oms/orders', async (req, res) => {
  try {
    await ensureSeeded();
    const tableCode = String(req.body?.tableCode || '').trim();
    const customerName = String(req.body?.customerName || '').trim().slice(0, 80);
    const customerPhone = String(req.body?.customerPhone || '').trim().slice(0, 20);
    const guestNote = String(req.body?.guestNote || '').trim().slice(0, 200);
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!tableCode || rawItems.length === 0) {
      return res.status(400).json({ error: 'Valid table and at least one item required.' });
    }
    if (!customerName || customerPhone.replace(/\D/g, '').length < 10) {
      return res.status(400).json({ error: 'Valid guest name and 10-digit mobile number required.' });
    }

    const stateRef = getDb().ref('oms/state');
    const snap = await stateRef.once('value');
    const state = snap.val();
    if (!state || !Array.isArray(state.tables) || !Array.isArray(state.menu)) {
      return res.status(500).json({ error: 'Store not initialized.' });
    }

    const tableExists = state.tables.some((t) => t.code === tableCode);
    if (!tableExists) {
      return res.status(400).json({ error: 'Invalid table code.' });
    }

    const menuMap = new Map(state.menu.map((m) => [m.id, m]));
    const now = Date.now();
    const verifiedItems = [];

    for (let idx = 0; idx < rawItems.length; idx++) {
      const ri = rawItems[idx];
      const menuItem = menuMap.get(ri?.menuItemId);
      if (!menuItem || !menuItem.available) {
        return res.status(400).json({ error: `Item unavailable: ${ri?.name || ri?.menuItemId}` });
      }
      const qty = Math.max(1, Math.min(50, Math.floor(Number(ri.quantity) || 1)));
      let unitPrice = Number(menuItem.price);
      let variantLabel;
      if (ri.variantLabel && Array.isArray(menuItem.variants)) {
        const v = menuItem.variants.find((x) => x.label === ri.variantLabel);
        if (v) {
          unitPrice = Number(v.price);
          variantLabel = v.label;
        }
      }
      verifiedItems.push({
        id: `oi-${now}-${idx}`,
        menuItemId: menuItem.id,
        name: menuItem.name,
        variantLabel,
        unitPrice,
        quantity: qty,
        notes: String(ri.notes || '').trim().slice(0, 120),
        prepped: false,
      });
    }

    const subtotal = verifiedItems.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
    const gstAmount = Math.round(subtotal * BRAND_INFO.gstRate);
    const total = subtotal + gstAmount;
    const orderNum = 1042 + Math.floor(Math.random() * 8900);

    const newOrder = {
      id: `ORD-${orderNum}`,
      tableCode,
      status: 'placed',
      createdAt: now,
      updatedAt: now,
      customerName,
      customerPhone,
      guestNote: guestNote || undefined,
      subtotal,
      gstAmount,
      total,
      items: verifiedItems,
    };

    const nextOrders = [newOrder, ...(Array.isArray(state.orders) ? state.orders : [])];
    const nextTables = state.tables.map((t) =>
      t.code === tableCode ? { ...t, status: 'ordering', updatedAt: now } : t
    );

    await stateRef.set(
      clean({
        ...state,
        orders: nextOrders,
        tables: nextTables,
        version: (state.version || 1) + 1,
      })
    );

    return res.status(201).json({ ok: true, order: newOrder });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Public guest bill request endpoint
app.post('/api/oms/bill-request', async (req, res) => {
  try {
    await ensureSeeded();
    const tableCode = String(req.body?.tableCode || '').trim();
    if (!tableCode) return res.status(400).json({ error: 'Table code required.' });
    const stateRef = getDb().ref('oms/state');
    const snap = await stateRef.once('value');
    const state = snap.val();
    if (!state || !Array.isArray(state.tables)) return res.status(500).json({ error: 'Store unavailable.' });
    const now = Date.now();
    const nextTables = state.tables.map((t) =>
      t.code === tableCode ? { ...t, status: 'bill-requested', updatedAt: now } : t
    );
    await stateRef.set(
      clean({ ...state, tables: nextTables, version: (state.version || 1) + 1 })
    );
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Staff-only full state mutation
app.put('/api/oms/state', requireAuth(['kitchen', 'admin', 'super_admin']), async (req, res) => {
  try {
    const body = req.body;
    if (!body || !Array.isArray(body.tables) || !Array.isArray(body.menu)) {
      return res.status(400).json({ error: 'Invalid state payload.' });
    }
    await getDb().ref('oms/state').set(clean(body));
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Super-admin-only user management (never exposes password hashes)
app.get('/api/oms/users', requireAuth(['super_admin']), async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    await ensureSeeded();
    const snap = await getDb().ref('oms/users').once('value');
    const users = Array.isArray(snap.val()) ? snap.val() : [];
    return res.json(users.map(sanitizeUser));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/oms/users', requireAuth(['super_admin']), async (req, res) => {
  try {
    await ensureSeeded();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const name = String(req.body?.name || '').trim();
    const role = ['kitchen', 'admin', 'super_admin'].includes(req.body?.role)
      ? req.body.role
      : 'kitchen';
    if (!username || !password || !name) {
      return res.status(400).json({ error: 'Name, username, and password are required.' });
    }
    const usersRef = getDb().ref('oms/users');
    const snap = await usersRef.once('value');
    const users = Array.isArray(snap.val()) ? snap.val() : [];
    if (users.some((u) => String(u.username || '').toLowerCase() === username)) {
      return res.status(409).json({ error: `Username "${username}" already exists.` });
    }
    const newUser = {
      id: `usr-${Date.now()}`,
      username,
      passwordHash: hashPassword(password),
      name,
      role,
      active: true,
      isDefault: false,
    };
    await usersRef.set(clean([...users, newUser]));
    return res.status(201).json({ ok: true, user: sanitizeUser(newUser) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.patch('/api/oms/users/:id', requireAuth(['super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const usersRef = getDb().ref('oms/users');
    const snap = await usersRef.once('value');
    const users = Array.isArray(snap.val()) ? snap.val() : [];
    const target = users.find((u) => u.id === id);
    if (!target) return res.status(404).json({ error: 'User not found.' });

    const nextUsername = req.body?.username
      ? String(req.body.username).trim().toLowerCase()
      : target.username;
    if (!nextUsername) {
      return res.status(400).json({ error: 'Username cannot be empty.' });
    }
    if (
      nextUsername !== target.username &&
      users.some((u) => u.id !== id && String(u.username || '').toLowerCase() === nextUsername)
    ) {
      return res.status(409).json({ error: `Username "${nextUsername}" already exists.` });
    }

    const nextRole = req.body?.role ?? target.role;
    const nextActive = req.body?.active ?? target.active;
    const otherActiveSupers = users.filter(
      (u) => u.role === 'super_admin' && u.active && u.id !== id
    );
    if (target.role === 'super_admin' && otherActiveSupers.length === 0 && (nextRole !== 'super_admin' || !nextActive)) {
      return res.status(400).json({ error: 'At least one active Super Admin is required.' });
    }

    const updated = users.map((u) => {
      if (u.id !== id) return u;
      const patch = {
        ...u,
        username: nextUsername,
        role: ['kitchen', 'admin', 'super_admin'].includes(nextRole) ? nextRole : u.role,
        active: Boolean(nextActive),
      };
      if (req.body?.name) patch.name = String(req.body.name).trim();
      if (req.body?.password) patch.passwordHash = hashPassword(String(req.body.password));
      return patch;
    });
    await usersRef.set(clean(updated));
    return res.json({ ok: true, users: updated.map(sanitizeUser) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.delete('/api/oms/users/:id', requireAuth(['super_admin']), async (req, res) => {
  try {
    const { id } = req.params;
    if (id === req.authUser.sub) {
      return res.status(400).json({ error: 'You cannot delete the currently signed-in profile.' });
    }
    const usersRef = getDb().ref('oms/users');
    const snap = await usersRef.once('value');
    const users = Array.isArray(snap.val()) ? snap.val() : [];
    const target = users.find((u) => u.id === id);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    if (target.role === 'super_admin') {
      const otherSupers = users.filter((u) => u.role === 'super_admin' && u.id !== id);
      if (otherSupers.length === 0) {
        return res.status(400).json({ error: 'Cannot delete the last Super Admin.' });
      }
    }
    const next = users.filter((u) => u.id !== id);
    await usersRef.set(clean(next));
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

const imageCache = new Map();

app.post('/api/dishes/:id', requireAuth(['admin', 'super_admin']), async (req, res) => {
  try {
    const id = String(req.params.id || '').replace(/\.jpg$/i, '').trim();
    if (!/^[a-z0-9_-]{1,32}$/i.test(id)) {
      return res.status(400).json({ error: 'Invalid dish image id.' });
    }
    const raw = String(req.body?.imageBase64 || '').replace(/^data:image\/[a-z+]+;base64,/i, '').trim();
    if (!raw) {
      return res.status(400).json({ error: 'Image data is required.' });
    }
    const buf = Buffer.from(raw, 'base64');
    if (buf.length < 100 || buf.length > 600 * 1024) {
      return res.status(400).json({ error: 'Image must be under 600 KB.' });
    }
    await getDb().ref(`oms/images/${id}`).set(raw);
    imageCache.set(id, buf);
    res.locals.logNote = `dishImage=UPDATED id=${id} bytes=${buf.length}`;
    return res.json({ ok: true, id });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/dishes/:file', async (req, res) => {
  try {
    const id = String(req.params.file || '').replace(/\.jpg$/i, '').trim();
    if (!/^[a-z0-9_-]{1,32}$/i.test(id)) {
      return res.status(400).send('Invalid dish image id');
    }

    let buf = imageCache.get(id);
    if (!buf) {
      const snap = await getDb().ref(`oms/images/${id}`).once('value');
      const b64 = snap.val();
      if (!b64 || typeof b64 !== 'string') {
        return res.status(404).send('Image not found');
      }
      buf = Buffer.from(b64, 'base64');
      imageCache.set(id, buf);
    }

    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    return res.send(buf);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

if (!process.env.VERCEL) {
  const PORT = Number(process.env.PORT || 4000);
  if (getApps().length === 0) {
    console.error(
      '[firebase-admin] Missing credentials. Set FIREBASE_SERVICE_ACCOUNT_JSON or provide serviceAccountKey.json.'
    );
    process.exit(1);
  }
  ensureSeeded()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`[firebase-admin] Connected to ${DATABASE_URL}`);
        console.log(`[firebase-admin] API listening on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('[firebase-admin] Startup error:', err);
      process.exit(1);
    });
}

export default app;
