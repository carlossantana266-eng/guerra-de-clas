// Guerra de Clãs — Configuração da integração com a Pi Network
// Ajuste estes valores antes de publicar no Pi Developer Portal (pi://develop.pi).
window.PI_CONFIG = {
  // Versão oficial do SDK da Pi Network
  sdkVersion: '2.0',

  // true = Testnet/Sandbox (para testes no Pi Developer Portal)
  // false = Mainnet (produção no Pi Browser)
  // Você também pode forçar pela URL com ?sandbox=true ou ?sandbox=false
  sandbox: false,

  // URL base do backend que possui a PI_API_KEY em variável de ambiente.
  // Ex.: '' (mesma origem quando hospedado junto com server/server.js)
  // ou 'https://api-guerra-de-clas.seudominio.com'
  backendUrl: 'https://guerra-de-clas.onrender.com',

  // Permite compras simuladas em modo demonstração quando aberto fora do Pi Browser
  // ou sem backend configurado (útil para testes locais e no APK offline).
  // Em produção na Mainnet, mude para false.
  allowDemoFallback: false,

  // Opcional: conecte um tenant Auth0 (SPA com Google, Facebook e X/Twitter habilitados)
  // para login OAuth real com PKCE. Sem preencher, usa vinculação rápida local/servidor.
  auth0: {
    domain: 'dev-yknu2rbvotllw1mj.us.auth0.com',
    clientId: 'wckQKwjDJftdcwEsGPCrKzhQJW7bVu7v'
  }
};
