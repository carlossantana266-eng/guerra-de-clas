// Guerra de Clãs — Backend Oficial: Pi Network v2 + Auth + Amigos + Chat ao Vivo (SSE)
// Node.js 22+, zero dependências externas
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 8787);
const PI_API_KEY = (process.env.PI_API_KEY || '').trim();
const PI_VALIDATION_KEY = (process.env.PI_VALIDATION_KEY || '').trim();
const PI_API_BASE = (process.env.PI_API_BASE || 'https://api.minepi.com').replace(/\/+$/, '');
const AUTH0_DOMAIN = (process.env.AUTH0_DOMAIN || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const SOCIAL_PROVIDERS = new Set(['google', 'facebook', 'x']);
const WEB_DIR = path.resolve(__dirname, '../web');
const DATA_DIR = path.resolve(__dirname, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const SOCIAL_FILE = path.join(DATA_DIR, 'social.json');
const SECRET_FILE = path.join(DATA_DIR, '.session-secret');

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

let cachedSecret = null;
function getSessionSecret() {
  if (cachedSecret) return cachedSecret;
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    cachedSecret = process.env.SESSION_SECRET;
    return cachedSecret;
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(SECRET_FILE)) {
    cachedSecret = fs.readFileSync(SECRET_FILE, 'utf8').trim();
    if (cachedSecret) return cachedSecret;
  }
  cachedSecret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SECRET_FILE, cachedSecret, { mode: 0o600 });
  return cachedSecret;
}

function ensureStores() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(ORDERS_FILE)) {
    fs.writeFileSync(ORDERS_FILE, JSON.stringify({ orders: {} }, null, 2), 'utf8');
  }
  if (!fs.existsSync(SOCIAL_FILE)) {
    const initialSocial = {
      users: {
        npc_valquiria: {
          id: 'npc_valquiria',
          username: 'Valquiria_BR',
          usernameLower: 'valquiria_br',
          friendCode: '#GDC-V4L1',
          clanName: 'Escudo Solar',
          clanEmblem: '⚔️',
          crowns: 7,
          isPi: false,
          isBot: true,
          createdAt: new Date().toISOString()
        },
        npc_mestrepi: {
          id: 'npc_mestrepi',
          username: 'MestrePi',
          usernameLower: 'mestrepi',
          friendCode: '#GDC-M3S7',
          clanName: 'Guardiões Pi',
          clanEmblem: '👑',
          crowns: 9,
          isPi: true,
          isBot: true,
          createdAt: new Date().toISOString()
        },
        npc_reiarthur: {
          id: 'npc_reiarthur',
          username: 'ReiArthur',
          usernameLower: 'reiarthur',
          friendCode: '#GDC-K1NG',
          clanName: 'Távola Real',
          clanEmblem: '🦁',
          crowns: 5,
          isPi: false,
          isBot: true,
          createdAt: new Date().toISOString()
        }
      },
      friendships: [],
      messages: [
        {
          id: 'msg-welcome-1',
          channel: 'global',
          fromId: 'npc_mestrepi',
          fromName: 'MestrePi',
          fromEmblem: '👑',
          fromClan: 'Guardiões Pi',
          isPi: true,
          text: 'Bem-vindos à Arena de Guerra de Clãs! Quem aceita um duelo?',
          ts: Date.now() - 120000
        }
      ]
    };
    fs.writeFileSync(SOCIAL_FILE, JSON.stringify(initialSocial, null, 2), 'utf8');
  }
}

