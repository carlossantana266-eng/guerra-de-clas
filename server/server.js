// Guerra de Clãs — Backend Oficial Pi Network Platform API v2 (Node.js 22, zero dependências)
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT || 8787);
const PI_API_KEY = (process.env.PI_API_KEY || '').trim();
const PI_VALIDATION_KEY = (process.env.PI_VALIDATION_KEY || '').trim();
const PI_API_BASE = (process.env.PI_API_BASE || 'https://api.minepi.com').replace(/\/+$/, '');
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const WEB_DIR = path.resolve(__dirname, '../web');
const DATA_DIR = path.resolve(__dirname, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

// Fonte única da verdade para validação de preços no servidor
const CATALOG = {
  ouro_500: { id: 'ouro_500', name: 'Punhado de Ouro', pricePi: 0.5, gold: 500, oneTime: false },
  ouro_1500: { id: 'ouro_1500', name: 'Baú do Tesouro', pricePi: 1.2, gold: 1500, oneTime: false },
  ouro_4000: { id: 'ouro_4000', name: 'Cofre Real', pricePi: 2.9, gold: 4000, oneTime: false },
  bau_guerra: { id: 'bau_guerra', name: 'Baú de Guerra', pricePi: 1.8, gold: 300, upgradeRandomCard: 1, oneTime: false },
  pacote_fundador: { id: 'pacote_fundador', name: 'Pacote Fundador', pricePi: 3.5, gold: 2000, emblemUnlock: '⚡', goldBoostPct: 25, oneTime: true },
  passe_cla: { id: 'passe_cla', name: 'Passe do Clã VIP', pricePi: 5.0, gold: 3000, emblemUnlock: '💎', goldBoostPct: 50, oneTime: true }
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8'
};

function ensureOrdersStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(ORDERS_FILE)) {
    fs.writeFileSync(ORDERS_FILE, JSON.stringify({ orders: {} }, null, 2), 'utf8');
  }
}

function readOrders() {
  ensureOrdersStore();
  try {
    const parsed = JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
    return parsed && typeof parsed.orders === 'object' ? parsed : { orders: {} };
  } catch {
    return { orders: {} };
  }
}

function saveOrder(paymentId, order) {
  const store = readOrders();
  store.orders[paymentId] = order;
  const tmp = `${ORDERS_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmp, ORDERS_FILE);
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': CORS_ORIGIN,
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 64 * 1024) {
        reject(new Error('Corpo da requisição excede o limite.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('JSON inválido.'));
      }
    });
    req.on('error', reject);
  });
}

async function piRequest(endpoint, options = {}) {
  const url = `${PI_API_BASE}${endpoint}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { ok: res.ok, status: res.status, data: json };
}

function requirePiApiKey(res) {
  if (!PI_API_KEY) {
    sendJson(res, 503, {
      error: 'PI_API_KEY não configurada no servidor. Defina a variável de ambiente PI_API_KEY antes de processar pagamentos reais.'
    });
    return false;
  }
  return true;
}

function isValidId(str) {
  return typeof str === 'string' && /^[A-Za-z0-9_-]{6,120}$/.test(str);
}

