// Guerra de Clãs — Sistema de Moderação Rigorosa, Strikes Progressivos, Denúncias e Controle Admin
// Node.js 22+, zero dependências externas
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const MUTE_15M_MS = 15 * 60 * 1000;
const BLOCK_24H_MS = 24 * 60 * 60 * 1000;
const AUTO_SUSPEND_REPORT_THRESHOLD = 3;
const MAX_MODERATION_LOGS = 300;

const HOMOGLYPHS = {
  '\u0430': 'a', '\u0435': 'e', '\u043e': 'o', '\u0440': 'p',
  '\u0441': 'c', '\u0445': 'x', '\u0443': 'y', '\u0456': 'i',
  '\u043a': 'k', '\u043c': 'm', '\u0442': 't', '\u0455': 's',
  '\u03b1': 'a', '\u03b5': 'e', '\u03bf': 'o', '\u03c1': 'p',
  '\u03b9': 'i', '\u03ba': 'k', '\u03c4': 't', '\u03c7': 'x',
  '\u0251': 'a', '\u00df': 'ss', '\u00e6': 'ae', '\u0153': 'oe'
};

const LEET_MAP = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '6': 'g',
  '7': 't',
  '8': 'b',
  '9': 'g',
  '@': 'a',
  '$': 's',
  '!': 'i',
  '+': 't',
  '|': 'i',
  '€': 'e',
  '£': 'l'
};

function collapseRepeats(str, maxRun) {
  let out = '';
  let prev = '';
  let count = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === prev) {
      count += 1;
      if (count <= maxRun) out += ch;
    } else {
      prev = ch;
      count = 1;
      out += ch;
    }
  }
  return out;
}

function joinIsolatedSingleChars(tokens) {
  const out = [];
  let buf = '';
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.length === 1) {
      buf += tok;
    } else {
      if (buf.length >= 2) out.push(buf);
      else if (buf.length === 1) out.push(buf);
      buf = '';
      out.push(tok);
    }
  }
  if (buf) out.push(buf);
  return out.join(' ');
}

function normalizeForModeration(rawText) {
  let text = String(rawText || '');
  // Remove zero-width & invisible chars used to evade filters
  text = text.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u00AD]/g, '');

  // Replace Cyrillic/Greek lookalikes before lowercasing & NFD
  text = text.toLowerCase().replace(/[\u0370-\u04ff\u00df\u00e6\u0153]/g, (ch) => HOMOGLYPHS[ch] || ch);

  // Strip accents/diacritics
  text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // Apply leetspeak char-by-char
  let leet = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    leet += LEET_MAP[ch] || ch;
  }

  // Also keep a raw-digits-intact version so legitimate numbers don't turn words weird,
  // plus leet version spaced on non-alphanumeric separators
  const spacedRaw = leet.replace(/[^a-z0-9]+/g, ' ').trim();
  const tokens = spacedRaw ? spacedRaw.split(/\s+/) : [];
  const joinedSingles = joinIsolatedSingleChars(tokens);

  const spacedSingle = tokens.map((t) => collapseRepeats(t, 1)).join(' ');
  const spacedDouble = tokens.map((t) => collapseRepeats(t, 2)).join(' ');
  const joinedSingle1 = joinedSingles.split(/\s+/).map((t) => collapseRepeats(t, 1)).join(' ');
  const squashedSingle = collapseRepeats(spacedRaw.replace(/\s+/g, ''), 1);
  const squashedDouble = collapseRepeats(spacedRaw.replace(/\s+/g, ''), 2);

  return {
    variants: Array.from(new Set([spacedRaw, spacedSingle, spacedDouble, joinedSingles, joinedSingle1])),
    squashed: Array.from(new Set([squashedSingle, squashedDouble]))
  };
}

