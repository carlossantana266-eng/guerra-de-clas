// Guerra de Clãs — Real-Time Medieval Strategy Engine (100% Offline)
(function () {
  'use strict';

  const WORLD_W = 18;
  const WORLD_H = 30;
  const RIVER_TOP = 13.9;
  const RIVER_BOT = 16.1;
  const RIVER_MID = 15.0;
  const BRIDGE_L = { x1: 3.1, x2: 5.5, cx: 4.3 };
  const BRIDGE_R = { x1: 12.5, x2: 14.9, cx: 13.7 };
  const MAX_ELIXIR = 10;
  const MATCH_SECONDS = 180;
  const OVERTIME_SECONDS = 60;
  const DOUBLE_ELIXIR_AT = 60;
  const STORAGE_KEY = 'guerra_de_clas_save_v1';

  const EMBLEMS = ['🛡️', '⚔️', '👑', '🐺', '🦁', '🦅', '🐉', '🔥'];

  const RIVALS = [
    {
      id: 'lobo',
      name: 'Lobo de Ferro',
      emblem: '🐺',
      theme: 'meadow',
      diffLabel: 'Fácil',
      diffClass: 'diff-easy',
      desc: 'Tropas diretas de infantaria e arqueiras.',
      color: '#5b6778',
      banner: '#9d2c2c',
      rewardGold: 80,
      rewardLoss: 25,
      elixirMult: 0.78,
      towerMult: 0.92,
      unitLevel: 1,
      deck: ['guerreiro', 'arqueira', 'cavaleiro', 'barbaros', 'saraivada', 'guerreiro']
    },
    {
      id: 'serpente',
      name: 'Serpente Verde',
      emblem: '🐍',
      theme: 'swamp',
      diffLabel: 'Médio',
      diffClass: 'diff-medium',
      desc: 'Usa magos, cavalaria e chuvas de flechas.',
      color: '#2e6f40',
      banner: '#b5312c',
      rewardGold: 130,
      rewardLoss: 40,
      elixirMult: 0.95,
      towerMult: 1.05,
      unitLevel: 3,
      deck: ['guerreiro', 'arqueira', 'mago', 'cavaleiro', 'saraivada', 'gigante', 'canhao']
    },
    {
      id: 'dragao',
      name: 'Dragão Dourado',
      emblem: '🐉',
      theme: 'volcano',
      diffLabel: 'Difícil',
      diffClass: 'diff-hard',
      desc: 'Combina gigantes, magos e bolas de fogo.',
      color: '#9c2d1f',
      banner: '#c9252b',
      rewardGold: 220,
      rewardLoss: 60,
      elixirMult: 1.12,
      towerMult: 1.22,
      unitLevel: 6,
      deck: ['gigante', 'mago', 'cavaleiro', 'barbaros', 'bolafogo', 'arqueira', 'valquiria']
    },
    {
      id: 'tita',
      name: 'Titã Glacial',
      emblem: '❄️',
      theme: 'ice',
      diffLabel: 'Épico',
      diffClass: 'diff-hard',
      desc: 'Pico Glacial com Boss Gigante de Gelo e construções.',
      color: '#0369a1',
      banner: '#1d4ed8',
      rewardGold: 340,
      rewardLoss: 90,
      elixirMult: 1.22,
      towerMult: 1.48,
      unitLevel: 10,
      boss: { cardId: 'golem', label: 'Titã de Gelo', hpMult: 2.0, dmgMult: 1.35, level: 12, spawnAt: 132 },
      deck: ['golem', 'valquiria', 'mago', 'canhao', 'torre_inferno', 'saraivada', 'arqueira']
    },
    {
      id: 'farao',
      name: 'Faraó Anúbis',
      emblem: '🏜️',
      theme: 'desert',
      diffLabel: 'Mestre',
      diffClass: 'diff-master',
      desc: 'Dunas do Faraó com fúria e Guardião Anúbis Dourado.',
      color: '#b45309',
      banner: '#92400e',
      rewardGold: 500,
      rewardLoss: 130,
      elixirMult: 1.32,
      towerMult: 1.78,
      unitLevel: 16,
      boss: { cardId: 'cavaleiro', label: 'Guardião Anúbis', hpMult: 2.4, dmgMult: 1.5, level: 18, spawnAt: 128 },
      deck: ['cavaleiro', 'curandeira', 'valquiria', 'mago', 'furia', 'bolafogo', 'torre_inferno']
    },
    {
      id: 'imperador',
      name: 'Imperador Negro',
      emblem: '👑',
      theme: 'obsidian',
      diffLabel: 'Lenda',
      diffClass: 'diff-legend',
      desc: 'Cidadela Astral com hordas Nv.25 e Boss Dragão Negro.',
      color: '#581c87',
      banner: '#881337',
      rewardGold: 750,
      rewardLoss: 190,
      elixirMult: 1.42,
      towerMult: 2.15,
      unitLevel: 25,
      boss: { cardId: 'gigante', label: 'Imperador Dragão', hpMult: 2.9, dmgMult: 1.65, level: 28, spawnAt: 122 },
      deck: ['golem', 'curandeira', 'valquiria', 'mago', 'barbaros', 'furia', 'bolafogo', 'torre_inferno']
    }
  ];

  // Crisp inline SVG art for every card (shared by hand, preview, drag ghost, shop)
  const CARD_SVGS = {
    guerreiro: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#dceaff" stroke="#2f5ea8" stroke-width="2.5"/>
      <path d="M18 46L42 18" stroke="#c8d6e8" stroke-width="7" stroke-linecap="round"/>
      <path d="M18 46L42 18" stroke="#f5f9ff" stroke-width="3" stroke-linecap="round"/>
      <path d="M21 37l8 8" stroke="#a67217" stroke-width="4" stroke-linecap="round"/>
      <path d="M31 18c8 0 15 5 15 14 0 10-8 16-15 20-7-4-15-10-15-20 0-9 7-14 15-14z" fill="#2157b2" stroke="#d9a12e" stroke-width="3"/>
      <path d="M31 21v27" stroke="#ffd666" stroke-width="3"/>
      <path d="M20 32h22" stroke="#ffd666" stroke-width="3"/>
    </svg>`,
    arqueira: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#e5f4dc" stroke="#3f7a32" stroke-width="2.5"/>
      <path d="M22 14c18 5 18 31 0 36" fill="none" stroke="#6f4320" stroke-width="5" stroke-linecap="round"/>
      <path d="M22 15v34" stroke="#f0e4cc" stroke-width="2"/>
      <path d="M14 32h34" stroke="#c7a063" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M44 26l8 6-8 6z" fill="#dce6f2" stroke="#475569" stroke-width="1.5"/>
      <path d="M13 28l6 4-6 4" fill="#d94246"/>
    </svg>`,
    cavaleiro: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#e3e9ff" stroke="#2c448f" stroke-width="2.5"/>
      <path d="M24 22c0-7 16-7 16 0l3 20c0 6-6 9-11 9s-11-3-11-9l3-20z" fill="#b8c4d4" stroke="#3c4859" stroke-width="2.5"/>
      <path d="M23 30h18v5H23z" fill="#1e293b"/>
      <path d="M32 25v20" stroke="#475569" stroke-width="2"/>
      <path d="M32 15c-2-7 8-10 12-4-2 2-4 3-7 3-2 0-3 1-5 1z" fill="#e0454b" stroke="#851c20" stroke-width="1.8"/>
      <path d="M44 46L52 14" stroke="#8f6110" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M51 14l-9 7 9 3z" fill="#2157b2"/>
    </svg>`,
    mago: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#fff0dc" stroke="#b85b18" stroke-width="2.5"/>
      <path d="M16 40c5-12 27-12 32 0l-16-24z" fill="#1e40af" stroke="#0f256b" stroke-width="2.2" stroke-linejoin="round"/>
      <ellipse cx="32" cy="40" rx="19" ry="5" fill="#1d4ed8" stroke="#f5c542" stroke-width="2.2"/>
      <path d="M32 12c4 6 9 8 7 15-4-1-7 1-7 5-4-2-7-6-5-11 1-4 4-6 5-9z" fill="#ff9e2c"/>
      <circle cx="46" cy="24" r="7" fill="#ff6b1a" stroke="#ffe066" stroke-width="2.5"/>
      <circle cx="44" cy="22" r="2.2" fill="#fff5b8"/>
    </svg>`,
    gigante: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#f2e4cc" stroke="#7a5128" stroke-width="2.5"/>
      <rect x="17" y="25" width="30" height="24" rx="8" fill="#8d5524" stroke="#4f2d10" stroke-width="2.5"/>
      <circle cx="32" cy="21" r="10" fill="#e0a978" stroke="#5c3615" stroke-width="2.2"/>
      <path d="M22 25c2 6 18 6 20 0v7c-4 6-16 6-20 0z" fill="#b5651d"/>
      <rect x="42" y="12" width="12" height="10" rx="2" fill="#64748b" stroke="#334155" stroke-width="2"/>
      <path d="M48 22v22" stroke="#5c3615" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
    barbaros: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#ffe8d4" stroke="#9a4b1c" stroke-width="2.5"/>
      <path d="M18 48L44 18" stroke="#6b3e1b" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M46 48L20 18" stroke="#6b3e1b" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M36 14c10 0 13 10 8 18-3-4-7-5-11-5z" fill="#cfd8e3" stroke="#475569" stroke-width="2"/>
      <path d="M28 14c-10 0-13 10-8 18 3-4 7-5 11-5z" fill="#cfd8e3" stroke="#475569" stroke-width="2"/>
      <circle cx="32" cy="34" r="7" fill="#f5c542" stroke="#8c5a0a" stroke-width="2"/>
    </svg>`,
    valquiria: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#fde68a" stroke="#b45309" stroke-width="2.5"/>
      <circle cx="32" cy="32" r="19" fill="none" stroke="#f97316" stroke-width="3" stroke-dasharray="10 5"/>
      <path d="M16 26c6-12 26-12 32 0l-5 10c-6-6-16-6-22 0z" fill="#cbd5e1" stroke="#334155" stroke-width="2"/>
      <circle cx="32" cy="35" r="9" fill="#fb923c" stroke="#7c2d12" stroke-width="2"/>
      <path d="M32 16v34" stroke="#78350f" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
    curandeira: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#ecfdf5" stroke="#059669" stroke-width="2.5"/>
      <path d="M14 26c6-8 12-4 18 4 6-8 12-12 18-4-4 12-12 16-18 16s-14-4-18-16z" fill="#a7f3d0" stroke="#047857" stroke-width="2"/>
      <rect x="28" y="18" width="8" height="28" rx="2" fill="#facc15" stroke="#854d0e" stroke-width="1.8"/>
      <rect x="18" y="28" width="28" height="8" rx="2" fill="#facc15" stroke="#854d0e" stroke-width="1.8"/>
    </svg>`,
    golem: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#e2e8f0" stroke="#475569" stroke-width="2.5"/>
      <polygon points="32,12 50,22 46,48 18,48 14,22" fill="#64748b" stroke="#1e293b" stroke-width="2.5"/>
      <polygon points="26,22 38,22 41,34 23,34" fill="#94a3b8"/>
      <path d="M23 30l5-3 6 4 7-4" fill="none" stroke="#c084fc" stroke-width="3" stroke-linecap="round"/>
      <circle cx="26" cy="27" r="2.5" fill="#d946ef"/>
      <circle cx="38" cy="27" r="2.5" fill="#d946ef"/>
    </svg>`,
    canhao: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#f1f5f9" stroke="#334155" stroke-width="2.5"/>
      <ellipse cx="32" cy="43" rx="18" ry="8" fill="#92400e" stroke="#451a03" stroke-width="2"/>
      <path d="M20 28l24-12 6 12-24 12z" fill="#334155" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="22" cy="34" r="9" fill="#475569" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="48" cy="20" r="4" fill="#f97316"/>
    </svg>`,
    torre_inferno: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#fff1f2" stroke="#9f1239" stroke-width="2.5"/>
      <polygon points="22,50 42,50 37,24 27,24" fill="#3f3f46" stroke="#18181b" stroke-width="2.2"/>
      <circle cx="32" cy="20" r="10" fill="#fb923c" stroke="#ea580c" stroke-width="2.2"/>
      <circle cx="32" cy="20" r="5" fill="#fef08a"/>
      <path d="M32 10v6M21 20h6M37 20h6" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
    bolafogo: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#ffe0c2" stroke="#c2410c" stroke-width="2.5"/>
      <path d="M16 48C20 34 26 22 44 14 38 30 34 40 16 48z" fill="#f97316"/>
      <circle cx="38" cy="28" r="14" fill="#ea580c" stroke="#fed7aa" stroke-width="2"/>
      <circle cx="39" cy="27" r="9" fill="#facc15"/>
      <circle cx="40" cy="26" r="4.5" fill="#fffbeb"/>
    </svg>`,
    saraivada: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#e6f2ff" stroke="#1e5fa8" stroke-width="2.5"/>
      <g stroke="#5c3615" stroke-width="2.8" stroke-linecap="round">
        <path d="M18 16l10 28"/>
        <path d="M30 12l10 30"/>
        <path d="M42 18l8 26"/>
      </g>
      <g fill="#cbd5e1" stroke="#334155" stroke-width="1">
        <path d="M28 48l-4-8 8-2z"/>
        <path d="M40 46l-4-8 8-2z"/>
        <path d="M50 48l-4-8 7-2z"/>
      </g>
      <g stroke="#d94246" stroke-width="2.2">
        <path d="M15 17l5-2M27 13l5-2M39 19l5-2"/>
      </g>
    </svg>`,
    furia: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#f3e8ff" stroke="#7e22ce" stroke-width="2.5"/>
      <path d="M26 14h12v7l9 13c3 5-1 14-7 14H24c-6 0-10-9-7-14l9-13v-7z" fill="#a855f7" stroke="#581c87" stroke-width="2.2"/>
      <circle cx="29" cy="35" r="3" fill="#f5d0fe"/>
      <circle cx="37" cy="39" r="2.5" fill="#fef08a"/>
      <rect x="24" y="12" width="16" height="5" rx="2" fill="#facc15"/>
    </svg>`
  };

  const CARD_DEFS = {
    guerreiro: {
      id: 'guerreiro',
      name: 'Guerreiro',
      cost: 3,
      type: 'troop',
      count: 1,
      hp: 620,
      dmg: 86,
      atkSpeed: 1.05,
      range: 1.05,
      speed: 2.35,
      radius: 0.56,
      splash: 0,
      targetsBuildings: false,
      desc: 'Escudo resistente e espada firme para segurar a linha.'
    },
    arqueira: {
      id: 'arqueira',
      name: 'Arqueiras',
      cost: 3,
      type: 'troop',
      count: 2,
      hp: 245,
      dmg: 62,
      atkSpeed: 1.05,
      range: 4.9,
      speed: 2.3,
      radius: 0.44,
      splash: 0,
      projSpeed: 12.5,
      projType: 'arrow',
      targetsBuildings: false,
      desc: 'Dupla veloz que atira flechas à distância.'
    },
    cavaleiro: {
      id: 'cavaleiro',
      name: 'Cavaleiro',
      cost: 4,
      type: 'troop',
      count: 1,
      hp: 760,
      dmg: 120,
      chargeMult: 2.0,
      atkSpeed: 1.25,
      range: 1.2,
      speed: 3.15,
      radius: 0.62,
      splash: 0,
      targetsBuildings: false,
      desc: 'Avança rápido com investida que causa 2× dano no 1º golpe.'
    },
    mago: {
      id: 'mago',
      name: 'Mago',
      cost: 4,
      type: 'troop',
      count: 1,
      hp: 390,
      dmg: 125,
      atkSpeed: 1.45,
      range: 5.0,
      speed: 2.1,
      radius: 0.5,
      splash: 1.45,
      projSpeed: 10.5,
      projType: 'fireorb',
      targetsBuildings: false,
      desc: 'Dispara esferas de fogo que atingem grupos inteiros.'
    },
    gigante: {
      id: 'gigante',
      name: 'Gigante',
      cost: 5,
      type: 'troop',
      count: 1,
      hp: 1680,
      dmg: 145,
      atkSpeed: 1.5,
      range: 1.25,
      speed: 1.5,
      radius: 0.8,
      splash: 0,
      targetsBuildings: true,
      desc: 'Tanque colossal que marcha direto contra torres.'
    },
    barbaros: {
      id: 'barbaros',
      name: 'Bárbaros',
      cost: 5,
      type: 'troop',
      count: 3,
      hp: 395,
      dmg: 96,
      atkSpeed: 1.15,
      range: 1.0,
      speed: 2.45,
      radius: 0.48,
      splash: 0,
      targetsBuildings: false,
      desc: 'Trio feroz excelente para cercar gigantes e torres.'
    },
    valquiria: {
      id: 'valquiria',
      name: 'Valquíria',
      cost: 4,
      type: 'troop',
      count: 1,
      hp: 940,
      dmg: 128,
      atkSpeed: 1.35,
      range: 1.35,
      speed: 2.25,
      radius: 0.58,
      splash: 1.9,
      whirlwind: true,
      targetsBuildings: false,
      desc: 'Gira o machado em 360° varrendo tropas próximas.'
    },
    curandeira: {
      id: 'curandeira',
      name: 'Curandeira',
      cost: 4,
      type: 'troop',
      count: 1,
      hp: 640,
      dmg: 74,
      atkSpeed: 1.25,
      range: 4.5,
      speed: 2.15,
      radius: 0.52,
      splash: 0,
      projSpeed: 11.5,
      projType: 'healorb',
      healRadius: 3.3,
      healAmount: 68,
      targetsBuildings: false,
      desc: 'Lança orbes de luz e cura aliados próximos.'
    },
    golem: {
      id: 'golem',
      name: 'Golem',
      cost: 7,
      type: 'troop',
      count: 1,
      hp: 2550,
      dmg: 175,
      atkSpeed: 1.9,
      range: 1.35,
      speed: 1.25,
      radius: 0.88,
      splash: 0,
      splitCount: 2,
      deathBlastDmg: 210,
      deathBlastRadius: 2.6,
      targetsBuildings: true,
      desc: 'Titã de pedra que explode e se divide em 2 Mini-Golens.'
    },
    canhao: {
      id: 'canhao',
      name: 'Canhão',
      cost: 3,
      type: 'building',
      count: 1,
      hp: 780,
      dmg: 138,
      atkSpeed: 0.95,
      range: 5.8,
      speed: 0,
      radius: 0.86,
      lifetime: 34,
      projSpeed: 16.0,
      projType: 'cannonball',
      targetsBuildings: false,
      desc: 'Construção defensiva que bombardeia tropas inimigas.'
    },
    torre_inferno: {
      id: 'torre_inferno',
      name: 'Torre Inferno',
      cost: 5,
      type: 'building',
      count: 1,
      hp: 1150,
      dmg: 52,
      maxBeamDmg: 390,
      atkSpeed: 0.4,
      range: 6.2,
      speed: 0,
      radius: 0.92,
      lifetime: 38,
      beamAttack: true,
      targetsBuildings: false,
      desc: 'Feixe contínuo de lava que derrete tanques e Bosses.'
    },
    bolafogo: {
      id: 'bolafogo',
      name: 'Bola de Fogo',
      cost: 4,
      type: 'spell',
      dmg: 360,
      towerDmgMult: 0.45,
      splash: 2.55,
      desc: 'Explosão de fogo em área. Lançável em qualquer ponto!'
    },
    saraivada: {
      id: 'saraivada',
      name: 'Saraivada',
      cost: 3,
      type: 'spell',
      dmg: 195,
      towerDmgMult: 0.35,
      splash: 3.4,
      desc: 'Chuva larga de flechas que limpa arqueiras e bárbaros.'
    },
    furia: {
      id: 'furia',
      name: 'Fúria',
      cost: 2,
      type: 'spell',
      dmg: 0,
      towerDmgMult: 0,
      splash: 3.3,
      duration: 5.8,
      rageBoost: 0.38,
      desc: 'Área mágica que acelera ataques e corrida dos aliados (+38%).'
    }
  };

  const ALL_CARD_IDS = Object.keys(CARD_DEFS);
  const DEFAULT_ACTIVE_DECK = ['guerreiro', 'arqueira', 'cavaleiro', 'mago', 'gigante', 'barbaros', 'bolafogo', 'saraivada'];
  const MAX_CARD_LEVEL = 50;
  const MAX_STAR_LEVEL = 3;
  const STAR_REQ_LEVELS = [0, 5, 15, 30];
  const STAR_COSTS = [0, 220, 650, 1500];

  function levelMult(lvl) {
    return 1 + (lvl - 1) * 0.12;
  }

  function starMult(stars) {
    return 1 + (Math.max(0, Number(stars || 0)) * 0.14);
  }

  function upgradeCost(lvl) {
    if (lvl >= MAX_CARD_LEVEL) return 0;
    const early = [0, 75, 160, 290, 480];
    if (early[lvl]) return early[lvl];
    const step = lvl - 4;
    return Math.round((480 + step * 140 + step * (step - 1) * 14) / 10) * 10;
  }

  function todayDateKey() {
    try {
      return new Date().toISOString().slice(0, 10);
    } catch {
      return '2026-01-01';
    }
  }

  function defaultMissionsState() {
    return {
      date: todayDateKey(),
      progress: { play_matches: 0, win_crowns: 0, upgrade_card: 0, win_duels: 0 },
      claimed: {}
    };
  }

  const MISSION_TARGETS = [
    { id: 'play_matches', target: 2, gold: 120, chest: 'prata' },
    { id: 'win_crowns', target: 3, gold: 180, chest: null },
    { id: 'upgrade_card', target: 1, gold: 150, chest: null },
    { id: 'win_duels', target: 1, gold: 300, chest: 'ouro' }
  ];

  function defaultSave() {
    const levels = {};
    const evolutions = {};
    ALL_CARD_IDS.forEach((id) => {
      levels[id] = 1;
      evolutions[id] = 0;
    });
    const rivalCrowns = {};
    RIVALS.forEach((r) => { rivalCrowns[r.id] = 0; });
    return {
      clanName: 'Clã Escudo Azul',
      clanEmblem: '🛡️',
      gold: 150,
      trophies: 0,
      wins: 0,
      soundOn: true,
      selectedRival: 'lobo',
      activeDeck: [...DEFAULT_ACTIVE_DECK],
      levels,
      evolutions,
      rivalCrowns,
      chests: [{ id: 'starter-chest-1', tier: 'madeira' }],
      missions: defaultMissionsState(),
      ownedItems: [],
      unlockedEmblems: [],
      goldBoostPct: 0,
      vipFrame: false,
      purchaseHistory: [],
      processedPaymentIds: [],
      piUser: null
    };
  }

  function normalizeActiveDeck(arr) {
    if (!Array.isArray(arr)) return [...DEFAULT_ACTIVE_DECK];
    const clean = [];
    for (const id of arr) {
      if (CARD_DEFS[id] && !clean.includes(id)) clean.push(id);
      if (clean.length === 8) break;
    }
    for (const fallbackId of ALL_CARD_IDS) {
      if (clean.length >= 8) break;
      if (!clean.includes(fallbackId)) clean.push(fallbackId);
    }
    return clean;
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      const base = defaultSave();
      const today = todayDateKey();
      const rawM = parsed.missions && parsed.missions.date === today ? parsed.missions : defaultMissionsState();
      return {
        ...base,
        ...parsed,
        trophies: Math.max(0, Number(parsed.trophies || 0)),
        wins: Math.max(0, Number(parsed.wins || 0)),
        activeDeck: normalizeActiveDeck(parsed.activeDeck),
        levels: { ...base.levels, ...(parsed.levels || {}) },
        evolutions: { ...base.evolutions, ...(parsed.evolutions || {}) },
        rivalCrowns: { ...base.rivalCrowns, ...(parsed.rivalCrowns || {}) },
        chests: Array.isArray(parsed.chests) ? parsed.chests.slice(0, 4) : base.chests,
        missions: {
          date: today,
          progress: { ...defaultMissionsState().progress, ...(rawM.progress || {}) },
          claimed: { ...(rawM.claimed || {}) }
        },
        ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : [],
        unlockedEmblems: Array.isArray(parsed.unlockedEmblems) ? parsed.unlockedEmblems : [],
        purchaseHistory: Array.isArray(parsed.purchaseHistory) ? parsed.purchaseHistory : [],
        processedPaymentIds: Array.isArray(parsed.processedPaymentIds) ? parsed.processedPaymentIds : []
      };
    } catch {
      return defaultSave();
    }
  }

  function persistSave(save) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota errors
    }
  }

  // Fallback for <dialog closedby="any"> light dismiss
  function installDialogLightDismiss() {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const isOutside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[data-light-dismiss]').forEach((dlg) => {
      let downOut = false;
      dlg.addEventListener('pointerdown', (e) => { downOut = isOutside(e, dlg); });
      dlg.addEventListener('pointerup', (e) => {
        if (downOut && isOutside(e, dlg)) dlg.close();
      });
    });
  }

  const SPRITE_PATHS = {
    units: {
      guerreiro: ['./sprites/guerreiro_0.png', './sprites/guerreiro_1.png', './sprites/guerreiro_2.png', './sprites/guerreiro_3.png'],
      arqueira: ['./sprites/arqueira_0.png', './sprites/arqueira_1.png', './sprites/arqueira_2.png', './sprites/arqueira_3.png'],
      cavaleiro: ['./sprites/cavaleiro_0.png', './sprites/cavaleiro_1.png', './sprites/cavaleiro_2.png', './sprites/cavaleiro_3.png'],
      mago: ['./sprites/mago_0.png', './sprites/mago_1.png', './sprites/mago_2.png', './sprites/mago_3.png'],
      gigante: ['./sprites/gigante_0.png', './sprites/gigante_1.png', './sprites/gigante_2.png', './sprites/gigante_3.png'],
      barbaros: ['./sprites/barbaros_0.png', './sprites/barbaros_1.png', './sprites/barbaros_2.png', './sprites/barbaros_3.png']
    },
    towers: {
      blue_archer: './sprites/tower_blue_archer.png',
      red_archer: './sprites/tower_red_archer.png',
      blue_king_0: './sprites/tower_blue_king_0.png',
      blue_king_1: './sprites/tower_blue_king_1.png',
      red_king_0: './sprites/tower_red_king_0.png',
      red_king_1: './sprites/tower_red_king_1.png'
    },
    cards: {
      bolafogo: './sprites/card_bolafogo.png',
      saraivada: './sprites/card_saraivada.png'
    }
  };

  function getCardArtHtml(cardId) {
    const src = (SPRITE_PATHS.cards && SPRITE_PATHS.cards[cardId]) ||
      (SPRITE_PATHS.units[cardId] && SPRITE_PATHS.units[cardId][0]);
    if (!src) return CARD_SVGS[cardId] || '';
    return `<img class="pixel-card-sprite" src="${src}" alt="" draggable="false">`;
  }

  function preloadGameSprites(onLoad) {
    const bank = { units: {}, towers: {} };
    const loadImg = (url) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { if (onLoad) onLoad(); };
      img.src = url;
      return img;
    };
    Object.keys(SPRITE_PATHS.units).forEach((id) => {
      bank.units[id] = SPRITE_PATHS.units[id].map(loadImg);
    });
    Object.keys(SPRITE_PATHS.towers).forEach((key) => {
      bank.towers[key] = loadImg(SPRITE_PATHS.towers[key]);
    });
    Object.keys(SPRITE_PATHS.cards).forEach((key) => {
      loadImg(SPRITE_PATHS.cards[key]);
    });
    return bank;
  }

  class GuerraDeClasGame {
    constructor() {
      this.save = loadSave();
      this.sound = new window.SoundEngine();
      this.sound.setEnabled(this.save.soundOn);

      // DOM refs
      this.screenHome = document.getElementById('screen-home');
      this.screenBattle = document.getElementById('screen-battle');
      this.canvasWrap = document.getElementById('canvas-wrap');
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.offscreenBg = document.createElement('canvas');
      this._tintCanvas = document.createElement('canvas');
      this.sprites = preloadGameSprites(() => {
        if (this.mode !== 'home') this._render();
      });

      this.hudEnemyEmblem = document.getElementById('hud-enemy-emblem');
      this.hudEnemyName = document.getElementById('hud-enemy-name');
      this.hudEnemyCrowns = document.getElementById('hud-enemy-crowns');
      this.hudTimer = document.getElementById('hud-timer');
      this.hudPhase = document.getElementById('hud-phase');
      this.arenaBanner = document.getElementById('arena-banner');
      this.deployHint = document.getElementById('deploy-hint');
      this.elixirValue = document.getElementById('elixir-value');
      this.elixirFill = document.getElementById('elixir-fill');
      this.elixirProgress = document.getElementById('elixir-progress');
      this.elixirRateBadge = document.getElementById('elixir-rate-badge');
      this.cardHandEl = document.getElementById('card-hand');
      this.nextCardPreview = document.getElementById('next-card-preview');
      this.dragGhost = document.getElementById('drag-ghost');

      // Dialogs & Managers
      this.i18n = typeof window.I18nManager === 'function' ? new window.I18nManager() : null;
      this.dlgDeck = document.getElementById('dialog-deck');
      this.dlgClan = document.getElementById('dialog-clan');
      this.dlgHelp = document.getElementById('dialog-help');
      this.dlgPause = document.getElementById('dialog-pause');
      this.dlgResult = document.getElementById('dialog-result');
      this.dlgShop = document.getElementById('dialog-shop');
      this.dlgAuth = document.getElementById('dialog-auth');
      this.dlgChat = document.getElementById('dialog-chat');
      this.dlgFriends = document.getElementById('dialog-friends');
      this.dlgReport = document.getElementById('dialog-report');
      this.dlgModeration = document.getElementById('dialog-moderation');
      this.dlgRanking = document.getElementById('dialog-ranking');
      this.dlgMissions = document.getElementById('dialog-missions');
      this.dlgPvpWait = document.getElementById('dialog-pvp-wait');
      this.dlgPvpInvite = document.getElementById('dialog-pvp-invite');
      this.arenaChatDrawer = document.getElementById('arena-chat-drawer');
      this.btnArenaVoice = document.getElementById('btn-arena-voice');
      this._reportTargetId = null;
      this._reportChannel = 'arena';
      this._voiceToastTimer = null;

      this.pi = typeof window.PiNetworkBridge === 'function' ? new window.PiNetworkBridge() : null;
      this.social = typeof window.SocialManager === 'function' ? new window.SocialManager(this.pi, this.i18n) : null;
      this._shopBusy = false;
      this._activeAuthTab = 'signin';
      this._socialProvider = null;
      this._friendlyOpponent = null;
      this.pvpMatch = null;
      this._pendingPvpInvite = null;
      this._pvpFallbackTimer = null;

      const bootstrapPromise = (async () => {
        if (this.social && !this.social.isPiExclusiveAuth()) {
          try {
            const q = new URLSearchParams(window.location.search || '');
            const apkOauth = q.get('apk_oauth');
            if (apkOauth && this.social.isAuth0Configured()) {
              if (window.history && typeof window.history.replaceState === 'function') {
                const cleanPath = (window.location.pathname || '/').replace(/\/index\.html$/i, '/');
                window.history.replaceState({}, document.title, cleanPath);
              }
              await this.social.startAuth0SocialLogin(apkOauth, { apkHandoff: true });
              return;
            }
          } catch (_) {}
        }

        if (this.social && typeof this.social.handleOAuthCallback === 'function') {
          try {
            const totalCrowns = Object.values(this.save.rivalCrowns).reduce((a, b) => a + b, 0);
            const oauthRes = await this.social.handleOAuthCallback(this.save.clanName, this.save.clanEmblem, totalCrowns);
            if (oauthRes && oauthRes.ok) {
              await this._syncAdminPrivileges();
              this._renderHome();
              this._updateSocialBadges();
              if (oauthRes.apkHandoffCode) {
                this._pendingApkReturnCode = oauthRes.apkHandoffCode;
                if (this.dlgAuth) {
                  this._renderAuthDialog();
                  if (!this.dlgAuth.open) this.dlgAuth.showModal();
                  const formatted = this.t('authLinkCodeMsg', { code: oauthRes.apkHandoffCode });
                  this._showAuthFeedback(formatted, 'ok');
                }
                setTimeout(() => {
                  try {
                    window.location.href = `guerradeclas://auth?code=${encodeURIComponent(oauthRes.apkHandoffCode)}`;
                  } catch (_) {}
                }, 180);
              }
            }
          } catch (err) {
            if (this.dlgAuth) {
              this._renderAuthDialog();
              if (!this.dlgAuth.open) this.dlgAuth.showModal();
              this._showAuthFeedback((err && err.message) || this.t('authErrServer'), 'err');
            }
          }
        }

        if (this.pi && typeof this.pi.probeBackend === 'function') {
          await this.pi.probeBackend();
          if (this.social) {
            if (typeof this.social.fetchSessionUser === 'function') {
              await this.social.fetchSessionUser();
            }
            this.social.connectStream(this.save.clanName);
            this.social.refreshFriends();
            await this._syncAdminPrivileges();
          }
          this._renderHome();
          if (this.dlgAuth && this.dlgAuth.open) this._renderAuthDialog(true);
          if (this.dlgShop && this.dlgShop.open) this._renderShopDialog();
          if (this.dlgChat && this.dlgChat.open) this._renderChatDialog();
        }
      })();
      this._bootstrapPromise = bootstrapPromise;

      // Runtime state
      this.mode = 'home'; // home | battle | paused | ended
      this.selectedSlot = -1;
      this.dragState = null;
      this.hoverWorld = null;
      this.rafId = null;
      this.lastTs = 0;
      this.scale = 20;
      this.cssW = 360;
      this.cssH = 600;
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.bannerTimer = 0;
      this.envTime = 0;

      // Match entities
      this.rival = RIVALS[0];
      this.timeLeft = MATCH_SECONDS;
      this.overtime = false;
      this.doubleElixirAnnounced = false;
      this.playerElixir = 5;
      this.enemyElixir = 5;
      this.aiCooldown = 1.6;
      this.hand = [];
      this.deckQueue = [];
      this.towers = [];
      this.units = [];
      this.projectiles = [];
      this.spells = [];
      this.particles = [];
      this.floatTexts = [];
      this.playerCrowns = 0;
      this.enemyCrowns = 0;
      this.nextUnitId = 1;

      if (this.i18n) {
        this.i18n.onChange(() => this._onLanguageChanged());
      }
      if (this.social) {
        if (this.social.voice) {
          this.social.voice.onChange(() => this._updateArenaVoiceUI());
        }
        this.social.onChange((evType, payload) => {
          this._updateSocialBadges();
          if (evType === 'auth_expired') {
            this._adminHomeSeeded = false;
            this._renderHome();
            if (this.dlgAuth) {
              this._renderAuthDialog();
              if (!this.dlgAuth.open) this.dlgAuth.showModal();
              this._showAuthFeedback(this.t('authSessionExpired'), 'err');
            }
            return;
          }
          if (evType === 'auth' || evType === 'social_sync') {
            const u = this.social.getUser();
            if (u && u.clanName) this.save.clanName = u.clanName;
            if (u && u.clanEmblem) this.save.clanEmblem = u.clanEmblem;
            persistSave(this.save);
            if (u && u.isAdmin) {
              this._applyAdminGrant({
                gold: Math.max(99999, Number(u.adminGold || 99999)),
                vipFrame: true,
                goldBoostPct: 50,
                ownedItems: Array.isArray(u.ownedItems) && u.ownedItems.length ? u.ownedItems : ['pacote_fundador', 'passe_cla'],
                unlockedEmblems: Array.isArray(u.unlockedEmblems) && u.unlockedEmblems.length ? u.unlockedEmblems : ['⚡', '💎']
              });
              this._syncAdminPrivileges();
            }
            this._renderHome();
            if (this.dlgAuth && this.dlgAuth.open) this._renderAuthDialog();
            if (this.dlgShop && this.dlgShop.open) this._renderShopDialog();
            this._updateChatModerationUI();
            this._updateArenaVoiceUI();
          }
          if ((evType === 'chat_message' || evType === 'chat_status' || evType === 'chat_history') && this.dlgChat && this.dlgChat.open) {
            this._renderChatDialog();
          }
          if ((evType === 'chat_message' || evType === 'chat_history') && this.arenaChatDrawer && !this.arenaChatDrawer.classList.contains('hidden')) {
            this._renderArenaChatFeed();
          }
          if (evType === 'moderation') {
            this._updateChatModerationUI();
            this._updateArenaVoiceUI();
            if (this.arenaChatDrawer && !this.arenaChatDrawer.classList.contains('hidden')) {
              this._renderArenaChatFeed();
            }
            if (this.social.moderation && this.social.moderation.canVoice === false && this.mode !== 'home') {
              const msg = this._formatModerationBanner(this.social.moderation);
              if (msg) this._showArenaVoiceToast(msg, true);
            }
          }
          if (evType === 'friends' && this.dlgFriends && this.dlgFriends.open) {
            this._renderFriendsDialog();
          }
          if (evType === 'duel_invite' && payload) {
            this._onPvpInviteReceived(payload);
          }
          if (evType === 'duel_start' && payload) {
            this._onPvpDuelStart(payload);
          }
          if (evType === 'duel_action' && payload) {
            this._onPvpDuelAction(payload);
          }
          if (evType === 'duel_finish' && payload) {
            this._onPvpDuelFinish(payload);
          }
          if (evType === 'duel_declined' && payload) {
            this._onPvpInviteDeclined(payload);
          }
          if (window.GdcNativeAddons && typeof window.GdcNativeAddons.onSocialEvent === 'function') {
            window.GdcNativeAddons.onSocialEvent(this, evType, payload);
          }
        });
      }

      this._bindUI();
      this._applyTranslations();
      this._renderHome();
      this._syncAdminPrivileges();
      this._updateSoundIcons();
      this._updateSocialBadges();
      installDialogLightDismiss();
      if (window.GdcNativeAddons && typeof window.GdcNativeAddons.init === 'function') {
        window.GdcNativeAddons.init(this);
      }
      window.addEventListener('resize', () => this._resizeCanvas());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.mode === 'battle' && !this.pvpMatch) {
          this.pauseBattle();
        }
      });
      // Notify Android wrapper about back key if present
      window.addEventListener('keydown', (e) => this._onKeyDown(e));
    }

    _bindUI() {
      const unlockAudio = () => this.sound.unlock();
      document.addEventListener('pointerdown', unlockAudio, { passive: true });

      document.getElementById('btn-start-battle').addEventListener('click', () => {
        this.sound.unlock();
        this.sound.playSelect();
        this._friendlyOpponent = null;
        this.pvpMatch = null;
        this.startBattle(this.save.selectedRival);
      });

      const btnPvp = document.getElementById('btn-pvp-match');
      if (btnPvp) {
        btnPvp.addEventListener('click', () => this.startPvpMatchmaking());
      }
      const btnRanking = document.getElementById('btn-open-ranking');
      if (btnRanking) {
        btnRanking.addEventListener('click', () => {
          this.sound.playSelect();
          this._renderRankingDialog();
          if (this.dlgRanking && !this.dlgRanking.open) this.dlgRanking.showModal();
        });
      }
      const btnRankRefresh = document.getElementById('btn-ranking-refresh');
      if (btnRankRefresh) {
        btnRankRefresh.addEventListener('click', () => {
          this.sound.playSelect();
          this._renderRankingDialog();
        });
      }
      const btnMissions = document.getElementById('btn-open-missions');
      if (btnMissions) {
        btnMissions.addEventListener('click', () => {
          this.sound.playSelect();
          this._renderMissionsDialog();
          if (this.dlgMissions && !this.dlgMissions.open) this.dlgMissions.showModal();
        });
      }
      const cancelPvp = () => this._cancelPvpQueue();
      const btnPvpCancel = document.getElementById('btn-pvp-cancel');
      if (btnPvpCancel) btnPvpCancel.addEventListener('click', cancelPvp);
      const btnPvpWaitClose = document.getElementById('btn-pvp-wait-close');
      if (btnPvpWaitClose) btnPvpWaitClose.addEventListener('click', cancelPvp);
      const btnPvpBot = document.getElementById('btn-pvp-bot-fallback');
      if (btnPvpBot) {
        btnPvpBot.addEventListener('click', () => {
          this._cancelPvpQueue();
          this.startFriendlyBattle({
            id: 'npc_mestrepi',
            username: 'MestrePi',
            clanName: 'Guardiões Pi',
            clanEmblem: '👑',
            deck: ['golem', 'valquiria', 'curandeira', 'mago', 'canhao', 'furia', 'bolafogo', 'barbaros']
          });
        });
      }
      const btnPvpAccept = document.getElementById('btn-pvp-accept');
      if (btnPvpAccept) {
        btnPvpAccept.addEventListener('click', async () => {
          if (!this._pendingPvpInvite || !this.social) return;
          const duelId = this._pendingPvpInvite.duelId;
          this._pendingPvpInvite = null;
          if (this.dlgPvpInvite && this.dlgPvpInvite.open) this.dlgPvpInvite.close();
          try {
            const res = await this.social.respondDuelInvite(duelId, true, this.save.activeDeck);
            if (res && res.duel && !this.pvpMatch) this._onPvpDuelStart(res.duel);
          } catch {}
        });
      }
      const btnPvpDecline = document.getElementById('btn-pvp-decline');
      if (btnPvpDecline) {
        btnPvpDecline.addEventListener('click', async () => {
          const inv = this._pendingPvpInvite;
          this._pendingPvpInvite = null;
          if (this.dlgPvpInvite && this.dlgPvpInvite.open) this.dlgPvpInvite.close();
          if (inv && this.social) {
            await this.social.respondDuelInvite(inv.duelId, false).catch(() => {});
          }
        });
      }

      document.getElementById('btn-lang-home').addEventListener('click', () => {
        this.sound.playSelect();
        if (this.i18n) this.i18n.cycleLang();
      });

      document.getElementById('btn-open-auth').addEventListener('click', () => {
        this.sound.playSelect();
        this._socialProvider = null;
        this._clearAuthFeedback();
        this._renderAuthDialog();
        this.dlgAuth.showModal();
      });

      document.getElementById('btn-open-chat').addEventListener('click', () => {
        this.sound.unlock();
        this.sound.playSelect();
        this._clearChatFeedback();
        if (this.social) {
          this.social.chatOpen = true;
          this.social.unreadChat = 0;
          this._updateSocialBadges();
          this.social.loadHistory(this.social.activeChatChannel, this.save.clanName, this.social.activeDmFriendId);
        }
        this._renderChatDialog();
        this.dlgChat.showModal();
      });

      this.dlgChat.addEventListener('close', () => {
        if (this.social) this.social.chatOpen = false;
      });

      document.getElementById('btn-open-friends').addEventListener('click', () => {
        this.sound.playSelect();
        this._clearFriendsFeedback();
        if (this.social) this.social.refreshFriends();
        this._renderFriendsDialog();
        this.dlgFriends.showModal();
      });

      document.getElementById('btn-open-deck').addEventListener('click', () => {
        this.sound.playSelect();
        this._renderDeckDialog();
        this.dlgDeck.showModal();
      });

      document.getElementById('btn-open-clan').addEventListener('click', () => {
        this.sound.playSelect();
        this._renderClanDialog();
        this.dlgClan.showModal();
      });

      document.getElementById('btn-open-help').addEventListener('click', () => {
        this.sound.playSelect();
        this.dlgHelp.showModal();
      });

      document.getElementById('btn-open-shop').addEventListener('click', () => {
        this.sound.unlock();
        this.sound.playSelect();
        this._clearShopFeedback();
        this._renderShopDialog();
        this.dlgShop.showModal();
      });

      document.getElementById('btn-pi-auth').addEventListener('click', () => this.connectPiAccount(false));
      document.getElementById('btn-shop-auth').addEventListener('click', () => this.connectPiAccount(true));
      document.getElementById('btn-auth-pi-connect').addEventListener('click', () => this.connectPiAccount(false));
      const chatPiBtn = document.getElementById('btn-chat-pi-connect');
      if (chatPiBtn) chatPiBtn.addEventListener('click', () => this.connectPiAccount(false));
      const friendsPiBtn = document.getElementById('btn-friends-pi-connect');
      if (friendsPiBtn) friendsPiBtn.addEventListener('click', () => this.connectPiAccount(false));

      // Auth tabs & keyboard arrow navigation
      const authTabs = Array.from(document.querySelectorAll('[data-auth-tab]'));
      authTabs.forEach((tab, idx) => {
        tab.addEventListener('click', () => this._switchAuthTab(tab.getAttribute('data-auth-tab')));
        tab.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            const next = authTabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + authTabs.length) % authTabs.length];
            next.focus();
            this._switchAuthTab(next.getAttribute('data-auth-tab'));
          }
        });
      });

      // Password show/hide toggles
      document.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const inp = document.getElementById(btn.getAttribute('data-toggle-pass'));
          if (!inp) return;
          const isPass = inp.type === 'password';
          inp.type = isPass ? 'text' : 'password';
          btn.textContent = this.t(isPass ? 'authHidePass' : 'authShowPass');
        });
      });

      // Sign in form
      document.getElementById('form-signin').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!this.social) return;
        const user = document.getElementById('login-username').value;
        const pass = document.getElementById('login-password').value;
        const btn = document.getElementById('btn-signin-submit');
        btn.disabled = true;
        try {
          const logged = await this.social.login(user, pass);
          this.sound.playUpgrade();
          this._showAuthFeedback(this.t('authSuccessLogin', { user: logged.username }), 'ok');
          this._renderAuthDialog();
          this._renderHome();
        } catch (err) {
          this._showAuthFeedback(err.message || this.t('authErrBadCreds'), 'err');
        } finally {
          btn.disabled = false;
        }
      });

      // Sign up form
      document.getElementById('form-signup').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!this.social) return;
        const user = document.getElementById('signup-username').value;
        const pass = document.getElementById('signup-password').value;
        const btn = document.getElementById('btn-signup-submit');
        btn.disabled = true;
        try {
          const totalCrowns = Object.values(this.save.rivalCrowns).reduce((a, b) => a + b, 0);
          const created = await this.social.register(user, pass, this.save.clanName, this.save.clanEmblem, totalCrowns);
          this.sound.playUpgrade();
          this._showAuthFeedback(this.t('authSuccessRegister', { code: created.friendCode }), 'ok');
          this._renderAuthDialog();
          this._renderHome();
        } catch (err) {
          this._showAuthFeedback(err.message || this.t('authErrUserExists'), 'err');
        } finally {
          btn.disabled = false;
        }
      });

      document.getElementById('btn-auth-logout').addEventListener('click', () => {
        if (!this.social) return;
        this.sound.playSelect();
        this.social.logout();
        this.save.piUser = null;
        persistSave(this.save);
        if (this.pi) {
          this.pi.user = null;
          this.pi.accessToken = null;
        }
        this._socialProvider = null;
        this._clearAuthFeedback();
        this._renderAuthDialog();
        this._renderHome();
      });

      document.querySelectorAll('[data-social-provider]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this._handleSocialProviderClick(btn.getAttribute('data-social-provider'));
        });
      });

      document.getElementById('btn-social-back').addEventListener('click', () => {
        this.sound.playSelect();
        this._socialProvider = null;
        this._clearAuthFeedback();
        this._renderAuthDialog();
      });

      document.getElementById('form-social-connect').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!this.social || !this._socialProvider) return;
        const idVal = document.getElementById('social-id-input').value;
        const nickVal = document.getElementById('social-nick-input').value;
        const btn = document.getElementById('btn-social-submit');
        btn.disabled = true;
        try {
          const totalCrowns = Object.values(this.save.rivalCrowns).reduce((a, b) => a + b, 0);
          const u = await this.social.socialLogin(
            this._socialProvider,
            idVal,
            nickVal,
            this.save.clanName,
            this.save.clanEmblem,
            totalCrowns
          );
          this._socialProvider = null;
          this.sound.playUpgrade();
          this._showAuthFeedback(this.t('authSuccessRegister', { code: u.friendCode }), 'ok');
          this._renderAuthDialog();
          this._renderHome();
        } catch (err) {
          this._showAuthFeedback((err && err.message) || this.t('authSocialErrId'), 'err');
        } finally {
          btn.disabled = false;
        }
      });

      document.getElementById('btn-copy-auth-code').addEventListener('click', (e) => {
        this._copyFriendCode(e.currentTarget);
      });
      document.getElementById('btn-copy-friend-code').addEventListener('click', (e) => {
        this._copyFriendCode(e.currentTarget);
      });

      // Chat tabs & form
      const chatTabs = Array.from(document.querySelectorAll('[data-chat-tab]'));
      chatTabs.forEach((tab, idx) => {
        tab.addEventListener('click', () => this._switchChatTab(tab.getAttribute('data-chat-tab')));
        tab.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            const next = chatTabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + chatTabs.length) % chatTabs.length];
            next.focus();
            this._switchChatTab(next.getAttribute('data-chat-tab'));
          }
        });
      });

      document.querySelectorAll('.react-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          const inp = document.getElementById('chat-input');
          inp.value = `${inp.value}${inp.value && !inp.value.endsWith(' ') ? ' ' : ''}${btn.getAttribute('data-emote')}`;
          inp.focus();
        });
      });

      document.getElementById('chat-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!this.social) return;
        const inp = document.getElementById('chat-input');
        const text = inp.value.trim();
        if (!text) return;
        if (this.social.activeChatChannel === 'dm' && !this.social.activeDmFriendId) {
          this._showChatFeedback(this.t('chatNoFriendsYet'), 'err');
          return;
        }
        this._clearChatFeedback();
        inp.value = '';
        try {
          await this.social.sendMessage(
            this.social.activeChatChannel,
            text,
            this.save.clanName,
            this.save.clanEmblem,
            this.social.activeDmFriendId,
            this.social.activeMatchRoom
          );
          this.sound.playSelect();
          this._renderChatDialog();
        } catch (err) {
          inp.value = text;
          this._showChatFeedback((err && err.message) || this.t('chatErrSend'), 'err');
          this._updateChatModerationUI();
        }
      });

      // Arena Match Chat Drawer, WebRTC Voice & Report Player
      const btnArenaChat = document.getElementById('btn-arena-chat');
      const btnArenaChatClose = document.getElementById('btn-arena-chat-close');
      const arenaChatForm = document.getElementById('arena-chat-form');
      if (btnArenaChat && this.arenaChatDrawer) {
        btnArenaChat.addEventListener('click', () => {
          this.sound.playSelect();
          const willOpen = this.arenaChatDrawer.classList.contains('hidden');
          this.arenaChatDrawer.classList.toggle('hidden', !willOpen);
          if (willOpen && this.social) {
            this.social.loadHistory('match', this.save.clanName, null, this.social.activeMatchRoom).then(() => {
              this._renderArenaChatFeed();
            });
            this._renderArenaChatFeed();
          }
        });
      }
      if (btnArenaChatClose && this.arenaChatDrawer) {
        btnArenaChatClose.addEventListener('click', () => this.arenaChatDrawer.classList.add('hidden'));
      }
      document.querySelectorAll('[data-arena-emote]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const inp = document.getElementById('arena-chat-input');
          if (!inp) return;
          inp.value = `${inp.value}${inp.value && !inp.value.endsWith(' ') ? ' ' : ''}${btn.getAttribute('data-arena-emote')}`;
          inp.focus();
        });
      });
      if (arenaChatForm) {
        arenaChatForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!this.social) return;
          const inp = document.getElementById('arena-chat-input');
          const text = inp ? inp.value.trim() : '';
          if (!text) return;
          this._clearArenaChatFeedback();
          inp.value = '';
          try {
            await this.social.sendMessage(
              'match',
              text,
              this.save.clanName,
              this.save.clanEmblem,
              null,
              this.social.activeMatchRoom
            );
            this.sound.playSelect();
            this._renderArenaChatFeed();
          } catch (err) {
            inp.value = text;
            const msg = (err && err.message) || this.t('chatErrSend');
            this._showArenaChatFeedback(msg, 'err');
            this._showArenaVoiceToast(msg, true);
            this._updateArenaVoiceUI();
          }
        });
      }

      if (this.btnArenaVoice) {
        this.btnArenaVoice.addEventListener('click', async () => {
          if (!this.social || !this.social.voice) return;
          this.sound.playSelect();
          try {
            await this.social.voice.toggle(this.social.activeMatchRoom);
            this._updateArenaVoiceUI();
            if (this.social.voice.state === 'live') {
              this._showArenaVoiceToast(`🎙️ ${this.t('arenaVoiceOn')}`, false);
            }
          } catch (err) {
            this._updateArenaVoiceUI();
            this._showArenaVoiceToast((err && err.message) || this.t('arenaVoiceBlocked'), true);
          }
        });
      }

      const btnArenaReport = document.getElementById('btn-arena-report');
      if (btnArenaReport) {
        btnArenaReport.addEventListener('click', () => {
          this.sound.playSelect();
          this.openReportDialog('', null, 'arena');
        });
      }

      const reportForm = document.getElementById('report-form');
      if (reportForm) {
        reportForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!this.social) return;
          const target = document.getElementById('report-target-input').value.trim();
          const reason = document.getElementById('report-reason-select').value;
          const details = document.getElementById('report-details-input').value.trim();
          const fb = document.getElementById('report-feedback');
          const subBtn = document.getElementById('btn-report-submit');
          subBtn.disabled = true;
          try {
            const res = await this.social.reportPlayer({
              targetUsername: target,
              targetId: this._reportTargetId,
              reason,
              channel: this._reportChannel || 'arena',
              details
            });
            this.sound.playUpgrade();
            const txt = res.autoSuspended
              ? this.t('reportSentSuspended', { user: res.targetUsername })
              : this.t('reportSentOk', { user: res.targetUsername });
            if (fb) {
              fb.textContent = txt;
              fb.className = 'shop-feedback ok';
            }
            if (this.mode !== 'home') this._showArenaVoiceToast(txt, false);
          } catch (err) {
            if (fb) {
              fb.textContent = (err && err.message) || this.t('authErrServer');
              fb.className = 'shop-feedback err';
            }
          } finally {
            subBtn.disabled = false;
          }
        });
      }

      // Admin Grant, Home Moderation & Session Link Code Controls
      const btnHomeGrant = document.getElementById('btn-admin-grant');
      const btnAuthGrant = document.getElementById('btn-auth-admin-grant');
      const btnHomeMod = document.getElementById('btn-home-open-mod');
      const btnAuthMod = document.getElementById('btn-auth-open-mod');
      const btnChatMod = document.getElementById('btn-chat-open-mod');
      const btnAuthLinkCode = document.getElementById('btn-auth-link-code');
      const formCodeLogin = document.getElementById('form-code-login');

      if (btnHomeGrant) {
        btnHomeGrant.addEventListener('click', () => this._triggerAdminGrant(false));
      }
      if (btnAuthGrant) {
        btnAuthGrant.addEventListener('click', () => this._triggerAdminGrant(true));
      }
      if (btnHomeMod) {
        btnHomeMod.addEventListener('click', () => this._openModerationConsole());
      }
      if (btnAuthMod) {
        btnAuthMod.addEventListener('click', () => {
          if (this.dlgAuth && this.dlgAuth.open) this.dlgAuth.close();
          this._openModerationConsole();
        });
      }
      if (btnChatMod) {
        btnChatMod.addEventListener('click', () => {
          if (this.dlgChat && this.dlgChat.open) this.dlgChat.close();
          this._openModerationConsole();
        });
      }
      if (btnAuthLinkCode) {
        btnAuthLinkCode.addEventListener('click', async () => {
          if (!this.social || typeof this.social.createLinkCode !== 'function') return;
          btnAuthLinkCode.disabled = true;
          try {
            const res = await this.social.createLinkCode();
            const code = (res && res.code) || '';
            if (code && navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(code).catch(() => {});
            }
            const formatted = this.t('authLinkCodeMsg', { code });
            this._showAuthFeedback(formatted.includes(code) ? formatted : `${formatted} (${code})`, 'ok');
          } catch (err) {
            this._showAuthFeedback((err && err.message) || this.t('authErrServer'), 'err');
          } finally {
            btnAuthLinkCode.disabled = false;
          }
        });
      }
      const btnAuthReconnect = document.getElementById('btn-auth-reconnect');
      if (btnAuthReconnect) {
        btnAuthReconnect.addEventListener('click', () => {
          if (!this.social) return;
          this.sound.playSelect();
          this.social.logout();
          this._adminHomeSeeded = false;
          this._pendingApkReturnCode = '';
          this._clearAuthFeedback();
          this._renderAuthDialog();
          this._renderHome();
        });
      }
      if (formCodeLogin) {
        formCodeLogin.addEventListener('submit', async (e) => {
          e.preventDefault();
          const inp = document.getElementById('code-login-input');
          const subBtn = document.getElementById('btn-code-login-submit');
          const code = inp ? inp.value.trim() : '';
          if (!code) return;
          if (subBtn) subBtn.disabled = true;
          try {
            const ok = await this._handleApkAuthDeepLink(code);
            if (ok && inp) inp.value = '';
          } finally {
            if (subBtn) subBtn.disabled = false;
          }
        });
      }
      const btnModRefresh = document.getElementById('btn-mod-refresh');
      const btnModBan = document.getElementById('btn-mod-ban');
      const btnModUnblock = document.getElementById('btn-mod-unblock');
      if (btnModRefresh) btnModRefresh.addEventListener('click', () => this._refreshModerationConsole());
      if (btnModBan) {
        btnModBan.addEventListener('click', () => {
          const val = document.getElementById('mod-admin-target').value.trim().replace(/^@+/, '');
          if (val) this._runAdminModAction(val, null, 'ban');
        });
      }
      if (btnModUnblock) {
        btnModUnblock.addEventListener('click', () => {
          const val = document.getElementById('mod-admin-target').value.trim().replace(/^@+/, '');
          if (val) this._runAdminModAction(val, null, 'unblock');
        });
      }

      // Friends search form
      document.getElementById('friends-search-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!this.social) return;
        const inp = document.getElementById('friends-search-input');
        const q = inp.value.trim();
        if (!q) return;
        try {
          const res = await this.social.addFriend(q);
          inp.value = '';
          this.sound.playUpgrade();
          const name = res && res.target ? `@${res.target.username}` : q;
          this._showFriendsFeedback(
            res && res.status === 'accepted'
              ? this.t('friendsAcceptedToast', { name })
              : this.t('friendsAddedToast', { name }),
            'ok'
          );
          this._renderFriendsDialog();
        } catch (err) {
          this._showFriendsFeedback(err.message || this.t('friendsNotFound'), 'err');
        }
      });

      document.getElementById('btn-sound-home').addEventListener('click', () => this.toggleSound());
      document.getElementById('btn-sound-battle').addEventListener('click', () => this.toggleSound());
      document.getElementById('btn-pause').addEventListener('click', () => this.pauseBattle());
      document.getElementById('btn-resume').addEventListener('click', () => this.resumeBattle());
      document.getElementById('btn-restart').addEventListener('click', () => {
        this.dlgPause.close();
        if (this.pvpMatch) {
          this.resumeBattle();
          return;
        }
        if (this._friendlyOpponent) this.startFriendlyBattle(this._friendlyOpponent);
        else this.startBattle(this.rival.id);
      });
      document.getElementById('btn-quit').addEventListener('click', () => {
        this.dlgPause.close();
        if (this.pvpMatch && this.social && this.mode !== 'ended') {
          const dId = this.pvpMatch.duelId;
          this.pvpMatch = null;
          this.social.finishPvpDuel(dId, { forfeit: true, myCrowns: 0, enemyCrowns: 3 }).catch(() => {});
        }
        this.goHome();
      });

      document.getElementById('btn-result-home').addEventListener('click', () => {
        this.dlgResult.close();
        this.goHome();
      });

      document.getElementById('btn-result-next').addEventListener('click', () => {
        this.dlgResult.close();
        if (this._lastWasPvp) {
          this._lastWasPvp = false;
          this.startPvpMatchmaking();
        } else if (this._friendlyOpponent) {
          this.startFriendlyBattle(this._friendlyOpponent);
        } else {
          const nextId = this._nextRivalId || this.rival.id;
          this.startBattle(nextId);
        }
      });

      document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-close-dialog');
          const dlg = document.getElementById(id);
          if (dlg && dlg.open) dlg.close();
        });
      });

      document.getElementById('clan-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('clan-name-input');
        const cleaned = (input.value || '').trim().slice(0, 20);
        if (cleaned) this.save.clanName = cleaned;
        if (this._pendingEmblem) this.save.clanEmblem = this._pendingEmblem;
        persistSave(this.save);
        if (this.social) {
          const totalCrowns = Object.values(this.save.rivalCrowns).reduce((a, b) => a + b, 0);
          this.social.syncProfile(this.save.clanName, this.save.clanEmblem, totalCrowns, {
            trophies: this.save.trophies || 0,
            wins: this.save.wins || 0,
            deck: this.save.activeDeck
          });
        }
        this.sound.playUpgrade();
        this._renderHome();
        this.dlgClan.close();
      });

      this.dlgPause.addEventListener('cancel', (e) => {
        e.preventDefault();
        this.resumeBattle();
      });

      this.dlgResult.addEventListener('cancel', (e) => {
        e.preventDefault();
        this.dlgResult.close();
        this.goHome();
      });

      // Canvas pointer events for tap-to-deploy and hover preview
      this.canvas.addEventListener('pointermove', (e) => {
        if (this.mode !== 'battle') return;
        this.hoverWorld = this._clientToWorld(e.clientX, e.clientY);
      });
      this.canvas.addEventListener('pointerleave', () => {
        if (!this.dragState) this.hoverWorld = null;
      });
      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.mode !== 'battle') return;
        const w = this._clientToWorld(e.clientX, e.clientY);
        this.hoverWorld = w;
        if (this.selectedSlot >= 0) {
          this._tryDeploy(this.selectedSlot, w.x, w.y);
        }
      });

      // Global drag release handling
      window.addEventListener('pointermove', (e) => this._onGlobalPointerMove(e));
      window.addEventListener('pointerup', (e) => this._onGlobalPointerUp(e));
      window.addEventListener('pointercancel', () => this._cancelDrag());
    }

    _onKeyDown(e) {
      if (this.mode === 'battle') {
        if (e.key >= '1' && e.key <= '4') {
          const idx = Number(e.key) - 1;
          this._selectSlot(this.selectedSlot === idx ? -1 : idx);
        } else if (e.key === 'Escape') {
          if (this.selectedSlot >= 0) this._selectSlot(-1);
          else this.pauseBattle();
        } else if (e.key.toLowerCase() === 'p') {
          this.pauseBattle();
        } else if (e.key.toLowerCase() === 'm') {
          this.toggleSound();
        }
      } else if (this.mode === 'paused' && e.key.toLowerCase() === 'p') {
        this.resumeBattle();
      }
    }

    handleAndroidBack() {
      const openDialog = document.querySelector('dialog[open]');
      if (openDialog) {
        if (openDialog === this.dlgPause) this.resumeBattle();
        else if (openDialog === this.dlgResult) { this.dlgResult.close(); this.goHome(); }
        else openDialog.close();
        return true;
      }
      if (this.mode === 'battle') {
        this.pauseBattle();
        return true;
      }
      return false;
    }

    toggleSound() {
      this.sound.unlock();
      this.save.soundOn = !this.save.soundOn;
      this.sound.setEnabled(this.save.soundOn);
      persistSave(this.save);
      this._updateSoundIcons();
      if (this.save.soundOn) this.sound.playSelect();
    }

    _updateSoundIcons() {
      const icon = this.save.soundOn ? '🔊' : '🔇';
      document.getElementById('sound-icon-home').textContent = icon;
      document.getElementById('sound-icon-battle').textContent = icon;
    }

    t(key, vars) {
      return this.i18n ? this.i18n.t(key, vars) : key;
    }

    _onLanguageChanged() {
      this._applyTranslations();
      this._renderHome();
      if (this.dlgDeck && this.dlgDeck.open) this._renderDeckDialog();
      if (this.dlgShop && this.dlgShop.open) this._renderShopDialog();
      if (this.dlgAuth && this.dlgAuth.open) this._renderAuthDialog();
      if (this.dlgChat && this.dlgChat.open) this._renderChatDialog();
      if (this.dlgFriends && this.dlgFriends.open) this._renderFriendsDialog();
      if (this.dlgRanking && this.dlgRanking.open) this._renderRankingDialog();
      if (this.dlgMissions && this.dlgMissions.open) this._renderMissionsDialog();
      if (this.mode === 'battle' || this.mode === 'paused') {
        if (!this.rival.isFriendly && !this.rival.isPvp) {
          this.hudEnemyName.textContent = this.t(`rivals.${this.rival.id}.name`);
        }
        this.phaseLabel = this.overtime ? this.t('phaseOvertime') : this.t('phaseBattle');
        this._updateScoreUI();
        this._renderHand();
      }
    }

    _applyTranslations() {
      const setText = (id, key, vars) => {
        const el = document.getElementById(id);
        if (el) el.textContent = this.t(key, vars);
      };
      const meta = this.i18n ? this.i18n.getLangMeta() : { short: 'PT' };
      const langPillCode = document.getElementById('lang-pill-code');
      if (langPillCode) langPillCode.textContent = meta.short;
      const langBtn = document.getElementById('btn-lang-home');
      if (langBtn) langBtn.setAttribute('aria-label', this.t('langSwitchAria'));

      setText('home-game-title', 'appTitle');
      setText('home-game-subtitle', 'subtitle');
      setText('rivals-heading', 'chooseRival');
      setText('lbl-battle-btn', 'battleBtn');
      setText('lbl-pvp-btn', 'pvpBtn');
      setText('lbl-missions-btn', 'missionsBtn');
      setText('lbl-ranking-btn', 'rankingBtn');
      setText('lbl-cards-btn', 'cardsBtn');
      setText('lbl-shop-btn', 'shopBtn');
      setText('lbl-chat-btn', 'chatBtn');
      setText('lbl-friends-btn', 'friendsBtn');
      setText('lbl-help-btn', 'helpBtn');
      setText('lbl-next-card', 'nextLabel');

      setText('dialog-deck-title', 'deckTitle');
      setText('deck-intro', 'deckIntro');
      setText('deck-active-hint', 'deckActiveHint');
      setText('btn-deck-done', 'doneBtn');

      setText('dialog-ranking-title', 'rankingTitle');
      setText('btn-ranking-refresh', 'rankingRefreshBtn');
      setText('btn-ranking-close', 'closeBtn');

      setText('dialog-missions-title', 'missionsTitle');
      setText('btn-missions-close', 'closeBtn');

      setText('dialog-pvp-wait-title', 'pvpWaitTitle');
      setText('btn-pvp-cancel', 'cancelBtn');
      setText('btn-pvp-bot-fallback', 'pvpBotFallbackBtn');

      setText('dialog-pvp-invite-title', 'pvpInviteTitle');
      setText('btn-pvp-accept', 'pvpAcceptBtn');
      setText('btn-pvp-decline', 'pvpDeclineBtn');

      setText('dialog-clan-title', 'clanTitle');
      setText('lbl-clan-name', 'clanNameLabel');
      setText('lbl-emblem-legend', 'emblemLegend');
      setText('btn-clan-cancel', 'cancelBtn');
      setText('btn-save-clan', 'saveClanBtn');

      setText('dialog-help-title', 'helpTitle');
      setText('help-obj-title', 'helpObjTitle');
      setText('help-obj-body', 'helpObjBody');
      setText('help-energy-title', 'helpEnergyTitle');
      setText('help-energy-body', 'helpEnergyBody');
      setText('help-controls-title', 'helpControlsTitle');
      setText('help-controls-body', 'helpControlsBody');
      setText('help-spells-title', 'helpSpellsTitle');
      setText('help-spells-body', 'helpSpellsBody');
      setText('btn-help-ok', 'gotItBtn');

      setText('dialog-pause-title', 'pauseTitle');
      setText('btn-resume', 'resumeBtn');
      setText('btn-restart', 'restartBtn');
      setText('btn-quit', 'quitBtn');
      setText('btn-result-home', 'quitBtn');

      setText('dialog-shop-title', 'shopTitle');
      setText('btn-shop-close', 'closeBtn');

      setText('dialog-auth-title', 'authTitle');
      setText('tab-signin', 'authTabSignIn');
      setText('tab-signup', 'authTabSignUp');
      setText('tab-pi', 'authTabPi');
      setText('lbl-login-user', 'authUsernameLabel');
      setText('lbl-login-pass', 'authPasswordLabel');
      setText('btn-signin-submit', 'authSignInSubmit');
      setText('lbl-signup-user', 'authUsernameLabel');
      setText('lbl-signup-pass', 'authPasswordLabel');
      setText('btn-signup-submit', 'authSignUpSubmit');
      setText('lbl-auth-pi-desc', 'authPiDesc');
      setText('lbl-auth-pi-btn', 'authPiBtn');
      setText('lbl-auth-social-divider', 'authSocialDivider');
      setText('lbl-social-google', 'authContinueGoogle');
      setText('lbl-social-facebook', 'authContinueFacebook');
      setText('lbl-social-x', 'authContinueX');
      setText('btn-social-back', 'authSocialBack');
      setText('lbl-social-nick', 'authSocialNickLabel');
      setText('lbl-auth-code', 'authFriendCodeLabel');
      setText('btn-auth-logout', 'authLogoutBtn');
      setText('lbl-auth-lang', 'authLangLabel');
      setText('btn-copy-auth-code', 'authCopyCode');

      setText('dialog-chat-title', 'chatTitle');
      setText('chat-tab-global', 'chatTabGlobal');
      setText('chat-tab-clan', 'chatTabClan');
      setText('chat-tab-match', 'chatTabMatch');
      setText('chat-tab-dm', 'chatTabDm');
      setText('btn-chat-send', 'chatSendBtn');
      setText('lbl-chat-select-friend', 'chatSelectFriend');
      setText('lbl-chat-pi-gate', 'chatPiLoginRequired');
      setText('lbl-chat-pi-btn', 'authPiBtn');
      setText('lbl-arena-chat-btn', 'chatTabMatch');
      setText('lbl-arena-voice-btn', 'arenaVoiceBtn');
      setText('lbl-arena-report-btn', 'arenaReportBtn');
      setText('lbl-arena-chat-title', 'arenaChatTitle');
      setText('btn-arena-chat-send', 'chatSendBtn');

      setText('lbl-admin-grant-btn', 'adminGrantBtn');
      setText('lbl-home-mod-btn', 'modAdminBtn');
      setText('btn-auth-admin-grant', 'adminAuthGrantBtn');
      setText('btn-auth-open-mod', 'modAdminBtn');
      setText('btn-auth-link-code', 'authLinkCodeBtn');
      setText('btn-auth-apk-return', 'authApkReturnBtn');
      setText('btn-auth-reconnect', 'authReconnectBtn');
      setText('lbl-code-login', 'authCodeLoginLabel');
      setText('btn-code-login-submit', 'authCodeLoginBtn');
      setText('dialog-report-title', 'reportTitle');
      setText('report-intro', 'reportIntro');
      setText('lbl-report-target', 'reportTargetLabel');
      setText('lbl-report-reason', 'reportReasonLabel');
      setText('opt-rep-hate', 'reportReasonHate');
      setText('opt-rep-homo', 'reportReasonHomophobia');
      setText('opt-rep-voice', 'reportReasonVoice');
      setText('opt-rep-harass', 'reportReasonHarassment');
      setText('opt-rep-prof', 'reportReasonProfanity');
      setText('lbl-report-details', 'reportDetailsLabel');
      setText('btn-report-cancel', 'cancelBtn');
      setText('btn-report-submit', 'reportSubmitBtn');

      setText('dialog-moderation-title', 'modTitle');
      setText('mod-intro', 'modIntro');
      setText('lbl-mod-target', 'modTargetLabel');
      setText('btn-mod-ban', 'modBanBtn');
      setText('btn-mod-unblock', 'modUnblockBtn');
      setText('btn-mod-refresh', 'modRefreshBtn');
      setText('btn-mod-close', 'closeBtn');

      setText('dialog-friends-title', 'friendsTitle');
      setText('lbl-friends-code', 'friendsMyCode');
      setText('btn-copy-friend-code', 'authCopyCode');
      setText('lbl-friends-search', 'friendsSearchLabel');
      setText('btn-friends-add', 'friendsAddBtn');
      setText('btn-friends-close', 'closeBtn');
      setText('lbl-friends-pi-gate', 'friendsPiLoginRequired');
      setText('lbl-friends-pi-btn', 'authPiBtn');

      const loginUser = document.getElementById('login-username');
      const loginPass = document.getElementById('login-password');
      const signUser = document.getElementById('signup-username');
      const signPass = document.getElementById('signup-password');
      const socialNick = document.getElementById('social-nick-input');
      const codeLoginInp = document.getElementById('code-login-input');
      const chatInp = document.getElementById('chat-input');
      const arenaChatInp = document.getElementById('arena-chat-input');
      const friendSearch = document.getElementById('friends-search-input');
      const repTarget = document.getElementById('report-target-input');
      const repDetails = document.getElementById('report-details-input');
      const modTarget = document.getElementById('mod-admin-target');
      if (loginUser) loginUser.placeholder = this.t('authUsernamePlaceholder');
      if (signUser) signUser.placeholder = this.t('authUsernamePlaceholder');
      if (loginPass) loginPass.placeholder = this.t('authPasswordPlaceholder');
      if (signPass) signPass.placeholder = this.t('authPasswordPlaceholder');
      if (socialNick) socialNick.placeholder = this.t('authSocialNickPlaceholder');
      if (codeLoginInp) codeLoginInp.placeholder = this.t('authCodeLoginPlaceholder');
      if (chatInp) chatInp.placeholder = this.t('chatPlaceholder');
      if (arenaChatInp) arenaChatInp.placeholder = this.t('chatPlaceholderMatch');
      if (friendSearch) friendSearch.placeholder = this.t('friendsSearchPlaceholder');
      if (repTarget) repTarget.placeholder = this.t('reportTargetPlaceholder');
      if (repDetails) repDetails.placeholder = this.t('reportDetailsPlaceholder');
      if (modTarget) modTarget.placeholder = this.t('modTargetPlaceholder');

      document.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
        const inp = document.getElementById(btn.getAttribute('data-toggle-pass'));
        btn.textContent = this.t(inp && inp.type === 'text' ? 'authHidePass' : 'authShowPass');
      });

      const homeEl = document.getElementById('screen-home');
      const clanBtn = document.getElementById('btn-open-clan');
      if (homeEl) homeEl.setAttribute('aria-label', this.t('homeAria'));
      if (clanBtn) clanBtn.setAttribute('aria-label', this.t('clanTitle'));
      const goldPill = document.getElementById('res-gold-pill');
      const crownsPill = document.getElementById('res-crowns-pill');
      if (goldPill) goldPill.title = this.t('goldTitle');
      if (crownsPill) crownsPill.title = this.t('crownsTitle');
      document.getElementById('btn-sound-home').setAttribute('aria-label', this.t('soundToggleAria'));
      document.getElementById('btn-sound-battle').setAttribute('aria-label', this.t('soundToggleAria'));
      document.getElementById('btn-pause').setAttribute('aria-label', this.t('pauseAria'));
      document.querySelectorAll('[data-close-dialog]').forEach((b) => b.setAttribute('aria-label', this.t('closeAria')));
    }

    _updateSocialBadges() {
      if (!this.social) return;
      const chatBadge = document.getElementById('chat-unread-badge');
      const friendsBadge = document.getElementById('friends-badge');
      if (chatBadge) {
        const u = this.social.unreadChat || 0;
        chatBadge.textContent = u > 9 ? '9+' : String(u);
        chatBadge.classList.toggle('hidden', u <= 0);
      }
      if (friendsBadge) {
        const reqs = this.social.getPendingRequestsCount();
        friendsBadge.textContent = String(reqs);
        friendsBadge.classList.toggle('hidden', reqs <= 0);
      }
      this._updateMissionBadges();
    }

    _updateMissionBadges() {
      const mBadge = document.getElementById('missions-badge');
      if (!mBadge) return;
      this._ensureTodayMissions();
      const claimable = MISSION_TARGETS.filter((m) => (
        (this.save.missions.progress[m.id] || 0) >= m.target && !this.save.missions.claimed[m.id]
      )).length;
      const chestsCount = Array.isArray(this.save.chests) ? this.save.chests.length : 0;
      const totalReady = claimable + chestsCount;
      mBadge.textContent = totalReady > 9 ? '9+' : String(totalReady);
      mBadge.classList.toggle('hidden', totalReady <= 0);
    }

    _renderHome() {
      const exclusive = Boolean(this.pi && this.pi.isPiExclusiveAuth());
      if ((exclusive || (this.pi && !this.pi.allowDemoFallback)) && this.save.piUser && this.save.piUser.demo) {
        this.save.piUser = null;
        persistSave(this.save);
      }

      document.getElementById('home-clan-name').textContent = this.save.clanName;
      document.getElementById('home-clan-emblem').textContent = this.save.clanEmblem;
      const clanSub = document.getElementById('home-clan-sub');
      const socialUser = this.social ? this.social.getUser() : null;
      const piUserRaw = (this.pi && this.pi.user) || this.save.piUser;
      const piUser = piUserRaw && !((exclusive || (this.pi && !this.pi.allowDemoFallback)) && piUserRaw.demo) ? piUserRaw : null;
      const piLoggedIn = Boolean((socialUser && socialUser.isPi && !socialUser.demo) || (piUser && piUser.username && !piUser.demo));

      if (socialUser && socialUser.isAdmin && !this._adminHomeSeeded) {
        this._adminHomeSeeded = true;
        let seededChanged = false;
        const targetGold = Math.max(99999, Number(socialUser.adminGold || 99999));
        if (Number(this.save.gold || 0) < targetGold) {
          this.save.gold = targetGold;
          seededChanged = true;
        }
        if (!this.save.vipFrame) {
          this.save.vipFrame = true;
          seededChanged = true;
        }
        if (Number(this.save.goldBoostPct || 0) < 50) {
          this.save.goldBoostPct = 50;
          seededChanged = true;
        }
        if (!Array.isArray(this.save.unlockedEmblems)) this.save.unlockedEmblems = ['🛡️', '⚔️', '🔥', '👑'];
        const adminEmblems = Array.isArray(socialUser.unlockedEmblems) && socialUser.unlockedEmblems.length ? socialUser.unlockedEmblems : ['⚡', '💎'];
        adminEmblems.forEach((em) => {
          if (em && !this.save.unlockedEmblems.includes(em)) {
            this.save.unlockedEmblems.push(em);
            seededChanged = true;
          }
        });
        if (!Array.isArray(this.save.ownedItems)) this.save.ownedItems = [];
        const adminItems = Array.isArray(socialUser.ownedItems) && socialUser.ownedItems.length ? socialUser.ownedItems : ['pacote_fundador', 'passe_cla'];
        adminItems.forEach((itemId) => {
          if (itemId && !this.save.ownedItems.includes(itemId)) {
            this.save.ownedItems.push(itemId);
            seededChanged = true;
          }
        });
        if (seededChanged) persistSave(this.save);
      }

      if (clanSub) {
        clanSub.textContent = socialUser ? `@${socialUser.username}` : this.t('tapToEdit');
      }
      document.getElementById('btn-open-clan').classList.toggle('vip-frame', Boolean(this.save.vipFrame));
      document.getElementById('home-gold').textContent = String(this.save.gold);
      const trophiesEl = document.getElementById('home-trophies');
      if (trophiesEl) trophiesEl.textContent = String(this.save.trophies || 0);
      const totalCrowns = Object.values(this.save.rivalCrowns).reduce((a, b) => a + b, 0);
      document.getElementById('home-crowns').textContent = String(totalCrowns);
      document.getElementById('campaign-progress').textContent = this.t('crownsProgress', { n: totalCrowns, total: RIVALS.length * 3 });
      this._updateMissionBadges();

      const homeAccRow = document.getElementById('home-account-row');
      const btnOpenAuth = document.getElementById('btn-open-auth');
      if (btnOpenAuth) {
        btnOpenAuth.classList.toggle('hidden', exclusive && !piLoggedIn);
      }
      if (homeAccRow) {
        homeAccRow.classList.toggle('is-pi-exclusive', exclusive && !piLoggedIn);
      }
      const homeAdminRow = document.getElementById('home-admin-row');
      if (homeAdminRow) {
        homeAdminRow.classList.toggle('hidden', !(socialUser && socialUser.isAdmin));
      }

      const authBtnLbl = document.getElementById('auth-btn-label');
      if (authBtnLbl) {
        authBtnLbl.textContent = socialUser ? `@${socialUser.username}` : this.t('loginBtn');
      }

      // Pi Network status bar
      const authLabel = document.getElementById('pi-auth-label');
      const modePill = document.getElementById('pi-mode-pill');
      if (authLabel && modePill) {
        if (piUser && piUser.username) {
          authLabel.textContent = `@${piUser.username}`;
        } else {
          authLabel.textContent = exclusive ? this.t('authPiBtn') : this.t('piConnectBtn');
        }
        const live = this.pi && this.pi.sdkAvailable && this.pi.isPiContext() && this.pi.hasBackend();
        modePill.classList.toggle('is-live', Boolean(live));
        modePill.textContent = live
          ? (this.pi.sandbox ? 'Testnet' : 'Mainnet')
          : (exclusive
              ? (this.pi && this.pi.isPiContext() ? 'Pi Browser' : 'Pi SDK')
              : (this.pi && !this.pi.allowDemoFallback ? 'Pi Browser' : 'Demo'));
      }

      const list = document.getElementById('rival-list');
      list.innerHTML = '';
      RIVALS.forEach((r) => {
        const crowns = this.save.rivalCrowns[r.id] || 0;
        const selected = this.save.selectedRival === r.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'rival-card';
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', String(selected));
        let crownHtml = '';
        for (let i = 0; i < 3; i++) {
          crownHtml += `<span class="${i < crowns ? '' : 'crown-dot-off'}" aria-hidden="true">👑</span>`;
        }
        const rName = this.t(`rivals.${r.id}.name`);
        const rDiff = this.t(`rivals.${r.id}.diff`);
        const rDesc = this.t(`rivals.${r.id}.desc`);
        const bossHtml = r.boss ? `<span class="boss-tag">👹 BOSS</span>` : '';
        btn.innerHTML = `
          <span class="rival-emblem" style="background: linear-gradient(180deg, ${r.color}, #1c1f24)" aria-hidden="true">${r.emblem}</span>
          <span class="rival-info">
            <span class="rival-name-row">
              <span class="rival-name">${rName}</span>
              <span class="rival-diff ${r.diffClass}">${rDiff}</span>
              ${bossHtml}
            </span>
            <p class="rival-desc">${rDesc}</p>
          </span>
          <span class="rival-crowns">
            <span class="crown-dots" aria-label="${this.t('crownsOf3', { n: crowns })}">${crownHtml}</span>
            <span class="rival-reward tabular">🪙 ${r.rewardGold}</span>
          </span>
        `;
        btn.addEventListener('click', () => {
          this.sound.playSelect();
          this.save.selectedRival = r.id;
          persistSave(this.save);
          this._renderHome();
        });
        list.appendChild(btn);
      });
    }

    _renderDeckDialog() {
      document.getElementById('deck-gold').textContent = String(this.save.gold);
      this.save.activeDeck = normalizeActiveDeck(this.save.activeDeck);
      const lblActive = document.getElementById('lbl-deck-active');
      if (lblActive) lblActive.textContent = this.t('deckActiveLabel', { n: this.save.activeDeck.length });

      const strip = document.getElementById('deck-active-strip');
      if (strip) {
        strip.innerHTML = '';
        this.save.activeDeck.forEach((cid) => {
          const def = CARD_DEFS[cid];
          if (!def) return;
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'deck-slot-chip';
          chip.title = this.t(`cards.${cid}.name`);
          chip.style.borderColor = this._swapTargetId === cid ? '#f59e0b' : '#2563eb';
          chip.innerHTML = `${getCardArtHtml(cid)}<span class="deck-slot-cost">${def.cost}</span>`;
          chip.addEventListener('click', () => {
            this.sound.playSelect();
            this._swapTargetId = this._swapTargetId === cid ? null : cid;
            this._renderDeckDialog();
          });
          strip.appendChild(chip);
        });
      }

      const grid = document.getElementById('deck-grid');
      grid.innerHTML = '';
      ALL_CARD_IDS.forEach((id) => {
        const def = CARD_DEFS[id];
        const lvl = this.save.levels[id] || 1;
        const stars = (this.save.evolutions && this.save.evolutions[id]) || 0;
        const mult = levelMult(lvl) * starMult(stars);
        const isMax = lvl >= MAX_CARD_LEVEL;
        const cost = upgradeCost(lvl);
        const canAfford = !isMax && this.save.gold >= cost;

        const nextStar = stars + 1;
        const starMaxed = stars >= MAX_STAR_LEVEL;
        const starReqLvl = STAR_REQ_LEVELS[nextStar] || 999;
        const starCost = STAR_COSTS[nextStar] || 9999;
        const starUnlockedLvl = lvl >= starReqLvl;
        const canEvolve = !starMaxed && starUnlockedLvl && this.save.gold >= starCost;

        const cName = this.t(`cards.${id}.name`);
        const cDesc = this.t(`cards.${id}.desc`);
        const starText = this.t(`cards.${id}.star`);
        const starsGlyph = '★'.repeat(stars) + '☆'.repeat(MAX_STAR_LEVEL - stars);
        const inDeck = this.save.activeDeck.includes(id);
        const typeLabel = def.type === 'building'
          ? this.t('typeBuilding')
          : def.type === 'spell'
            ? this.t('typeSpell')
            : this.t('typeTroop');

        const stats = def.type === 'spell'
          ? (def.rageBoost
            ? `<span class="stat-chip">+${Math.round(def.rageBoost * 100)}% Vel</span><span class="stat-chip">${(def.duration + stars * 0.8).toFixed(1)}s</span>`
            : `<span class="stat-chip">${this.t('statDmg', { v: Math.round(def.dmg * mult) })}</span><span class="stat-chip">${this.t('statArea', { v: def.splash.toFixed(1) })}</span>`)
          : `<span class="stat-chip">${this.t('statHp', { v: Math.round(def.hp * mult) })}</span><span class="stat-chip">${this.t('statDmg', { v: Math.round(def.dmg * mult) })}</span>${def.count > 1 ? `<span class="stat-chip">×${def.count}</span>` : ''}`;

        const evolveLabel = starMaxed
          ? this.t('evolveMax')
          : (!starUnlockedLvl ? this.t('evolveNeedLvl', { lvl: starReqLvl, star: nextStar }) : this.t('evolveBtn', { cost: starCost }));

        const item = document.createElement('div');
        item.className = `deck-item ${inDeck ? 'is-in-deck' : ''}`;
        item.innerHTML = `
          <div class="deck-item-top">
            <div class="deck-item-art ${def.type === 'spell' ? 'spell' : ''}">${getCardArtHtml(id)}</div>
            <div class="deck-item-meta">
              <strong>${cName} · Nv.${lvl}</strong>
              <span>${this.t('energyCost', { cost: def.cost })} · <span class="card-type-pill ${def.type}">${typeLabel}</span></span>
            </div>
          </div>
          <p class="deck-item-desc">${cDesc}</p>
          <div class="star-evo-box">
            <div class="star-row">${starsGlyph}</div>
            <div>${this.t('starAbilityLabel', { text: starText })}</div>
          </div>
          <div class="deck-item-stats">${stats}</div>
          <div class="deck-btn-row">
            <button type="button" class="btn-upgrade" ${canAfford ? '' : 'disabled'}>
              ${isMax ? this.t('maxLevel') : this.t('upgradeBtn', { cost })}
            </button>
            <button type="button" class="btn-evolve" ${canEvolve ? '' : 'disabled'}>
              ${evolveLabel}
            </button>
          </div>
          <button type="button" class="deck-swap-btn ${inDeck ? 'is-active' : ''}">
            ${inDeck ? this.t('deckSwapOut') : this.t('deckSwapIn')}
          </button>
        `;
        const upBtn = item.querySelector('.btn-upgrade');
        upBtn.addEventListener('click', () => {
          if (isMax || this.save.gold < cost) return;
          this.save.gold -= cost;
          this.save.levels[id] = lvl + 1;
          this._bumpMission('upgrade_card', 1);
          persistSave(this.save);
          this.sound.playUpgrade();
          this._renderDeckDialog();
          this._renderHome();
        });
        const evBtn = item.querySelector('.btn-evolve');
        evBtn.addEventListener('click', () => {
          if (starMaxed || !starUnlockedLvl || this.save.gold < starCost) return;
          this.save.gold -= starCost;
          if (!this.save.evolutions) this.save.evolutions = {};
          this.save.evolutions[id] = nextStar;
          this._bumpMission('upgrade_card', 1);
          persistSave(this.save);
          this.sound.playUpgrade();
          this._renderDeckDialog();
          this._renderHome();
        });
        const swapBtn = item.querySelector('.deck-swap-btn');
        swapBtn.addEventListener('click', () => {
          this.sound.playSelect();
          if (inDeck) {
            this._swapTargetId = this._swapTargetId === id ? null : id;
            this._renderDeckDialog();
            return;
          }
          const idxToReplace = this._swapTargetId ? this.save.activeDeck.indexOf(this._swapTargetId) : -1;
          if (idxToReplace >= 0) {
            this.save.activeDeck[idxToReplace] = id;
          } else {
            this.save.activeDeck[this.save.activeDeck.length - 1] = id;
          }
          this._swapTargetId = null;
          persistSave(this.save);
          if (this.social) {
            const totalCrowns = Object.values(this.save.rivalCrowns).reduce((a, b) => a + b, 0);
            this.social.syncProfile(this.save.clanName, this.save.clanEmblem, totalCrowns, {
              trophies: this.save.trophies || 0,
              wins: this.save.wins || 0,
              deck: this.save.activeDeck
            });
          }
          this._renderDeckDialog();
        });
        grid.appendChild(item);
      });
    }

    _renderClanDialog() {
      const input = document.getElementById('clan-name-input');
      input.value = this.save.clanName;
      this._pendingEmblem = this.save.clanEmblem;
      const picker = document.getElementById('emblem-picker');
      picker.innerHTML = '';
      const specialEmblems = ['⚡', '💎'];
      const allEmblems = [...EMBLEMS, ...specialEmblems];
      allEmblems.forEach((emb) => {
        const isLocked = specialEmblems.includes(emb) && !this.save.unlockedEmblems.includes(emb);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `emblem-opt ${isLocked ? 'locked' : ''}`;
        b.textContent = emb;
        b.setAttribute('aria-pressed', String(this._pendingEmblem === emb));
        b.setAttribute('aria-label', `${emb}`);
        b.addEventListener('click', () => {
          if (isLocked) {
            this.sound.playSelect();
            this.dlgClan.close();
            this._renderShopDialog();
            this._showShopFeedback(this.t('unlockEmblemToast', { emb }), 'info');
            this.dlgShop.showModal();
            return;
          }
          this._pendingEmblem = emb;
          picker.querySelectorAll('.emblem-opt').forEach((el) => el.setAttribute('aria-pressed', 'false'));
          b.setAttribute('aria-pressed', 'true');
          this.sound.playSelect();
        });
        picker.appendChild(b);
      });
    }

    // ========== CONTA, LOGIN & IDIOMAS ==========
    _showAuthFeedback(msg, kind = 'info') {
      const el = document.getElementById('auth-feedback');
      if (!el) return;
      el.textContent = msg;
      el.className = `shop-feedback ${kind}`;
    }

    _clearAuthFeedback() {
      const el = document.getElementById('auth-feedback');
      if (!el) return;
      el.textContent = '';
      el.className = 'shop-feedback hidden';
    }

    _switchAuthTab(tabName, preserveFeedback = false) {
      const exclusive = Boolean(this.pi && this.pi.isPiExclusiveAuth());
      const active = exclusive ? 'pi' : tabName;
      this._activeAuthTab = active;
      const tablist = document.getElementById('auth-tablist');
      if (tablist) tablist.classList.toggle('hidden', exclusive);
      document.querySelectorAll('[data-auth-tab]').forEach((t) => {
        t.setAttribute('aria-selected', String(t.getAttribute('data-auth-tab') === active));
      });
      document.getElementById('panel-signin').hidden = exclusive || active !== 'signin';
      document.getElementById('panel-signup').hidden = exclusive || active !== 'signup';
      document.getElementById('panel-pi').hidden = !exclusive && active !== 'pi';
      const socialSec = document.getElementById('auth-social-section');
      if (socialSec) socialSec.classList.toggle('hidden', exclusive || active === 'pi');
      const codeLoginForm = document.getElementById('form-code-login');
      if (codeLoginForm) codeLoginForm.classList.toggle('hidden', exclusive || active === 'pi');
      if (!preserveFeedback) this._clearAuthFeedback();
    }

    async _handleSocialProviderClick(provider) {
      if (!this.social || !provider) return;
      if (this.pi && this.pi.isPiExclusiveAuth()) {
        this._showAuthFeedback(this.t('authPiOnlyRequired'), 'err');
        return;
      }
      this.sound.playSelect();
      this._clearAuthFeedback();
      if (this.social.isAuth0Configured()) {
        try {
          await this.social.startAuth0SocialLogin(provider);
          return;
        } catch (err) {
          this._showAuthFeedback((err && err.message) || this.t('authErrServer'), 'err');
          return;
        }
      }
      if (typeof this.social.canLaunchExternalAuth0 === 'function' && this.social.canLaunchExternalAuth0()) {
        try {
          if (this.social.startAuth0FromApk(provider)) {
            this._showAuthFeedback(this.t('authApkBrowserOpened'), 'info');
            return;
          }
        } catch (err) {
          this._showAuthFeedback((err && err.message) || this.t('authErrServer'), 'err');
          return;
        }
      }
      this._socialProvider = provider;
      this._renderAuthDialog();
      const inp = document.getElementById('social-id-input');
      if (inp) {
        inp.value = '';
        inp.focus();
      }
      const nick = document.getElementById('social-nick-input');
      if (nick) nick.value = '';
    }

    _renderSocialConnectView(provider) {
      const names = { google: 'Google', facebook: 'Facebook', x: 'X (Twitter)' };
      const pName = names[provider] || 'Google';
      const badge = document.getElementById('social-connect-badge');
      if (badge) {
        badge.innerHTML = '';
        const srcBtn = document.getElementById(`btn-social-${provider}`);
        const srcSvg = srcBtn ? srcBtn.querySelector('svg') : null;
        if (srcSvg) badge.appendChild(srcSvg.cloneNode(true));
        const lbl = document.createElement('span');
        const titleKey = provider === 'x' ? 'authSocialTitleX' : provider === 'facebook' ? 'authSocialTitleFacebook' : 'authSocialTitleGoogle';
        lbl.textContent = this.t(titleKey);
        badge.appendChild(lbl);
      }

      const idLabel = document.getElementById('lbl-social-id');
      const idInput = document.getElementById('social-id-input');
      if (idLabel && idInput) {
        if (provider === 'x') {
          idLabel.textContent = this.t('authSocialIdLabelX');
          idInput.placeholder = this.t('authSocialIdPlaceholderX');
          idInput.setAttribute('autocomplete', 'username');
          idInput.setAttribute('inputmode', 'text');
        } else if (provider === 'facebook') {
          idLabel.textContent = this.t('authSocialIdLabelEmail');
          idInput.placeholder = this.t('authSocialIdPlaceholderFacebook');
          idInput.setAttribute('autocomplete', 'email');
          idInput.setAttribute('inputmode', 'email');
        } else {
          idLabel.textContent = this.t('authSocialIdLabelEmail');
          idInput.placeholder = this.t('authSocialIdPlaceholderGoogle');
          idInput.setAttribute('autocomplete', 'email');
          idInput.setAttribute('inputmode', 'email');
        }
      }

      const noteEl = document.getElementById('lbl-social-demo-note');
      if (noteEl) noteEl.textContent = this.t('authSocialDemoNote', { provider: pName });
      const submitBtn = document.getElementById('btn-social-submit');
      if (submitBtn) submitBtn.textContent = this.t('authSocialSubmit', { provider: pName });

      const savedWrap = document.getElementById('social-saved-wrap');
      const savedChips = document.getElementById('social-saved-chips');
      const savedLbl = document.getElementById('lbl-social-saved');
      const saved = this.social ? this.social.getSavedSocialAccounts(provider) : [];
      if (savedWrap && savedChips && savedLbl) {
        savedChips.innerHTML = '';
        if (saved.length > 0) {
          savedWrap.classList.remove('hidden');
          savedLbl.textContent = this.t('authSocialSavedTitle', { provider: pName });
          saved.forEach((acc) => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'social-saved-chip';
            chip.textContent = `@${acc.username} (${acc.friendCode || ''})`;
            chip.addEventListener('click', async () => {
              chip.disabled = true;
              try {
                const totalCrowns = Object.values(this.save.rivalCrowns).reduce((a, b) => a + b, 0);
                const u = await this.social.socialLogin(
                  provider,
                  acc.identifier,
                  acc.username,
                  this.save.clanName,
                  this.save.clanEmblem,
                  totalCrowns
                );
                this._socialProvider = null;
                this.sound.playUpgrade();
                this._showAuthFeedback(this.t('authSuccessLogin', { user: u.username }), 'ok');
                this._renderAuthDialog();
                this._renderHome();
              } catch (err) {
                this._showAuthFeedback((err && err.message) || this.t('authErrServer'), 'err');
              } finally {
                chip.disabled = false;
              }
            });
            savedChips.appendChild(chip);
          });
        } else {
          savedWrap.classList.add('hidden');
        }
      }
    }

    _applyAdminGrant(grant) {
      if (!grant) return false;
      let changed = false;
      const targetGold = Math.max(0, Number(grant.gold || 99999));
      if (Number(this.save.gold || 0) < targetGold) {
        this.save.gold = targetGold;
        changed = true;
      }
      if (!Array.isArray(this.save.unlockedEmblems)) {
        this.save.unlockedEmblems = ['🛡️', '⚔️', '🔥', '👑'];
      }
      const emblems = Array.isArray(grant.unlockedEmblems) ? grant.unlockedEmblems : ['⚡', '💎'];
      emblems.forEach((em) => {
        if (em && !this.save.unlockedEmblems.includes(em)) {
          this.save.unlockedEmblems.push(em);
          changed = true;
        }
      });
      const targetBoost = Math.max(0, Number(grant.goldBoostPct || 50));
      if (Number(this.save.goldBoostPct || 0) < targetBoost) {
        this.save.goldBoostPct = targetBoost;
        changed = true;
      }
      if (grant.vipFrame !== false && !this.save.vipFrame) {
        this.save.vipFrame = true;
        changed = true;
      }
      if (!Array.isArray(this.save.ownedItems)) {
        this.save.ownedItems = [];
      }
      const owned = Array.isArray(grant.ownedItems) ? grant.ownedItems : ['pacote_fundador', 'passe_cla'];
      owned.forEach((itemId) => {
        if (itemId && !this.save.ownedItems.includes(itemId)) {
          this.save.ownedItems.push(itemId);
          changed = true;
        }
      });
      if (changed) {
        persistSave(this.save);
      }
      this._renderHome();
      if (this.dlgShop && this.dlgShop.open) this._renderShopDialog();
      if (this.dlgClan && this.dlgClan.open && typeof this._renderClanDialog === 'function') {
        this._renderClanDialog();
      }
      if (this.dlgAuth && this.dlgAuth.open) this._renderAuthDialog();
      return changed;
    }

    async _syncAdminPrivileges() {
      const user = this.social ? this.social.getUser() : null;
      if (!user || !user.isAdmin) {
        this._adminHomeSeeded = false;
        return false;
      }
      if (this._adminSyncPromise) return this._adminSyncPromise;

      this._adminSyncPromise = (async () => {
        try {
          const fallbackGrant = {
            gold: Math.max(99999, Number(user.adminGold || 99999)),
            vipFrame: true,
            goldBoostPct: 50,
            ownedItems: Array.isArray(user.ownedItems) && user.ownedItems.length
              ? user.ownedItems
              : ['pacote_fundador', 'passe_cla'],
            unlockedEmblems: Array.isArray(user.unlockedEmblems) && user.unlockedEmblems.length
              ? user.unlockedEmblems
              : ['⚡', '💎']
          };
          if (this.social && typeof this.social.requestAdminGrant === 'function' && this.social._hasServerSession()) {
            const res = await this.social.requestAdminGrant();
            if (res && res.ok && res.grant) {
              this._applyAdminGrant(res.grant);
              return true;
            }
            if (res && (res.status === 401 || res.status === 403)) {
              if (this.social.session && this.social.session.user) {
                const updated = { ...this.social.session.user, isAdmin: false };
                if (typeof this.social._saveSession === 'function') {
                  this.social._saveSession(this.social.session.token, updated, this.social.session.mode);
                }
              }
              this._adminHomeSeeded = false;
              this._renderHome();
              if (this.dlgAuth && this.dlgAuth.open) this._renderAuthDialog();
              return false;
            }
          }
          this._applyAdminGrant(fallbackGrant);
          return true;
        } catch (_) {
          return false;
        } finally {
          this._adminSyncPromise = null;
        }
      })();
      return this._adminSyncPromise;
    }

    async _triggerAdminGrant(fromAuth = false) {
      let user = this.social ? this.social.getUser() : null;
      if ((!user || !user.isAdmin) && this.social && typeof this.social.fetchSessionUser === 'function') {
        await this.social.fetchSessionUser();
        user = this.social.getUser();
      }
      if (!user || !user.isAdmin) return false;

      let grant = {
        gold: Math.max(99999, Number(user.adminGold || 99999)),
        vipFrame: true,
        goldBoostPct: 50,
        ownedItems: Array.isArray(user.ownedItems) && user.ownedItems.length ? user.ownedItems : ['pacote_fundador', 'passe_cla'],
        unlockedEmblems: Array.isArray(user.unlockedEmblems) && user.unlockedEmblems.length ? user.unlockedEmblems : ['⚡', '💎']
      };
      if (this.social && typeof this.social.requestAdminGrant === 'function' && this.social._hasServerSession()) {
        try {
          const res = await this.social.requestAdminGrant();
          if (res && res.ok && res.grant) {
            grant = res.grant;
          }
        } catch (_) {
          // Use fallback grant if server request temporarily failed for verified admin session
        }
      }

      const prevGold = Number(this.save.gold || 0);
      const changed = this._applyAdminGrant(grant);
      if (!changed && prevGold >= 99999) {
        this.save.gold = prevGold + 10000;
        persistSave(this.save);
        this._renderHome();
      }
      this.sound.playUpgrade();

      const msg = this.t('adminGrantDone', { gold: this.save.gold });
      if (fromAuth || (this.dlgAuth && this.dlgAuth.open)) {
        this._renderAuthDialog();
        this._showAuthFeedback(msg, 'ok');
      } else {
        const lbl = document.getElementById('lbl-admin-grant-btn');
        if (lbl) {
          lbl.textContent = `✅ ${this.save.gold}`;
          clearTimeout(this._adminBtnResetTimer);
          this._adminBtnResetTimer = setTimeout(() => {
            const el = document.getElementById('lbl-admin-grant-btn');
            if (el) el.textContent = this.t('adminGrantBtn');
          }, 2200);
        }
      }
      return true;
    }

    async _handleApkAuthDeepLink(rawCode) {
      if (!this.social || typeof this.social.exchangeLinkCode !== 'function') return false;
      if (this.pi && this.pi.isPiExclusiveAuth()) return false;
      const code = String(rawCode || '').trim().toUpperCase();
      if (!code) return false;
      try {
        const res = await this.social.exchangeLinkCode(code);
        this.sound.playUpgrade();
        this._pendingApkReturnCode = '';
        await this._syncAdminPrivileges();
        this._renderHome();
        if (this.dlgAuth) {
          this._renderAuthDialog();
          if (!this.dlgAuth.open) this.dlgAuth.showModal();
          const uname = (res && ((res.user && res.user.username) || res.username)) || '';
          const okMsg = this.t('authCodeLoginOk', { user: uname });
          this._showAuthFeedback(okMsg.includes(uname) ? okMsg : `${okMsg} @${uname}`, 'ok');
        }
        return true;
      } catch (err) {
        if (this.dlgAuth) {
          this._renderAuthDialog();
          if (!this.dlgAuth.open) this.dlgAuth.showModal();
          this._showAuthFeedback((err && err.message) || this.t('authErrServer'), 'err');
        }
        return false;
      }
    }

    _renderAuthDialog(preserveFeedback = false) {
      const exclusive = Boolean(this.pi && this.pi.isPiExclusiveAuth());
      const user = this.social ? this.social.getUser() : null;
      const profView = document.getElementById('auth-profile-view');
      const guestView = document.getElementById('auth-guest-view');
      const socialView = document.getElementById('auth-social-connect-view');

      if (!user || !user.isAdmin) {
        this._adminHomeSeeded = false;
      }

      if (user) {
        profView.classList.remove('hidden');
        guestView.classList.add('hidden');
        if (socialView) socialView.classList.add('hidden');
        document.getElementById('auth-profile-emblem').textContent = this.save.clanEmblem || '🛡️';
        document.getElementById('auth-profile-name').textContent = this.t('authLoggedAs', { user: user.username });
        const mode = this.social.session ? this.social.session.mode : 'local';
        const modeMap = {
          pi: 'authModePi',
          google: 'authModeGoogle',
          facebook: 'authModeFacebook',
          x: 'authModeX',
          server: 'authModeServer'
        };
        const modeKey = modeMap[mode] || 'authModeLocal';
        const modeEl = document.getElementById('auth-profile-mode');
        const modeText = this.t(modeKey);
        modeEl.textContent = user.isAdmin ? `${modeText} · 👑 Admin VIP` : modeText;
        modeEl.classList.toggle('is-admin-vip', Boolean(user.isAdmin));

        const isLocalOnly = Boolean(
          this.social &&
          typeof this.social.isLocalOnlySession === 'function' &&
          this.social.isLocalOnlySession() &&
          this.social.hasServer()
        );
        const subnoteEl = document.getElementById('auth-profile-subnote');
        if (subnoteEl) {
          if (isLocalOnly) {
            subnoteEl.textContent = this.t('authLocalReconnectNote');
            subnoteEl.classList.remove('hidden');
          } else if (user.email) {
            subnoteEl.textContent = user.email;
            subnoteEl.classList.remove('hidden');
          } else {
            subnoteEl.textContent = '';
            subnoteEl.classList.add('hidden');
          }
        }
        const reconnectBtn = document.getElementById('btn-auth-reconnect');
        if (reconnectBtn) reconnectBtn.classList.toggle('hidden', !isLocalOnly);

        const grantBtn = document.getElementById('btn-auth-admin-grant');
        if (grantBtn) grantBtn.classList.toggle('hidden', !user.isAdmin);
        const modBtn = document.getElementById('btn-auth-open-mod');
        if (modBtn) modBtn.classList.toggle('hidden', !user.isAdmin);
        const linkCodeBtn = document.getElementById('btn-auth-link-code');
        if (linkCodeBtn) {
          const canLink = Boolean(this.social && typeof this.social._hasServerSession === 'function' && this.social._hasServerSession());
          linkCodeBtn.classList.toggle('hidden', !canLink);
        }
        const apkReturnBtn = document.getElementById('btn-auth-apk-return');
        if (apkReturnBtn) {
          const showApkRet = Boolean(
            !exclusive &&
            this._pendingApkReturnCode &&
            !(this.pi && typeof this.pi.isApkContainer === 'function' && this.pi.isApkContainer())
          );
          if (showApkRet) {
            apkReturnBtn.setAttribute('href', `guerradeclas://auth?code=${encodeURIComponent(this._pendingApkReturnCode)}`);
          }
          apkReturnBtn.classList.toggle('hidden', !showApkRet);
        }
        document.getElementById('auth-friend-code').textContent = this.social.getFriendCode();
      } else if (!exclusive && this._socialProvider && socialView) {
        profView.classList.add('hidden');
        guestView.classList.add('hidden');
        socialView.classList.remove('hidden');
        this._renderSocialConnectView(this._socialProvider);
      } else {
        if (exclusive) this._socialProvider = null;
        profView.classList.add('hidden');
        guestView.classList.remove('hidden');
        if (socialView) socialView.classList.add('hidden');
        this._switchAuthTab(exclusive ? 'pi' : (this._activeAuthTab || 'signin'), preserveFeedback);
      }

      const langWrap = document.getElementById('auth-lang-buttons');
      if (langWrap && this.i18n) {
        langWrap.innerHTML = '';
        this.i18n.getLanguages().forEach((lang) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'lang-btn';
          btn.textContent = `${lang.flag} ${lang.label}`;
          btn.setAttribute('aria-pressed', String(this.i18n.lang === lang.code));
          btn.addEventListener('click', () => {
            this.sound.playSelect();
            this.i18n.setLang(lang.code);
          });
          langWrap.appendChild(btn);
        });
      }
    }

    async _copyFriendCode(btn) {
      if (!this.social) return;
      const code = this.social.getFriendCode();
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(code);
        }
      } catch {
        // Ignore clipboard errors in headless environments
      }
      if (btn) {
        const orig = this.t('authCopyCode');
        btn.textContent = this.t('authCopied');
        setTimeout(() => { btn.textContent = orig; }, 1600);
      }
    }

    // ========== CHAT AO VIVO ==========
    _showChatFeedback(msg, kind = 'info') {
      const el = document.getElementById('chat-feedback');
      if (!el) return;
      el.textContent = msg;
      el.className = `shop-feedback ${kind}`;
    }

    _clearChatFeedback() {
      const el = document.getElementById('chat-feedback');
      if (!el) return;
      el.textContent = '';
      el.className = 'shop-feedback hidden';
    }

    _switchChatTab(tabName) {
      if (!this.social) return;
      this.social.activeChatChannel = tabName;
      this._clearChatFeedback();
      document.querySelectorAll('[data-chat-tab]').forEach((t) => {
        t.setAttribute('aria-selected', String(t.getAttribute('data-chat-tab') === tabName));
      });
      if (tabName === 'dm' && !this.social.activeDmFriendId && this.social.friendsState.friends.length > 0) {
        this.social.activeDmFriendId = this.social.friendsState.friends[0].id;
      }
      this.social.loadHistory(tabName, this.save.clanName, this.social.activeDmFriendId).then(() => {
        if (this.dlgChat && this.dlgChat.open) this._renderChatDialog();
      });
      this._renderChatDialog();
    }

    _renderChatDialog() {
      if (!this.social) return;
      const exclusive = Boolean(this.pi && this.pi.isPiExclusiveAuth());
      const chatMe = this.social.getUser();
      const chatGated = exclusive && (!chatMe || !chatMe.isPi || chatMe.demo);
      const chatGateEl = document.getElementById('chat-pi-gate');
      const chatReactsEl = document.getElementById('chat-reactions');
      const chatFormEl = document.getElementById('chat-form');
      if (chatGateEl) chatGateEl.classList.toggle('hidden', !chatGated);
      if (chatReactsEl) chatReactsEl.classList.toggle('hidden', chatGated);
      if (chatFormEl) chatFormEl.classList.toggle('hidden', chatGated);

      const chatModBtn = document.getElementById('btn-chat-open-mod');
      if (chatModBtn) chatModBtn.classList.toggle('hidden', !(chatMe && chatMe.isAdmin));

      const statusPill = document.getElementById('chat-status-pill');
      if (statusPill) {
        const isLive = this.social.liveConnected;
        statusPill.classList.toggle('live', isLive);
        statusPill.textContent = isLive
          ? `${this.t('chatStatusLive')} · ${this.t('chatOnlineCount', { n: this.social.onlineCount })}`
          : this.t('chatStatusLocal');
      }

      const chan = this.social.activeChatChannel || 'global';
      const chatInp = document.getElementById('chat-input');
      if (chatInp) {
        chatInp.placeholder = chan === 'dm'
          ? this.t('chatPlaceholderDm')
          : chan === 'match'
            ? this.t('chatPlaceholderMatch')
            : chan === 'clan'
              ? this.t('chatPlaceholderClan')
              : this.t('chatPlaceholderGlobal');
      }

      document.querySelectorAll('[data-chat-tab]').forEach((t) => {
        t.setAttribute('aria-selected', String(t.getAttribute('data-chat-tab') === chan));
      });

      this._updateChatModerationUI();

      const dmBar = document.getElementById('chat-dm-bar');
      const dmFriends = document.getElementById('chat-dm-friends');
      const friends = this.social.friendsState.friends || [];
      if (chan === 'dm') {
        dmBar.classList.remove('hidden');
        dmFriends.innerHTML = '';
        if (friends.length === 0) {
          const emptyTip = document.createElement('span');
          emptyTip.textContent = this.t('chatNoFriendsYet');
          dmFriends.appendChild(emptyTip);
        } else {
          friends.forEach((f) => {
            const pill = document.createElement('button');
            pill.type = 'button';
            pill.className = 'dm-pill';
            pill.textContent = `${f.clanEmblem || '🛡️'} ${f.username}`;
            pill.setAttribute('aria-pressed', String(this.social.activeDmFriendId === f.id));
            pill.addEventListener('click', () => {
              this.social.activeDmFriendId = f.id;
              this.social.loadHistory('dm', this.save.clanName, f.id);
              this._renderChatDialog();
            });
            dmFriends.appendChild(pill);
          });
        }
      } else {
        dmBar.classList.add('hidden');
      }

      const feed = document.getElementById('chat-feed');
      feed.innerHTML = '';
      const msgs = this.social.getMessagesFor(chan, this.social.activeDmFriendId);
      const me = this.social.getUser();
      const myId = me ? me.id : 'guest';

      if (msgs.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'chat-empty';
        empty.textContent = this.t('chatEmpty');
        feed.appendChild(empty);
      } else {
        msgs.forEach((m) => {
          const card = document.createElement('div');
          const isMine = m.fromId && m.fromId === myId;
          card.className = `chat-msg ${isMine ? 'mine' : ''}`;

          const head = document.createElement('div');
          head.className = 'chat-msg-head';

          const author = document.createElement('span');
          author.className = 'chat-msg-author';

          const emb = document.createElement('span');
          emb.textContent = m.fromEmblem || '🛡️';
          const uname = document.createElement('span');
          uname.textContent = `${m.fromName || this.t('chatGuestLabel')}${m.isPi ? ' π' : ''}`;
          const clan = document.createElement('span');
          clan.className = 'chat-msg-clan';
          clan.textContent = m.fromClan ? `· ${m.fromClan}` : '';

          author.append(emb, uname, clan);

          if (!isMine && m.fromName && m.fromName !== this.t('chatGuestLabel')) {
            if (!friends.some((f) => f.username === m.fromName)) {
              const addBtn = document.createElement('button');
              addBtn.type = 'button';
              addBtn.className = 'chat-add-btn';
              addBtn.textContent = this.t('chatAddFriendTip');
              addBtn.addEventListener('click', async () => {
                try {
                  await this.social.addFriend(m.fromName);
                  this.sound.playUpgrade();
                  this._renderChatDialog();
                } catch {
                  // Ignore if guest or not found
                }
              });
              author.appendChild(addBtn);
            }

            const repBtn = document.createElement('button');
            repBtn.type = 'button';
            repBtn.className = 'chat-add-btn';
            repBtn.title = this.t('arenaReportBtn');
            repBtn.textContent = '🚨';
            repBtn.addEventListener('click', () => {
              this.openReportDialog(m.fromName, m.fromId || null, chan);
            });
            author.appendChild(repBtn);
          }

          const time = document.createElement('span');
          time.className = 'chat-msg-time tabular';
          const dt = new Date(m.ts || Date.now());
          time.textContent = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

          head.append(author, time);

          const body = document.createElement('p');
          body.className = 'chat-msg-body';
          body.textContent = m.text;

          card.append(head, body);
          feed.appendChild(card);
        });
        feed.scrollTop = feed.scrollHeight;
      }
    }

    _formatModerationBanner(mod) {
      if (!mod || mod.canChat !== false) return '';
      if (mod.permanentBan) return `⛔ ${this.t('modStatusBanned')}`;
      if (mod.autoSuspended) return `🚨 ${this.t('modStatusSuspended')}`;
      const min = Math.max(1, Math.ceil(Number(mod.remainingMs || 0) / 60000));
      if (mod.restriction === 'block_24h') {
        const hrs = Math.max(1, Math.ceil(min / 60));
        return `🚫 ${this.t('modStatusBlocked24')} (${hrs}h)`;
      }
      if (mod.restriction === 'mute_15m') {
        return `🔇 ${this.t('modStatusMuted')} (${min} min)`;
      }
      return '';
    }

    _updateChatModerationUI() {
      if (!this.social) return;
      const mod = this.social.moderation;
      const msg = this._formatModerationBanner(mod);
      const banner = document.getElementById('chat-mod-banner');
      if (banner) {
        banner.textContent = msg;
        banner.classList.toggle('hidden', !msg);
      }
      const locked = Boolean(mod && mod.canChat === false);
      const chatInp = document.getElementById('chat-input');
      const chatBtn = document.getElementById('btn-chat-send');
      const arenaInp = document.getElementById('arena-chat-input');
      const arenaBtn = document.getElementById('btn-arena-chat-send');
      if (chatInp) chatInp.disabled = locked;
      if (chatBtn) chatBtn.disabled = locked;
      if (arenaInp) arenaInp.disabled = locked;
      if (arenaBtn) arenaBtn.disabled = locked;
      if (!locked) {
        this._clearArenaChatFeedback();
      }
    }

    _showArenaChatFeedback(msg, kind = 'err') {
      const el = document.getElementById('arena-chat-feedback');
      if (!el) return;
      el.textContent = msg;
      el.className = `shop-feedback ${kind}`;
    }

    _clearArenaChatFeedback() {
      const el = document.getElementById('arena-chat-feedback');
      if (!el) return;
      el.textContent = '';
      el.className = 'shop-feedback hidden';
    }

    _showArenaVoiceToast(msg, isErr = false) {
      const el = document.getElementById('arena-voice-toast');
      if (!el) return;
      if (this._voiceToastTimer) clearTimeout(this._voiceToastTimer);
      el.textContent = msg;
      el.className = `arena-voice-toast ${isErr ? 'is-err' : ''}`;
      this._voiceToastTimer = setTimeout(() => {
        el.classList.add('hidden');
      }, 4200);
    }

    _updateArenaVoiceUI() {
      if (!this.social || !this.social.voice) return;
      const voice = this.social.voice;
      const mod = this.social.moderation;
      const blocked = Boolean(mod && mod.canVoice === false) || voice.state === 'blocked';
      const active = voice.state === 'live' || voice.state === 'connecting';

      if (this.btnArenaVoice) {
        this.btnArenaVoice.classList.toggle('is-active', active && !blocked);
        this.btnArenaVoice.classList.toggle('is-blocked', blocked);
      }
      const pill = document.getElementById('arena-voice-pill');
      if (pill) {
        pill.classList.toggle('live', active && !blocked);
        pill.textContent = blocked
          ? `🚫 ${this.t('arenaVoiceMuted')}`
          : active
            ? `🎙️ ${this.t('arenaVoiceOn')}`
            : `🎙️ ${this.t('arenaVoiceBtn')}`;
      }
    }

    _renderArenaChatFeed() {
      const feed = document.getElementById('arena-chat-feed');
      if (!feed || !this.social) return;
      const msgs = this.social.getMessagesFor('match');
      const me = this.social.getUser();
      const myId = me ? me.id : 'guest';
      feed.innerHTML = '';
      if (msgs.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'chat-empty';
        empty.textContent = this.t('chatEmpty');
        feed.appendChild(empty);
      } else {
        msgs.forEach((m) => {
          const card = document.createElement('div');
          const isMine = m.fromId && m.fromId === myId;
          card.className = `chat-msg ${isMine ? 'mine' : ''}`;
          const head = document.createElement('div');
          head.className = 'chat-msg-head';
          const who = document.createElement('strong');
          who.textContent = `${m.fromEmblem || '🛡️'} @${m.fromName || this.t('chatGuestLabel')}`;
          head.appendChild(who);
          if (!isMine && m.fromName && m.fromName !== this.t('chatGuestLabel')) {
            const rep = document.createElement('button');
            rep.type = 'button';
            rep.className = 'chat-add-btn';
            rep.textContent = '🚨';
            rep.title = this.t('arenaReportBtn');
            rep.addEventListener('click', () => this.openReportDialog(m.fromName, m.fromId || null, 'match'));
            head.appendChild(rep);
          }
          const body = document.createElement('p');
          body.className = 'chat-msg-body';
          body.textContent = m.text;
          card.append(head, body);
          feed.appendChild(card);
        });
        feed.scrollTop = feed.scrollHeight;
      }
      const modBanner = this._formatModerationBanner(this.social.moderation);
      if (modBanner) this._showArenaChatFeedback(modBanner, 'err');
    }

    openReportDialog(targetName = '', targetId = null, channel = 'arena') {
      if (!this.dlgReport) return;
      this._reportTargetId = targetId || null;
      this._reportChannel = channel || 'arena';
      const fallbackOpp = this._friendlyOpponent
        ? this._friendlyOpponent.username
        : (this.mode !== 'home' && this.rival ? this.t(`rivals.${this.rival.id}.name`) : '');
      const inp = document.getElementById('report-target-input');
      const det = document.getElementById('report-details-input');
      const fb = document.getElementById('report-feedback');
      if (inp) inp.value = (targetName || fallbackOpp || '').replace(/^@+/, '');
      if (det) det.value = '';
      if (fb) {
        fb.textContent = '';
        fb.className = 'shop-feedback hidden';
      }
      if (!this.dlgReport.open) this.dlgReport.showModal();
    }

    async _openModerationConsole() {
      const user = this.social ? this.social.getUser() : null;
      if (!user || !user.isAdmin || !this.dlgModeration) return;
      const fb = document.getElementById('mod-admin-feedback');
      if (fb) {
        fb.textContent = '';
        fb.className = 'shop-feedback hidden';
      }
      if (!this.dlgModeration.open) this.dlgModeration.showModal();
      await this._refreshModerationConsole();
    }

    async _refreshModerationConsole() {
      const fb = document.getElementById('mod-admin-feedback');
      try {
        const dash = await this.social.fetchAdminModeration();
        this._renderModerationConsole(dash);
      } catch (err) {
        if (fb) {
          fb.textContent = (err && err.message) || this.t('authErrServer');
          fb.className = 'shop-feedback err';
        }
      }
    }

    async _runAdminModAction(targetUsername, targetId, action) {
      const fb = document.getElementById('mod-admin-feedback');
      try {
        await this.social.adminModerationAction({ targetUsername, targetId, action });
        this.sound.playUpgrade();
        if (fb) {
          fb.textContent = action === 'unblock'
            ? `✅ @${targetUsername} desbloqueado.`
            : `⛔ @${targetUsername} banido do chat e da voz.`;
          fb.className = 'shop-feedback ok';
        }
        await this._refreshModerationConsole();
      } catch (err) {
        if (fb) {
          fb.textContent = (err && err.message) || this.t('authErrServer');
          fb.className = 'shop-feedback err';
        }
      }
    }

    _renderModerationConsole(dash) {
      const records = (dash && dash.records) || [];
      const logs = (dash && dash.logs) || [];
      const recHead = document.getElementById('mod-records-heading');
      const logHead = document.getElementById('mod-logs-heading');
      const recList = document.getElementById('mod-records-list');
      const logList = document.getElementById('mod-logs-list');

      if (recHead) recHead.textContent = this.t('modRecordsHeading', { n: records.length });
      if (logHead) logHead.textContent = this.t('modLogsHeading', { n: logs.length });

      if (recList) {
        recList.innerHTML = '';
        if (records.length === 0) {
          const p = document.createElement('p');
          p.className = 'dialog-intro';
          p.textContent = this.t('modNoRecords');
          recList.appendChild(p);
        } else {
          records.forEach((rec) => {
            const row = document.createElement('div');
            row.className = 'mod-row';
            const meta = document.createElement('div');
            meta.className = 'mod-row-meta';

            const top = document.createElement('strong');
            top.textContent = `@${rec.username}`;
            const pill = document.createElement('span');
            let statusTxt = this.t('modStatusClean');
            let pillCls = 'is-ok';
            if (rec.permanentBan) { statusTxt = this.t('modStatusBanned'); pillCls = 'is-ban'; }
            else if (rec.autoSuspended) { statusTxt = this.t('modStatusSuspended'); pillCls = 'is-ban'; }
            else if (rec.restriction === 'block_24h') { statusTxt = this.t('modStatusBlocked24'); pillCls = 'is-ban'; }
            else if (rec.restriction === 'mute_15m') { statusTxt = this.t('modStatusMuted'); pillCls = 'is-mute'; }
            pill.className = `mod-pill ${pillCls}`;
            pill.textContent = statusTxt;
            top.appendChild(pill);

            const sub = document.createElement('span');
            sub.textContent = `Strikes: ${rec.strikes} · Denúncias: ${rec.reportsCount}`;
            meta.append(top, sub);

            const btns = document.createElement('div');
            btns.className = 'friend-btns';

            const unblockBtn = document.createElement('button');
            unblockBtn.type = 'button';
            unblockBtn.className = 'btn-mini btn-mini-green';
            unblockBtn.textContent = this.t('modUnblockBtn');
            unblockBtn.addEventListener('click', () => this._runAdminModAction(rec.username, rec.userId, 'unblock'));

            const banBtn = document.createElement('button');
            banBtn.type = 'button';
            banBtn.className = 'btn-mini btn-mini-danger';
            banBtn.textContent = this.t('modBanBtn');
            banBtn.addEventListener('click', () => this._runAdminModAction(rec.username, rec.userId, 'ban'));

            btns.append(unblockBtn, banBtn);
            row.append(meta, btns);
            recList.appendChild(row);
          });
        }
      }

      if (logList) {
        logList.innerHTML = '';
        if (logs.length === 0) {
          const p = document.createElement('p');
          p.className = 'dialog-intro';
          p.textContent = this.t('modNoLogs');
          logList.appendChild(p);
        } else {
          logs.forEach((entry) => {
            const row = document.createElement('div');
            row.className = 'mod-row';
            const meta = document.createElement('div');
            meta.className = 'mod-row-meta';
            const dt = new Date(entry.ts || Date.now()).toLocaleString();
            const top = document.createElement('strong');
            top.textContent = `@${entry.username} · ${entry.action} (Strike ${entry.strike || 0})`;
            const sub = document.createElement('span');
            sub.textContent = `[${dt}] [${entry.channel}] ${entry.reason || ''} — "${entry.snippet || ''}"`;
            meta.append(top, sub);
            row.appendChild(meta);
            logList.appendChild(row);
          });
        }
      }
    }

    // ========== AMIGOS & DUELOS ==========
    _showFriendsFeedback(msg, kind = 'info') {
      const el = document.getElementById('friends-feedback');
      if (!el) return;
      el.textContent = msg;
      el.className = `shop-feedback ${kind}`;
    }

    _clearFriendsFeedback() {
      const el = document.getElementById('friends-feedback');
      if (!el) return;
      el.textContent = '';
      el.className = 'shop-feedback hidden';
    }

    _renderFriendsDialog() {
      if (!this.social) return;
      const exclusive = Boolean(this.pi && this.pi.isPiExclusiveAuth());
      const me = this.social.getUser();
      const gated = exclusive && (!me || !me.isPi || me.demo);
      const gateEl = document.getElementById('friends-pi-gate');
      const codeBoxEl = document.getElementById('friends-code-box');
      const searchFormEl = document.getElementById('friends-search-form');
      const reqSec = document.getElementById('friends-requests-section');
      const listSec = document.getElementById('friends-list-section');
      const sugSec = document.getElementById('friends-suggested-section');
      if (gateEl) gateEl.classList.toggle('hidden', !gated);
      if (codeBoxEl) codeBoxEl.classList.toggle('hidden', gated);
      if (searchFormEl) searchFormEl.classList.toggle('hidden', gated);
      if (listSec) listSec.classList.toggle('hidden', gated);
      if (sugSec) sugSec.classList.toggle('hidden', gated);
      if (gated) {
        if (reqSec) reqSec.classList.add('hidden');
        return;
      }

      document.getElementById('friends-my-code').textContent = this.social.getFriendCode();
      const st = this.social.friendsState;
      const incoming = st.incomingRequests || [];
      const friends = st.friends || [];
      const suggested = st.suggested || [];

      const reqList = document.getElementById('friends-requests-list');
      document.getElementById('lbl-friends-requests').textContent = this.t('friendsRequestsTitle', { n: incoming.length });
      reqSec.classList.toggle('hidden', incoming.length === 0);
      reqList.innerHTML = '';
      incoming.forEach((req) => {
        const u = req.user;
        const row = this._buildFriendRow(u, [
          {
            label: this.t('friendsAccept'),
            cls: 'btn-mini btn-mini-green',
            onClick: async () => {
              await this.social.respondFriendRequest(req.requestId, 'accept');
              this.sound.playUpgrade();
              this._renderFriendsDialog();
            }
          },
          {
            label: this.t('friendsReject'),
            cls: 'btn-mini btn-mini-danger',
            onClick: async () => {
              await this.social.respondFriendRequest(req.requestId, 'reject');
              this._renderFriendsDialog();
            }
          }
        ]);
        reqList.appendChild(row);
      });

      document.getElementById('lbl-friends-list').textContent = this.t('friendsListTitle', { n: friends.length });
      const fList = document.getElementById('friends-list');
      fList.innerHTML = '';
      if (friends.length === 0) {
        const p = document.createElement('p');
        p.className = 'dialog-intro';
        p.textContent = this.t('friendsEmpty');
        fList.appendChild(p);
      } else {
        friends.forEach((f) => {
          const row = this._buildFriendRow(f, [
            {
              label: this.t('friendsChat'),
              cls: 'btn-mini',
              onClick: () => {
                this.dlgFriends.close();
                this.social.chatOpen = true;
                this.social.activeChatChannel = 'dm';
                this.social.activeDmFriendId = f.id;
                this.social.loadHistory('dm', this.save.clanName, f.id);
                this._renderChatDialog();
                this.dlgChat.showModal();
              }
            },
            {
              label: `⚔️ ${(f.online && !f.isBot) ? this.t('pvpChallengeBtn') : this.t('friendsChallenge')}`,
              cls: 'btn-mini btn-mini-battle',
              onClick: () => {
                this.dlgFriends.close();
                if (f.online && !f.isBot && this.social && this.social._hasServerSession()) {
                  this.inviteFriendPvp(f);
                } else {
                  this.startFriendlyBattle(f);
                }
              }
            },
            {
              label: '✕',
              cls: 'btn-mini btn-mini-danger',
              ariaLabel: this.t('friendsRemove'),
              onClick: async () => {
                await this.social.removeFriend(f.id);
                this._renderFriendsDialog();
              }
            }
          ]);
          fList.appendChild(row);
        });
      }

      document.getElementById('lbl-friends-suggested').textContent = this.t('friendsSuggestedTitle');
      const sList = document.getElementById('friends-suggested-list');
      sList.innerHTML = '';
      suggested.forEach((u) => {
        const row = this._buildFriendRow(u, [
          {
            label: `+ ${this.t('friendsAddBtn')}`,
            cls: 'btn-mini btn-mini-green',
            onClick: async () => {
              try {
                const res = await this.social.addFriend(u.friendCode || u.username);
                this.sound.playUpgrade();
                this._showFriendsFeedback(
                  res && res.status === 'accepted'
                    ? this.t('friendsAcceptedToast', { name: `@${u.username}` })
                    : this.t('friendsAddedToast', { name: `@${u.username}` }),
                  'ok'
                );
                this._renderFriendsDialog();
              } catch (err) {
                this._showFriendsFeedback(err.message, 'err');
              }
            }
          }
        ]);
        sList.appendChild(row);
      });
    }

    _buildFriendRow(user, actions) {
      const row = document.createElement('div');
      row.className = 'friend-row';

      const meta = document.createElement('div');
      meta.className = 'friend-meta';

      const avatar = document.createElement('span');
      avatar.className = 'friend-avatar';
      avatar.textContent = user.clanEmblem || '🛡️';

      const info = document.createElement('div');
      info.className = 'friend-info';

      const title = document.createElement('strong');
      title.textContent = `@${user.username}${user.isPi ? ' π' : ''}`;

      const sub = document.createElement('span');
      const statusSpan = document.createElement('span');
      statusSpan.className = user.online ? 'status-dot-on' : 'status-dot-off';
      statusSpan.textContent = user.online ? `● ${this.t('friendsOnline')}` : `○ ${this.t('friendsOffline')}`;
      const clanTxt = document.createTextNode(` · ${user.clanName || ''} · `);
      const codeSpan = document.createElement('span');
      codeSpan.className = 'friend-code-tag tabular';
      codeSpan.textContent = user.friendCode || '';
      sub.style.display = 'flex';
      sub.style.gap = '0.25rem';
      sub.style.flexWrap = 'wrap';
      sub.append(statusSpan, clanTxt, codeSpan);

      info.append(title, sub);
      meta.append(avatar, info);

      const btns = document.createElement('div');
      btns.className = 'friend-btns';
      actions.forEach((a) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = a.cls;
        b.textContent = a.label;
        if (a.ariaLabel) b.setAttribute('aria-label', a.ariaLabel);
        b.addEventListener('click', a.onClick);
        btns.appendChild(b);
      });

      row.append(meta, btns);
      return row;
    }

    startFriendlyBattle(friend) {
      this.pvpMatch = null;
      this._friendlyOpponent = friend;
      const deck = Array.isArray(friend.deck) && friend.deck.length >= 4
        ? friend.deck
        : ['guerreiro', 'arqueira', 'cavaleiro', 'mago', 'bolafogo', 'gigante'];
      const customRival = {
        id: friend.id,
        name: `${friend.username} (${friend.clanName || this.t('friendlyTag')})`,
        emblem: friend.clanEmblem || '⚔️',
        theme: 'swamp',
        banner: '#a82c2c',
        rewardGold: 110,
        rewardLoss: 35,
        elixirMult: 0.96,
        towerMult: 1.0,
        unitLevel: 2,
        deck,
        isFriendly: true
      };
      this.startBattle(null, customRival);
    }

    // ========== RANKING GLOBAL, MISSÕES DIÁRIAS & BAÚS ==========
    _leagueForTrophies(t) {
      const n = Number(t || 0);
      if (n >= 3000) return this.t('leagues.lenda');
      if (n >= 1800) return this.t('leagues.diamante');
      if (n >= 1000) return this.t('leagues.ouro');
      if (n >= 400) return this.t('leagues.prata');
      return this.t('leagues.bronze');
    }

    async _renderRankingDialog() {
      const selfCard = document.getElementById('ranking-self-card');
      const listEl = document.getElementById('ranking-list');
      if (!selfCard || !listEl) return;

      const me = this.social ? this.social.getUser() : null;
      const myTrophies = Math.max(this.save.trophies || 0, (me && me.trophies) || 0);
      const myWins = Math.max(this.save.wins || 0, (me && me.wins) || 0);
      const myCrowns = Object.values(this.save.rivalCrowns || {}).reduce((a, b) => a + b, 0);
      const league = this._leagueForTrophies(myTrophies);

      selfCard.innerHTML = `
        <div>
          <strong>${this.save.clanEmblem} ${this.save.clanName}${me ? ` (@${me.username})` : ''}</strong>
          <div style="font-size:0.74rem;color:#cbd5e1">${this.t('rankingLeague', { league })} · ${this.t('rankingWinsLabel', { w: myWins, c: myCrowns })}</div>
        </div>
        <div class="tabular" style="font-size:1.05rem;font-weight:900;color:#facc15">🏆 ${myTrophies}</div>
      `;

      let rows = [];
      let selfRankRow = null;
      try {
        if (this.social && this.social.hasServer()) {
          const data = await this.social.fetchRanking();
          if (data && Array.isArray(data.leaderboard)) {
            rows = data.leaderboard;
            selfRankRow = data.self;
          }
        }
      } catch {
        // Use local fallback leaderboard
      }

      if (rows.length === 0) {
        rows = [
          { rank: 1, id: 'npc_mestrepi', username: 'MestrePi', clanName: 'Guardiões Pi', clanEmblem: '👑', trophies: 1450, crowns: 9, wins: 42, isPi: true },
          { rank: 2, id: 'npc_valquiria', username: 'Valquiria_BR', clanName: 'Escudo Solar', clanEmblem: '⚔️', trophies: 980, crowns: 7, wins: 29 },
          { rank: 3, id: 'npc_reiarthur', username: 'ReiArthur', clanName: 'Távola Real', clanEmblem: '🦁', trophies: 720, crowns: 5, wins: 19 },
          { rank: 'self', id: me ? me.id : 'local', username: me ? me.username : this.save.clanName, clanName: this.save.clanName, clanEmblem: this.save.clanEmblem, trophies: myTrophies, crowns: myCrowns, wins: myWins }
        ].sort((a, b) => b.trophies - a.trophies || b.crowns - a.crowns)
          .map((r, i) => ({ ...r, rank: i + 1 }));
      }

      if (selfRankRow) {
        selfCard.querySelector('strong').textContent = `${this.save.clanEmblem} ${this.save.clanName} (${this.t('rankingYourRank', { rank: selfRankRow.rank })})`;
      }

      listEl.innerHTML = '';
      rows.forEach((r) => {
        const isSelf = (me && r.id === me.id) || r.id === 'local';
        const div = document.createElement('div');
        div.className = `rank-row ${isSelf ? 'is-self' : ''}`;
        const numCls = r.rank <= 3 ? `rank-num rank-${r.rank}` : 'rank-num';
        div.innerHTML = `
          <span class="${numCls} tabular">${r.rank}</span>
          <div class="rank-main">
            <strong>${r.clanEmblem || '🛡️'} @${r.username}${r.isPi ? ' π' : ''}</strong>
            <small>${r.clanName || ''} · ${this.t('rankingWinsLabel', { w: r.wins || 0, c: r.crowns || 0 })}</small>
          </div>
          <div class="rank-score tabular">🏆 ${r.trophies || 0}</div>
        `;
        listEl.appendChild(div);
      });
    }

    _ensureTodayMissions() {
      const today = todayDateKey();
      if (!this.save.missions || this.save.missions.date !== today) {
        this.save.missions = defaultMissionsState();
        persistSave(this.save);
      }
    }

    _bumpMission(id, amount = 1) {
      this._ensureTodayMissions();
      const def = MISSION_TARGETS.find((m) => m.id === id);
      if (!def) return;
      const cur = Number(this.save.missions.progress[id] || 0);
      this.save.missions.progress[id] = Math.min(def.target, cur + Number(amount || 1));
      this._updateMissionBadges();
    }

    _grantChest(tier) {
      if (!Array.isArray(this.save.chests)) this.save.chests = [];
      if (this.save.chests.length >= 4) return false;
      this.save.chests.push({ id: `chest-${Date.now()}-${Math.floor(Math.random() * 999)}`, tier });
      this._updateMissionBadges();
      return true;
    }

    _showMissionsFeedback(msg, kind = 'ok') {
      const el = document.getElementById('missions-feedback');
      if (!el) return;
      el.textContent = msg;
      el.className = `shop-feedback ${kind}`;
    }

    _renderMissionsDialog() {
      this._ensureTodayMissions();
      const goldEl = document.getElementById('missions-gold');
      if (goldEl) goldEl.textContent = String(this.save.gold);
      const chests = Array.isArray(this.save.chests) ? this.save.chests : [];
      const chestsHead = document.getElementById('lbl-chests-section');
      if (chestsHead) chestsHead.textContent = this.t('chestsSectionTitle', { n: chests.length });
      const missHead = document.getElementById('lbl-daily-missions');
      if (missHead) missHead.textContent = this.t('missionsSectionTitle');

      const chestsGrid = document.getElementById('chests-grid');
      if (chestsGrid) {
        chestsGrid.innerHTML = '';
        if (chests.length === 0) {
          const p = document.createElement('p');
          p.className = 'dialog-intro';
          p.style.gridColumn = '1 / -1';
          p.textContent = this.t('chestEmptySlot');
          chestsGrid.appendChild(p);
        } else {
          const tierConfig = {
            madeira: { icon: '📦', labelKey: 'chestTierMadeira', gold: 90, upgrades: 0 },
            prata: { icon: '🪙', labelKey: 'chestTierPrata', gold: 180, upgrades: 1 },
            ouro: { icon: '🧰', labelKey: 'chestTierOuro', gold: 360, upgrades: 1 },
            lendario: { icon: '💎', labelKey: 'chestTierLendario', gold: 750, upgrades: 2 }
          };
          chests.forEach((c) => {
            const cfg = tierConfig[c.tier] || tierConfig.madeira;
            const div = document.createElement('div');
            div.className = `chest-card tier-${c.tier}`;
            div.innerHTML = `
              <div class="chest-info">
                <strong>${cfg.icon} ${this.t(cfg.labelKey)}</strong>
                <span>+${cfg.gold} 🪙${cfg.upgrades > 0 ? ` · +${cfg.upgrades} Carta` : ''}</span>
              </div>
              <button type="button" class="btn-mini btn-mini-green">${this.t('chestOpenBtn')}</button>
            `;
            div.querySelector('button').addEventListener('click', () => {
              this.save.chests = this.save.chests.filter((x) => x.id !== c.id);
              this.save.gold += cfg.gold;
              const notes = [];
              for (let k = 0; k < cfg.upgrades; k++) {
                const upList = ALL_CARD_IDS.filter((cid) => (this.save.levels[cid] || 1) < MAX_CARD_LEVEL);
                if (upList.length) {
                  const pick = upList[Math.floor(Math.random() * upList.length)];
                  this.save.levels[pick] = (this.save.levels[pick] || 1) + 1;
                  notes.push(`${this.t(`cards.${pick}.name`)} → Nv.${this.save.levels[pick]}`);
                }
              }
              persistSave(this.save);
              this.sound.playUpgrade();
              this._showMissionsFeedback(this.t('chestOpenedMsg', {
                tier: this.t(cfg.labelKey),
                gold: cfg.gold,
                cardNote: notes.length ? ` (${notes.join(', ')})` : ''
              }), 'ok');
              this._renderMissionsDialog();
              this._renderHome();
            });
            chestsGrid.appendChild(div);
          });
        }
      }

      const listEl = document.getElementById('missions-list');
      if (listEl) {
        listEl.innerHTML = '';
        MISSION_TARGETS.forEach((m) => {
          const prog = Math.min(m.target, Number(this.save.missions.progress[m.id] || 0));
          const done = prog >= m.target;
          const claimed = Boolean(this.save.missions.claimed[m.id]);
          const pct = Math.round((prog / m.target) * 100);
          const row = document.createElement('div');
          row.className = 'mission-row';
          row.innerHTML = `
            <div class="mission-meta">
              <strong>${this.t(`missionsList.${m.id}`, { p: prog, t: m.target })}</strong>
              <span>+${m.gold} 🪙${m.chest ? ` · +1 ${this.t(m.chest === 'ouro' ? 'chestTierOuro' : 'chestTierPrata')}` : ''}</span>
              <div class="mission-prog-bar"><div class="mission-prog-fill" style="width:${pct}%"></div></div>
            </div>
            <button type="button" class="btn-mini ${done && !claimed ? 'btn-mini-green' : ''}" ${done && !claimed ? '' : 'disabled'}>
              ${claimed ? this.t('missionClaimedBtn') : this.t('missionClaimBtn')}
            </button>
          `;
          row.querySelector('button').addEventListener('click', () => {
            if (!done || claimed) return;
            this.save.missions.claimed[m.id] = true;
            this.save.gold += m.gold;
            let chestAdded = false;
            if (m.chest) chestAdded = this._grantChest(m.chest);
            persistSave(this.save);
            this.sound.playUpgrade();
            this._showMissionsFeedback(this.t('missionClaimedMsg', {
              gold: m.gold,
              chestNote: chestAdded ? ` + 1 Baú` : ''
            }), 'ok');
            this._renderMissionsDialog();
            this._renderHome();
          });
          listEl.appendChild(row);
        });
      }
    }

    // ========== DUELO PVP ONLINE EM TEMPO REAL ==========
    async startPvpMatchmaking() {
      this.sound.unlock();
      this.sound.playSelect();
      if (!this.social || !this.social._hasServerSession()) {
        this._clearAuthFeedback();
        this._renderAuthDialog();
        if (this.dlgAuth && !this.dlgAuth.open) this.dlgAuth.showModal();
        this._showAuthFeedback(this.t('pvpNeedLogin'), 'info');
        return;
      }
      const statusEl = document.getElementById('pvp-wait-status');
      const botBtn = document.getElementById('btn-pvp-bot-fallback');
      if (statusEl) statusEl.textContent = this.t('pvpSearching');
      if (botBtn) botBtn.classList.add('hidden');
      if (this.dlgPvpWait && !this.dlgPvpWait.open) this.dlgPvpWait.showModal();

      clearTimeout(this._pvpFallbackTimer);
      this._pvpFallbackTimer = setTimeout(() => {
        if (botBtn && this.dlgPvpWait && this.dlgPvpWait.open) botBtn.classList.remove('hidden');
      }, 8000);

      try {
        const res = await this.social.joinPvpQueue(this.save.activeDeck);
        if (res && res.matched && res.duel) {
          this._onPvpDuelStart(res.duel);
        }
      } catch (err) {
        this._cancelPvpQueue();
        this._clearAuthFeedback();
        this._renderAuthDialog();
        if (this.dlgAuth && !this.dlgAuth.open) this.dlgAuth.showModal();
        this._showAuthFeedback(err.message || this.t('pvpNeedLogin'), 'err');
      }
    }

    async inviteFriendPvp(friend) {
      this.sound.unlock();
      this.sound.playSelect();
      const statusEl = document.getElementById('pvp-wait-status');
      const botBtn = document.getElementById('btn-pvp-bot-fallback');
      if (statusEl) statusEl.textContent = this.t('pvpWaitingFriend', { name: `@${friend.username}` });
      if (botBtn) botBtn.classList.add('hidden');
      if (this.dlgPvpWait && !this.dlgPvpWait.open) this.dlgPvpWait.showModal();

      try {
        const res = await this.social.sendDuelInvite(friend.id, this.save.activeDeck);
        if (res && res.isBot) {
          clearTimeout(this._pvpFallbackTimer);
          if (this.dlgPvpWait && this.dlgPvpWait.open) this.dlgPvpWait.close();
          this.startFriendlyBattle(friend);
        }
      } catch (err) {
        this._cancelPvpQueue();
        this.startFriendlyBattle(friend);
      }
    }

    _cancelPvpQueue() {
      clearTimeout(this._pvpFallbackTimer);
      if (this.dlgPvpWait && this.dlgPvpWait.open) this.dlgPvpWait.close();
      if (this.social) this.social.leavePvpQueue();
    }

    _onPvpInviteReceived(payload) {
      if (!payload || !payload.duelId || this.mode === 'battle') return;
      this._pendingPvpInvite = payload;
      const from = payload.from || {};
      const txtEl = document.getElementById('pvp-invite-text');
      if (txtEl) {
        txtEl.textContent = this.t('pvpInviteText', { name: from.username || 'Jogador', clan: from.clanName || '' });
      }
      if (this.dlgPvpInvite && !this.dlgPvpInvite.open) this.dlgPvpInvite.showModal();
    }

    _onPvpInviteDeclined(payload) {
      this._cancelPvpQueue();
      const by = (payload && payload.by) || 'Jogador';
      this.sound.playSelect();
      if (typeof window.alert === 'function' && this.mode === 'home') {
        this._showFriendsFeedback(this.t('pvpDeclined', { name: `@${by}` }), 'err');
      }
    }

    _onPvpDuelStart(duel) {
      if (!duel || !duel.duelId) return;
      if (this.pvpMatch && this.pvpMatch.duelId === duel.duelId && this.mode === 'battle') return;
      clearTimeout(this._pvpFallbackTimer);
      if (this.dlgPvpWait && this.dlgPvpWait.open) this.dlgPvpWait.close();
      if (this.dlgPvpInvite && this.dlgPvpInvite.open) this.dlgPvpInvite.close();
      if (this.dlgFriends && this.dlgFriends.open) this.dlgFriends.close();
      if (this.dlgResult && this.dlgResult.open) this.dlgResult.close();

      this._friendlyOpponent = null;
      this.pvpMatch = {
        duelId: duel.duelId,
        opponent: duel.opponent || { id: 'pvp', username: 'Oponente', clanName: 'Arena', clanEmblem: '⚔️' },
        matchRoom: duel.matchRoom || `duel_${duel.duelId}`,
        seq: 0,
        settled: false
      };
      this._lastWasPvp = true;
      const opp = this.pvpMatch.opponent;
      const customRival = {
        id: opp.id || 'pvp',
        name: `@${opp.username}`,
        emblem: opp.clanEmblem || '⚔️',
        theme: 'obsidian',
        banner: '#b91c1c',
        rewardGold: 180,
        rewardLoss: 50,
        elixirMult: 1.0,
        towerMult: 1.0,
        unitLevel: 1,
        deck: opp.deck || DEFAULT_ACTIVE_DECK,
        isPvp: true
      };
      this.startBattle(null, customRival);
      this._showBanner(this.t('pvpBannerStart', { name: `@${opp.username}` }), 1.8);
    }

    _onPvpDuelAction(pkt) {
      if (!this.pvpMatch || !pkt || pkt.duelId !== this.pvpMatch.duelId || this.mode !== 'battle') return;
      if (pkt.type === 'cast' && pkt.cardId && CARD_DEFS[pkt.cardId]) {
        const def = CARD_DEFS[pkt.cardId];
        const mx = Math.max(0.8, Math.min(WORLD_W - 0.8, WORLD_W - Number(pkt.wx || 9)));
        const my = Math.max(1.1, Math.min(WORLD_H - 1.1, 31.2 - Number(pkt.wy || 20)));
        this._castCard(def, mx, my, 'enemy', Number(pkt.lvl || 1), Number(pkt.stars || 0));
      }
    }

    _onPvpDuelFinish(pkt) {
      if (!this.pvpMatch || !pkt || pkt.duelId !== this.pvpMatch.duelId || this.mode === 'ended') return;
      if (pkt.forfeitBy) {
        this.playerCrowns = 3;
        this._showBanner(this.t('pvpOpponentForfeit'), 1.8);
        this._finishBattle();
      }
    }

    // ========== PI NETWORK & LOJA DO CLÃ ==========
    _showShopFeedback(msg, kind = 'info') {
      const el = document.getElementById('shop-feedback');
      if (!el) return;
      el.textContent = msg;
      el.className = `shop-feedback ${kind}`;
    }

    _clearShopFeedback() {
      const el = document.getElementById('shop-feedback');
      if (!el) return;
      el.textContent = '';
      el.className = 'shop-feedback hidden';
    }

    async connectPiAccount(fromShop) {
      if (!this.pi) return;
      this.sound.unlock();
      this.sound.playSelect();
      const authBtn = document.getElementById('btn-shop-auth');
      if (authBtn) authBtn.disabled = true;
      try {
        const result = await this.pi.authenticate((recoveredOrder) => {
          const item = (window.SHOP_CATALOG || []).find((it) => it.id === recoveredOrder.itemId);
          if (item && recoveredOrder.paymentId && !this.save.processedPaymentIds.includes(recoveredOrder.paymentId)) {
            this._applyItemRewards(item, {
              paymentId: recoveredOrder.paymentId,
              txid: recoveredOrder.txid || '',
              amountPi: item.pricePi,
              mode: this.pi.sandbox ? 'sandbox' : 'mainnet',
              date: new Date().toLocaleDateString()
            });
            const itemName = this.t(`shopItems.${item.id}.name`);
            this._showShopFeedback(this.t('shopRecovered', { name: itemName }), 'ok');
          }
        });
        this.save.piUser = result.user;
        persistSave(this.save);
        if (this.social) {
          const totalCrowns = Object.values(this.save.rivalCrowns).reduce((a, b) => a + b, 0);
          await this.social.linkPiUser(result, this.save.clanName, this.save.clanEmblem, totalCrowns);
        }
        await this._syncPiOrders();
        this._renderHome();
        if (this.dlgAuth && this.dlgAuth.open) {
          this._renderAuthDialog();
          this._showAuthFeedback(this.t('shopPiConnected', { user: result.user.username }), 'ok');
        }
        if (this.dlgChat && this.dlgChat.open) {
          this._renderChatDialog();
          this._clearChatFeedback();
        }
        if (this.dlgFriends && this.dlgFriends.open) {
          this._renderFriendsDialog();
          this._clearFriendsFeedback();
        }
        if (this.dlgShop && this.dlgShop.open) {
          this._renderShopDialog();
          if (result.mode === 'demo') {
            this._showShopFeedback(this.t('shopDemoConnected'), 'info');
          } else {
            this._showShopFeedback(this.t('shopPiConnected', { user: result.user.username }), 'ok');
          }
        } else if (fromShop) {
          this._renderShopDialog();
          this.dlgShop.showModal();
        }
      } catch (err) {
        if (this.dlgAuth && this.dlgAuth.open) {
          this._showAuthFeedback(err.message || this.t('shopPiError'), 'err');
        } else if (this.dlgChat && this.dlgChat.open) {
          this._showChatFeedback(err.message || this.t('shopPiError'), 'err');
        } else if (this.dlgFriends && this.dlgFriends.open) {
          this._showFriendsFeedback(err.message || this.t('shopPiError'), 'err');
        } else if (fromShop || (this.dlgShop && this.dlgShop.open)) {
          this._renderShopDialog();
          if (this.dlgShop && !this.dlgShop.open) this.dlgShop.showModal();
          this._showShopFeedback(err.message || this.t('shopPiError'), 'err');
        } else {
          this._renderAuthDialog();
          if (this.dlgAuth && !this.dlgAuth.open) this.dlgAuth.showModal();
          this._showAuthFeedback(err.message || this.t('shopPiError'), 'err');
        }
      } finally {
        if (authBtn) authBtn.disabled = false;
      }
    }

    async _syncPiOrders() {
      if (!this.pi) return;
      const orders = await this.pi.fetchOrders();
      let changed = false;
      orders.forEach((order) => {
        if (!order || !order.paymentId || this.save.processedPaymentIds.includes(order.paymentId)) return;
        const item = (window.SHOP_CATALOG || []).find((it) => it.id === order.itemId);
        if (!item) return;
        this._applyItemRewards(item, {
          paymentId: order.paymentId,
          txid: order.txid || '',
          amountPi: order.amountPi || item.pricePi,
          mode: order.sandbox ? 'sandbox' : 'mainnet',
          date: order.completedAt ? new Date(order.completedAt).toLocaleDateString() : new Date().toLocaleDateString()
        }, true);
        changed = true;
      });
      if (changed) {
        persistSave(this.save);
        this._renderHome();
      }
    }

    _renderShopDialog() {
      const catalog = window.SHOP_CATALOG || [];
      document.getElementById('shop-gold').textContent = String(this.save.gold);

      const statusEl = document.getElementById('shop-pi-status');
      const subEl = document.getElementById('shop-pi-sub');
      const authBtn = document.getElementById('btn-shop-auth');
      const piUser = (this.pi && this.pi.user) || this.save.piUser;
      const modeText = this.pi ? this.pi.getModeLabel(this.i18n) : this.t('modeStaticDemo');

      if (piUser && piUser.username) {
        statusEl.textContent = `@${piUser.username} · ${modeText}`;
        subEl.textContent = piUser.demo ? this.t('shopDemoSub') : this.t('shopLiveSub');
        authBtn.textContent = this.t('switchBtn');
      } else {
        statusEl.textContent = modeText;
        const livePiReady = this.pi && this.pi.sdkAvailable && this.pi.isPiContext() && this.pi.hasBackend();
        subEl.textContent = livePiReady
          ? this.t('shopConnectPrompt')
          : (this.pi && !this.pi.allowDemoFallback ? this.t('shopMainnetRequired') : this.t('shopDemoPrompt'));
        authBtn.textContent = this.t('connectBtn');
      }

      const boostBar = document.getElementById('shop-boost-bar');
      if (this.save.goldBoostPct > 0 || this.save.vipFrame) {
        const parts = [];
        if (this.save.goldBoostPct > 0) parts.push(this.t('shopBoostGold', { pct: this.save.goldBoostPct }));
        if (this.save.vipFrame) parts.push(this.t('shopVipFrame'));
        boostBar.textContent = `${this.t('shopBonusPrefix')} ${parts.join(' · ')}`;
        boostBar.classList.remove('hidden');
      } else {
        boostBar.classList.add('hidden');
      }

      const grid = document.getElementById('shop-grid');
      grid.innerHTML = '';
      catalog.forEach((item) => {
        const owned = item.oneTime && this.save.ownedItems.includes(item.id);
        const card = document.createElement('div');
        card.className = `shop-card ${item.category === 'vip' || item.category === 'bundle' ? 'is-vip' : ''}`;
        const iName = this.t(`shopItems.${item.id}.name`);
        const iBadge = item.badge ? this.t(`shopItems.${item.id}.badge`) : '';
        const iDesc = this.t(`shopItems.${item.id}.desc`);
        const goldBtnHtml = item.priceGold > 0
          ? `<button type="button" class="btn-buy-gold" ${this.save.gold >= item.priceGold && !this._shopBusy ? '' : 'disabled'}>${this.t('orGoldBtn', { gold: item.priceGold })}</button>`
          : '';
        card.innerHTML = `
          ${iBadge ? `<span class="shop-badge">${iBadge}</span>` : ''}
          <div class="shop-card-top">
            <span class="shop-icon" aria-hidden="true">${item.icon}</span>
            <strong>${iName}</strong>
          </div>
          <p class="shop-desc">${iDesc}</p>
          <div class="shop-actions">
            <button type="button" class="btn-buy-pi" ${owned || this._shopBusy ? 'disabled' : ''}>
              ${owned ? this.t('ownedCheck') : this.t('buyPiBtn', { price: item.pricePi.toFixed(1) })}
            </button>
            ${goldBtnHtml}
          </div>
        `;
        const piBtn = card.querySelector('.btn-buy-pi');
        if (piBtn && !owned) {
          piBtn.addEventListener('click', () => this._buyWithPi(item));
        }
        const goldBtn = card.querySelector('.btn-buy-gold');
        if (goldBtn) {
          goldBtn.addEventListener('click', () => this._buyWithGold(item));
        }
        if (window.GdcNativeAddons && typeof window.GdcNativeAddons.enhanceShopCard === 'function') {
          window.GdcNativeAddons.enhanceShopCard(this, item, card, owned);
        }
        grid.appendChild(card);
      });
      if (window.GdcNativeAddons && typeof window.GdcNativeAddons.onShopRendered === 'function') {
        window.GdcNativeAddons.onShopRendered(this);
      }

      const history = this.save.purchaseHistory || [];
      const sumEl = document.getElementById('shop-history-summary');
      if (sumEl) {
        sumEl.innerHTML = this.t('historySummary', { count: `<span id="shop-history-count">${history.length}</span>` });
      }
      const list = document.getElementById('shop-history-list');
      list.innerHTML = '';
      if (history.length === 0) {
        list.innerHTML = `<span>${this.t('historyEmpty')}</span>`;
      } else {
        history.slice(0, 10).forEach((h) => {
          const row = document.createElement('div');
          row.className = 'history-row';
          const tag = h.mode === 'demo' ? ' (demo)' : h.mode === 'sandbox' ? ' (testnet)' : h.mode === 'gold' ? ' (gold)' : '';
          const hName = h.itemId ? this.t(`shopItems.${h.itemId}.name`) : h.name;
          row.innerHTML = `<span><strong>${hName}</strong>${tag}</span><span class="tabular">${h.priceLabel} · ${h.date}</span>`;
          list.appendChild(row);
        });
      }
    }

    grantExternalOrder(itemId, receipt = {}) {
      const catalog = window.SHOP_CATALOG || [];
      const item = catalog.find((it) => it.id === itemId);
      if (!item) return { applied: false, notes: '' };
      if (receipt.paymentId && this.save.processedPaymentIds.includes(receipt.paymentId)) {
        return { applied: false, alreadyProcessed: true, notes: '' };
      }
      const notes = this._applyItemRewards(item, receipt);
      if (this.sound && typeof this.sound.playUpgrade === 'function') {
        this.sound.playUpgrade();
      }
      this._renderHome();
      if (this.dlgShop && this.dlgShop.open) this._renderShopDialog();
      if (this.dlgClan && this.dlgClan.open && typeof this._renderClanDialog === 'function') {
        this._renderClanDialog();
      }
      return { applied: true, item, notes };
    }

    async _buyWithPi(item) {
      if (this._shopBusy || !this.pi) return;
      if (item.oneTime && this.save.ownedItems.includes(item.id)) return;
      this.sound.unlock();
      this._shopBusy = true;
      const iName = this.t(`shopItems.${item.id}.name`);
      this._showShopFeedback(this.t('shopProcessing', { name: iName }), 'info');
      this._renderShopDialog();

      try {
        const res = await this.pi.purchaseWithPi(item, { clanName: this.save.clanName });
        if (res.status === 'cancelled') {
          this._showShopFeedback(this.t('shopCancelled'), 'info');
        } else if (res.status === 'completed' || res.status === 'demo_completed') {
          const bonusMsg = this._applyItemRewards(item, {
            paymentId: res.paymentId,
            txid: res.txid,
            amountPi: item.pricePi,
            mode: res.mode,
            date: new Date().toLocaleDateString()
          });
          this.sound.playUpgrade();
          const suffix = res.mode === 'demo' ? this.t('shopDemoNote') : '';
          this._showShopFeedback(`${this.t('shopUnlocked', { name: iName, notes: bonusMsg })}${suffix}`, 'ok');
        }
      } catch (err) {
        this._showShopFeedback(err.message || this.t('shopPiError'), 'err');
      } finally {
        this._shopBusy = false;
        this._renderShopDialog();
        this._renderHome();
      }
    }

    _buyWithGold(item) {
      if (this._shopBusy || !item.priceGold || this.save.gold < item.priceGold) return;
      this.sound.unlock();
      this.save.gold -= item.priceGold;
      const bonusMsg = this._applyItemRewards(item, {
        paymentId: `gold-${Date.now()}`,
        txid: 'ouro-do-jogo',
        amountPi: 0,
        priceLabel: `🪙 ${item.priceGold}`,
        mode: 'gold',
        date: new Date().toLocaleDateString()
      });
      this.sound.playUpgrade();
      const iName = this.t(`shopItems.${item.id}.name`);
      this._showShopFeedback(this.t('shopOpened', { name: iName, notes: bonusMsg }), 'ok');
      this._renderShopDialog();
      this._renderHome();
    }

    _applyItemRewards(item, receipt, skipPersist = false) {
      if (receipt && receipt.paymentId && this.save.processedPaymentIds.includes(receipt.paymentId)) {
        return '';
      }
      const notes = [];
      if (item.gold) {
        this.save.gold += item.gold;
        notes.push(`+${item.gold}`);
      }
      if (item.upgradeRandomCard) {
        const upgradable = ALL_CARD_IDS.filter((id) => (this.save.levels[id] || 1) < MAX_CARD_LEVEL);
        if (upgradable.length > 0) {
          const chosen = upgradable[Math.floor(Math.random() * upgradable.length)];
          this.save.levels[chosen] = (this.save.levels[chosen] || 1) + 1;
          notes.push(`${this.t(`cards.${chosen}.name`)} → Nv.${this.save.levels[chosen]}`);
        } else {
          this.save.gold += 350;
          notes.push('+350');
        }
      }
      if (item.emblemUnlock && !this.save.unlockedEmblems.includes(item.emblemUnlock)) {
        this.save.unlockedEmblems.push(item.emblemUnlock);
        notes.push(item.emblemUnlock);
      }
      if (item.goldBoostPct && item.goldBoostPct > (this.save.goldBoostPct || 0)) {
        this.save.goldBoostPct = item.goldBoostPct;
        notes.push(`+${item.goldBoostPct}%`);
      }
      if (item.category === 'vip') {
        this.save.vipFrame = true;
      }
      if (item.oneTime && !this.save.ownedItems.includes(item.id)) {
        this.save.ownedItems.push(item.id);
      }
      if (receipt && receipt.paymentId) {
        this.save.processedPaymentIds.push(receipt.paymentId);
        this.save.purchaseHistory.unshift({
          paymentId: receipt.paymentId,
          itemId: item.id,
          name: item.name,
          priceLabel: receipt.priceLabel || `π ${Number(receipt.amountPi || item.pricePi).toFixed(1)}`,
          mode: receipt.mode || 'demo',
          date: receipt.date || new Date().toLocaleDateString()
        });
        if (this.save.purchaseHistory.length > 30) {
          this.save.purchaseHistory.length = 30;
        }
      }
      if (!skipPersist) persistSave(this.save);
      return notes.join(' · ');
    }

    // ========== BATTLE LIFECYCLE ==========
    startBattle(rivalId, customRival = null) {
      if (customRival) {
        this.rival = customRival;
        if (!customRival.isPvp) this.pvpMatch = null;
      } else {
        this._friendlyOpponent = null;
        this.pvpMatch = null;
        this.rival = RIVALS.find((r) => r.id === rivalId) || RIVALS[0];
        this.save.selectedRival = this.rival.id;
        persistSave(this.save);
      }

      this.screenHome.classList.add('hidden');
      this.screenBattle.classList.remove('hidden');

      const enemyDisplayName = (this.rival.isFriendly || this.rival.isPvp)
        ? this.rival.name
        : this.t(`rivals.${this.rival.id}.name`);
      this.hudEnemyEmblem.textContent = this.rival.emblem;
      this.hudEnemyName.textContent = enemyDisplayName;
      this.hudEnemyCrowns.textContent = '👑 0';
      this.phaseLabel = this.t('phaseBattle');
      this._updateScoreUI();
      this.hudTimer.classList.remove('urgent');
      this.elixirRateBadge.classList.add('hidden');
      this.elixirFill.classList.remove('double');

      // Reset match state
      this.mode = 'battle';
      this.timeLeft = MATCH_SECONDS;
      this.overtime = false;
      this.doubleElixirAnnounced = false;
      this.playerElixir = 5;
      this.enemyElixir = 5;
      this.aiCooldown = 1.9;
      this.selectedSlot = -1;
      this.dragState = null;
      this.hoverWorld = null;
      this.units = [];
      this.projectiles = [];
      this.spells = [];
      this.rageZones = [];
      this.activeBeams = [];
      this.particles = [];
      this.floatTexts = [];
      this.playerCrowns = 0;
      this.enemyCrowns = 0;
      this.bossSpawned = false;
      this._pvpResultSent = false;
      this.shakeTime = 0;
      this.shakeMag = 0;

      // Shuffle active 8-card battle deck
      this.save.activeDeck = normalizeActiveDeck(this.save.activeDeck);
      const shuffled = [...this.save.activeDeck].sort(() => Math.random() - 0.5);
      this.hand = shuffled.slice(0, 4);
      this.deckQueue = shuffled.slice(4);

      // Build towers
      const tm = this.rival.towerMult || 1.0;
      this.towers = [
        // Player towers (royal blue)
        { id: 'pL', side: 'player', kind: 'archer', x: 4.3, y: 22.8, r: 1.32, hp: 1450, maxHp: 1450, dmg: 68, range: 6.3, atkSpeed: 0.9, cd: 0, active: true, alive: true, hitFlash: 0, atkAnim: 0 },
        { id: 'pR', side: 'player', kind: 'archer', x: 13.7, y: 22.8, r: 1.32, hp: 1450, maxHp: 1450, dmg: 68, range: 6.3, atkSpeed: 0.9, cd: 0, active: true, alive: true, hitFlash: 0, atkAnim: 0 },
        { id: 'pK', side: 'player', kind: 'king', x: 9.0, y: 26.2, r: 1.7, hp: 2550, maxHp: 2550, dmg: 88, range: 6.9, atkSpeed: 1.0, cd: 0, active: false, alive: true, hitFlash: 0, atkAnim: 0 },
        // Enemy towers (crimson/rival)
        { id: 'eL', side: 'enemy', kind: 'archer', x: 4.3, y: 8.6, r: 1.32, hp: Math.round(1450 * tm), maxHp: Math.round(1450 * tm), dmg: Math.round(66 * tm), range: 6.3, atkSpeed: 0.92, cd: 0, active: true, alive: true, hitFlash: 0, atkAnim: 0 },
        { id: 'eR', side: 'enemy', kind: 'archer', x: 13.7, y: 8.6, r: 1.32, hp: Math.round(1450 * tm), maxHp: Math.round(1450 * tm), dmg: Math.round(66 * tm), range: 6.3, atkSpeed: 0.92, cd: 0, active: true, alive: true, hitFlash: 0, atkAnim: 0 },
        { id: 'eK', side: 'enemy', kind: 'king', x: 9.0, y: 5.0, r: 1.7, hp: Math.round(2550 * tm), maxHp: Math.round(2550 * tm), dmg: Math.round(86 * tm), range: 6.9, atkSpeed: 1.0, cd: 0, active: false, alive: true, hitFlash: 0, atkAnim: 0 }
      ];

      this._resizeCanvas();
      this._renderHand();
      this._updateElixirUI();
      this._updateTimerUI();
      this._showBanner(`⚔️ ${enemyDisplayName}`, 1.7);
      this.sound.playBattleStart();

      if (this.arenaChatDrawer) this.arenaChatDrawer.classList.add('hidden');
      this._clearArenaChatFeedback();
      if (this.social) {
        let roomKey = 'arena_geral';
        if (this.pvpMatch && this.pvpMatch.matchRoom) {
          roomKey = this.pvpMatch.matchRoom;
        } else if (this._friendlyOpponent) {
          const me = this.social.getUser();
          const a = (me && me.id) || this.social.guestCode || 'p1';
          const b = this._friendlyOpponent.id || this._friendlyOpponent.username || 'p2';
          roomKey = [String(a), String(b)].sort().join('_').replace(/[^a-zA-Z0-9_-]/g, '');
        }
        this.social.setMatchRoom(roomKey, this.save.clanName);
        this.social.loadHistory('match', this.save.clanName, null, roomKey).then(() => {
          this._renderArenaChatFeed();
        });
        this.social.refreshModerationStatus().then(() => this._updateArenaVoiceUI());
      }
      this._updateArenaVoiceUI();

      this.lastTs = performance.now();
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = requestAnimationFrame((ts) => this._loop(ts));
    }

    pauseBattle() {
      if (this.mode !== 'battle') return;
      if (!this.pvpMatch) this.mode = 'paused';
      this._cancelDrag();
      if (!this.dlgPause.open) this.dlgPause.showModal();
    }

    resumeBattle() {
      if (this.dlgPause.open) this.dlgPause.close();
      if (this.mode === 'paused') {
        this.mode = 'battle';
        this.lastTs = performance.now();
      }
    }

    goHome() {
      this.mode = 'home';
      this.pvpMatch = null;
      this._cancelDrag();
      if (this.arenaChatDrawer) this.arenaChatDrawer.classList.add('hidden');
      if (this.social && this.social.voice) {
        this.social.voice.stop();
      }
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.screenBattle.classList.add('hidden');
      this.screenHome.classList.remove('hidden');
      this._renderHome();
    }

    _showBanner(text, dur = 1.6) {
      this.arenaBanner.textContent = text;
      this.arenaBanner.classList.remove('hidden');
      this.arenaBanner.style.animation = 'none';
      void this.arenaBanner.offsetWidth;
      this.arenaBanner.style.animation = '';
      this.bannerTimer = dur;
    }

    // ========== CARDS & DEPLOYMENT ==========
    _renderHand() {
      this.cardHandEl.innerHTML = '';
      this.hand.forEach((cardId, idx) => {
        const def = CARD_DEFS[cardId];
        if (!def) return;
        const cName = this.t(`cards.${cardId}.name`);
        const lvl = this.save.levels[cardId] || 1;
        const stars = (this.save.evolutions && this.save.evolutions[cardId]) || 0;
        const starStr = stars > 0 ? '★'.repeat(stars) : '';
        const canAfford = this.playerElixir >= def.cost;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `battle-card ${def.type === 'spell' ? 'is-spell' : ''} ${canAfford ? '' : 'cant-afford'} ${this.selectedSlot === idx ? 'selected' : ''}`;
        btn.setAttribute('aria-label', `${cName}, ${def.cost}, Nv.${lvl}`);
        btn.dataset.slot = String(idx);
        btn.innerHTML = `
          <span class="card-cost tabular">${def.cost}</span>
          <span class="card-lvl">Nv.${lvl}${starStr ? ` ${starStr}` : ''}</span>
          <span class="card-art">${getCardArtHtml(cardId)}</span>
          <span class="card-name">${cName}</span>
          <span class="card-hotkey">${idx + 1}</span>
        `;
        btn.addEventListener('pointerdown', (e) => {
          if (this.mode !== 'battle') return;
          this.sound.unlock();
          const curDef = CARD_DEFS[this.hand[idx]];
          if (this.playerElixir < curDef.cost) return;
          e.preventDefault();
          this.dragState = {
            slot: idx,
            cardId: this.hand[idx],
            startX: e.clientX,
            startY: e.clientY,
            moved: false
          };
          this._selectSlot(idx);
        });
        this.cardHandEl.appendChild(btn);
      });

      const nextId = this.deckQueue[0];
      if (nextId) {
        this.nextCardPreview.innerHTML = getCardArtHtml(nextId);
      }
      this._updateDeployHint();
    }

    _updateHandAffordability() {
      const cards = this.cardHandEl.querySelectorAll('.battle-card');
      cards.forEach((el, idx) => {
        const def = CARD_DEFS[this.hand[idx]];
        if (!def) return;
        el.classList.toggle('cant-afford', this.playerElixir < def.cost);
        el.classList.toggle('selected', this.selectedSlot === idx);
      });
    }

    _selectSlot(idx) {
      if (idx >= 0) {
        const def = CARD_DEFS[this.hand[idx]];
        if (!def || this.playerElixir < def.cost) idx = -1;
      }
      if (this.selectedSlot !== idx) {
        this.selectedSlot = idx;
        if (idx >= 0) this.sound.playSelect();
      }
      this._updateHandAffordability();
      this._updateDeployHint();
    }

    _updateDeployHint() {
      if (this.selectedSlot >= 0) {
        const def = CARD_DEFS[this.hand[this.selectedSlot]];
        if (def.type === 'spell') this.deployHint.textContent = this.t('hintSpell');
        else if (def.type === 'building') this.deployHint.textContent = this.t('hintBuilding');
        else this.deployHint.textContent = this.t('hintTroop');
        this.deployHint.classList.remove('hidden');
      } else {
        this.deployHint.classList.add('hidden');
      }
    }

    _onGlobalPointerMove(e) {
      if (!this.dragState || this.mode !== 'battle') return;
      const dist = Math.hypot(e.clientX - this.dragState.startX, e.clientY - this.dragState.startY);
      if (dist > 14) {
        this.dragState.moved = true;
        this.dragGhost.innerHTML = getCardArtHtml(this.dragState.cardId);
        this.dragGhost.style.left = `${e.clientX}px`;
        this.dragGhost.style.top = `${e.clientY}px`;
        this.dragGhost.classList.remove('hidden');
      }
      const rect = this.canvas.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        this.hoverWorld = this._clientToWorld(e.clientX, e.clientY);
        this.dragGhost.classList.add('hidden');
      } else {
        this.hoverWorld = null;
      }
    }

    _onGlobalPointerUp(e) {
      if (!this.dragState) return;
      const ds = this.dragState;
      this.dragState = null;
      this.dragGhost.classList.add('hidden');
      if (ds.moved && this.mode === 'battle') {
        const rect = this.canvas.getBoundingClientRect();
        if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
          const w = this._clientToWorld(e.clientX, e.clientY);
          this._tryDeploy(ds.slot, w.x, w.y);
        } else {
          this._selectSlot(-1);
        }
      }
    }

    _cancelDrag() {
      this.dragState = null;
      this.dragGhost.classList.add('hidden');
      this.hoverWorld = null;
    }

    _isValidDeploy(cardDef, wx, wy, side) {
      if (wx < 0.7 || wx > WORLD_W - 0.7 || wy < 0.8 || wy > WORLD_H - 0.8) return false;
      if (cardDef.type === 'spell') return true;
      if (side === 'player') {
        return wy >= RIVER_BOT + 0.35;
      }
      return wy <= RIVER_TOP - 0.35;
    }

    _tryDeploy(slot, wx, wy) {
      const cardId = this.hand[slot];
      if (!cardId) return;
      const def = CARD_DEFS[cardId];
      if (this.playerElixir < def.cost) return;
      if (!this._isValidDeploy(def, wx, wy, 'player')) {
        this._addFloatText(wx, wy, this.t('invalidArea'), '#ff9b8f', 0.9);
        return;
      }
      this.playerElixir -= def.cost;
      const lvl = this.save.levels[cardId] || 1;
      const stars = (this.save.evolutions && this.save.evolutions[cardId]) || 0;
      this._castCard(def, wx, wy, 'player', lvl, stars);

      if (this.pvpMatch && this.social) {
        this.social.sendDuelAction(this.pvpMatch.duelId, {
          type: 'cast',
          cardId,
          lvl,
          stars,
          wx,
          wy,
          seq: ++this.pvpMatch.seq
        }).catch(() => {});
      }

      // Cycle card
      this.deckQueue.push(cardId);
      this.hand[slot] = this.deckQueue.shift();
      this.selectedSlot = -1;
      this.hoverWorld = null;
      this._renderHand();
      this._updateElixirUI();
    }

    _castCard(def, wx, wy, side, lvl, stars = 0, extraOpts = null) {
      const mult = levelMult(lvl) * starMult(stars);
      if (def.id === 'furia') {
        this.sound.playMagic();
        const dur = (def.duration || 5.5) + stars * 0.85;
        this.rageZones.push({
          side,
          x: wx,
          y: wy,
          radius: def.splash,
          life: dur,
          maxLife: dur,
          boost: (def.rageBoost || 0.38) + stars * 0.05,
          healPerSec: stars > 0 ? 18 * stars : 0
        });
        this._spawnBurst(wx, wy, '#c084fc', 20);
        this._spawnRing(wx, wy, def.splash, '#a855f7');
        return;
      }
      if (def.type === 'spell') {
        this.sound.playFireballLaunch();
        const origin = this.towers.find((t) => t.side === side && t.kind === 'king') || { x: WORLD_W / 2, y: side === 'player' ? 27 : 3 };
        this.spells.push({
          id: def.id,
          side,
          stars,
          sx: origin.x,
          sy: origin.y - (side === 'player' ? 1.2 : -1.2),
          tx: wx,
          ty: wy,
          t: 0,
          dur: def.id === 'bolafogo' ? 0.65 : 0.45,
          dmg: Math.round(def.dmg * mult),
          towerDmgMult: def.towerDmgMult,
          splash: def.splash + (def.id === 'bolafogo' ? stars * 0.25 : 0)
        });
        return;
      }

      if (side === 'player') this.sound.playDeploy();
      const count = (extraOpts && extraOpts.countOverride) || def.count || 1;
      const isBuilding = def.type === 'building';
      const isBoss = Boolean(extraOpts && extraOpts.isBoss);
      const isMiniGolem = Boolean(extraOpts && extraOpts.isMiniGolem);

      for (let i = 0; i < count; i++) {
        let ox = 0;
        let oy = 0;
        if (count === 2) ox = i === 0 ? -0.58 : 0.58;
        else if (count === 3) {
          const ang = (i / 3) * Math.PI * 2 - Math.PI / 2;
          ox = Math.cos(ang) * 0.68;
          oy = Math.sin(ang) * 0.52;
        }
        const ux = Math.max(0.9, Math.min(WORLD_W - 0.9, wx + ox));
        const uy = Math.max(1.0, Math.min(WORLD_H - 1.0, wy + oy));
        const hpScale = (extraOpts && extraOpts.hpMult ? extraOpts.hpMult : 1) * (isMiniGolem ? 0.26 : 1);
        const dmgScale = (extraOpts && extraOpts.dmgMult ? extraOpts.dmgMult : 1) * (isMiniGolem ? 0.35 : 1);
        const maxHp = Math.round(def.hp * mult * hpScale);
        const lifeSec = isBuilding ? ((def.lifetime || 34) + stars * 4) : 0;

        let range = def.range;
        if (def.id === 'arqueira' && stars > 0) range += stars * 0.45;
        let splash = def.splash || 0;
        if ((def.id === 'mago' || def.id === 'valquiria') && stars > 0) splash += stars * 0.25;

        this.units.push({
          uid: this.nextUnitId++,
          cardId: def.id,
          side,
          lvl,
          stars,
          isBuilding,
          isBoss,
          isMiniGolem,
          bossLabel: (extraOpts && extraOpts.bossLabel) || null,
          x: ux,
          y: uy,
          vx: 0,
          vy: 0,
          facing: side === 'player' ? -Math.PI / 2 : Math.PI / 2,
          hp: maxHp,
          maxHp,
          dmg: Math.round(def.dmg * mult * dmgScale),
          atkSpeed: def.atkSpeed,
          range,
          speed: isBuilding ? 0 : (def.speed * (isMiniGolem ? 1.15 : 1)),
          radius: isMiniGolem ? 0.52 : (isBoss ? def.radius * 1.25 : def.radius),
          splash,
          whirlwind: Boolean(def.whirlwind),
          healRadius: def.healRadius || 0,
          healAmount: def.healAmount ? Math.round(def.healAmount * mult) : 0,
          splitCount: isMiniGolem ? 0 : (def.splitCount || 0),
          deathBlastDmg: isMiniGolem ? Math.round((def.deathBlastDmg || 0) * mult * 0.4) : (def.deathBlastDmg ? Math.round(def.deathBlastDmg * mult) : 0),
          deathBlastRadius: isMiniGolem ? 1.6 : (def.deathBlastRadius || 0),
          beamAttack: Boolean(def.beamAttack),
          maxBeamDmg: def.maxBeamDmg ? Math.round(def.maxBeamDmg * mult) : 0,
          beamTargetId: null,
          beamRamp: 0,
          lifetime: lifeSec,
          maxLifetime: lifeSec,
          decayRate: lifeSec > 0 ? maxHp / lifeSec : 0,
          projSpeed: def.projSpeed || 0,
          projType: def.projType || null,
          targetsBuildings: !!def.targetsBuildings,
          chargeMult: (def.chargeMult || 1) + (def.id === 'cavaleiro' ? stars * 0.25 : 0),
          chargeDist: 0,
          charging: false,
          slowTimer: 0,
          atkCount: 0,
          cd: 0.2,
          walkPhase: Math.random() * Math.PI * 2,
          atkAnim: 0,
          hitFlash: 0,
          spawnPop: 0.28
        });
        this._spawnDust(ux, uy, side === 'player' ? '#d8ecff' : '#ffd9d6', 7);
      }
    }

    // ========== MAIN LOOP ==========
    _loop(ts) {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      if (this.mode === 'battle') {
        this._update(dt);
      }
      if (this.mode === 'battle' || this.mode === 'paused' || this.mode === 'ended') {
        this._render();
      }
      if (this.mode !== 'home') {
        this.rafId = requestAnimationFrame((next) => this._loop(next));
      }
    }

    _update(dt) {
      this.envTime += dt;

      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) this.arenaBanner.classList.add('hidden');
      }
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
      }

      // Match timer
      this.timeLeft -= dt;
      const isDouble = this.overtime || this.timeLeft <= DOUBLE_ELIXIR_AT;
      if (isDouble && !this.doubleElixirAnnounced) {
        this.doubleElixirAnnounced = true;
        this.elixirRateBadge.classList.remove('hidden');
        this.elixirFill.classList.add('double');
        this._showBanner(this.t('bannerDoubleElixir'), 1.5);
        this.sound.playDoubleElixir();
      }
      if (this.timeLeft <= 0) {
        if (!this.overtime) {
          if (this.playerCrowns !== this.enemyCrowns) {
            this._finishBattle();
            return;
          }
          // Sudden death overtime!
          this.overtime = true;
          this.timeLeft = OVERTIME_SECONDS;
          this.phaseLabel = this.t('phaseOvertime');
          this._updateScoreUI();
          this._showBanner(this.t('bannerOvertime'), 1.7);
          this.sound.playDoubleElixir();
        } else {
          this.timeLeft = 0;
          this._finishBattle();
          return;
        }
      }

      // Elixir regen
      const baseRate = isDouble ? 1 / 0.98 : 1 / 1.88;
      this.playerElixir = Math.min(MAX_ELIXIR, this.playerElixir + baseRate * dt);
      this.enemyElixir = Math.min(MAX_ELIXIR, this.enemyElixir + baseRate * (this.rival.elixirMult || 1) * dt);

      // Arena Epic Boss Spawn (Arenas 4, 5, 6)
      if (!this.pvpMatch && this.rival.boss && !this.bossSpawned && this.timeLeft <= this.rival.boss.spawnAt) {
        this.bossSpawned = true;
        const b = this.rival.boss;
        const bDef = CARD_DEFS[b.cardId] || CARD_DEFS.gigante;
        this._castCard(bDef, 9.0, 6.2, 'enemy', b.level || this.rival.unitLevel, 2, {
          isBoss: true,
          hpMult: b.hpMult || 2.2,
          dmgMult: b.dmgMult || 1.4,
          bossLabel: b.label
        });
        this._showBanner(this.t('bossAlertBanner', { name: b.label }), 2.2);
        this.sound.playDoubleElixir();
        this._triggerShake(0.35, 9);
      }

      // Update active Rage spell zones
      for (let i = this.rageZones.length - 1; i >= 0; i--) {
        const rz = this.rageZones[i];
        rz.life -= dt;
        if (rz.healPerSec > 0) {
          for (const u of this.units) {
            if (u.side === rz.side && u.hp > 0 && !u.isBuilding && Math.hypot(u.x - rz.x, u.y - rz.y) <= rz.radius) {
              u.hp = Math.min(u.maxHp, u.hp + rz.healPerSec * dt);
            }
          }
        }
        if (rz.life <= 0) this.rageZones.splice(i, 1);
      }

      this.activeBeams = [];
      if (!this.pvpMatch) {
        this._updateAI(dt);
      }
      this._updateTowers(dt);
      this._updateUnits(dt);
      this._updateProjectiles(dt);
      this._updateSpells(dt);
      this._updateParticles(dt);

      // Update UI counters
      this._updateElixirUI();
      this._updateTimerUI();
      this._updateHandAffordability();

      // Check instant win conditions
      const pKing = this.towers.find((t) => t.id === 'pK');
      const eKing = this.towers.find((t) => t.id === 'eK');
      if (!eKing.alive) {
        this.playerCrowns = 3;
        this._finishBattle();
      } else if (!pKing.alive) {
        this.enemyCrowns = 3;
        this._finishBattle();
      } else if (this.overtime && (this.playerCrowns !== this.enemyCrowns)) {
        // Sudden death ends on next crown!
        this._finishBattle();
      }
    }

    _updateAI(dt) {
      this.aiCooldown -= dt;
      if (this.aiCooldown > 0) return;

      const threats = this.units.filter((u) => u.side === 'player' && u.y < RIVER_MID + 2.5);
      const deck = (this.rival.deck || DEFAULT_ACTIVE_DECK).filter((id) => Boolean(CARD_DEFS[id]));
      const pickId = () => deck[Math.floor(Math.random() * deck.length)];

      // Defensive spell or building reaction
      if (threats.length >= 2 && this.enemyElixir >= 4) {
        const t = threats[0];
        const spellChoice = deck.find((id) => CARD_DEFS[id].type === 'spell' && id !== 'furia' && this.enemyElixir >= CARD_DEFS[id].cost);
        if (spellChoice && Math.random() < 0.52) {
          const def = CARD_DEFS[spellChoice];
          this.enemyElixir -= def.cost;
          this._castCard(def, t.x, Math.min(RIVER_TOP + 1.8, t.y), 'enemy', this.rival.unitLevel);
          this.aiCooldown = 2.6;
          return;
        }
      }

      if (threats.length > 0 && this.enemyElixir >= 3) {
        const threat = threats.sort((a, b) => a.y - b.y)[0];
        const bldChoice = deck.find((id) => CARD_DEFS[id].type === 'building' && this.enemyElixir >= CARD_DEFS[id].cost);
        if (bldChoice && this.units.filter((u) => u.side === 'enemy' && u.isBuilding).length < 1 && Math.random() < 0.45) {
          const bDef = CARD_DEFS[bldChoice];
          this.enemyElixir -= bDef.cost;
          this._castCard(bDef, 9.0 + (Math.random() - 0.5) * 3.0, 10.6, 'enemy', this.rival.unitLevel);
          this.aiCooldown = 2.8;
          return;
        }
        const troops = deck.filter((id) => CARD_DEFS[id].type === 'troop' && this.enemyElixir >= CARD_DEFS[id].cost);
        if (troops.length > 0) {
          const id = troops[Math.floor(Math.random() * troops.length)];
          const def = CARD_DEFS[id];
          this.enemyElixir -= def.cost;
          const dx = Math.max(1.8, Math.min(WORLD_W - 1.8, threat.x + (Math.random() - 0.5) * 1.4));
          const dy = Math.max(4.6, Math.min(RIVER_TOP - 0.9, threat.y - 2.3));
          this._castCard(def, dx, dy, 'enemy', this.rival.unitLevel);
          this.aiCooldown = 2.2;
          return;
        }
      }

      // Support Rage on pushing enemy squad
      const pushingAllies = this.units.filter((u) => u.side === 'enemy' && !u.isBuilding && u.y > RIVER_TOP);
      if (pushingAllies.length >= 2 && deck.includes('furia') && this.enemyElixir >= 3 && Math.random() < 0.35) {
        const leader = pushingAllies[0];
        this.enemyElixir -= CARD_DEFS.furia.cost;
        this._castCard(CARD_DEFS.furia, leader.x, leader.y + 1.0, 'enemy', this.rival.unitLevel);
        this.aiCooldown = 3.2;
        return;
      }

      // Proactive push when elixir is comfortable
      const threshold = this.overtime ? 5.2 : 6.8;
      if (this.enemyElixir >= threshold) {
        const candidateId = pickId();
        const def = CARD_DEFS[candidateId];
        if (def && def.type === 'troop' && this.enemyElixir >= def.cost) {
          this.enemyElixir -= def.cost;
          const laneX = Math.random() < 0.5 ? BRIDGE_L.cx : BRIDGE_R.cx;
          const backY = (def.id === 'gigante' || def.id === 'golem') ? 9.5 : 6.8 + Math.random() * 2.4;
          this._castCard(def, laneX + (Math.random() - 0.5) * 1.6, backY, 'enemy', this.rival.unitLevel);
          this.aiCooldown = 2.5 + Math.random() * 1.5;
        } else {
          this.aiCooldown = 1.0;
        }
      } else {
        this.aiCooldown = 0.65;
      }
    }

    _updateTowers(dt) {
      this.towers.forEach((tw) => {
        if (!tw.alive) return;
        if (tw.hitFlash > 0) tw.hitFlash = Math.max(0, tw.hitFlash - dt * 4);
        if (tw.atkAnim > 0) tw.atkAnim = Math.max(0, tw.atkAnim - dt * 2.8);
        if (!tw.active) {
          // Activate king tower if damaged or an ally archer tower fell
          const allyLost = this.towers.some((o) => o.side === tw.side && o.kind === 'archer' && !o.alive);
          if (tw.hp < tw.maxHp || allyLost) tw.active = true;
          else return;
        }
        tw.cd -= dt;
        if (tw.cd <= 0) {
          // Find nearest enemy unit in range
          let best = null;
          let bestD = tw.range;
          for (const u of this.units) {
            if (u.side === tw.side || u.hp <= 0) continue;
            const d = Math.hypot(u.x - tw.x, u.y - tw.y);
            if (d <= bestD + u.radius) {
              bestD = d;
              best = u;
            }
          }
          if (best) {
            tw.cd = tw.atkSpeed;
            tw.atkAnim = 1;
            this.projectiles.push({
              side: tw.side,
              kind: 'arrow',
              x: tw.x,
              y: tw.y - 1.15,
              targetUnit: best,
              tx: best.x,
              ty: best.y,
              speed: 14.5,
              dmg: tw.dmg,
              splash: 0
            });
            this.sound.playBow();
          }
        }
      });
    }

    _unitRageBoost(u) {
      let best = 0;
      for (const rz of this.rageZones) {
        if (rz.side === u.side && Math.hypot(u.x - rz.x, u.y - rz.y) <= rz.radius) {
          if (rz.boost > best) best = rz.boost;
        }
      }
      return best;
    }

    _updateUnits(dt) {
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.hp <= 0) continue;
        if (u.spawnPop > 0) u.spawnPop = Math.max(0, u.spawnPop - dt);
        if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt * 4.5);
        if (u.atkAnim > 0) u.atkAnim = Math.max(0, u.atkAnim - dt * 3.5);
        if (u.slowTimer > 0) u.slowTimer = Math.max(0, u.slowTimer - dt);

        if (u.isBuilding) {
          u.lifetime = Math.max(0, u.lifetime - dt);
          u.hp -= u.decayRate * dt;
          if (u.hp <= 0) {
            this._spawnDust(u.x, u.y, u.side === 'player' ? '#93c5fd' : '#fca5a5', 10);
            continue;
          }
        }

        const rageBonus = this._unitRageBoost(u);
        const lowHpBonus = (u.cardId === 'barbaros' && u.stars > 0 && u.hp < u.maxHp * 0.6) ? (0.15 * u.stars) : 0;
        const speedScalar = (1 + rageBonus + lowHpBonus) * (u.slowTimer > 0 ? 0.72 : 1.0);
        if (u.cd > 0) u.cd -= dt * speedScalar;

        // Target acquisition
        let target = null;
        let bestDist = Infinity;

        if (!u.targetsBuildings) {
          const detectRange = u.isBuilding ? u.range + 0.5 : 5.6;
          for (const e of this.units) {
            if (e.side === u.side || e.hp <= 0) continue;
            const d = Math.hypot(e.x - u.x, e.y - u.y);
            if (d <= detectRange + e.radius && d < bestDist) {
              bestDist = d;
              target = { kind: 'unit', ref: e, id: `u_${e.uid}`, x: e.x, y: e.y, r: e.radius };
            }
          }
        } else {
          // Building-focused tanks target nearby enemy buildings first, then towers
          for (const e of this.units) {
            if (e.side === u.side || e.hp <= 0 || !e.isBuilding) continue;
            const d = Math.hypot(e.x - u.x, e.y - u.y);
            if (d < 6.4 && d < bestDist) {
              bestDist = d;
              target = { kind: 'unit', ref: e, id: `u_${e.uid}`, x: e.x, y: e.y, r: e.radius };
            }
          }
        }

        if (!target) {
          for (const tw of this.towers) {
            if (tw.side === u.side || !tw.alive) continue;
            const d = Math.hypot(tw.x - u.x, tw.y - u.y);
            if (u.isBuilding && d > u.range + tw.r) continue;
            if (d < bestDist) {
              bestDist = d;
              target = { kind: 'tower', ref: tw, id: `t_${tw.id}`, x: tw.x, y: tw.y, r: tw.r };
            }
          }
        }

        if (!target) {
          if (u.beamAttack) {
            u.beamTargetId = null;
            u.beamRamp = Math.max(0, u.beamRamp - dt * 1.5);
          }
          continue;
        }

        const dist = Math.hypot(target.x - u.x, target.y - u.y);
        const attackDist = u.range + target.r + u.radius * 0.45;
        u.facing = Math.atan2(target.y - u.y, target.x - u.x);

        if (dist <= attackDist) {
          if (u.beamAttack) {
            if (u.beamTargetId !== target.id) {
              u.beamTargetId = target.id;
              u.beamRamp = 0;
            } else {
              const rampSpeed = 0.34 + u.stars * 0.14;
              u.beamRamp = Math.min(1, u.beamRamp + dt * rampSpeed);
            }
            this.activeBeams.push({
              x1: u.x,
              y1: u.y - 0.55,
              x2: target.x,
              y2: target.y - 0.25,
              ramp: u.beamRamp,
              side: u.side
            });
          }

          if (u.cd <= 0) {
            u.cd = u.atkSpeed;
            u.atkAnim = 1;
            u.atkCount = (u.atkCount || 0) + 1;

            let dmg = u.charging ? Math.round(u.dmg * u.chargeMult) : u.dmg;
            if (u.beamAttack && u.maxBeamDmg > u.dmg) {
              dmg = Math.round(u.dmg + (u.maxBeamDmg - u.dmg) * (u.beamRamp * u.beamRamp));
            }
            if (u.cardId === 'arqueira' && u.stars > 0 && u.atkCount % 3 === 0) {
              dmg = Math.round(dmg * (1.35 + u.stars * 0.1));
            }
            if (u.charging) {
              this._spawnBurst(target.x, target.y, '#ffe066', 10);
              this._addFloatText(target.x, target.y - 0.8, this.t('chargeCallout'), '#ffe066', 0.85);
            }
            u.charging = false;
            u.chargeDist = 0;

            if (u.healRadius > 0 && u.healAmount > 0) {
              const healVal = u.healAmount + (u.stars > 0 ? Math.round(u.stars * 18) : 0);
              for (const ally of this.units) {
                if (ally.side !== u.side || ally.hp <= 0 || ally.isBuilding) continue;
                if (Math.hypot(ally.x - u.x, ally.y - u.y) <= u.healRadius && ally.hp < ally.maxHp) {
                  ally.hp = Math.min(ally.maxHp, ally.hp + healVal);
                  this._addFloatText(ally.x, ally.y - 0.5, `+${healVal}`, '#86efac', 0.65);
                }
              }
              this._spawnRing(u.x, u.y, u.healRadius, 'rgba(74, 222, 128, 0.75)');
            }

            if (u.beamAttack) {
              this._applyDamageToTarget(target, dmg, u.side);
              this._spawnBurst(target.x, target.y, '#fb923c', 3);
            } else if (u.whirlwind) {
              this._applyAreaDamage(u.x, u.y, u.splash, dmg, u.side, 1.0);
              this._spawnRing(u.x, u.y, u.splash, u.side === 'player' ? '#facc15' : '#fb923c');
              this._spawnBurst(u.x, u.y, '#fde047', 6);
              if (u.stars > 0) {
                const healSelf = Math.round(dmg * 0.14 * u.stars);
                u.hp = Math.min(u.maxHp, u.hp + healSelf);
              }
              this.sound.playSword();
            } else if (u.projSpeed > 0) {
              const pSplash = (u.cardId === 'canhao' && u.stars > 0) ? 0.95 : u.splash;
              this.projectiles.push({
                side: u.side,
                kind: u.projType,
                x: u.x,
                y: u.y - 0.35,
                targetUnit: target.kind === 'unit' ? target.ref : null,
                targetTower: target.kind === 'tower' ? target.ref : null,
                tx: target.x,
                ty: target.y,
                speed: u.projSpeed,
                dmg,
                splash: pSplash
              });
              if (u.projType === 'fireorb' || u.projType === 'healorb') this.sound.playMagic();
              else if (u.projType === 'cannonball') this.sound.playExplosion();
              else this.sound.playBow();
            } else {
              this._applyDamageToTarget(target, dmg, u.side);
              this._spawnBurst(
                u.x + Math.cos(u.facing) * (u.radius + 0.3),
                u.y + Math.sin(u.facing) * (u.radius + 0.3),
                '#fff3c4',
                4
              );
              this.sound.playSword();
            }
          }
        } else if (!u.isBuilding) {
          // Move — route across nearest bridge if target is across the river
          let gx = target.x;
          let gy = target.y;
          const myAbove = u.y < RIVER_TOP;
          const myBelow = u.y > RIVER_BOT;
          const tgtAbove = target.y < RIVER_TOP;
          const tgtBelow = target.y > RIVER_BOT;
          const onBridgeL = Math.abs(u.x - BRIDGE_L.cx) < 1.15;
          const onBridgeR = Math.abs(u.x - BRIDGE_R.cx) < 1.15;

          if ((myAbove && tgtBelow) || (myBelow && tgtAbove)) {
            const bridge = Math.abs(u.x - BRIDGE_L.cx) < Math.abs(u.x - BRIDGE_R.cx) ? BRIDGE_L : BRIDGE_R;
            const approachY = myAbove ? RIVER_TOP - 0.1 : RIVER_BOT + 0.1;
            const onCorrectLane = Math.abs(u.x - bridge.cx) < 0.72;
            if (!onCorrectLane) {
              gx = bridge.cx;
              gy = approachY;
            } else {
              gx = bridge.cx;
              gy = myAbove ? RIVER_BOT + 0.5 : RIVER_TOP - 0.5;
            }
          } else if (!myAbove && !myBelow && !onBridgeL && !onBridgeR) {
            // Pull back onto nearest bridge
            gx = Math.abs(u.x - BRIDGE_L.cx) < Math.abs(u.x - BRIDGE_R.cx) ? BRIDGE_L.cx : BRIDGE_R.cx;
            gy = u.y;
          }

          const dx = gx - u.x;
          const dy = gy - u.y;
          const len = Math.hypot(dx, dy) || 1;
          const speedMult = (u.charging ? 1.32 : 1.0) * speedScalar;
          const moveStep = u.speed * speedMult * dt;
          u.vx = (dx / len) * u.speed * speedMult;
          u.vy = (dy / len) * u.speed * speedMult;
          u.x += (dx / len) * moveStep;
          u.y += (dy / len) * moveStep;
          u.facing = Math.atan2(dy, dx);
          u.walkPhase += dt * (7.5 + u.speed * 1.4);

          if (u.chargeMult > 1) {
            u.chargeDist += moveStep;
            if (u.chargeDist >= 2.2) u.charging = true;
          }
        }
      }

      // Soft separation between units + keep buildings anchored + keep out of river except on bridges
      for (let i = 0; i < this.units.length; i++) {
        const a = this.units[i];
        if (a.hp <= 0) continue;
        for (let j = i + 1; j < this.units.length; j++) {
          const b = this.units[j];
          if (b.hp <= 0) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          const minD = a.radius + b.radius + 0.08;
          if (d > 0.001 && d < minD) {
            const push = (minD - d) * 0.4;
            const nx = dx / d;
            const ny = dy / d;
            if (a.isBuilding && !b.isBuilding) {
              b.x += nx * push * 2;
              b.y += ny * push * 2;
            } else if (!a.isBuilding && b.isBuilding) {
              a.x -= nx * push * 2;
              a.y -= ny * push * 2;
            } else if (!a.isBuilding && !b.isBuilding) {
              a.x -= nx * push;
              a.y -= ny * push;
              b.x += nx * push;
              b.y += ny * push;
            }
          }
        }

        if (!a.isBuilding) {
          const inRiver = a.y > RIVER_TOP + 0.15 && a.y < RIVER_BOT - 0.15;
          const onBridge = (a.x >= BRIDGE_L.x1 + 0.2 && a.x <= BRIDGE_L.x2 - 0.2) ||
                           (a.x >= BRIDGE_R.x1 + 0.2 && a.x <= BRIDGE_R.x2 - 0.2);
          if (inRiver && !onBridge) {
            a.y = a.y < RIVER_MID ? RIVER_TOP + 0.1 : RIVER_BOT - 0.1;
          }
          for (const tw of this.towers) {
            if (!tw.alive) continue;
            const dx = a.x - tw.x;
            const dy = a.y - tw.y;
            const d = Math.hypot(dx, dy);
            const minD = tw.r + a.radius;
            if (d > 0.001 && d < minD) {
              a.x = tw.x + (dx / d) * minD;
              a.y = tw.y + (dy / d) * minD;
            }
          }
          a.x = Math.max(0.7, Math.min(WORLD_W - 0.7, a.x));
          a.y = Math.max(0.9, Math.min(WORLD_H - 0.9, a.y));
        }
      }

      this.units = this.units.filter((u) => u.hp > 0);
    }

    _updateProjectiles(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        if (p.targetUnit && p.targetUnit.hp > 0) {
          p.tx = p.targetUnit.x;
          p.ty = p.targetUnit.y;
        } else if (p.targetTower && p.targetTower.alive) {
          p.tx = p.targetTower.x;
          p.ty = p.targetTower.y;
        }
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        const d = Math.hypot(dx, dy);
        if (d <= p.speed * dt + 0.25) {
          if (p.splash > 0) {
            this._applyAreaDamage(p.tx, p.ty, p.splash, p.dmg, p.side, 1.0);
            this._spawnBurst(p.tx, p.ty, '#ff9429', 14);
          } else if (p.targetUnit && p.targetUnit.hp > 0) {
            this._damageUnit(p.targetUnit, p.dmg);
          } else if (p.targetTower && p.targetTower.alive) {
            this._damageTower(p.targetTower, p.dmg);
          }
          this.projectiles.splice(i, 1);
        } else {
          p.x += (dx / d) * p.speed * dt;
          p.y += (dy / d) * p.speed * dt;
        }
      }
    }

    _updateSpells(dt) {
      for (let i = this.spells.length - 1; i >= 0; i--) {
        const s = this.spells[i];
        s.t += dt;
        const prog = Math.min(1, s.t / s.dur);
        if (s.id === 'bolafogo' && Math.random() < 0.7) {
          const curX = s.sx + (s.tx - s.sx) * prog;
          const curY = s.sy + (s.ty - s.sy) * prog - Math.sin(prog * Math.PI) * 3.2;
          this.particles.push({
            x: curX, y: curY,
            vx: (Math.random() - 0.5) * 1.4,
            vy: (Math.random() - 0.5) * 1.4,
            life: 0.28, maxLife: 0.28,
            size: 0.22 + Math.random() * 0.16,
            color: Math.random() < 0.5 ? '#ff9d2e' : '#ffe066'
          });
        }
        if (prog >= 1) {
          if (s.id === 'bolafogo') {
            this._applyAreaDamage(s.tx, s.ty, s.splash, s.dmg, s.side, s.towerDmgMult);
            this.sound.playExplosion();
            this._triggerShake(0.28, 8);
            this._spawnBurst(s.tx, s.ty, '#ff6b1a', 26);
            this._spawnRing(s.tx, s.ty, s.splash, '#ffae42');
          } else {
            this._applyAreaDamage(s.tx, s.ty, s.splash, s.dmg, s.side, s.towerDmgMult);
            if (s.id === 'saraivada' && s.stars > 0) {
              for (const u of this.units) {
                if (u.side !== s.side && u.hp > 0 && Math.hypot(u.x - s.tx, u.y - s.ty) <= s.splash + u.radius) {
                  u.slowTimer = Math.max(u.slowTimer || 0, 1.8 + s.stars * 0.6);
                }
              }
            }
            this.sound.playArrows();
            this._spawnBurst(s.tx, s.ty, '#e2e8f0', 22);
            this._spawnRing(s.tx, s.ty, s.splash, '#7cc0ff');
          }
          this.spells.splice(i, 1);
        }
      }
    }

    _applyDamageToTarget(target, dmg, attackerSide) {
      if (target.kind === 'unit') this._damageUnit(target.ref, dmg);
      else this._damageTower(target.ref, dmg);
    }

    _applyAreaDamage(cx, cy, radius, dmg, side, towerMult) {
      for (const u of this.units) {
        if (u.side === side || u.hp <= 0) continue;
        if (Math.hypot(u.x - cx, u.y - cy) <= radius + u.radius) {
          this._damageUnit(u, dmg);
        }
      }
      for (const tw of this.towers) {
        if (tw.side === side || !tw.alive) continue;
        if (Math.hypot(tw.x - cx, tw.y - cy) <= radius + tw.r) {
          this._damageTower(tw, Math.round(dmg * towerMult));
        }
      }
    }

    _damageUnit(u, dmg) {
      if (u.hp <= 0) return;
      let finalDmg = dmg;
      if ((u.cardId === 'guerreiro' || u.cardId === 'gigante') && u.stars > 0) {
        finalDmg = Math.max(1, Math.round(dmg * Math.max(0.55, 1 - u.stars * 0.08)));
      }
      u.hp -= finalDmg;
      u.hitFlash = 1;
      this._addFloatText(u.x, u.y - 0.65, `-${finalDmg}`, '#fff4cc', 0.72);
      if (u.hp <= 0) {
        this._spawnDust(u.x, u.y, u.side === 'player' ? '#93c5fd' : '#fca5a5', 10);
        if (u.deathBlastDmg > 0 && u.deathBlastRadius > 0) {
          this._spawnBurst(u.x, u.y, '#c084fc', 16);
          this._spawnRing(u.x, u.y, u.deathBlastRadius, '#a855f7');
          this._applyAreaDamage(u.x, u.y, u.deathBlastRadius, u.deathBlastDmg, u.side, 0.55);
        }
        if (u.splitCount > 0 && !u.isMiniGolem && CARD_DEFS[u.cardId]) {
          for (let k = 0; k < u.splitCount; k++) {
            const ox = k === 0 ? -0.65 : 0.65;
            this._castCard(CARD_DEFS[u.cardId], u.x + ox, u.y, u.side, u.lvl, u.stars, {
              isMiniGolem: true,
              countOverride: 1
            });
          }
        }
      }
    }

    _damageTower(tw, dmg) {
      if (!tw.alive) return;
      tw.hp -= dmg;
      tw.hitFlash = 1;
      this._addFloatText(tw.x, tw.y - 1.4, `-${dmg}`, '#ffe285', 0.85);
      if (tw.hp <= 0) {
        tw.hp = 0;
        tw.alive = false;
        this.sound.playTowerFall();
        this._triggerShake(0.45, 13);
        this._spawnBurst(tw.x, tw.y, '#9ca3af', 30);
        this._spawnBurst(tw.x, tw.y, '#ffd666', 18);
        if (tw.side === 'enemy') {
          this.playerCrowns = Math.min(3, this.playerCrowns + 1);
          this._updateScoreUI();
          this._showBanner(this.t('bannerEnemyTower'), 1.6);
        } else {
          this.enemyCrowns = Math.min(3, this.enemyCrowns + 1);
          this.hudEnemyCrowns.textContent = `👑 ${this.enemyCrowns}`;
          this._updateScoreUI();
          this._showBanner(this.t('bannerLostTower'), 1.4);
        }
      }
    }

    _spawnDust(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 0.8 + Math.random() * 2.2;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          size: 0.16 + Math.random() * 0.2,
          color
        });
      }
    }

    _spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.5 + Math.random() * 4.5;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.28 + Math.random() * 0.32,
          maxLife: 0.6,
          size: 0.14 + Math.random() * 0.2,
          color
        });
      }
    }

    _spawnRing(x, y, maxR, color) {
      this.particles.push({
        kind: 'ring',
        x, y,
        r: 0.3,
        maxR,
        life: 0.38,
        maxLife: 0.38,
        color
      });
    }

    _addFloatText(x, y, text, color, scale = 0.8) {
      if (this.floatTexts.length > 26) this.floatTexts.shift();
      this.floatTexts.push({ x, y, text, color, scale, life: 0.75, maxLife: 0.75 });
    }

    _triggerShake(dur, mag) {
      this.shakeTime = Math.max(this.shakeTime, dur);
      this.shakeMag = Math.max(this.shakeMag, mag);
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        if (p.kind === 'ring') {
          p.r = p.maxR * (1 - p.life / p.maxLife);
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.93;
          p.vy *= 0.93;
        }
      }
      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const f = this.floatTexts[i];
        f.life -= dt;
        f.y -= 1.05 * dt;
        if (f.life <= 0) this.floatTexts.splice(i, 1);
      }
    }

    _updateElixirUI() {
      const whole = Math.floor(this.playerElixir);
      this.elixirValue.textContent = String(whole);
      this.elixirFill.style.width = `${(this.playerElixir / MAX_ELIXIR) * 100}%`;
      this.elixirProgress.setAttribute('aria-valuenow', String(whole));
    }

    _updateTimerUI() {
      const s = Math.max(0, Math.ceil(this.timeLeft));
      const m = Math.floor(s / 60);
      const sec = String(s % 60).padStart(2, '0');
      this.hudTimer.textContent = `${m}:${sec}`;
      this.hudTimer.classList.toggle('urgent', this.overtime || s <= 30);
    }

    _updateScoreUI() {
      const label = this.phaseLabel || this.t('phaseBattle');
      this.hudPhase.innerHTML = `${label} · <span id="hud-score" class="tabular">${this.playerCrowns}×${this.enemyCrowns}</span>`;
    }

    _finishBattle() {
      if (this.mode === 'ended') return;
      this.mode = 'ended';
      this._cancelDrag();

      const activePvp = this.pvpMatch;
      this.pvpMatch = null;
      const pWin = this.playerCrowns > this.enemyCrowns;
      const isDraw = this.playerCrowns === this.enemyCrowns;
      const enemyName = (this.rival.isFriendly || this.rival.isPvp) ? this.rival.name : this.t(`rivals.${this.rival.id}.name`);

      let goldEarned = this.rival.rewardLoss;
      let trophyDelta = 0;
      let chestTier = null;

      if (pWin) {
        goldEarned = this.rival.rewardGold + this.playerCrowns * 15;
        trophyDelta = activePvp ? 30 : 22;
        this.save.wins = (this.save.wins || 0) + 1;
        this.save.trophies = Math.min(99999, Math.max(0, (this.save.trophies || 0) + trophyDelta));
        if (!this.rival.isFriendly && !this.rival.isPvp) {
          const prev = this.save.rivalCrowns[this.rival.id] || 0;
          if (this.playerCrowns > prev) {
            this.save.rivalCrowns[this.rival.id] = this.playerCrowns;
          }
        }
        if (activePvp) chestTier = this.playerCrowns >= 3 ? 'lendario' : 'ouro';
        else if (['tita', 'farao', 'imperador'].includes(this.rival.id)) chestTier = 'ouro';
        else chestTier = this.playerCrowns >= 3 ? 'prata' : 'madeira';
        this._grantChest(chestTier);
        this.sound.playVictory();
      } else if (isDraw) {
        goldEarned = Math.round(this.rival.rewardGold * 0.55);
        trophyDelta = 5;
        this.save.trophies = Math.min(99999, Math.max(0, (this.save.trophies || 0) + 5));
        this.sound.playDoubleElixir();
      } else {
        trophyDelta = activePvp ? -12 : -5;
        this.save.trophies = Math.max(0, (this.save.trophies || 0) + trophyDelta);
        this.sound.playDefeat();
      }

      this._bumpMission('play_matches', 1);
      if (this.playerCrowns > 0) this._bumpMission('win_crowns', this.playerCrowns);
      if (pWin) this._bumpMission('win_duels', 1);

      const boostPct = this.save.goldBoostPct || 0;
      const bonusGold = boostPct > 0 ? Math.round(goldEarned * (boostPct / 100)) : 0;
      goldEarned += bonusGold;
      this.save.gold += goldEarned;
      persistSave(this.save);

      if (activePvp && this.social) {
        this.social.finishPvpDuel(activePvp.duelId, {
          myCrowns: this.playerCrowns,
          enemyCrowns: this.enemyCrowns
        }).catch(() => {});
      } else if (this.social) {
        const totalCrowns = Object.values(this.save.rivalCrowns).reduce((a, b) => a + b, 0);
        this.social.syncProfile(this.save.clanName, this.save.clanEmblem, totalCrowns, {
          trophies: this.save.trophies || 0,
          wins: this.save.wins || 0,
          deck: this.save.activeDeck
        });
      }

      const crownsEl = document.getElementById('result-crowns');
      crownsEl.innerHTML = [0, 1, 2].map((i) => `<span class="${i < this.playerCrowns ? '' : 'off'}">👑</span>`).join('');

      const titleEl = document.getElementById('dialog-result-title');
      const subEl = document.getElementById('result-subtitle');
      titleEl.className = `result-title ${pWin ? 'win' : isDraw ? 'draw' : 'loss'}`;
      if (pWin) {
        titleEl.textContent = this.playerCrowns === 3 ? this.t('victoryTotal') : this.t('victory');
        subEl.textContent = this.t('resultWinSub', { name: enemyName, p: this.playerCrowns, e: this.enemyCrowns });
      } else if (isDraw) {
        titleEl.textContent = this.t('drawTitle');
        subEl.textContent = this.t('resultDrawSub', { name: enemyName, p: this.playerCrowns, e: this.enemyCrowns });
      } else {
        titleEl.textContent = this.t('defeatTitle');
        subEl.textContent = this.t('resultLossSub', { name: enemyName, p: this.playerCrowns, e: this.enemyCrowns });
      }

      const trophyText = trophyDelta >= 0
        ? this.t('pvpTrophyWin', { t: trophyDelta })
        : this.t('pvpTrophyLoss', { t: trophyDelta });
      const chestTierKeyMap = {
        madeira: 'chestTierMadeira',
        prata: 'chestTierPrata',
        ouro: 'chestTierOuro',
        lendario: 'chestTierLendario'
      };
      const chestChip = chestTier && chestTierKeyMap[chestTier]
        ? `<span class="reward-chip">🎁 +1 ${this.t(chestTierKeyMap[chestTier])}</span>`
        : '';

      document.getElementById('result-rewards').innerHTML = `
        <span class="reward-chip tabular">${this.t('rewardGoldChip', { amount: goldEarned })}${bonusGold > 0 ? ` (+${boostPct}%)` : ''}</span>
        <span class="reward-chip tabular">${this.t('rewardCrownsChip', { count: this.playerCrowns })}</span>
        <span class="reward-chip tabular">${trophyText}</span>
        ${chestChip}
      `;

      const idx = (this.rival.isFriendly || this.rival.isPvp) ? -1 : RIVALS.findIndex((r) => r.id === this.rival.id);
      const nextBtn = document.getElementById('btn-result-next');
      if (pWin && idx >= 0 && idx < RIVALS.length - 1) {
        const nextR = RIVALS[idx + 1];
        this._nextRivalId = nextR.id;
        nextBtn.textContent = this.t('playNextBtn', { name: this.t(`rivals.${nextR.id}.name`) });
      } else {
        this._nextRivalId = this.rival.id;
        nextBtn.textContent = this.t('playAgainBtn');
      }

      this.dlgResult.showModal();
    }

    // ========== CANVAS & RENDERING ==========
    _resizeCanvas() {
      const rect = this.canvasWrap.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const ratio = WORLD_W / WORLD_H;
      let w = rect.width;
      let h = w / ratio;
      if (h > rect.height) {
        h = rect.height;
        w = h * ratio;
      }
      this.cssW = Math.floor(w);
      this.cssH = Math.floor(h);
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      this.canvas.width = Math.floor(this.cssW * dpr);
      this.canvas.height = Math.floor(this.cssH * dpr);
      this.canvas.style.width = `${this.cssW}px`;
      this.canvas.style.height = `${this.cssH}px`;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.scale = this.cssW / WORLD_W;

      this._bakeArenaBackground(dpr);
    }

    _clientToWorld(cx, cy) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((cx - rect.left) / rect.width) * WORLD_W,
        y: ((cy - rect.top) / rect.height) * WORLD_H
      };
    }

    _bakeArenaBackground(dpr) {
      const bg = this.offscreenBg;
      bg.width = Math.floor(this.cssW * dpr);
      bg.height = Math.floor(this.cssH * dpr);
      const g = bg.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const s = this.scale;
      const themeKey = (this.rival && this.rival.theme) || 'meadow';
      const themes = {
        meadow: { g1: '#4f8a42', g2: '#5ca34c', g3: '#589d49', g4: '#447a38', patch: 'rgba(255,250,200,0.055)', laneEdge: '#9c8359', laneFill: '#d8c297', riverA: '#1f6f99', riverB: '#2b95c4', shrubA: '#2d5c2b', shrubB: '#3d7839' },
        swamp: { g1: '#2f5e42', g2: '#39734f', g3: '#356a49', g4: '#264d36', patch: 'rgba(180,255,210,0.05)', laneEdge: '#6b5e45', laneFill: '#a69878', riverA: '#1a5f63', riverB: '#247f85', shrubA: '#1e422b', shrubB: '#2c5c3e' },
        volcano: { g1: '#4a3531', g2: '#5c413b', g3: '#523833', g4: '#3b2824', patch: 'rgba(255,140,80,0.05)', laneEdge: '#3f2e2b', laneFill: '#7a635d', riverA: '#b43b12', riverB: '#ea580c', shrubA: '#33221f', shrubB: '#4f2c22' },
        ice: { g1: '#8cb8d6', g2: '#a8cde6', g3: '#9bc4e0', g4: '#7ba7c7', patch: 'rgba(255,255,255,0.16)', laneEdge: '#64748b', laneFill: '#dbeafe', riverA: '#0284c7', riverB: '#38bdf8', shrubA: '#385f7a', shrubB: '#e0f2fe' },
        desert: { g1: '#c49654', g2: '#d9ad68', g3: '#cfa15d', g4: '#b08242', patch: 'rgba(255,245,205,0.09)', laneEdge: '#855828', laneFill: '#ebd29d', riverA: '#0369a1', riverB: '#0ea5e9', shrubA: '#4d6b2a', shrubB: '#73913b' },
        obsidian: { g1: '#231f3b', g2: '#2e294e', g3: '#292446', g4: '#1c1830', patch: 'rgba(192,132,252,0.06)', laneEdge: '#4c1d95', laneFill: '#6d5e91', riverA: '#4c1d95', riverB: '#7c3aed', shrubA: '#17122b', shrubB: '#3b2c63' }
      };
      const pal = themes[themeKey] || themes.meadow;

      // Arena floor gradient
      const grad = g.createLinearGradient(0, 0, 0, this.cssH);
      grad.addColorStop(0, pal.g1);
      grad.addColorStop(0.45, pal.g2);
      grad.addColorStop(0.55, pal.g3);
      grad.addColorStop(1, pal.g4);
      g.fillStyle = grad;
      g.fillRect(0, 0, this.cssW, this.cssH);

      // Subtle checkerboard turf/tile patches
      for (let ty = 0; ty < WORLD_H; ty += 2) {
        for (let tx = 0; tx < WORLD_W; tx += 2) {
          if ((tx / 2 + ty / 2) % 2 === 0) {
            g.fillStyle = pal.patch;
            g.fillRect(tx * s, ty * s, 2 * s, 2 * s);
          }
        }
      }

      // Stone/dirt lane paths
      const drawLane = (x1, y1, x2, y2, w) => {
        g.save();
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.strokeStyle = pal.laneEdge;
        g.lineWidth = (w + 0.28) * s;
        g.beginPath(); g.moveTo(x1 * s, y1 * s); g.lineTo(x2 * s, y2 * s); g.stroke();
        g.strokeStyle = pal.laneFill;
        g.lineWidth = w * s;
        g.beginPath(); g.moveTo(x1 * s, y1 * s); g.lineTo(x2 * s, y2 * s); g.stroke();
        g.restore();
      };
      drawLane(BRIDGE_L.cx, 8.6, BRIDGE_L.cx, 22.8, 1.55);
      drawLane(BRIDGE_R.cx, 8.6, BRIDGE_R.cx, 22.8, 1.55);
      drawLane(BRIDGE_L.cx, 22.8, 9.0, 26.0, 1.4);
      drawLane(BRIDGE_R.cx, 22.8, 9.0, 26.0, 1.4);
      drawLane(BRIDGE_L.cx, 8.6, 9.0, 5.2, 1.4);
      drawLane(BRIDGE_R.cx, 8.6, 9.0, 5.2, 1.4);

      // Decorative pavers along paths
      g.fillStyle = 'rgba(255, 245, 220, 0.32)';
      for (let py = 3.5; py < 26.5; py += 1.4) {
        if (py > 13.6 && py < 16.4) continue;
        g.beginPath();
        g.ellipse((BRIDGE_L.cx + ((py * 7) % 1 - 0.5) * 0.6) * s, py * s, 0.22 * s, 0.14 * s, 0.2, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.ellipse((BRIDGE_R.cx + ((py * 5) % 1 - 0.5) * 0.6) * s, py * s, 0.22 * s, 0.14 * s, -0.2, 0, Math.PI * 2);
        g.fill();
      }

      // Grass/rune/dune details
      for (let i = 0; i < 65; i++) {
        const fx = ((i * 73.1) % 16.6) + 0.7;
        const fy = ((i * 41.9) % 27.6) + 1.2;
        if (fy > RIVER_TOP - 0.5 && fy < RIVER_BOT + 0.5) continue;
        if (Math.abs(fx - BRIDGE_L.cx) < 1.2 || Math.abs(fx - BRIDGE_R.cx) < 1.2) continue;
        g.fillStyle = 'rgba(25, 35, 45, 0.22)';
        g.fillRect(fx * s, fy * s, 0.16 * s, 0.26 * s);
        if (i % 5 === 0) {
          g.fillStyle = themeKey === 'ice' ? '#ffffff' : (themeKey === 'obsidian' ? '#e879f9' : (themeKey === 'volcano' ? '#fb923c' : (i % 10 === 0 ? '#fff5c2' : '#ffd1dc')));
          g.beginPath();
          g.arc((fx + 0.08) * s, fy * s, 0.11 * s, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Riverbanks
      g.fillStyle = '#735b3c';
      g.fillRect(0, (RIVER_TOP - 0.26) * s, this.cssW, (RIVER_BOT - RIVER_TOP + 0.52) * s);
      g.fillStyle = '#9c8057';
      g.fillRect(0, (RIVER_TOP - 0.12) * s, this.cssW, (RIVER_BOT - RIVER_TOP + 0.24) * s);

      // River base gradient
      const rGrad = g.createLinearGradient(0, RIVER_TOP * s, 0, RIVER_BOT * s);
      rGrad.addColorStop(0, pal.riverA);
      rGrad.addColorStop(0.5, pal.riverB);
      rGrad.addColorStop(1, pal.riverA);
      g.fillStyle = rGrad;
      g.fillRect(0, RIVER_TOP * s, this.cssW, (RIVER_BOT - RIVER_TOP) * s);

      // Two sturdy stone & plank bridges
      const drawBridge = (b) => {
        const bx = b.x1 * s;
        const bw = (b.x2 - b.x1) * s;
        const by = (RIVER_TOP - 0.38) * s;
        const bh = (RIVER_BOT - RIVER_TOP + 0.76) * s;
        g.fillStyle = 'rgba(10, 35, 50, 0.36)';
        g.fillRect(bx + 0.18 * s, by + 0.28 * s, bw, bh);
        g.fillStyle = '#8b5e34';
        g.fillRect(bx, by, bw, bh);
        g.strokeStyle = '#5c3c1e';
        g.lineWidth = Math.max(1, 0.08 * s);
        for (let py = RIVER_TOP - 0.2; py <= RIVER_BOT + 0.2; py += 0.38) {
          g.beginPath(); g.moveTo(bx, py * s); g.lineTo(bx + bw, py * s); g.stroke();
        }
        g.fillStyle = '#b9b4a8';
        g.fillRect(bx - 0.14 * s, by, 0.26 * s, bh);
        g.fillRect(bx + bw - 0.12 * s, by, 0.26 * s, bh);
        g.fillStyle = '#e3dfd5';
        for (let py = RIVER_TOP - 0.2; py <= RIVER_BOT + 0.25; py += 0.75) {
          g.fillRect(bx - 0.14 * s, py * s, 0.26 * s, 0.22 * s);
          g.fillRect(bx + bw - 0.12 * s, py * s, 0.26 * s, 0.22 * s);
        }
      };
      drawBridge(BRIDGE_L);
      drawBridge(BRIDGE_R);

      // Edge scenery framing the arena
      g.fillStyle = pal.shrubA;
      for (let i = 0; i < 15; i++) {
        const y = (i * 2.1 + 0.6) * s;
        if (i * 2.1 > RIVER_TOP - 1 && i * 2.1 < RIVER_BOT + 0.6) continue;
        g.beginPath(); g.arc(0.15 * s, y, 0.65 * s, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc((WORLD_W - 0.15) * s, y, 0.65 * s, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = pal.shrubB;
      for (let i = 0; i < 15; i++) {
        const y = (i * 2.1 + 0.45) * s;
        if (i * 2.1 > RIVER_TOP - 1 && i * 2.1 < RIVER_BOT + 0.6) continue;
        g.beginPath(); g.arc(0.05 * s, y, 0.42 * s, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc((WORLD_W - 0.05) * s, y, 0.42 * s, 0, Math.PI * 2); g.fill();
      }
    }

    _render() {
      const ctx = this.ctx;
      const s = this.scale;
      ctx.save();

      if (this.shakeTime > 0) {
        const mag = this.shakeMag * (this.shakeTime / 0.45);
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      // Draw pre-baked arena
      ctx.drawImage(this.offscreenBg, 0, 0, this.cssW, this.cssH);

      // Animated river ripples
      ctx.save();
      ctx.strokeStyle = 'rgba(210, 245, 255, 0.36)';
      ctx.lineWidth = Math.max(1.2, 0.09 * s);
      ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const rx = ((i * 2.1 + this.envTime * 1.15) % (WORLD_W + 2)) - 1;
        const ry = RIVER_TOP + 0.35 + (i % 4) * 0.45;
        if (rx > BRIDGE_L.x1 - 0.4 && rx < BRIDGE_L.x2 + 0.4) continue;
        if (rx > BRIDGE_R.x1 - 0.4 && rx < BRIDGE_R.x2 + 0.4) continue;
        ctx.beginPath();
        ctx.moveTo(rx * s, ry * s);
        ctx.lineTo((rx + 0.85) * s, ry * s);
        ctx.stroke();
      }
      ctx.restore();

      // Active Rage spell ground zones
      if (this.rageZones && this.rageZones.length) {
        for (const rz of this.rageZones) {
          const fade = Math.min(1, rz.life / 0.8);
          ctx.save();
          ctx.beginPath();
          ctx.arc(rz.x * s, rz.y * s, rz.radius * s, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(168, 85, 247, ${0.18 * fade})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(216, 180, 254, ${0.85 * fade})`;
          ctx.lineWidth = 2.4;
          ctx.setLineDash([8, 4]);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Deployment zone overlay when card selected
      if (this.selectedSlot >= 0 && this.mode === 'battle') {
        const def = CARD_DEFS[this.hand[this.selectedSlot]];
        if (def && def.type !== 'spell') {
          ctx.fillStyle = 'rgba(59, 130, 246, 0.16)';
          ctx.fillRect(0.6 * s, (RIVER_BOT + 0.35) * s, (WORLD_W - 1.2) * s, (WORLD_H - RIVER_BOT - 1.15) * s);
          ctx.strokeStyle = 'rgba(147, 197, 253, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 5]);
          ctx.strokeRect(0.6 * s, (RIVER_BOT + 0.35) * s, (WORLD_W - 1.2) * s, (WORLD_H - RIVER_BOT - 1.15) * s);
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = 'rgba(251, 146, 60, 0.08)';
          ctx.fillRect(0, 0, this.cssW, this.cssH);
        }

        if (this.hoverWorld && def) {
          const valid = this._isValidDeploy(def, this.hoverWorld.x, this.hoverWorld.y, 'player');
          const hx = this.hoverWorld.x * s;
          const hy = this.hoverWorld.y * s;
          const rad = (def.type === 'spell' ? def.splash : (def.range > 2 ? def.range : 1.0)) * s;
          ctx.beginPath();
          ctx.arc(hx, hy, rad, 0, Math.PI * 2);
          ctx.fillStyle = valid ? (def.type === 'spell' ? 'rgba(249, 115, 22, 0.24)' : 'rgba(59, 130, 246, 0.2)') : 'rgba(239, 68, 68, 0.25)';
          ctx.fill();
          ctx.strokeStyle = valid ? (def.type === 'spell' ? '#fb923c' : '#93c5fd') : '#f87171';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(hx, hy, 0.52 * s, 0, Math.PI * 2);
          ctx.fillStyle = valid ? 'rgba(255, 255, 255, 0.45)' : 'rgba(239, 68, 68, 0.5)';
          ctx.fill();
        }
      }

      // Spell target telegraphs on ground
      for (const sp of this.spells) {
        const prog = Math.min(1, sp.t / sp.dur);
        ctx.save();
        ctx.beginPath();
        ctx.arc(sp.tx * s, sp.ty * s, sp.splash * s, 0, Math.PI * 2);
        ctx.fillStyle = sp.id === 'bolafogo' ? `rgba(249, 115, 22, ${0.12 + prog * 0.2})` : `rgba(96, 165, 250, ${0.1 + prog * 0.16})`;
        ctx.fill();
        ctx.strokeStyle = sp.id === 'bolafogo' ? '#fb923c' : '#93c5fd';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // Draw destroyed tower rubble first
      for (const tw of this.towers) {
        if (!tw.alive) this._drawRubble(tw);
      }

      // Depth-sort live towers and units by Y for natural 2.5D overlap
      const renderables = [];
      for (const tw of this.towers) {
        if (tw.alive) renderables.push({ kind: 'tower', y: tw.y + 0.2, ref: tw });
      }
      for (const u of this.units) {
        renderables.push({ kind: 'unit', y: u.y, ref: u });
      }
      renderables.sort((a, b) => a.y - b.y);
      for (const item of renderables) {
        if (item.kind === 'tower') this._drawTower(item.ref);
        else this._drawUnit(item.ref);
      }

      // Active Inferno Tower lava beams
      if (this.activeBeams && this.activeBeams.length) {
        for (const bm of this.activeBeams) {
          ctx.save();
          ctx.strokeStyle = '#ff6b1a';
          ctx.lineWidth = (0.14 + bm.ramp * 0.34) * s;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bm.x1 * s, bm.y1 * s);
          ctx.lineTo(bm.x2 * s, bm.y2 * s);
          ctx.stroke();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = Math.max(1.8, (0.05 + bm.ramp * 0.14) * s);
          ctx.beginPath();
          ctx.moveTo(bm.x1 * s, bm.y1 * s);
          ctx.lineTo(bm.x2 * s, bm.y2 * s);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Projectiles
      for (const p of this.projectiles) {
        const px = p.x * s;
        const py = p.y * s;
        const ang = Math.atan2(p.ty - p.y, p.tx - p.x);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        if (p.kind === 'fireorb') {
          ctx.beginPath();
          ctx.arc(0, 0, 0.28 * s, 0, Math.PI * 2);
          ctx.fillStyle = '#ff6b1a';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(0.06 * s, 0, 0.15 * s, 0, Math.PI * 2);
          ctx.fillStyle = '#fff08a';
          ctx.fill();
        } else if (p.kind === 'healorb') {
          ctx.beginPath();
          ctx.arc(0, 0, 0.24 * s, 0, Math.PI * 2);
          ctx.fillStyle = '#4ade80';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(0.05 * s, 0, 0.13 * s, 0, Math.PI * 2);
          ctx.fillStyle = '#fef08a';
          ctx.fill();
        } else if (p.kind === 'cannonball') {
          ctx.beginPath();
          ctx.arc(0, 0, 0.24 * s, 0, Math.PI * 2);
          ctx.fillStyle = '#1e293b';
          ctx.fill();
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          ctx.strokeStyle = '#5c3c1e';
          ctx.lineWidth = Math.max(1.8, 0.1 * s);
          ctx.beginPath();
          ctx.moveTo(-0.34 * s, 0);
          ctx.lineTo(0.32 * s, 0);
          ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(0.42 * s, 0);
          ctx.lineTo(0.2 * s, -0.13 * s);
          ctx.lineTo(0.2 * s, 0.13 * s);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Flying spells (meteors / rain of arrows)
      for (const sp of this.spells) {
        const prog = Math.min(1, sp.t / sp.dur);
        if (sp.id === 'bolafogo') {
          const mx = (sp.sx + (sp.tx - sp.sx) * prog) * s;
          const my = (sp.sy + (sp.ty - sp.sy) * prog - Math.sin(prog * Math.PI) * 3.2) * s;
          ctx.save();
          ctx.beginPath();
          ctx.arc(mx, my, 0.58 * s, 0, Math.PI * 2);
          ctx.fillStyle = '#ff6b1a';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(mx, my, 0.34 * s, 0, Math.PI * 2);
          ctx.fillStyle = '#fef08a';
          ctx.fill();
          ctx.restore();
        } else {
          // Falling arrow streaks
          ctx.save();
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2;
          for (let k = 0; k < 10; k++) {
            const ang = (k / 10) * Math.PI * 2 + 0.3;
            const r = (0.4 + (k % 3) * 0.9) * s;
            const ax = sp.tx * s + Math.cos(ang) * r;
            const ay = sp.ty * s + Math.sin(ang) * r * 0.85 - (1 - prog) * 4.5 * s;
            ctx.beginPath();
            ctx.moveTo(ax - 0.15 * s, ay - 0.65 * s);
            ctx.lineTo(ax, ay);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Particles
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (p.kind === 'ring') {
          ctx.beginPath();
          ctx.arc(p.x * s, p.y * s, p.r * s, 0, Math.PI * 2);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(2, 0.22 * s * alpha);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x * s, p.y * s, p.size * s, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
        }
        ctx.restore();
      }

      // Floating damage/status texts
      for (const f of this.floatTexts) {
        const alpha = Math.max(0, f.life / f.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `900 ${Math.round(f.scale * s * 0.85)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.lineWidth = 3;
        ctx.strokeText(f.text, f.x * s, f.y * s);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x * s, f.y * s);
        ctx.restore();
      }

      ctx.restore();
    }

    _drawRubble(tw) {
      const ctx = this.ctx;
      const s = this.scale;
      const x = tw.x * s;
      const y = tw.y * s;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(x, y + 0.1 * s, tw.r * 0.95 * s, tw.r * 0.65 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      const stones = [[-0.5, 0.1, 0.36], [0.4, 0.2, 0.3], [0.05, -0.35, 0.38], [-0.35, -0.3, 0.26], [0.5, -0.25, 0.22]];
      stones.forEach(([ox, oy, sr], idx) => {
        ctx.fillStyle = idx % 2 === 0 ? '#7e7a70' : '#9c9689';
        ctx.beginPath();
        ctx.arc(x + ox * tw.r * s, y + oy * tw.r * s, sr * tw.r * s, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    _drawTower(tw) {
      const ctx = this.ctx;
      const s = this.scale;
      const x = tw.x * s;
      const y = tw.y * s;
      const isKing = tw.kind === 'king';
      const w = (isKing ? 2.45 : 1.95) * s;
      const h = (isKing ? 2.2 : 2.0) * s;

      if (this._drawTowerSprite(tw, ctx, s, x, y, isKing)) return;
      const teamMain = tw.side === 'player' ? '#2157b2' : (this.rival.banner || '#b82d32');
      const teamLight = tw.side === 'player' ? '#4d8ef0' : '#e05257';

      ctx.save();
      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(x + 0.18 * s, y + 0.36 * s, w * 0.56, w * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stone base plinth
      ctx.fillStyle = tw.hitFlash > 0.2 ? '#fff4d6' : '#a8a293';
      ctx.strokeStyle = '#47433b';
      ctx.lineWidth = Math.max(1.5, 0.1 * s);
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h * 0.72, w, h * 0.92, 0.25 * s);
      ctx.fill();
      ctx.stroke();

      // Upper battlements wall
      ctx.fillStyle = tw.hitFlash > 0.2 ? '#ffffff' : '#cec8ba';
      ctx.beginPath();
      ctx.roundRect(x - w * 0.56, y - h * 0.92, w * 1.12, h * 0.36, 0.14 * s);
      ctx.fill();
      ctx.stroke();

      // Crenellations
      const merlons = isKing ? 4 : 3;
      const mw = (w * 1.12) / (merlons * 2 - 1);
      for (let i = 0; i < merlons; i++) {
        ctx.fillStyle = '#ddd7ca';
        ctx.fillRect(x - w * 0.56 + i * mw * 2, y - h * 1.08, mw, h * 0.2);
        ctx.strokeRect(x - w * 0.56 + i * mw * 2, y - h * 1.08, mw, h * 0.2);
      }

      // Team banner cloth on front face
      ctx.fillStyle = teamMain;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.26, y - h * 0.56);
      ctx.lineTo(x + w * 0.26, y - h * 0.56);
      ctx.lineTo(x + w * 0.26, y - h * 0.08);
      ctx.lineTo(x, y + h * 0.06);
      ctx.lineTo(x - w * 0.26, y - h * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffd666';
      ctx.lineWidth = Math.max(1.2, 0.08 * s);
      ctx.stroke();

      // Roof / Spire or Crown for King Fortress
      if (isKing) {
        ctx.fillStyle = teamMain;
        ctx.beginPath();
        ctx.moveTo(x - w * 0.38, y - h * 0.92);
        ctx.lineTo(x, y - h * 1.32);
        ctx.lineTo(x + w * 0.38, y - h * 0.92);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffd666';
        ctx.stroke();
        // Little crown emblem
        ctx.font = `${Math.round(0.75 * s)}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👑', x, y - h * 0.28);
      } else {
        // Archer silhouette on top
        ctx.fillStyle = teamLight;
        ctx.beginPath();
        ctx.arc(x, y - h * 1.12, 0.24 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#261a10';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Waving flag atop spire
      const wave = Math.sin(this.envTime * 5 + x) * 0.1 * s;
      const fx = x;
      const fy = y - h * (isKing ? 1.32 : 1.15);
      ctx.strokeStyle = '#f5c542';
      ctx.lineWidth = Math.max(1.5, 0.09 * s);
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx, fy - 0.52 * s);
      ctx.stroke();
      ctx.fillStyle = teamLight;
      ctx.beginPath();
      ctx.moveTo(fx, fy - 0.52 * s);
      ctx.lineTo(fx + 0.56 * s, fy - 0.38 * s + wave);
      ctx.lineTo(fx, fy - 0.22 * s);
      ctx.closePath();
      ctx.fill();

      // Tower HP bar
      const bw = w * 0.96;
      const bh = Math.max(5, 0.24 * s);
      const bx = x - bw / 2;
      const by = y - h * (isKing ? 1.62 : 1.48);
      const ratio = Math.max(0, tw.hp / tw.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = tw.side === 'player' ? '#4ca3ff' : '#ef4444';
      ctx.fillRect(bx, by, bw * ratio, bh);
      ctx.fillStyle = '#fff';
      ctx.font = `800 ${Math.max(9, Math.round(0.32 * s))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(Math.ceil(tw.hp)), x, by - 2);

      ctx.restore();
    }

    _drawUnit(u) {
      const ctx = this.ctx;
      const s = this.scale;
      const pop = u.spawnPop > 0 ? 1 + Math.sin((u.spawnPop / 0.28) * Math.PI) * 0.28 : 1;
      const bob = Math.abs(Math.sin(u.walkPhase)) * 0.14 * s;
      const x = u.x * s;
      const y = u.y * s;
      const r = u.radius * s * pop;

      if (this._drawUnitSprite(u, ctx, s, x, y, r, pop)) return;
      const team = u.side === 'player' ? '#2157b2' : '#c02d32';
      const teamBright = u.side === 'player' ? '#5ea0ff' : '#f06469';

      ctx.save();
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.35, r * 0.85, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      // Charge aura for Cavaleiro
      if (u.charging) {
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y - bob, r * 1.18, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.translate(x, y - bob);

      const lunge = u.atkAnim > 0 ? Math.sin(u.atkAnim * Math.PI) * 0.28 * s : 0;
      ctx.translate(Math.cos(u.facing) * lunge, Math.sin(u.facing) * lunge);

      const bodyFill = u.hitFlash > 0.2 ? '#ffffff' : team;
      ctx.strokeStyle = '#1f160e';
      ctx.lineWidth = Math.max(1.4, 0.08 * s);

      if (u.cardId === 'gigante') {
        // Broad shoulders + boulder tunic + hammer
        ctx.fillStyle = u.hitFlash > 0.2 ? '#fff' : '#8d5524';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Team sash
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        ctx.arc(0, r * 0.1, r * 0.68, 0, Math.PI);
        ctx.fill();
        // Head
        ctx.fillStyle = '#e6b286';
        ctx.beginPath();
        ctx.arc(0, -r * 0.24, r * 0.46, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Hammer
        ctx.fillStyle = '#64748b';
        ctx.fillRect(r * 0.62, -r * 0.65, r * 0.56, r * 0.46);
        ctx.strokeRect(r * 0.62, -r * 0.65, r * 0.56, r * 0.46);
      } else if (u.cardId === 'cavaleiro') {
        // Armored mount oval + rider helm + plume
        ctx.fillStyle = u.hitFlash > 0.2 ? '#fff' : '#6b4226';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.1, r * 1.05, r * 0.68, u.facing, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        ctx.arc(0, -r * 0.12, r * 0.56, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(0, -r * 0.26, r * 0.36, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Red/blue plume
        ctx.fillStyle = teamBright;
        ctx.beginPath();
        ctx.arc(-r * 0.18, -r * 0.54, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else if (u.cardId === 'mago') {
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Wizard hat
        ctx.fillStyle = u.side === 'player' ? '#1e3a8a' : '#7f1d1d';
        ctx.beginPath();
        ctx.arc(0, -r * 0.1, r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd666';
        ctx.stroke();
        // Glowing orb
        ctx.fillStyle = '#ff922b';
        ctx.beginPath();
        ctx.arc(r * 0.72, -r * 0.2, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
      } else if (u.cardId === 'arqueira') {
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Hood / hair
        ctx.fillStyle = u.side === 'player' ? '#7dd3fc' : '#fca5a5';
        ctx.beginPath();
        ctx.arc(0, -r * 0.18, r * 0.44, 0, Math.PI * 2);
        ctx.fill();
        // Bow arc
        ctx.strokeStyle = '#8b5e34';
        ctx.lineWidth = Math.max(1.8, 0.1 * s);
        ctx.beginPath();
        ctx.arc(r * 0.35, 0, r * 0.55, -0.9, 0.9);
        ctx.stroke();
      } else if (u.cardId === 'barbaros') {
        ctx.fillStyle = u.hitFlash > 0.2 ? '#fff' : '#d69e66';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Golden mane/beard
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, -r * 0.18, r * 0.5, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Team belt
        ctx.fillStyle = bodyFill;
        ctx.fillRect(-r * 0.55, r * 0.15, r * 1.1, r * 0.3);
        // Battle axe
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(r * 0.72, -r * 0.2, r * 0.32, -1.2, 1.2);
        ctx.fill();
      } else if (u.cardId === 'valquiria') {
        // Spinning axe whirlwind warrior
        ctx.fillStyle = u.hitFlash > 0.2 ? '#fff' : '#fb923c';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(0, -r * 0.16, r * 0.45, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        const axeAng = u.atkAnim > 0 ? this.envTime * 18 : u.facing;
        ctx.save();
        ctx.rotate(axeAng);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = Math.max(2.2, 0.14 * s);
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.15, -0.8, 0.8);
        ctx.stroke();
        ctx.restore();
      } else if (u.cardId === 'curandeira') {
        // Angelic support healer with wings and golden aura
        ctx.fillStyle = '#a7f3d0';
        ctx.beginPath();
        ctx.ellipse(-r * 0.65, -r * 0.1, r * 0.55, r * 0.28, -0.5, 0, Math.PI * 2);
        ctx.ellipse(r * 0.65, -r * 0.1, r * 0.55, r * 0.28, 0.5, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-r * 0.16, -r * 0.45, r * 0.32, r * 0.9);
        ctx.fillRect(-r * 0.45, -r * 0.16, r * 0.9, r * 0.32);
      } else if (u.cardId === 'golem') {
        // Heavy crystal-core rock colossus (or Mini-Golem)
        ctx.fillStyle = u.hitFlash > 0.2 ? '#fff' : '#64748b';
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const vx = Math.cos(a) * r * 1.05;
          const vy = Math.sin(a) * r * 0.95;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = u.side === 'player' ? '#38bdf8' : '#d946ef';
        ctx.beginPath();
        ctx.arc(-r * 0.25, -r * 0.2, r * 0.18, 0, Math.PI * 2);
        ctx.arc(r * 0.25, -r * 0.2, r * 0.18, 0, Math.PI * 2);
        ctx.fill();
      } else if (u.cardId === 'canhao') {
        // Timber turret base & rotating iron barrel
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.rotate(u.facing);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-r * 0.2, -r * 0.26, r * 1.25, r * 0.52);
        ctx.strokeStyle = teamBright;
        ctx.strokeRect(-r * 0.2, -r * 0.26, r * 1.25, r * 0.52);
        ctx.restore();
      } else if (u.cardId === 'torre_inferno') {
        // Obsidian inferno tower spire + blazing magma core
        ctx.fillStyle = '#27272a';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        ctx.arc(0, -r * 0.1, r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = u.beamRamp > 0.35 ? '#fef08a' : '#f97316';
        ctx.beginPath();
        ctx.arc(0, -r * 0.28, r * (0.36 + (u.beamRamp || 0) * 0.16), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fb923c';
        ctx.stroke();
      } else {
        // Guerreiro with shield & sword
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(0, -r * 0.18, r * 0.48, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Gold-rimmed shield
        ctx.fillStyle = teamBright;
        ctx.strokeStyle = '#ffd666';
        ctx.beginPath();
        ctx.arc(-r * 0.65, r * 0.08, r * 0.42, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Sword blade
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = Math.max(2, 0.12 * s);
        ctx.beginPath();
        ctx.moveTo(r * 0.45, r * 0.1);
        ctx.lineTo(r * 1.15, -r * 0.55);
        ctx.stroke();
      }

      // Star Evolution golden ring & Boss crown
      if (u.stars > 0 && !u.isBoss) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = Math.max(1.5, 0.08 * s);
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (u.isBoss) {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = Math.max(2.5, 0.13 * s);
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();

      // Health bar if damaged, Boss, Building, or Heavy tank
      if (u.hp < u.maxHp || u.cardId === 'gigante' || u.cardId === 'golem' || u.isBoss || u.isBuilding) {
        const bw = Math.max(20, r * (u.isBoss ? 2.5 : 2.0));
        const bh = Math.max(3.8, (u.isBoss ? 0.24 : 0.16) * s);
        const bx = x - bw / 2;
        const by = y - r - (u.isBuilding ? 0 : bob) - bh - 4;
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = u.side === 'player' ? '#4ca3ff' : (u.isBoss ? '#f59e0b' : '#ef4444');
        ctx.fillRect(bx, by, bw * Math.max(0, u.hp / u.maxHp), bh);
        if (u.stars > 0 || u.isBoss) {
          ctx.fillStyle = '#fef08a';
          ctx.font = `900 ${Math.max(9, Math.round(0.32 * s))}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(u.isBoss ? `👹 ${u.bossLabel || 'BOSS'}` : '★'.repeat(u.stars), x, by - 3);
        }
      }
    }

    _drawTintedFlash(ctx, img, x, y, w, h, alpha) {
      if (!img || alpha <= 0.01) return;
      const tc = this._tintCanvas;
      const cw = Math.max(2, Math.ceil(w));
      const ch = Math.max(2, Math.ceil(h));
      if (tc.width < cw) tc.width = cw;
      if (tc.height < ch) tc.height = ch;
      const tctx = tc.getContext('2d');
      tctx.clearRect(0, 0, cw, ch);
      tctx.globalCompositeOperation = 'source-over';
      tctx.drawImage(img, 0, 0, cw, ch);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = '#ffffff';
      tctx.fillRect(0, 0, cw, ch);
      tctx.globalCompositeOperation = 'source-over';

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(tc, 0, 0, cw, ch, x, y, w, h);
      ctx.restore();
    }

    _drawTowerSprite(tw, ctx, s, x, y, isKing) {
      const bank = this.sprites && this.sprites.towers;
      if (!bank) return false;
      const sideKey = tw.side === 'player' ? 'blue' : 'red';
      const sprKey = isKing ? `${sideKey}_king_${tw.active ? 1 : 0}` : `${sideKey}_archer`;
      const img = bank[sprKey];
      if (!img || !img.complete || img.naturalWidth <= 0) return false;

      const dh = (isKing ? 4.55 : 3.85) * s;
      const dw = dh * (img.naturalWidth / img.naturalHeight);
      const baseY = y + (isKing ? 1.40 : 1.05) * s;
      const recoil = tw.atkAnim > 0 ? Math.sin(tw.atkAnim * Math.PI) * 0.08 * s : 0;
      const drawX = x - dw / 2;
      const drawY = baseY - dh - recoil;

      // Ground shadow & subtle team aura
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(x, baseY - dh * 0.04, dw * 0.41, dh * 0.085, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isKing && tw.active) {
        ctx.strokeStyle = tw.side === 'player' ? 'rgba(96, 165, 250, 0.72)' : 'rgba(248, 113, 113, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(x, baseY - dh * 0.05, dw * 0.45, dh * 0.1, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, drawX, drawY, dw, dh);
      ctx.restore();

      if (tw.hitFlash > 0) {
        this._drawTintedFlash(ctx, img, drawX, drawY, dw, dh, Math.min(0.62, tw.hitFlash * 0.62));
      }

      // Crisp Clash-style tower HP bar anchored cleanly above spire
      const bw = (isKing ? 2.55 : 2.1) * s;
      const bh = Math.max(6, 0.28 * s);
      const bx = x - bw / 2;
      const by = Math.max(4, drawY - bh - 3);
      const pct = Math.max(0, tw.hp / tw.maxHp);

      ctx.fillStyle = 'rgba(12, 16, 24, 0.85)';
      ctx.fillRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = tw.side === 'player' ? '#3b82f6' : '#ef4444';
      ctx.fillRect(bx, by, bw * pct, bh);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.fillRect(bx, by, bw * pct, Math.max(1.5, bh * 0.35));

      return true;
    }

    _drawUnitSprite(u, ctx, s, x, y, r, pop) {
      const bank = this.sprites && this.sprites.units && this.sprites.units[u.cardId];
      if (!bank) return false;

      let frameIdx = 0;
      if (u.atkAnim > 0.14) {
        frameIdx = 2;
      } else if (u.spawnPop > 0.10) {
        frameIdx = 3;
      } else {
        frameIdx = Math.floor(u.walkPhase / 2.6) % 2;
      }
      const img = bank[frameIdx] || bank[0];
      if (!img || !img.complete || img.naturalWidth <= 0) return false;

      const scaleMap = {
        arqueira: 2.18,
        barbaros: 2.30,
        guerreiro: 2.45,
        mago: 2.72,
        cavaleiro: 2.74,
        gigante: 3.32
      };
      const bossBoost = u.isBoss ? 1.36 : 1.0;
      const dh = (scaleMap[u.cardId] || 2.45) * s * pop * bossBoost;
      const dw = dh * (img.naturalWidth / img.naturalHeight);
      const groundY = y + r * 0.45;

      // Ground shadow + team ring
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(x, groundY + 1, r * 1.12, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = u.side === 'player' ? 'rgba(37, 99, 235, 0.26)' : (u.isBoss ? 'rgba(245, 158, 11, 0.34)' : 'rgba(220, 38, 38, 0.28)');
      ctx.strokeStyle = u.isBoss ? '#f59e0b' : (u.stars > 0 ? '#facc15' : (u.side === 'player' ? '#60a5fa' : '#f87171'));
      ctx.lineWidth = Math.max(1.5, (u.isBoss ? 0.13 : 0.085) * s);
      ctx.beginPath();
      ctx.ellipse(x, groundY, r * 1.08, r * 0.43, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (u.charging) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = Math.max(1.8, 0.1 * s);
        ctx.beginPath();
        ctx.ellipse(x, groundY, r * 1.28, r * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      const lunge = u.atkAnim > 0 ? Math.sin(u.atkAnim * Math.PI) * 0.16 * s : 0;
      const hop = Math.abs(Math.sin(u.walkPhase)) * 0.08 * s;
      const lx = x + Math.cos(u.facing) * lunge;
      const ly = groundY + Math.sin(u.facing) * lunge * 0.45 - hop;
      const flipX = Math.cos(u.facing) < -0.18;

      ctx.save();
      ctx.translate(lx, ly);
      if (flipX) ctx.scale(-1, 1);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -dw / 2, -dh, dw, dh);
      if (u.hitFlash > 0) {
        this._drawTintedFlash(ctx, img, -dw / 2, -dh, dw, dh, Math.min(0.65, u.hitFlash * 0.65));
      }
      ctx.restore();

      // Compact HP bar floating cleanly above unit head
      const bw = Math.max(22, r * (u.isBoss ? 2.8 : 2.35));
      const bh = Math.max(4, (u.isBoss ? 0.25 : 0.2) * s);
      const bx = lx - bw / 2;
      const by = Math.max(4, ly - dh * 0.92 - bh);
      const pct = Math.max(0, u.hp / u.maxHp);

      ctx.fillStyle = 'rgba(10, 14, 20, 0.84)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = u.side === 'player' ? '#4ca3ff' : (u.isBoss ? '#f59e0b' : '#ef4444');
      ctx.fillRect(bx, by, bw * pct, bh);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(bx, by, bw * pct, Math.max(1.2, bh * 0.35));

      if (u.stars > 0 || u.isBoss) {
        ctx.fillStyle = '#fef08a';
        ctx.font = `900 ${Math.max(9, Math.round(0.32 * s))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(u.isBoss ? `👹 ${u.bossLabel || 'BOSS'}` : '★'.repeat(u.stars), lx, Math.max(10, by - 3));
      }

      return true;
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.guerraApp = new GuerraDeClasGame();
  });
})();
