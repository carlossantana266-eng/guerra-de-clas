// Guerra de Clãs — Módulo Social: Login, Amigos e Chat ao Vivo (Servidor SSE + Offline BroadcastChannel)
(function (global) {
  'use strict';

  const SESSION_KEY = 'guerra_de_clas_session_v1';
  const LOCAL_ACCOUNTS_KEY = 'guerra_de_clas_local_accounts_v1';
  const LOCAL_FRIENDS_KEY = 'guerra_de_clas_local_friends_v1';
  const LOCAL_CHAT_KEY = 'guerra_de_clas_local_chat_v1';
  const SOCIAL_SAVED_KEY = 'guerra_de_clas_social_saved_v1';
  const PKCE_SESSION_KEY = 'gdc_pkce_state_v1';

  const AUTH0_CONNECTIONS = {
    google: 'google-oauth2',
    facebook: 'facebook',
    x: 'twitter'
  };

  function toBase64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function randomPkceString(byteLen) {
    const arr = new Uint8Array(byteLen || 32);
    if (global.crypto && global.crypto.getRandomValues) {
      global.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return toBase64Url(arr);
  }

  async function sha256Base64Url(str) {
    if (!global.crypto || !global.crypto.subtle || !global.TextEncoder) return str;
    const digest = await global.crypto.subtle.digest('SHA-256', new global.TextEncoder().encode(str));
    return toBase64Url(new Uint8Array(digest));
  }

  const DEFAULT_COMMANDERS = [
    { id: 'npc_valquiria', username: 'Valquiria_BR', friendCode: '#GDC-V4L1', clanName: 'Escudo Solar', clanEmblem: '⚔️', crowns: 7, isPi: false, isBot: true, online: true, deck: ['cavaleiro', 'arqueira', 'guerreiro', 'saraivada', 'mago'] },
    { id: 'npc_mestrepi', username: 'MestrePi', friendCode: '#GDC-M3S7', clanName: 'Guardiões Pi', clanEmblem: '👑', crowns: 9, isPi: true, isBot: true, online: true, deck: ['gigante', 'mago', 'arqueira', 'bolafogo', 'barbaros'] },
    { id: 'npc_reiarthur', username: 'ReiArthur', friendCode: '#GDC-K1NG', clanName: 'Távola Real', clanEmblem: '🦁', crowns: 5, isPi: false, isBot: true, online: true, deck: ['guerreiro', 'cavaleiro', 'arqueira', 'gigante', 'saraivada'] }
  ];

  function genCode(seed) {
    let h = 2166136261;
    const s = `${seed}:${Date.now()}`;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `#GDC-${(h >>> 0).toString(16).toUpperCase().padStart(4, '0').slice(0, 4)}`;
  }

  async function localHash(str) {
    if (global.crypto && global.crypto.subtle && global.TextEncoder) {
      const buf = await global.crypto.subtle.digest('SHA-256', new global.TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
    }
    return `f_${h >>> 0}`;
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore storage quota errors
    }
  }

  class SocialManager {
    constructor(piBridge, i18n) {
      this.pi = piBridge;
      this.i18n = i18n;
      this.session = loadJson(SESSION_KEY, null);
      if (this.isPiExclusiveAuth() && this.session) {
        const su = this.session.user;
        if (!su || !su.isPi || su.demo || this.session.mode !== 'pi') {
          this.session = null;
          saveJson(SESSION_KEY, null);
        }
      }
      if (!this.session || !this.session.guestCode) {
        this.guestCode = (this.session && this.session.guestCode) || genCode('guest');
      } else {
        this.guestCode = this.session.guestCode;
      }

      this.eventSource = null;
      this.broadcastChannel = typeof global.BroadcastChannel === 'function'
        ? new global.BroadcastChannel('guerra_de_clas_chat_v1')
        : null;
      this.liveConnected = false;
      this.onlineCount = 1;
      this.activeMatchRoom = 'arena_geral';
      this.mySubjectKey = null;
      this.moderation = {
        strikes: 0,
        canChat: true,
        canVoice: true,
        permanentBan: false,
        autoSuspended: false,
        restriction: null,
        remainingMs: 0
      };
      this.messages = { global: [], clan: [], match: [], dm: {} };
      this.friendsState = {
        friends: [],
        incomingRequests: [],
        outgoingRequests: [],
        suggested: [...DEFAULT_COMMANDERS]
      };
      this.unreadChat = 0;
      this.chatOpen = false;
      this.activeChatChannel = 'global';
      this.activeDmFriendId = null;
      this.listeners = [];
      this.voice = new VoiceChatManager(this);

      if (this.broadcastChannel) {
        this.broadcastChannel.onmessage = (ev) => {
          const pkt = ev.data;
          if (!pkt || pkt.type !== 'chat_msg' || !pkt.msg) return;
          this._ingestMessage(pkt.msg);
        };
      }

      this._initLocalSeed();
    }

    _initLocalSeed() {
      const savedMsgs = loadJson(LOCAL_CHAT_KEY, null);
      if (savedMsgs && Array.isArray(savedMsgs.global)) {
        this.messages.global = savedMsgs.global;
        this.messages.clan = Array.isArray(savedMsgs.clan) ? savedMsgs.clan : [];
        this.messages.match = Array.isArray(savedMsgs.match) ? savedMsgs.match : [];
        this.messages.dm = savedMsgs.dm && typeof savedMsgs.dm === 'object' ? savedMsgs.dm : {};
      } else {
        this.messages.global = [
          {
            id: 'seed-1',
            channel: 'global',
            fromId: 'npc_mestrepi',
            fromName: 'MestrePi',
            fromEmblem: '👑',
            fromClan: 'Guardiões Pi',
            isPi: true,
            text: 'Bem-vindos ao Chat ao Vivo! Adicione amigos ou desafie outros clãs.',
            ts: Date.now() - 90000
          }
        ];
        this._persistLocalChat();
      }
      const lf = loadJson(LOCAL_FRIENDS_KEY, null);
      if (lf && Array.isArray(lf.friends)) {
        this.friendsState.friends = lf.friends;
        this.friendsState.incomingRequests = lf.incomingRequests || [];
        this.friendsState.outgoingRequests = lf.outgoingRequests || [];
        this._recomputeLocalSuggested();
      }
    }

    _persistLocalChat() {
      saveJson(LOCAL_CHAT_KEY, {
        global: this.messages.global.slice(-60),
        clan: this.messages.clan.slice(-60),
        match: (this.messages.match || []).slice(-60),
        dm: this.messages.dm
      });
    }

    _persistLocalFriends() {
      saveJson(LOCAL_FRIENDS_KEY, {
        friends: this.friendsState.friends,
        incomingRequests: this.friendsState.incomingRequests,
        outgoingRequests: this.friendsState.outgoingRequests
      });
    }

    isPiExclusiveAuth() {
      return Boolean(this.pi && typeof this.pi.isPiExclusiveAuth === 'function' && this.pi.isPiExclusiveAuth());
    }

    onChange(fn) {
      this.listeners.push(fn);
    }

    _emit(type, payload) {
      this.listeners.forEach((fn) => fn(type, payload));
    }

    _apiUrl(path) {
      return this.pi ? this.pi._apiUrl(path) : path;
    }

    hasServer() {
      return Boolean(this.pi && this.pi.hasBackend());
    }

    getUser() {
      return this.session && this.session.user ? this.session.user : null;
    }

    getFriendCode() {
      const u = this.getUser();
      return (u && u.friendCode) || this.guestCode;
    }

    isLoggedIn() {
      return Boolean(this.getUser());
    }

    _saveSession(token, user, mode) {
      this.session = { token, user, mode, guestCode: this.guestCode };
      saveJson(SESSION_KEY, this.session);
      this._emit('auth', this.session);
    }

    // ========== AUTH ==========
    async register(username, password, clanName, clanEmblem, crowns) {
      if (this.isPiExclusiveAuth()) {
        throw new Error(this.i18n.t('authPiOnlyRequired'));
      }
      const clean = String(username || '').trim().replace(/^@+/, '');
      if (clean.length < 3 || clean.length > 20) {
        throw new Error(this.i18n.t('authErrShortUser'));
      }
      if (String(password || '').length < 6) {
        throw new Error(this.i18n.t('authErrShortPass'));
      }

      if (this.pi) await this.pi.probeBackend();
      if (this.hasServer()) {
        const res = await fetch(this._apiUrl('/api/auth/register'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: clean, password, clanName, clanEmblem, crowns })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const fallback = res.status === 409
            ? this.i18n.t('authErrUserExists')
            : res.status === 400
              ? this.i18n.t('authErrShortUser')
              : this.i18n.t('authErrServer');
          throw new Error(data.error || fallback);
        }
        this._saveSession(data.token, data.user, 'server');
        this.connectStream(clanName);
        await this.refreshFriends();
        return data.user;
      }

      // Offline / static local account fallback
      const accounts = loadJson(LOCAL_ACCOUNTS_KEY, {});
      const key = clean.toLowerCase();
      if (accounts[key]) {
        throw new Error(this.i18n.t('authErrUserExists'));
      }
      const passHash = await localHash(`gdc:${key}:${password}`);
      const user = {
        id: `local_${key}`,
        username: clean,
        friendCode: genCode(key),
        clanName: clanName || 'Clã Escudo Azul',
        clanEmblem: clanEmblem || '🛡️',
        crowns: Number(crowns || 0),
        isPi: false
      };
      accounts[key] = { ...user, passHash };
      saveJson(LOCAL_ACCOUNTS_KEY, accounts);
      this._saveSession(`local-${key}`, user, 'local');
      return user;
    }

    async login(username, password) {
      if (this.isPiExclusiveAuth()) {
        throw new Error(this.i18n.t('authPiOnlyRequired'));
      }
      const clean = String(username || '').trim().replace(/^@+/, '');
      if (clean.length < 3) throw new Error(this.i18n.t('authErrShortUser'));
      if (String(password || '').length < 6) throw new Error(this.i18n.t('authErrShortPass'));

      if (this.pi) await this.pi.probeBackend();
      if (this.hasServer()) {
        const res = await fetch(this._apiUrl('/api/auth/login'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: clean, password })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const fallback = res.status === 401
            ? this.i18n.t('authErrBadCreds')
            : this.i18n.t('authErrServer');
          throw new Error(data.error || fallback);
        }
        this._saveSession(data.token, data.user, 'server');
        this.connectStream(data.user.clanName);
        await this.refreshFriends();
        return data.user;
      }

      const accounts = loadJson(LOCAL_ACCOUNTS_KEY, {});
      const key = clean.toLowerCase();
      const acc = accounts[key];
      const passHash = await localHash(`gdc:${key}:${password}`);
      if (!acc || acc.passHash !== passHash) {
        throw new Error(this.i18n.t('authErrBadCreds'));
      }
      const user = {
        id: acc.id,
        username: acc.username,
        friendCode: acc.friendCode,
        clanName: acc.clanName,
        clanEmblem: acc.clanEmblem,
        crowns: acc.crowns || 0,
        isPi: false
      };
      this._saveSession(`local-${key}`, user, 'local');
      return user;
    }

    async linkPiUser(piResult, clanName, clanEmblem, crowns) {
      if (!piResult || !piResult.user) return null;
      if (this.pi) await this.pi.probeBackend();
      if (this.hasServer() && this.pi && this.pi.accessToken && !piResult.user.demo) {
        try {
          const res = await fetch(this._apiUrl('/api/auth/pi'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              accessToken: this.pi.accessToken,
              clanName,
              clanEmblem,
              crowns
            })
          });
          if (res.ok) {
            const data = await res.json();
            this._saveSession(data.token, data.user, 'pi');
            this.connectStream(data.user.clanName);
            await this.refreshFriends();
            return data.user;
          }
        } catch {
          // Fall back to local Pi session
        }
      }

      const user = {
        id: `pi_${piResult.user.uid}`,
        username: piResult.user.username,
        friendCode: genCode(piResult.user.uid),
        clanName: clanName || 'Clã Pi Pioneer',
        clanEmblem: clanEmblem || '🛡️',
        crowns: Number(crowns || 0),
        isPi: true,
        provider: 'pi',
        demo: Boolean(piResult.user.demo)
      };
      this._saveSession(`pi-local-${piResult.user.uid}`, user, piResult.user.demo ? 'local' : 'pi');
      return user;
    }

    isAuth0Configured() {
      if (this.isPiExclusiveAuth()) return false;
      const cfg = global.PI_CONFIG && global.PI_CONFIG.auth0;
      const isWeb = global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:');
      if (!cfg || !cfg.domain || !cfg.clientId || !isWeb) return false;
      const host = String(cfg.domain).trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
      const cid = String(cfg.clientId).trim();
      if (!cid || /[\[\]\s<>]/.test(cid)) return false;
      return /^[a-z0-9.-]+(:\d+)?$/i.test(host);
    }

    canLaunchExternalAuth0() {
      if (this.isPiExclusiveAuth()) return false;
      const cfg = global.PI_CONFIG && global.PI_CONFIG.auth0;
      if (!cfg || !cfg.domain || !cfg.clientId) return false;
      const hasNative = Boolean(
        global.GuerraAndroidBridge &&
        typeof global.GuerraAndroidBridge.openAuthInBrowser === 'function'
      );
      return Boolean(hasNative && this.pi && this.pi.isApkContainer());
    }

    startAuth0FromApk(provider) {
      if (this.isPiExclusiveAuth()) {
        throw new Error(this.i18n.t('authPiOnlyRequired'));
      }
      if (!this.canLaunchExternalAuth0()) return false;
      if (this.hasServer()) {
        fetch(this._apiUrl('/health'), { cache: 'no-store', keepalive: true }).catch(() => {});
      }
      const prov = provider === 'facebook' || provider === 'x' ? provider : 'google';
      const target = `https://carlossantana266-eng.github.io/guerra-de-clas/?apk_oauth=${encodeURIComponent(prov)}`;
      return Boolean(global.GuerraAndroidBridge.openAuthInBrowser(target));
    }

    _canonicalRedirectUri() {
      const cleanPath = (global.location.pathname || '/').replace(/\/index\.html$/i, '/');
      return `${global.location.origin}${cleanPath}`;
    }

    getSavedSocialAccounts(provider) {
      const all = loadJson(SOCIAL_SAVED_KEY, []);
      if (!Array.isArray(all)) return [];
      return provider ? all.filter((a) => a.provider === provider) : all;
    }

    _rememberSocialAccount(provider, identifier, user) {
      const all = loadJson(SOCIAL_SAVED_KEY, []);
      const cleanId = String(identifier || user.username || '').trim();
      const next = [
        { provider, identifier: cleanId, username: user.username, friendCode: user.friendCode, ts: Date.now() },
        ...(Array.isArray(all) ? all.filter((a) => !(a.provider === provider && a.identifier.toLowerCase() === cleanId.toLowerCase())) : [])
      ].slice(0, 8);
      saveJson(SOCIAL_SAVED_KEY, next);
    }

    async startAuth0SocialLogin(provider, opts) {
      if (this.isPiExclusiveAuth()) {
        throw new Error(this.i18n.t('authPiOnlyRequired'));
      }
      if (!this.isAuth0Configured()) {
        throw new Error('Auth0 não configurado.');
      }
      if (this.hasServer()) {
        fetch(this._apiUrl('/health'), { cache: 'no-store', keepalive: true }).catch(() => {});
      }
      const cfg = global.PI_CONFIG.auth0;
      const domain = String(cfg.domain).trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
      const clientId = String(cfg.clientId).trim();
      const connection = AUTH0_CONNECTIONS[provider] || 'google-oauth2';
      const verifier = randomPkceString(32);
      const state = randomPkceString(18);
      const challenge = await sha256Base64Url(verifier);
      const redirectUri = this._canonicalRedirectUri();

      try {
        global.sessionStorage.setItem(PKCE_SESSION_KEY, JSON.stringify({
          verifier,
          state,
          provider,
          domain,
          clientId,
          redirectUri,
          apkHandoff: Boolean(opts && opts.apkHandoff)
        }));
      } catch {
        throw new Error(this.i18n.t('authErrServer'));
      }

      const scheme = domain.startsWith('127.0.0.1:') ? 'http' : 'https';
      const params = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: 'openid profile email',
        connection,
        state,
        code_challenge: challenge,
        code_challenge_method: 'S256'
      });
      global.location.assign(`${scheme}://${domain}/authorize?${params.toString()}`);
    }

    async handleOAuthCallback(clanName, clanEmblem, crowns) {
      if (this.isPiExclusiveAuth()) return null;
      let query;
      try {
        query = new URLSearchParams(global.location.search);
      } catch {
        return null;
      }
      const code = query.get('code');
      const state = query.get('state');
      const oauthErr = query.get('error');
      if (!code && !oauthErr) return null;

      let pending = null;
      try {
        const raw = global.sessionStorage.getItem(PKCE_SESSION_KEY);
        if (raw) pending = JSON.parse(raw);
      } catch {
        pending = null;
      }

      if (!pending && !state) return null;

      try {
        global.sessionStorage.removeItem(PKCE_SESSION_KEY);
      } catch {
        // Ignore storage cleanup failure
      }

      if (global.history && typeof global.history.replaceState === 'function') {
        const cleanPath = (global.location.pathname || '/').replace(/\/index\.html$/i, '/');
        global.history.replaceState({}, global.document.title, cleanPath);
      }

      if (oauthErr) {
        throw new Error(query.get('error_description') || oauthErr || this.i18n.t('authErrServer'));
      }
      if (!pending || !state || pending.state !== state || !pending.verifier || !/^[a-z0-9.-]+(:\d+)?$/i.test(String(pending.domain || ''))) {
        throw new Error(this.i18n.t('authErrServer'));
      }

      const scheme = pending.domain.startsWith('127.0.0.1:') ? 'http' : 'https';
      const tokenRes = await fetch(`${scheme}://${pending.domain}/oauth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: pending.clientId,
          code_verifier: pending.verifier,
          code,
          redirect_uri: pending.redirectUri
        }).toString()
      });
      const tokenData = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || this.i18n.t('authErrServer'));
      }

      if (this.pi) await this.pi.probeBackend();
      if (this.hasServer()) {
        const backoffMs = [1500, 3000, 5000, 8000];
        let lastErr = null;
        for (let attempt = 0; attempt <= backoffMs.length; attempt += 1) {
          const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
          const timer = ctrl ? setTimeout(() => ctrl.abort(), 20000) : null;
          try {
            const opts = {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                accessToken: tokenData.access_token,
                idToken: tokenData.id_token || '',
                provider: pending.provider,
                clanName,
                clanEmblem,
                crowns
              })
            };
            if (ctrl) opts.signal = ctrl.signal;
            const res = await fetch(this._apiUrl('/api/auth/oauth/auth0'), opts);
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.user) {
              if (typeof data.isAdmin === 'boolean') data.user.isAdmin = data.isAdmin;
              this._rememberSocialAccount(pending.provider, data.user.email || data.user.username, data.user);
              this._saveSession(data.token, data.user, pending.provider);
              let apkHandoffCode = '';
              if (pending.apkHandoff) {
                try {
                  const lc = await this.createLinkCode();
                  if (lc && lc.code) apkHandoffCode = lc.code;
                } catch (_) {}
              }
              return { ok: true, user: data.user, apkHandoffCode };
            }
            if (res.status === 401 || res.status === 400) {
              const authErr = new Error(data.error || this.i18n.t('authErrServer'));
              authErr.fatal = true;
              throw authErr;
            }
            lastErr = new Error(data.error || `HTTP ${res.status}`);
          } catch (err) {
            if (err && err.fatal) throw err;
            lastErr = err;
          } finally {
            if (timer) clearTimeout(timer);
          }
          if (attempt < backoffMs.length) {
            await new Promise((r) => setTimeout(r, backoffMs[attempt]));
          }
        }
        throw lastErr || new Error(this.i18n.t('authErrServer'));
      }

      const userInfoRes = await fetch(`${scheme}://${pending.domain}/userinfo`, {
        headers: { Authorization: `Bearer ${tokenData.access_token}` }
      });
      const profile = await userInfoRes.json().catch(() => null);
      if (!userInfoRes.ok || !profile || !profile.sub) {
        throw new Error(this.i18n.t('authErrServer'));
      }
      const rawName = String(profile.nickname || profile.preferred_username || profile.name || profile.email || pending.provider)
        .split('@')[0]
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9._-\u00C0-\u024F]/g, '')
        .slice(0, 18);
      const cleanName = rawName.length >= 3 ? rawName : `${rawName || pending.provider}_gdc`.slice(0, 18);
      const accounts = loadJson(LOCAL_ACCOUNTS_KEY, {});
      const subHash = (await localHash(`${pending.provider}:${profile.sub}`)).slice(0, 12);
      const localKey = `oa_${pending.provider}_${subHash}`;
      let savedAcc = accounts[localKey];
      if (!savedAcc) {
        savedAcc = {
          id: localKey,
          username: cleanName,
          friendCode: genCode(profile.sub),
          provider: pending.provider,
          clanName: clanName || 'Clã Escudo Azul',
          clanEmblem: clanEmblem || '🛡️',
          crowns: Number(crowns || 0),
          isPi: false
        };
        accounts[localKey] = savedAcc;
        saveJson(LOCAL_ACCOUNTS_KEY, accounts);
      }
      const user = {
        id: savedAcc.id,
        username: savedAcc.username || cleanName,
        friendCode: savedAcc.friendCode,
        clanName: savedAcc.clanName || clanName || 'Clã Escudo Azul',
        clanEmblem: savedAcc.clanEmblem || clanEmblem || '🛡️',
        crowns: Number(savedAcc.crowns || crowns || 0),
        isPi: false,
        provider: pending.provider
      };
      this._rememberSocialAccount(pending.provider, profile.email || user.username, user);
      this._saveSession(`oauth-${pending.provider}-${Date.now()}`, user, pending.provider);
      return { ok: true, user };
    }

    async socialLogin(provider, identifier, displayName, clanName, clanEmblem, crowns) {
      if (this.isPiExclusiveAuth()) {
        throw new Error(this.i18n.t('authPiOnlyRequired'));
      }
      const cleanId = String(identifier || '').trim().slice(0, 80);
      if (cleanId.length < 3) {
        throw new Error(this.i18n.t('authSocialErrId'));
      }
      const prov = provider === 'facebook' || provider === 'x' ? provider : 'google';

      if (this.pi) await this.pi.probeBackend();
      if (this.hasServer()) {
        const res = await fetch(this._apiUrl('/api/auth/social'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: prov,
            identifier: cleanId,
            displayName: String(displayName || '').trim().slice(0, 20),
            clanName,
            clanEmblem,
            crowns
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || this.i18n.t('authErrServer'));
        this._rememberSocialAccount(prov, cleanId, data.user);
        this._saveSession(data.token, data.user, prov);
        this.connectStream(data.user.clanName);
        await this.refreshFriends();
        return data.user;
      }

      // Static GitHub Pages / Offline APK fallback
      const accounts = loadJson(LOCAL_ACCOUNTS_KEY, {});
      const normKey = `soc_${prov}_${cleanId.toLowerCase()}`;
      let acc = accounts[normKey];
      if (!acc) {
        const rawCand = String(displayName || '').trim()
          || (cleanId.includes('@') && !cleanId.startsWith('@') ? cleanId.split('@')[0] : cleanId.replace(/^@+/, ''));
        let uname = rawCand.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9._-\u00C0-\u024F]/g, '').slice(0, 18);
        if (uname.length < 3) uname = `${uname || prov}_gdc`.slice(0, 18);
        const idHash = (await localHash(normKey)).slice(0, 10);
        acc = {
          id: `soc_${prov}_${idHash}`,
          username: uname,
          friendCode: genCode(normKey),
          provider: prov,
          clanName: clanName || 'Clã Escudo Azul',
          clanEmblem: clanEmblem || '🛡️',
          crowns: Number(crowns || 0),
          isPi: false
        };
        accounts[normKey] = acc;
        saveJson(LOCAL_ACCOUNTS_KEY, accounts);
      }
      const user = {
        id: acc.id,
        username: acc.username,
        friendCode: acc.friendCode,
        provider: prov,
        clanName: acc.clanName || clanName || 'Clã Escudo Azul',
        clanEmblem: acc.clanEmblem || clanEmblem || '🛡️',
        crowns: acc.crowns || Number(crowns || 0),
        isPi: false
      };
      this._rememberSocialAccount(prov, cleanId, user);
      this._saveSession(`local-soc-${prov}`, user, prov);
      return user;
    }

    _hasServerSession() {
      const tok = this.session && this.session.token;
      return Boolean(
        this.hasServer() &&
        tok &&
        !tok.startsWith('local-') &&
        !tok.startsWith('pi-local-') &&
        !tok.startsWith('oauth-')
      );
    }

    isLocalOnlySession() {
      const tok = this.session && this.session.token;
      return Boolean(
        this.session &&
        this.session.user &&
        (!tok || tok.startsWith('local-') || tok.startsWith('pi-local-') || tok.startsWith('oauth-'))
      );
    }

    async fetchSessionUser() {
      if (!this._hasServerSession()) return this.getUser();
      try {
        const res = await fetch(this._apiUrl('/api/auth/me'), {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${this.session.token}`
          }
        });
        if (res.status === 401) {
          this.logout();
          this._emit('auth_expired', { reason: 'expired' });
          return null;
        }
        if (!res.ok) return this.getUser();
        const data = await res.json();
        if (data && data.moderation) {
          this.moderation = data.moderation;
          if (this.voice) this.voice.enforceModeration(this.moderation);
          this._emit('moderation', this.moderation);
        }
        if (data && data.user && this.session) {
          if (typeof data.isAdmin === 'boolean' && data.user.isAdmin !== data.isAdmin) {
            data.user.isAdmin = data.isAdmin;
          }
          const prev = JSON.stringify(this.session.user || null);
          const next = JSON.stringify(data.user);
          if (prev !== next) {
            this._saveSession(this.session.token, data.user, this.session.mode);
          } else {
            this._emit('social_sync', this.session);
          }
          return data.user;
        }
      } catch (_) {}
      return this.getUser();
    }

    async createLinkCode() {
      if (!this._hasServerSession()) {
        throw new Error(this.i18n.t('authErrServer'));
      }
      const res = await fetch(this._apiUrl('/api/auth/link-code'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.session.token}`
        },
        body: '{}'
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.code) {
        throw new Error(data.error || this.i18n.t('authErrServer'));
      }
      return data;
    }

    async exchangeLinkCode(code) {
      if (this.pi) await this.pi.probeBackend();
      if (!this.hasServer()) {
        throw new Error(this.i18n.t('authErrServer'));
      }
      const res = await fetch(this._apiUrl('/api/auth/link-code/exchange'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: String(code || '').trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || this.i18n.t('authErrBadCreds'));
      }
      if (typeof data.isAdmin === 'boolean') data.user.isAdmin = data.isAdmin;
      const mode = data.provider || data.user.provider || 'server';
      this._saveSession(data.token, data.user, mode);
      this.connectStream(data.user.clanName);
      await this.refreshFriends();
      return data.user;
    }

    async requestAdminGrant() {
      if (!this._hasServerSession()) {
        return { ok: false, error: 'Sessão de servidor não autenticada.' };
      }
      try {
        const res = await fetch(this._apiUrl('/api/admin/grant'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.session.token}`
          },
          body: '{}'
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, status: res.status, error: data.error || `HTTP ${res.status}` };
        }
        if (data && data.user && this.session) {
          this.session.user = data.user;
          saveJson(SESSION_KEY, this.session);
          this._emit('social_sync', this.session);
        }
        return data;
      } catch (err) {
        return { ok: false, error: err && err.message ? err.message : 'Erro de rede.' };
      }
    }

    async syncProfile(clanName, clanEmblem, crowns, extra = {}) {
      const user = this.getUser();
      if (!user) return;
      user.clanName = clanName;
      user.clanEmblem = clanEmblem;
      if (typeof crowns === 'number') user.crowns = crowns;
      if (extra && typeof extra.trophies === 'number') user.trophies = extra.trophies;
      if (extra && typeof extra.wins === 'number') user.wins = extra.wins;
      if (extra && Array.isArray(extra.deck)) user.deck = extra.deck;
      this._saveSession(this.session.token, user, this.session.mode);

      if (this._hasServerSession()) {
        try {
          const payload = { clanName, clanEmblem, crowns };
          if (extra && typeof extra.trophies === 'number') payload.trophies = extra.trophies;
          if (extra && typeof extra.wins === 'number') payload.wins = extra.wins;
          if (extra && Array.isArray(extra.deck)) payload.deck = extra.deck;
          await fetch(this._apiUrl('/api/auth/profile'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${this.session.token}`
            },
            body: JSON.stringify(payload)
          });
        } catch {
          // Ignore sync failure
        }
      } else if (this.session.mode === 'local') {
        const accounts = loadJson(LOCAL_ACCOUNTS_KEY, {});
        const key = user.username.toLowerCase();
        if (accounts[key]) {
          accounts[key].clanName = clanName;
          accounts[key].clanEmblem = clanEmblem;
          accounts[key].crowns = user.crowns;
          if (typeof user.trophies === 'number') accounts[key].trophies = user.trophies;
          if (typeof user.wins === 'number') accounts[key].wins = user.wins;
          saveJson(LOCAL_ACCOUNTS_KEY, accounts);
        }
      }
    }

    logout() {
      this.session = null;
      try {
        localStorage.removeItem(SESSION_KEY);
      } catch {
        // Ignore
      }
      this.disconnectStream();
      this._emit('auth', null);
    }

    // ========== FRIENDS ==========
    _recomputeLocalSuggested() {
      const taken = new Set(this.friendsState.friends.map((f) => f.id));
      this.friendsState.suggested = DEFAULT_COMMANDERS.filter((c) => !taken.has(c.id));
    }

    async refreshFriends() {
      if (this._hasServerSession()) {
        try {
          const res = await fetch(this._apiUrl('/api/friends'), {
            headers: { Authorization: `Bearer ${this.session.token}` }
          });
          if (res.ok) {
            const data = await res.json();
            this.friendsState = {
              friends: data.friends || [],
              incomingRequests: data.incomingRequests || [],
              outgoingRequests: data.outgoingRequests || [],
              suggested: data.suggested || []
            };
            this._emit('friends', this.friendsState);
            return this.friendsState;
          }
        } catch {
          // Fallback to local
        }
      }
      this._recomputeLocalSuggested();
      this._emit('friends', this.friendsState);
      return this.friendsState;
    }

    async addFriend(query) {
      if (this.isPiExclusiveAuth() && (!this.getUser() || !this.getUser().isPi)) {
        throw new Error(this.i18n.t('friendsPiLoginRequired'));
      }
      const q = String(query || '').trim();
      if (!q) throw new Error(this.i18n.t('friendsNotFound'));

      if (this._hasServerSession()) {
        const res = await fetch(this._apiUrl('/api/friends/request'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.session.token}`
          },
          body: JSON.stringify({ query: q })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || this.i18n.t('friendsNotFound'));
        await this.refreshFriends();
        return data;
      }

      // Offline / local friend add (matches built-in commanders or local accounts)
      const me = this.getUser();
      const upper = q.toUpperCase();
      const cleanName = q.replace(/^@+/, '').toLowerCase();
      if (me && (me.username.toLowerCase() === cleanName || me.friendCode.toUpperCase() === upper)) {
        throw new Error(this.i18n.t('friendsSelfErr'));
      }
      if (upper === this.guestCode.toUpperCase()) {
        throw new Error(this.i18n.t('friendsSelfErr'));
      }

      const accounts = loadJson(LOCAL_ACCOUNTS_KEY, {});
      const localMatches = Object.values(accounts).map((a) => ({
        id: a.id,
        username: a.username,
        friendCode: a.friendCode,
        clanName: a.clanName,
        clanEmblem: a.clanEmblem,
        crowns: a.crowns || 0,
        isPi: false,
        online: true
      }));
      const pool = [...DEFAULT_COMMANDERS, ...localMatches];
      const target = pool.find(
        (u) => u.friendCode.toUpperCase() === upper || u.username.toLowerCase() === cleanName
      );
      if (!target) {
        throw new Error(this.i18n.t('friendsNotFound'));
      }
      if (this.friendsState.friends.some((f) => f.id === target.id)) {
        throw new Error(this.i18n.t('friendsAlreadyFriend'));
      }
      this.friendsState.friends.push({ ...target, requestId: `local-${target.id}` });
      this._persistLocalFriends();
      this._recomputeLocalSuggested();
      this._emit('friends', this.friendsState);
      return { ok: true, status: 'accepted', target };
    }

    async respondFriendRequest(requestId, action) {
      if (this.isPiExclusiveAuth() && (!this.getUser() || !this.getUser().isPi)) {
        throw new Error(this.i18n.t('friendsPiLoginRequired'));
      }
      if (this._hasServerSession()) {
        const res = await fetch(this._apiUrl('/api/friends/respond'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.session.token}`
          },
          body: JSON.stringify({ requestId, action })
        });
        if (res.ok) {
          await this.refreshFriends();
          return;
        }
      }
      this.friendsState.incomingRequests = this.friendsState.incomingRequests.filter((r) => r.requestId !== requestId);
      this._persistLocalFriends();
      this._emit('friends', this.friendsState);
    }

    async removeFriend(friendId) {
      if (this.isPiExclusiveAuth() && (!this.getUser() || !this.getUser().isPi)) {
        throw new Error(this.i18n.t('friendsPiLoginRequired'));
      }
      if (this._hasServerSession()) {
        await fetch(this._apiUrl(`/api/friends/${encodeURIComponent(friendId)}`), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${this.session.token}` }
        }).catch(() => {});
        await this.refreshFriends();
        return;
      }
      this.friendsState.friends = this.friendsState.friends.filter((f) => f.id !== friendId);
      this._persistLocalFriends();
      this._recomputeLocalSuggested();
      this._emit('friends', this.friendsState);
    }

    getPendingRequestsCount() {
      return (this.friendsState.incomingRequests || []).length;
    }

    // ========== LIVE CHAT + WEBRTC SIGNALING ==========
    setMatchRoom(room, clanName) {
      const clean = String(room || 'arena_geral').trim().toLowerCase().replace(/^match:/, '').replace(/[^a-z0-9_:-]/g, '').slice(0, 48) || 'arena_geral';
      const changed = this.activeMatchRoom !== clean;
      this.activeMatchRoom = clean;
      if (changed && this.hasServer()) {
        this.connectStream(clanName || (this.getUser() && this.getUser().clanName) || 'geral', clean);
      }
      return clean;
    }

    connectStream(clanName, matchRoom) {
      this.disconnectStream();
      if (matchRoom) {
        this.activeMatchRoom = String(matchRoom).trim().toLowerCase().replace(/[^a-z0-9_:-]/g, '').slice(0, 48) || 'arena_geral';
      }
      if (!this.hasServer() || typeof global.EventSource !== 'function') {
        this.liveConnected = false;
        this._emit('chat_status', { live: false, online: 1 });
        return;
      }

      const token = this._hasServerSession() ? this.session.token : '';
      const me = this.getUser();
      const params = new URLSearchParams();
      if (token) params.set('token', token);
      if (clanName) params.set('clan', clanName);
      if (this.activeMatchRoom) params.set('match', this.activeMatchRoom);
      if (me && me.username) params.set('name', me.username);
      if (global.GdcNativeAddons && typeof global.GdcNativeAddons.getAccountKey === 'function') {
        const ak = global.GdcNativeAddons.getAccountKey();
        if (ak) params.set('accountKey', ak);
      }

      try {
        const es = new global.EventSource(this._apiUrl(`/api/chat/stream?${params.toString()}`));
        this.eventSource = es;

        es.addEventListener('hello', (ev) => {
          this.liveConnected = true;
          try {
            const d = JSON.parse(ev.data);
            this.onlineCount = Math.max(1, Number(d.online || 1));
            if (d.subjectKey) this.mySubjectKey = d.subjectKey;
            if (d.moderation) {
              this.moderation = d.moderation;
              if (this.voice) this.voice.enforceModeration(this.moderation);
              this._emit('moderation', this.moderation);
            }
          } catch {
            // Ignore
          }
          this._emit('chat_status', { live: true, online: this.onlineCount });
        });

        es.addEventListener('presence', (ev) => {
          try {
            const d = JSON.parse(ev.data);
            this.onlineCount = Math.max(1, Number(d.online || 1));
            this._emit('chat_status', { live: true, online: this.onlineCount });
          } catch {
            // Ignore
          }
        });

        es.addEventListener('message', (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            this._ingestMessage(msg);
          } catch {
            // Ignore
          }
        });

        es.addEventListener('moderation_update', (ev) => {
          try {
            const d = JSON.parse(ev.data);
            if (d && d.moderation) {
              this.moderation = d.moderation;
              if (this.voice) this.voice.enforceModeration(this.moderation);
              this._emit('moderation', this.moderation);
            }
          } catch {
            // Ignore
          }
        });

        es.addEventListener('order_paid', (ev) => {
          try {
            const d = JSON.parse(ev.data);
            if (d) this._emit('order_paid', d);
          } catch {
            // Ignore
          }
        });

        es.addEventListener('rtc_signal', (ev) => {
          try {
            const pkt = JSON.parse(ev.data);
            if (this.voice) this.voice.handleSignal(pkt);
          } catch {
            // Ignore
          }
        });

        es.addEventListener('friend_update', () => {
          this.refreshFriends();
        });

        ['duel_invite', 'duel_start', 'duel_action', 'duel_finish', 'duel_declined'].forEach((evtName) => {
          es.addEventListener(evtName, (ev) => {
            try {
              const payload = JSON.parse(ev.data);
              this._emit(evtName, payload);
            } catch {
              // Ignore
            }
          });
        });

        es.onerror = () => {
          this.liveConnected = false;
          this._emit('chat_status', { live: false, online: 1 });
        };
      } catch {
        this.liveConnected = false;
      }
    }

    disconnectStream() {
      if (this.eventSource) {
        this.eventSource.close();
        this.eventSource = null;
      }
      this.liveConnected = false;
    }

    _ingestMessage(msg) {
      if (!msg || !msg.id) return;
      let list = null;
      if (msg.channel === 'global') {
        list = this.messages.global;
      } else if (msg.channel.startsWith('clan:')) {
        list = this.messages.clan;
      } else if (msg.channel.startsWith('match:')) {
        list = this.messages.match;
      } else if (msg.channel.startsWith('dm:')) {
        const parts = msg.channel.split(':');
        const myId = this.getUser() ? this.getUser().id : 'guest';
        const otherId = parts[1] === myId ? parts[2] : parts[1];
        if (!this.messages.dm[otherId]) this.messages.dm[otherId] = [];
        list = this.messages.dm[otherId];
      }
      if (!list) return;
      if (list.some((m) => m.id === msg.id)) return;
      list.push(msg);
      if (list.length > 80) list.shift();
      this._persistLocalChat();

      const me = this.getUser();
      const fromMe = me ? msg.fromId === me.id : false;
      if (!this.chatOpen && !fromMe) {
        this.unreadChat += 1;
      }
      this._emit('chat_message', msg);
    }

    async loadHistory(channel, clanName, friendId, matchRoom) {
      const room = matchRoom || this.activeMatchRoom || 'arena_geral';
      if (this.hasServer()) {
        try {
          const headers = {};
          if (this.session && this.session.token) {
            headers.Authorization = `Bearer ${this.session.token}`;
          }
          const q = new URLSearchParams();
          if (channel === 'dm' && friendId) q.set('channel', `dm:${friendId}`);
          else if (channel === 'match') {
            q.set('channel', `match:${room}`);
          } else if (channel === 'clan') {
            q.set('channel', 'clan');
            q.set('clan', clanName || 'geral');
          } else {
            q.set('channel', 'global');
          }
          const res = await fetch(this._apiUrl(`/api/chat/history?${q.toString()}`), { headers });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.messages)) {
              if (channel === 'dm' && friendId) this.messages.dm[friendId] = data.messages;
              else if (channel === 'match') this.messages.match = data.messages;
              else if (channel === 'clan') this.messages.clan = data.messages;
              else this.messages.global = data.messages;
              this.onlineCount = Math.max(1, Number(data.online || 1));
              this._emit('chat_history', channel);
              return data.messages;
            }
          }
        } catch {
          // Use local messages
        }
      }
      if (channel === 'dm' && friendId) return this.messages.dm[friendId] || [];
      if (channel === 'match') return this.messages.match || [];
      if (channel === 'clan') return this.messages.clan || [];
      return this.messages.global || [];
    }

    async sendMessage(channel, text, clanName, clanEmblem, friendId, matchRoom) {
      if (this.isPiExclusiveAuth() && (!this.getUser() || !this.getUser().isPi)) {
        throw new Error(this.i18n.t('chatPiLoginRequired'));
      }
      const clean = String(text || '').trim().slice(0, 240);
      if (!clean) return null;

      const room = matchRoom || this.activeMatchRoom || 'arena_geral';

      if (this.hasServer()) {
        const headers = { 'Content-Type': 'application/json' };
        if (this.session && this.session.token) {
          headers.Authorization = `Bearer ${this.session.token}`;
        }
        let reqChannel = channel;
        if (channel === 'dm' && friendId) reqChannel = `dm:${friendId}`;
        else if (channel === 'match') reqChannel = `match:${room}`;

        const me = this.getUser();
        const res = await fetch(this._apiUrl('/api/chat/send'), {
          method: 'POST',
          headers,
          body: JSON.stringify({
            channel: reqChannel,
            matchRoom: room,
            text: clean,
            clanName,
            senderName: me ? me.username : this.i18n.t('chatGuestLabel'),
            senderEmblem: clanEmblem
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (data.moderation) {
            this.moderation = data.moderation.status || data.moderation;
            if (this.voice) this.voice.enforceModeration(this.moderation);
            this._emit('moderation', this.moderation);
          }
          const err = new Error(data.error || this.i18n.t('chatErrSend'));
          if (data.moderation) err.moderation = data.moderation;
          throw err;
        }
        if (data.message) this._ingestMessage(data.message);
        return data.message;
      }

      // Offline / BroadcastChannel local live chat
      const me = this.getUser();
      const myId = me ? me.id : 'guest';
      let chanStr = 'global';
      if (channel === 'dm' && friendId) chanStr = myId < friendId ? `dm:${myId}:${friendId}` : `dm:${friendId}:${myId}`;
      else if (channel === 'match') chanStr = `match:${room}`;
      else if (channel === 'clan') chanStr = `clan:${(clanName || 'geral').toLowerCase()}`;

      const msg = {
        id: `lmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        channel: chanStr,
        fromId: myId,
        fromName: me ? me.username : this.i18n.t('chatGuestLabel'),
        fromEmblem: clanEmblem || '🛡️',
        fromClan: clanName || 'Clã',
        isPi: Boolean(me && me.isPi),
        text: clean,
        ts: Date.now()
      };
      this._ingestMessage(msg);
      if (this.broadcastChannel) {
        this.broadcastChannel.postMessage({ type: 'chat_msg', msg });
      }

      // Friendly simulated response when talking to offline NPC friends in DM
      if (channel === 'dm' && friendId) {
        const bot = DEFAULT_COMMANDERS.find((c) => c.id === friendId);
        if (bot) {
          setTimeout(() => {
            const reply = {
              id: `bot_${Date.now()}`,
              channel: chanStr,
              fromId: bot.id,
              fromName: bot.username,
              fromEmblem: bot.clanEmblem,
              fromClan: bot.clanName,
              isPi: bot.isPi,
              text: this.i18n.lang === 'en'
                ? 'Ready for battle, Commander! Tap Challenge anytime!'
                : this.i18n.lang === 'es'
                  ? '¡Listo para la batalla, comandante! ¡Toca Desafiar cuando quieras!'
                  : 'Pronto para a batalha, comandante! Toque em Desafiar quando quiser!',
              ts: Date.now()
            };
            this._ingestMessage(reply);
          }, 500);
        }
      }
      return msg;
    }

    getMessagesFor(channel, friendId) {
      if (channel === 'dm') return friendId ? (this.messages.dm[friendId] || []) : [];
      if (channel === 'match') return this.messages.match || [];
      if (channel === 'clan') return this.messages.clan || [];
      return this.messages.global || [];
    }

    async refreshModerationStatus() {
      if (!this.hasServer()) return this.moderation;
      try {
        const headers = {};
        if (this.session && this.session.token) headers.Authorization = `Bearer ${this.session.token}`;
        const me = this.getUser();
        const q = me && me.username ? `?name=${encodeURIComponent(me.username)}` : '';
        const res = await fetch(this._apiUrl(`/api/moderation/status${q}`), { headers });
        if (res.ok) {
          const data = await res.json();
          if (data && data.moderation) {
            this.moderation = data.moderation;
            if (this.voice) this.voice.enforceModeration(this.moderation);
            this._emit('moderation', this.moderation);
          }
        }
      } catch {
        // Ignore
      }
      return this.moderation;
    }

    async reportPlayer({ targetUsername, targetId, reason, channel, details }) {
      if (!this.hasServer()) {
        throw new Error(this.i18n.t('reportErrServer'));
      }
      const headers = { 'Content-Type': 'application/json' };
      if (this.session && this.session.token) headers.Authorization = `Bearer ${this.session.token}`;
      const me = this.getUser();
      const res = await fetch(this._apiUrl('/api/moderation/report'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          targetUsername,
          targetId,
          reason,
          channel,
          details,
          reporterName: me ? me.username : this.i18n.t('chatGuestLabel')
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || this.i18n.t('authErrServer'));
      return data;
    }

    async fetchAdminModeration() {
      if (!this._hasServerSession()) throw new Error('Sessão de servidor não autenticada.');
      const res = await fetch(this._apiUrl('/api/admin/moderation'), {
        headers: { Authorization: `Bearer ${this.session.token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    }

    async adminModerationAction({ targetUsername, targetId, action, reason }) {
      if (!this._hasServerSession()) throw new Error('Sessão de servidor não autenticada.');
      const res = await fetch(this._apiUrl('/api/admin/moderation/action'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.session.token}`
        },
        body: JSON.stringify({ targetUsername, targetId, action, reason })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    }

    async sendRtcSignal({ room, toUserId, signalType, payload }) {
      if (!this.hasServer()) {
        throw new Error(this.i18n.t('reportErrServer'));
      }
      const headers = { 'Content-Type': 'application/json' };
      if (this.session && this.session.token) headers.Authorization = `Bearer ${this.session.token}`;
      const me = this.getUser();
      const res = await fetch(this._apiUrl('/api/rtc/signal'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          room: room || this.activeMatchRoom || 'arena_geral',
          toUserId: toUserId || null,
          signalType,
          payload: payload || null,
          senderName: me ? me.username : this.i18n.t('chatGuestLabel')
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.moderation) {
          this.moderation = data.moderation.status || data.moderation;
          this._emit('moderation', this.moderation);
        }
        throw new Error(data.error || this.i18n.t('arenaVoiceBlocked'));
      }
      return data;
    }

    async fetchRanking() {
      if (!this.hasServer()) return { ok: false, leaderboard: [], self: null };
      const headers = {};
      if (this.session && this.session.token) headers.Authorization = `Bearer ${this.session.token}`;
      const res = await fetch(this._apiUrl('/api/ranking'), { headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    }

    async _duelPost(path, payload) {
      if (!this.hasServer()) throw new Error(this.i18n.t('reportErrServer'));
      if (!this._hasServerSession()) throw new Error(this.i18n.t('pvpNeedLogin'));
      const res = await fetch(this._apiUrl(path), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.session.token}`
        },
        body: JSON.stringify(payload || {})
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    }

    joinPvpQueue(deck) {
      return this._duelPost('/api/duel/queue', { action: 'join', deck });
    }

    leavePvpQueue() {
      if (!this.hasServer() || !this._hasServerSession()) return Promise.resolve({ ok: true });
      return this._duelPost('/api/duel/queue', { action: 'leave' }).catch(() => ({ ok: false }));
    }

    sendDuelInvite(toUserId, deck) {
      return this._duelPost('/api/duel/invite', { toUserId, deck });
    }

    respondDuelInvite(duelId, accept, deck) {
      return this._duelPost('/api/duel/respond', { duelId, accept: Boolean(accept), deck });
    }

    sendDuelAction(duelId, action) {
      return this._duelPost('/api/duel/action', { duelId, ...(action || {}) });
    }

    async finishPvpDuel(duelId, result) {
      const data = await this._duelPost('/api/duel/finish', { duelId, ...(result || {}) });
      if (data && data.user && this.session && this.session.token) {
        this._saveSession(this.session.token, data.user, this.session.mode);
        this._emit('auth', data.user);
      }
      return data;
    }
  }

  class VoiceChatManager {
    constructor(social) {
      this.social = social;
      this.state = 'off'; // off | connecting | live | blocked
      this.room = 'arena_geral';
      this.localStream = null;
      this.peers = new Map();
      this.remoteAudioEl = null;
      this.lastError = '';
      this.listeners = [];
    }

    onChange(fn) {
      this.listeners.push(fn);
    }

    _emit() {
      const snap = {
        state: this.state,
        room: this.room,
        peers: this.peers.size,
        error: this.lastError
      };
      this.listeners.forEach((fn) => fn(snap));
    }

    enforceModeration(mod) {
      if (mod && mod.canVoice === false) {
        this.stop();
        this.state = 'blocked';
        this._emit();
      } else if (this.state === 'blocked' && (!mod || mod.canVoice !== false)) {
        this.state = 'off';
        this.lastError = '';
        this._emit();
      }
    }

    async toggle(room) {
      if (this.state === 'live' || this.state === 'connecting') {
        this.stop();
        return;
      }
      await this.start(room);
    }

    async start(room) {
      this.room = room || this.social.activeMatchRoom || 'arena_geral';
      this.lastError = '';
      const mod = await this.social.refreshModerationStatus();
      if (mod && mod.canVoice === false) {
        this.state = 'blocked';
        this.lastError = this.social.i18n.t('arenaVoiceBlocked');
        this._emit();
        throw new Error(this.lastError);
      }

      if (!this.social.hasServer()) {
        this.state = 'off';
        this.lastError = this.social.i18n.t('reportErrServer');
        this._emit();
        throw new Error(this.lastError);
      }

      if (typeof global.RTCPeerConnection !== 'function') {
        this.state = 'off';
        this.lastError = this.social.i18n.t('arenaVoiceUnsupported');
        this._emit();
        throw new Error(this.lastError);
      }

      this.state = 'connecting';
      this._emit();

      try {
        await this.social.sendRtcSignal({ room: this.room, signalType: 'join' });
        if (global.navigator && global.navigator.mediaDevices && global.navigator.mediaDevices.getUserMedia) {
          try {
            this.localStream = await global.navigator.mediaDevices.getUserMedia({
              audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
              video: false
            });
          } catch {
            // Listen-only if mic denied/absent, or report cleanly
            this.localStream = null;
          }
        }
        this.state = 'live';
        this._emit();
      } catch (err) {
        this.stop();
        this.lastError = (err && err.message) || this.social.i18n.t('arenaVoiceBlocked');
        if (this.social.moderation && this.social.moderation.canVoice === false) {
          this.state = 'blocked';
        }
        this._emit();
        throw err;
      }
    }

    _getOrCreatePeer(peerId) {
      if (this.peers.has(peerId)) return this.peers.get(peerId);
      const pc = new global.RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });
      if (this.localStream) {
        this.localStream.getTracks().forEach((tr) => pc.addTrack(tr, this.localStream));
      }
      pc.onicecandidate = (ev) => {
        if (ev.candidate && this.state === 'live') {
          this.social.sendRtcSignal({
            room: this.room,
            toUserId: peerId,
            signalType: 'candidate',
            payload: { candidate: ev.candidate }
          }).catch(() => {});
        }
      };
      pc.ontrack = (ev) => {
        const audio = this.remoteAudioEl || (global.document && global.document.getElementById('rtc-remote-audio'));
        if (audio && ev.streams && ev.streams[0]) {
          audio.srcObject = ev.streams[0];
          audio.play().catch(() => {});
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed' || pc.connectionState === 'disconnected') {
          pc.close();
          this.peers.delete(peerId);
          this._emit();
        }
      };
      this.peers.set(peerId, pc);
      return pc;
    }

    async handleSignal(pkt) {
      if (!pkt || this.state !== 'live' || pkt.room !== this.room || !pkt.fromId) return;
      if (pkt.signalType === 'leave') {
        const pc = this.peers.get(pkt.fromId);
        if (pc) {
          pc.close();
          this.peers.delete(pkt.fromId);
          this._emit();
        }
        return;
      }
      if (pkt.signalType === 'join') {
        const pc = this._getOrCreatePeer(pkt.fromId);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await this.social.sendRtcSignal({
          room: this.room,
          toUserId: pkt.fromId,
          signalType: 'offer',
          payload: { sdp: pc.localDescription }
        }).catch(() => {});
        this._emit();
      } else if (pkt.signalType === 'offer' && pkt.payload && pkt.payload.sdp) {
        const pc = this._getOrCreatePeer(pkt.fromId);
        await pc.setRemoteDescription(new global.RTCSessionDescription(pkt.payload.sdp));
        const ans = await pc.createAnswer();
        await pc.setLocalDescription(ans);
        await this.social.sendRtcSignal({
          room: this.room,
          toUserId: pkt.fromId,
          signalType: 'answer',
          payload: { sdp: pc.localDescription }
        }).catch(() => {});
        this._emit();
      } else if (pkt.signalType === 'answer' && pkt.payload && pkt.payload.sdp) {
        const pc = this.peers.get(pkt.fromId);
        if (pc) {
          await pc.setRemoteDescription(new global.RTCSessionDescription(pkt.payload.sdp));
        }
      } else if (pkt.signalType === 'candidate' && pkt.payload && pkt.payload.candidate) {
        const pc = this.peers.get(pkt.fromId);
        if (pc) {
          await pc.addIceCandidate(new global.RTCIceCandidate(pkt.payload.candidate)).catch(() => {});
        }
      }
    }

    stop() {
      const wasLive = this.state === 'live' || this.state === 'connecting';
      for (const pc of this.peers.values()) {
        try { pc.close(); } catch {}
      }
      this.peers.clear();
      if (this.localStream) {
        this.localStream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
        this.localStream = null;
      }
      const audio = this.remoteAudioEl || (global.document && global.document.getElementById('rtc-remote-audio'));
      if (audio) audio.srcObject = null;
      if (wasLive && this.social.hasServer()) {
        this.social.sendRtcSignal({ room: this.room, signalType: 'leave' }).catch(() => {});
      }
      if (this.state !== 'blocked') this.state = 'off';
      this._emit();
    }
  }

  global.DEFAULT_COMMANDERS = DEFAULT_COMMANDERS;
  global.VoiceChatManager = VoiceChatManager;
  global.SocialManager = SocialManager;
})(window);
