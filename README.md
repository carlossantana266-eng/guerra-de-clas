# Guerra de Clãs — APK, Site & Pi Network

Jogo de estratégia medieval em tempo real com **Loja integrada à Pi Network (`π`)**, **Multi-idioma (PT/EN/ES)**, **Conta & Login**, **Chat ao Vivo** e **Amigos & Duelos**, disponível como **APK Android assinado**, **site PWA** e **backend Node.js oficial** para pagamentos Pi v2 e recursos sociais.

## Arquivos entregues

- **APK Android assinado (v1.1.0, ~837 KB, Android 7.0+ / API 24–35)**: `dist/GuerraDeClas.apk` (inclui `android/apk-fiat.js` exclusivo para Pix/Cartão via PagBank fora do Pi Browser)
- **Site PWA completo (pronto para hospedagem + Pi Browser)**: `web/` (`index.html`, `styles.css`, `i18n.js`, `pi-config.js`, `pi-bridge.js`, `social.js`, `audio.js`, `game.js`, `manifest.webmanifest`, `sw.js`, `validation-key.txt`, `icons/`, `sprites/`)
- **Site em arquivo único portátil (~991 KB)**: `dist/guerra-de-clas-site.html` (abre direto no navegador sem servidor)
- **Backend oficial Pi Network v2 + PagBank (APK) + Social/PvP/Moderação (Node.js 22, zero dependências)**: `server/server.js`, `server/pagbank.js`, `server/moderation.js`, `server/package.json`, `server/.env.example`
- **Guia completo de lançamento na Pi Network**: `PI_NETWORK_DEPLOY.md`

## Recursos do jogo

- **Batalhas em tempo real & 6 Arenas temáticas**: Pradaria, Pântano, Vulcão, Arena Glacial, Deserto do Faraó e Cidadela Obsidiana, com **Chefes Épicos** nas Arenas 4 a 6 e sprites em Pixel Art 16-bits.
- **Multi-idioma (Português, English e Español)**: detecção automática do idioma do aparelho com troca rápida (`PT` / `EN` / `ES`) no topo da tela inicial e em Conta & Login.
- **Conta & Login (Google, Facebook, X, Pi Network ou Senha)**: crie ou acesse sua conta com **Google**, **Facebook**, **X (antigo Twitter)**, **Pi Network** ou usuário/senha (`scrypt` no servidor + código de vinculação rápida no APK/GitHub Pages, com suporte OAuth 2.0 PKCE via Auth0), gerando seu código exclusivo `#GDC-...`.
- **Duelo PvP Online em Tempo Real, Amigos & Chat ao Vivo**: fila de pareamento e convites para duelo em tempo real via SSE (`/api/chat/stream` + `/api/duel/*`), salas **Global**, **Clã** e **Partida**, mensagens privadas, voz WebRTC e moderação automática por strikes/denúncias.
- **14 cartas jogáveis, Nível 1 a 50 e Evolução em Estrelas (`1★–3★`)**: baralho ativo personalizável de 8 cartas entre Tropas (Guerreiro, Arqueiras, Cavaleiro, Mago, Gigante, Bárbaros, Valquíria, Curandeira, Golem com divisão em Mini-Golens), Construções (Canhão, Torre Inferno) e Feitiços (Bola de Fogo, Saraivada, Fúria).
- **Ranking Global, Missões Diárias & Baús**: dispute Troféus no placar global (`/api/ranking`), cumpra missões diárias e abra Baús de Madeira, Prata, Ouro e Lendário.
- **Loja do Clã integrada à Pi Network (`Loja π`)**:
  - **Punhado de Ouro** (`0.5 π` → +500 Ouro)
  - **Baú do Tesouro** (`1.2 π` → +1.500 Ouro)
  - **Cofre Real** (`2.9 π` → +4.000 Ouro)
  - **Baú de Guerra** (`1.8 π` ou `260 Ouro` → +1 nível em carta aleatória + 300 Ouro)
  - **Pacote Fundador** (`3.5 π`, único → +2.000 Ouro, emblema `⚡` e **+25% Ouro/batalha**)
  - **Passe do Clã VIP** (`5.0 π`, único → +3.000 Ouro, emblema `💎`, moldura dourada VIP e **+50% Ouro/batalha**)
  - Histórico de compras, recuperação automática de pagamentos pendentes e compra em Real (Pix/Cartão via PagBank) isolada exclusivamente no APK Android.
- **Energia 2× e Morte Súbita** nos momentos finais da partida.
- **Meu Clã**: personalize nome e emblema (incluindo emblemas exclusivos da Loja), salvos automaticamente no aparelho (`localStorage`) e sincronizados na conta.
- **Efeitos sonoros procedurais offline** (Web Audio API).

## Como instalar o APK no Android

1. Transfira `dist/GuerraDeClas.apk` para o celular Android.
2. Toque no arquivo para instalar (se solicitado, permita instalar apps de fontes desconhecidas).
3. Abra **Guerra de Clãs** na tela inicial!

## Como recompilar o APK

Dentro da pasta `android/`, execute:

```bash
./build-apk.sh
```

O script copia os arquivos atualizados de `web/` (incluindo `i18n.js`, `pi-config.js`, `pi-bridge.js` e `social.js`, removendo apenas o script externo do CDN para funcionar 100% offline), compila com `aapt2`, gera o DEX com `d8`, alinha com `zipalign` e assina o APK em `dist/GuerraDeClas.apk`.

## Como publicar o site e lançar na Pi Network

- **Site online (GitHub Pages — Modo Demonstração):** `https://carlossantana266-eng.github.io/guerra-de-clas/` (publicado a partir da pasta `web/` na branch `gh-pages`).
- **Atualizar o GitHub Pages após editar `web/`:**
  ```bash
  git push origin "$(git subtree split --prefix=web main)":refs/heads/gh-pages --force
  ```
- **Com pagamentos reais em Pi (`π`) no Pi Browser (HTTPS + Backend Node.js na raiz do domínio):** use o guia completo em `PI_NETWORK_DEPLOY.md`. O repositório já inclui `render.yaml` (deploy 1 clique no Render), `Dockerfile` (Railway, Fly.io, Koyeb ou VPS) e `package.json` na raiz para iniciar `node server/server.js` automaticamente.
