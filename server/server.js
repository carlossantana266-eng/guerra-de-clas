// Guerra de Clãs — Backend Oficial: Pi Network v2 + Auth + Amigos + Chat ao Vivo (SSE)
// Node.js 22+, zero dependências externas
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { ModerationStore } = require('./moderation');
const {
  FIAT_CATALOG,
  FiatOrderStore,
  getPagBankConfig,
  getFiatCatalogList,
  validateApkRequest,
  sanitizeCustomer,
  sanitizeCard,
  buildPixOrderPayload,
  buildCardOrderPayload,
  pagbankRequest,
  getOrCreatePublicKey,
  extractPagBankSummary,
  verifyWebhookSignature
} = require('./pagbank');

const PORT = Number(process.env.PORT || 8787);
const PI_API_KEY = (process.env.PI_API_KEY || '').trim();
const PI_VALIDATION_KEY = (process.env.PI_VALIDATION_KEY || '').trim();
const PI_API_BASE = (process.env.PI_API_BASE || 'https://api.minepi.com').replace(/\/+$/, '');
const AUTH0_DOMAIN = (process.env.AUTH0_DOMAIN || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const APP_VERSION = '1.0.0';
const SOCIAL_PROVIDERS = new Set(['google', 'facebook', 'x']);
const ADMIN_GRANT_ITEMS = ['pacote_fundador', 'passe_cla'];
const ADMIN_GRANT_EMBLEMS = ['⚡', '💎'];
const ADMIN_GRANT_GOLD = 99999;
const ADMIN_GOLD_BOOST_PCT = 50;
function normalizeAdminToken(raw) {
  return String(raw || '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

function parseAdminUsersSet(rawEnv) {
  return new Set(
    String(rawEnv || '')
      .split(/[,;\r\n]+/)
      .map(normalizeAdminToken)
      .filter((s) => s.length >= 2)
  );
}

const ADMIN_USERS_SET = parseAdminUsersSet(process.env.ADMIN_USERS);
const WEB_DIR = path.resolve(__dirname, '../web');
const DATA_DIR = path.resolve(__dirname, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const FIAT_ORDERS_FILE = path.join(DATA_DIR, 'fiat-orders.json');
const SOCIAL_FILE = path.join(DATA_DIR, 'social.json');
const MODERATION_FILE = path.join(DATA_DIR, 'moderation.json');
const SECRET_FILE = path.join(DATA_DIR, '.session-secret');
const modStore = new ModerationStore(MODERATION_FILE);
const fiatStore = new FiatOrderStore(FIAT_ORDERS_FILE);
const sessionLinkCodes = new Map();

function cleanMatchRoom(raw) {
  const clean = String(raw || 'arena_geral')
    .trim()
    .toLowerCase()
    .replace(/^match:/, '')
    .replace(/[^a-z0-9_:-]/g, '')
    .slice(0, 48);
  return clean || 'arena_geral';
}

function subjectForRequest(user, req, fallbackName) {
  if (user) {
    return { userId: user.id, username: user.username };
  }
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'anon').toString().split(',')[0].trim();
  const hash = crypto.createHash('sha1').update(ip).digest('hex').slice(0, 10);
  const name = sanitizeUsername(fallbackName || '') || `Convidado_${hash.slice(0, 4)}`;
  return { userId: `guest_${hash}`, username: name };
}

function formatModerationRemaining(ms) {
  const totalSec = Math.max(1, Math.ceil(Number(ms || 0) / 1000));
  if (totalSec >= 3600) {
    const h = Math.ceil(totalSec / 3600);
    return `${h}h`;
  }
  const m = Math.max(1, Math.ceil(totalSec / 60));
  return `${m} min`;
}

function moderationErrorText(modRes, forVoice = false) {
  const st = (modRes && modRes.status) || modRes || {};
  if (modRes && !modRes.preBlocked) {
    if (modRes.action === 'warn') {
      return `⚠️ Aviso (1ª infração): Mensagem bloqueada por violar as regras (${modRes.reason || 'conduta'}). Nova infração silencia por 15 min.`;
    }
    if (modRes.action === 'mute_15m') {
      return '🔇 Você foi silenciado no chat por 15 minutos (2ª infração).';
    }
    if (modRes.action === 'block_24h') {
      return '🚫 3ª infração: Você foi bloqueado do chat e da voz por 24 horas.';
    }
    if (modRes.action === 'ban_permanent') {
      return '⛔ Banimento permanente do chat e da voz por discurso de ódio/racismo (3ª infração).';
    }
  }
  if (st.permanentBan) {
    return '⛔ Sua conta está banida permanentemente do chat de texto e de voz.';
  }
  if (st.autoSuspended) {
    return '🚨 Uso de chat e voz suspenso automaticamente após denúncias de jogadores, aguardando revisão de um administrador.';
  }
  if (st.restriction === 'block_24h') {
    return `🚫 Você está bloqueado do chat e da voz (${formatModerationRemaining(st.remainingMs)} restantes).`;
  }
  if (st.restriction === 'mute_15m' && !forVoice) {
    return `🔇 Você está silenciado no chat (${formatModerationRemaining(st.remainingMs)} restantes).`;
  }
  return '🚫 Ação bloqueada pela moderação.';
}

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
          trophies: 980,
          wins: 29,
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
          trophies: 1450,
          wins: 42,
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
          trophies: 720,
          wins: 19,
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

function isUserAdmin(u) {
  const adminSet = parseAdminUsersSet(process.env.ADMIN_USERS);
  if (!u || adminSet.size === 0) return false;
  if (!u.isPi && !u.oauthSub) return false;
  const candidates = [
    u.usernameLower,
    u.username,
    u.email,
    u.piUid,
    u.oauthEmail,
    u.oauthHandle,
    u.oauthName,
    u.oauthSub
  ];
  return candidates.some((v) => {
    if (typeof v !== 'string') return false;
    const norm = normalizeAdminToken(v);
    if (norm.length < 2) return false;
    if (adminSet.has(norm)) return true;
    // Tambem compara prefixo local de e-mail se usuario digitou @handle ou vice-versa
    if (norm.includes(' ')) {
      const undersc = norm.replace(/\s+/g, '_');
      if (adminSet.has(undersc)) return true;
    }
    return false;
  });
}

function adminGrantsPayload() {
  return {
    gold: ADMIN_GRANT_GOLD,
    ownedItems: [...ADMIN_GRANT_ITEMS],
    unlockedEmblems: [...ADMIN_GRANT_EMBLEMS],
    goldBoostPct: ADMIN_GOLD_BOOST_PCT,
    vipFrame: true
  };
}

function defaultUserTrophies(u) {
  if (typeof u.trophies === 'number' && Number.isFinite(u.trophies)) return Math.max(0, Math.floor(u.trophies));
  if (u.id === 'npc_mestrepi') return 1450;
  if (u.id === 'npc_valquiria') return 980;
  if (u.id === 'npc_reiarthur') return 720;
  return Math.max(0, Number(u.crowns || 0) * 60);
}

function defaultUserWins(u) {
  if (typeof u.wins === 'number' && Number.isFinite(u.wins)) return Math.max(0, Math.floor(u.wins));
  if (u.id === 'npc_mestrepi') return 42;
  if (u.id === 'npc_valquiria') return 29;
  if (u.id === 'npc_reiarthur') return 19;
  return 0;
}

function publicUser(u, onlineIds, includeAdminDetails = false) {
  const isAdmin = includeAdminDetails ? isUserAdmin(u) : false;
  const base = {
    id: u.id,
    username: u.username,
    friendCode: u.friendCode,
    clanName: u.clanName || 'Clã Escudo Azul',
    clanEmblem: u.clanEmblem || '🛡️',
    crowns: Number(u.crowns || 0),
    trophies: defaultUserTrophies(u),
    wins: defaultUserWins(u),
    deck: Array.isArray(u.deck) && u.deck.length ? u.deck.slice(0, 8) : undefined,
    isPi: Boolean(u.isPi),
    provider: u.provider || (u.isPi ? 'pi' : 'password'),
    isBot: Boolean(u.isBot),
    online: Boolean(u.isBot || (onlineIds && onlineIds.has(u.id)))
  };
  if (includeAdminDetails) {
    base.isAdmin = Boolean(isAdmin);
    if (u.email || u.oauthEmail) {
      base.email = String(u.email || u.oauthEmail);
    }
    const ent = u.fiatEntitlements && typeof u.fiatEntitlements === 'object' ? u.fiatEntitlements : null;
    if (ent) {
      base.fiatEntitlements = {
        goldGranted: Number(ent.goldGranted || 0),
        ownedItems: Array.isArray(ent.ownedItems) ? [...ent.ownedItems] : [],
        unlockedEmblems: Array.isArray(ent.unlockedEmblems) ? [...ent.unlockedEmblems] : [],
        goldBoostPct: Number(ent.goldBoostPct || 0),
        vipFrame: Boolean(ent.vipFrame),
        paidOrderIds: Array.isArray(ent.paidOrderIds) ? [...ent.paidOrderIds] : []
      };
    }
    if (isAdmin) {
      base.ownedItems = [...ADMIN_GRANT_ITEMS];
      base.unlockedEmblems = [...ADMIN_GRANT_EMBLEMS];
      base.goldBoostPct = ADMIN_GOLD_BOOST_PCT;
      base.vipFrame = true;
      base.adminGold = ADMIN_GRANT_GOLD;
    }
  }
  return base;
}

// SSE Live Clients, Rate Limiting & Online PvP State
const sseClients = new Set(); // { res, userId, clanName }
const chatRateMap = new Map();
const pvpQueue = new Map(); // userId -> { userId, username, clanName, clanEmblem, trophies, deck, joinedAt }
const activeDuels = new Map(); // duelId -> { id, p1, p2, status, seed, createdAt, settled }

function sanitizeDuelDeck(rawDeck) {
  const valid = ['guerreiro', 'arqueira', 'cavaleiro', 'mago', 'gigante', 'barbaros', 'bolafogo', 'saraivada', 'valquiria', 'curandeira', 'golem', 'canhao', 'torre_inferno', 'furia'];
  if (!Array.isArray(rawDeck)) return ['guerreiro', 'arqueira', 'cavaleiro', 'mago', 'gigante', 'barbaros', 'bolafogo', 'saraivada'];
  const cleaned = rawDeck.map((x) => String(x || '').trim()).filter((x) => valid.includes(x)).slice(0, 8);
  return cleaned.length ? cleaned : ['guerreiro', 'arqueira', 'cavaleiro', 'mago', 'gigante', 'barbaros', 'bolafogo', 'saraivada'];
}

function cleanupPvpState() {
  const now = Date.now();
  for (const [uid, entry] of pvpQueue.entries()) {
    if (now - entry.joinedAt > 90000) pvpQueue.delete(uid);
  }
  for (const [did, duel] of activeDuels.entries()) {
    if (now - duel.createdAt > 15 * 60 * 1000) activeDuels.delete(did);
  }
}

function buildDuelStartPayload(duel, selfId, opponentMeta) {
  return {
    duelId: duel.id,
    seed: duel.seed,
    isHost: selfId === duel.p1.userId,
    matchRoom: `duel_${duel.id}`,
    opponent: {
      id: opponentMeta.userId,
      username: opponentMeta.username,
      clanName: opponentMeta.clanName,
      clanEmblem: opponentMeta.clanEmblem,
      trophies: opponentMeta.trophies || 0,
      deck: opponentMeta.deck || []
    }
  };
}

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
    } else if (msg.channel.startsWith('match:')) {
      if (`match:${client.matchKey || 'arena_geral'}` === msg.channel) {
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

function broadcastRtcSignal(packet, senderKey) {
  let delivered = 0;
  for (const client of sseClients) {
    const cid = client.subjectKey || client.userId;
    if (cid && cid === senderKey) continue;
    if (packet.toUserId && client.userId !== packet.toUserId && client.subjectKey !== packet.toUserId) continue;
    if (!packet.toUserId && (client.matchKey || 'arena_geral') !== packet.room) continue;
    sendSseEvent(client.res, 'rtc_signal', packet);
    delivered += 1;
  }
  return delivered;
}

function notifyUsers(userIds, event, payload) {
  const targets = new Set(userIds.filter(Boolean));
  for (const client of sseClients) {
    if (
      (client.userId && targets.has(client.userId)) ||
      (client.subjectKey && targets.has(client.subjectKey)) ||
      (client.accountKey && targets.has(client.accountKey))
    ) {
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

function isApkCorsOrigin(origin) {
  const lower = String(origin || '').trim().toLowerCase();
  return (
    lower === 'null' ||
    lower.startsWith('file://') ||
    lower === 'capacitor://localhost' ||
    lower === 'ionic://localhost' ||
    /^https?:\/\/localhost(:\d+)?$/i.test(lower)
  );
}

function resolveCorsOrigin(req) {
  const configured = String(CORS_ORIGIN || '*').trim();
  const reqOrigin = String((req && req.headers && req.headers.origin) || '').trim();
  if (!configured || configured === '*') {
    return '*';
  }
  if (!reqOrigin) {
    return '*';
  }
  const lowerReq = reqOrigin.toLowerCase();
  if (lowerReq === 'null' || lowerReq.startsWith('file://')) {
    return '*';
  }
  if (isApkCorsOrigin(reqOrigin)) {
    return reqOrigin;
  }
  const allowList = configured
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, '').toLowerCase())
    .filter(Boolean);
  allowList.push('https://guerra-de-clas.onrender.com');
  const host = String((req && req.headers && req.headers.host) || '').trim().toLowerCase();
  if (host) {
    allowList.push(`https://${host}`, `http://${host}`);
  }
  if (allowList.includes(lowerReq.replace(/\/+$/, ''))) {
    return reqOrigin;
  }
  return configured.split(',')[0].trim();
}

function sendJson(res, status, data) {
  const allowOrigin = res._corsAllowOrigin || CORS_ORIGIN;
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization,Accept,Origin,X-Requested-With,X-GDC-Client,X-GDC-Platform,X-GDC-Runtime',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function readJsonBodyWithRaw(req) {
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
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const data = rawBody ? JSON.parse(rawBody) : {};
        resolve({ rawBody, data });
      } catch {
        reject(new Error('JSON inválido.'));
      }
    });
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const { data } = await readJsonBodyWithRaw(req);
  return data;
}

function sanitizeFiatOrderForClient(order) {
  if (!order) return null;
  return {
    id: order.id,
    pagbankOrderId: order.pagbankOrderId || '',
    referenceId: order.referenceId || '',
    chargeId: order.chargeId || '',
    itemId: order.itemId,
    itemName: order.itemName,
    amountCents: order.amountCents,
    priceLabel: order.priceLabel,
    method: order.method,
    status: order.status,
    env: order.env || 'sandbox',
    fulfilled: Boolean(order.fulfilled),
    claimedByClient: Boolean(order.claimedByClient),
    pixCopyPaste: order.pixCopyPaste || '',
    pixQrImageUrl: order.pixQrImageUrl || '',
    pixQrDataUrl: order.pixQrDataUrl || '',
    pixExpiresAt: order.pixExpiresAt || '',
    paymentResponseMessage: order.paymentResponseMessage || '',
    paidAt: order.paidAt || '',
    fulfilledAt: order.fulfilledAt || '',
    createdAt: order.createdAt || ''
  };
}

async function fetchPixQrDataUrl(qrUrl, token) {
  if (!qrUrl || typeof qrUrl !== 'string') return '';
  try {
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await fetch(qrUrl, { headers, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return '';
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || buf.length > 512 * 1024) return '';
    const ctype = res.headers.get('content-type') || 'image/png';
    if (ctype.includes('text/plain')) {
      const txt = buf.toString('utf8').trim();
      return txt.startsWith('data:') ? txt : `data:image/png;base64,${txt}`;
    }
    return `data:${ctype.split(';')[0]};base64,${buf.toString('base64')}`;
  } catch {
    return '';
  }
}

function fulfillFiatOrder(order, summary) {
  if (!order) return { order: null, newlyFulfilled: false };
  const nextStatus = String((summary && summary.status) || order.status || 'WAITING').toUpperCase();
  order.status = nextStatus;
  if (summary) {
    if (summary.pagbankOrderId) order.pagbankOrderId = summary.pagbankOrderId;
    if (summary.chargeId) order.chargeId = summary.chargeId;
    if (summary.paymentResponseMessage) order.paymentResponseMessage = summary.paymentResponseMessage;
    if (summary.pixCopyPaste) order.pixCopyPaste = summary.pixCopyPaste;
    if (summary.pixQrImageUrl) order.pixQrImageUrl = summary.pixQrImageUrl;
    if (summary.pixExpiresAt) order.pixExpiresAt = summary.pixExpiresAt;
  }
  order.updatedAt = new Date().toISOString();

  let newlyFulfilled = false;
  if (nextStatus === 'PAID') {
    order.paidAt = order.paidAt || new Date().toISOString();
    if (!order.fulfilled) {
      const item = FIAT_CATALOG[order.itemId] || CATALOG[order.itemId];
      order.fulfilled = true;
      order.fulfilledAt = new Date().toISOString();
      newlyFulfilled = true;

      if (item && order.userId) {
        const social = readSocial();
        const user = social.users[order.userId];
        if (user) {
          if (!user.fiatEntitlements || typeof user.fiatEntitlements !== 'object') {
            user.fiatEntitlements = {
              goldGranted: 0,
              ownedItems: [],
              unlockedEmblems: [],
              goldBoostPct: 0,
              vipFrame: false,
              paidOrderIds: []
            };
          }
          const ent = user.fiatEntitlements;
          if (!Array.isArray(ent.paidOrderIds)) ent.paidOrderIds = [];
          if (!ent.paidOrderIds.includes(order.id)) {
            ent.paidOrderIds.push(order.id);
            if (item.gold) ent.goldGranted = Number(ent.goldGranted || 0) + Number(item.gold);
            if (item.oneTime) {
              if (!Array.isArray(ent.ownedItems)) ent.ownedItems = [];
              if (!ent.ownedItems.includes(item.id)) ent.ownedItems.push(item.id);
            }
            if (item.emblemUnlock) {
              if (!Array.isArray(ent.unlockedEmblems)) ent.unlockedEmblems = [];
              if (!ent.unlockedEmblems.includes(item.emblemUnlock)) ent.unlockedEmblems.push(item.emblemUnlock);
            }
            if (item.goldBoostPct && item.goldBoostPct > Number(ent.goldBoostPct || 0)) {
              ent.goldBoostPct = item.goldBoostPct;
            }
            if (item.vipFrame || item.category === 'vip') {
              ent.vipFrame = true;
            }
            social.users[user.id] = user;
            saveSocial(social);
          }
        }
      }
    }
  }

  fiatStore.save(order);

  if (newlyFulfilled) {
    const targets = [order.userId, order.accountKey].filter(Boolean);
    if (targets.length > 0) {
      notifyUsers(targets, 'order_paid', {
        order: sanitizeFiatOrderForClient(order)
      });
    }
  }

  return { order, newlyFulfilled };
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

const auth0JwksCache = { keys: null, fetchedAt: 0, domain: '' };

async function getAuth0Jwks(domain) {
  const now = Date.now();
  if (auth0JwksCache.keys && auth0JwksCache.domain === domain && now - auth0JwksCache.fetchedAt < 3600000) {
    return auth0JwksCache.keys;
  }
  const scheme = domain.startsWith('127.0.0.1:') ? 'http' : 'https';
  const res = await fetch(`${scheme}://${domain}/.well-known/jwks.json`);
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  if (!data || !Array.isArray(data.keys)) return null;
  auth0JwksCache.keys = data.keys;
  auth0JwksCache.domain = domain;
  auth0JwksCache.fetchedAt = now;
  return data.keys;
}

async function verifyAuth0IdToken(idToken, domain) {
  try {
    if (typeof idToken !== 'string' || !idToken.trim() || !domain) return null;
    const parts = idToken.trim().split('.');
    if (parts.length !== 3) return null;
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (!header || header.alg !== 'RS256' || !payload || !payload.sub) return null;
    const expectedIssHttps = `https://${domain}/`;
    const expectedIssHttp = `http://${domain}/`;
    if (payload.iss && payload.iss !== expectedIssHttps && payload.iss !== expectedIssHttp) return null;
    if (payload.exp && Number(payload.exp) * 1000 < Date.now() - 60000) return null;
    const keys = await getAuth0Jwks(domain);
    if (!keys || !keys.length) return null;
    const jwk = header.kid ? keys.find((k) => k.kid === header.kid) : keys[0];
    if (!jwk) return null;
    const pubKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    const sig = Buffer.from(parts[2], 'base64url');
    const valid = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), pubKey, sig);
    return valid ? payload : null;
  } catch {
    return null;
  }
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

function renderLegalPage(kind) {
  const isTerms = kind === 'terms';
  const pageTitle = isTerms ? 'Termos de Serviço — Guerra de Clãs' : 'Política de Privacidade — Guerra de Clãs';
  const heading = isTerms ? 'Termos de Serviço' : 'Política de Privacidade';
  const subtitle = isTerms
    ? 'Regras de uso do jogo Guerra de Clãs, contas sociais e transações na Pi Network.'
    : 'Como o Guerra de Clãs coleta, utiliza e protege os dados dos jogadores.';
  const updatedAt = '26 de dezembro de 2026';

  const bodyHtml = isTerms
    ? `
      <section aria-labelledby="t-aceitacao">
        <h2 id="t-aceitacao">1. Aceitação dos Termos</h2>
        <p>Ao acessar ou jogar <strong>Guerra de Clãs</strong> pelo site oficial, pelo Pi Browser ou pelo aplicativo Android, você concorda com estes Termos de Serviço. Caso não concorde com qualquer condição, interrompa o uso do jogo.</p>
      </section>
      <section aria-labelledby="t-licenca">
        <h2 id="t-licenca">2. Natureza do Serviço e Licença de Uso</h2>
        <p><strong>Guerra de Clãs</strong> é um jogo gratuito de estratégia em tempo real com progressão de cartas, campanhas contra clãs, lista de amigos, duelos e chat ao vivo. Concedemos a você uma licença pessoal, não exclusiva, revogável e intransferível para usufruir do jogo para fins de entretenimento.</p>
      </section>
      <section aria-labelledby="t-contas">
        <h2 id="t-contas">3. Contas de Jogador e Autenticação</h2>
        <ul>
          <li>Você pode jogar como convidado ou criar uma conta usando usuário e senha, autenticação via <strong>Pi Network</strong> ou vinculação social via <strong>Google</strong>, <strong>Facebook</strong> e <strong>X (Twitter)</strong> (processada por OAuth 2.0 PKCE via Auth0).</li>
          <li>Você é responsável por manter a confidencialidade do seu acesso e pelas atividades realizadas na sua conta.</li>
          <li>É proibido tentar burlar mecanismos de autenticação, explorar falhas no servidor ou falsificar identidades de outros comandantes.</li>
        </ul>
      </section>
      <section aria-labelledby="t-compras">
        <h2 id="t-compras">4. Compras na Pi Network e Itens Virtuais</h2>
        <ul>
          <li>As compras com criptomoeda <strong>Pi (π)</strong> na Loja do Clã (<em>Punhado de Ouro</em>, <em>Baú do Tesouro</em>, <em>Cofre Real</em>, <em>Baú de Guerra</em>, <em>Pacote Fundador</em> e <em>Passe do Clã VIP</em>) são processadas exclusivamente dentro do <strong>Pi Browser</strong> utilizando o SDK oficial da Pi Network com validação e conclusão no servidor.</li>
          <li>Todos os itens adquiridos no jogo (Ouro, evoluções de cartas, emblemas, molduras e bônus de batalha) são bens digitais virtuais vinculados ao uso dentro do aplicativo, sem valor monetário fora do jogo.</li>
          <li>Depois que uma transação é assinada na Pi Wallet e confirmada na blockchain da Pi Network, a entrega é definitiva e não reembolsável, salvo em caso de falha técnica na entrega, hipótese em que o servidor realiza a recuperação automática de pedidos concluídos.</li>
        </ul>
      </section>
      <section aria-labelledby="t-conduta">
        <h2 id="t-conduta">5. Conduta no Chat ao Vivo e Duelos</h2>
        <p>No Chat Global, Chat do Clã, Mensagens Diretas e Pedidos de Amizade, não é permitido enviar spam, conteúdo ilegal, ofensivo, assédio, golpes ou links maliciosos. O servidor aplica controles automáticos de frequência (rate limit) e pode suspender contas que violem estas regras.</p>
      </section>
      <section aria-labelledby="t-disponibilidade">
        <h2 id="t-disponibilidade">6. Disponibilidade, Alterações e Contato</h2>
        <p>O serviço é fornecido "no estado em que se encontra", podendo passar por manutenções, balanceamentos de cartas e atualizações de versão. Podemos atualizar estes Termos periodicamente mantendo a data de revisão nesta página. Dúvidas ou solicitações podem ser enviadas pelo repositório oficial em <a href="https://github.com/carlossantana266-eng/guerra-de-clas" rel="noopener noreferrer">github.com/carlossantana266-eng/guerra-de-clas</a>.</p>
      </section>
    `
    : `
      <section aria-labelledby="p-visao">
        <h2 id="p-visao">1. Visão Geral</h2>
        <p>Esta Política de Privacidade descreve quais informações são tratadas quando você utiliza o jogo <strong>Guerra de Clãs</strong> no site web, no Pi Browser ou no APK Android offline.</p>
      </section>
      <section aria-labelledby="p-dados">
        <h2 id="p-dados">2. Dados Coletados</h2>
        <ul>
          <li><strong>Dados de perfil e jogo:</strong> nome de usuário, código de amigo (<code>#GDC-...</code>), nome e emblema do clã, coroas conquistadas e progresso de partidas sincronizados com sua conta.</li>
          <li><strong>Login tradicional:</strong> nome de usuário e hash criptográfico da senha (<code>scrypt</code> com salt aleatório — nunca armazenamos senhas em texto puro).</li>
          <li><strong>Login via Pi Network:</strong> identificador único (<code>uid</code>) e nome de usuário Pioneer validados diretamente na API oficial da Pi Network (<code>/v2/me</code>).</li>
          <li><strong>Login social (Google, Facebook e X):</strong> identificador de usuário (<code>sub</code>), apelido ou nome público e, quando fornecido pelo provedor via Auth0, endereço de e-mail usado apenas para identificar e vincular sua conta no jogo. Nunca recebemos nem armazenamos sua senha dessas redes sociais.</li>
          <li><strong>Pagamentos Pi:</strong> identificador da ordem (<code>paymentId</code>), hash da transação (<code>txid</code>), produto selecionado e <code>uid</code> para aprovar, concluir e restaurar entregas. Nunca acessamos chaves privadas ou frases-semente da sua carteira Pi.</li>
          <li><strong>Social e Chat ao Vivo:</strong> lista de amigos, convites enviados/recebidos e mensagens publicadas nos canais Global, Clã e Mensagens Diretas.</li>
        </ul>
      </section>
      <section aria-labelledby="p-local">
        <h2 id="p-local">3. Armazenamento Local no Dispositivo</h2>
        <p>Utilizamos <code>localStorage</code>, <code>sessionStorage</code> e cache de Service Worker apenas para salvar seu baralho, Ouro, idioma selecionado (PT/EN/ES), token de sessão, histórico local de compras, estado temporário PKCE de autenticação e suporte ao modo offline no APK Android.</p>
      </section>
      <section aria-labelledby="p-compartilhamento">
        <h2 id="p-compartilhamento">4. Compartilhamento com Terceiros</h2>
        <p>Não vendemos nem alugamos dados pessoais. As informações trafegam apenas para os provedores técnicos indispensáveis ao funcionamento do jogo:</p>
        <ul>
          <li><strong>Pi Network Platform API</strong> — validação de identidade Pioneer e aprovação/conclusão de pagamentos em Pi;</li>
          <li><strong>Auth0</strong> — autenticação OAuth 2.0 com PKCE quando você escolhe entrar com Google, Facebook ou X;</li>
          <li><strong>Render &amp; GitHub Pages</strong> — hospedagem segura (HTTPS) do aplicativo web e do servidor de API/Chat.</li>
        </ul>
      </section>
      <section aria-labelledby="p-direitos">
        <h2 id="p-direitos">5. Segurança, Retenção e Seus Direitos</h2>
        <p>Tokens de sessão são assinados com HMAC-SHA256 e comunicações de rede utilizam HTTPS. Você pode encerrar sua sessão a qualquer momento em <em>Conta &amp; Login → Sair da Conta</em> ou limpar os dados locais no navegador/aparelho. Para solicitar exclusão de registros armazenados no servidor, abra uma solicitação no repositório oficial <a href="https://github.com/carlossantana266-eng/guerra-de-clas" rel="noopener noreferrer">github.com/carlossantana266-eng/guerra-de-clas</a> informando seu nome de usuário ou código de amigo.</p>
      </section>
      <section aria-labelledby="p-atualizacoes">
        <h2 id="p-atualizacoes">6. Atualizações desta Política</h2>
        <p>Podemos atualizar esta Política de Privacidade conforme novas funcionalidades forem adicionadas ao Guerra de Clãs, indicando sempre a data da última revisão no topo desta página.</p>
      </section>
    `;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#1e3a2a" />
  <link rel="icon" type="image/png" href="/icons/favicon-64.png" />
  <title>${pageTitle}</title>
  <style>
    :root {
      color-scheme: light;
      --bg-deep: #1b2e22;
      --bg-forest: #243e2d;
      --parchment: #f6eedc;
      --parchment-border: #cbb484;
      --ink: #241a0d;
      --ink-muted: #5c4932;
      --gold: #d49b24;
      --royal: #1c4c9c;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      line-height: 1.65;
      color: var(--ink);
      background: linear-gradient(180deg, var(--bg-deep) 0%, var(--bg-forest) 100%);
      padding: 1.25rem;
    }
    .skip-link {
      position: absolute;
      left: -9999px;
      top: 0;
      background: var(--gold);
      color: #1c1306;
      font-weight: 700;
      padding: 0.5rem 0.9rem;
      border-radius: 0.5rem;
      text-decoration: none;
    }
    .skip-link:focus {
      left: 1rem;
      top: 1rem;
      z-index: 10;
    }
    .wrap {
      max-width: 72ch;
      margin: 0 auto;
      background: var(--parchment);
      border: 2px solid var(--parchment-border);
      border-radius: 16px;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35);
      overflow: hidden;
    }
    header {
      background: linear-gradient(180deg, #274432 0%, #1d3325 100%);
      color: #fdf6e6;
      padding: 1.4rem 1.6rem;
      border-bottom: 3px solid var(--gold);
    }
    .brand-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 0.9rem;
    }
    .brand-name {
      font-weight: 800;
      font-size: 1.05rem;
      letter-spacing: 0.02em;
      color: #ffd666;
    }
    nav ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    nav a {
      display: inline-block;
      padding: 0.35rem 0.75rem;
      border-radius: 999px;
      font-size: 0.88rem;
      font-weight: 600;
      text-decoration: none;
      color: #fdf6e6;
      background: rgba(255, 255, 255, 0.12);
      border: 1px solid rgba(255, 255, 255, 0.22);
    }
    nav a[aria-current="page"] {
      background: #ffd666;
      color: #241a0d;
      border-color: #ffd666;
    }
    h1 {
      margin: 0 0 0.35rem;
      font-size: clamp(1.5rem, 3vw, 1.95rem);
      line-height: 1.25;
    }
    .subtitle {
      margin: 0;
      color: #e6dcc7;
      font-size: 0.96rem;
    }
    .meta {
      margin: 0.55rem 0 0;
      font-size: 0.84rem;
      color: #d6caa9;
    }
    main {
      padding: 1.5rem 1.6rem 1.75rem;
    }
    section + section {
      margin-top: 1.4rem;
      padding-top: 1.15rem;
      border-top: 1px solid rgba(102, 82, 57, 0.22);
    }
    h2 {
      margin: 0 0 0.55rem;
      font-size: 1.15rem;
      color: #1c3a28;
    }
    p { margin: 0 0 0.75rem; }
    ul {
      margin: 0.25rem 0 0.75rem;
      padding-left: 1.25rem;
    }
    li + li { margin-top: 0.45rem; }
    code {
      background: rgba(102, 82, 57, 0.12);
      padding: 0.1rem 0.35rem;
      border-radius: 4px;
      font-size: 0.9em;
    }
    a { color: var(--royal); }
    a:focus-visible {
      outline: 3px solid var(--gold);
      outline-offset: 2px;
    }
    footer {
      padding: 1rem 1.6rem 1.25rem;
      background: #eadcc0;
      border-top: 1px solid var(--parchment-border);
      font-size: 0.88rem;
      color: var(--ink-muted);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0.5rem;
    }
    @media (max-width: 520px) {
      body { padding: 0.7rem; }
      header, main, footer { padding-left: 1.1rem; padding-right: 1.1rem; }
    }
  </style>
</head>
<body>
  <a class="skip-link" href="#main-content">Ir para o conteúdo principal</a>
  <div class="wrap">
    <header>
      <div class="brand-row">
        <span class="brand-name">🛡️ Guerra de Clãs</span>
        <nav aria-label="Documentos legais e jogo">
          <ul>
            <li><a href="/">Jogar Agora</a></li>
            <li><a href="/termos"${isTerms ? ' aria-current="page"' : ''}>Termos de Serviço</a></li>
            <li><a href="/privacidade"${!isTerms ? ' aria-current="page"' : ''}>Política de Privacidade</a></li>
          </ul>
        </nav>
      </div>
      <h1>${heading}</h1>
      <p class="subtitle">${subtitle}</p>
      <p class="meta">Última atualização: ${updatedAt}</p>
    </header>
    <main id="main-content" tabindex="-1">
      ${bodyHtml}
    </main>
    <footer>
      <span>Guerra de Clãs — Estratégia Medieval &amp; Pi Network</span>
      <span><a href="/termos">Termos</a> · <a href="/privacidade">Privacidade</a></span>
    </footer>
  </div>
</body>
</html>`;
}

function renderMediaPage() {
  const logoItem = {
    url: '/logo-pi-1024.png',
    file: 'logo-pi-1024.png',
    title: 'Logo Principal — Pi Developer Portal (1024×1024)',
    meta: '1024×1024 px · 883 KB (0,90 MB) · PNG RGB'
  };
  const squares = [
    { file: 'guerra-de-clas-1-icone-400x400.png', title: 'Escudo Oficial (400×400)', meta: '400x400 px · ~311 KB · PNG' },
    { file: 'guerra-de-clas-2-arena-400x400.png', title: 'Arena Medieval (400×400)', meta: '400x400 px · ~316 KB · PNG' },
    { file: 'guerra-de-clas-3-tesouro-400x400.png', title: 'Baú Real e Cartas (400×400)', meta: '400x400 px · ~314 KB · PNG' }
  ];
  const previews = [
    { file: 'guerra-de-clas-1-inicio-750x1500.png', title: 'Tela Inicial Mainnet (750×1500)', meta: '750x1500 px · ~135 KB · PNG' },
    { file: 'guerra-de-clas-2-batalha-750x1500.png', title: 'Batalha na Arena (750×1500)', meta: '750x1500 px · ~88 KB · PNG' },
    { file: 'guerra-de-clas-3-loja-750x1500.png', title: 'Loja do Clã Pi (750×1500)', meta: '750x1500 px · ~86 KB · PNG' }
  ];
  const card = (item, cls) => {
    const src = item.url || `/midia/${item.file}`;
    return `
    <article class="m-card">
      <img src="${src}" alt="${item.title}" class="m-thumb ${cls}" />
      <div class="m-info">
        <h3>${item.title}</h3>
        <p>${item.meta}</p>
        <a class="m-dl" href="${src}?download=1" download="${item.file}">Baixar PNG original</a>
      </div>
    </article>`;
  };

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#1e3a2a" />
  <link rel="icon" type="image/png" href="/icons/favicon-64.png" />
  <title>Imagens Pi Developer Portal — Guerra de Clãs</title>
  <style>
    :root { --bg: #1b2e22; --parchment: #f6eedc; --border: #cbb484; --ink: #241a0d; --gold: #e6b333; --royal: #1c4c9c; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; color: var(--ink); background: var(--bg); padding: 1rem; line-height: 1.5; }
    .wrap { max-width: 760px; margin: 0 auto; background: var(--parchment); border: 2px solid var(--border); border-radius: 16px; overflow: hidden; }
    header { background: #203929; color: #fdf6e6; padding: 1.25rem 1.4rem; border-bottom: 3px solid var(--gold); }
    header h1 { margin: 0 0 0.25rem; font-size: 1.35rem; color: #ffd666; }
    header p { margin: 0; font-size: 0.92rem; color: #e6dcc7; }
    main { padding: 1.25rem 1.4rem; }
    h2 { margin: 0 0 0.85rem; font-size: 1.08rem; color: #1c3a28; }
    section + section { margin-top: 1.5rem; padding-top: 1.2rem; border-top: 1px solid rgba(102,82,57,0.22); }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0.9rem; }
    .m-card { background: #fffaf0; border: 1px solid var(--border); border-radius: 12px; padding: 0.75rem; display: flex; flex-direction: column; gap: 0.6rem; }
    .m-thumb { width: 100%; height: auto; border-radius: 8px; border: 1px solid rgba(0,0,0,0.12); background: #1b2e22; }
    .m-thumb.sq { aspect-ratio: 1 / 1; object-fit: cover; }
    .m-thumb.pv { aspect-ratio: 1 / 2; object-fit: contain; }
    .m-info h3 { margin: 0 0 0.2rem; font-size: 0.94rem; }
    .m-info p { margin: 0 0 0.55rem; font-size: 0.82rem; color: #5c4932; }
    .m-dl { display: inline-block; padding: 0.48rem 0.8rem; border-radius: 8px; background: var(--royal); color: #fff; font-weight: 700; font-size: 0.85rem; text-decoration: none; }
    footer { padding: 0.9rem 1.4rem; background: #eadcc0; font-size: 0.86rem; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <h1>🛡️ Imagens Oficiais para o Pi Develop</h1>
      <p>Toque em <strong>Baixar PNG original</strong> para salvar o arquivo exato sem compressão do navegador.</p>
    </header>
    <main>
      <section>
        <h2>App Icon / Logo Principal (1024×1024 px · máx. 1 MB)</h2>
        <div class="grid">${card(logoItem, 'sq')}</div>
      </section>
      <section>
        <h2>Intro Preview Image (400×400 px · máx. 1 MB)</h2>
        <div class="grid">${squares.map((s) => card(s, 'sq')).join('')}</div>
      </section>
      <section>
        <h2>Previews (750×1500 px · máx. 1 MB)</h2>
        <div class="grid">${previews.map((p) => card(p, 'pv')).join('')}</div>
      </section>
    </main>
    <footer>
      <span>Guerra de Clãs v1.0.0</span>
      <span><a href="/">Abrir Jogo</a> · <a href="/termos">Termos</a> · <a href="/privacidade">Privacidade</a></span>
    </footer>
  </div>
</body>
</html>`;
}

function sendHtml(res, status, html) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache'
  });
  res.end(html);
}

