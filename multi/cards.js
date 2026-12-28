"use strict";

const cards = Object.entries(topics).flatMap(([topic,entries]) =>
  entries.map(([sel,ru,tr,tt,note]) => ({
    topic,sel,ru,tr,tt,note,id:sel.normalize('NFC')+' | '+ru.normalize('NFC')
  }))
);
const byId = new Map(cards.map(c=>[c.id,c]));
const languages = {ru:'Русский',tr:'Турецкий',tt:'Татарский'};
const mode = $('#mode'), topic = $('#topic');
for (const name of Object.keys(topics)) topic.add(new Option(name,name));
const key = 'cards.v1';
const emptyScore = () => ({streak:0,tries:0,hits:0});
const saved = readSetting(key,{});
let scores = new Map(), queue = [], revealed = false, pending = null;
let reviewMode = saved.review === true;
function validScore(s) {
  return s && [s.streak,s.tries,s.hits].every(n=>Number.isSafeInteger(n) && n>=0)
    && s.streak<=2 && s.hits<=s.tries && s.streak<=s.hits;
}
for (const c of cards) {
  const score = saved.scores?.[c.id];
  scores.set(c.id,validScore(score)?score:emptyScore());
}
if (Object.hasOwn(topics,saved.topic)) topic.value=saved.topic;
if (['sel','ru','tr','tt'].includes(saved.mode)) mode.value=saved.mode;
const currentSet = () => cards.filter(c=>!topic.value || c.topic===topic.value);
const scoreOf = card => scores.get(card.id);
const learned = c => scoreOf(c).streak===2;
function persist() {
  const state = {topic:topic.value,mode:mode.value,queue,review:reviewMode,scores:Object.fromEntries(scores)};
  $('#no-storage').hidden = saveSetting(key,state);
}
// The queue rotates after each response. Previously seen words reappear
// among new ones instead of being deferred until the end of the deck.
function resetQueue(previous=[]) {
  const set = currentSet().filter(c=>reviewMode || !learned(c));
  const ids = new Set(set.map(c=>c.id));
  queue = Array.isArray(previous) ? previous.filter(id=>ids.delete(id)) : [];
  if (!reviewMode || !queue.length) queue.push(...ids);
  draw();
}
function showText(el, value, lang) {
  el.lang=lang;
  el.textContent=value;
  el.classList.toggle('long',value.length>10 && value.length<=18);
  el.classList.toggle('very-long',value.length>18);
}
function summary() {
  const list = currentSet(), done = list.filter(learned).length;
  const started = list.filter(c=>scoreOf(c).tries>0 && !learned(c)).length;
  $('#learned').textContent='Выучено '+done+' из '+list.length;
  $('#done').style.width = (done/list.length*100)+'%';
  $('#review').style.width = (started/list.length*100)+'%';
  $('#learning').textContent='В работе '+started+' · Новых '+(list.length-started-done);
}
function cardLevel(c) {
  const s=scoreOf(c);
  $('#level').textContent = s.streak===2 ? 'Выучено' : s.tries ? 'Повторение' : 'Новое';
  for(let j=0;j<2;j++) {
    const dot=document.createElement('i');
    if (j<s.streak) dot.className='on';
    $('#level').append(dot);
  }
}
function draw() {
  revealed=false;
  const c = byId.get(queue[0]), face=$('.flashcard');
  $('#mode-text').textContent=mode.selectedOptions[0].text;
  $('#topic-text').textContent=topic.selectedOptions[0].text;
  $('#translation').hidden=true;
  $('#repeat').hidden=$('#remember').hidden=true;
  $('#flip').hidden=!c;
  $('#more').hidden=!!c;
  face.classList.remove('revealed');
  face.classList.toggle('front',!!c);
  face.classList.toggle('finished',!c);
  if (c) {
    $('#category').textContent=c.topic;
    cardLevel(c);
    $('#question').textContent=mode.value==='sel'?'Как по-русски?':'Как по-нарымски?';
    showText($('#word'),c[mode.value],mode.value);
  } else {
    reviewMode=false;
    $('#category').textContent=topic.value || 'Все темы';
    $('#level').textContent='Готово';
    $('#question').textContent='Вы выучили все карточки';
    showText($('#word'),currentSet().length+' из '+currentSet().length,'ru');
    $('#more').textContent=topic.value?'Повторить тему':'Повторить набор';
  }
  summary();
  persist();
}
function flip() {
  const c=byId.get(queue[0]);
  if (!c || revealed) return;
  revealed=true;
  $('.flashcard').classList.replace('front','revealed');
  $('#question').textContent='';
  const language = mode.value==='sel'?'ru':'sel';
  showText($('#answer'),c[language],language);
  $('#hints').replaceChildren();
  for (const [lang,label] of Object.entries(languages)) {
    if (lang===language || lang===mode.value) continue;
    const block=document.createElement('div'), title=document.createElement('small'), text=document.createElement('span');
    title.textContent=label;
    text.textContent=c[lang];
    text.lang=lang;
    block.append(title,text);
    $('#hints').append(block);
  }
  $('#note').textContent=c.note||'';
  $('#translation').hidden=false;
  $('#flip').hidden=true;
  $('#repeat').hidden=$('#remember').hidden=false;
}
function grade(remember) {
  if (!revealed) return;
  const id=queue.shift(), score=scores.get(id);
  score.tries++;
  if (remember) score.hits++;
  score.streak=remember?Math.min(2,score.streak+1):0;
  if (score.streak<2) queue.splice(remember ? 5 : 2,0,id);
  draw();
}
topic.onchange=()=>{reviewMode=false;resetQueue();};
mode.onchange=draw;
$('.flashcard').onclick=flip;
$('#flip').onclick=flip;
$('#repeat').onclick=()=>grade(false);
$('#remember').onclick=()=>grade(true);
$('#more').onclick=()=>{reviewMode=true;resetQueue();};
function listScores() {
  const mastered=cards.filter(learned).length;
  const tries=cards.reduce((n,c)=>n+scoreOf(c).tries,0);
  $('#totals').textContent='Выучено '+mastered+' из '+cards.length+' · Ответов '+tries;
  const list=$('#vocabulary');
  list.replaceChildren();
  for (const name of Object.keys(topics)) {
    const title=document.createElement('h3');
    title.textContent=name;
    list.append(title);
    for (const c of cards.filter(c=>c.topic===name)) {
      const el=document.createElement('button');
      el.className='entry';
      const word=document.createElement('span'), translation=document.createElement('span'), status=document.createElement('span');
      word.lang='sel';
      word.textContent=c.sel;
      translation.textContent=c.ru;
      status.className='score';
      if (learned(c)) {
        status.classList.add('mastered');
        status.innerHTML=icon('check');
        status.setAttribute('aria-label','Выучено');
      } else if (scoreOf(c).tries) {
        status.classList.add('partial');
        status.setAttribute('aria-label','В работе');
      } else status.setAttribute('aria-label','Новое');
      el.append(word,translation,status);
      el.onclick=()=>{
        if (topic.value && topic.value!==c.topic) {
          topic.value='';
          reviewMode=false;
          queue=cards.filter(card=>!learned(card)).map(card=>card.id);
        }
        queue=[c.id,...queue.filter(id=>id!==c.id)];
        $('#results').close();
        draw();
      };
      list.append(el);
    }
  }
}
function importStatus(message='') {
  $('#import-info').textContent=message;
  $('#import-info').hidden=!message;
  $('#confirm').hidden=!pending;
}
$('#progress').onclick=()=>{
  pending=null;
  importStatus();
  listScores();
  $('#results').showModal();
  $('#results').scrollTop=0;
};
function download(content,type,ext) {
  const blob=new Blob([content],{type});
  const anchor=document.createElement('a');
  anchor.href=URL.createObjectURL(blob);
  anchor.download='narym-'+new Date().toISOString().slice(0,10)+'.'+ext;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(anchor.href),60000);
}
$('#backup').onclick=()=>{
  const records=cards.map(c=>({id:c.id,...scoreOf(c)}));
  download(JSON.stringify({format:key,created:new Date().toISOString(),records},null,2),'application/json','json');
};
$('#table').onclick=()=>{
  const rows=[['Тема','Нарымский','Русский','Турецкий','Татарский','Примечание','Ответов','Помню','Серия','Выучено']];
  for(const c of cards) {
    const s=scoreOf(c);
    rows.push([c.topic,c.sel,c.ru,c.tr,c.tt,c.note||'',s.tries,s.hits,s.streak,learned(c)?'да':'нет']);
  }
  const csv=rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(';')).join('\r\n');
  download('\uFEFF'+csv,'text/csv;charset=utf-8','csv');
};
$('#load').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
  const file=e.target.files[0];
  if (!file) return;
  e.target.value='';
  pending=null;
  try {
    if (file.size>1000000) throw new Error();
    const data=JSON.parse(await file.text());
    if (data.format!==key || !Array.isArray(data.records)) throw new Error();
    const records=new Map();
    for (const record of data.records) {
      if (!validScore(record) || typeof record.id!=='string' || records.has(record.id)) throw new Error();
      if (!byId.has(record.id)) continue;
      const {streak,hits,tries}=record;
      records.set(record.id,{streak,hits,tries});
    }
    if (!records.size) throw new Error();
    pending=records;
    importStatus('Совпало карточек — '+records.size+' из '+cards.length+'. Заменить их текущие результаты данными из файла?');
  } catch { importStatus('Не удалось прочитать результаты. Выберите файл JSON, сохранённый в «Нарыме».'); }
};
$('#cancel').onclick=()=>{pending=null;importStatus();};
$('#accept').onclick=()=>{
  if (!pending) return;
  for (const [id,s] of pending) scores.set(id,s);
  pending=null;
  reviewMode=false;
  resetQueue();
  listScores();
  importStatus('Прогресс загружен.');
};
resetQueue(saved.queue);
