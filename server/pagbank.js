// Guerra de Clãs — PagBank (PagSeguro API v4) Integration for Official Android APK Only
// Strictly isolated from Pi Browser / Web flows (Pi Exclusive Transactions compliance)
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const FIAT_CATALOG = {
  ouro_500: {
    id: 'ouro_500',
    name: 'Punhado de Ouro',
    amountCents: 490,
    priceBrl: 4.9,
    priceLabel: 'R$ 4,90',
    gold: 500,
    oneTime: false
  },
  ouro_1500: {
    id: 'ouro_1500',
    name: 'Baú do Tesouro',
    amountCents: 1190,
    priceBrl: 11.9,
    priceLabel: 'R$ 11,90',
    gold: 1500,
    oneTime: false
  },
  ouro_4000: {
    id: 'ouro_4000',
    name: 'Cofre Real',
    amountCents: 2790,
    priceBrl: 27.9,
    priceLabel: 'R$ 27,90',
    gold: 4000,
    oneTime: false
  },
  bau_guerra: {
    id: 'bau_guerra',
    name: 'Baú de Guerra',
    amountCents: 1690,
    priceBrl: 16.9,
    priceLabel: 'R$ 16,90',
    gold: 300,
    upgradeRandomCard: 1,
    oneTime: false
  },
  pacote_fundador: {
    id: 'pacote_fundador',
    name: 'Pacote Fundador',
    amountCents: 3490,
    priceBrl: 34.9,
    priceLabel: 'R$ 34,90',
    gold: 2000,
    emblemUnlock: '⚡',
    goldBoostPct: 25,
    oneTime: true
  },
  passe_cla: {
    id: 'passe_cla',
    name: 'Passe do Clã VIP',
    amountCents: 4990,
    priceBrl: 49.9,
    priceLabel: 'R$ 49,90',
    gold: 3000,
    emblemUnlock: '💎',
    goldBoostPct: 50,
    vipFrame: true,
    category: 'vip',
    oneTime: true
  }
};

function getPagBankConfig() {
  const rawEnv = String(process.env.PAGBANK_ENV || 'sandbox').trim().toLowerCase();
  const env = (rawEnv === 'production' || rawEnv === 'prod') ? 'production' : 'sandbox';
  const defaultBase = env === 'production'
    ? 'https://api.pagseguro.com'
    : 'https://sandbox.api.pagseguro.com';
  const apiBase = String(process.env.PAGBANK_API_BASE || '').trim().replace(/\/+$/, '') || defaultBase;
  return {
    env,
    token: String(process.env.PAGBANK_TOKEN || '').trim(),
    apiBase,
    publicKey: String(process.env.PAGBANK_PUBLIC_KEY || '').trim(),
    webhookUrl: String(process.env.PAGBANK_WEBHOOK_URL || '').trim(),
    strictWebhook: process.env.PAGBANK_STRICT_WEBHOOK === 'true'
  };
}

function getFiatCatalogList() {
  return Object.values(FIAT_CATALOG);
}

/**
 * Validacao estrita de ambiente para cumprir a regra Pi Exclusive Transactions:
 * - Bloqueia qualquer requisicao oriunda do Pi Browser, fluxo web HTTP/HTTPS ou sem cabecalhos do APK Android.
 */
