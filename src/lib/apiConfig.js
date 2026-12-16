const rawBase = String(import.meta.env.VITE_API_BASE_URL || '').trim();
let resolvedBase = '';

if (rawBase && /^https?:\/\//i.test(rawBase)) {
  try {
    resolvedBase = new URL(rawBase).origin;
  } catch {
    resolvedBase = '';
  }
}

export const API_BASE_URL = resolvedBase;

export function apiUrl(path) {
  return `${API_BASE_URL}${path}`;
}
