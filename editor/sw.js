const path = new URL(self.registration.scope).pathname,
  prefix = 'shell-' + encodeURIComponent(path) + ':',
  shell = prefix + '633c07ce6b88',
  media = 'media-v2-' + path
self.addEventListener('install', (e) => e.waitUntil(caches.open(shell).then((c) => c.addAll(["./","artwork.js","card-picker.js","forms.js","github.js","icon192.png","icon512.png","index.html","main.js","manifest.webmanifest","media.js","simulator.js","style.css","vault.js","shared/base.css","shared/cinzel-license.txt","shared/cinzel.woff2","shared/foil.dta","shared/foil.wav","shared/frames.js","shared/game.js","shared/icons.js","shared/images.js","shared/lucide-license.txt","shared/opening.css","shared/opening.js","shared/packs.dta","shared/rules.js","shared/sky.dta","shared/sound.js","shared/store.js","shared/tiers.js","shared/tree.js","shared/ui.js"]))))
self.addEventListener('activate', (e) =>
  e.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((k) => (k.startsWith(prefix) && k !== shell) || k === 'media-' + path)
              .map((k) => caches.delete(k)),
          ),
        ),
    ]),
  ),
)
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (
    !url.href.startsWith(self.registration.scope) ||
    e.request.method !== 'GET' ||
    url.pathname.startsWith(path + 'data/')
  )
    return
  e.respondWith(
    (async () => {
      const image = url.pathname.startsWith(path + 'assets/')
      const cache = await caches.open(image ? media : shell)
      const hit = await cache.match(e.request, { ignoreSearch: true })
      if (hit) return hit
      const r = await fetch(e.request)
      if (image && r.ok) await cache.put(e.request, r.clone())
      return r
    })(),
  )
})