function validateApkRequest(req, body = null) {
  const ua = String(req.headers['user-agent'] || '');
  const origin = String(req.headers.origin || '').trim();
  const referer = String(req.headers.referer || '').trim();
  const gdcClient = String(req.headers['x-gdc-client'] || '').trim().toLowerCase();
  const gdcPlatform = String(req.headers['x-gdc-platform'] || '').trim().toLowerCase();
  const gdcRuntime = String(req.headers['x-gdc-runtime'] || '').trim().toLowerCase();
  const piContext = String(req.headers['x-pi-context'] || '').trim().toLowerCase();

  if (/pibrowser|minepi|pi[\s_-]*browser|pi[\s_-]*sdk/i.test(ua)) {
    return {
      ok: false,
      status: 403,
      code: 'PI_BROWSER_FORBIDDEN',
      error: 'Fluxo do Pi Browser bloqueado: apenas pagamentos em Pi são permitidos no ecossistema Pi.'
    };
  }

  if (piContext && piContext !== '0' && piContext !== 'false') {
    return {
      ok: false,
      status: 403,
      code: 'PI_CONTEXT_FORBIDDEN',
      error: 'Contexto Pi detectado: pagamentos em Real não são permitidos fora do APK Android.'
    };
  }

  if (body && typeof body === 'object') {
    if (body.isPiBrowser === true || body.piContext === true || String(body.platform || '').toLowerCase() === 'pi') {
      return {
        ok: false,
        status: 403,
        code: 'PI_FLOW_FORBIDDEN',
        error: 'Fluxo Pi bloqueado na rota de pagamentos em Real.'
      };
    }
  }

  const lowerOrigin = origin.toLowerCase();
  const lowerReferer = referer.toLowerCase();
  const isApkWebViewOrigin = (val) => (
    !val ||
    val === 'null' ||
    val.startsWith('file://') ||
    val === 'capacitor://localhost' ||
    val === 'ionic://localhost' ||
    /^https?:\/\/localhost(:\d+)?$/i.test(val)
  );
  const isApkWebViewReferer = (val) => (
    !val ||
    val.startsWith('file://') ||
    val.startsWith('capacitor://localhost') ||
    val.startsWith('ionic://localhost') ||
    /^https?:\/\/localhost(:\d+)?(\/|$)/i.test(val)
  );

  if (!isApkWebViewOrigin(lowerOrigin)) {
    return {
      ok: false,
      status: 403,
      code: 'WEB_ORIGIN_FORBIDDEN',
      error: 'Pagamentos em Real (Pix/Cartão) estão disponíveis exclusivamente no aplicativo Android (APK).'
    };
  }

  if (!isApkWebViewReferer(lowerReferer)) {
    return {
      ok: false,
      status: 403,
      code: 'WEB_REFERER_FORBIDDEN',
      error: 'Navegadores web não têm permissão para iniciar checkout PagBank.'
    };
  }

  if (gdcClient !== 'android-apk' || gdcPlatform !== 'android-webview') {
    return {
      ok: false,
      status: 403,
      code: 'APK_CLIENT_REQUIRED',
      error: 'Acesso restrito ao aplicativo oficial Guerra de Clãs (APK Android).'
    };
  }

  if (!/GuerraDeClasAPK/i.test(ua) && (gdcRuntime !== 'file-apk' || !(!lowerOrigin || lowerOrigin === 'null' || lowerOrigin.startsWith('file://')))) {
    return {
      ok: false,
      status: 403,
      code: 'APK_RUNTIME_REQUIRED',
      error: 'Runtime Android WebView oficial necessário.'
    };
  }

  return { ok: true };
}

class FiatOrderStore {
  constructor(filePath) {
    this.filePath = filePath;
  }

  _ensure() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, JSON.stringify({ orders: {} }, null, 2), 'utf8');
    }
  }

  read() {
    this._ensure();
    try {
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      return raw && typeof raw.orders === 'object' ? raw : { orders: {} };
    } catch {
      return { orders: {} };
    }
  }

  _write(store) {
    this._ensure();
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  get(orderKey) {
    const store = this.read();
    return store.orders[orderKey] || null;
  }

  findByPagBankOrderId(pagbankOrderId) {
    if (!pagbankOrderId) return null;
    const store = this.read();
    if (store.orders[pagbankOrderId]) return store.orders[pagbankOrderId];
    return Object.values(store.orders).find(
      (o) => o && (o.pagbankOrderId === pagbankOrderId || o.referenceId === pagbankOrderId)
    ) || null;
  }

  findByChargeId(chargeId) {
    if (!chargeId) return null;
    const store = this.read();
    return Object.values(store.orders).find((o) => o && o.chargeId === chargeId) || null;
  }

  save(order) {
    if (!order || !order.id) return null;
    const store = this.read();
    store.orders[order.id] = order;
    this._write(store);
    return order;
  }

  listByAccount({ userId, accountKey }) {
    const store = this.read();
    return Object.values(store.orders)
      .filter((o) => {
        if (!o) return false;
        if (userId && o.userId === userId) return true;
        if (accountKey && o.accountKey === accountKey) return true;
        return false;
      })
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }
}