function serveStatic(reqPath, res, forceDownload) {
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
    const headers = {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': isVolatile ? 'no-cache' : 'public, max-age=3600'
    };
    if (forceDownload) {
      headers['Content-Disposition'] = `attachment; filename="${path.basename(resolved)}"`;
    }
    res.writeHead(200, headers);
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  res._corsAllowOrigin = resolveCorsOrigin(req);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': res._corsAllowOrigin,
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization,Accept,Origin,X-Requested-With,X-GDC-Client,X-GDC-Platform,X-GDC-Runtime',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin, Access-Control-Request-Headers, Access-Control-Request-Method'
    });
    res.end();
    return;
  }

  try {
    if (req.method === 'GET' && pathname === '/health') {
      const pbCfg = getPagBankConfig();
      sendJson(res, 200, {
        ok: true,
        version: APP_VERSION,
        service: 'guerra-de-clas-pi-backend',
        piApiConfigured: Boolean(PI_API_KEY),
        validationKeyConfigured: Boolean(PI_VALIDATION_KEY),
        auth0Configured: Boolean(AUTH0_DOMAIN),
        adminConfigured: parseAdminUsersSet(process.env.ADMIN_USERS).size > 0,
        pagbankConfigured: Boolean(pbCfg.token),
        pagbankEnv: pbCfg.env,
        features: ['pi-payments', 'auth', 'social-auth', 'friends', 'live-chat', 'match-chat', 'webrtc-voice', 'moderation', 'admin-grant', 'apk-pagbank', 'ranking', 'pvp-duel']
      });
      return;
    }

    if (req.method === 'GET' && (pathname === '/termos' || pathname === '/termos/')) {
      sendHtml(res, 200, renderLegalPage('terms'));
      return;
    }

    if (req.method === 'GET' && (pathname === '/privacidade' || pathname === '/privacidade/')) {
      sendHtml(res, 200, renderLegalPage('privacy'));
      return;
    }

    if (req.method === 'GET' && (pathname === '/midia' || pathname === '/midia/')) {
      sendHtml(res, 200, renderMediaPage());
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/midia/')) {
      serveStatic(pathname, res, url.searchParams.get('download') === '1');
      return;
    }

    if (req.method === 'GET' && (pathname === '/logo-pi-1024.png' || pathname === '/logo-pi-1024.png/')) {
      serveStatic('/logo-pi-1024.png', res, url.searchParams.get('download') === '1');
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
      if (parseAdminUsersSet(process.env.ADMIN_USERS).has(normalizeAdminToken(lower))) {
        sendJson(res, 403, { error: 'Este nome de usuário é reservado.' });
        return;
      }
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
      sendJson(res, 201, { ok: true, token, user: publicUser(user, getOnlineUserIds(), true) });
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
      sendJson(res, 200, { ok: true, token, user: publicUser(user, getOnlineUserIds(), true) });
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
        user.piUid = me.data.uid;
        user.username = sanitizeUsername(me.data.username || user.username);
        user.usernameLower = user.username.toLowerCase();
      }
      social.users[piId] = user;
      saveSocial(social);
      const token = signToken({ uid: piId });
      sendJson(res, 200, { ok: true, token, user: publicUser(user, getOnlineUserIds(), true) });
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
      let idClaims = null;
      if (typeof body.idToken === 'string' && body.idToken.trim()) {
        const verifiedId = await verifyAuth0IdToken(body.idToken, AUTH0_DOMAIN);
        if (verifiedId && String(verifiedId.sub) === sub) {
          idClaims = verifiedId;
        }
      }

      let provider = SOCIAL_PROVIDERS.has(body.provider) ? body.provider : 'google';
      if (sub.startsWith('google-oauth2|')) provider = 'google';
      else if (sub.startsWith('facebook|')) provider = 'facebook';
      else if (sub.startsWith('twitter|')) provider = 'x';

      const emailFromProfile = typeof profile.email === 'string'
        ? profile.email
        : (Array.isArray(profile.emails) && profile.emails[0]
          ? (typeof profile.emails[0] === 'string' ? profile.emails[0] : profile.emails[0].value)
          : '');
      const emailFromId = idClaims && typeof idClaims.email === 'string' ? idClaims.email : '';
      let verifiedEmail = '';
      if (emailFromProfile && emailFromProfile.trim() && profile.email_verified !== false) {
        verifiedEmail = emailFromProfile.trim().toLowerCase();
      } else if (emailFromId && emailFromId.trim() && idClaims.email_verified !== false) {
        verifiedEmail = emailFromId.trim().toLowerCase();
      }

      const handleCandidate = profile.nickname
        || (idClaims && idClaims.nickname)
        || profile.preferred_username
        || (idClaims && idClaims.preferred_username)
        || profile.username
        || '';
      const rawHandle = typeof handleCandidate === 'string'
        ? String(handleCandidate).trim().replace(/^@+/, '').toLowerCase()
        : '';
      const fullNameCandidate = profile.name || (idClaims && idClaims.name) || '';
      const rawFullName = typeof fullNameCandidate === 'string' ? fullNameCandidate.trim().toLowerCase() : '';

      const uid = `oa_${provider}_${crypto.createHash('sha1').update(sub).digest('hex').slice(0, 12)}`;
      const social = readSocial();
      let user = social.users[uid];
      const rawName = handleCandidate || fullNameCandidate || (verifiedEmail ? verifiedEmail.split('@')[0] : provider);
      if (!user) {
        const username = ensureUniqueUsername(social, rawName, uid);
        user = {
          id: uid,
          username,
          usernameLower: username.toLowerCase(),
          friendCode: makeFriendCode(uid),
          provider,
          oauthSub: sub,
          email: verifiedEmail || undefined,
          oauthEmail: verifiedEmail || undefined,
          oauthHandle: rawHandle || undefined,
          oauthName: rawFullName || undefined,
          clanName: typeof body.clanName === 'string' && body.clanName.trim() ? body.clanName.trim().slice(0, 20) : 'Clã Escudo Azul',
          clanEmblem: typeof body.clanEmblem === 'string' && body.clanEmblem.trim() ? body.clanEmblem.trim().slice(0, 4) : '🛡️',
          crowns: Number(body.crowns || 0),
          isPi: false,
          createdAt: new Date().toISOString()
        };
      } else {
        user.oauthSub = sub;
        if (verifiedEmail) {
          user.oauthEmail = verifiedEmail;
          user.email = verifiedEmail;
        }
        if (rawHandle) user.oauthHandle = rawHandle;
        if (rawFullName) user.oauthName = rawFullName;
      }
      social.users[uid] = user;
      saveSocial(social);
      const token = signToken({ uid });
      const pub = publicUser(user, getOnlineUserIds(), true);
      sendJson(res, 200, { ok: true, token, isAdmin: pub.isAdmin, user: pub });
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
      sendJson(res, 200, { ok: true, token, user: publicUser(user, getOnlineUserIds(), true) });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/auth/me') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      const pubUser = publicUser(ctx.user, getOnlineUserIds(), true);
      sendJson(res, 200, {
        ok: true,
        isAdmin: Boolean(pubUser.isAdmin),
        adminGrant: pubUser.isAdmin ? adminGrantsPayload() : null,
        user: pubUser,
        moderation: modStore.getSubjectStatus({ userId: ctx.user.id, username: ctx.user.username })
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/link-code') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      const now = Date.now();
      for (const [k, v] of sessionLinkCodes.entries()) {
        if (!v || v.expiresAt <= now) sessionLinkCodes.delete(k);
      }
      if (sessionLinkCodes.size > 300) sessionLinkCodes.clear();
      const code = `GDC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      sessionLinkCodes.set(code, {
        uid: ctx.user.id,
        provider: ctx.user.provider || (ctx.user.isPi ? 'pi' : 'server'),
        expiresAt: now + 10 * 60 * 1000
      });
      sendJson(res, 200, {
        ok: true,
        code,
        expiresInSec: 600
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/link-code/exchange') {
      const body = await readJsonBody(req);
      const rawCode = String(body.code || '').trim().toUpperCase().replace(/\s+/g, '');
      const cleanCode = rawCode.startsWith('GDC-') ? rawCode : `GDC-${rawCode.replace(/^GDC/, '')}`;
      const entry = sessionLinkCodes.get(cleanCode);
      if (!entry || entry.expiresAt <= Date.now()) {
        sessionLinkCodes.delete(cleanCode);
        sendJson(res, 401, { error: 'Código de sessão inválido ou expirado.' });
        return;
      }
      sessionLinkCodes.delete(cleanCode);
      const social = readSocial();
      const user = social.users[entry.uid];
      if (!user) {
        sendJson(res, 404, { error: 'Conta não encontrada para este código.' });
        return;
      }
      const token = signToken({ uid: user.id });
      const pub = publicUser(user, getOnlineUserIds(), true);
      sendJson(res, 200, {
        ok: true,
        token,
        isAdmin: Boolean(pub.isAdmin),
        provider: entry.provider || pub.provider || 'server',
        user: pub
      });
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
      if (typeof body.trophies === 'number' && Number.isFinite(body.trophies) && body.trophies >= 0) {
        ctx.user.trophies = Math.min(99999, Math.max(defaultUserTrophies(ctx.user), Math.floor(body.trophies)));
      }
      if (typeof body.wins === 'number' && Number.isFinite(body.wins) && body.wins >= 0) {
        ctx.user.wins = Math.min(99999, Math.max(defaultUserWins(ctx.user), Math.floor(body.wins)));
      }
      if (Array.isArray(body.deck) && body.deck.length) {
        ctx.user.deck = sanitizeDuelDeck(body.deck);
      }
      ctx.social.users[ctx.user.id] = ctx.user;
      saveSocial(ctx.social);
      sendJson(res, 200, { ok: true, user: publicUser(ctx.user, getOnlineUserIds(), true) });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/ranking') {
      const session = getAuthSession(req);
      const social = readSocial();
      const online = getOnlineUserIds();
      const rows = Object.values(social.users || {}).map((u) => ({
        id: u.id,
        username: u.username,
        clanName: u.clanName || 'Clã Escudo Azul',
        clanEmblem: u.clanEmblem || '🛡️',
        trophies: defaultUserTrophies(u),
        crowns: Number(u.crowns || 0),
        wins: defaultUserWins(u),
        isPi: Boolean(u.isPi),
        isBot: Boolean(u.isBot),
        online: Boolean(u.isBot || online.has(u.id))
      }));
      rows.sort((a, b) => (
        b.trophies - a.trophies ||
        b.crowns - a.crowns ||
        b.wins - a.wins ||
        String(a.username || '').localeCompare(String(b.username || ''))
      ));
      const ranked = rows.map((r, i) => ({ ...r, rank: i + 1 }));
      const self = session ? (ranked.find((r) => r.id === session.uid) || null) : null;
      sendJson(res, 200, {
        ok: true,
        total: ranked.length,
        leaderboard: ranked.slice(0, 50),
        self
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/admin/grant') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      if (!isUserAdmin(ctx.user)) {
        sendJson(res, 403, { error: 'Acesso restrito ao administrador do jogo.' });
        return;
      }
      ctx.user.adminGrantedAt = ctx.user.adminGrantedAt || new Date().toISOString();
      ctx.social.users[ctx.user.id] = ctx.user;
      saveSocial(ctx.social);
      sendJson(res, 200, {
        ok: true,
        isAdmin: true,
        grant: adminGrantsPayload(),
        user: publicUser(ctx.user, getOnlineUserIds(), true)
      });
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
        self: publicUser(ctx.user, online, true),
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

    // ========== REAL-TIME ONLINE PVP DUELS (SSE + REST) ==========
    if (req.method === 'POST' && pathname === '/api/duel/queue') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      cleanupPvpState();
      const body = await readJsonBody(req);
      const action = String(body.action || 'join').trim().toLowerCase();
      if (action === 'leave' || action === 'cancel') {
        pvpQueue.delete(ctx.user.id);
        sendJson(res, 200, { ok: true, queued: false, queueSize: pvpQueue.size });
        return;
      }

      const selfEntry = {
        userId: ctx.user.id,
        username: ctx.user.username,
        clanName: ctx.user.clanName || 'Clã Escudo Azul',
        clanEmblem: ctx.user.clanEmblem || '🛡️',
        trophies: defaultUserTrophies(ctx.user),
        deck: sanitizeDuelDeck(body.deck || ctx.user.deck),
        joinedAt: Date.now()
      };

      const online = getOnlineUserIds();
      let matchEntry = null;
      for (const candidate of pvpQueue.values()) {
        if (candidate.userId === ctx.user.id) continue;
        if (online.has(candidate.userId) || Date.now() - candidate.joinedAt < 45000) {
          matchEntry = candidate;
          break;
        }
      }

      if (matchEntry) {
        pvpQueue.delete(matchEntry.userId);
        pvpQueue.delete(ctx.user.id);
        const duelId = `duel_${crypto.randomBytes(6).toString('hex')}`;
        const duel = {
          id: duelId,
          p1: matchEntry,
          p2: selfEntry,
          status: 'active',
          seed: Math.floor(Math.random() * 1000000000),
          createdAt: Date.now(),
          settled: false
        };
        activeDuels.set(duelId, duel);
        const payloadForP1 = buildDuelStartPayload(duel, matchEntry.userId, selfEntry);
        const payloadForP2 = buildDuelStartPayload(duel, selfEntry.userId, matchEntry);
        notifyUsers([matchEntry.userId], 'duel_start', payloadForP1);
        notifyUsers([selfEntry.userId], 'duel_start', payloadForP2);
        sendJson(res, 200, { ok: true, matched: true, duel: payloadForP2 });
        return;
      }

      pvpQueue.set(ctx.user.id, selfEntry);
      sendJson(res, 200, { ok: true, matched: false, queued: true, queueSize: pvpQueue.size });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/duel/invite') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      cleanupPvpState();
      const body = await readJsonBody(req);
      const targetId = String(body.toUserId || body.targetId || '').trim();
      if (!targetId || targetId === ctx.user.id) {
        sendJson(res, 400, { error: 'Adversário inválido.' });
        return;
      }
      const target = ctx.social.users[targetId];
      if (!target) {
        sendJson(res, 404, { error: 'Jogador não encontrado.' });
        return;
      }
      const online = getOnlineUserIds();
      if (target.isBot) {
        sendJson(res, 200, { ok: true, isBot: true, opponent: publicUser(target, online) });
        return;
      }
      const duelId = `duel_${crypto.randomBytes(6).toString('hex')}`;
      const p1 = {
        userId: ctx.user.id,
        username: ctx.user.username,
        clanName: ctx.user.clanName || 'Clã Escudo Azul',
        clanEmblem: ctx.user.clanEmblem || '🛡️',
        trophies: defaultUserTrophies(ctx.user),
        deck: sanitizeDuelDeck(body.deck || ctx.user.deck),
        joinedAt: Date.now()
      };
      const p2 = {
        userId: target.id,
        username: target.username,
        clanName: target.clanName || 'Clã Escudo Azul',
        clanEmblem: target.clanEmblem || '🛡️',
        trophies: defaultUserTrophies(target),
        deck: sanitizeDuelDeck(target.deck),
        joinedAt: Date.now()
      };
      const duel = {
        id: duelId,
        p1,
        p2,
        status: 'invited',
        seed: Math.floor(Math.random() * 1000000000),
        createdAt: Date.now(),
        settled: false
      };
      activeDuels.set(duelId, duel);
      notifyUsers([target.id], 'duel_invite', {
        duelId,
        from: publicUser(ctx.user, online),
        createdAt: duel.createdAt
      });
      sendJson(res, 200, { ok: true, pending: true, duelId, online: online.has(target.id) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/duel/respond') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      const body = await readJsonBody(req);
      const duelId = String(body.duelId || '').trim();
      const accept = Boolean(body.accept);
      const duel = activeDuels.get(duelId);
      if (!duel || (duel.p2.userId !== ctx.user.id && duel.p1.userId !== ctx.user.id)) {
        sendJson(res, 404, { error: 'Convite de duelo expirado ou inválido.' });
        return;
      }
      if (!accept) {
        activeDuels.delete(duelId);
        const otherId = ctx.user.id === duel.p1.userId ? duel.p2.userId : duel.p1.userId;
        notifyUsers([otherId], 'duel_declined', { duelId, by: ctx.user.username });
        sendJson(res, 200, { ok: true, accepted: false });
        return;
      }
      if (ctx.user.id === duel.p2.userId) {
        duel.p2.deck = sanitizeDuelDeck(body.deck || ctx.user.deck);
      }
      duel.status = 'active';
      const p1Payload = buildDuelStartPayload(duel, duel.p1.userId, duel.p2);
      const p2Payload = buildDuelStartPayload(duel, duel.p2.userId, duel.p1);
      notifyUsers([duel.p1.userId], 'duel_start', p1Payload);
      notifyUsers([duel.p2.userId], 'duel_start', p2Payload);
      sendJson(res, 200, { ok: true, accepted: true, duel: ctx.user.id === duel.p1.userId ? p1Payload : p2Payload });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/duel/action') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      const body = await readJsonBody(req);
      const duelId = String(body.duelId || '').trim();
      const duel = activeDuels.get(duelId);
      if (!duel || duel.status !== 'active') {
        sendJson(res, 404, { error: 'Duelo PvP não encontrado ou encerrado.' });
        return;
      }
      const isP1 = ctx.user.id === duel.p1.userId;
      const isP2 = ctx.user.id === duel.p2.userId;
      if (!isP1 && !isP2) {
        sendJson(res, 403, { error: 'Você não participa deste duelo.' });
        return;
      }
      const opponentId = isP1 ? duel.p2.userId : duel.p1.userId;
      const packet = {
        duelId,
        fromId: ctx.user.id,
        type: String(body.type || 'cast').slice(0, 24),
        cardId: typeof body.cardId === 'string' ? body.cardId.slice(0, 32) : undefined,
        lvl: Math.max(1, Math.min(50, Math.floor(Number(body.lvl || 1)))),
        stars: Math.max(0, Math.min(3, Math.floor(Number(body.stars || 0)))),
        wx: Number.isFinite(Number(body.wx)) ? Math.max(0, Math.min(18, Number(body.wx))) : 9,
        wy: Number.isFinite(Number(body.wy)) ? Math.max(0, Math.min(30, Number(body.wy))) : 20,
        seq: Math.floor(Number(body.seq || 0)),
        pCrowns: body.pCrowns != null ? Math.max(0, Math.min(3, Math.floor(Number(body.pCrowns)))) : undefined,
        eCrowns: body.eCrowns != null ? Math.max(0, Math.min(3, Math.floor(Number(body.eCrowns)))) : undefined,
        ts: Date.now()
      };
      notifyUsers([opponentId], 'duel_action', packet);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/duel/finish') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      const body = await readJsonBody(req);
      const duelId = String(body.duelId || '').trim();
      const duel = activeDuels.get(duelId);
      if (!duel) {
        sendJson(res, 200, { ok: true, alreadyClosed: true, user: publicUser(ctx.user, getOnlineUserIds(), true) });
        return;
      }
      const isP1 = ctx.user.id === duel.p1.userId;
      const isP2 = ctx.user.id === duel.p2.userId;
      if (!isP1 && !isP2) {
        sendJson(res, 403, { error: 'Participação inválida.' });
        return;
      }
      const opponentId = isP1 ? duel.p2.userId : duel.p1.userId;
      const forfeit = Boolean(body.forfeit);
      const myCrowns = forfeit ? 0 : Math.max(0, Math.min(3, Math.floor(Number(body.myCrowns || 0))));
      const enemyCrowns = forfeit ? 3 : Math.max(0, Math.min(3, Math.floor(Number(body.enemyCrowns || 0))));

      let trophyDelta = 0;
      if (!duel.settled) {
        duel.settled = true;
        duel.status = 'ended';
        const social = ctx.social;
        const selfU = social.users[ctx.user.id];
        const oppU = social.users[opponentId];
        if (forfeit || enemyCrowns > myCrowns) {
          trophyDelta = -12;
          if (selfU) selfU.trophies = Math.max(0, defaultUserTrophies(selfU) - 12);
          if (oppU) {
            oppU.trophies = Math.min(99999, defaultUserTrophies(oppU) + 30);
            oppU.wins = defaultUserWins(oppU) + 1;
          }
        } else if (myCrowns > enemyCrowns) {
          trophyDelta = 30;
          if (selfU) {
            selfU.trophies = Math.min(99999, defaultUserTrophies(selfU) + 30);
            selfU.wins = defaultUserWins(selfU) + 1;
          }
          if (oppU) oppU.trophies = Math.max(0, defaultUserTrophies(oppU) - 12);
        } else {
          trophyDelta = 5;
          if (selfU) selfU.trophies = Math.min(99999, defaultUserTrophies(selfU) + 5);
          if (oppU) oppU.trophies = Math.min(99999, defaultUserTrophies(oppU) + 5);
        }
        saveSocial(social);
        notifyUsers([opponentId], 'duel_finish', {
          duelId,
          forfeitBy: forfeit ? ctx.user.id : null,
          opponentCrowns: myCrowns,
          yourCrowns: enemyCrowns,
          ts: Date.now()
        });
      }
      sendJson(res, 200, {
        ok: true,
        trophyDelta,
        user: publicUser(ctx.social.users[ctx.user.id] || ctx.user, getOnlineUserIds(), true)
      });
      return;
    }

    // ========== LIVE CHAT (SSE + REST) ==========
    if (req.method === 'GET' && pathname === '/api/chat/stream') {
      const token = url.searchParams.get('token') || '';
      const session = verifyToken(token);
      const clanParam = (url.searchParams.get('clan') || '').trim().toLowerCase().slice(0, 24);
      const matchParam = cleanMatchRoom(url.searchParams.get('match') || 'arena_geral');
      const accountKeyParam = String(url.searchParams.get('accountKey') || '').trim().slice(0, 80);
      const social = readSocial();
      const user = session ? social.users[session.uid] : null;
      const clanKey = (user && user.clanName ? user.clanName.toLowerCase() : clanParam) || '';
      const subj = subjectForRequest(user, req, url.searchParams.get('name') || '');

      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': res._corsAllowOrigin || CORS_ORIGIN,
        'Vary': 'Origin',
        'X-Accel-Buffering': 'no'
      });

      const client = {
        res,
        userId: user ? user.id : null,
        subjectKey: subj.userId,
        accountKey: accountKeyParam || null,
        username: user ? user.username : subj.username,
        clanKey,
        matchKey: matchParam
      };
      sseClients.add(client);
      sendSseEvent(res, 'hello', {
        online: sseClients.size,
        authenticated: Boolean(user),
        userId: client.userId,
        subjectKey: client.subjectKey,
        moderation: modStore.getSubjectStatus(subj)
      });
      broadcastPresence();

      req.on('close', () => {
        sseClients.delete(client);
        if (client.userId && !getOnlineUserIds().has(client.userId)) {
          pvpQueue.delete(client.userId);
        }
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
      if (rawChannel.startsWith('match:') || rawChannel === 'match') {
        const room = rawChannel.startsWith('match:')
          ? cleanMatchRoom(rawChannel.slice(6))
          : cleanMatchRoom(url.searchParams.get('match') || 'arena_geral');
        const chan = `match:${room}`;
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
      const subj = subjectForRequest(user, req, body.senderName);
      const now = Date.now();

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
      } else if (reqChan === 'match' || reqChan.startsWith('match:')) {
        const room = reqChan.startsWith('match:')
          ? cleanMatchRoom(reqChan.slice(6))
          : cleanMatchRoom(body.matchRoom || 'arena_geral');
        channel = `match:${room}`;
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

      // Moderação rigorosa no servidor ANTES do rate-limit e ANTES de retransmitir/salvar
      const modEval = modStore.evaluateOutgoingChat(subj, text, channel, now);
      if (!modEval.allowed) {
        const st = modEval.status || {};
        if (st.userId || (user && user.id)) {
          notifyUsers([st.userId || user.id], 'moderation_update', { moderation: st });
        }
        const errMsg = moderationErrorText(modEval);
        sendJson(res, modEval.httpStatus || 403, { error: errMsg, moderation: modEval });
        return;
      }

      const rateKey = user ? user.id : (req.socket.remoteAddress || 'anon');
      const lastSent = chatRateMap.get(rateKey) || 0;
      if (now - lastSent < 650) {
        sendJson(res, 429, { error: 'Aguarde um instante antes de enviar outra mensagem.' });
        return;
      }
      chatRateMap.set(rateKey, now);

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

    // ========== WEBRTC VOICE SIGNALING & MODERATION ==========
    if (req.method === 'POST' && pathname === '/api/rtc/signal') {
      const body = await readJsonBody(req);
      const session = getAuthSession(req);
      const social = readSocial();
      const user = session ? social.users[session.uid] : null;
      const subj = subjectForRequest(user, req, body.senderName);
      const status = modStore.getSubjectStatus(subj);

      if (!status.canVoice) {
        sendJson(res, 403, {
          error: moderationErrorText({ preBlocked: true, status }, true),
          moderation: { preBlocked: true, status }
        });
        return;
      }

      const signalType = typeof body.signalType === 'string' ? body.signalType.trim() : '';
      if (!new Set(['join', 'leave', 'offer', 'answer', 'candidate']).has(signalType)) {
        sendJson(res, 400, { error: 'Sinal WebRTC inválido.' });
        return;
      }

      const room = cleanMatchRoom(body.room || 'arena_geral');
      const packet = {
        id: `rtc_${crypto.randomBytes(6).toString('hex')}`,
        room,
        signalType,
        fromId: subj.userId,
        fromName: subj.username,
        toUserId: typeof body.toUserId === 'string' ? body.toUserId.slice(0, 80) : null,
        payload: body.payload && typeof body.payload === 'object' ? body.payload : null,
        ts: Date.now()
      };

      const peersReached = broadcastRtcSignal(packet, subj.userId);
      sendJson(res, 200, { ok: true, peersReached, room });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/moderation/status') {
      const session = getAuthSession(req);
      const social = readSocial();
      const user = session ? social.users[session.uid] : null;
      const subj = subjectForRequest(user, req, url.searchParams.get('name') || '');
      sendJson(res, 200, { ok: true, moderation: modStore.getSubjectStatus(subj) });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/moderation/report') {
      const body = await readJsonBody(req);
      const session = getAuthSession(req);
      const social = readSocial();
      const reporterUser = session ? social.users[session.uid] : null;
      const reporterSubj = subjectForRequest(reporterUser, req, body.reporterName);

      const rawTarget = typeof body.targetUsername === 'string' ? body.targetUsername.trim() : '';
      const cleanTarget = rawTarget.replace(/^@+/, '');
      if (!cleanTarget || cleanTarget.length < 2) {
        sendJson(res, 400, { error: 'Informe o @username do jogador denunciado.' });
        return;
      }

      const targetUser = Object.values(social.users).find(
        (u) => u && (u.usernameLower === cleanTarget.toLowerCase() || (body.targetId && u.id === body.targetId))
      );

      if (targetUser && targetUser.id === reporterSubj.userId) {
        sendJson(res, 400, { error: 'Você não pode denunciar a si mesmo.' });
        return;
      }
      if (cleanTarget.toLowerCase() === String(reporterSubj.username || '').toLowerCase()) {
        sendJson(res, 400, { error: 'Você não pode denunciar a si mesmo.' });
        return;
      }

      const resReport = modStore.addReport({
        targetUserId: targetUser ? targetUser.id : null,
        targetUsername: targetUser ? targetUser.username : cleanTarget,
        reporterKey: reporterSubj.userId,
        reporterName: reporterSubj.username,
        reason: body.reason || 'abuse',
        channel: body.channel || 'arena',
        details: body.details || ''
      });

      if (!resReport.ok) {
        sendJson(res, resReport.httpStatus || 400, { error: resReport.error });
        return;
      }

      if (resReport.triggeredAutoSuspend && resReport.userId) {
        const updatedStatus = modStore.getSubjectStatus({ userId: resReport.userId, username: resReport.targetUsername });
        notifyUsers([resReport.userId], 'moderation_update', { moderation: updatedStatus });
      }

      sendJson(res, 201, resReport);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/admin/moderation') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      if (!isUserAdmin(ctx.user)) {
        sendJson(res, 403, { error: 'Acesso restrito ao administrador do jogo.' });
        return;
      }
      const dash = modStore.getAdminDashboard();
      const online = getOnlineUserIds();
      const knownUsers = Object.values(ctx.social.users)
        .filter((u) => u && !u.isBot)
        .map((u) => ({
          id: u.id,
          username: u.username,
          isPi: Boolean(u.isPi),
          online: online.has(u.id)
        }))
        .slice(0, 60);
      sendJson(res, 200, { ok: true, ...dash, knownUsers });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/admin/moderation/action') {
      const ctx = requireAuthUser(req, res);
      if (!ctx) return;
      if (!isUserAdmin(ctx.user)) {
        sendJson(res, 403, { error: 'Acesso restrito ao administrador do jogo.' });
        return;
      }
      const body = await readJsonBody(req);
      const rawTarget = typeof body.targetUsername === 'string' ? body.targetUsername.trim().replace(/^@+/, '') : '';
      const targetUser = Object.values(ctx.social.users).find(
        (u) => u && ((body.targetId && u.id === body.targetId) || (rawTarget && u.usernameLower === rawTarget.toLowerCase()))
      );
      const resAct = modStore.applyAdminAction({
        adminUser: ctx.user,
        targetUserId: targetUser ? targetUser.id : (body.targetId || null),
        targetUsername: targetUser ? targetUser.username : rawTarget,
        action: body.action,
        reason: body.reason || ''
      });
      if (!resAct.ok) {
        sendJson(res, resAct.httpStatus || 400, { error: resAct.error });
        return;
      }
      if (resAct.targetUserId) {
        notifyUsers([resAct.targetUserId], 'moderation_update', { moderation: resAct.status });
      }
      sendJson(res, 200, resAct);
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
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const authSession = getAuthSession(req);
      const socialSnapshot = authSession ? readSocial() : null;
      const sessionUser = socialSnapshot && authSession ? socialSnapshot.users[authSession.uid] : null;
      const validSessionForUid = Boolean(
        sessionUser &&
        (sessionUser.id === uid || sessionUser.piUid === uid || (sessionUser.isPi && sessionUser.id === `pi_${uid}`))
      );

      let verifiedPiMe = null;
      if (PI_API_KEY && !validSessionForUid) {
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
        verifiedPiMe = me.data;
      }

      const store = readOrders();
      const orders = Object.values(store.orders).filter((o) => o.uid === uid && o.status === 'completed');

      const piHandle = verifiedPiMe && verifiedPiMe.username
        ? normalizeAdminToken(verifiedPiMe.username)
        : '';
      const adminSet = parseAdminUsersSet(process.env.ADMIN_USERS);
      let verifiedPiAdmin = Boolean(verifiedPiMe && piHandle && adminSet.has(piHandle));
      if (verifiedPiMe && !verifiedPiAdmin) {
        const s = socialSnapshot || readSocial();
        const linkedPiUser = Object.values(s.users).find(
          (u) => u && u.isPi && (u.piUid === uid || u.id === `pi_${uid}`)
        );
        if (linkedPiUser && isUserAdmin(linkedPiUser)) {
          verifiedPiAdmin = true;
        }
      }
      const sessionAdminForUid = Boolean(validSessionForUid && isUserAdmin(sessionUser));

      if (verifiedPiAdmin || sessionAdminForUid) {
        for (const itemId of ADMIN_GRANT_ITEMS) {
          if (!orders.some((o) => o.itemId === itemId)) {
            const item = CATALOG[itemId];
            orders.push({
              paymentId: `admin-grant-${itemId}`,
              txid: 'admin-vip',
              uid,
              itemId,
              amountPi: item ? item.pricePi : 0,
              status: 'completed',
              sandbox: false,
              adminGrant: true,
              completedAt: new Date().toISOString()
            });
          }
        }
      }

      sendJson(res, 200, {
        orders,
        isAdmin: Boolean(verifiedPiAdmin || sessionAdminForUid)
      });
      return;
    }

    // ========== PAGBANK PIX & CARTÃO (APK ANDROID EXCLUSIVO + WEBHOOK) ==========
    if (req.method === 'GET' && pathname === '/api/pagbank/catalog') {
      const apkCheck = validateApkRequest(req);
      if (!apkCheck.ok) {
        sendJson(res, apkCheck.status || 403, { error: apkCheck.error, code: apkCheck.code });
        return;
      }
      const pbCfg = getPagBankConfig();
      const publicKey = await getOrCreatePublicKey(pbCfg);
      sendJson(res, 200, {
        ok: true,
        env: pbCfg.env,
        configured: Boolean(pbCfg.token),
        publicKey,
        items: getFiatCatalogList()
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/pagbank/checkout') {
      const body = await readJsonBody(req);
      const apkCheck = validateApkRequest(req, body);
      if (!apkCheck.ok) {
        sendJson(res, apkCheck.status || 403, { error: apkCheck.error, code: apkCheck.code });
        return;
      }
      const pbCfg = getPagBankConfig();
      if (!pbCfg.token) {
        sendJson(res, 503, {
          error: 'PAGBANK_TOKEN não configurada no servidor Render. Defina PAGBANK_TOKEN e PAGBANK_ENV antes de processar pagamentos.'
        });
        return;
      }

      const itemId = String(body.itemId || '').trim();
      const item = FIAT_CATALOG[itemId];
      if (!item) {
        sendJson(res, 400, { error: 'Item da loja inválido.' });
        return;
      }

      const session = getAuthSession(req);
      const social = session ? readSocial() : null;
      const user = session && social ? social.users[session.uid] : null;
      const accountKey = typeof body.accountKey === 'string' && body.accountKey.trim()
        ? body.accountKey.trim().slice(0, 80)
        : (user ? user.id : '');

      if (
        item.oneTime &&
        user &&
        user.fiatEntitlements &&
        Array.isArray(user.fiatEntitlements.ownedItems) &&
        user.fiatEntitlements.ownedItems.includes(item.id)
      ) {
        sendJson(res, 409, { error: 'Você já adquiriu este pacote exclusivo nesta conta.' });
        return;
      }

      const method = String(body.method || '').trim().toUpperCase();
      if (method !== 'PIX' && method !== 'CREDIT_CARD') {
        sendJson(res, 400, { error: 'Método de pagamento inválido. Use PIX ou CREDIT_CARD.' });
        return;
      }

      const custRes = sanitizeCustomer(body.customer || {});
      if (!custRes.ok) {
        sendJson(res, 400, { error: custRes.error });
        return;
      }

      let cardInfo = null;
      if (method === 'CREDIT_CARD') {
        cardInfo = sanitizeCard(body.card || {}, custRes.customer);
        if (!cardInfo.ok) {
          sendJson(res, 400, { error: cardInfo.error });
          return;
        }
      }

      const host = String(req.headers.host || '').trim();
      const isHttpsPublic = host && (req.headers['x-forwarded-proto'] === 'https' || !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host));
      const notificationUrl = pbCfg.webhookUrl || (isHttpsPublic ? `https://${host}/api/pagbank/webhook` : '');
      const referenceId = `GDC-${item.id}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;

      const built = method === 'PIX'
        ? buildPixOrderPayload({ referenceId, item, customer: custRes.customer, notificationUrl })
        : buildCardOrderPayload({ referenceId, item, customer: custRes.customer, cardInfo, notificationUrl });

      const pbRes = await pagbankRequest('/orders', {
        method: 'POST',
        headers: { 'x-idempotency-key': referenceId },
        body: JSON.stringify(built.payload)
      });

      if (!pbRes.ok) {
        const pbErrs = pbRes.data && Array.isArray(pbRes.data.error_messages)
          ? pbRes.data.error_messages.map((e) => e.description || e.message || e.code).filter(Boolean).join('; ')
          : '';
        sendJson(res, pbRes.status >= 400 && pbRes.status < 500 ? 400 : 502, {
          error: pbErrs ? `PagBank recusou o pedido: ${pbErrs}` : 'Falha ao criar pedido no PagBank.',
          details: pbRes.data
        });
        return;
      }

      const summary = extractPagBankSummary(pbRes.data);
      const pixQrDataUrl = method === 'PIX' && summary.pixQrImageUrl
        ? await fetchPixQrDataUrl(summary.pixQrImageUrl, pbCfg.token)
        : '';

      const nowIso = new Date().toISOString();
      const record = {
        id: summary.pagbankOrderId || referenceId,
        pagbankOrderId: summary.pagbankOrderId,
        referenceId,
        chargeId: summary.chargeId,
        userId: user ? user.id : null,
        accountKey,
        itemId: item.id,
        itemName: item.name,
        amountCents: item.amountCents,
        priceLabel: item.priceLabel,
        method,
        status: summary.status,
        env: pbCfg.env,
        fulfilled: false,
        claimedByClient: false,
        pixCopyPaste: summary.pixCopyPaste || '',
        pixQrImageUrl: summary.pixQrImageUrl || '',
        pixQrDataUrl,
        pixExpiresAt: summary.pixExpiresAt || built.expiresAt || '',
        paymentResponseMessage: summary.paymentResponseMessage || '',
        createdAt: nowIso,
        updatedAt: nowIso
      };

      const { order: finalOrder } = fulfillFiatOrder(record, summary);
      sendJson(res, 201, {
        ok: true,
        order: sanitizeFiatOrderForClient(finalOrder)
      });
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/api/pagbank/orders/account/')) {
      const apkCheck = validateApkRequest(req);
      if (!apkCheck.ok) {
        sendJson(res, apkCheck.status || 403, { error: apkCheck.error, code: apkCheck.code });
        return;
      }
      const accountKey = decodeURIComponent(pathname.slice('/api/pagbank/orders/account/'.length)).trim().slice(0, 80);
      const session = getAuthSession(req);
      const userId = session ? session.uid : null;
      if (!accountKey && !userId) {
        sendJson(res, 400, { error: 'accountKey obrigatório.' });
        return;
      }
      const pbCfg = getPagBankConfig();
      const orders = fiatStore.listByAccount({ userId, accountKey });
      if (url.searchParams.get('refresh') === '1' && pbCfg.token) {
        const pending = orders
          .filter((o) => !o.fulfilled && o.pagbankOrderId && !['DECLINED', 'CANCELED'].includes(o.status))
          .slice(0, 3);
        for (const o of pending) {
          const checkRes = await pagbankRequest(`/orders/${encodeURIComponent(o.pagbankOrderId)}`, { method: 'GET' });
          if (checkRes.ok && checkRes.data) {
            fulfillFiatOrder(o, extractPagBankSummary(checkRes.data));
          }
        }
      }
      const updated = fiatStore.listByAccount({ userId, accountKey }).slice(0, 20);
      sendJson(res, 200, {
        ok: true,
        orders: updated.map(sanitizeFiatOrderForClient)
      });
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/api/pagbank/order/')) {
      const apkCheck = validateApkRequest(req);
      if (!apkCheck.ok) {
        sendJson(res, apkCheck.status || 403, { error: apkCheck.error, code: apkCheck.code });
        return;
      }
      const orderId = decodeURIComponent(pathname.slice('/api/pagbank/order/'.length)).trim();
      const order = fiatStore.get(orderId) || fiatStore.findByPagBankOrderId(orderId);
      if (!order) {
        sendJson(res, 404, { error: 'Pedido PagBank não encontrado.' });
        return;
      }
      const pbCfg = getPagBankConfig();
      if (!order.fulfilled && order.pagbankOrderId && pbCfg.token && !['DECLINED', 'CANCELED'].includes(order.status)) {
        const checkRes = await pagbankRequest(`/orders/${encodeURIComponent(order.pagbankOrderId)}`, { method: 'GET' });
        if (checkRes.ok && checkRes.data) {
          fulfillFiatOrder(order, extractPagBankSummary(checkRes.data));
        }
      }
      const fresh = fiatStore.get(order.id) || order;
      sendJson(res, 200, {
        ok: true,
        order: sanitizeFiatOrderForClient(fresh)
      });
      return;
    }

    if (req.method === 'POST' && pathname.startsWith('/api/pagbank/orders/') && pathname.endsWith('/ack')) {
      const apkCheck = validateApkRequest(req);
      if (!apkCheck.ok) {
        sendJson(res, apkCheck.status || 403, { error: apkCheck.error, code: apkCheck.code });
        return;
      }
      const middle = pathname.slice('/api/pagbank/orders/'.length, -'/ack'.length);
      const orderId = decodeURIComponent(middle).trim();
      const order = fiatStore.get(orderId) || fiatStore.findByPagBankOrderId(orderId);
      if (!order) {
        sendJson(res, 404, { error: 'Pedido não encontrado.' });
        return;
      }
      order.claimedByClient = true;
      order.updatedAt = new Date().toISOString();
      fiatStore.save(order);
      sendJson(res, 200, { ok: true, orderId: order.id });
      return;
    }

    if (req.method === 'POST' && (pathname === '/api/pagbank/webhook' || pathname === '/api/webhooks/pagbank')) {
      const ctype = String(req.headers['content-type'] || '').toLowerCase();
      if (ctype.includes('application/x-www-form-urlencoded')) {
        // Eventos pós-transacionais legados (notificationCode) apenas confirmam recebimento
        await new Promise((resolve) => {
          req.on('data', () => {});
          req.on('end', resolve);
          req.on('error', resolve);
        });
        sendJson(res, 200, { ok: true, received: true, legacyPostEvent: true });
        return;
      }

      const { rawBody, data: payload } = await readJsonBodyWithRaw(req);
      const pbCfg = getPagBankConfig();
      const authHeader = req.headers['x-authenticity-token'];
      const sigRes = verifyWebhookSignature({
        rawBody,
        authenticityToken: authHeader,
        pagbankToken: pbCfg.token
      });

      if (sigRes.checked && !sigRes.valid) {
        console.warn('[PagBankWebhook] Rejeitado por assinatura x-authenticity-token inválida:', sigRes.reason);
        sendJson(res, 401, { error: 'Assinatura x-authenticity-token inválida.' });
        return;
      }

      let summary = extractPagBankSummary(payload);
      if (!sigRes.checked) {
        if (pbCfg.strictWebhook) {
          sendJson(res, 401, { error: 'Cabeçalho x-authenticity-token obrigatório.' });
          return;
        }
        const verifyId = summary.pagbankOrderId || String((payload && payload.id) || '');
        if (!pbCfg.token || !verifyId || !verifyId.startsWith('ORDE_')) {
          sendJson(res, 401, { error: 'Webhook sem assinatura e sem consulta válida de pedido.' });
          return;
        }
        const pbLookup = await pagbankRequest(`/orders/${encodeURIComponent(verifyId)}`, { method: 'GET' });
        if (!pbLookup.ok || !pbLookup.data) {
          sendJson(res, 401, { error: 'Não foi possível validar o pedido na API PagBank.' });
          return;
        }
        summary = extractPagBankSummary(pbLookup.data);
      }

      const existing =
        fiatStore.findByPagBankOrderId(summary.pagbankOrderId) ||
        fiatStore.findByPagBankOrderId(summary.referenceId) ||
        fiatStore.findByChargeId(summary.chargeId);

      if (!existing) {
        sendJson(res, 200, { ok: true, received: true, ignored: true });
        return;
      }

      const { order: updated, newlyFulfilled } = fulfillFiatOrder(existing, summary);
      sendJson(res, 200, {
        ok: true,
        received: true,
        orderId: updated.id,
        status: updated.status,
        fulfilled: updated.fulfilled,
        newlyFulfilled
      });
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
