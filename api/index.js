import app from '../server.js';

export default function handler(req, res) {
  const urlObj = new URL(req.url, 'http://localhost');
  const p = urlObj.searchParams.get('__path');
  if (p !== null) {
    urlObj.searchParams.delete('__path');
    const qs = urlObj.searchParams.toString();
    req.url = `/api/${p}${qs ? `?${qs}` : ''}`;
  }
  return app(req, res);
}
