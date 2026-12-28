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
  const header = keyboard.split('<link rel="stylesheet"')[0];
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
  if (/ (?:src|href)="(?!data:|#)|url\("(?!data:)/i.test(page))
    throw new Error('Остались ссылки на внешние ресурсы');
  const result = pdf.includes('narym-ru-') ? 'narym-ru.html' : 'narym.html';
  fs.writeFileSync(path.join(root,result),page,'utf8');
  console.log(result,Buffer.byteLength(page),'bytes');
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

build(root);
if (fs.existsSync(path.join(root,'multi','index.html'))) require('./multi/build-single.cjs');