function readOrders() {
  ensureStores();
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

function readSocial() {
  ensureStores();
  try {
    const parsed = JSON.parse(fs.readFileSync(SOCIAL_FILE, 'utf8'));
    return {
      users: parsed && typeof parsed.users === 'object' ? parsed.users : {},
      friendships: Array.isArray(parsed && parsed.friendships) ? parsed.friendships : [],
      messages: Array.isArray(parsed && parsed.messages) ? parsed.messages : []
    };
  } catch {
    return { users: {}, friendships: [], messages: [] };
  }
}

function saveSocial(social) {
  const tmp = `${SOCIAL_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(social, null, 2), 'utf8');
  fs.renameSync(tmp, SOCIAL_FILE);
}

// Hash & Session helpers
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  const expected = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

function signToken(payload) {
  const body = Buffer.from(JSON.stringify({
    ...payload,
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  const b1 = Buffer.from(sig);
  const b2 = Buffer.from(expectedSig);
  if (b1.length !== b2.length || !crypto.timingSafeEqual(b1, b2)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed || !parsed.uid || (parsed.exp && parsed.exp < Date.now())) return null;
    return parsed;
  } catch {
    return null;
  }
}

function makeFriendCode(seed) {
  const h = crypto.createHash('sha1').update(`${seed}:${Date.now()}:${Math.random()}`).digest('hex').slice(0, 4).toUpperCase();
  return `#GDC-${h}`;
}

function sanitizeUsername(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^@+/, '').replace(/\s+/g, '_').slice(0, 20);
}

function validUsername(name) {
  return /^[\p{L}\p{N}._-]{3,20}$/u.test(name);
}

function ensureUniqueUsername(social, rawCandidate, excludeUserId) {
  let base = sanitizeUsername(rawCandidate || '') || 'Guerreiro';
  if (base.length < 3) base = `${base}_gdc`.slice(0, 20);
  base = base.slice(0, 16);
  let candidate = base;
  let n = 1;
  while (
    Object.values(social.users).some(
      (u) => u.id !== excludeUserId && u.usernameLower === candidate.toLowerCase()
    )
  ) {
    n += 1;
    candidate = `${base.slice(0, 14)}${n}`;
  }
  return candidate;
}

function publicUser(u, onlineIds) {
  return {
    id: u.id,
    username: u.username,
    friendCode: u.friendCode,
    clanName: u.clanName || 'Clã Escudo Azul',
    clanEmblem: u.clanEmblem || '🛡️',
    crowns: Number(u.crowns || 0),
    isPi: Boolean(u.isPi),
    provider: u.provider || (u.isPi ? 'pi' : 'password'),
    isBot: Boolean(u.isBot),
    online: Boolean(u.isBot || (onlineIds && onlineIds.has(u.id)))
  };
}

// SSE Live Clients & Rate Limiting
const sseClients = new Set(); // { res, userId, clanName }
const chatRateMap = new Map();

function getOnlineUserIds() {
  const ids = new Set();
  for (const c of sseClients) {
    if (c.userId) ids.add(c.userId);
  }
  return ids;
}

function sendSseEvent(res, event, data) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Ignore broken pipe; closed via req 'close'
  }
}

function broadcastChatMessage(msg, social) {
  for (const client of sseClients) {
    if (msg.channel === 'global') {
      sendSseEvent(client.res, 'message', msg);
    } else if (msg.channel.startsWith('clan:')) {
      if (client.clanKey && `clan:${client.clanKey}` === msg.channel) {
        sendSseEvent(client.res, 'message', msg);
      }
    } else if (msg.channel.startsWith('dm:')) {
      const parts = msg.channel.split(':');
      if (client.userId && (client.userId === parts[1] || client.userId === parts[2])) {
        sendSseEvent(client.res, 'message', msg);
      }
    }
  }
}

function notifyUsers(userIds, event, payload) {
  const targets = new Set(userIds.filter(Boolean));
  for (const client of sseClients) {
    if (client.userId && targets.has(client.userId)) {
      sendSseEvent(client.res, event, payload);
    }
  }
}

function broadcastPresence() {
  const count = Math.max(1, sseClients.size);
  for (const client of sseClients) {
    sendSseEvent(client.res, 'presence', { online: count });
  }
}

setInterval(() => {
  for (const client of sseClients) {
    try {
      client.res.write(': keepalive\n\n');
    } catch {
      sseClients.delete(client);
    }
  }
}, 20000).unref();

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': CORS_ORIGIN,
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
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

function getAuthSession(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  return verifyToken(token);
}

