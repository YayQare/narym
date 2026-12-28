"use strict";
const $ = selector => document.querySelector(selector);
const icons = {
  keyboard: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15.5h8"/>',
  cards: '<rect x="6" y="7" width="15" height="13" rx="2.5"/><path d="M3 15V6a2 2 0 0 1 2-2h12m-7 8h7m-7 3h4"/>',
  help: '<circle cx="12" cy="12" r="9.25"/><path d="M9.4 9a2.7 2.7 0 1 1 4 2.4q-1.4.7-1.4 2.1M12 16.8h.01"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  undo: '<path d="M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6v2"/>',
  redo: '<path d="m16 5 5 5-5 5M21 10H10a6 6 0 0 0-6 6v2"/>',
  cut: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8 8 20 20M8 16 20 4"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1"/>',
  paste: '<rect x="8" y="2.5" width="8" height="4.5" rx="1.5"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M8 12h8m-8 4h5"/>',
  share: '<path d="M12 14V2m-4 4 4-4 4 4m-9 4H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V11a1 1 0 0 0-1-1h-2"/>',
  shift: '<path d="M7 20v-8H3l9-9 9 9h-4v8Z"/>',
  caps: '<path d="M7 16v-5H3l9-9 9 9h-4v5zM7 20h10"/>',
  back: '<path d="M9 5h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-7-7zM11 9l6 6m-6 0 6-6"/>',
  enter: '<path d="M20 5v10H4m5-5-5 5 5 5"/>',
  left: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  right: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  more: '<path d="m7 10 5 5 5-5"/>',
  check: '<path d="m4 12 5.5 5.5L20 6"/>',
  again: '<path d="M3 4v6h6M3.5 10a8.6 8.6 0 1 1 .25 5"/>',
  progress: '<path d="M5 20v-7m7 7V4m7 16V9"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 16v4h16v-4"/>',
  reveal: '<path d="M2 12q10-16 20 0Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  swap: '<path d="M4 7h16l-4-4M20 17H4l4 4"/>'
};
function icon(name) {
  return '<svg class="icon" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';
}
function fillIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
}
function tool(name, label, extra = '') {
  return '<button class="tool" data-act="'+name+'" title="'+label+'" aria-label="'+label+'" '+extra+'>'+icon(name)+'</button>';
}
const isDeck = document.body.classList.contains('deck');
$('.top').innerHTML = `
  <div class="brand"><img src="assets/narym.svg" alt="" width="44" height="44">
    <div>Нарым<small>Южноселькупский язык</small></div>
  </div>
  <nav aria-label="Разделы">
    <a href="index.html" ${isDeck ? '' : 'aria-current="page"'}>${icon('keyboard')}Клавиатура</a>
    <a href="cards.html" ${isDeck ? 'aria-current="page"' : ''}>${icon('cards')}Карточки</a>
  </nav>
  ${tool('help','Как пользоваться')}
`;
const multilingual = document.documentElement.dataset.edition === 'multi';
// У каждой версии на Pages свой черновик, свои настройки и результаты.
// В прежней русско-нарымской версии ключи остаются без изменений.
const storagePrefix = multilingual ? 'narym.multi.' : 'narym.';
const pairedSite = location.pathname.startsWith('/narym/') &&
  ['yayqare.github.io','localhost','127.0.0.1'].includes(location.hostname);
if (pairedSite) {
  const other = document.createElement('a');
  other.className = 'other-edition';
  other.textContent = multilingual ? 'Открыть русско-нарымскую версию' : 'Открыть многоязычную версию';
  const page = multilingual ? '/narym/narym-ru.html' : '/narym/multi/narym.html';
  other.href = page;
  other.addEventListener('click', () => {
    other.href = page + (document.body.classList.contains('deck') ? '#cards' : '');
  });
  $('#help .sheet').append(other);
}
const credit = document.createElement('div');
credit.className = 'credit';
credit.innerHTML = 'Разработка — <b>Григорий Коротких</b> <i>·</i> <span>АНО «Межэтническая ассоциация «Ильсат» («Душа»)</span>';
$('#help .sheet').append(credit);
fillIcons();
document.querySelectorAll('[data-act="help"]').forEach(el => el.onclick = () => $('#help').showModal());
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
  });
});
let toastTimer;
function say(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 3200);
}
function readSetting(key, fallback, storage = 'localStorage') {
  try {
    let value = window[storage].getItem(storagePrefix+key);
    if (value === null && multilingual && location.protocol === 'file:') {
      value = window[storage].getItem('narym.'+key);
    }
    return JSON.parse(value) ?? fallback;
  }
  catch { return fallback; }
}
function saveSetting(key, value, storage = 'localStorage') {
  try { window[storage].setItem(storagePrefix+key, JSON.stringify(value)); return true; }
  catch { return false; }
}

