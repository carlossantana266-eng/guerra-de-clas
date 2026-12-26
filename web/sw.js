const CACHE_NAME = 'guerra-de-clas-v16';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=16',
  './i18n.js?v=16',
  './pi-config.js?v=16',
  './pi-bridge.js?v=16',
  './social.js?v=16',
  './audio.js?v=16',
  './game.js?v=16',
  './manifest.webmanifest',
  './icons/favicon-64.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './sprites/guerreiro_0.png',
  './sprites/guerreiro_1.png',
  './sprites/guerreiro_2.png',
  './sprites/guerreiro_3.png',
  './sprites/arqueira_0.png',
  './sprites/arqueira_1.png',
  './sprites/arqueira_2.png',
  './sprites/arqueira_3.png',
  './sprites/cavaleiro_0.png',
  './sprites/cavaleiro_1.png',
  './sprites/cavaleiro_2.png',
  './sprites/cavaleiro_3.png',
  './sprites/mago_0.png',
  './sprites/mago_1.png',
  './sprites/mago_2.png',
  './sprites/mago_3.png',
  './sprites/gigante_0.png',
  './sprites/gigante_1.png',
  './sprites/gigante_2.png',
  './sprites/gigante_3.png',
  './sprites/barbaros_0.png',
  './sprites/barbaros_1.png',
  './sprites/barbaros_2.png',
  './sprites/barbaros_3.png',
  './sprites/tower_blue_archer.png',
  './sprites/tower_red_archer.png',
  './sprites/tower_blue_king_0.png',
  './sprites/tower_blue_king_1.png',
  './sprites/tower_red_king_0.png',
  './sprites/tower_red_king_1.png',
  './sprites/card_bolafogo.png',
  './sprites/card_saraivada.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname === '/health') return;
  if (url.searchParams.has('code') || url.searchParams.has('state') || url.searchParams.has('error')) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
