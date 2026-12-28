"use strict";
const field = $('#text'), board = $('.board');
$('#history').innerHTML = tool('undo','Отменить') + tool('redo','Повторить');
$('#clipboard').innerHTML = tool('cut','Вырезать выделенное') + tool('copy','Скопировать выделение или весь текст') + tool('paste','Вставить');
const action = name => document.querySelector('[data-act="'+name+'"]');
const glyphs = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ru',{granularity:'grapheme'}) : null;
function* clusters(text) {
  if (glyphs) {
    for (const part of glyphs.segment(text)) yield part.segment;
  } else {
    yield* text.match(/\P{M}\p{M}*|\p{M}+/gu) || [];
  }
}
const acute = '\u0301', macron = '\u0304';
const longLetters = {'И':'Ӣ','и':'ӣ','У':'Ӯ','у':'ӯ'};
// Only the four requested substitutions. Never reorder a dot and a macron.
function compose(text) {
  return text.replace(/[ИиУу]\u0304/g, pair => longLetters[pair[0]]);
}
function snapshot() {
  return {text:field.value, start:field.selectionStart, end:field.selectionEnd, direction:field.selectionDirection};
}
function composed(s) {
  const text = compose(s.text);
  if (text === s.text) return s;
  const offset = i => compose(s.text.slice(0,i)).length;
  return {...s, text, start:offset(s.start), end:offset(s.end)};
}
function sameRange(s) {
  return s.text === field.value && s.start === field.selectionStart && s.end === field.selectionEnd;
}
const undoStack = [], redoStack = [];
let previous, beforeNative, composing = false, counting;
function update() {
  previous = snapshot();
  $('.writing').classList.toggle('empty', !previous.text);
  action('undo').disabled = !undoStack.length;
  action('redo').disabled = !redoStack.length;
  action('cut').disabled = previous.start === previous.end;
  action('copy').disabled = !previous.text;
  cancelAnimationFrame(counting);
  counting = requestAnimationFrame(() => {
    let n = 0;
    for (const c of clusters(field.value)) n++;
    const word = n%100>=11 && n%100<=14 ? 'знаков' : n%10===1 ? 'знак' : n%10>=2 && n%10<=4 ? 'знака' : 'знаков';
    $('#count').textContent = n + ' ' + word;
    saveSetting('draft',snapshot(),'sessionStorage');
  });
}
function focusField() {
  if (document.activeElement !== field) field.focus({preventScroll:true});
}
// Keep the active end of a multiline selection in view, including soft wraps.
let scrolling;
function showCaret() {
  cancelAnimationFrame(scrolling);
  scrolling = requestAnimationFrame(() => {
    if (field.scrollHeight <= field.clientHeight || !field.clientWidth) return;
    const css = getComputedStyle(field), mirror = document.createElement('div');
    mirror.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;pointer-events:none';
    for (const property of ['fontFamily','fontSize','lineHeight','padding','letterSpacing','tabSize','wordBreak']) mirror.style[property] = css[property];
    mirror.style.width = field.clientWidth + 'px';
    const pos = field.selectionDirection === 'backward' ? field.selectionStart : field.selectionEnd;
    // A range on the original text keeps the wrapping of the word under the caret.
    mirror.textContent = field.value + '\u200b';
    document.body.append(mirror);
    const range = document.createRange();
    range.setStart(mirror.firstChild,pos);
    range.setEnd(mirror.firstChild,pos+1);
    const rect = range.getBoundingClientRect();
    const margin = Math.max(2,(parseFloat(css.lineHeight)-rect.height)/2);
    const top = rect.top-margin, bottom = rect.bottom+margin;
    mirror.remove();
    if (top < field.scrollTop) field.scrollTop = top;
    else if (bottom > field.scrollTop + field.clientHeight) field.scrollTop = bottom - field.clientHeight;
  });
}
function restore(s, focus = true) {
  if (focus) focusField();
  if (field.value !== s.text) field.value = s.text;
  field.setSelectionRange(s.start,s.end,s.direction || 'none');
  update();
  showCaret();
}
function record(before, after, focus = true) {
  if (before.text !== after.text) {
    undoStack.push(before);
    if (undoStack.length > 120) undoStack.shift();
    redoStack.length = 0;
  }
  restore(after,focus);
}
function travel(from,to) {
  if (!from.length) return;
  to.push(snapshot());
  restore(from.pop());
}
function replace(text, start=field.selectionStart, end=field.selectionEnd, normalize=/\s/u.test(text)) {
  const old = snapshot();
  text = text.replace(/\r\n?/g,'\n');
  const pos = start + text.length;
  const next = {text:old.text.slice(0,start)+text+old.text.slice(end), start:pos, end:pos};
  record(old,normalize ? composed(next) : next);
}
function finalize() {
  const s = snapshot(), ready = composed(s);
  if (ready !== s) record(s,ready,false);
  return ready;
}
function previousGlyph(pos) {
  const text = field.value.slice(0,pos);
  if (glyphs && pos) return glyphs.segment(text).containing(pos-1).segment;
  return [...clusters(text)].pop() || '';
}
function move(direction) {
  const {text,start,end} = snapshot();
  let next = direction>0 ? end : start;
  if (start === end) {
    if (direction<0) next -= previousGlyph(start).length;
    else next += (clusters(text.slice(end)).next().value || '').length;
  }
  focusField();
  field.setSelectionRange(next,next);
  showCaret();
}
function erase() {
  const {start,end} = snapshot();
  if (start !== end) return replace('');
  if (!start) return;
  const last = previousGlyph(start);
  // One press removes an extra mark. The dedicated dotted letter stays together.
  replace('',start-(/[\u0301\u0304]$/u.test(last) ? 1 : last.length),start);
}
function accent(mark) {
  const {start,end,text} = snapshot();
  const ch = start === end ? previousGlyph(start) : text.slice(start,end);
  if (!/^[аеёиоуыэюяӓӧӱӣӯ][\u0307\u0301\u0304]*$/iu.test(ch)) {
    say('Поставьте курсор после гласной или выделите её');
    return;
  }
  const expanded = ch.replace(/[ӢӣӮӯ]/g, c => c.normalize('NFD'));
  const next = expanded.includes(mark) ? expanded.replace(mark,'') : expanded+mark;
  replace(next,end-ch.length,end);
}
function finishNative() {
  const now = snapshot(), before = beforeNative || previous;
  beforeNative = null;
  const input = composed(now);
  if (before.text !== now.text) {
    undoStack.push(before);
    if (undoStack.length>120) undoStack.shift();
    redoStack.length=0;
  }
  if (now !== input) restore(input,false);
  else update();
}
field.addEventListener('beforeinput', event => {
  if (event.cancelable && ['historyUndo','historyRedo'].includes(event.inputType)) {
    event.preventDefault();
    dispatch(event.inputType==='historyUndo'?'undo':'redo');
    return;
  }
  if (!composing) beforeNative = snapshot();
});
field.addEventListener('compositionstart', () => { beforeNative=snapshot(); composing=true; });
field.addEventListener('compositionend', () => { composing=false; finishNative(); });
field.addEventListener('input', () => { if (!composing) finishNative(); });
field.addEventListener('keydown',event => {
  if ((event.metaKey || event.ctrlKey) && ['KeyZ','KeyY'].includes(event.code)) {
    event.preventDefault();
    dispatch(event.shiftKey || event.code==='KeyY' ? 'redo' : 'undo');
  }
});
function selectionChange() {
  action('cut').disabled = field.selectionStart===field.selectionEnd;
}
document.addEventListener('selectionchange',selectionChange);
field.addEventListener('selectionchange',selectionChange);
field.addEventListener('select',selectionChange);
window.addEventListener('pagehide',()=>saveSetting('draft',snapshot(),'sessionStorage'));
async function copy(cut = false, whole = false) {
  const s = finalize(), selected = !whole && s.start!==s.end;
  if (cut && !selected) return;
  const text = selected ? s.text.slice(s.start,s.end) : s.text;
  if (!text) return;
  let success = false;
  try {
    await navigator.clipboard.writeText(text);
    success=true;
  } catch {
    if (!sameRange(s)) return;
    focusField();
    if (!selected) field.select();
    try { success = document.execCommand('copy'); } catch {}
    if (success) field.setSelectionRange(s.start,s.end,s.direction);
  }
  if (!success) return say('Выберите «Скопировать» в меню выделенного текста');
  if (cut && sameRange(s)) {
    replace('');
    say('Фрагмент вырезан');
  } else say(selected ? 'Фрагмент скопирован' : 'Текст скопирован');
}
async function paste() {
  const s = snapshot();
  try {
    const value = await navigator.clipboard.readText();
    if (!sameRange(s)) return say('Курсор переместился. Повторите вставку');
    if (!value) return say('В буфере нет текста');
    replace(value,s.start,s.end,true);
  } catch {
    focusField();
    say('Удерживайте палец в поле и выберите «Вставить»');
  }
}
async function share() {
  const {text} = finalize();
  if (!text.trim()) return say('Сначала наберите текст');
  if (!navigator.share) return copy(false,true);
  try { await navigator.share({text}); }
  catch (e) {
    if (e.name !== 'AbortError') say('Не удалось открыть меню. Скопируйте текст');
  }
}

