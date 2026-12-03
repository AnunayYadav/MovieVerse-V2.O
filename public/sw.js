// Minimal Service Worker for MovieVerse PWA installability.
// Intentionally avoids caching API/video streams so playback and live data stay fresh.

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Pass-through to network; required by browsers for PWA installability criteria.
  if (event.request.method !== 'GET') return;
});
