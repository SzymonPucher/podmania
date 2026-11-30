const CACHE_NAME = 'podmania-pwa-v6';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg',
  './audio/thrusters/thruster_idle.wav',
  './audio/thrusters/thruster_roar.wav',
  './audio/thrusters/thruster_turbine.wav',
  './audio/thrusters/thruster_max.wav',
  './audio/thrusters/thruster_spooldown.wav',
  './audio/thrusters/thruster_cutoff.wav',
  './audio/thrusters/thruster_spoolup.wav',
  './audio/thrusters/thruster_vector_boost.wav',
  './audio/collisions/collision_object.wav',
  './audio/collisions/collision_ground.wav',
  './audio/collisions/collision_wall.wav',
  './audio/collisions/collision_heavy.wav',
  './audio/collisions/collision_debris.wav',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          void caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, copy))
            .catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
  );
});
