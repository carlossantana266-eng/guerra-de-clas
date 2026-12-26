// Guerra de Clãs — Pi Network SDK & Shop Bridge (v2)
(function (global) {
  'use strict';

  const SHOP_CATALOG = [
    {
      id: 'ouro_500',
      name: 'Punhado de Ouro',
      category: 'gold',
      icon: '🪙',
      pricePi: 0.5,
      priceGold: 0,
      gold: 500,
      oneTime: false,
      badge: 'Inicial',
      desc: '500 de Ouro imediato para melhorar suas primeiras tropas.'
    },
    {
      id: 'ouro_1500',
      name: 'Baú do Tesouro',
      category: 'gold',
      icon: '🧰',
      pricePi: 1.2,
      priceGold: 0,
      gold: 1500,
      oneTime: false,
      badge: 'Popular',
      desc: '1.500 de Ouro com ótimo custo-benefício para subir o baralho.'
    },
    {
      id: 'ouro_4000',
      name: 'Cofre Real',
      category: 'gold',
      icon: '🏰',
      pricePi: 2.9,
      priceGold: 0,
      gold: 4000,
      oneTime: false,
      badge: 'Melhor valor',
      desc: '4.000 de Ouro para maximizar guerreiros, magos e feitiços.'
    },
    {
      id: 'bau_guerra',
      name: 'Baú de Guerra',
      category: 'chest',
      icon: '🎁',
      pricePi: 1.8,
      priceGold: 260,
      gold: 300,
      upgradeRandomCard: 1,
      oneTime: false,
      badge: 'Carta +1',
      desc: 'Evolui 1 carta aleatória (+1 nível) e ainda entrega 300 de Ouro.'
    },
    {
      id: 'pacote_fundador',
      name: 'Pacote Fundador',
      category: 'bundle',
      icon: '⚡',
      pricePi: 3.5,
      priceGold: 0,
      gold: 2000,
      emblemUnlock: '⚡',
      goldBoostPct: 25,
      oneTime: true,
      badge: 'Único',
      desc: '2.000 Ouro, emblema exclusivo ⚡ e +25% de Ouro nas batalhas!'
    },
    {
      id: 'passe_cla',
      name: 'Passe do Clã VIP',
      category: 'vip',
      icon: '💎',
      pricePi: 5.0,
      priceGold: 0,
      gold: 3000,
      emblemUnlock: '💎',
      goldBoostPct: 50,
      oneTime: true,
      badge: 'VIP',
      desc: '3.000 Ouro, emblema 💎, moldura dourada e +50% Ouro permanente!'
    }
  ];

  function resolveSandbox() {
    const cfg = global.PI_CONFIG || {};
    try {
      const q = new URLSearchParams(global.location.search).get('sandbox');
      if (q === 'true' || q === '1') return true;
      if (q === 'false' || q === '0') return false;
    } catch {
      // Ignore invalid URL
    }
    return Boolean(cfg.sandbox);
  }

  function normalizeBackendUrl(raw) {
    if (!raw || typeof raw !== 'string') return '';
    const clean = raw.trim().replace(/\/+$/, '');
    if (!/^https?:\/\/[a-z0-9.-]+(:\d+)?(\/[^\s?#[\]]*)?$/i.test(clean)) return '';
    return clean;
  }

  function resolveBackendUrl() {
    const cfg = global.PI_CONFIG || {};
    try {
      const b = new URLSearchParams(global.location.search).get('backend');
      const fromQuery = normalizeBackendUrl(b);
      if (fromQuery) return fromQuery;
    } catch {
      // Ignore invalid URL
    }
    return normalizeBackendUrl(cfg.backendUrl || '');
  }

  class PiNetworkBridge {
    constructor() {
      const cfg = global.PI_CONFIG || {};
      this.sdkVersion = cfg.sdkVersion || '2.0';
      this.sandbox = resolveSandbox();
      this.backendUrl = resolveBackendUrl();
      this.allowDemoFallback = cfg.allowDemoFallback !== false;

      this.initialized = false;
      this.sdkAvailable = false;
      this.isPiBrowser = /PiBrowser/i.test(navigator.userAgent || '');
      this.inIframe = (() => {
        try { return global.self !== global.top; } catch { return true; }
      })();
      this.backendChecked = false;
      this._probePromise = null;
      this.backendReachable = Boolean(this.backendUrl);
      this.backendPiReady = Boolean(this.backendUrl);
      this.user = null;
      this.accessToken = null;
      this.onIncompleteCallback = null;

      this.init();
      this.probeBackend();
    }

    isPiContext() {
      let sandboxQuery = false;
      try {
        sandboxQuery = new URLSearchParams(global.location.search).has('sandbox');
      } catch {
        // Ignore
      }
      return this.isPiBrowser || this.inIframe || sandboxQuery;
    }

    isPiExclusiveAuth() {
      const host = ((global.location && global.location.hostname) || '').toLowerCase();
      let renderHost = '';
      if (this.backendUrl) {
        try {
          renderHost = new URL(this.backendUrl).hostname.toLowerCase();
        } catch {
          renderHost = '';
        }
      }
      const isRenderDomain = Boolean(host && (host === renderHost || host.endsWith('.onrender.com')));
      return Boolean(this.isPiContext() || isRenderDomain);
    }

    init() {
      if (this.initialized) return;
      if (typeof global.Pi !== 'undefined' && global.Pi && typeof global.Pi.init === 'function') {
        try {
          global.Pi.init({ version: this.sdkVersion, sandbox: this.sandbox });
          this.sdkAvailable = true;
          this.initialized = true;
        } catch (err) {
          console.warn('[PiBridge] Falha ao inicializar Pi SDK:', err);
          this.sdkAvailable = false;
        }
      }
    }

    isApkContainer() {
      try {
        if (global.GuerraAndroidBridge && typeof global.GuerraAndroidBridge.isOfficialApk === 'function' && global.GuerraAndroidBridge.isOfficialApk()) {
          return true;
        }
        return /GuerraDeClasAPK/i.test((global.navigator && global.navigator.userAgent) || '');
      } catch {
        return false;
      }
    }

    probeBackend() {
      if (this.backendChecked) return Promise.resolve(this.backendReachable);
      if (this._probePromise) return this._probePromise;
      this._probePromise = (async () => {
        const host = (global.location && global.location.hostname) || '';
        const isHttp = global.location.protocol === 'http:' || global.location.protocol === 'https:';
        const isApk = this.isApkContainer();
        if (!isHttp && !isApk) {
          this.backendChecked = true;
          this.backendReachable = false;
          return false;
        }
        if (!this.backendUrl && host.endsWith('.github.io')) {
          this.backendChecked = true;
          this.backendReachable = false;
          this.backendPiReady = false;
          return false;
        }
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 4500) : null;
        try {
          const fetchOpts = { cache: 'no-store' };
          if (ctrl) fetchOpts.signal = ctrl.signal;
          const res = await fetch(this._apiUrl('/health'), fetchOpts);
          if (res.ok) {
            const data = await res.json().catch(() => null);
            if (data && data.service === 'guerra-de-clas-pi-backend') {
              this.backendReachable = true;
              this.backendPiReady = Boolean(data.piApiConfigured);
              this.backendChecked = true;
              return true;
            }
          }
        } catch {
          // Static host or cold-starting remote backend
        } finally {
          if (timer) clearTimeout(timer);
        }
        this.backendChecked = true;
        this.backendReachable = Boolean(this.backendUrl);
        return this.backendReachable;
      })();
      return this._probePromise;
    }

    getModeLabel(i18n) {
      const tr = (k, fb) => (i18n && typeof i18n.t === 'function' ? i18n.t(k) : fb);
      if (this.sdkAvailable && this.isPiContext() && this.hasBackend()) {
        return this.sandbox ? tr('modeLiveTestnet', 'Pi Sandbox (Testnet)') : tr('modeLiveMainnet', 'Pi Network (Mainnet)');
      }
      if (this.sdkAvailable && this.isPiContext() && !this.hasBackend()) {
        return tr('modePiNoBackend', 'Pi Browser (sem backend)');
      }
      if (!this.allowDemoFallback || this.isPiExclusiveAuth()) {
        return tr('modePiBrowserRequired', 'Use o Pi Browser (Mainnet)');
      }
      if (this.hasBackend()) {
        return tr('modeServerDemo', 'Modo Demo (use Pi Browser p/ π)');
      }
      return tr('modeStaticDemo', 'Modo Demonstração');
    }

    hasBackend() {
      const isHttp = Boolean(global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:'));
      const isApk = this.isApkContainer();
      if (!isHttp && !isApk) return false;
      if (this.backendUrl) return true;
      if (!this.backendChecked) {
        const host = (global.location && global.location.hostname) || '';
        if (host.endsWith('.github.io')) return false;
        return true;
      }
      return this.backendReachable;
    }

    _apiUrl(path) {
      return `${this.backendUrl}${path}`;
    }

    async authenticate(onIncompletePayment) {
      this.init();
      await this.probeBackend();
      this.onIncompleteCallback = onIncompletePayment || null;

      if (!this.sdkAvailable || !this.isPiContext()) {
        if (!this.allowDemoFallback || this.isPiExclusiveAuth()) {
          throw new Error('Abra o jogo no Pi Browser para entrar com sua conta Pi.');
        }
        this.user = {
          uid: 'demo-pioneer',
          username: 'Pioneer_Demo',
          demo: true
        };
        return { user: this.user, mode: 'demo' };
      }

      const auth = await global.Pi.authenticate(['username', 'payments'], async (payment) => {
        await this._resolveIncompletePayment(payment);
      });

      this.accessToken = auth.accessToken;
      this.user = {
        uid: auth.user.uid,
        username: auth.user.username,
        demo: false
      };

      // Verify token with backend when available
      if (this.hasBackend()) {
        try {
          const res = await fetch(this._apiUrl('/api/pi/verify-user'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accessToken: this.accessToken })
          });
          if (res.ok) {
            const data = await res.json();
            if (data && data.user && data.user.username) {
              this.user.username = data.user.username;
              this.user.uid = data.user.uid || this.user.uid;
            }
          }
        } catch (err) {
          console.warn('[PiBridge] Aviso: backend de verificação indisponível:', err);
        }
      }

      return { user: this.user, mode: 'pi' };
    }

    async _resolveIncompletePayment(payment) {
      if (!payment || !payment.identifier) return;
      const paymentId = payment.identifier;
      const txid = payment.transaction && payment.transaction.txid ? payment.transaction.txid : null;
      if (!txid || !this.hasBackend()) return;
      try {
        const res = await fetch(this._apiUrl('/api/pi/payments/complete'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paymentId,
            txid,
            uid: this.user ? this.user.uid : undefined,
            metadata: payment.metadata || {}
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof this.onIncompleteCallback === 'function' && data && data.delivered) {
            this.onIncompleteCallback(data);
          }
        }
      } catch (err) {
        console.warn('[PiBridge] Falha ao concluir pagamento pendente:', err);
      }
    }

    async purchaseWithPi(item, context) {
      this.init();
      await this.probeBackend();

      // Demo fallback outside Pi Browser / static hosts (GitHub Pages & offline APK)
      if (!this.sdkAvailable || !this.isPiContext() || !this.hasBackend()) {
        if (!this.allowDemoFallback || this.isPiExclusiveAuth()) {
          throw new Error('Pagamentos reais em Pi exigem o Pi Browser e servidor backend configurado.');
        }
        return {
          status: 'demo_completed',
          paymentId: `demo-${Date.now()}`,
          txid: 'modo-demonstracao',
          itemId: item.id,
          amountPi: item.pricePi,
          mode: 'demo'
        };
      }

      if (!this.user || this.user.demo) {
        await this.authenticate(this.onIncompleteCallback);
      }

      return new Promise((resolve, reject) => {
        let settled = false;
        const done = (fn, val) => {
          if (settled) return;
          settled = true;
          fn(val);
        };

        global.Pi.createPayment(
          {
            amount: item.pricePi,
            memo: `Guerra de Clãs — ${item.name}`,
            metadata: {
              itemId: item.id,
              clanName: context && context.clanName ? context.clanName : '',
              uid: this.user ? this.user.uid : ''
            }
          },
          {
            onReadyForServerApproval: async (paymentId) => {
              try {
                const res = await fetch(this._apiUrl('/api/pi/payments/approve'), {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    paymentId,
                    itemId: item.id,
                    uid: this.user ? this.user.uid : '',
                    accessToken: this.accessToken || ''
                  })
                });
                if (!res.ok) {
                  const errBody = await res.json().catch(() => ({}));
                  throw new Error(errBody.error || 'Servidor recusou a aprovação do pagamento.');
                }
              } catch (err) {
                done(reject, err);
              }
            },
            onReadyForServerCompletion: async (paymentId, txid) => {
              try {
                const res = await fetch(this._apiUrl('/api/pi/payments/complete'), {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    paymentId,
                    txid,
                    itemId: item.id,
                    uid: this.user ? this.user.uid : '',
                    accessToken: this.accessToken || ''
                  })
                });
                if (!res.ok) {
                  const errBody = await res.json().catch(() => ({}));
                  throw new Error(errBody.error || 'Falha ao confirmar transação no servidor.');
                }
                const data = await res.json();
                done(resolve, {
                  status: 'completed',
                  paymentId,
                  txid,
                  itemId: item.id,
                  amountPi: item.pricePi,
                  mode: this.sandbox ? 'sandbox' : 'mainnet',
                  server: data
                });
              } catch (err) {
                done(reject, err);
              }
            },
            onCancel: (paymentId) => {
              done(resolve, { status: 'cancelled', paymentId });
            },
            onError: (error, payment) => {
              console.error('[PiBridge] Erro no pagamento Pi:', error, payment);
              done(reject, new Error((error && error.message) || 'Erro durante o pagamento Pi.'));
            }
          }
        );
      });
    }

    async fetchOrders() {
      if (!this.user || this.user.demo || !this.hasBackend()) return [];
      try {
        const res = await fetch(this._apiUrl(`/api/pi/orders/${encodeURIComponent(this.user.uid)}`), {
          headers: this.accessToken ? { Authorization: `Bearer ${this.accessToken}` } : {}
        });
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data.orders) ? data.orders : [];
      } catch {
        return [];
      }
    }
  }

  global.SHOP_CATALOG = SHOP_CATALOG;
  global.PiNetworkBridge = PiNetworkBridge;
})(window);
