import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { SEED_MENU, SEED_ORDERS, SEED_TABLES } from '../src/data/seedData.js';
import { SEED_USERS } from '../src/auth/authConfig.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATABASE_URL =
  process.env.FIREBASE_DATABASE_URL || 'https://hmmm-9ec32-default-rtdb.firebaseio.com';
const KEY_PATH =
  process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
  path.join(__dirname, 'serviceAccountKey.json');

if (!fs.existsSync(KEY_PATH)) {
  console.error(`[firebase-admin] Missing serviceAccountKey.json at ${KEY_PATH}`);
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(KEY_PATH, 'utf8'));

if (getApps().length === 0) {
  initializeApp({
    credential: cert(serviceAccount),
    databaseURL: DATABASE_URL,
  });
}

const db = getDatabase();
const stateRef = db.ref('oms/state');
const usersRef = db.ref('oms/users');

function clean(obj) {
  return JSON.parse(JSON.stringify(obj));
}

async function seedIfEmpty() {
  const [stateSnap, usersSnap] = await Promise.all([
    stateRef.once('value'),
    usersRef.once('value'),
  ]);

  if (!stateSnap.exists()) {
    await stateRef.set(
      clean({
        tables: SEED_TABLES,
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
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '4mb' }));

// SSE clients for real-time updates
const sseClients = new Set();

db.ref('oms').on('value', (snap) => {
  const payload = JSON.stringify(snap.val() || {});
  for (const res of sseClients) {
    res.write(`data: ${payload}\n\n`);
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, databaseURL: DATABASE_URL, connected: true });
});

app.get('/api/oms/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseClients.add(res);
  try {
    const snap = await db.ref('oms').once('value');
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
    const snap = await stateRef.once('value');
    res.json(snap.val());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/oms/state', async (req, res) => {
  try {
    await stateRef.set(clean(req.body));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/oms/users', async (_req, res) => {
  try {
    const snap = await usersRef.once('value');
    res.json(snap.val());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/oms/users', async (req, res) => {
  try {
    await usersRef.set(clean(req.body));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = Number(process.env.PORT || 4000);

seedIfEmpty()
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