function sanitizeCustomer(raw = {}) {
  const name = String(raw.name || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  const email = String(raw.email || '').trim().toLowerCase().slice(0, 80);
  const taxId = String(raw.taxId || raw.cpf || '').replace(/\D/g, '');
  const rawPhone = String(raw.phone || '').replace(/\D/g, '');

  if (name.length < 3) {
    return { ok: false, error: 'Informe seu nome completo (mínimo 3 caracteres).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Informe um e-mail válido para o recibo.' };
  }
  if (!/^\d{11}$/.test(taxId) || /^(\d)\1{10}$/.test(taxId)) {
    return { ok: false, error: 'Informe um CPF válido com 11 dígitos.' };
  }

  let area = '11';
  let phoneNumber = '999999999';
  if (rawPhone.length >= 10) {
    const localPhone = rawPhone.startsWith('55') && rawPhone.length >= 12 ? rawPhone.slice(2) : rawPhone;
    area = localPhone.slice(0, 2);
    phoneNumber = localPhone.slice(2, 11);
  }

  return {
    ok: true,
    customer: {
      name,
      email,
      tax_id: taxId,
      phones: [
        {
          country: '55',
          area,
          number: phoneNumber,
          type: 'MOBILE'
        }
      ]
    }
  };
}

function sanitizeCard(raw = {}, customer) {
  const encrypted = typeof raw.encrypted === 'string' ? raw.encrypted.trim() : '';
  const installments = Math.max(1, Math.min(12, Number.parseInt(raw.installments || 1, 10) || 1));
  const holderName = String(raw.holderName || (customer && customer.name) || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 60);
  const holderTaxId = String(raw.holderTaxId || (customer && customer.tax_id) || '').replace(/\D/g, '');

  if (!holderName || holderName.length < 3) {
    return { ok: false, error: 'Informe o nome impresso no cartão.' };
  }
  if (!/^\d{11}$/.test(holderTaxId)) {
    return { ok: false, error: 'CPF do titular do cartão inválido.' };
  }

  if (encrypted) {
    return {
      ok: true,
      installments,
      cardPayload: {
        encrypted,
        store: false
      },
      holder: {
        name: holderName,
        tax_id: holderTaxId
      }
    };
  }

  const number = String(raw.number || '').replace(/\D/g, '');
  let expMonth = String(raw.expMonth || raw.exp_month || '').replace(/\D/g, '');
  let expYear = String(raw.expYear || raw.exp_year || '').replace(/\D/g, '');
  const securityCode = String(raw.securityCode || raw.cvv || raw.security_code || '').replace(/\D/g, '');

  if (number.length < 13 || number.length > 19) {
    return { ok: false, error: 'Número do cartão inválido.' };
  }
  if (expMonth.length === 1) expMonth = `0${expMonth}`;
  const monthNum = Number(expMonth);
  if (!/^\d{2}$/.test(expMonth) || monthNum < 1 || monthNum > 12) {
    return { ok: false, error: 'Mês de validade do cartão inválido (01-12).' };
  }
  if (expYear.length === 2) expYear = `20${expYear}`;
  if (!/^\d{4}$/.test(expYear) || Number(expYear) < new Date().getUTCFullYear() - 1) {
    return { ok: false, error: 'Ano de validade do cartão inválido.' };
  }
  if (securityCode.length < 3 || securityCode.length > 4) {
    return { ok: false, error: 'CVV do cartão inválido (3 ou 4 dígitos).' };
  }

  return {
    ok: true,
    installments,
    cardPayload: {
      number,
      exp_month: expMonth,
      exp_year: expYear,
      security_code: securityCode,
      store: false
    },
    holder: {
      name: holderName,
      tax_id: holderTaxId
    }
  };
}

function buildPixOrderPayload({ referenceId, item, customer, notificationUrl }) {
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const payload = {
    reference_id: referenceId,
    customer,
    items: [
      {
        reference_id: item.id,
        name: `Guerra de Clãs - ${item.name}`,
        quantity: 1,
        unit_amount: item.amountCents
      }
    ],
    charges: [
      {
        reference_id: referenceId,
        description: `Guerra de Clãs: ${item.name}`,
        amount: {
          value: item.amountCents,
          currency: 'BRL'
        },
        payment_method: {
          type: 'PIX',
          pix: {
            expiration_date: expiresAt
          }
        }
      }
    ]
  };
  if (notificationUrl && notificationUrl.startsWith('https://')) {
    payload.notification_urls = [notificationUrl];
  }
  return { payload, expiresAt };
}

function buildCardOrderPayload({ referenceId, item, customer, cardInfo, notificationUrl }) {
  const payload = {
    reference_id: referenceId,
    customer,
    items: [
      {
        reference_id: item.id,
        name: `Guerra de Clãs - ${item.name}`,
        quantity: 1,
        unit_amount: item.amountCents
      }
    ],
    charges: [
      {
        reference_id: referenceId,
        description: `Guerra de Clãs: ${item.name}`,
        amount: {
          value: item.amountCents,
          currency: 'BRL'
        },
        payment_method: {
          type: 'CREDIT_CARD',
          installments: cardInfo.installments,
          capture: true,
          soft_descriptor: 'GUERRADECLAS',
          card: cardInfo.cardPayload,
          holder: cardInfo.holder
        }
      }
    ]
  };
  if (notificationUrl && notificationUrl.startsWith('https://')) {
    payload.notification_urls = [notificationUrl];
  }
  return { payload };
}

async function pagbankRequest(endpoint, options = {}) {
  const cfg = getPagBankConfig();
  if (!cfg.token) {
    return {
      ok: false,
      status: 503,
      data: { error: 'PAGBANK_TOKEN não configurada.' }
    };
  }
  const url = `${cfg.apiBase}${endpoint}`;
  const headers = {
    Authorization: `Bearer ${cfg.token}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  const res = await fetch(url, {
    ...options,
    headers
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

async function getOrCreatePublicKey(cfg) {
  if (cfg.publicKey) return cfg.publicKey;
  if (!cfg.token) return '';
  try {
    const getRes = await pagbankRequest('/public-keys/card', { method: 'GET' });
    if (getRes.ok && getRes.data && getRes.data.public_key) {
      return String(getRes.data.public_key);
    }
    if (getRes.status === 404) {
      const createRes = await pagbankRequest('/public-keys', {
        method: 'POST',
        body: JSON.stringify({ type: 'CARD' })
      });
      if (createRes.ok && createRes.data && createRes.data.public_key) {
        return String(createRes.data.public_key);
      }
    }
  } catch {
    // Non-fatal fallback
  }
  return '';
}

function extractPagBankSummary(pbData) {
  if (!pbData || typeof pbData !== 'object') {
    return {
      pagbankOrderId: '',
      chargeId: '',
      status: 'WAITING',
      method: '',
      paymentResponseMessage: '',
      pixCopyPaste: '',
      pixQrImageUrl: '',
      pixQrBase64Url: '',
      pixExpiresAt: ''
    };
  }

  // Webhook can deliver an Order object OR a Charge object directly
  const isChargeRoot = String(pbData.id || '').startsWith('CHAR_') && !Array.isArray(pbData.charges);
  const charges = Array.isArray(pbData.charges) ? pbData.charges : (isChargeRoot ? [pbData] : []);
  const charge = charges[0] || null;
  const chargeStatus = String((charge && charge.status) || pbData.status || 'WAITING').toUpperCase();

  let pixCopyPaste = '';
  let pixQrImageUrl = '';
  let pixQrBase64Url = '';
  let pixExpiresAt = '';

  const qrCandidates = [];
  if (charge && charge.qr_code) {
    if (Array.isArray(charge.qr_code)) qrCandidates.push(...charge.qr_code);
    else qrCandidates.push(charge.qr_code);
  }
  if (Array.isArray(pbData.qr_codes)) qrCandidates.push(...pbData.qr_codes);
  if (Array.isArray(pbData.qr_code)) qrCandidates.push(...pbData.qr_code);

  for (const qr of qrCandidates) {
    if (!qr || typeof qr !== 'object') continue;
    if (!pixCopyPaste && qr.text) pixCopyPaste = String(qr.text);
    if (!pixExpiresAt && qr.expiration_date) pixExpiresAt = String(qr.expiration_date);
    if (Array.isArray(qr.links)) {
      for (const lnk of qr.links) {
        if (!lnk) continue;
        if (lnk.rel === 'QRCODE.PNG' && lnk.href && !pixQrImageUrl) pixQrImageUrl = String(lnk.href);
        if (lnk.rel === 'QRCODE.BASE64' && lnk.href && !pixQrBase64Url) pixQrBase64Url = String(lnk.href);
      }
    }
  }

  if (charge && Array.isArray(charge.links)) {
    for (const lnk of charge.links) {
      if (!lnk) continue;
      if (lnk.rel === 'QRCODE.PNG' && lnk.href && !pixQrImageUrl) pixQrImageUrl = String(lnk.href);
      if (lnk.rel === 'QRCODE.BASE64' && lnk.href && !pixQrBase64Url) pixQrBase64Url = String(lnk.href);
    }
  }

  if (charge && charge.payment_method && charge.payment_method.pix && charge.payment_method.pix.expiration_date) {
    pixExpiresAt = pixExpiresAt || String(charge.payment_method.pix.expiration_date);
  }

  const pagbankOrderId = isChargeRoot
    ? String((pbData.metadata && pbData.metadata.ps_order_id) || '')
    : String(pbData.id || '');

  return {
    pagbankOrderId,
    referenceId: String(pbData.reference_id || (charge && charge.reference_id) || ''),
    chargeId: charge ? String(charge.id || '') : '',
    status: chargeStatus,
    method: charge && charge.payment_method ? String(charge.payment_method.type || '') : '',
    paymentResponseMessage: charge && charge.payment_response ? String(charge.payment_response.message || '') : '',
    pixCopyPaste,
    pixQrImageUrl,
    pixQrBase64Url,
    pixExpiresAt
  };
}

function verifyWebhookSignature({ rawBody, authenticityToken, pagbankToken }) {
  const headerToken = String(authenticityToken || '').trim().toLowerCase();
  if (!headerToken) {
    return { checked: false, valid: false, reason: 'missing_header' };
  }
  if (!pagbankToken) {
    return { checked: true, valid: false, reason: 'missing_token' };
  }
  const expected = crypto
    .createHash('sha256')
    .update(`${pagbankToken}-${String(rawBody || '')}`, 'utf8')
    .digest('hex')
    .toLowerCase();
  const a = Buffer.from(headerToken, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    return { checked: true, valid: false, reason: 'length_mismatch' };
  }
  return {
    checked: true,
    valid: crypto.timingSafeEqual(a, b),
    reason: crypto.timingSafeEqual(a, b) ? 'ok' : 'digest_mismatch'
  };
}

module.exports = {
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
};
