// Guerra de Clãs — Sistema Multilíngue (Português, English, Español)
(function (global) {
  'use strict';

  const LANG_STORAGE_KEY = 'guerra_de_clas_lang_v1';

  const LANGUAGES = [
    { code: 'pt-BR', short: 'PT', label: 'Português', flag: '🇧🇷' },
    { code: 'en', short: 'EN', label: 'English', flag: '🇺🇸' },
    { code: 'es', short: 'ES', label: 'Español', flag: '🇪🇸' }
  ];

  const TRANSLATIONS = {
    'pt-BR': {
      appTitle: 'Guerra de Clãs',
      pageTitle: 'Guerra de Clãs — Estratégia Medieval',
      subtitle: 'Conquiste pontes, derrube fortalezas e domine o vale.',
      tapToEdit: 'Toque para editar',
      chooseRival: 'Escolha o Clã Rival',
      crownsProgress: '{n} / {total} Coroas',
      crownsOf3: '{n} de 3 coroas',
      battleBtn: 'Batalhar',
      cardsBtn: 'Cartas',
      shopBtn: 'Loja π',
      chatBtn: 'Chat',
      friendsBtn: 'Amigos',
      helpBtn: 'Ajuda',
      loginBtn: 'Fazer Login',
      accountBtn: 'Conta',
      piConnectBtn: 'Entrar com Pi',
      homeAria: 'Menu principal',
      langSwitchAria: 'Mudar idioma (atual: Português)',
      soundToggleAria: 'Alternar som',
      closeAria: 'Fechar',
      pauseAria: 'Pausar jogo',
      goldTitle: 'Ouro',
      crownsTitle: 'Coroas conquistadas',

      // Battle HUD & Canvas
      phaseBattle: 'Batalha',
      phaseOvertime: 'Morte Súbita',
      nextLabel: 'Próx.',
      hintTroop: 'Toque ou solte na área azul para invocar',
      hintSpell: 'Feitiço: toque ou solte em qualquer ponto da arena',
      invalidArea: 'Área inválida!',
      chargeCallout: 'INVESTIDA!',
      bannerDoubleElixir: '⚡ ENERGIA 2×!',
      bannerOvertime: '🔥 MORTE SÚBITA!',
      bannerEnemyTower: '👑 TORRE INIMIGA DESTRUÍDA!',
      bannerLostTower: '⚠️ TORRE PERDIDA!',
      pauseTitle: 'Jogo Pausado',
      resumeBtn: 'Continuar Batalha',
      restartBtn: 'Reiniciar',
      quitBtn: 'Voltar ao Mapa',

      // Result
      victoryTotal: 'Vitória Total!',
      victory: 'Vitória!',
      drawTitle: 'Empate Épico!',
      defeatTitle: 'Derrota',
      resultWinSub: 'Você derrotou o Clã {name} ({p} × {e})',
      resultDrawSub: 'Batalha equilibrada contra {name} ({p} × {e})',
      resultLossSub: 'O Clã {name} resistiu ({p} × {e}). Melhore suas cartas!',
      rewardGoldChip: '+🪙 {amount} Ouro',
      rewardCrownsChip: '👑 {count} Coroas',
      playNextBtn: 'Enfrentar {name}',
      playAgainBtn: 'Batalhar Novamente',
      friendlyTag: 'Duelo Amistoso',

      // Deck & Upgrades
      deckTitle: 'Cartas & Melhorias',
      deckIntro: 'Melhore suas tropas e feitiços com o ouro das batalhas. Cada nível aumenta Vida e Dano em +12%.',
      energyCost: '💧 {cost} Energia',
      statDmg: 'Dano {v}',
      statArea: 'Área {v}',
      statHp: 'Vida {v}',
      maxLevel: 'Nível Máximo ⭐',
      upgradeBtn: 'Melhorar · 🪙 {cost}',
      doneBtn: 'Concluir',

      // Clan
      clanTitle: 'Meu Clã',
      clanNameLabel: 'Nome do Clã',
      emblemLegend: 'Emblema',
      cancelBtn: 'Cancelar',
      saveClanBtn: 'Salvar Clã',
      unlockEmblemToast: 'Desbloqueie o emblema {emb} na Loja π!',

      // Help
      helpTitle: 'Como Jogar',
      helpObjTitle: 'Objetivo',
      helpObjBody: 'Derrube as Torres de Arqueiros e a Fortaleza Real do clã inimigo antes do tempo acabar. Destruir a Fortaleza dá Vitória Total (3 Coroas) na hora!',
      helpEnergyTitle: 'Energia & Energia 2×',
      helpEnergyBody: 'Sua energia recarrega continuamente até 10. No último minuto e na Morte Súbita a recarga dobra para batalhas épicas!',
      helpControlsTitle: 'Controles',
      helpControlsBody: 'Arraste uma carta para o campo ou toque na carta e depois na arena. No computador, use as teclas 1–4, P (pausa) e M (som).',
      helpSpellsTitle: 'Tropas vs. Feitiços',
      helpSpellsBody: 'Tropas entram no seu lado do vale. Feitiços como Bola de Fogo e Saraivada podem ser lançados em qualquer lugar da arena!',
      gotItBtn: 'Entendi!',

      // Shop & Pi
      shopTitle: 'Loja do Clã',
      connectBtn: 'Conectar',
      switchBtn: 'Trocar',
      closeBtn: 'Fechar',
      shopPiDefault: 'Pi Network',
      shopConnectPrompt: 'Toque em Conectar para entrar com sua conta Pi.',
      shopDemoPrompt: 'Fora do Pi Browser ou sem servidor: teste a loja em modo demo.',
      shopMainnetRequired: 'Mainnet ativa: abra no Pi Browser para comprar com π (ou use Ouro em Baús).',
      shopDemoSub: 'Compras simuladas para teste fora do Pi Browser.',
      shopLiveSub: 'Carteira Pi conectada com aprovação segura no servidor.',
      shopBonusPrefix: '⭐ Bônus ativos:',
      shopBoostGold: '+{pct}% Ouro por batalha',
      shopVipFrame: 'Moldura VIP ativa',
      ownedCheck: 'Adquirido ✓',
      buyPiBtn: 'Comprar · π {price}',
      orGoldBtn: 'ou 🪙 {gold}',
      historySummary: 'Histórico de compras ({count})',
      historyEmpty: 'Nenhuma compra realizada ainda.',
      shopProcessing: 'Processando {name} na Pi Network...',
      shopCancelled: 'Compra cancelada. Nenhum valor foi cobrado.',
      shopUnlocked: '✅ {name} liberado! {notes}',
      shopOpened: '✅ {name} aberto! {notes}',
      shopDemoNote: ' (simulado em modo demo)',
      shopRecovered: 'Compra pendente recuperada: {name}!',
      shopDemoConnected: 'Conectado em Modo Demonstração. No Pi Browser usará sua carteira Pi real.',
      shopPiConnected: 'Conta Pi conectada: @{user}!',
      shopPiError: 'Não foi possível conectar com a Pi Network.',
      modeLiveTestnet: 'Pi Sandbox (Testnet)',
      modeLiveMainnet: 'Pi Network (Mainnet)',
      modePiNoBackend: 'Pi Browser (sem backend)',
      modePiBrowserRequired: 'Pi Browser (Mainnet)',
      modeServerDemo: 'Modo Demo (use Pi Browser p/ π)',
      modeStaticDemo: 'Modo Demonstração',

      // Auth / Login Modal
      authTitle: 'Conta & Login',
      authTabSignIn: 'Entrar',
      authTabSignUp: 'Criar Conta',
      authTabPi: 'Pi Network',
      authUsernameLabel: 'Nome de usuário',
      authUsernamePlaceholder: 'Ex.: GuerreiroBR',
      authPasswordLabel: 'Senha',
      authPasswordPlaceholder: 'Mínimo 6 caracteres',
      authShowPass: 'Mostrar',
      authHidePass: 'Ocultar',
      authSignInSubmit: 'Entrar na Conta',
      authSignUpSubmit: 'Criar Conta Agora',
      authPiDesc: 'Entre com 1 toque usando sua conta oficial da Pi Network para salvar progresso e comprar na Loja π.',
      authPiBtn: 'Entrar com Pi Network',
      authLoggedAs: 'Conectado como @{user}',
      authModeServer: 'Conta no Servidor',
      authModeLocal: 'Conta Local (Offline)',
      authModePi: 'Conta Pi Network',
      authModeGoogle: 'Conta Google',
      authModeFacebook: 'Conta Facebook',
      authModeX: 'Conta X (Twitter)',
      authSocialDivider: 'ou use sua conta social',
      authContinueGoogle: 'Continuar com Google',
      authContinueFacebook: 'Continuar com Facebook',
      authContinueX: 'Continuar com X (Twitter)',
      authSocialBack: '← Voltar',
      authSocialTitleGoogle: 'Entrar com Google',
      authSocialTitleFacebook: 'Entrar com Facebook',
      authSocialTitleX: 'Entrar com X (Twitter)',
      authSocialIdLabelEmail: 'E-mail ou nome da conta',
      authSocialIdPlaceholderGoogle: 'ex.: comandante@gmail.com',
      authSocialIdPlaceholderFacebook: 'ex.: joao.silva@fb.com ou João Silva',
      authSocialIdLabelX: '@usuário do X',
      authSocialIdPlaceholderX: 'ex.: @ComandanteX',
      authSocialNickLabel: 'Nome no jogo (opcional)',
      authSocialNickPlaceholder: 'Ex.: GuerreiroBR',
      authSocialSubmit: 'Continuar com {provider}',
      authSocialDemoNote: 'Modo rápido: vincula sua conta {provider} no jogo e gera seu código #GDC. Para login OAuth real na nuvem, configure Auth0 em pi-config.js.',
      authSocialSavedTitle: 'Contas {provider} recentes:',
      authSocialErrId: 'Informe um e-mail ou @usuário com pelo menos 3 caracteres.',
      authFriendCodeLabel: 'Seu código de amigo:',
      authCopyCode: 'Copiar',
      authCopied: 'Copiado!',
      authLogoutBtn: 'Sair da Conta',
      authLangLabel: 'Idioma do Jogo',
      authErrShortUser: 'O nome de usuário precisa ter entre 3 e 20 caracteres.',
      authErrShortPass: 'A senha precisa ter pelo menos 6 caracteres.',
      authErrBadCreds: 'Usuário ou senha incorretos.',
      authErrUserExists: 'Este nome de usuário já está em uso.',
      authErrServer: 'Servidor indisponível no momento. Tente novamente.',
      authPiOnlyRequired: 'Entre exclusivamente com sua conta da Pi Network pelo Pi Browser.',
      authSuccessLogin: 'Bem-vindo de volta, @{user}!',
      authSuccessRegister: 'Conta criada! Seu código de amigo é {code}.',

      // Live Chat
      chatTitle: 'Chat ao Vivo',
      chatTabGlobal: 'Global',
      chatTabClan: 'Clã',
      chatTabDm: 'Amigos',
      chatStatusLive: '● Ao Vivo (Servidor)',
      chatStatusLocal: '● Chat Local (Offline)',
      chatPlaceholder: 'Escreva no chat...',
      chatPlaceholderGlobal: 'Mensagem no Global...',
      chatPlaceholderClan: 'Mensagem pro clã...',
      chatPlaceholderDm: 'Mensagem privada...',
      chatSendBtn: 'Enviar',
      chatErrSend: 'Não foi possível enviar a mensagem.',
      chatPiLoginRequired: 'Entre com sua conta Pi Network para participar do Chat ao Vivo.',
      chatEmpty: 'Nenhuma mensagem ainda. Diga olá para os clãs!',
      chatSelectFriend: 'Selecione um amigo para conversar em privado:',
      chatNoFriendsYet: 'Adicione um amigo na aba Amigos para conversar aqui.',
      chatAddFriendTip: '+ Amigo',
      chatGuestLabel: 'Convidado',
      chatOnlineCount: '{n} online',

      // Friends
      friendsTitle: 'Amigos & Duelos',
      friendsMyCode: 'Seu código de amigo:',
      friendsSearchLabel: 'Adicionar por @nome ou código (#GDC-...)',
      friendsSearchPlaceholder: '@nome ou #GDC-V4L1',
      friendsAddBtn: 'Adicionar',
      friendsRequestsTitle: 'Pedidos Recebidos ({n})',
      friendsListTitle: 'Seus Amigos ({n})',
      friendsSuggestedTitle: 'Comandantes Sugeridos',
      friendsEmpty: 'Você ainda não adicionou amigos. Use a busca ou os comandantes sugeridos abaixo!',
      friendsPiLoginRequired: 'Entre com sua conta Pi Network para adicionar amigos e desafiar jogadores.',
      friendsAccept: 'Aceitar',
      friendsReject: 'Recusar',
      friendsChallenge: 'Desafiar',
      friendsChat: 'Chat',
      friendsRemove: 'Remover',
      friendsAddedToast: 'Pedido enviado para {name}!',
      friendsAcceptedToast: 'Agora vocês são amigos: {name}!',
      friendsAlreadyFriend: 'Este jogador já está na sua lista de amigos.',
      friendsNotFound: 'Jogador não encontrado. Tente #GDC-V4L1, #GDC-M3S7 ou @nome.',
      friendsSelfErr: 'Você não pode adicionar a si mesmo.',
      friendsOnline: 'Online',
      friendsOffline: 'Offline',
      friendsCrowns: '👑 {n} Coroas',

      // Rivals
      rivals: {
        lobo: { name: 'Lobo de Ferro', diff: 'Fácil', desc: 'Tropas diretas de infantaria e arqueiras.' },
        serpente: { name: 'Serpente Verde', diff: 'Médio', desc: 'Usa magos, cavalaria e chuvas de flechas.' },
        dragao: { name: 'Dragão Dourado', diff: 'Difícil', desc: 'Combina gigantes, magos e bolas de fogo.' }
      },

      // Cards
      cards: {
        guerreiro: { name: 'Guerreiro', desc: 'Escudo resistente e espada firme para segurar a linha.' },
        arqueira: { name: 'Arqueiras', desc: 'Dupla veloz que atira flechas à distância.' },
        cavaleiro: { name: 'Cavaleiro', desc: 'Avança rápido com investida que causa 2× dano no 1º golpe.' },
        mago: { name: 'Mago', desc: 'Dispara esferas de fogo que atingem grupos inteiros.' },
        gigante: { name: 'Gigante', desc: 'Tanque colossal que marcha direto contra torres.' },
        barbaros: { name: 'Bárbaros', desc: 'Trio feroz excelente para cercar gigantes e torres.' },
        bolafogo: { name: 'Bola de Fogo', desc: 'Explosão de fogo em área. Lançável em qualquer ponto!' },
        saraivada: { name: 'Saraivada', desc: 'Chuva larga de flechas que limpa arqueiras e bárbaros.' }
      },

      // Shop items
      shopItems: {
        ouro_500: { name: 'Punhado de Ouro', badge: 'Inicial', desc: '500 de Ouro imediato para melhorar suas primeiras tropas.' },
        ouro_1500: { name: 'Baú do Tesouro', badge: 'Popular', desc: '1.500 de Ouro com ótimo custo-benefício para subir o baralho.' },
        ouro_4000: { name: 'Cofre Real', badge: 'Melhor valor', desc: '4.000 de Ouro para maximizar guerreiros, magos e feitiços.' },
        bau_guerra: { name: 'Baú de Guerra', badge: 'Carta +1', desc: 'Evolui 1 carta aleatória (+1 nível) e ainda entrega 300 de Ouro.' },
        pacote_fundador: { name: 'Pacote Fundador', badge: 'Único', desc: '2.000 Ouro, emblema exclusivo ⚡ e +25% de Ouro nas batalhas!' },
        passe_cla: { name: 'Passe do Clã VIP', badge: 'VIP', desc: '3.000 Ouro, emblema 💎, moldura dourada e +50% Ouro permanente!' }
      }
    },

    en: {
      appTitle: 'Clan Valley War',
      pageTitle: 'Clan Valley War — Medieval Strategy',
      subtitle: 'Hold the bridges, topple fortresses, and rule the valley.',
      tapToEdit: 'Tap to edit',
      chooseRival: 'Choose Rival Clan',
      crownsProgress: '{n} / {total} Crowns',
      crownsOf3: '{n} of 3 crowns',
      battleBtn: 'Battle',
      cardsBtn: 'Cards',
      shopBtn: 'π Shop',
      chatBtn: 'Chat',
      friendsBtn: 'Friends',
      helpBtn: 'Help',
      loginBtn: 'Sign In',
      accountBtn: 'Account',
      piConnectBtn: 'Pi Sign In',
      homeAria: 'Main menu',
      langSwitchAria: 'Change language (current: English)',
      soundToggleAria: 'Toggle sound',
      closeAria: 'Close',
      pauseAria: 'Pause game',
      goldTitle: 'Gold',
      crownsTitle: 'Crowns won',

      phaseBattle: 'Battle',
      phaseOvertime: 'Sudden Death',
      nextLabel: 'Next',
      hintTroop: 'Tap or drop in the blue zone to deploy',
      hintSpell: 'Spell: tap or drop anywhere in the arena',
      invalidArea: 'Invalid zone!',
      chargeCallout: 'CHARGE!',
      bannerDoubleElixir: '⚡ 2× ENERGY!',
      bannerOvertime: '🔥 SUDDEN DEATH!',
      bannerEnemyTower: '👑 ENEMY TOWER DESTROYED!',
      bannerLostTower: '⚠️ TOWER LOST!',
      pauseTitle: 'Game Paused',
      resumeBtn: 'Resume Battle',
      restartBtn: 'Restart',
      quitBtn: 'Back to Map',

      victoryTotal: 'Total Victory!',
      victory: 'Victory!',
      drawTitle: 'Epic Draw!',
      defeatTitle: 'Defeat',
      resultWinSub: 'You defeated Clan {name} ({p} × {e})',
      resultDrawSub: 'Close clash against {name} ({p} × {e})',
      resultLossSub: 'Clan {name} held the line ({p} × {e}). Upgrade your cards!',
      rewardGoldChip: '+🪙 {amount} Gold',
      rewardCrownsChip: '👑 {count} Crowns',
      playNextBtn: 'Challenge {name}',
      playAgainBtn: 'Battle Again',
      friendlyTag: 'Friendly Duel',

      deckTitle: 'Cards & Upgrades',
      deckIntro: 'Upgrade your troops and spells with battle gold. Each level boosts HP and Damage by +12%.',
      energyCost: '💧 {cost} Energy',
      statDmg: 'DMG {v}',
      statArea: 'Area {v}',
      statHp: 'HP {v}',
      maxLevel: 'Max Level ⭐',
      upgradeBtn: 'Upgrade · 🪙 {cost}',
      doneBtn: 'Done',

      clanTitle: 'My Clan',
      clanNameLabel: 'Clan Name',
      emblemLegend: 'Emblem',
      cancelBtn: 'Cancel',
      saveClanBtn: 'Save Clan',
      unlockEmblemToast: 'Unlock the {emb} emblem in the π Shop!',

      helpTitle: 'How to Play',
      helpObjTitle: 'Objective',
      helpObjBody: 'Destroy the enemy Archer Towers and Royal Fortress before time runs out. Destroying the Fortress wins 3 Crowns immediately!',
      helpEnergyTitle: 'Energy & 2× Surge',
      helpEnergyBody: 'Energy recharges continuously up to 10. During the final minute and Sudden Death, recharge doubles!',
      helpControlsTitle: 'Controls',
      helpControlsBody: 'Drag a card onto the field or tap a card then tap the arena. On desktop, use keys 1–4, P (pause), and M (sound).',
      helpSpellsTitle: 'Troops vs. Spells',
      helpSpellsBody: 'Troops deploy on your side of the river. Spells like Fireball and Arrows can target anywhere on the map!',
      gotItBtn: 'Got it!',

      shopTitle: 'Clan Shop',
      connectBtn: 'Connect',
      switchBtn: 'Switch',
      closeBtn: 'Close',
      shopPiDefault: 'Pi Network',
      shopConnectPrompt: 'Tap Connect to sign in with your Pi account.',
      shopDemoPrompt: 'Outside Pi Browser or static host: test the shop in demo mode.',
      shopMainnetRequired: 'Mainnet live: open in Pi Browser to buy with π (or use Gold for Chests).',
      shopDemoSub: 'Simulated purchases for testing outside Pi Browser.',
      shopLiveSub: 'Pi Wallet connected with secure server approval.',
      shopBonusPrefix: '⭐ Active bonuses:',
      shopBoostGold: '+{pct}% Gold per battle',
      shopVipFrame: 'VIP Frame active',
      ownedCheck: 'Owned ✓',
      buyPiBtn: 'Buy · π {price}',
      orGoldBtn: 'or 🪙 {gold}',
      historySummary: 'Purchase history ({count})',
      historyEmpty: 'No purchases yet.',
      shopProcessing: 'Processing {name} on Pi Network...',
      shopCancelled: 'Purchase cancelled. Nothing was charged.',
      shopUnlocked: '✅ {name} unlocked! {notes}',
      shopOpened: '✅ {name} opened! {notes}',
      shopDemoNote: ' (simulated demo mode)',
      shopRecovered: 'Recovered pending purchase: {name}!',
      shopDemoConnected: 'Connected in Demo Mode. Inside Pi Browser it uses your real Pi wallet.',
      shopPiConnected: 'Pi account connected: @{user}!',
      shopPiError: 'Could not connect to Pi Network.',
      modeLiveTestnet: 'Pi Sandbox (Testnet)',
      modeLiveMainnet: 'Pi Network (Mainnet)',
      modePiNoBackend: 'Pi Browser (no backend)',
      modePiBrowserRequired: 'Pi Browser (Mainnet)',
      modeServerDemo: 'Demo Mode (open in Pi Browser for π)',
      modeStaticDemo: 'Demo Mode',

      authTitle: 'Account & Login',
      authTabSignIn: 'Sign In',
      authTabSignUp: 'Create Account',
      authTabPi: 'Pi Network',
      authUsernameLabel: 'Username',
      authUsernamePlaceholder: 'e.g. KnightCommander',
      authPasswordLabel: 'Password',
      authPasswordPlaceholder: 'At least 6 characters',
      authShowPass: 'Show',
      authHidePass: 'Hide',
      authSignInSubmit: 'Sign In',
      authSignUpSubmit: 'Create Account',
      authPiDesc: 'Sign in with 1 tap using your official Pi Network account to sync progress and shop with π.',
      authPiBtn: 'Sign in with Pi Network',
      authLoggedAs: 'Signed in as @{user}',
      authModeServer: 'Server Account',
      authModeLocal: 'Local Account (Offline)',
      authModePi: 'Pi Network Account',
      authModeGoogle: 'Google Account',
      authModeFacebook: 'Facebook Account',
      authModeX: 'X (Twitter) Account',
      authSocialDivider: 'or use a social account',
      authContinueGoogle: 'Continue with Google',
      authContinueFacebook: 'Continue with Facebook',
      authContinueX: 'Continue with X (Twitter)',
      authSocialBack: '← Back',
      authSocialTitleGoogle: 'Sign in with Google',
      authSocialTitleFacebook: 'Sign in with Facebook',
      authSocialTitleX: 'Sign in with X (Twitter)',
      authSocialIdLabelEmail: 'Account email or name',
      authSocialIdPlaceholderGoogle: 'e.g. commander@gmail.com',
      authSocialIdPlaceholderFacebook: 'e.g. alex.smith or email',
      authSocialIdLabelX: 'X @username',
      authSocialIdPlaceholderX: 'e.g. @CommanderX',
      authSocialNickLabel: 'In-game name (optional)',
      authSocialNickPlaceholder: 'e.g. KnightCommander',
      authSocialSubmit: 'Continue with {provider}',
      authSocialDemoNote: 'Quick link mode: links your {provider} profile in-game and assigns your #GDC code. Add Auth0 in pi-config.js for full cloud OAuth.',
      authSocialSavedTitle: 'Recent {provider} accounts:',
      authSocialErrId: 'Enter an email or @handle with at least 3 characters.',
      authFriendCodeLabel: 'Your friend code:',
      authCopyCode: 'Copy',
      authCopied: 'Copied!',
      authLogoutBtn: 'Sign Out',
      authLangLabel: 'Game Language',
      authErrShortUser: 'Username must be between 3 and 20 characters.',
      authErrShortPass: 'Password must be at least 6 characters.',
      authErrBadCreds: 'Invalid username or password.',
      authErrUserExists: 'That username is already taken.',
      authErrServer: 'Server unavailable right now. Please try again.',
      authPiOnlyRequired: 'Please sign in exclusively with your Pi Network account in Pi Browser.',
      authSuccessLogin: 'Welcome back, @{user}!',
      authSuccessRegister: 'Account created! Your friend code is {code}.',

      chatTitle: 'Live Chat',
      chatTabGlobal: 'Global',
      chatTabClan: 'Clan',
      chatTabDm: 'Friends',
      chatStatusLive: '● Live (Server)',
      chatStatusLocal: '● Local Chat (Offline)',
      chatPlaceholder: 'Send a message...',
      chatPlaceholderGlobal: 'Message Global...',
      chatPlaceholderClan: 'Message your clan...',
      chatPlaceholderDm: 'Direct message...',
      chatSendBtn: 'Send',
      chatErrSend: 'Could not send message.',
      chatPiLoginRequired: 'Sign in with your Pi Network account to join live chat.',
      chatEmpty: 'No messages yet. Say hello to the clans!',
      chatSelectFriend: 'Select a friend for private chat:',
      chatNoFriendsYet: 'Add a friend in the Friends tab to message them privately.',
      chatAddFriendTip: '+ Friend',
      chatGuestLabel: 'Guest',
      chatOnlineCount: '{n} online',

      friendsTitle: 'Friends & Duels',
      friendsMyCode: 'Your friend code:',
      friendsSearchLabel: 'Add by @username or code (#GDC-...)',
      friendsSearchPlaceholder: '@user or #GDC-V4L1',
      friendsAddBtn: 'Add',
      friendsRequestsTitle: 'Incoming Requests ({n})',
      friendsListTitle: 'Your Friends ({n})',
      friendsSuggestedTitle: 'Suggested Commanders',
      friendsEmpty: 'No friends yet. Search by code or add a commander below!',
      friendsPiLoginRequired: 'Sign in with your Pi Network account to add friends and challenge players.',
      friendsAccept: 'Accept',
      friendsReject: 'Decline',
      friendsChallenge: 'Challenge',
      friendsChat: 'Chat',
      friendsRemove: 'Remove',
      friendsAddedToast: 'Friend request sent to {name}!',
      friendsAcceptedToast: 'You are now friends with {name}!',
      friendsAlreadyFriend: 'This player is already in your friends list.',
      friendsNotFound: 'Player not found. Try #GDC-V4L1, #GDC-M3S7, or @username.',
      friendsSelfErr: 'You cannot add yourself.',
      friendsOnline: 'Online',
      friendsOffline: 'Offline',
      friendsCrowns: '👑 {n} Crowns',

      rivals: {
        lobo: { name: 'Iron Wolf', diff: 'Easy', desc: 'Direct infantry rushes backed by archers.' },
        serpente: { name: 'Green Serpent', diff: 'Medium', desc: 'Combines wizards, cavalry, and arrow volleys.' },
        dragao: { name: 'Golden Dragon', diff: 'Hard', desc: 'Unleashes giants, wizards, and fireballs.' }
      },

      cards: {
        guerreiro: { name: 'Warrior', desc: 'Sturdy shield and sharp blade to hold the frontline.' },
        arqueira: { name: 'Archers', desc: 'Swift duo firing ranged arrows.' },
        cavaleiro: { name: 'Knight', desc: 'Fast charger dealing 2× damage on the first strike.' },
        mago: { name: 'Wizard', desc: 'Launches blazing fire orbs with splash damage.' },
        gigante: { name: 'Giant', desc: 'Colossal tank that marches straight toward towers.' },
        barbaros: { name: 'Barbarians', desc: 'Fierce trio great for surrounding giants and towers.' },
        bolafogo: { name: 'Fireball', desc: 'Explosive blast in an area. Cast anywhere!' },
        saraivada: { name: 'Arrows', desc: 'Wide volley of arrows that clears swarms.' }
      },

      shopItems: {
        ouro_500: { name: 'Gold Pouch', badge: 'Starter', desc: '500 instant Gold to upgrade your first troops.' },
        ouro_1500: { name: 'Treasure Chest', badge: 'Popular', desc: '1,500 Gold with great value to level up your deck.' },
        ouro_4000: { name: 'Royal Vault', badge: 'Best Value', desc: '4,000 Gold to max out warriors, wizards, and spells.' },
        bau_guerra: { name: 'War Chest', badge: 'Card +1', desc: 'Upgrades 1 random card (+1 level) plus 300 Gold.' },
        pacote_fundador: { name: 'Founder Pack', badge: 'Unique', desc: '2,000 Gold, exclusive ⚡ emblem, and +25% Battle Gold!' },
        passe_cla: { name: 'VIP Clan Pass', badge: 'VIP', desc: '3,000 Gold, 💎 emblem, golden frame, and +50% Gold forever!' }
      }
    },

    es: {
      appTitle: 'Guerra de Clanes',
      pageTitle: 'Guerra de Clanes — Estrategia Medieval',
      subtitle: 'Conquista puentes, derriba fortalezas y domina el valle.',
      tapToEdit: 'Toca para editar',
      chooseRival: 'Elige el Clan Rival',
      crownsProgress: '{n} / {total} Coronas',
      crownsOf3: '{n} de 3 coronas',
      battleBtn: 'Batallar',
      cardsBtn: 'Cartas',
      shopBtn: 'Tienda π',
      chatBtn: 'Chat',
      friendsBtn: 'Amigos',
      helpBtn: 'Ayuda',
      loginBtn: 'Iniciar Sesión',
      accountBtn: 'Cuenta',
      piConnectBtn: 'Entrar con Pi',
      homeAria: 'Menú principal',
      langSwitchAria: 'Cambiar idioma (actual: Español)',
      soundToggleAria: 'Alternar sonido',
      closeAria: 'Cerrar',
      pauseAria: 'Pausar juego',
      goldTitle: 'Oro',
      crownsTitle: 'Coronas ganadas',

      phaseBattle: 'Batalla',
      phaseOvertime: 'Muerte Súbita',
      nextLabel: 'Sig.',
      hintTroop: 'Toca o suelta en la zona azul para invocar',
      hintSpell: 'Hechizo: toca o suelta en cualquier punto de la arena',
      invalidArea: '¡Área inválida!',
      chargeCallout: '¡CARGA!',
      bannerDoubleElixir: '⚡ ¡ENERGÍA 2×!',
      bannerOvertime: '🔥 ¡MUERTE SÚBITA!',
      bannerEnemyTower: '👑 ¡TORRE ENEMIGA DESTRUIDA!',
      bannerLostTower: '⚠️ ¡TORRE PERDIDA!',
      pauseTitle: 'Juego Pausado',
      resumeBtn: 'Continuar Batalla',
      restartBtn: 'Reiniciar',
      quitBtn: 'Volver al Mapa',

      victoryTotal: '¡Victoria Total!',
      victory: '¡Victoria!',
      drawTitle: '¡Empate Épico!',
      defeatTitle: 'Derrota',
      resultWinSub: 'Derrotaste al Clan {name} ({p} × {e})',
      resultDrawSub: 'Batalla reñida contra {name} ({p} × {e})',
      resultLossSub: 'El Clan {name} resistió ({p} × {e}). ¡Mejora tus cartas!',
      rewardGoldChip: '+🪙 {amount} Oro',
      rewardCrownsChip: '👑 {count} Coronas',
      playNextBtn: 'Enfrentar a {name}',
      playAgainBtn: 'Batallar de Nuevo',
      friendlyTag: 'Duelo Amistoso',

      deckTitle: 'Cartas y Mejoras',
      deckIntro: 'Mejora tus tropas y hechizos con oro de batalla. Cada nivel sube Vida y Daño +12%.',
      energyCost: '💧 {cost} Energía',
      statDmg: 'Daño {v}',
      statArea: 'Área {v}',
      statHp: 'Vida {v}',
      maxLevel: 'Nivel Máximo ⭐',
      upgradeBtn: 'Mejorar · 🪙 {cost}',
      doneBtn: 'Listo',

      clanTitle: 'Mi Clan',
      clanNameLabel: 'Nombre del Clan',
      emblemLegend: 'Emblema',
      cancelBtn: 'Cancelar',
      saveClanBtn: 'Guardar Clan',
      unlockEmblemToast: '¡Desbloquea el emblema {emb} en la Tienda π!',

      helpTitle: 'Cómo Jugar',
      helpObjTitle: 'Objetivo',
      helpObjBody: 'Derriba las Torres de Arqueras y la Fortaleza Real enemiga antes de que acabe el tiempo. ¡Destruir la Fortaleza da 3 Coronas al instante!',
      helpEnergyTitle: 'Energía y Energía 2×',
      helpEnergyBody: 'Tu energía se recarga hasta 10. ¡En el último minuto y en Muerte Súbita se duplica!',
      helpControlsTitle: 'Controles',
      helpControlsBody: 'Arrastra una carta al campo o toca la carta y luego la arena. En PC usa las teclas 1–4, P (pausa) y M (sonido).',
      helpSpellsTitle: 'Tropas vs. Hechizos',
      helpSpellsBody: 'Las tropas entran en tu lado del río. ¡Hechizos como Bola de Fuego y Flechas caen en cualquier lugar!',
      gotItBtn: '¡Entendido!',

      shopTitle: 'Tienda del Clan',
      connectBtn: 'Conectar',
      switchBtn: 'Cambiar',
      closeBtn: 'Cerrar',
      shopPiDefault: 'Pi Network',
      shopConnectPrompt: 'Toca Conectar para entrar con tu cuenta Pi.',
      shopDemoPrompt: 'Fuera de Pi Browser o sin servidor: prueba la tienda en modo demo.',
      shopMainnetRequired: 'Mainnet activa: abre en Pi Browser para comprar con π (o usa Oro en Cofres).',
      shopDemoSub: 'Compras simuladas para probar fuera de Pi Browser.',
      shopLiveSub: 'Billetera Pi conectada con aprobación segura en servidor.',
      shopBonusPrefix: '⭐ Bonos activos:',
      shopBoostGold: '+{pct}% Oro por batalla',
      shopVipFrame: 'Marco VIP activo',
      ownedCheck: 'Adquirido ✓',
      buyPiBtn: 'Comprar · π {price}',
      orGoldBtn: 'o 🪙 {gold}',
      historySummary: 'Historial de compras ({count})',
      historyEmpty: 'Aún no hay compras.',
      shopProcessing: 'Procesando {name} en Pi Network...',
      shopCancelled: 'Compra cancelada. No se cobró nada.',
      shopUnlocked: '✅ ¡{name} desbloqueado! {notes}',
      shopOpened: '✅ ¡{name} abierto! {notes}',
      shopDemoNote: ' (simulado en modo demo)',
      shopRecovered: 'Compra pendiente recuperada: ¡{name}!',
      shopDemoConnected: 'Conectado en Modo Demo. En Pi Browser usará tu billetera Pi real.',
      shopPiConnected: '¡Cuenta Pi conectada: @{user}!',
      shopPiError: 'No se pudo conectar con Pi Network.',
      modeLiveTestnet: 'Pi Sandbox (Testnet)',
      modeLiveMainnet: 'Pi Network (Mainnet)',
      modePiNoBackend: 'Pi Browser (sin servidor)',
      modePiBrowserRequired: 'Pi Browser (Mainnet)',
      modeServerDemo: 'Modo Demo (usa Pi Browser para π)',
      modeStaticDemo: 'Modo Demostración',

      authTitle: 'Cuenta e Inicio de Sesión',
      authTabSignIn: 'Entrar',
      authTabSignUp: 'Crear Cuenta',
      authTabPi: 'Pi Network',
      authUsernameLabel: 'Nombre de usuario',
      authUsernamePlaceholder: 'Ej.: GuerreroES',
      authPasswordLabel: 'Contraseña',
      authPasswordPlaceholder: 'Mínimo 6 caracteres',
      authShowPass: 'Mostrar',
      authHidePass: 'Ocultar',
      authSignInSubmit: 'Entrar',
      authSignUpSubmit: 'Crear Cuenta',
      authPiDesc: 'Inicia sesión con 1 toque usando tu cuenta oficial de Pi Network para guardar progreso y comprar con π.',
      authPiBtn: 'Entrar con Pi Network',
      authLoggedAs: 'Conectado como @{user}',
      authModeServer: 'Cuenta en Servidor',
      authModeLocal: 'Cuenta Local (Sin conexión)',
      authModePi: 'Cuenta Pi Network',
      authModeGoogle: 'Cuenta de Google',
      authModeFacebook: 'Cuenta de Facebook',
      authModeX: 'Cuenta de X (Twitter)',
      authSocialDivider: 'o usa tu cuenta social',
      authContinueGoogle: 'Continuar con Google',
      authContinueFacebook: 'Continuar con Facebook',
      authContinueX: 'Continuar con X (Twitter)',
      authSocialBack: '← Volver',
      authSocialTitleGoogle: 'Entrar con Google',
      authSocialTitleFacebook: 'Entrar con Facebook',
      authSocialTitleX: 'Entrar con X (Twitter)',
      authSocialIdLabelEmail: 'Correo o nombre de cuenta',
      authSocialIdPlaceholderGoogle: 'ej.: comandante@gmail.com',
      authSocialIdPlaceholderFacebook: 'ej.: carlos.ruiz o correo',
      authSocialIdLabelX: '@usuario de X',
      authSocialIdPlaceholderX: 'ej.: @ComandanteX',
      authSocialNickLabel: 'Nombre en el juego (opcional)',
      authSocialNickPlaceholder: 'Ej.: GuerreroES',
      authSocialSubmit: 'Continuar con {provider}',
      authSocialDemoNote: 'Modo rápido: vincula tu perfil de {provider} en el juego y crea tu código #GDC. Añade Auth0 en pi-config.js para OAuth real.',
      authSocialSavedTitle: 'Cuentas recientes de {provider}:',
      authSocialErrId: 'Ingresa un correo o @usuario con al menos 3 caracteres.',
      authFriendCodeLabel: 'Tu código de amigo:',
      authCopyCode: 'Copiar',
      authCopied: '¡Copiado!',
      authLogoutBtn: 'Cerrar Sesión',
      authLangLabel: 'Idioma del Juego',
      authErrShortUser: 'El usuario debe tener entre 3 y 20 caracteres.',
      authErrShortPass: 'La contraseña debe tener al menos 6 caracteres.',
      authErrBadCreds: 'Usuario o contraseña incorrectos.',
      authErrUserExists: 'Ese nombre de usuario ya existe.',
      authErrServer: 'Servidor no disponible en este momento. Inténtalo de nuevo.',
      authPiOnlyRequired: 'Inicia sesión exclusivamente con tu cuenta de Pi Network en Pi Browser.',
      authSuccessLogin: '¡Bienvenido de nuevo, @{user}!',
      authSuccessRegister: '¡Cuenta creada! Tu código de amigo es {code}.',

      chatTitle: 'Chat en Vivo',
      chatTabGlobal: 'Global',
      chatTabClan: 'Clan',
      chatTabDm: 'Amigos',
      chatStatusLive: '● En Vivo (Servidor)',
      chatStatusLocal: '● Chat Local (Offline)',
      chatPlaceholder: 'Escribe un mensaje...',
      chatPlaceholderGlobal: 'Mensaje en Global...',
      chatPlaceholderClan: 'Mensaje al clan...',
      chatPlaceholderDm: 'Mensaje privado...',
      chatSendBtn: 'Enviar',
      chatErrSend: 'No se pudo enviar el mensaje.',
      chatPiLoginRequired: 'Inicia sesión con tu cuenta de Pi Network para usar el Chat en Vivo.',
      chatEmpty: 'Aún no hay mensajes. ¡Saluda a los clanes!',
      chatSelectFriend: 'Elige un amigo para chatear en privado:',
      chatNoFriendsYet: 'Agrega un amigo en Amigos para chatear en privado.',
      chatAddFriendTip: '+ Amigo',
      chatGuestLabel: 'Invitado',
      chatOnlineCount: '{n} en línea',

      friendsTitle: 'Amigos y Duelos',
      friendsMyCode: 'Tu código de amigo:',
      friendsSearchLabel: 'Agregar por @usuario o código (#GDC-...)',
      friendsSearchPlaceholder: '@usuario o #GDC-V4L1',
      friendsAddBtn: 'Agregar',
      friendsRequestsTitle: 'Solicitudes Recibidas ({n})',
      friendsListTitle: 'Tus Amigos ({n})',
      friendsSuggestedTitle: 'Comandantes Sugeridos',
      friendsEmpty: 'Aún no tienes amigos. ¡Busca un código o agrega un comandante abajo!',
      friendsPiLoginRequired: 'Inicia sesión con tu cuenta de Pi Network para agregar amigos y desafiar jugadores.',
      friendsAccept: 'Aceptar',
      friendsReject: 'Rechazar',
      friendsChallenge: 'Desafiar',
      friendsChat: 'Chat',
      friendsRemove: 'Quitar',
      friendsAddedToast: '¡Solicitud enviada a {name}!',
      friendsAcceptedToast: '¡Ahora eres amigo de {name}!',
      friendsAlreadyFriend: 'Este jugador ya está en tu lista de amigos.',
      friendsNotFound: 'Jugador no encontrado. Prueba #GDC-V4L1, #GDC-M3S7 o @usuario.',
      friendsSelfErr: 'No puedes agregarte a ti mismo.',
      friendsOnline: 'En línea',
      friendsOffline: 'Desconectado',
      friendsCrowns: '👑 {n} Coronas',

      rivals: {
        lobo: { name: 'Lobo de Hierro', diff: 'Fácil', desc: 'Tropas directas de infantería y arqueras.' },
        serpente: { name: 'Serpiente Verde', diff: 'Medio', desc: 'Usa magos, caballería y lluvias de flechas.' },
        dragao: { name: 'Dragón Dorado', diff: 'Difícil', desc: 'Combina gigantes, magos y bolas de fuego.' }
      },

      cards: {
        guerreiro: { name: 'Guerrero', desc: 'Escudo resistente y espada firme para sostener la línea.' },
        arqueira: { name: 'Arqueras', desc: 'Dúo veloz que dispara flechas a distancia.' },
        cavaleiro: { name: 'Caballero', desc: 'Avanza rápido con embestida de 2× daño en el 1.er golpe.' },
        mago: { name: 'Mago', desc: 'Lanza orbes de fuego que dañan grupos enteros.' },
        gigante: { name: 'Gigante', desc: 'Tanque colosal que marcha directo contra las torres.' },
        barbaros: { name: 'Bárbaros', desc: 'Trío feroz ideal para rodear gigantes y torres.' },
        bolafogo: { name: 'Bola de Fuego', desc: 'Explosión ígnea en área. ¡Lánzala donde quieras!' },
        saraivada: { name: 'Lluvia de Flechas', desc: 'Amplia descarga de flechas para limpiar tropas.' }
      },

      shopItems: {
        ouro_500: { name: 'Puñado de Oro', badge: 'Inicial', desc: '500 de Oro inmediato para mejorar tus primeras tropas.' },
        ouro_1500: { name: 'Cofre del Tesoro', badge: 'Popular', desc: '1.500 de Oro con gran valor para subir tu mazo.' },
        ouro_4000: { name: 'Bóveda Real', badge: 'Mejor valor', desc: '4.000 de Oro para llevar tus cartas al máximo.' },
        bau_guerra: { name: 'Cofre de Guerra', badge: 'Carta +1', desc: 'Mejora 1 carta aleatoria (+1 nivel) y da 300 de Oro.' },
        pacote_fundador: { name: 'Paquete Fundador', badge: 'Único', desc: '2.000 Oro, emblema ⚡ exclusivo y +25% de Oro en batallas!' },
        passe_cla: { name: 'Pase del Clan VIP', badge: 'VIP', desc: '3.000 Oro, emblema 💎, marco dorado y +50% Oro permanente!' }
      }
    }
  };

  class I18nManager {
    constructor() {
      this.lang = this._detectInitialLang();
      this.listeners = [];
      this._applyDocLang();
    }

    _detectInitialLang() {
      try {
        const q = new URLSearchParams(global.location.search).get('lang');
        if (q && TRANSLATIONS[q]) return q;
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        if (saved && TRANSLATIONS[saved]) return saved;
        const nav = (navigator.language || 'pt-BR').toLowerCase();
        if (nav.startsWith('es')) return 'es';
        if (nav.startsWith('en')) return 'en';
      } catch {
        // Ignore
      }
      return 'pt-BR';
    }

    _applyDocLang() {
      if (global.document && global.document.documentElement) {
        global.document.documentElement.lang = this.lang;
        global.document.title = this.t('pageTitle');
      }
    }

    getLanguages() {
      return LANGUAGES;
    }

    getLangMeta() {
      return LANGUAGES.find((l) => l.code === this.lang) || LANGUAGES[0];
    }

    setLang(code) {
      if (!TRANSLATIONS[code]) return;
      this.lang = code;
      try {
        localStorage.setItem(LANG_STORAGE_KEY, code);
      } catch {
        // Ignore
      }
      this._applyDocLang();
      this.listeners.forEach((fn) => fn(code));
    }

    cycleLang() {
      const idx = LANGUAGES.findIndex((l) => l.code === this.lang);
      const next = LANGUAGES[(idx + 1) % LANGUAGES.length];
      this.setLang(next.code);
      return next;
    }

    onChange(fn) {
      this.listeners.push(fn);
    }

    t(key, vars) {
      const dict = TRANSLATIONS[this.lang] || TRANSLATIONS['pt-BR'];
      const fallback = TRANSLATIONS['pt-BR'];
      const parts = key.split('.');
      let val = dict;
      for (const p of parts) {
        val = val && typeof val === 'object' ? val[p] : undefined;
      }
      if (typeof val !== 'string') {
        val = fallback;
        for (const p of parts) {
          val = val && typeof val === 'object' ? val[p] : undefined;
        }
      }
      if (typeof val !== 'string') return key;
      if (!vars) return val;
      return val.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
    }
  }

  global.I18nManager = I18nManager;
})(window);