let shift = 'off', shiftedAt = -Infinity, numeric = false;
const extra = ['ӓ','ӧ','ӱ','и̇','ӄ','ӈ','ӷ','ӽ','җ','ҷ'];
const letters = [extra, ...['йцукенгшщзхъ','фывапролджэё','ячсмитьбю'].map(s=>[...s])];
const symbols = ['1234567890№%','!?«»():;—–/"',"+−=×÷@#&*…’'",'[]{}<>_~\\'].map(s=>[...s]);
const labels = {
  shift:'Shift. Дважды для Caps Lock',back:'Удалить слева', left:'Курсор влево',right:'Курсор вправо',
  enter:'Новая строка',space:'Пробел',acute:'Ударение',macron:'Долгота',numbers:'Цифры и знаки',letters:'Буквы'
};
function key(row, value, {cmd='',width=1,style=''} = {}) {
  const el = document.createElement('button');
  el.style.setProperty('--w',width);
  el.className='key '+style+' '+cmd;
  el.type='button';
  if (cmd) {
    el.dataset.cmd = cmd;
    el.setAttribute('aria-label',labels[cmd]);
    el.title=labels[cmd];
    if (icons[cmd]) el.innerHTML=icon(cmd);
    else if (style==='mark') el.append(document.createElement('span'));
    else el.textContent=value;
  } else {
    el.dataset.value=value;
    el.textContent=value;
  }
  row.append(el);
}
function drawBoard() {
  board.replaceChildren();
  for (let i=0;i<5;i++) {
    const row = document.createElement('div');
    row.className='row';
    board.append(row);
    const fn = (cmd,width=1,text='',style='func') => key(row,text,{cmd,width,style});
    if (i===4) {
      fn(numeric?'letters':'numbers',1.65,numeric?'АБВ':'123');
      key(row,'-');key(row,',');
      fn('space',3.8,'Пробел','');
      key(row,'.');
      fn('left');fn('right');fn('enter',1.55);
      continue;
    }
    if (i===3) {
      if (numeric) fn('letters',1.5,'АБВ');
      else fn('shift',1.5);
    }
    for (const letter of (numeric?symbols:letters)[i]) key(row,letter,{style:i===0&&!numeric?'special':''});
    if (i===0 && !numeric) {
      fn('acute',1,'','mark');fn('macron',1,'','mark');
    }
    if (i===3) fn('back',1.5);
  }
  changeShift(shift);
}
function changeShift(state) {
  shift = state;
  if (numeric) return;
  const el = $('.key.shift');
  el.innerHTML = icon(state==='locked'?'caps':'shift');
  el.classList.toggle('active',state!=='off');
  el.classList.toggle('caps',state==='locked');
  el.setAttribute('aria-pressed',String(state!=='off'));
  el.setAttribute('aria-label', state==='locked'?'Выключить Caps Lock':labels.shift);
  board.querySelectorAll('[data-value]').forEach(button=>{
    const value = button.dataset.value;
    button.textContent = shift==='off' ? value : value.toUpperCase();
  });
}
function dispatch(cmd) {
  switch(cmd) {
    case 'shift': {
      const now = performance.now();
      if (shift==='off') { shiftedAt=now; changeShift('once'); }
      else changeShift(shift==='once' && now-shiftedAt<430 ? 'locked' : 'off');
      break;
    }
    case 'letters':case 'numbers':numeric=!numeric;drawBoard();break;
    case 'space':replace(' ');break;
    case 'enter':replace('\n');break;
    case 'back':erase();break;
    case 'left':move(-1);break;
    case 'right':move(1);break;
    case 'acute':accent(acute);break;
    case 'macron':accent(macron);break;
    case 'cut':copy(true);break;
    case 'copy':copy();break;
    case 'paste':paste();break;
    case 'undo':travel(undoStack,redoStack);break;
    case 'redo':travel(redoStack,undoStack);break;
  }
}
function typeKey(el) {
  if (el.dataset.cmd) return dispatch(el.dataset.cmd);
  const value = el.textContent;
  replace(value);
  if (shift==='once' && /\p{L}/u.test(value)) changeShift('off');
}
// Preserve the textarea selection on mouse and touch. A click with detail=0
// is also generated by keyboard activation and assistive technology.
const presses = new Map();
board.addEventListener('pointerdown',event => {
  const el=event.target.closest('button');
  if (!el || event.button!==0) return;
  event.preventDefault();
  el.setPointerCapture(event.pointerId);
  el.classList.add('held');
  const repeat = ['back','left','right'].includes(el.dataset.cmd);
  const press={el,repeat};
  presses.set(event.pointerId,press);
  if (repeat) {
    typeKey(el);
    press.delay=setTimeout(()=>{press.interval=setInterval(()=>typeKey(el),80);},430);
  }
});
function endPress(event) {
  const press=presses.get(event.pointerId);
  if (!press) return;
  presses.delete(event.pointerId);
  clearTimeout(press.delay);
  clearInterval(press.interval);
  press.el.classList.remove('held');
  if (event.type!=='pointerup' || press.repeat) return;
  const r=press.el.getBoundingClientRect();
  if (event.clientX>=r.left-9 && event.clientX<=r.right+9 && event.clientY>=r.top-9 && event.clientY<=r.bottom+9) typeKey(press.el);
}
for (const name of ['pointerup','pointercancel','lostpointercapture']) board.addEventListener(name,endPress);
window.addEventListener('blur',()=>{ for (const pointerId of presses.keys()) endPress({pointerId}); });
board.addEventListener('click',event=>{
  const el=event.target.closest('button');
  if (el && !event.detail) typeKey(el);
});
$('.editing').addEventListener('mousedown',e=>{ if(e.target.closest('button')) e.preventDefault(); });
$('.editing').addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');
  if (el) dispatch(el.dataset.act);
});
$('#share').onclick=share;
function fitNative() {
  const view=window.visualViewport;
  if (view && document.body.classList.contains('native')) {
    document.body.style.setProperty('--available',view.height+'px');
  }
  showCaret();
}
$('#system').onclick = () => {
  const s=snapshot(), native = document.body.classList.toggle('native');
  field.blur();
  field.inputMode=native?'text':'none';
  $('#system').setAttribute('aria-pressed',String(native));
  $('#system').title=native?'Вернуть нарымскую клавиатуру':'Системная клавиатура';
  $('#system').setAttribute('aria-label',$('#system').title);
  fitNative();
  restore(s);
};
window.visualViewport?.addEventListener('resize',fitNative);
window.addEventListener('resize',fitNative);
const faces = [
  ['Narym','Noto Sans'],
  ['Book','Charis SIL'],
  ['Round','Montserrat Alternates']
];
const font = readSetting('font',{face:'Narym',size:25});
function setFont() {
  field.style.fontFamily=font.face+', Narym, sans-serif';
  field.style.fontSize=font.size+'px';
  $('#size-label').textContent=font.size;
  for (const el of $('#font-options').children) el.setAttribute('aria-pressed',String(el.dataset.face===font.face));
  saveSetting('font',font);
  showCaret();
}
for (const [face,name] of faces) {
  const button=document.createElement('button');
  button.dataset.face=face;
  button.textContent=name;
  const sample=document.createElement('span');
  sample.style.fontFamily=face;
  sample.textContent='И̇̄ и̇́ Ӱ́ ӧ̄ ма̄т ӄа́йӷэт';
  button.append(sample);
  button.onclick=()=>{font.face=face;setFont();};
  $('#font-options').append(button);
}
$('#size').value=font.size;
$('#size').oninput=event=>{font.size=Number(event.target.value);setFont();};
$('#typeface').onclick=()=>$('#fonts').showModal();
setFont();
drawBoard();
restore(readSetting('draft',{text:'',start:0,end:0},'sessionStorage'),false);
