# Publicar **Guerra de Clãs** na Pi Network

Guia passo a passo para testar na **Testnet (Sandbox)** e lançar na **Mainnet** do **Pi Browser**.

## Arquitetura pronta

- **Frontend (site / Pi App)**: `web/`
  - Carrega o SDK oficial: `https://sdk.minepi.com/pi-sdk.js`
  - Multi-idioma (`PT` / `EN` / `ES`): `web/i18n.js`
  - Configuração central: `web/pi-config.js`
  - Integração completa de login, pagamentos pendentes e compras: `web/pi-bridge.js`
  - Login, Amigos e Chat ao Vivo (`SSE` + fallback local): `web/social.js`
  - Chave de domínio: `web/validation-key.txt`
- **Backend seguro (Node.js 22, zero dependências)**: `server/server.js`
  - Valida `accessToken` em `GET https://api.minepi.com/v2/me`
  - Valida valor e produto antes de aprovar (`POST /v2/payments/{id}/approve`)
  - Conclui transação com idempotência (`POST /v2/payments/{id}/complete`)
  - Fornece contas (`/api/auth/*`), amigos (`/api/friends/*`) e Chat ao Vivo via Server-Sent Events (`/api/chat/stream`, `/api/chat/send`, `/api/chat/history`)
  - Serve `web/` e `/validation-key.txt` automaticamente

> **Segurança:** nunca coloque sua `PI_API_KEY` em arquivos do frontend (`web/`). Configure-a somente como variável de ambiente no servidor.

---

## Passo 1 — Hospedar com HTTPS (Site + Backend Pi)

Você tem duas camadas prontas no repositório:

1. **GitHub Pages (site estático imediato — Modo Demonstração)**
   - Publicado na branch `gh-pages` em `https://carlossantana266-eng.github.io/guerra-de-clas/`.
   - Ideal para jogar online no navegador e testar o layout; porém o GitHub Pages não executa Node.js e fica em subpasta (`/guerra-de-clas/`), enquanto o Pi Developer Portal exige `validation-key.txt` na raiz do domínio (`https://seu-app/validation-key.txt`).

2. **Deploy completo HTTPS (Site + Backend Pi v2 no mesmo domínio raiz — Recomendado para Pi Browser)**
   - **Render (1 clique com `render.yaml`):** crie um **Blueprint** ou **Web Service** no Render apontando para `carlossantana266-eng/guerra-de-clas` (plano Free). O `render.yaml` já configura `node server/server.js` e `/health`.
   - **Docker (`Dockerfile`) — Railway, Fly.io, Koyeb ou VPS:** faça deploy direto do `Dockerfile` na porta `8787`.
   - **Variáveis de ambiente no servidor:**
     - `PORT=8787` *(ou a porta definida pelo provedor)*
     - `PI_API_KEY=` *(chave obtida no Passo 2)*
     - `PI_VALIDATION_KEY=` *(chave de validação obtida no Passo 2)*
     - `AUTH0_DOMAIN=` *(opcional — domínio do tenant Auth0, ex. `seu-tenant.us.auth0.com`, para OAuth real com Google, Facebook e X)*
     - `ADMIN_USERS=` *(opcional — lista separada por vírgula com seu `@username` da Pi Network ou e-mail/usuário Google/Auth0 para liberar conta Admin VIP com Ouro alto, moldura dourada, Pacote Fundador e Passe do Clã VIP sem cobrança)*
     - `CORS_ORIGIN=*` *(ou restrinja para seu domínio)*

> Para habilitar login OAuth oficial com **Google**, **Facebook** e **X (Twitter)**, configure `auth0: { domain, clientId }` em `web/pi-config.js` e `AUTH0_DOMAIN` no servidor (cadastrando a URL do site em *Allowed Callback URLs* e *Allowed Web Origins* no painel do Auth0). Sem Auth0 configurado, os botões funcionam em modo rápido local/servidor no site e no APK.
> Se preferir manter o site no GitHub Pages e hospedar só a API no Render/Railway, defina `backendUrl: 'https://sua-api.onrender.com'` em `web/pi-config.js` (e continue validando o domínio raiz no Pi Developer Portal).

---

## Passo 2 — Registrar no Pi Developer Portal

1. Abra o **Pi Browser** no celular e acesse `pi://develop.pi`.
2. Toque em **New App**:
   - **App Name:** `Guerra de Clãs`
   - **Description:** Jogo de estratégia medieval em tempo real com batalhas entre clãs e loja integrada em Pi.
   - **Network:** comece com **Pi Testnet** (depois crie um segundo app para **Pi Mainnet**).
3. No painel do app:
   - Defina a **Production URL** (ex.: `https://guerra-de-clas.seudominio.com`).
   - Copie a **Validation Key** exibida no checklist e coloque na variável `PI_VALIDATION_KEY` do servidor (ou cole em `web/validation-key.txt`).
   - Confirme que `https://seudominio.com/validation-key.txt` responde apenas com a chave em texto puro e clique em **Verify Domain**.
   - Gere a **Server API Key** e configure em `PI_API_KEY` no servidor.

---

## Passo 3 — Testar em Testnet / Sandbox

1. Em `web/pi-config.js`, deixe:
   ```js
   sandbox: true,
   allowDemoFallback: true
   ```
2. Abra a URL do app no **Pi Browser** (ou adicione `?sandbox=true`).
3. Toque em **Entrar com Pi Network** para autenticar com sua conta Pioneer.
4. Abra a **Loja π** e faça uma compra de teste (ex.: **Punhado de Ouro — π 0.5** com Test-Pi):
   - Frontend cria pagamento (`Pi.createPayment`)
   - Backend valida preço e aprova (`/api/pi/payments/approve`)
   - Você assina na Pi Wallet
   - Backend conclui (`/api/pi/payments/complete`) e o Ouro é creditado!

---

## Passo 4 — Lançar na Mainnet

1. Crie o app **Mainnet** em `pi://develop.pi` (com conta KYC e carteira Mainnet migrada).
2. Atualize `PI_API_KEY` (use a chave **Mainnet**, nunca a Testnet!) e `PI_VALIDATION_KEY` no servidor de produção.
3. Em `web/pi-config.js`, altere para produção:
   ```js
   sandbox: false,
   allowDemoFallback: false
   ```
4. Reimplante e realize 1 transação real de ponta a ponta no Pi Browser para confirmar aprovação, conclusão e entrega da recompensa.
5. Conclua o checklist de listagem no Pi Developer Portal e envie para revisão!

---

## Catálogo de compras configurado

| Produto | ID | Preço (π) | Recompensa |
| --- | --- | ---: | --- |
| Punhado de Ouro | `ouro_500` | `0.5 π` | +500 Ouro |
| Baú do Tesouro | `ouro_1500` | `1.2 π` | +1.500 Ouro |
| Cofre Real | `ouro_4000` | `2.9 π` | +4.000 Ouro |
| Baú de Guerra | `bau_guerra` | `1.8 π` *(ou 260 Ouro)* | +1 nível em carta aleatória + 300 Ouro |
| Pacote Fundador | `pacote_fundador` | `3.5 π` | +2.000 Ouro, emblema `⚡`, +25% Ouro/batalha *(único)* |
| Passe do Clã VIP | `passe_cla` | `5.0 π` | +3.000 Ouro, emblema `💎`, moldura VIP, +50% Ouro/batalha *(único)* |

> Para alterar preços ou itens, mantenha sempre `SHOP_CATALOG` (`web/pi-bridge.js`) e `CATALOG` (`server/server.js`) sincronizados.
