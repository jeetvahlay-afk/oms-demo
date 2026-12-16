import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { SEED_MENU, SEED_ORDERS, SEED_TABLES, TABLE_ZONES } from './src/data/seedData.js';
import { SEED_USERS } from './src/auth/authConfig.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATABASE_URL =
  process.env.FIREBASE_DATABASE_URL || 'https://hmmm-9ec32-default-rtdb.firebaseio.com';

function loadServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  }
  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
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
}

function getDb() {
  if (getApps().length === 0) {
    throw new Error(
      'Firebase Admin not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON or provide serviceAccountKey.json.'
    );
  }
  return getDatabase();
}

function clean(obj) {
  return JSON.parse(JSON.stringify(obj));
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
    console.log('[firebase-admin] Seeded oms/state to RTDB.');
  }

  if (!usersSnap.exists()) {
    await usersRef.set(clean(SEED_USERS));
    console.log('[firebase-admin] Seeded oms/users to RTDB.');
  }
  seededOnce = true;
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '4mb' }));

// SSE clients for local real-time updates
const sseClients = new Set();

if (!process.env.VERCEL && getApps().length > 0) {
  getDb()
    .ref('oms')
    .on('value', (snap) => {
      const payload = JSON.stringify(snap.val() || {});
      for (const res of sseClients) {
        res.write(`data: ${payload}\n\n`);
      }
    });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: getApps().length > 0,
    databaseURL: DATABASE_URL,
    connected: getApps().length > 0,
  });
});

app.get('/api/oms/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseClients.add(res);
  try {
    await ensureSeeded();
    const snap = await getDb().ref('oms').once('value');
    res.write(`data: ${JSON.stringify(snap.val() || {})}\n\n`);
  } catch {
    // ignore
  }

  req.on('close', () => {
    sseClients.delete(res);
  });
});

app.get('/api/oms/state', async (_req, res) => {
  try {
    await ensureSeeded();
    const snap = await getDb().ref('oms/state').once('value');
    res.json(snap.val());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/oms/state', async (req, res) => {
  try {
    await getDb().ref('oms/state').set(clean(req.body));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/oms/users', async (_req, res) => {
  try {
    await ensureSeeded();
    const snap = await getDb().ref('oms/users').once('value');
    res.json(snap.val());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/oms/users', async (req, res) => {
  try {
    await getDb().ref('oms/users').set(clean(req.body));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

if (!process.env.VERCEL) {
  const PORT = Number(process.env.PORT || 4000);
  if (getApps().length === 0) {
    console.error(
      '[firebase-admin] Missing credentials. Set FIREBASE_SERVICE_ACCOUNT_JSON or provide server/serviceAccountKey.json.'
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
