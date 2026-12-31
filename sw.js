/**
 * Service worker: exists to make MathIT installable (Android/TWA and
 * Microsoft Store packaging both require one), not to cache aggressively.
 *
 * netlify.toml deliberately serves index.html, admin.html, mathit-auth.js
 * and preview.html with `must-revalidate, max-age=0` - the app changes
 * often and a kid mid-practice on a stale build is worse than one extra
 * network round trip. This worker keeps that promise: every request goes
 * to the network first, and the cache is only a fallback for when there is
 * no network at all (so the installed app opens to *something* offline
 * rather than a browser error page), never a reason to skip a fresh fetch.
 */
const CACHE = 'mathit-shell-v1';
const SHELL = ['/', '/manifest.json', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then(res => {
        // Only the small shell is worth keeping offline-fresh; everything
        // else (API calls, other pages) just passes through untouched.
        if (res.ok && SHELL.includes(new URL(event.request.url).pathname)) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then(cached => cached || caches.match('/')))
  );
});
