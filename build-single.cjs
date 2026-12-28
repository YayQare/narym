// Запуск из каталога проекта: node build-single.cjs
// Сборка использует только стандартную библиотеку Node.js.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;

function readPart(source, expr, description) {
  const match = source.match(expr);
  if (!match) throw new Error('В шаблоне не найден элемент «' + description + '»');
  return match[1];
}

function build(dir) {
  const file = name => path.join(dir, name);
  const read = name => fs.readFileSync(file(name), 'utf8').replaceAll('\r\n', '\n');
  const base64 = name => fs.readFileSync(file(name)).toString('base64');
  const keyboard = read('index.html'), cards = read('cards.html');
  const pdf = readPart(keyboard, /class="guide" href="([^"]+\.pdf)"/, 'PDF');
  if (!cards.includes('href="'+pdf+'"')) throw new Error('Разные руководства в разделах');
  const title = s => readPart(s, /<title>(.*?)<\/title>/,'заголовок');
  const screen = s => readPart(s, /<header class="top"><\/header>([\s\S]*?)<\/main>/,'содержимое');
  const helpText = s => readPart(s, /<dialog id="help"[\s\S]*?<\/button><\/div>([\s\S]*?)<a class="guide"/,'справка');
  const helpTitle = s => readPart(s, /<h2 id="help-title">([^<]*)<\/h2>/, 'заголовок справки');
  const otherDialogs = s => readPart(s, /<dialog id="help"[\s\S]*?<\/dialog>([\s\S]*?)<div id="toast"/, 'дополнительные окна');
  const style = ['base.css','keyboard.css','cards.css'].map(read).join('\n') +
    '\n.screen{display:contents}\n#help [data-view] p:last-child{margin-bottom:16px}\n';
  const app = read('app.js')
    .replace('href="index.html"', 'href="#keyboard"')
    .replace('href="cards.html"', 'href="#cards"');
  const inlineScript = code => '<script>\n' + code.replace(/<\/script/gi, '<\\/script') + '\n</script>\n';
  const section = (name,content,tag) => '<div class="'+tag+'" data-view="'+name+'"'+(name==='cards'?' hidden':'')+'>'+content+'</div>';
  const help = section('keyboard',helpText(keyboard),'instructions')+section('cards',helpText(cards),'instructions');
  const result = pdf.includes('narym-ru-') ? 'narym-ru.html' : 'narym.html';
  const name = result==='narym-ru.html' ? 'Нарым' : 'Нарым+';
  const combined = name + ' · Южноселькупская клавиатура и карточки';
  const header = keyboard.split('<link rel="stylesheet"')[0]
    .replaceAll(title(keyboard),combined)
    .replace(/(property="og:url" content="[^"]+\/)"(?=>)/, '$1'+result+'"');
  const inlinePdf = '<script type="application/octet-stream" id="manual">'+base64(pdf)+'</script>';
  const config = JSON.stringify({
    keyboard: {title:title(keyboard), heading:helpTitle(keyboard)},
    cards: {title:title(cards), heading:helpTitle(cards)}
  });
  let page = [
    header, '<style>', style, '</style></head><body class="typing">',
    '<main><header class="top"></header>',
    section('keyboard',screen(keyboard),'screen'),
    section('cards',screen(cards),'screen'),
    '</main>',
    '<dialog id="help" aria-labelledby="help-title"><div class="sheet">',
    '<div class="sheet-head"><h2 id="help-title"></h2><button class="tool" data-close aria-label="Закрыть" data-icon="close"></button></div>',
    help,
    '<a class="guide" target="_blank" rel="noopener">Руководство с примерами (PDF)</a>',
    '</div></dialog>',
    otherDialogs(keyboard),otherDialogs(cards),
    '<div id="toast" role="status" hidden></div>',
    '<script type="text/plain" id="font-license">'+read('assets/OFL.txt')+'</script>',
    inlineScript(app), inlineScript('(() => {\n'+read('keyboard.js')+'\n})();'),
    inlineScript('(() => {\n'+read('words.js')+'\n'+read('cards.js')+'\n})();'),
    inlinePdf,
    inlineScript('('+preparePage.toString()+')('+config+');'),
    '</body></html>'
  ].join('\n').replace(/^[ \t]+$/gm,'');
  const mime = {woff2:'font/woff2',svg:'image/svg+xml',png:'image/png'};
  page = page.replace(/assets\/[\w-]+\.(woff2|svg|png)/g,
    (name,ext) => 'data:' + mime[ext] + ';base64,' + base64(name));
  if (/ (?:src|href)="(?!data:|#|manifest\.webmanifest")|url\("(?!data:)/i.test(page))
    throw new Error('Остались ссылки на внешние ресурсы');
  fs.writeFileSync(path.join(dir,result),page,'utf8');
  console.log(result,Buffer.byteLength(page),'bytes');
  return ['index.html','cards.html',result,'app.js','keyboard.js','cards.js','words.js',
    'base.css','keyboard.css','cards.css','manifest.webmanifest',pdf,'assets/narym.svg',
    'assets/ob.svg','assets/sans.woff2','assets/bold.woff2','assets/round.woff2','assets/text.woff2',
    'assets/icon-192.png','assets/icon-512.png',result==='narym.html' ? 'assets/touch-plus.png' : 'assets/touch.png'];
}

