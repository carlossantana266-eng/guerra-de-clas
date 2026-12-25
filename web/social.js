// Guerra de Clãs — Módulo Social: Login, Amigos e Chat ao Vivo (Servidor SSE + Offline BroadcastChannel)
(function (global) {
  'use strict';

  const SESSION_KEY = 'guerra_de_clas_session_v1';
  const LOCAL_ACCOUNTS_KEY = 'guerra_de_clas_local_accounts_v1';
  const LOCAL_FRIENDS_KEY = 'guerra_de_clas_local_friends_v1';
  const LOCAL_CHAT_KEY = 'guerra_de_clas_local_chat_v1';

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
      this.messages = { global: [], clan: [], dm: {} };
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
        demo: Boolean(piResult.user.demo)
      };
      this._saveSession(`pi-local-${piResult.user.uid}`, user, piResult.user.demo ? 'local' : 'pi');
      return user;
    }

    async syncProfile(clanName, clanEmblem, crowns) {
      const user = this.getUser();
      if (!user) return;
      user.clanName = clanName;
      user.clanEmblem = clanEmblem;
      if (typeof crowns === 'number') user.crowns = crowns;
      this._saveSession(this.session.token, user, this.session.mode);

      if (this.hasServer() && this.session.token && !this.session.token.startsWith('local-') && !this.session.token.startsWith('pi-local-')) {
        try {
          await fetch(this._apiUrl('/api/auth/profile'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${this.session.token}`
            },
            body: JSON.stringify({ clanName, clanEmblem, crowns })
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
      if (this.hasServer() && this.session && this.session.token && !this.session.token.startsWith('local-') && !this.session.token.startsWith('pi-local-')) {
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
      const q = String(query || '').trim();
      if (!q) throw new Error(this.i18n.t('friendsNotFound'));

      if (this.hasServer() && this.session && this.session.token && !this.session.token.startsWith('local-') && !this.session.token.startsWith('pi-local-')) {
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
      if (this.hasServer() && this.session && this.session.token) {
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
      if (this.hasServer() && this.session && this.session.token && !this.session.token.startsWith('local-') && !this.session.token.startsWith('pi-local-')) {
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

    // ========== LIVE CHAT ==========
    connectStream(clanName) {
      this.disconnectStream();
      if (!this.hasServer() || typeof global.EventSource !== 'function') {
        this.liveConnected = false;
        this._emit('chat_status', { live: false, online: 1 });
        return;
      }

      const token = this.session && this.session.token ? this.session.token : '';
      const params = new URLSearchParams();
      if (token) params.set('token', token);
      if (clanName) params.set('clan', clanName);

      try {
        const es = new global.EventSource(this._apiUrl(`/api/chat/stream?${params.toString()}`));
        this.eventSource = es;

        es.addEventListener('hello', (ev) => {
          this.liveConnected = true;
          try {
            const d = JSON.parse(ev.data);
            this.onlineCount = Math.max(1, Number(d.online || 1));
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

        es.addEventListener('friend_update', () => {
          this.refreshFriends();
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

    async loadHistory(channel, clanName, friendId) {
      if (this.hasServer()) {
        try {
          const headers = {};
          if (this.session && this.session.token) {
            headers.Authorization = `Bearer ${this.session.token}`;
          }
          const q = new URLSearchParams();
          if (channel === 'dm' && friendId) q.set('channel', `dm:${friendId}`);
          else if (channel === 'clan') {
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
      if (channel === 'clan') return this.messages.clan || [];
      return this.messages.global || [];
    }

    async sendMessage(channel, text, clanName, clanEmblem, friendId) {
      const clean = String(text || '').trim().slice(0, 240);
      if (!clean) return null;

      if (this.hasServer()) {
        const headers = { 'Content-Type': 'application/json' };
        if (this.session && this.session.token) {
          headers.Authorization = `Bearer ${this.session.token}`;
        }
        const reqChannel = channel === 'dm' && friendId ? `dm:${friendId}` : channel;
        const me = this.getUser();
        const res = await fetch(this._apiUrl('/api/chat/send'), {
          method: 'POST',
          headers,
          body: JSON.stringify({
            channel: reqChannel,
            text: clean,
            clanName,
            senderName: me ? me.username : this.i18n.t('chatGuestLabel'),
            senderEmblem: clanEmblem
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || this.i18n.t('chatErrSend'));
        if (data.message) this._ingestMessage(data.message);
        return data.message;
      }

      // Offline / BroadcastChannel local live chat
      const me = this.getUser();
      const myId = me ? me.id : 'guest';
      const chanStr = channel === 'dm' && friendId
        ? (myId < friendId ? `dm:${myId}:${friendId}` : `dm:${friendId}:${myId}`)
        : channel === 'clan'
          ? `clan:${(clanName || 'geral').toLowerCase()}`
          : 'global';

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
      if (channel === 'clan') return this.messages.clan || [];
      return this.messages.global || [];
    }
  }

  global.DEFAULT_COMMANDERS = DEFAULT_COMMANDERS;
  global.SocialManager = SocialManager;
})(window);
