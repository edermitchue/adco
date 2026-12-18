// Service worker do ADCO: deixa a versão web/iPhone abrir sem internet.
// Com internet busca sempre a versão nova (espera até 6 s) e atualiza a cópia guardada.
// Chamadas ao Supabase (outro domínio) não passam por aqui.
const CACHE = 'adco-v1';
const ARQS = ['./', 'index.html', 'logo.png', 'logo-branco.png', 'icon-180.png', 'icon-512.png', 'manifest.json', 'lib/pdf-lib.min.js', 'lib/jszip.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ARQS.map(a => c.add(a).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const rede = fetch(req).then(r => { if (r && r.ok) cache.put(req, r.clone()); return r; });
    const prazo = new Promise(ok => setTimeout(() => ok(null), 6000));
    try {
      const r = await Promise.race([rede, prazo]);
      if (r) return r;
    } catch (err) { /* sem internet */ }
    const c = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('index.html') : null);
    if (c) return c;
    return rede.catch(() => new Response('Sem internet e sem cópia guardada.', { status: 503 }));
  })());
});