function serveStatic(reqPath, res) {
  let cleanPath = reqPath === '/' ? '/index.html' : reqPath;
  try {
    cleanPath = decodeURIComponent(cleanPath);
  } catch {
    sendJson(res, 400, { error: 'URL inválida.' });
    return;
  }
  const resolved = path.resolve(WEB_DIR, `.${cleanPath}`);
  if (!resolved.startsWith(WEB_DIR + path.sep) && resolved !== path.join(WEB_DIR, 'index.html')) {
    res.writeHead(403);
    res.end('Acesso negado');
    return;
  }
  fs.readFile(resolved, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Não encontrado');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': CORS_ORIGIN,
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization'
    });
    res.end();
    return;
  }

  try {
    if (req.method === 'GET' && pathname === '/health') {
      sendJson(res, 200, {
        ok: true,
        service: 'guerra-de-clas-pi-backend',
        piApiConfigured: Boolean(PI_API_KEY),
        validationKeyConfigured: Boolean(PI_VALIDATION_KEY)
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/validation-key.txt') {
      if (PI_VALIDATION_KEY) {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(PI_VALIDATION_KEY);
        return;
      }
      serveStatic('/validation-key.txt', res);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/shop/catalog') {
      sendJson(res, 200, { items: Object.values(CATALOG) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/pi/verify-user') {
      const body = await readJsonBody(req);
      if (!body.accessToken || typeof body.accessToken !== 'string') {
        sendJson(res, 400, { error: 'accessToken ausente.' });
        return;
      }
      const me = await piRequest('/v2/me', {
        method: 'GET',
        headers: { Authorization: `Bearer ${body.accessToken}` }
      });
      if (!me.ok) {
        sendJson(res, 401, { error: 'Token Pi inválido ou expirado.', details: me.data });
        return;
      }
      sendJson(res, 200, { ok: true, user: { uid: me.data.uid, username: me.data.username } });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/pi/payments/approve') {
      if (!requirePiApiKey(res)) return;
      const body = await readJsonBody(req);
      const { paymentId, itemId } = body;
      if (!isValidId(paymentId)) {
        sendJson(res, 400, { error: 'paymentId inválido.' });
        return;
      }
      const item = CATALOG[itemId];
      if (!item) {
        sendJson(res, 400, { error: 'Produto desconhecido.' });
        return;
      }

      // Consulta pagamento na Pi Platform API para validar valor e metadata
      const paymentRes = await piRequest(`/v2/payments/${encodeURIComponent(paymentId)}`, {
        method: 'GET',
        headers: { Authorization: `Key ${PI_API_KEY}` }
      });
      if (!paymentRes.ok) {
        sendJson(res, 502, { error: 'Falha ao consultar pagamento na Pi API.', details: paymentRes.data });
        return;
      }
      const payment = paymentRes.data;
      const paidAmount = Number(payment.amount);
      if (Math.abs(paidAmount - item.pricePi) > 0.0001) {
        sendJson(res, 400, { error: 'Valor do pagamento não confere com o preço do item.' });
        return;
      }
      if (payment.metadata && payment.metadata.itemId && payment.metadata.itemId !== item.id) {
        sendJson(res, 400, { error: 'Metadata do pagamento divergente do produto solicitado.' });
        return;
      }

      // Aprova pagamento nos servidores da Pi Network
      const approveRes = await piRequest(`/v2/payments/${encodeURIComponent(paymentId)}/approve`, {
        method: 'POST',
        headers: { Authorization: `Key ${PI_API_KEY}` }
      });
      if (!approveRes.ok) {
        sendJson(res, 502, { error: 'Falha ao aprovar pagamento na Pi API.', details: approveRes.data });
        return;
      }

      saveOrder(paymentId, {
        paymentId,
        uid: payment.user_uid || body.uid || '',
        itemId: item.id,
        amountPi: item.pricePi,
        status: 'approved',
        sandbox: Boolean(payment.network === 'Pi Testnet'),
        approvedAt: new Date().toISOString()
      });

      sendJson(res, 200, { ok: true, approved: true, paymentId, itemId: item.id });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/pi/payments/complete') {
      if (!requirePiApiKey(res)) return;
      const body = await readJsonBody(req);
      const { paymentId, txid } = body;
      if (!isValidId(paymentId) || !txid || typeof txid !== 'string') {
        sendJson(res, 400, { error: 'paymentId ou txid inválido.' });
        return;
      }

      // Idempotência: se já concluído antes, retorna sucesso sem duplicar
      const store = readOrders();
      const existing = store.orders[paymentId];
      if (existing && existing.status === 'completed') {
        sendJson(res, 200, { ok: true, delivered: true, alreadyCompleted: true, ...existing });
        return;
      }

      const completeRes = await piRequest(`/v2/payments/${encodeURIComponent(paymentId)}/complete`, {
        method: 'POST',
        headers: { Authorization: `Key ${PI_API_KEY}` },
        body: JSON.stringify({ txid })
      });
      if (!completeRes.ok) {
        sendJson(res, 502, { error: 'Falha ao concluir pagamento na Pi API.', details: completeRes.data });
        return;
      }

      const payment = completeRes.data || {};
      const itemId = (existing && existing.itemId) || (payment.metadata && payment.metadata.itemId) || body.itemId;
      const item = CATALOG[itemId];
      const order = {
        paymentId,
        txid,
        uid: payment.user_uid || (existing && existing.uid) || body.uid || '',
        itemId: item ? item.id : itemId,
        amountPi: item ? item.pricePi : Number(payment.amount || 0),
        status: 'completed',
        sandbox: Boolean(payment.network === 'Pi Testnet'),
        completedAt: new Date().toISOString()
      };
      saveOrder(paymentId, order);

      sendJson(res, 200, { ok: true, delivered: true, ...order });
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/api/pi/orders/')) {
      const uid = decodeURIComponent(pathname.slice('/api/pi/orders/'.length));
      if (!uid) {
        sendJson(res, 400, { error: 'uid ausente.' });
        return;
      }
      if (PI_API_KEY) {
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
        if (!token) {
          sendJson(res, 401, { error: 'Authorization Bearer token obrigatório.' });
          return;
        }
        const me = await piRequest('/v2/me', {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!me.ok || me.data.uid !== uid) {
          sendJson(res, 403, { error: 'Token não pertence ao usuário informado.' });
          return;
        }
      }
      const store = readOrders();
      const orders = Object.values(store.orders).filter((o) => o.uid === uid && o.status === 'completed');
      sendJson(res, 200, { orders });
      return;
    }

    if (req.method === 'GET') {
      serveStatic(pathname, res);
      return;
    }

    sendJson(res, 404, { error: 'Rota não encontrada.' });
  } catch (err) {
    console.error('[PiBackend] Erro:', err);
    sendJson(res, 500, { error: err.message || 'Erro interno do servidor.' });
  }
});

ensureOrdersStore();
server.listen(PORT, () => {
  console.log(`Guerra de Clãs (Pi Backend) rodando em http://localhost:${PORT}`);
  console.log(`PI_API_KEY configurada: ${Boolean(PI_API_KEY)}`);
  console.log(`PI_VALIDATION_KEY configurada: ${Boolean(PI_VALIDATION_KEY)}`);
});