// Regras rigorosas por categoria (Português & Inglês)
// Cada regra word-boundary roda em `variants` (tokens + single-letter-join + repeat collapse),
// e frases/termos longos inequívocos também em `squashed` para impedir separações aleatórias no meio da palavra.
const RULES = [
  {
    category: 'hate_racism',
    isHate: true,
    reasonPt: 'Discurso racista ou injúria racial bloqueada.',
    reasonEn: 'Racist slur or racial hate speech blocked.',
    patterns: [
      /\bnig+(?:a|as|er|ers|uh|uhs|ro|let|lets)\b/i,
      /\bcoon+s?\b/i,
      /\bkike+s?\b/i,
      /\bwetback+s?\b/i,
      /\bspic+s?\b/i,
      /\bchink+s?\b/i,
      /\bgook+s?\b/i,
      /\braghead+s?\b/i,
      /\bbeaner+s?\b/i,
      /\bku\s*klux\b/i,
      /\bwhite\s*(?:power|supremac\w*)\b/i,
      /\bsieg\s*heil\b/i,
      /\bheil\s*hitler\b/i,
      /\bhitler\b/i,
      /\bmacac[oa]s?\b/i,
      /\bsimi[oa]s?\b/i,
      /\bcrioul[oa]s?\b/i,
      /\btic[ao]o\b/i,
      /\bmucama\b/i,
      /\bsenzala\b/i,
      /\b(?:pret[oa]|negr[oa]|judeu|nordestin[oa]|baian[oa]|cigan[oa]|indio|arab[ea]|chines|oriental)\s*(?:fedid[oa]|imund[oa]|suj[oa]|nojent[oa]|lix[oa]|escrav[oa]|macac[oa]|verme|desgracad[oa]|de\s*merda)\b/i,
      /\bvolta\s*p(?:ra|ara)\s*(?:africa|senzala)\b/i,
      /\bsub\s*raca\b/i,
      /\braca\s*(?:inferior|maldita|suja|de\s*merda|lixo)\b/i
    ],
    squashedPatterns: [
      /nigger|niga|nigga|whitepower|heilhitler|siegheil|kuklux|macaco|macaca|crioulo|crioula|senzala|subraca|racainferior/i
    ]
  },
  {
    category: 'hate_speech',
    isHate: true,
    reasonPt: 'Discurso de ódio, extremismo ou incitação à morte bloqueado.',
    reasonEn: 'Hate speech, extremism, or self-harm incitement blocked.',
    patterns: [
      /\bnazist[ao]s?\b/i,
      /\bnazism[oa]?\b/i,
      /\bneona[sz]i\w*\b/i,
      /\bsuastica\b/i,
      /\b(?:morte|mata|matar|exterminar|queimar|fuzilar)\s+(?:todos\s+)?(?:os\s+|as\s+)?(?:pretos|negros|gays|viados|trans|judeus|mulheres|pobres|nordestinos)\b/i,
      /\b(?:kill|burn|hang|shoot|gas)\s+(?:all\s+)?(?:blacks|jews|gays|trans|muslims|women|immigrants)\b/i,
      /\bkys\b/i,
      /\bkill\s*(?:your\s*self|yourself|urself)\b/i,
      /\b(?:vai|va)\s*(?:se\s*)?matar\b/i,
      /\bse\s*mata+\b/i,
      /\bsuicide\s*(?:yourself|now)\b/i
    ],
    squashedPatterns: [
      /nazista|neonazi|killyourself|vaisematar|morteao/i
    ]
  },
  {
    category: 'hate_homophobia',
    isHate: true,
    reasonPt: 'Discurso homofóbico ou transfóbico bloqueado.',
    reasonEn: 'Homophobic or transphobic hate speech blocked.',
    patterns: [
      /\bfag+(?:ot|ots|s|y|otry|tard)?\b/i,
      /\bdyke+s?\b/i,
      /\btrann(?:y|ies)\b/i,
      /\bshemale+s?\b/i,
      /\bviad[oa]s?\b/i,
      /\bviadinh[oa]s?\b/i,
      /\bviadagem\b/i,
      /\bbichas?\b/i,
      /\bbichona+s?\b/i,
      /\bboiol[ao]s?\b/i,
      /\bsapatao\b/i,
      /\bsapatonas?\b/i,
      /\btravec[oa]s?\b/i,
      /\bmaric[ao]s?\b/i,
      /\bqueima\s*rosca\b/i,
      /\bpaneleir[oa]s?\b/i
    ],
    squashedPatterns: [
      /faggot|tranny|shemale|viado|viadinho|viadagem|boiola|sapatona|traveco|queimarosca/i
    ]
  },
  {
    category: 'harassment',
    isHate: false,
    reasonPt: 'Assédio, ameaça ou conteúdo sexual abusivo bloqueado.',
    reasonEn: 'Harassment, threat, or abusive sexual content blocked.',
    patterns: [
      /\bestupr[aoei]\w*\b/i,
      /\bestuprador\w*\b/i,
      /\brap(?:e|ed|ing|ist|ists)\b/i,
      /\bpedofil[oa]s?\b/i,
      /\bpedophil\w*\b/i,
      /\bchild\s*porn\b/i,
      /\b(?:send|manda|envia|pede)\s*(?:me\s*)?(?:nude|nudes|foto\s*pelad[ao]?|pack)\b/i,
      /\bnudes\b/i,
      /\bvou\s*te\s*(?:matar|estuprar|achar|pegar|arrebentar|esfaquear|desgracar)\b/i,
      /\bi\s*(?:will|ll|m\s*gonna|am\s*going\s*to)\s*(?:kill|rape|murder|doxx|stalk)\s*(?:you|u)\b/i,
      /\bvai\s*morrer\b/i,
      /\bchupa\s*(?:meu|minha|aqui|pau|rola|saco|buceta)\b/i,
      /\bsuck\s*my\s*(?:dick|cock|balls)\b/i
    ],
    squashedPatterns: [
      /estuprar|estuprador|pedofilo|pedophile|sendnudes|mandanudes|voutematar|vouteestuprar|suckmydick/i
    ]
  },
  {
    category: 'severe_profanity',
    isHate: false,
    reasonPt: 'Linguagem gravemente ofensiva bloqueada.',
    reasonEn: 'Severe profanity or offensive language blocked.',
    patterns: [
      /\bfilh[oa]\s*d[ae]\s*puta\b/i,
      /\bfdp\b/i,
      /\bput[ao]s?\b/i,
      /\bputinh[ao]s?\b/i,
      /\bputaria\b/i,
      /\bvagabund[ao]s?\b/i,
      /\bvadi[ao]s?\b/i,
      /\bpiranh[ao]s?\b/i,
      /\bcaralh[oa]s?\b/i,
      /\bkrl\b/i,
      /\bporra+\b/i,
      /\bbucet[ao]s?\b/i,
      /\bxoxot[ao]s?\b/i,
      /\bcuzao\b/i,
      /\bcuzinh[oa]\b/i,
      /\bdesgracad[oa]s?\b/i,
      /\barrombad[oa]s?\b/i,
      /\bvai\s*tomar\s*no\s*cu\b/i,
      /\bvtnc\b/i,
      /\btnc\b/i,
      /\bvsf\b/i,
      /\bpnc\b/i,
      /\bvai\s*(?:se\s*)?foder\b/i,
      /\bpau\s*no\s*cu\b/i,
      /\bfoder\b/i,
      /\bfodase\b/i,
      /\bfoda\s*se\b/i,
      /\bretardad[oa]s?\b/i,
      /\bmotherfuck\w*\b/i,
      /\bmofo\b/i,
      /\bfuck(?:er|ers|ing|ed|s|off|you|u|tard)?\b/i,
      /\bfck\w*\b/i,
      /\bbitch(?:es|ing|y)?\b/i,
      /\bcunt+s?\b/i,
      /\basshole+s?\b/i,
      /\bdickhead+s?\b/i,
      /\bcocksuck\w*\b/i,
      /\bretard(?:ed|s)?\b/i,
      /\bwhore+s?\b/i,
      /\bslut+s?\b/i,
      /\bpuss(?:y|ies)\b/i
    ],
    squashedPatterns: [
      /filhodaputa|motherfucker|cocksucker|vaitomarnocu|vaisefoder|paunocu|arrombado|arrombada|buceta|caralho|desgracado|desgracada|vagabunda|asshole|dickhead|bitch|cunt/i
    ]
  }
];

