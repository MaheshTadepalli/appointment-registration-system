import { createServer } from 'node:http';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';

const root = fileURLToPath(new URL('.', import.meta.url));
const publicDir = join(root, 'public');
const dataDir = join(root, 'data');
const dataFile = join(dataDir, 'appointments.json');
const port = Number(process.env.PORT || 3000);
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml' };
let writeQueue = Promise.resolve();
let currentId = null;

await mkdir(dataDir, { recursive: true });
try { await readFile(dataFile); } catch { await writeFile(dataFile, '[]\n'); }
currentId = (await readAppointments()).findLast((item) => item.status === 'Called')?.id || null;

async function readAppointments() {
  try { const rows = JSON.parse(await readFile(dataFile, 'utf8')); return Array.isArray(rows) ? rows : []; }
  catch { return []; }
}
function saveAppointments(rows) {
  writeQueue = writeQueue.then(async () => {
    const tmp = `${dataFile}.tmp`;
    await writeFile(tmp, `${JSON.stringify(rows, null, 2)}\n`);
    await rename(tmp, dataFile);
  });
  return writeQueue;
}
function send(res, status, data) {
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' });
  res.end(JSON.stringify(data));
}
async function body(req) {
  let raw = ''; for await (const chunk of req) raw += chunk;
  try { return JSON.parse(raw || '{}'); } catch { return null; }
}
const httpServer = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) {
    if (req.method === 'GET' && url.pathname === '/api/appointments') return send(res, 200, await readAppointments());
    if (req.method === 'GET' && url.pathname === '/api/current') {
      const rows = await readAppointments();
      return send(res, 200, rows.find((x) => x.id === currentId) || null);
    }
    if (req.method === 'POST' && url.pathname === '/api/appointments') {
      const input = await body(req);
      if (!input || typeof input.name !== 'string' || typeof input.mobile !== 'string') return send(res, 400, { error:'Please provide a valid name and mobile number.' });
      const name = input.name.trim().replace(/\s+/g, ' ');
      const mobile = input.mobile.trim();
      if (name.length < 2 || name.length > 70 || !/^\+?[\d\s()-]{8,18}$/.test(mobile)) return send(res, 400, { error:'Enter a name (2–70 characters) and a valid mobile number.' });
      const rows = await readAppointments();
      const today = new Date().toISOString().slice(0, 10);
      const count = rows.filter((x) => x.createdAt?.slice(0,10) === today).length + 1;
      const appointment = { id:randomUUID(), number:`A-${today.replaceAll('-','')}-${String(count).padStart(3,'0')}`, name, mobile, status:'Waiting', createdAt:new Date().toISOString() };
      rows.push(appointment); await saveAppointments(rows); broadcast({ type:'appointments', appointments:rows });
      return send(res, 201, appointment);
    }
    const match = url.pathname.match(/^\/api\/appointments\/([\w-]+)\/status$/);
    if (req.method === 'PATCH' && match) {
      const input = await body(req); const allowed = ['Waiting','Called','Completed'];
      if (!input || !allowed.includes(input.status)) return send(res, 400, { error:'Status must be Waiting, Called, or Completed.' });
      const rows = await readAppointments(); const item = rows.find((x) => x.id === match[1]);
      if (!item) return send(res, 404, { error:'Appointment not found.' });
      item.status = input.status; item.updatedAt = new Date().toISOString();
      if (item.status === 'Called') { item.calledAt = item.updatedAt; currentId = item.id; }
      if (item.status === 'Completed' && currentId === item.id) currentId = null;
      await saveAppointments(rows); broadcast({ type:'appointments', appointments:rows, currentId });
      return send(res, 200, item);
    }
    return send(res, 404, { error:'API route not found.' });
  }
  const pathname = url.pathname === '/' ? '/index.html' : url.pathname === '/display' ? '/display.html' : decodeURIComponent(url.pathname);
  const file = normalize(join(publicDir, pathname));
  if (!file.startsWith(publicDir)) { res.writeHead(403); return res.end('Forbidden'); }
  try { const content = await readFile(file); res.writeHead(200, { 'Content-Type':mime[extname(file)] || 'application/octet-stream' }); res.end(content); }
  catch { res.writeHead(404); res.end('Not found'); }
});

const sockets = new WebSocketServer({ server:httpServer, path:'/live' });
function broadcast(message) { const payload = JSON.stringify(message); for (const client of sockets.clients) if (client.readyState === WebSocket.OPEN) client.send(payload); }
sockets.on('connection', async (socket) => {
  const rows = await readAppointments(); socket.send(JSON.stringify({ type:'appointments', appointments:rows, currentId }));
});
httpServer.listen(port, () => console.log(`Appointment system ready at http://localhost:${port}`));
