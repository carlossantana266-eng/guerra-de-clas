// Guerra de Clãs — PagBank Real (Pix & Cartão) exclusivo para APK Android oficial
// Este script só é empacotado dentro do APK (assets) e aborta fora do WebView file:// oficial.
(function (global) {
  'use strict';

  const CUSTOMER_STORAGE_KEY = 'gdc_apk_customer_v1';
  const ACCOUNT_KEY_STORAGE = 'gdc_apk_account_key_v1';

  const DEFAULT_BRL_PRICES = {
    ouro_500: { priceLabel: 'R$ 4,90', amountCents: 490 },
    ouro_1500: { priceLabel: 'R$ 11,90', amountCents: 1190 },
    ouro_4000: { priceLabel: 'R$ 27,90', amountCents: 2790 },
    bau_guerra: { priceLabel: 'R$ 16,90', amountCents: 1690 },
    pacote_fundador: { priceLabel: 'R$ 34,90', amountCents: 3490 },
    passe_cla: { priceLabel: 'R$ 49,90', amountCents: 4990 }
  };

  const RENDER_BACKEND_URL = 'https://guerra-de-clas.onrender.com';

  function isOfficialApkEnvironment() {
    try {
      const proto = String((global.location && global.location.protocol) || '').toLowerCase();
      const host = String((global.location && global.location.hostname) || '').toLowerCase();
      const isLocalContainer = (
        proto === 'file:' ||
        proto === 'capacitor:' ||
        proto === 'ionic:' ||
        ((proto === 'https:' || proto === 'http:') && host === 'localhost')
      );
      if (!isLocalContainer) return false;

      const ua = String((global.navigator && global.navigator.userAgent) || '');
      if (/pibrowser|minepi|pi[\s_-]*browser|pi[\s_-]*sdk/i.test(ua)) return false;

      if (global.Pi && typeof global.Pi.createPayment === 'function') return false;
      if (global.piBridge && typeof global.piBridge.isPiContext === 'function' && global.piBridge.isPiContext()) {
        return false;
      }

      const hasNativeBridge = Boolean(
        global.GuerraAndroidBridge &&
        typeof global.GuerraAndroidBridge.isOfficialApk === 'function' &&
        global.GuerraAndroidBridge.isOfficialApk() === true
      );
      const hasApkUa = /GuerraDeClasAPK/i.test(ua);
      return hasNativeBridge || hasApkUa;
    } catch {
      return false;
    }
  }

  // Bloqueio rígido no frontend caso o arquivo seja carregado fora do APK oficial
  if (!isOfficialApkEnvironment()) {
    return;
  }

  function getOrCreateDeviceAccountKey() {
    try {
      const saved = global.localStorage.getItem(ACCOUNT_KEY_STORAGE);
      if (saved && /^apk_[a-z0-9]{10,40}$/i.test(saved)) return saved;
      const bytes = new Uint8Array(10);
      if (global.crypto && global.crypto.getRandomValues) {
        global.crypto.getRandomValues(bytes);
      } else {
        for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
      }
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      const created = `apk_${hex}`;
      global.localStorage.setItem(ACCOUNT_KEY_STORAGE, created);
      return created;
    } catch {
      return 'apk_device_local';
    }
  }

  function loadSavedCustomer() {
    try {
      const raw = global.localStorage.getItem(CUSTOMER_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveCustomer(cust) {
    try {
      global.localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify({
        name: cust.name || '',
        email: cust.email || '',
        taxId: cust.taxId || '',
        phone: cust.phone || ''
      }));
    } catch {
      // Ignore storage error
    }
  }

  function injectStyles() {
    if (document.getElementById('gdc-apk-fiat-styles')) return;
    const style = document.createElement('style');
    style.id = 'gdc-apk-fiat-styles';
    style.textContent = `
      .btn-buy-fiat {
        appearance: none;
        border: 2px solid #047857;
        border-radius: 10px;
        background: linear-gradient(180deg, #10b981 0%, #059669 100%);
        color: #ffffff;
        font-weight: 800;
        font-size: 0.78rem;
        line-height: 1.15;
        padding: 0.48rem 0.62rem;
        cursor: pointer;
        box-shadow: 0 2px 0 #065f46;
        min-height: 36px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.3rem;
        flex: 1 1 auto;
      }
      .btn-buy-fiat:disabled {
        opacity: 0.58;
        cursor: not-allowed;
        box-shadow: none;
      }
      .btn-buy-fiat:not(:disabled):active {
        transform: translateY(1px);
      }
      .apk-pay-env-pill {
        display: inline-block;
        padding: 0.14rem 0.45rem;
        border-radius: 999px;
        font-size: 0.68rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        background: #d1fae5;
        color: #065f46;
        border: 1px solid #10b981;
      }
      .apk-checkout-summary {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        background: #fff8e7;
        border: 1.5px solid #cbb484;
        border-radius: 12px;
        padding: 0.68rem 0.85rem;
        margin-bottom: 0.8rem;
      }
      .apk-checkout-item {
        display: flex;
        align-items: center;
        gap: 0.55rem;
      }
      .apk-checkout-icon { font-size: 1.55rem; }
      .apk-checkout-price {
        font-weight: 900;
        font-size: 1.05rem;
        color: #065f46;
        white-space: nowrap;
      }
      .apk-method-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.5rem;
        margin-bottom: 0.8rem;
      }
      .apk-method-tab {
        border: 2px solid #cbb484;
        background: #f5ebd4;
        color: #3a2a14;
        border-radius: 10px;
        padding: 0.55rem 0.5rem;
        font-weight: 800;
        font-size: 0.86rem;
        cursor: pointer;
      }
      .apk-method-tab.active {
        border-color: #059669;
        background: #d1fae5;
        color: #064e3b;
      }
      .apk-field-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.55rem;
      }
      .apk-field-full { grid-column: 1 / -1; }
      .apk-field-group {
        display: flex;
        flex-direction: column;
        gap: 0.22rem;
      }
      .apk-field-group label {
        font-size: 0.74rem;
        font-weight: 700;
        color: #4f3d23;
      }
      .apk-pix-stage {
        text-align: center;
        background: #fffdf7;
        border: 2px solid #10b981;
        border-radius: 14px;
        padding: 0.9rem;
        margin-top: 0.45rem;
      }
      .apk-pix-qr-img {
        width: 196px;
        height: 196px;
        max-width: 100%;
        object-fit: contain;
        border-radius: 10px;
        border: 1px solid #d1d5db;
        background: #ffffff;
        padding: 6px;
        margin: 0.4rem auto;
        display: block;
      }
      .apk-pix-code-box {
        width: 100%;
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 0.72rem;
        padding: 0.5rem;
        border-radius: 8px;
        border: 1px solid #cbb484;
        background: #faf5e8;
        color: #241a0d;
        resize: none;
        margin: 0.45rem 0;
      }
      .apk-pix-actions {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
        justify-content: center;
        margin-top: 0.5rem;
      }
      .apk-status-waiting {
        font-size: 0.82rem;
        font-weight: 700;
        color: #047857;
        margin-top: 0.5rem;
      }
      .apk-form-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
        margin-top: 0.85rem;
      }
    `;
    document.head.appendChild(style);
  }

  class ApkFiatManager {
    constructor() {
      this.game = null;
      this.accountKey = getOrCreateDeviceAccountKey();
      this.catalog = { ...DEFAULT_BRL_PRICES };
      this.env = 'sandbox';
      this.configured = false;
      this.publicKey = '';
      this.pagseguroSdkLoaded = false;
      this.activeItem = null;
      this.activeMethod = 'PIX';
      this.activeOrder = null;
      this.pollTimer = null;
      this.dialogEl = null;
      this._sdkPromise = null;
    }

    init(game) {
      this.game = game;
      injectStyles();
      this._ensureDialog();
      this._loadCatalogAndSync();

      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && this.game) {
          this.syncOrders(true);
        }
      });
    }

    getAccountKey() {
      const user = this.game && this.game.social ? this.game.social.getUser() : null;
      return (user && user.id) ? `${this.accountKey}` : this.accountKey;
    }

    _apiUrl(path) {
      let base = '';
      if (this.game && this.game.pi && typeof this.game.pi.backendUrl === 'string') {
        base = this.game.pi.backendUrl.trim().replace(/\/+$/, '');
      } else if (global.PI_CONFIG && typeof global.PI_CONFIG.backendUrl === 'string') {
        base = global.PI_CONFIG.backendUrl.trim().replace(/\/+$/, '');
      }
      if (!/^https:\/\//i.test(base)) {
        // Permite http://localhost ou http://127.0.0.1 apenas quando passado via ?backend= em testes
        const isLocalTestOverride = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(base);
        if (!isLocalTestOverride) {
          base = RENDER_BACKEND_URL;
        }
      }
      const cleanPath = String(path || '').startsWith('/') ? path : `/${path}`;
      return `${base}${cleanPath}`;
    }

    _headers(includeJson = true) {
      const h = {
        'X-GDC-Client': 'android-apk',
        'X-GDC-Platform': 'android-webview',
        'X-GDC-Runtime': 'file-apk'
      };
      if (includeJson) h['Content-Type'] = 'application/json';
      const token = this.game && this.game.social && this.game.social.session && this.game.social.session.token;
      if (token) h.Authorization = `Bearer ${token}`;
      return h;
    }

    async _fetchApk(path, options = {}) {
      if (!isOfficialApkEnvironment()) {
        throw new Error('Pagamento em Real disponível apenas no APK Android.');
      }
      const isGet = !options.method || options.method.toUpperCase() === 'GET';
      const url = this._apiUrl(path);
      try {
        return await fetch(url, {
          ...options,
          mode: 'cors',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          headers: {
            ...this._headers(!isGet),
            ...(options.headers || {})
          }
        });
      } catch (err) {
        const rawMsg = err && err.message ? err.message : String(err || '');
        throw new Error(
          `Não foi possível conectar ao servidor (${url.replace(/^https?:\/\//, '').split('/')[0]}). Verifique sua internet ou tente novamente. [${rawMsg}]`
        );
      }
    }

    async _loadCatalogAndSync() {
      try {
        const res = await this._fetchApk('/api/pagbank/catalog');
        if (res.ok) {
          const data = await res.json();
          if (data && data.env) this.env = data.env;
          if (data) this.configured = Boolean(data.configured);
          if (data && data.publicKey) {
            this.publicKey = String(data.publicKey);
            this._ensurePagSeguroSdk();
          }
          if (data && Array.isArray(data.items)) {
            data.items.forEach((it) => {
              if (it && it.id) this.catalog[it.id] = it;
            });
          }
          if (this.game && this.game.dlgShop && this.game.dlgShop.open) {
            this.game._renderShopDialog();
          }
        }
      } catch {
        // Offline or backend waking up; fallback catalog prices stay visible
      }
      await this.syncOrders(true);
    }

    _ensurePagSeguroSdk() {
      if (global.PagSeguro && typeof global.PagSeguro.encryptCard === 'function') {
        this.pagseguroSdkLoaded = true;
        return Promise.resolve(true);
      }
      if (this._sdkPromise) return this._sdkPromise;
      this._sdkPromise = new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = 'https://assets.pagseguro.com.br/checkout-sdk-js/rc/dist/browser/pagseguro.min.js';
        s.async = true;
        s.onload = () => {
          this.pagseguroSdkLoaded = Boolean(global.PagSeguro && typeof global.PagSeguro.encryptCard === 'function');
          resolve(this.pagseguroSdkLoaded);
        };
        s.onerror = () => resolve(false);
        document.head.appendChild(s);
      });
      return this._sdkPromise;
    }

    enhanceShopCard(game, item, cardEl, owned) {
      this.game = game;
      if (!isOfficialApkEnvironment()) return;
      const actions = cardEl.querySelector('.shop-actions');
      if (!actions) return;

      const meta = this.catalog[item.id] || DEFAULT_BRL_PRICES[item.id];
      if (!meta) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-buy-fiat';
      btn.setAttribute('data-fiat-item', item.id);
      if (owned || game._shopBusy) btn.disabled = true;
      btn.textContent = owned ? '✓ Adquirido (R$)' : `💳 Pix / Cartão (${meta.priceLabel})`;
      if (!owned) {
        btn.addEventListener('click', () => this.openCheckout(item));
      }

      const goldBtn = actions.querySelector('.btn-buy-gold');
      if (goldBtn) {
        actions.insertBefore(btn, goldBtn);
      } else {
        actions.appendChild(btn);
      }
    }

    onShopRendered(game) {
      this.game = game;
      if (!isOfficialApkEnvironment()) return;
      this.syncOrders(true);
    }

    onSocialEvent(game, evType, payload) {
      this.game = game;
      if (!isOfficialApkEnvironment()) return;
      if (evType === 'order_paid' && payload && payload.order) {
        this._handleOrderConfirmed(payload.order);
      } else if (evType === 'auth') {
        const u = game.social ? game.social.getUser() : null;
        if (u && u.fiatEntitlements) {
          this._applyServerEntitlements(game, u.fiatEntitlements);
        }
        this.syncOrders(true);
      }
    }

    _applyServerEntitlements(game, ent) {
      if (!ent || !game || !game.save) return;
      let changed = false;
      const owned = Array.isArray(ent.ownedItems) ? ent.ownedItems : [];
      owned.forEach((id) => {
        if (id && !game.save.ownedItems.includes(id)) {
          game.save.ownedItems.push(id);
          changed = true;
        }
      });
      const emblems = Array.isArray(ent.unlockedEmblems) ? ent.unlockedEmblems : [];
      emblems.forEach((em) => {
        if (em && !game.save.unlockedEmblems.includes(em)) {
          game.save.unlockedEmblems.push(em);
          changed = true;
        }
      });
      if (ent.goldBoostPct && Number(ent.goldBoostPct) > Number(game.save.goldBoostPct || 0)) {
        game.save.goldBoostPct = Number(ent.goldBoostPct);
        changed = true;
      }
      if (ent.vipFrame && !game.save.vipFrame) {
        game.save.vipFrame = true;
        changed = true;
      }
      if (changed) {
        game._renderHome();
        if (game.dlgShop && game.dlgShop.open) game._renderShopDialog();
      }
    }

    async syncOrders(refresh = false) {
      if (!this.game || !isOfficialApkEnvironment()) return;
      try {
        const q = refresh ? '?refresh=1' : '';
        const res = await this._fetchApk(`/api/pagbank/orders/account/${encodeURIComponent(this.accountKey)}${q}`);
        if (!res.ok) return;
        const data = await res.json();
        const list = Array.isArray(data && data.orders) ? data.orders : [];
        for (const order of list) {
          if (order && order.status === 'PAID') {
            await this._handleOrderConfirmed(order);
          }
        }
      } catch {
        // Silent retry next cycle
      }
    }

    async _handleOrderConfirmed(order) {
      if (!this.game || !order || !order.itemId) return;
      const pid = `pagbank:${order.id}`;
      const res = this.game.grantExternalOrder(order.itemId, {
        paymentId: pid,
        txid: order.chargeId || order.pagbankOrderId || order.id,
        amountPi: 0,
        priceLabel: `${order.priceLabel || 'R$'} (${order.method === 'PIX' ? 'Pix' : 'Cartão'})`,
        mode: order.method === 'PIX' ? 'pix' : 'cartao',
        date: order.paidAt ? new Date(order.paidAt).toLocaleDateString() : new Date().toLocaleDateString()
      });

      if (!order.claimedByClient) {
        this._fetchApk(`/api/pagbank/orders/${encodeURIComponent(order.id)}/ack`, {
          method: 'POST',
          body: JSON.stringify({ accountKey: this.accountKey })
        }).catch(() => {});
      }

      if (res && res.applied) {
        const itemName = order.itemName || (res.item ? res.item.name : order.itemId);
        const msg = `🎉 Pagamento aprovado! ${itemName} liberado (${res.notes || 'Ouro/VIP creditado'})!`;
        if (this.game._showShopFeedback) {
          this.game._showShopFeedback(msg, 'ok');
        }
        if (this.activeOrder && this.activeOrder.id === order.id && this.dialogEl && this.dialogEl.open) {
          this._stopPolling();
          this.activeOrder = order;
          this._setCheckoutFeedback(msg, 'ok');
          this._renderPixStage();
        }
      }
    }

    _ensureDialog() {
      if (this.dialogEl) return;
      const dlg = document.createElement('dialog');
      dlg.id = 'dialog-apk-checkout';
      dlg.setAttribute('aria-labelledby', 'apk-checkout-title');
      dlg.innerHTML = `
        <div class="dialog-panel dialog-panel-sm">
          <header class="dialog-header">
            <h1 id="apk-checkout-title">💳 Pagamento em Real (PagBank)</h1>
            <button id="apk-checkout-close-x" class="icon-btn icon-btn-sm" type="button" aria-label="Fechar">✕</button>
          </header>

          <div class="apk-checkout-summary">
            <div class="apk-checkout-item">
              <span id="apk-sum-icon" class="apk-checkout-icon">🪙</span>
              <div>
                <strong id="apk-sum-name">Item</strong>
                <div><span id="apk-env-badge" class="apk-pay-env-pill">PagBank Sandbox</span></div>
              </div>
            </div>
            <div id="apk-sum-price" class="apk-checkout-price">R$ 0,00</div>
          </div>

          <div class="apk-method-tabs" role="tablist">
            <button id="apk-tab-pix" class="apk-method-tab active" type="button" data-pay-method="PIX">⚡ Pix Instantâneo</button>
            <button id="apk-tab-card" class="apk-method-tab" type="button" data-pay-method="CREDIT_CARD">💳 Cartão de Crédito</button>
          </div>

          <div id="apk-checkout-feedback" class="shop-feedback hidden" role="status" aria-live="polite"></div>

          <form id="apk-checkout-form">
            <div id="apk-customer-fields" class="apk-field-grid">
              <div class="apk-field-group apk-field-full">
                <label for="apk-cust-name">Nome completo</label>
                <input id="apk-cust-name" class="text-input" type="text" maxlength="60" required placeholder="Ex: Carlos Santana" />
              </div>
              <div class="apk-field-group">
                <label for="apk-cust-email">E-mail</label>
                <input id="apk-cust-email" class="text-input" type="email" maxlength="80" required placeholder="voce@email.com" />
              </div>
              <div class="apk-field-group">
                <label for="apk-cust-cpf">CPF (11 dígitos)</label>
                <input id="apk-cust-cpf" class="text-input" type="text" inputmode="numeric" maxlength="14" required placeholder="000.000.000-00" />
              </div>
            </div>

            <div id="apk-card-fields" class="apk-field-grid hidden" style="margin-top:0.65rem;">
              <div class="apk-field-group apk-field-full">
                <label for="apk-card-number">Número do cartão</label>
                <input id="apk-card-number" class="text-input" type="text" inputmode="numeric" maxlength="23" placeholder="0000 0000 0000 0000" />
              </div>
              <div class="apk-field-group apk-field-full">
                <label for="apk-card-holder">Nome impresso no cartão</label>
                <input id="apk-card-holder" class="text-input" type="text" maxlength="60" placeholder="COMO NO CARTÃO" />
              </div>
              <div class="apk-field-group">
                <label for="apk-card-expiry">Validade (MM/AA)</label>
                <input id="apk-card-expiry" class="text-input" type="text" inputmode="numeric" maxlength="7" placeholder="12/30" />
              </div>
              <div class="apk-field-group">
                <label for="apk-card-cvv">CVV</label>
                <input id="apk-card-cvv" class="text-input" type="password" inputmode="numeric" maxlength="4" placeholder="123" />
              </div>
            </div>

            <div id="apk-pix-stage" class="apk-pix-stage hidden"></div>

            <div class="apk-form-actions">
              <button id="apk-btn-cancel" class="btn-secondary" type="button">Fechar</button>
              <button id="apk-btn-submit" class="btn-primary" type="submit">⚡ Gerar QR Code Pix</button>
            </div>
          </form>
        </div>
      `;
      document.body.appendChild(dlg);
      this.dialogEl = dlg;

      const closeFn = () => {
        this._stopPolling();
        if (dlg.open) dlg.close();
      };
      dlg.querySelector('#apk-checkout-close-x').addEventListener('click', closeFn);
      dlg.querySelector('#apk-btn-cancel').addEventListener('click', closeFn);
      dlg.addEventListener('close', () => this._stopPolling());

      dlg.querySelectorAll('[data-pay-method]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this._setMethod(btn.getAttribute('data-pay-method'));
        });
      });

      dlg.querySelector('#apk-checkout-form').addEventListener('submit', (e) => {
        e.preventDefault();
        this._submitCheckout();
      });
    }

    openCheckout(item) {
      if (!isOfficialApkEnvironment()) return;
      this._ensureDialog();
      this.activeItem = item;
      this.activeOrder = null;
      this._stopPolling();

      const meta = this.catalog[item.id] || DEFAULT_BRL_PRICES[item.id] || { priceLabel: 'R$ 0,00' };
      const iName = this.game ? this.game.t(`shopItems.${item.id}.name`) : item.name;
      this.dialogEl.querySelector('#apk-sum-icon').textContent = item.icon || '🪙';
      this.dialogEl.querySelector('#apk-sum-name').textContent = iName;
      this.dialogEl.querySelector('#apk-sum-price').textContent = meta.priceLabel;
      this.dialogEl.querySelector('#apk-env-badge').textContent =
        this.env === 'production' ? 'PagBank Seguro' : 'PagBank Sandbox';

      const saved = loadSavedCustomer();
      this.dialogEl.querySelector('#apk-cust-name').value = saved.name || '';
      this.dialogEl.querySelector('#apk-cust-email').value = saved.email || '';
      this.dialogEl.querySelector('#apk-cust-cpf').value = saved.taxId || '';

      this._clearCheckoutFeedback();
      this._setMethod('PIX');
      this._renderPixStage();
      if (this.publicKey) this._ensurePagSeguroSdk();
      this.dialogEl.showModal();
    }

    _setMethod(method) {
      this.activeMethod = method === 'CREDIT_CARD' ? 'CREDIT_CARD' : 'PIX';
      const isCard = this.activeMethod === 'CREDIT_CARD';
      this.dialogEl.querySelector('#apk-tab-pix').classList.toggle('active', !isCard);
      this.dialogEl.querySelector('#apk-tab-card').classList.toggle('active', isCard);
      this.dialogEl.querySelector('#apk-card-fields').classList.toggle('hidden', !isCard);
      const submitBtn = this.dialogEl.querySelector('#apk-btn-submit');
      submitBtn.classList.remove('hidden');
      submitBtn.textContent = isCard ? '💳 Pagar com Cartão' : '⚡ Gerar QR Code Pix';
      if (isCard) {
        this.activeOrder = null;
        this._stopPolling();
        this._renderPixStage();
      }
    }

    _setCheckoutFeedback(msg, kind = 'info') {
      const el = this.dialogEl.querySelector('#apk-checkout-feedback');
      if (!el) return;
      el.textContent = msg;
      el.className = `shop-feedback ${kind}`;
    }

    _clearCheckoutFeedback() {
      const el = this.dialogEl.querySelector('#apk-checkout-feedback');
      if (!el) return;
      el.textContent = '';
      el.className = 'shop-feedback hidden';
    }

    _renderPixStage() {
      const box = this.dialogEl.querySelector('#apk-pix-stage');
      const custFields = this.dialogEl.querySelector('#apk-customer-fields');
      if (!box) return;
      if (!this.activeOrder || this.activeOrder.method !== 'PIX') {
        box.classList.add('hidden');
        box.innerHTML = '';
        if (custFields) custFields.classList.remove('hidden');
        return;
      }

      if (custFields) custFields.classList.add('hidden');
      const o = this.activeOrder;
      const isPaid = o.status === 'PAID';
      box.classList.remove('hidden');
      const qrImgSrc = o.pixQrDataUrl || o.pixQrImageUrl || '';
      const imgHtml = qrImgSrc
        ? `<img class="apk-pix-qr-img" src="${qrImgSrc}" alt="QR Code Pix PagBank" />`
        : '';

      box.innerHTML = `
        <strong>${isPaid ? '✅ Pix Confirmado!' : 'Escaneie o QR Code ou copie o Pix:'}</strong>
        ${!isPaid ? imgHtml : ''}
        ${!isPaid && o.pixCopyPaste ? `<textarea id="apk-pix-emv" class="apk-pix-code-box" rows="3" readonly>${o.pixCopyPaste}</textarea>` : ''}
        ${!isPaid ? `
          <div class="apk-pix-actions">
            <button id="apk-btn-copy-pix" class="btn-pi-sm" type="button">📋 Copiar Pix</button>
            <button id="apk-btn-check-pix" class="btn-mini btn-mini-green" type="button">🔄 Verificar agora</button>
          </div>
          <p class="apk-status-waiting">⏳ Aguardando confirmação automática do PagBank...</p>
        ` : `<p class="apk-status-waiting">Ouro/VIP liberado na sua conta automaticamente!</p>`}
      `;

      const copyBtn = box.querySelector('#apk-btn-copy-pix');
      if (copyBtn && o.pixCopyPaste) {
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(o.pixCopyPaste);
          } catch {
            const ta = box.querySelector('#apk-pix-emv');
            if (ta) {
              ta.select();
              document.execCommand('copy');
            }
          }
          copyBtn.textContent = '✓ Pix copiado!';
          setTimeout(() => { copyBtn.textContent = '📋 Copiar Pix'; }, 2000);
        });
      }

      const checkBtn = box.querySelector('#apk-btn-check-pix');
      if (checkBtn) {
        checkBtn.addEventListener('click', () => this._pollSingleOrder(o.id, true));
      }
    }

    async _pollSingleOrder(orderId, showPendingFeedback = false) {
      if (!orderId) return;
      try {
        const res = await this._fetchApk(`/api/pagbank/order/${encodeURIComponent(orderId)}`);
        if (!res.ok) return;
        const data = await res.json();
        const o = data && data.order;
        if (!o) return;
        this.activeOrder = o;
        if (o.status === 'PAID') {
          await this._handleOrderConfirmed(o);
        } else if (o.status === 'DECLINED' || o.status === 'CANCELED') {
          this._stopPolling();
          this._setCheckoutFeedback(`Pagamento não autorizado (${o.status}).`, 'err');
        } else if (showPendingFeedback) {
          this._setCheckoutFeedback('Pagamento ainda aguardando compensação no banco.', 'info');
        }
      } catch {
        // Ignore transient network errors
      }
    }

    _startPolling(orderId) {
      this._stopPolling();
      this.pollTimer = global.setInterval(() => {
        if (!this.dialogEl || !this.dialogEl.open) {
          this._stopPolling();
          return;
        }
        this._pollSingleOrder(orderId, false);
      }, 3000);
    }

    _stopPolling() {
      if (this.pollTimer) {
        global.clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
    }

    async _submitCheckout() {
      if (!this.activeItem) return;
      const submitBtn = this.dialogEl.querySelector('#apk-btn-submit');
      submitBtn.disabled = true;
      this._setCheckoutFeedback('Conectando ao PagBank...', 'info');

      try {
        const name = this.dialogEl.querySelector('#apk-cust-name').value.trim();
        const email = this.dialogEl.querySelector('#apk-cust-email').value.trim();
        const taxId = this.dialogEl.querySelector('#apk-cust-cpf').value.replace(/\D/g, '');
        saveCustomer({ name, email, taxId });

        const payload = {
          itemId: this.activeItem.id,
          method: this.activeMethod,
          accountKey: this.accountKey,
          customer: { name, email, taxId }
        };

        if (this.activeMethod === 'CREDIT_CARD') {
          const number = this.dialogEl.querySelector('#apk-card-number').value.replace(/\D/g, '');
          const holderName = (this.dialogEl.querySelector('#apk-card-holder').value.trim() || name);
          const expiryRaw = this.dialogEl.querySelector('#apk-card-expiry').value.replace(/\D/g, '');
          const expMonth = expiryRaw.slice(0, 2);
          let expYear = expiryRaw.slice(2, 6);
          if (expYear.length === 2) expYear = `20${expYear}`;
          const securityCode = this.dialogEl.querySelector('#apk-card-cvv').value.replace(/\D/g, '');

          let cardObj = {
            number,
            expMonth,
            expYear,
            securityCode,
            holderName,
            holderTaxId: taxId,
            installments: 1
          };

          if (this.publicKey && (await this._ensurePagSeguroSdk()) && global.PagSeguro) {
            const enc = global.PagSeguro.encryptCard({
              publicKey: this.publicKey,
              holder: holderName,
              number,
              expMonth,
              expYear,
              securityCode
            });
            if (enc && enc.hasErrors) {
              const firstErr = Array.isArray(enc.errors) && enc.errors[0] ? enc.errors[0].message : 'Dados do cartão inválidos.';
              throw new Error(firstErr);
            }
            if (enc && enc.encryptedCard) {
              cardObj = {
                encrypted: enc.encryptedCard,
                holderName,
                holderTaxId: taxId,
                installments: 1
              };
            }
          }
          payload.card = cardObj;
        }

        const res = await this._fetchApk('/api/pagbank/checkout', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.order) {
          throw new Error((data && data.error) || 'Não foi possível criar a cobrança no PagBank.');
        }

        const order = data.order;
        this.activeOrder = order;

        if (order.method === 'PIX') {
          submitBtn.classList.add('hidden');
          this._renderPixStage();
          if (order.status === 'PAID') {
            await this._handleOrderConfirmed(order);
          } else {
            this._setCheckoutFeedback('QR Code Pix gerado! Pague no app do banco para liberar na hora.', 'info');
            this._startPolling(order.id);
          }
        } else {
          if (order.status === 'PAID') {
            await this._handleOrderConfirmed(order);
          } else if (order.status === 'IN_ANALYSIS' || order.status === 'AUTHORIZED' || order.status === 'WAITING') {
            this._setCheckoutFeedback('Pagamento em análise pelo PagBank. Será liberado automaticamente após confirmação.', 'info');
            this._startPolling(order.id);
          } else {
            this._setCheckoutFeedback(`Cartão recusado (${order.paymentResponseMessage || order.status}).`, 'err');
          }
        }
      } catch (err) {
        this._setCheckoutFeedback((err && err.message) || 'Erro ao processar pagamento.', 'err');
      } finally {
        submitBtn.disabled = false;
      }
    }
  }

  const addon = new ApkFiatManager();
  global.GdcNativeAddons = {
    getAccountKey: () => addon.getAccountKey(),
    init: (game) => addon.init(game),
    enhanceShopCard: (game, item, card, owned) => addon.enhanceShopCard(game, item, card, owned),
    onShopRendered: (game) => addon.onShopRendered(game),
    onSocialEvent: (game, evType, payload) => addon.onSocialEvent(game, evType, payload)
  };
})(window);