function moderateText(rawText) {
  const clean = String(rawText || '').trim();
  if (!clean) return { blocked: false };

  const norm = normalizeForModeration(clean);

  for (const rule of RULES) {
    for (const v of norm.variants) {
      for (const re of rule.patterns) {
        const m = re.exec(v);
        if (m) {
          return {
            blocked: true,
            category: rule.category,
            isHate: rule.isHate,
            reason: rule.reasonPt,
            matched: m[0].slice(0, 32)
          };
        }
      }
    }
    if (Array.isArray(rule.squashedPatterns)) {
      for (const sq of norm.squashed) {
        for (const re of rule.squashedPatterns) {
          const m = re.exec(sq);
          if (m) {
            return {
              blocked: true,
              category: rule.category,
              isHate: rule.isHate,
              reason: rule.reasonPt,
              matched: m[0].slice(0, 32)
            };
          }
        }
      }
    }
  }

  return { blocked: false };
}

function maskSnippet(text) {
  const t = String(text || '').trim().replace(/\s+/g, ' ').slice(0, 140);
  if (t.length <= 4) return '****';
  return t.replace(/[A-Za-zÀ-ÿ0-9]{3,}/g, (w) => `${w[0]}${'*'.repeat(Math.min(w.length - 1, 5))}`);
}

