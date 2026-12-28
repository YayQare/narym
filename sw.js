// Этот файл создаётся командой node build-single.cjs
(function offlineWorker(version, files) {
  const base = new URL(self.registration.scope);
  const prefix = 'narym:' + base.pathname + ':';
  const name = prefix + version;
  const resources = new Set(files.map(file => new URL(file,base).href));
  function key(request) {
    const url = new URL(request.url);
    url.search = '';
    url.hash = '';
    if (url.pathname.endsWith('/')) url.pathname += 'index.html';
    return resources.has(url.href) ? url.href : null;
  }
  let pending;
  async function complete() {
    if (pending) return pending;
    pending = (async () => {
      const cache = await caches.open(name);
      const present = new Set((await cache.keys()).map(req=>req.url));
      const missing = [...resources].filter(url => !present.has(url));
      // addAll сохраняет набор атомарно. При обрыве остаётся предыдущая версия.
      if (missing.length) await cache.addAll(missing.map(url => new Request(url,{cache:'reload'})));
      return true;
    })();
    try { return await pending; } finally { pending = null; }
  }
  self.addEventListener('install', event => {
    event.waitUntil(complete().then(()=>self.skipWaiting()));
  });
  self.addEventListener('activate', event => {
    event.waitUntil((async () => {
      await self.clients.claim();
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== name).map(k => caches.delete(k)));
    })());
  });
  self.addEventListener('message', event => {
    if (event.data?.type !== 'narym-check' || !event.ports[0]) return;
    const port = event.ports[0];
    event.waitUntil(complete().then(()=>port.postMessage({ready:true}),()=>port.postMessage({ready:false})));
  });
  self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = key(request);
    if (!url) return;
    event.respondWith((async () => {
      let response;
      try { response = await caches.match(url,{cacheName:name,ignoreVary:true}); } catch {}
      if (!response) return fetch(request);
      // Некоторые просмотрщики запрашивают фрагмент PDF вместо целого документа.
      const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range')||'');
      if (!range || !url.endsWith('.pdf')) return response;
      const blob = await response.blob();
      const start = Number(range[1]);
      const end = Math.min(range[2] ? Number(range[2]) : blob.size-1,blob.size-1);
      if (start>end) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+blob.size}});
      return new Response(blob.slice(start,end+1), {status:206,headers:{
        'Content-Range':'bytes '+start+'-'+end+'/'+blob.size,
        'Content-Type':'application/pdf','Content-Length':String(end-start+1),'Accept-Ranges':'bytes'
      }});
    })());
  });
})("e4ff239c1ca07a923fe2", [
  "index.html",
  "cards.html",
  "narym-ru.html",
  "app.js",
  "keyboard.js",
  "cards.js",
  "words.js",
  "base.css",
  "keyboard.css",
  "cards.css",
  "manifest.webmanifest",
  "output/pdf/narym-ru-guide.pdf",
  "assets/narym.svg",
  "assets/ob.svg",
  "assets/sans.woff2",
  "assets/bold.woff2",
  "assets/round.woff2",
  "assets/text.woff2",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/touch.png",
  "multi/index.html",
  "multi/cards.html",
  "multi/narym.html",
  "multi/app.js",
  "multi/keyboard.js",
  "multi/cards.js",
  "multi/words.js",
  "multi/base.css",
  "multi/keyboard.css",
  "multi/cards.css",
  "multi/manifest.webmanifest",
  "multi/output/pdf/narym-guide-v2.pdf",
  "multi/assets/narym.svg",
  "multi/assets/ob.svg",
  "multi/assets/sans.woff2",
  "multi/assets/bold.woff2",
  "multi/assets/round.woff2",
  "multi/assets/text.woff2",
  "multi/assets/icon-192.png",
  "multi/assets/icon-512.png",
  "multi/assets/touch-plus.png"
]);
