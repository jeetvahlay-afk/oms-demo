import { initializeApp, getApps } from 'firebase/app';
import { getDatabase } from 'firebase/database';

const DEFAULT_DATABASE_URL = 'https://hmmm-9ec32-default-rtdb.firebaseio.com';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'hmmm-9ec32.firebaseapp.com',
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || DEFAULT_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'hmmm-9ec32',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || undefined,
};

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

export const rtdb = getDatabase(app);
export const RTDB_URL = firebaseConfig.databaseURL;