function requireAuthUser(req, res) {
  const session = getAuthSession(req);
  if (!session) {
    sendJson(res, 401, { error: 'Sessão inválida ou expirada. Faça login.' });
    return null;
  }
  const social = readSocial();
  const user = social.users[session.uid];
  if (!user) {
    sendJson(res, 401, { error: 'Usuário não encontrado.' });
    return null;
  }
  return { session, social, user };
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

function dmChannelId(idA, idB) {
  return idA < idB ? `dm:${idA}:${idB}` : `dm:${idB}:${idA}`;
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
    const isVolatile = ext === '.html' || ext === '.js' || ext === '.css' || ext === '.webmanifest';
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': isVolatile ? 'no-cache' : 'public, max-age=3600'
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
      'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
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
        validationKeyConfigured: Boolean(PI_VALIDATION_KEY),
        auth0Configured: Boolean(AUTH0_DOMAIN),
        features: ['pi-payments', 'auth', 'social-auth', 'friends', 'live-chat']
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

    // ========== AUTH & PROFILES ==========
    if (req.method === 'POST' && pathname === '/api/auth/register') {
      const body = await readJsonBody(req);
      const username = sanitizeUsername(body.username);
      const password = typeof body.password === 'string' ? body.password : '';
      if (!validUsername(username)) {
        sendJson(res, 400, { error: 'Nome de usuário inválido (use 3–20 letras, números ou _).' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        sendJson(res, 400, { error: 'A senha deve ter pelo menos 6 caracteres.' });
        return;
      }
      const social = readSocial();
      const lower = username.toLowerCase();
      const exists = Object.values(social.users).some((u) => u.usernameLower === lower);
      if (exists) {
        sendJson(res, 409, { error: 'Este nome de usuário já está em uso.' });
        return;
      }
      const id = `usr_${crypto.randomBytes(6).toString('hex')}`;
      const user = {
        id,
        username,
        usernameLower: lower,
        friendCode: makeFriendCode(username),
        passwordHash: hashPassword(password),
        clanName: typeof body.clanName === 'string' && body.clanName.trim() ? body.clanName.trim().slice(0, 20) : 'Clã Escudo Azul',
        clanEmblem: typeof body.clanEmblem === 'string' && body.clanEmblem.trim() ? body.clanEmblem.trim().slice(0, 4) : '🛡️',
        crowns: Number(body.crowns || 0),
        isPi: false,
        createdAt: new Date().toISOString()
      };
      social.users[id] = user;
      saveSocial(social);
      const token = signToken({ uid: id });
      sendJson(res, 201, { ok: true, token, user: publicUser(user, getOnlineUserIds()) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJsonBody(req);
      const username = sanitizeUsername(body.username);
      const password = typeof body.password === 'string' ? body.password : '';
      const social = readSocial();
      const user = Object.values(social.users).find((u) => u.usernameLower === username.toLowerCase());
      if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
        sendJson(res, 401, { error: 'Usuário ou senha incorretos.' });
        return;
      }
      const token = signToken({ uid: user.id });
      sendJson(res, 200, { ok: true, token, user: publicUser(user, getOnlineUserIds()) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/pi') {
      const body = await readJsonBody(req);
      if (!body.accessToken || typeof body.accessToken !== 'string') {
        sendJson(res, 400, { error: 'accessToken ausente.' });
        return;
      }
      const me = await piRequest('/v2/me', {
        method: 'GET',
        headers: { Authorization: `Bearer ${body.accessToken}` }
      });
      if (!me.ok || !me.data || !me.data.uid) {
        sendJson(res, 401, { error: 'Token Pi inválido ou expirado.', details: me.data });
        return;
      }
      const social = readSocial();
      const piId = `pi_${me.data.uid}`;
      let user = social.users[piId];
      if (!user) {
        const cleanName = sanitizeUsername(me.data.username || `Pioneer_${me.data.uid.slice(0, 5)}`);
        user = {
          id: piId,
          piUid: me.data.uid,
          username: cleanName,
          usernameLower: cleanName.toLowerCase(),
          friendCode: makeFriendCode(piId),
          clanName: typeof body.clanName === 'string' && body.clanName.trim() ? body.clanName.trim().slice(0, 20) : 'Clã Pi Pioneer',
          clanEmblem: typeof body.clanEmblem === 'string' && body.clanEmblem.trim() ? body.clanEmblem.trim().slice(0, 4) : '🛡️',
          crowns: Number(body.crowns || 0),
          isPi: true,
          createdAt: new Date().toISOString()
        };
      } else {
        user.username = sanitizeUsername(me.data.username || user.username);
        user.usernameLower = user.username.toLowerCase();
      }
      social.users[piId] = user;
      saveSocial(social);
      const token = signToken({ uid: piId });
      sendJson(res, 200, { ok: true, token, user: publicUser(user, getOnlineUserIds()) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/oauth/auth0') {
      if (!AUTH0_DOMAIN || !/^[a-z0-9.-]+(:\d+)?$/i.test(AUTH0_DOMAIN)) {
        sendJson(res, 503, { error: 'AUTH0_DOMAIN não configurado no servidor.' });
        return;
      }
      const body = await readJsonBody(req);
      if (!body.accessToken || typeof body.accessToken !== 'string') {
        sendJson(res, 400, { error: 'accessToken ausente.' });
        return;
      }
      const scheme = AUTH0_DOMAIN.startsWith('127.0.0.1:') ? 'http' : 'https';
      const uRes = await fetch(`${scheme}://${AUTH0_DOMAIN}/userinfo`, {
        headers: { Authorization: `Bearer ${body.accessToken}` }
      });
      const profile = await uRes.json().catch(() => null);
      if (!uRes.ok || !profile || !profile.sub) {
        sendJson(res, 401, { error: 'Token Auth0 inválido ou expirado.' });
        return;
      }
      const sub = String(profile.sub);
      let provider = SOCIAL_PROVIDERS.has(body.provider) ? body.provider : 'google';
      if (sub.startsWith('google-oauth2|')) provider = 'google';
      else if (sub.startsWith('facebook|')) provider = 'facebook';
      else if (sub.startsWith('twitter|')) provider = 'x';

      const uid = `oa_${provider}_${crypto.createHash('sha1').update(sub).digest('hex').slice(0, 12)}`;
      const social = readSocial();
      let user = social.users[uid];
      const rawName = profile.nickname || profile.preferred_username || profile.name || (profile.email ? String(profile.email).split('@')[0] : provider);
      if (!user) {
        const username = ensureUniqueUsername(social, rawName, uid);
        user = {
          id: uid,
          username,
          usernameLower: username.toLowerCase(),
          friendCode: makeFriendCode(uid),
          provider,
          oauthSub: sub,
          clanName: typeof body.clanName === 'string' && body.clanName.trim() ? body.clanName.trim().slice(0, 20) : 'Clã Escudo Azul',
          clanEmblem: typeof body.clanEmblem === 'string' && body.clanEmblem.trim() ? body.clanEmblem.trim().slice(0, 4) : '🛡️',
          crowns: Number(body.crowns || 0),
          isPi: false,
          createdAt: new Date().toISOString()
        };
      }
      social.users[uid] = user;
      saveSocial(social);
      const token = signToken({ uid });
      sendJson(res, 200, { ok: true, token, user: publicUser(user, getOnlineUserIds()) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/social') {
      if (process.env.SOCIAL_DEMO_DISABLED === 'true') {
        sendJson(res, 403, { error: 'Use OAuth oficial para entrar com provedor social.' });
        return;
      }
      const body = await readJsonBody(req);
      const provider = typeof body.provider === 'string' ? body.provider.trim().toLowerCase() : '';
      if (!SOCIAL_PROVIDERS.has(provider)) {
        sendJson(res, 400, { error: 'Provedor social inválido. Use google, facebook ou x.' });
        return;
      }
      const identifier = typeof body.identifier === 'string' ? body.identifier.trim().slice(0, 80) : '';
      if (identifier.length < 3) {
        sendJson(res, 400, { error: 'Informe um e-mail ou @usuário válido (mínimo 3 caracteres).' });
        return;
      }
      const keyHash = crypto.createHash('sha1').update(`${provider}:${identifier.toLowerCase()}`).digest('hex').slice(0, 12);
      const uid = `soc_${provider}_${keyHash}`;
      const social = readSocial();
      let user = social.users[uid];
      const rawCandidate = (typeof body.displayName === 'string' && body.displayName.trim())
        ? body.displayName.trim()
        : (identifier.includes('@') && !identifier.startsWith('@') ? identifier.split('@')[0] : identifier);
      if (!user) {
        const username = ensureUniqueUsername(social, rawCandidate, uid);
        user = {
          id: uid,
          username,
          usernameLower: username.toLowerCase(),
          friendCode: makeFriendCode(uid),
          provider,
          socialHandle: identifier.toLowerCase(),
          clanName: typeof body.clanName === 'string' && body.clanName.trim() ? body.clanName.trim().slice(0, 20) : 'Clã Escudo Azul',
          clanEmblem: typeof body.clanEmblem === 'string' && body.clanEmblem.trim() ? body.clanEmblem.trim().slice(0, 4) : '🛡️',
          crowns: Number(body.crowns || 0),
          isPi: false,
          createdAt: new Date().toISOString()
        };
      }
      social.users[uid] = user;
      saveSocial(social);
      const token = signToken({ uid });
      sendJson(res, 200, { ok: true, token, user: publicUser(user, getOnlineUserIds()) });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/auth/me') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      sendJson(res, 200, { ok: true, user: publicUser(ctx.user, getOnlineUserIds()) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/profile') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      const body = await readJsonBody(req);
      if (typeof body.clanName === 'string' && body.clanName.trim()) {
        ctx.user.clanName = body.clanName.trim().slice(0, 20);
      }
      if (typeof body.clanEmblem === 'string' && body.clanEmblem.trim()) {
        ctx.user.clanEmblem = body.clanEmblem.trim().slice(0, 4);
      }
      if (typeof body.crowns === 'number' && Number.isFinite(body.crowns) && body.crowns >= 0) {
        ctx.user.crowns = Math.max(ctx.user.crowns || 0, Math.floor(body.crowns));
      }
      ctx.social.users[ctx.user.id] = ctx.user;
      saveSocial(ctx.social);
      sendJson(res, 200, { ok: true, user: publicUser(ctx.user, getOnlineUserIds()) });
      return;
    }

    // ========== FRIENDS ==========
    if (req.method === 'GET' && pathname === '/api/friends') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      const online = getOnlineUserIds();
      const myId = ctx.user.id;
      const friends = [];
      const incomingRequests = [];
      const outgoingRequests = [];
      const connectedIds = new Set([myId]);

      for (const rel of ctx.social.friendships) {
        if (rel.fromId !== myId && rel.toId !== myId) continue;
        const otherId = rel.fromId === myId ? rel.toId : rel.fromId;
        const other = ctx.social.users[otherId];
        if (!other) continue;
        connectedIds.add(otherId);
        if (rel.status === 'accepted') {
          friends.push({ ...publicUser(other, online), requestId: rel.id });
        } else if (rel.status === 'pending') {
          if (rel.toId === myId) {
            incomingRequests.push({ requestId: rel.id, user: publicUser(other, online), createdAt: rel.createdAt });
          } else {
            outgoingRequests.push({ requestId: rel.id, user: publicUser(other, online), createdAt: rel.createdAt });
          }
        }
      }

      const suggested = Object.values(ctx.social.users)
        .filter((u) => !connectedIds.has(u.id))
        .slice(0, 8)
        .map((u) => publicUser(u, online));

      sendJson(res, 200, {
        self: publicUser(ctx.user, online),
        friends,
        incomingRequests,
        outgoingRequests,
        suggested
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/friends/request') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      const body = await readJsonBody(req);
      const q = typeof body.query === 'string' ? body.query.trim() : '';
      if (!q) {
        sendJson(res, 400, { error: 'Informe um @nome ou código #GDC-...' });
        return;
      }
      const cleanName = sanitizeUsername(q).toLowerCase();
      const upperCode = q.toUpperCase();
      const target = Object.values(ctx.social.users).find(
        (u) => u.friendCode.toUpperCase() === upperCode || u.usernameLower === cleanName
      );
      if (!target) {
        sendJson(res, 404, { error: 'Jogador não encontrado.' });
        return;
      }
      if (target.id === ctx.user.id) {
        sendJson(res, 400, { error: 'Você não pode adicionar a si mesmo.' });
        return;
      }
      const existing = ctx.social.friendships.find(
        (f) => (f.fromId === ctx.user.id && f.toId === target.id) || (f.fromId === target.id && f.toId === ctx.user.id)
      );
      if (existing) {
        if (existing.status === 'accepted') {
          sendJson(res, 409, { error: 'Vocês já são amigos.' });
          return;
        }
        if (existing.fromId === target.id) {
          existing.status = 'accepted';
          saveSocial(ctx.social);
          notifyUsers([ctx.user.id, target.id], 'friend_update', { type: 'accepted' });
          sendJson(res, 200, { ok: true, status: 'accepted', target: publicUser(target, getOnlineUserIds()) });
          return;
        }
        sendJson(res, 200, { ok: true, status: 'pending', target: publicUser(target, getOnlineUserIds()) });
        return;
      }

      const rel = {
        id: `fr_${crypto.randomBytes(6).toString('hex')}`,
        fromId: ctx.user.id,
        toId: target.id,
        // NPCs/bots aceitam na hora para permitir testes e duelos imediatos
        status: target.isBot ? 'accepted' : 'pending',
        createdAt: new Date().toISOString()
      };
      ctx.social.friendships.push(rel);
      saveSocial(ctx.social);
      notifyUsers([ctx.user.id, target.id], 'friend_update', { type: rel.status });
      sendJson(res, 201, { ok: true, status: rel.status, requestId: rel.id, target: publicUser(target, getOnlineUserIds()) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/friends/respond') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      const body = await readJsonBody(req);
      const idx = ctx.social.friendships.findIndex(
        (f) => f.id === body.requestId && f.toId === ctx.user.id && f.status === 'pending'
      );
      if (idx === -1) {
        sendJson(res, 404, { error: 'Pedido não encontrado.' });
        return;
      }
      const rel = ctx.social.friendships[idx];
      if (body.action === 'accept') {
        rel.status = 'accepted';
      } else {
        ctx.social.friendships.splice(idx, 1);
      }
      saveSocial(ctx.social);
      notifyUsers([rel.fromId, rel.toId], 'friend_update', { type: body.action === 'accept' ? 'accepted' : 'rejected' });
      sendJson(res, 200, { ok: true, action: body.action === 'accept' ? 'accepted' : 'rejected' });
      return;
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/friends/')) {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      const friendId = decodeURIComponent(pathname.slice('/api/friends/'.length));
      ctx.social.friendships = ctx.social.friendships.filter(
        (f) => !((f.fromId === ctx.user.id && f.toId === friendId) || (f.fromId === friendId && f.toId === ctx.user.id))
      );
      saveSocial(ctx.social);
      notifyUsers([ctx.user.id, friendId], 'friend_update', { type: 'removed' });
      sendJson(res, 200, { ok: true });
      return;
    }

    // ========== LIVE CHAT (SSE + REST) ==========
    if (req.method === 'GET' && pathname === '/api/chat/stream') {
      const token = url.searchParams.get('token') || '';
      const session = verifyToken(token);
      const clanParam = (url.searchParams.get('clan') || '').trim().toLowerCase().slice(0, 24);
      const social = readSocial();
      const user = session ? social.users[session.uid] : null;
      const clanKey = (user && user.clanName ? user.clanName.toLowerCase() : clanParam) || '';

      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': CORS_ORIGIN,
        'X-Accel-Buffering': 'no'
      });

      const client = { res, userId: user ? user.id : null, clanKey };
      sseClients.add(client);
      sendSseEvent(res, 'hello', {
        online: sseClients.size,
        authenticated: Boolean(user),
        userId: client.userId
      });
      broadcastPresence();

      req.on('close', () => {
        sseClients.delete(client);
        broadcastPresence();
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/chat/history') {
      const rawChannel = (url.searchParams.get('channel') || 'global').trim();
      const social = readSocial();
      if (rawChannel.startsWith('dm:')) {
        const ctx = requireAuthUser(req, res);
        if (!ctx) return;
        const targetId = rawChannel.slice(3);
        const chan = dmChannelId(ctx.user.id, targetId);
        const msgs = social.messages.filter((m) => m.channel === chan).slice(-60);
        sendJson(res, 200, { channel: chan, messages: msgs, online: Math.max(1, sseClients.size) });
        return;
      }
      const chan = rawChannel === 'clan'
        ? `clan:${((url.searchParams.get('clan') || 'geral').trim().toLowerCase().slice(0, 24))}`
        : 'global';
      const msgs = social.messages.filter((m) => m.channel === chan).slice(-60);
      sendJson(res, 200, { channel: chan, messages: msgs, online: Math.max(1, sseClients.size) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/chat/send') {
      const body = await readJsonBody(req);
      const session = getAuthSession(req);
      const social = readSocial();
      const user = session ? social.users[session.uid] : null;
      const rateKey = user ? user.id : (req.socket.remoteAddress || 'anon');
      const now = Date.now();
      const lastSent = chatRateMap.get(rateKey) || 0;
      if (now - lastSent < 650) {
        sendJson(res, 429, { error: 'Aguarde um instante antes de enviar outra mensagem.' });
        return;
      }
      chatRateMap.set(rateKey, now);

      const text = typeof body.text === 'string' ? body.text.trim().slice(0, 240) : '';
      if (!text) {
        sendJson(res, 400, { error: 'Mensagem vazia.' });
        return;
      }

      let channel = 'global';
      const reqChan = typeof body.channel === 'string' ? body.channel.trim() : 'global';
      if (reqChan === 'clan') {
        const cName = (user && user.clanName ? user.clanName : (typeof body.clanName === 'string' ? body.clanName : 'geral'))
          .trim().toLowerCase().slice(0, 24);
        channel = `clan:${cName || 'geral'}`;
      } else if (reqChan.startsWith('dm:')) {
        if (!user) {
          sendJson(res, 401, { error: 'Faça login para enviar mensagens privadas.' });
          return;
        }
        const toId = reqChan.slice(3);
        if (!social.users[toId]) {
          sendJson(res, 404, { error: 'Destinatário não encontrado.' });
          return;
        }
        channel = dmChannelId(user.id, toId);
      }

      const senderName = user
        ? user.username
        : (sanitizeUsername(body.senderName || '') || 'Convidado');
      const senderEmblem = user
        ? user.clanEmblem
        : (typeof body.senderEmblem === 'string' && body.senderEmblem.trim() ? body.senderEmblem.trim().slice(0, 4) : '🛡️');
      const senderClan = user
        ? user.clanName
        : (typeof body.clanName === 'string' && body.clanName.trim() ? body.clanName.trim().slice(0, 20) : 'Clã');

      const msg = {
        id: `msg_${crypto.randomBytes(6).toString('hex')}`,
        channel,
        fromId: user ? user.id : null,
        fromName: senderName,
        fromEmblem: senderEmblem,
        fromClan: senderClan,
        isPi: Boolean(user && user.isPi),
        text,
        ts: now
      };

      social.messages.push(msg);
      if (social.messages.length > 400) {
        social.messages = social.messages.slice(-400);
      }
      saveSocial(social);
      broadcastChatMessage(msg, social);

      // Se enviou DM para um comandante NPC/bot, responde amigavelmente em tempo real
      if (reqChan.startsWith('dm:')) {
        const toId = reqChan.slice(3);
        const target = social.users[toId];
        if (target && target.isBot) {
          setTimeout(() => {
            const reply = {
              id: `msg_${crypto.randomBytes(6).toString('hex')}`,
              channel,
              fromId: target.id,
              fromName: target.username,
              fromEmblem: target.clanEmblem,
              fromClan: target.clanName,
              isPi: Boolean(target.isPi),
              text: 'Recebido, comandante! Quando quiser testar seu baralho, clique em Desafiar!',
              ts: Date.now()
            };
            const cur = readSocial();
            cur.messages.push(reply);
            saveSocial(cur);
            broadcastChatMessage(reply, cur);
          }, 550).unref();
        }
      }

      sendJson(res, 201, { ok: true, message: msg });
      return;
    }

    // ========== PI NETWORK PLATFORM API v2 ==========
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

ensureStores();
server.listen(PORT, () => {
  console.log(`Guerra de Clãs (Pi + Social Backend) rodando em http://localhost:${PORT}`);
  console.log(`PI_API_KEY configurada: ${Boolean(PI_API_KEY)}`);
  console.log(`PI_VALIDATION_KEY configurada: ${Boolean(PI_VALIDATION_KEY)}`);
});