// Проверяем запись файлов, а не только наличие сети или регистрацию работника.
(function offlineMode() {
  if (location.protocol === 'file:') return;
  const help = document.querySelector('#help');
  const panel = document.createElement('div');
  panel.className = 'offline';
  panel.innerHTML = '<b role="status"></b><span></span><button type="button" hidden>Повторить загрузку</button>';
  help.querySelector('.sheet-head').after(panel);
  const status = panel.querySelector('b'), hint = panel.querySelector('span');
  const retry = panel.querySelector('button');
  function show(state, title, text) {
    panel.dataset.state = state;
    status.textContent = title;
    hint.textContent = text;
    retry.hidden = state !== 'failed';
  }
  if (!isSecureContext || !('serviceWorker' in navigator)) {
    show('unsupported','Автономный запуск недоступен','Откройте ссылку в Safari по HTTPS и разрешите хранение данных сайта.');
    return;
  }
  const sw = navigator.serviceWorker;
  const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  // На Pages обе версии обслуживает один скрипт, в отдельном архиве — свой.
  const worker = new URL(pairedSite ? '/narym/sw.js' : './sw.js', location.href);
  let checking = false, connected = false;
  function reportReady() {
    show('ready','Готово без интернета', installed ?
      'Клавиатура, карточки и PDF сохранены на устройстве.' :
      'В этом браузере всё сохранено. После установки откройте приложение с экрана «Домой» при наличии сети и проверьте эту надпись ещё раз.');
    if (!connected && !readSetting('offlineNotice',false)) {
      if (!help.open) say('Готово без интернета');
      saveSetting('offlineNotice',true);
    }
    connected = true;
  }
  function verify(active) {
    return new Promise((resolve,reject) => {
      const channel = new MessageChannel();
      const timer = setTimeout(() => {channel.port1.close();reject();}, 60000);
      channel.port1.onmessage = event => {
        clearTimeout(timer);
        channel.port1.close();
        if (event.data?.ready) resolve(); else reject();
      };
      active.postMessage({type:'narym-check'}, [channel.port2]);
    });
  }
  function activated(reg) {
    const candidate = reg.active || reg.waiting || reg.installing;
    return new Promise((resolve,reject) => {
      if (!candidate) {reject(); return;}
      function check() {
        if (candidate.state === 'activated') resolve(candidate);
        else if (candidate.state === 'redundant') reject();
        else return;
        candidate.removeEventListener('statechange',check);
      }
      candidate.addEventListener('statechange',check);
      check();
    });
  }
  async function prepare() {
    if (checking) return;
    checking = true;
    if (!connected) show('pending','Сохраняем для работы без сети…','Оставьте приложение открытым до завершения загрузки.');
    try {
      // При запуске в авиарежиме уже установленный скрипт доступен без регистрации.
      let active = sw.controller;
      if (!active || active.scriptURL !== worker.href) {
        const reg = await sw.register(worker.href,{updateViaCache:'none'});
        active = await activated(reg);
      }
      await verify(active);
      reportReady();
    } catch {
      connected = false;
      show('failed','Загрузка не завершена','Проверьте подключение и свободное место, затем повторите загрузку.');
    } finally { checking = false; }
  }
  retry.onclick = prepare;
  sw.addEventListener('controllerchange',prepare);
  window.addEventListener('online',prepare);
  window.addEventListener('pageshow',event=>{if(event.persisted)prepare();});
  document.querySelectorAll('[data-act="help"]').forEach(b => b.addEventListener('click',prepare));
  if (installed && navigator.storage?.persist) navigator.storage.persist().catch(()=>{});
  prepare();
})();