// Код внутри готового HTML. Оба раздела живут в одном документе.
function preparePage(config) {
  const raw = document.querySelector('#manual');
  const bytes = Uint8Array.from(atob(raw.textContent.trim()), ch => ch.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], {type:'application/pdf'}));
  document.querySelector('.guide').href = url;
  raw.remove();
  const nav = document.querySelector('nav');
  const editor = document.querySelector('#text');
  const systemKey = document.querySelector('#system');
  function switchScreen() {
    const name = location.hash==='#cards' ? 'cards' : 'keyboard';
    const deck = name==='cards';
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    if (deck && document.activeElement===editor) editor.blur();
    document.body.classList.toggle('typing',!deck);
    document.body.classList.toggle('deck',deck);
    document.body.classList.toggle('native',!deck && systemKey.getAttribute('aria-pressed')==='true');
    document.querySelectorAll('[data-view]').forEach(el => {
      el.hidden = el.dataset.view !== name;
    });
    document.title = config[name].title;
    document.querySelector('#help-title').textContent = config[name].heading;
    document.querySelector('#toast').hidden = true;
    nav.querySelectorAll('a').forEach(a => {
      if (a.hash==='#'+name) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    window.scrollTo(0,0);
    if (!deck) window.dispatchEvent(new Event('resize'));
  }
  window.addEventListener('hashchange',switchScreen);
  switchScreen();
}

// Исполняется в sw.js. Состав и версия кеша вычисляются при сборке.
function offlineWorker(version, files) {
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
}

function writeWorker(dir,files) {
  const hash = require('node:crypto').createHash('sha256');
  for (const name of files) hash.update(name).update(fs.readFileSync(path.join(dir,name)));
  const version = hash.update(offlineWorker.toString()).digest('hex').slice(0,20);
  const source = '// Этот файл создаётся командой node build-single.cjs\n('+offlineWorker.toString()+')(' +
    JSON.stringify(version) + ', ' + JSON.stringify(files,null,2)+');\n';
  fs.writeFileSync(path.join(dir,'sw.js'),source);
}

const bundle = build(root);
const multi = path.join(root,'multi');
if (fs.existsSync(path.join(multi,'index.html'))) {
  const extras = build(multi);
  writeWorker(multi,extras);
  bundle.push(...extras.map(file=>'multi/'+file));
}
writeWorker(root,bundle);
const ru = path.join(root,'narym-ru');
if (fs.existsSync(path.join(ru,'index.html'))) {
  writeWorker(ru,build(ru));
  fs.copyFileSync(path.join(ru,'narym-ru.html'),path.join(root,'narym-ru.html'));
}