class ModerationStore {
  constructor(filePath) {
    this.filePath = filePath;
  }

  ensureLoaded() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      const init = { records: {}, logs: [] };
      fs.writeFileSync(this.filePath, JSON.stringify(init, null, 2), 'utf8');
      return init;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      return {
        records: parsed && typeof parsed.records === 'object' && parsed.records ? parsed.records : {},
        logs: Array.isArray(parsed && parsed.logs) ? parsed.logs : []
      };
    } catch {
      return { records: {}, logs: [] };
    }
  }

  save(data) {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (data.logs.length > MAX_MODERATION_LOGS) {
      data.logs = data.logs.slice(-MAX_MODERATION_LOGS);
    }
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  _findOrCreateRecord(data, { userId, username }, createIfMissing = true) {
    const cleanName = String(username || '').trim().replace(/^@+/, '');
    const lowerName = cleanName.toLowerCase();

    let key = userId || (lowerName ? `name:${lowerName}` : null);
    if (!key) return null;

    // If userId exists, merge any pending name-only record (e.g. reported before they logged in)
    if (userId && lowerName && data.records[`name:${lowerName}`] && !data.records[userId]) {
      data.records[userId] = {
        ...data.records[`name:${lowerName}`],
        subjectKey: userId,
        userId
      };
      delete data.records[`name:${lowerName}`];
    } else if (userId && lowerName && data.records[`name:${lowerName}`] && data.records[userId]) {
      const orphan = data.records[`name:${lowerName}`];
      const mainRec = data.records[userId];
      mainRec.strikes = Math.max(Number(mainRec.strikes || 0), Number(orphan.strikes || 0));
      mainRec.mutedUntil = Math.max(Number(mainRec.mutedUntil || 0), Number(orphan.mutedUntil || 0));
      mainRec.blockedUntil = Math.max(Number(mainRec.blockedUntil || 0), Number(orphan.blockedUntil || 0));
      mainRec.permanentBan = Boolean(mainRec.permanentBan || orphan.permanentBan);
      mainRec.autoSuspended = Boolean(mainRec.autoSuspended || orphan.autoSuspended);
      mainRec.hadHateSpeech = Boolean(mainRec.hadHateSpeech || orphan.hadHateSpeech);
      const seenReporters = new Set((mainRec.reports || []).map((r) => r.reporterKey));
      (orphan.reports || []).forEach((r) => {
        if (!seenReporters.has(r.reporterKey)) {
          mainRec.reports = mainRec.reports || [];
          mainRec.reports.push(r);
        }
      });
      delete data.records[`name:${lowerName}`];
    }

    // Fallback search by usernameLower if userId not yet mapped
    if (!data.records[key] && lowerName) {
      const foundEntry = Object.entries(data.records).find(([, r]) => r && r.usernameLower === lowerName);
      if (foundEntry) {
        key = foundEntry[0];
      }
    }

    if (!data.records[key]) {
      if (!createIfMissing) return null;
      data.records[key] = {
        subjectKey: key,
        userId: userId || null,
        username: cleanName || key,
        usernameLower: lowerName || '',
        strikes: 0,
        mutedUntil: 0,
        blockedUntil: 0,
        permanentBan: false,
        autoSuspended: false,
        hadHateSpeech: false,
        reports: [],
        updatedAt: Date.now()
      };
    } else if (cleanName) {
      data.records[key].username = cleanName;
      data.records[key].usernameLower = lowerName;
      if (userId) data.records[key].userId = userId;
    }

    return data.records[key];
  }

  getSubjectStatus(subject, now = Date.now()) {
    const data = this.ensureLoaded();
    const rec = this._findOrCreateRecord(data, subject, false);
    if (!rec) {
      return {
        strikes: 0,
        mutedUntil: 0,
        blockedUntil: 0,
        permanentBan: false,
        autoSuspended: false,
        reportsCount: 0,
        canChat: true,
        canVoice: true,
        restriction: null,
        remainingMs: 0
      };
    }
    const muted = Number(rec.mutedUntil || 0) > now;
    const blocked24h = Number(rec.blockedUntil || 0) > now;
    const permanentBan = Boolean(rec.permanentBan);
    const autoSuspended = Boolean(rec.autoSuspended);
    const canChat = !(permanentBan || autoSuspended || blocked24h || muted);
    const canVoice = !(permanentBan || autoSuspended || blocked24h);

    let restriction = null;
    let remainingMs = 0;
    if (permanentBan) {
      restriction = 'permanent_ban';
    } else if (autoSuspended) {
      restriction = 'auto_suspended';
    } else if (blocked24h) {
      restriction = 'block_24h';
      remainingMs = Number(rec.blockedUntil) - now;
    } else if (muted) {
      restriction = 'mute_15m';
      remainingMs = Number(rec.mutedUntil) - now;
    }

    return {
      subjectKey: rec.subjectKey,
      username: rec.username,
      strikes: Number(rec.strikes || 0),
      mutedUntil: Number(rec.mutedUntil || 0),
      blockedUntil: Number(rec.blockedUntil || 0),
      permanentBan,
      autoSuspended,
      reportsCount: Array.isArray(rec.reports) ? rec.reports.length : 0,
      canChat,
      canVoice,
      restriction,
      remainingMs
    };
  }

  evaluateOutgoingChat(subject, text, channel, now = Date.now()) {
    const status = this.getSubjectStatus(subject, now);
    if (!status.canChat) {
      return {
        allowed: false,
        httpStatus: 403,
        preBlocked: true,
        status
      };
    }

    const filter = moderateText(text);
    if (!filter.blocked) {
      return { allowed: true, status };
    }

    const data = this.ensureLoaded();
    const rec = this._findOrCreateRecord(data, subject, true);
    rec.strikes = Number(rec.strikes || 0) + 1;
    if (filter.isHate) rec.hadHateSpeech = true;
    rec.updatedAt = now;

    let action = 'warn';
    if (rec.strikes === 1) {
      action = 'warn';
    } else if (rec.strikes === 2) {
      action = 'mute_15m';
      rec.mutedUntil = Math.max(Number(rec.mutedUntil || 0), now + MUTE_15M_MS);
    } else {
      if (filter.isHate || rec.hadHateSpeech) {
        action = 'ban_permanent';
        rec.permanentBan = true;
      } else {
        action = 'block_24h';
        rec.blockedUntil = Math.max(Number(rec.blockedUntil || 0), now + BLOCK_24H_MS);
      }
    }

    data.logs.push({
      id: `mod_${crypto.randomBytes(6).toString('hex')}`,
      ts: now,
      subjectKey: rec.subjectKey,
      userId: rec.userId || null,
      username: rec.username,
      channel: String(channel || 'global'),
      category: filter.category,
      isHate: Boolean(filter.isHate),
      snippet: maskSnippet(text),
      reason: filter.reason,
      strike: rec.strikes,
      action
    });

    this.save(data);

    return {
      allowed: false,
      httpStatus: action === 'ban_permanent' || action === 'block_24h' ? 403 : 422,
      preBlocked: false,
      action,
      strike: rec.strikes,
      category: filter.category,
      isHate: filter.isHate,
      reason: filter.reason,
      status: this.getSubjectStatus(subject, now)
    };
  }

  addReport({ targetUserId, targetUsername, reporterKey, reporterName, reason, channel, details }, now = Date.now()) {
    const cleanTarget = String(targetUsername || '').trim().replace(/^@+/, '');
    if (!cleanTarget || cleanTarget.length < 2) {
      return { ok: false, httpStatus: 400, error: 'Informe o @username do jogador denunciado.' };
    }
    const cleanReason = String(reason || 'abuse').trim().slice(0, 64);
    const cleanDetails = String(details || '').trim().slice(0, 200);

    const data = this.ensureLoaded();
    const rec = this._findOrCreateRecord(data, { userId: targetUserId || null, username: cleanTarget }, true);
    rec.reports = Array.isArray(rec.reports) ? rec.reports : [];

    if (rec.reports.some((r) => r.reporterKey === reporterKey)) {
      return {
        ok: false,
        httpStatus: 409,
        error: 'Você já denunciou este jogador. Nossa moderação já registrou sua denúncia.'
      };
    }

    rec.reports.push({
      reporterKey,
      reporterName: String(reporterName || 'Jogador'),
      reason: cleanReason,
      channel: String(channel || 'arena'),
      details: cleanDetails,
      ts: now
    });
    rec.updatedAt = now;

    data.logs.push({
      id: `rep_${crypto.randomBytes(6).toString('hex')}`,
      ts: now,
      subjectKey: rec.subjectKey,
      userId: rec.userId || null,
      username: rec.username,
      channel: String(channel || 'arena'),
      category: 'player_report',
      isHate: false,
      snippet: cleanDetails ? maskSnippet(cleanDetails) : cleanReason,
      reason: `Denúncia de @${reporterName || 'Jogador'} (${cleanReason})`,
      strike: rec.strikes,
      action: 'report'
    });

    let triggeredAutoSuspend = false;
    if (!rec.autoSuspended && rec.reports.length >= AUTO_SUSPEND_REPORT_THRESHOLD) {
      rec.autoSuspended = true;
      rec.autoSuspendedAt = now;
      triggeredAutoSuspend = true;
      data.logs.push({
        id: `sus_${crypto.randomBytes(6).toString('hex')}`,
        ts: now,
        subjectKey: rec.subjectKey,
        userId: rec.userId || null,
        username: rec.username,
        channel: 'voice_moderation',
        category: 'community_reports',
        isHate: false,
        snippet: `${rec.reports.length} denúncias únicas`,
        reason: `Suspensão automática após ${rec.reports.length} denúncias de jogadores diferentes.`,
        strike: rec.strikes,
        action: 'auto_suspend'
      });
    }

    this.save(data);

    return {
      ok: true,
      targetUsername: rec.username,
      userId: rec.userId,
      uniqueReports: rec.reports.length,
      threshold: AUTO_SUSPEND_REPORT_THRESHOLD,
      autoSuspended: Boolean(rec.autoSuspended),
      triggeredAutoSuspend
    };
  }

  applyAdminAction({ adminUser, targetUserId, targetUsername, action, reason }, now = Date.now()) {
    const cleanTarget = String(targetUsername || '').trim().replace(/^@+/, '');
    if (!cleanTarget && !targetUserId) {
      return { ok: false, httpStatus: 400, error: 'Informe o @username do jogador.' };
    }
    if (action !== 'unblock' && action !== 'ban') {
      return { ok: false, httpStatus: 400, error: 'Ação administrativa inválida (use unblock ou ban).' };
    }

    const data = this.ensureLoaded();
    const rec = this._findOrCreateRecord(data, { userId: targetUserId || null, username: cleanTarget }, true);
    if (!rec) {
      return { ok: false, httpStatus: 404, error: 'Jogador não encontrado.' };
    }

    if (action === 'unblock') {
      rec.strikes = 0;
      rec.mutedUntil = 0;
      rec.blockedUntil = 0;
      rec.permanentBan = false;
      rec.autoSuspended = false;
      rec.hadHateSpeech = false;
      rec.reports = [];
      rec.updatedAt = now;
    } else if (action === 'ban') {
      rec.permanentBan = true;
      rec.autoSuspended = false;
      rec.updatedAt = now;
    }

    data.logs.push({
      id: `adm_${crypto.randomBytes(6).toString('hex')}`,
      ts: now,
      subjectKey: rec.subjectKey,
      userId: rec.userId || null,
      username: rec.username,
      channel: 'admin',
      category: action === 'unblock' ? 'admin_unblock' : 'admin_ban',
      isHate: false,
      snippet: reason ? String(reason).slice(0, 120) : (action === 'unblock' ? 'Desbloqueado pelo Admin' : 'Banido pelo Admin'),
      reason: `${action === 'unblock' ? 'Desbloqueio' : 'Banimento'} por @${adminUser.username}`,
      strike: rec.strikes,
      action: action === 'unblock' ? 'admin_unblock' : 'admin_ban'
    });

    this.save(data);
    return {
      ok: true,
      action,
      targetUserId: rec.userId || null,
      targetUsername: rec.username,
      status: this.getSubjectStatus({ userId: rec.userId, username: rec.username }, now)
    };
  }

  getAdminDashboard(now = Date.now()) {
    const data = this.ensureLoaded();
    const records = Object.values(data.records || {})
      .map((rec) => {
        const st = this.getSubjectStatus({ userId: rec.userId, username: rec.username }, now);
        return {
          subjectKey: rec.subjectKey,
          userId: rec.userId || null,
          username: rec.username,
          strikes: Number(rec.strikes || 0),
          mutedUntil: Number(rec.mutedUntil || 0),
          blockedUntil: Number(rec.blockedUntil || 0),
          permanentBan: Boolean(rec.permanentBan),
          autoSuspended: Boolean(rec.autoSuspended),
          reportsCount: Array.isArray(rec.reports) ? rec.reports.length : 0,
          canChat: st.canChat,
          canVoice: st.canVoice,
          restriction: st.restriction,
          remainingMs: st.remainingMs,
          updatedAt: Number(rec.updatedAt || 0)
        };
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);

    const logs = [...(data.logs || [])].reverse().slice(0, 150);
    return {
      threshold: AUTO_SUSPEND_REPORT_THRESHOLD,
      records,
      logs
    };
  }
}

module.exports = {
  MUTE_15M_MS,
  BLOCK_24H_MS,
  AUTO_SUSPEND_REPORT_THRESHOLD,
  normalizeForModeration,
  moderateText,
  ModerationStore
};
