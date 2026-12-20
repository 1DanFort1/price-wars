import {icon,cup} from './visual.js'
import {newDeck} from './cases.mjs'
import {newCompany,roundCase,settleCompanies,encode,rolls} from './company.mjs'
import * as view2 from './view2.js'
import {stories} from './stories.js'
import {events,market,unit,rub,strategies,settle} from './engine.mjs'
import {uid,link,connected,connect,save,now} from './store.js?v=4'
const version2=()=>g?.version===2
const $=s=>document.querySelector(s), main=$('main'), dialog=$('dialog')
const [route,query]=location.hash.slice(1).split('?')
const host=!route||route==='/host'
let requested=new URLSearchParams(query).get('room')
const room=/^[0-9]{4}$/.test(requested)?requested:String(1000+Math.floor(Math.random()*9000))
const go=(path,code)=>{location.hash='/'+path+'?room='+code}
window.onhashchange=()=>location.reload()
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(a,t,c='')=>`<button data-a="${a}" class="${c}">${t}</button>`
const color=i=>`hsl(${(i*137+158)%360} 67% 62%)`
const tag=t=>`<b><i style="background:${color(t.index)}"></i>${esc(t.name)}</b>`
const money=n=>`<strong class="${n<0?'red':'green'}">${n>0?'+':''}${rub(n)}</strong>`
let g,teams={},picks={},busy=false,timeout,mode='random',count=10,seconds=90,draft={},lastRound,phaseKey
const left=()=>g?.paused?g.remaining:Math.max(0,(g?.end||0)-now())
const fail=(msg)=>{
  const box=$('[role=alert]')
  box.textContent=typeof msg==='string'?msg:'Не удалось выполнить действие. Проверьте соединение и состояние комнаты.'
  box.hidden=false
  clearTimeout(timeout)
  timeout=setTimeout(()=>box.hidden=true,5500)
}
const debt=t=>t.balance<0?' <em>В долгу</em>':''
function header(){
 const lobby=g?.phase==='lobby', result=['results','final'].includes(g?.phase)
 return `<header class="mast"><a class="brand" href="#/host">${icon('logo')}<span>Ценовые войны</span></a>
 ${host?`<nav aria-label="Этапы игры"><a href="#/host" class="${!requested?'current':''}">Главная</a>
 ${requested?`<span class="${lobby?'current':''}">Лобби</span><span class="${!lobby&&!result?'current':''}">Игра</span><span class="${result?'current':''}">Результаты</span>`:''}</nav>`:''}
 <div class="mast-tools"><span id="net" role="status"></span>${btn('help','Как играть?','small')}${requested&&host?'<span class="room-chip">Комната '+room+'</span>':''}</div></header>`
}
let qrMemo={}
function lobby(){
 const url=(link||location.href.split('#')[0])+'#/play?room='+room
 if(qrMemo.url!==url){
  const qr=qrcode(0,'M')
  qr.addData(url)
  qr.make()
  qrMemo={url,markup:qr.createSvgTag(6)}
 }
 const list=Object.entries(teams)
 return `<div class="lobby">
 <section class="invite"><div class="line"><h2>Комната</h2><strong class="code">${room}</strong></div>
 <small>Капитаны сканируют QR-код</small><div class="qr">${qrMemo.markup}</div>
 <div class="invite-link"><a href="${esc(url)}">${esc(url)}</a>${btn('copy',icon('copy')+'<span>Копировать</span>','small')}</div></section>
 <section class="joined"><h2 class="with-icon">${icon('users')} Команды · ${list.length}</h2>
 ${list.map(([id,name],index)=>`<div class="line">${tag({name,index})}${btn('remove:'+id,'Удалить','small')}</div>`).join('')||'<p class="muted">Ждём капитанов…</p>'}</section>
 <section class="settings"><h2 class="with-icon">${icon('settings')} Настройки игры</h2>
 <div class="pair"><label>Раундов<input type="number" id="count" min="1" max="25" value="${mode==='classic'?6:count}" ${mode==='classic'?'disabled':''}></label>
 <label>Секунд на раунд<input type="number" id="seconds" min="5" max="3600" value="${seconds}"></label></div>
 <details id="extras"><summary>Формат занятия</summary><select id="mode" aria-label="Формат занятия"><option value="random">Случайные события</option><option value="classic" ${mode==='classic'?'selected':''}>Шесть раундов для занятия</option></select></details>
 ${btn('start',icon('play')+'Начать игру','wide')}</section></div>`
}
function home(){
 return `<section class="hero"><img class="hero-photo" src="office.webp" alt="" width="1440" height="820" fetchpriority="high">
 <div class="hero-content"><small>Бизнес-стратегия для команд</small><h1>Ценовые войны</h1>
 <p>Управляйте ИТ-компанией, принимайте решения и боритесь за клиентов. Победит команда с самым большим капиталом.</p>
 <div class="actions">${btn('create',icon('play')+'Создать игру')}${btn('help',icon('info')+'Как играть?','alt')}</div>
 <p class="connection-note" id="startStatus" role="status"></p></div></section>`
}

const lesson=`<h2>Как играть</h2><p>Вы управляете ИТ-компанией и продаёте лицензии на программы. На старте у вас 100 000 ₽. Победит команда с самым большим капиталом в конце игры.</p>
<ol><li>Обсудите новости рынка. Покупатели выбирают между всеми командами.</li><li>Назначьте цену. Дешёвые лицензии обычно привлекают больше людей, дорогие приносят больше с продажи.</li><li>Выберите, куда направить деньги. Реклама работает один ход, улучшения помогают со следующего раунда, экономия сокращает расходы.</li></ol>
<p>Из выручки вычитаются обслуживание клиентов, содержание компании, вложения и возможные штрафы. Прибыль прибавляется к капиталу, убыток его уменьшает.</p><small>Капитан отправляет одно решение. При пропуске хода действуют 190 ₽ и экономия. Если начать ход в долгу, придётся заплатить 3 000 ₽ процентов.</small>`
const rank=t=>g.rows.findIndex(a=>a.balance===t.balance)+1
const eventNow=()=>events[g.deck[g.round-1]]
const ready=()=>g.rows.filter(t=>picks[t.id]).length
const progress=()=>`Решения отправили ${host?ready():Math.max(g.ready||0,picks[uid]?1:0)} из ${g.rows.length} ${g.rows.length===1?"команды":"команд"}`
function eventCard(){
 const e=eventNow(),[story,question]=stories[g.deck[g.round-1]]
 const size=market(e,g.rows.length),usual=market(events[0],g.rows.length)
 const facts=[`Покупатели: ${size===usual?'':usual+' → '}${size}`,`Обслуживание: ${e.cost===50?'':'50 → '}${rub(e.cost)}${e.cost>50?' (с экономией '+rub(unit(e,'reserve'))+')':''}`]
 for(const [k,p] of [['low',140],['mid',190],['high',250]])
   if(e[k]!==1)facts.push(`Интерес к цене ${rub(p)} ${e[k]>1?'+':''}${Math.round(100*(e[k]-1))}%`)
 if(e.quality!==15)facts.push('За уровень качества +'+e.quality+'% вместо 15%')
 if(e.ads!==78)facts.push('Реклама +'+e.ads+'% вместо 78%')
 if(e.fine||e.fee)facts.push('Сбор '+(e.fine?'при цене 140 ₽':'для всех')+' '+rub(e.fine||e.fee)+', с экономией '+rub((e.fine||e.fee)/2))
 return `<section class="news"><small>${host?'Раунд '+g.round+' из '+g.deck.length:'1. Что произошло на рынке'}</small><h2>${e.title}</h2><p>${story}</p><div class="facts">${facts.join(' · ')}</div><p class="question">${question}</p></section>`
}
function readyMeter(){
 const count=host?ready():Math.max(g.ready||0,picks[uid]?1:0)
 return `<strong id="countReady">${progress()}</strong><progress id="readyMeter" aria-label="Готовность команд" value="${count}" max="${g.rows.length}"></progress>`
}
function running(){
 if(g.phase==='closed')return '<section><h2>Считаем результаты…</h2></section>'
 const assignment=version2()?view2.prompt(g):eventCard()
 return `<div class="round-layout"><div class="round-main">${assignment}
 ${version2()?'<h3 class="choices-title">Варианты решения</h3>'+view2.options(g):''}</div>
 <aside class="round-sidebar"><section class="timer"><div class="timer-head">${icon('clock')}<strong id="clock"></strong></div>
 <div class="timer-actions">${btn('pause',g.paused?'Продолжить':'Пауза','small')}${btn('more','+30 сек','small')}${btn('close','Завершить досрочно','small')}</div></section>
 <section>${readyMeter()}</section><section class="roster"><h3>Статус команд</h3>
 ${g.rows.map(t=>`<div class="line">${tag(t)}${picks[t.id]?`<span class="green">${icon('check')} Готово</span>`:'<span class="muted">Обсуждают</span>'+(g.paused?'':btn('manual:'+t.id,'Ввести вручную','small'))}</div>`).join('')}</section></aside></div>`
}

function choice(id){
 if(version2())return view2.options(g,g.rows.find(t=>t.id===id),host?undefined:draft.choice)
 const e=eventNow()
 const radio=(k,v,title,desc)=>`<label class="option"><input type="radio" name="${k}" value="${v}" ${draft[k]==v?'checked':''} required><span>${title}<small>${desc}</small></span></label>`
 const last=g.round===g.deck.length
 return `<form id="decision" data-id="${id}"><h3>2. Выберите цену лицензии</h3>
 <div class="prices">${[140,190,250].map((p,i)=>radio('price',p,['Низкая','Средняя','Высокая'][i]+'<br>'+rub(p),['Больше желающих, меньше доход с продажи','Баланс спроса и дохода','Меньше желающих, больше доход с продажи'][i]+`<b data-price="${p}"></b>`)).join('')}</div>
 <small id="unit"></small>
 <h3>3. Как распорядиться деньгами?</h3>
 ${radio('strategy','marketing','Реклама · 10 000 ₽',`Интерес к продукту +${e.ads}% только сейчас. Продажи зависят и от конкурентов.`)}
 ${radio('strategy','quality','Улучшение продукта · 10 000 ₽',last?'Качество вырастет, но будущих продаж уже не будет.':'+1 уровень до конца игры. Со следующего раунда обычно +15% к интересу покупателей.')}
 ${radio('strategy','reserve','Экономия · 0 ₽','Содержание компании 15 000 ₽ вместо 20 000 ₽.'+(e.cost>50?' Обслуживание по '+rub(unit(e,'reserve'))+'.':e.fee||e.fine?' Сбор вдвое меньше.':' В кризис сокращает надбавки и сборы вдвое.'))}
 <button class="wide">Отправить решение</button></form>`
}
function margin(){
 const form=$('#decision')
 if(!form)return
 if(version2())return
 const cost=unit(eventNow(),form.elements.strategy.value)
 form.querySelectorAll('[data-price]').forEach(b=>b.textContent='Остаётся '+rub(+b.dataset.price-cost))
 $('#unit').textContent=`С каждой продажи вычли ${rub(cost)} за обслуживание. Остальные расходы ещё не учтены.`
}
function historyBlock(t){
 if(!t.log?.length)return ''
 return `<details id="history"><summary>История · ${t.log.length}</summary>${t.log.slice().reverse().map(l=>`<article><b>${l.round}. ${events[g.deck[l.round-1]].title}</b><br>${rub(l.price)} · ${strategies[l.strategy]}${l.auto?' (автовыбор)':''} · Покупатели: ${l.customers}<br>${rub(l.balance-l.profit)} → ${rub(l.balance)} (${money(l.profit)})</article>`).join('')}</details>`
}
function summary(t){
 const stat=(l,v)=>`<div class="line"><span>${l}</span><b>${v}</b></div>`
 const per=t.price-unit(eventNow(),t.strategy), overhead=t.costs-t.variable
 const needed=Math.ceil(overhead/per)
 const diff=t.customers-needed
 const why=diff<0?`До покрытия расходов не хватило продаж: ${-diff}.`:diff===0?'Продаж как раз хватило, чтобы покрыть расходы.':`Сверх необходимого минимума продано ${diff} лицензий.`
 return `<section><h2>Итоги раунда ${g.round} · ${rank(t)}-е место</h2>
 ${rub(t.price)} · ${strategies[t.strategy]}${t.auto?' (автовыбор)':''}
 ${stat('Покупатели',t.customers)}${stat('Выручка',rub(t.revenue))}${stat('Обслуживание клиентов',rub(t.variable))}
 ${stat('Постоянные расходы',rub(t.fixed))}${stat('На стратегию',rub(t.action))}${t.interest?stat('Проценты',rub(t.interest)):''}${t.penalty?stat('Сбор',rub(t.penalty)):''}
 ${stat(t.profit<0?'Убыток':'Чистая прибыль',money(t.profit))}
 <p>После обслуживания оставалось ${rub(per)} с лицензии. Чтобы покрыть остальные ${rub(overhead)}, нужно было продать ${needed}. ${why}</p></section>`
}
function player2(t){
 const phase=g.phase
 const top=`<div class="company-head">${tag(t)}${phase==='active'?`<b id="clock"></b>`:''}<div class="metrics">
 <div><small>Капитал</small><strong>${rub(t.balance)}</strong></div><div><small>Качество</small><strong>${t.level}</strong></div><div><small>Место</small><strong>${rank(t)} из ${g.rows.length}</strong></div></div></div>`
 const profile=`<details id="profile"><summary>Показатели компании</summary>Тариф ${rub(t.price)} · качество ${t.level} · репутация ${t.reputation}</details>`
 if(phase==='final')return top+podium()+view2.history(g,t)
 if(phase==='results')return top+view2.result(g,t)+profile+view2.history(g,t)
 if(phase==='closed')return top+'<p>Считаем результаты…</p>'
 if(picks[uid])return top+`<p>Решение принято. Ожидаем остальные команды.</p>${readyMeter()}`
 return top+view2.prompt(g)+(g.paused?'<p>Игра приостановлена.</p>':choice(uid))+profile+view2.history(g,t)
}

function player(t){
 if(version2())return player2(t)
 const active=g.phase==='active'
 const info=`<div class="team">${tag(t)}${debt(t)}<div>${rub(t.balance)} · Качество ${t.level}</div>${active?`<div class="line">Раунд ${g.round} из ${g.deck.length}<b id="clock"></b></div>`:''}</div>`
 let body
 if(g.phase==='results')body=summary(t)+'<small>Обсудите результат. Ведущий продолжит игру.</small>'
 else if(g.phase==='final')body=podium()
 else if(!active)body='Считаем результаты…'
 else if(picks[uid])body=`<section><h2>Ваше решение принято. Ожидаем остальные команды.</h2><p id="countReady">${progress()}</p></section>`
 else body=eventCard()+(g.paused?'Игра приостановлена':choice(uid))
 return info+body+historyBlock(t)
}

function ranking(){
 if(version2())return view2.ranking(g,tag,money)
 return `<section class="scroll"><table><thead><tr><th>Место</th><th>Команда</th><th>Цена</th><th>Стратегия</th><th>Покупатели</th><th>Прибыль</th><th>Капитал</th><th>Качество</th></tr></thead><tbody>
 ${g.rows.map(t=>`<tr><td>${rank(t)}</td><td>${tag(t)}${debt(t)}</td><td>${rub(t.price)}${t.price===140?'<em>Демпинг</em>':''}</td><td>${strategies[t.strategy]}${t.auto?'<small>Автовыбор</small>':''}</td>
 <td>${t.customers}<div class="bar" style="background:${color(t.index)};width:${100*t.customers/market(eventNow(),g.rows.length)}%"></div></td><td>${money(t.profit)}</td><td><b>${rub(t.balance)}</b></td><td>${t.level}</td></tr>`).join('')}</tbody></table></section>`
}
const logs=t=>t.log||[]
const total=t=>logs(t).reduce((s,l)=>s+l.customers+(l.contract||0),0)
function recovery(t){
 let low=Infinity,best=0
 for(const l of logs(t)){
   if(l.profit<0)low=Math.min(low,l.balance)
   best=Math.max(best,l.balance-low)
 }
 return best
}
function awards(){
 const list=[['Лидер по покупателям',total],['Лидер качества',t=>t.level],['Самая экономная компания',t=>logs(t).filter(l=>!l.auto&&(version2()?l.action===0&&l.cash===0:l.strategy==='reserve')).length],['Главный демпингер',t=>t.dumps],['Лучшее восстановление после убытков',recovery]]
 return list.map(([name,score])=>{
   const max=Math.max(...g.rows.map(score))
   return max>0?`<p>${icon('medal')}${name} (${score===recovery?rub(max):max}) — ${g.rows.filter(t=>score(t)===max).map(tag).join(', ')}</p>`:''
 }).join('')
}
function podium(){
 const rows=g.rows.filter(t=>rank(t)<=3)
 const change=t=>t.balance-100000
 const place=t=>`<span class="place place-${rank(t)}">${rank(t)}</span>`
 return `<div class="line"><h1>Итоги игры</h1><span class="room-chip">Раундов сыграно: ${g.round}</span></div>
 <div class="final-grid"><div>${cup}</div><div><h2>Первые места</h2><div class="podium-list">
 ${rows.map(t=>`<div class="podium-line">${place(t)}${tag(t)}<strong>${rub(t.balance)}</strong></div>`).join('')}</div>
 ${host?btn('new','Новая игра '+icon('arrow'),'wide'):''}</div>
 <section class="awards"><h2>Номинации</h2>${awards()}<small>При равном капитале место делится.</small></section></div>
 <details><summary>Итоговый рейтинг</summary><div class="result-table"><table><thead><tr><th>Место</th><th>Компания</th><th>Изменение капитала</th><th>Капитал</th></tr></thead><tbody>
 ${g.rows.map(t=>`<tr><td data-label="Место">${place(t)}</td><td data-label="Компания">${tag(t)}</td><td data-label="Изменение">${money(change(t))}</td><td data-label="Капитал">${rub(t.balance)}</td></tr>`).join('')}</tbody></table></div></details>`
}

function render(){
 let body
 const key=g?.phase+':'+g?.round+':'+g?.paused
 const changed=key!==phaseKey
 if(changed){dialog.close();phaseKey=key}
 if(g?.round!==lastRound){draft={};lastRound=g?.round}
 if(!requested&&host)body=home()
 else if(!g)body='<section class="join-card"><h2>Комната не найдена</h2><a href="#/play">Другой код</a></section>'
 else if(host){
   if(g.host!==uid)body='Ведущий вошёл с другого устройства.'
   else if(g.phase==='lobby')body=lobby()
   else if(g.phase==='results')body=`<div class="line"><h1>Итоги раунда ${g.round}</h1>${btn('next',g.round===g.deck.length?'Подвести итоги':'Следующий раунд')}</div>`+ranking()
   else body=g.phase==='final'?podium():running()
 }else if(g.phase==='lobby'){
   if(!teams[uid]&&$('#join'))return
   body=teams[uid]?`<h1>${esc(teams[uid])}</h1>Вы в игре. Ждём старта…<section>${view2.guide}</section>`:joinForm()
 }else{
   const t=g.rows.find(x=>x.id===uid)
   body=t?player(t):'Игра уже началась. Новые команды войти не могут.'
 }
 const opened=[...document.querySelectorAll("main details[open]")].map(d=>d.id).filter(Boolean)
 main.innerHTML=header()+body
 for(const id of opened)if($("#"+id))$("#"+id).open=true
 margin()
 if(changed&&!matchMedia('(prefers-reduced-motion: reduce)').matches)main.animate([{opacity:.85},{opacity:1}],{duration:180})
 tick()
}
function joinForm(){
 return `<form id="join" class="surface join-card"><h1>Вход в игру</h1><label>Код комнаты<input name="code" inputmode="numeric" pattern="[0-9]{4}" required value="${requested?room:''}"></label>
 <label>Команда<input name="team" required maxlength="28" autocomplete="off"></label><button class="wide">Войти</button></form>`
}
const allowed=()=>g?.phase==='active'&&!g.paused&&left()>0
async function act(fn){
 if(busy)return
 busy=true
 try{await fn()}catch(e){if(e.message!=='conflict'){retryAt=Date.now()+1400;fail()}}finally{busy=false;queueMicrotask(autoAdvance)}
}
const change=(patch,base=g)=>save('game',{...base,...patch,rev:(base.rev||0)+1})
let retryAt=0
async function autoAdvance(){
 if(!host||!connected||busy||g?.host!==uid||Date.now()<retryAt)return
 const base=g
 const count=base.rows?ready():0
 if(base.phase==='active'){
   const done=count===base.rows.length||(!base.paused&&left()<=0)
   if(!done&&count<=(base.ready||0))return
   if(!done&&Date.now()<nextCount)return
   if(!done)nextCount=Date.now()+650
   return act(()=>change(done?closedPatch(base,{ready:count,end:now()}):{ready:count},base))
 }
 if(base.phase==='closed')return act(async()=>{
   const choices=await save('fetch',null,null,base.round)
   if(!connected||g.phase!=='closed'||g.round!==base.round)return
   await change({phase:'results',rows:base.version===2?settleCompanies(base,choices):settle(base,choices)},base)
 })
}
let nextCount=0
function tick(){
 if($('#net'))$('#net').textContent=requested&&!connected?'Нет связи':''
 const el=$('#clock')
 if(el){
   const n=Math.ceil(left()/1000)
   el.textContent=(g.paused?'Пауза · ':'')+Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
   el.className=n<=10?'red':''
 }
 if($('#decision button'))$('#decision button').disabled=!connected||!allowed()
 autoAdvance()
}
document.addEventListener('visibilitychange',tick)
window.addEventListener('online',tick)

function closedPatch(game,extra={}){
 return {phase:'closed',...extra,...(game.version===2?{rolls:rolls(game.rows)}:{})}
}
function startRound(round,rows,deck,duration,version=g.version||1){
 return change({phase:'active',version,ready:0,round,roundKey:version===2?'v2-'+round:String(round),rows,deck,duration,paused:false,end:now()+duration*1000,rolls:null})
}
async function action(a){
 const [op,id]=a.split(':')
 if(['pause','more','manual','close'].includes(op)&&(g.phase!=='active'||(!g.paused&&!left())))return
 switch(op){
 case 'help':dialog.innerHTML=(!g?.round||version2()?view2.guide:lesson)+btn('cancel','Понятно','wide');return dialog.showModal()
 case 'create':
   return createRoom()
 case 'new':location.hash='/host';return
 case 'remove':if(confirm('Удалить команду '+teams[id]+'?'))await save('remove',null,id)
   return
 case 'start':{
   if(g.phase!=='lobby')return
   if(!Object.keys(teams).length)return fail('Нужна хотя бы одна команда.')
   if(!$('#seconds').reportValidity()||!$('#count').reportValidity()||!seconds||(!count&&mode!=='classic'))return fail('Проверьте настройки.')
   const rows=Object.entries(teams).map(([id,name],index)=>newCompany(id,name,index))
   return startRound(1,rows,newDeck(mode==='classic'?6:count),seconds,2)
 }
 case 'pause':return change(g.paused?{paused:false,end:now()+g.remaining}:{paused:true,remaining:left()})
 case 'more':return change(g.paused?{remaining:left()+30000}:{end:g.end+30000})
 case 'close':if(confirm('Завершить раунд? Для команд без ответа будет применён вариант при пропуске.'))await change(closedPatch(g))
   return
 case 'manual': if(picks[id])return
   if(!allowed())return
   dialog.innerHTML=btn('cancel','Закрыть','small')+'<h2>'+esc(teams[id])+'</h2>'+choice(id)
   dialog.showModal()
   margin()
   return
 case 'cancel':return dialog.close()
 case 'retry':return location.reload()
 case 'copy':{
   const url=$(".invite-link a")
   if(!url)return
   if(navigator.clipboard){
     await navigator.clipboard.writeText(url.href)
     const label=$('[data-a="copy"] span')
     if(label)label.textContent='Скопировано'
   }else{
     const range=document.createRange()
     range.selectNodeContents(url)
     const selection=getSelection()
     selection.removeAllRanges()
     selection.addRange(range)
   }
   return
 }
 case 'next':if(g.phase!=='results')return;return g.round===g.deck.length?change({phase:'final'}):startRound(g.round+1,g.rows,g.deck,g.duration)
 }
}
document.onclick=e=>{
 const b=e.target.closest('[data-a]')
 if(b){
   e.preventDefault()
   const phase=phaseKey,op=b.dataset.a
   const run=()=>{
     if(phase!==phaseKey)return
     if(busy)return setTimeout(run,80)
     act(()=>action(op))
   }
   run()
 }
}
document.oninput=e=>{
 const t=e.target
 if(t.id==='mode'){mode=t.value;render()}
 if(t.id==='count')count=Number(t.value)
 if(t.id==='seconds')seconds=Number(t.value)
 if(t.type==='radio')margin()
 if(!host&&t.type==='radio')draft[t.name]=t.value
}
document.onsubmit=e=>{
 e.preventDefault()
 const form=e.target, data=Object.fromEntries(new FormData(form))
 act(async()=>{
   if(form.id==='join'){
     const name=data.team.trim()
     if(!name)return fail('Введите название команды.')
     if(data.code!==requested){
       sessionStorage.pendingName=name
       return go('play',data.code)
     }
     if(Object.values(teams).some(n=>n.toLowerCase()===name.toLowerCase()))return fail('Такое название уже занято.')
     await save('join',name)
     localStorage.lastRoom=room
     localStorage['team'+room]=uid
   }else{
     if(!allowed())return fail('Приём решений приостановлен или завершён.')
     const round=g.round
     if(version2()){
       const selected=Number(data.choice), option=roundCase(g).options[selected]
       if(!option||!confirm('Подтвердить «'+option.name+'»?'))return
       await save('pick',encode(selected),form.dataset.id,round)
       dialog.close()
       return
     }
     if(!confirm('Отправить '+data.price+' ₽ · '+strategies[data.strategy]+'? Изменить решение нельзя.'))return
     await save('pick',{price:Number(data.price),strategy:data.strategy},form.dataset.id,round)
     dialog.close()
   }
 })
}
let connection,received=false
const firstState=(game,list,choices)=>{
 const countOnly=!host&&g?.phase==='active'&&game?.phase==='active'&&g.round===game.round&&g.end===game.end&&g.paused===game.paused&&!!picks[uid]===!!choices[uid]
 g=game;teams=list;picks=choices
 if(!requested)return
 if(countOnly){
   if($('#countReady'))$('#countReady').textContent=progress()
   if($('#readyMeter'))$('#readyMeter').value=g.ready||1
   tick()
   return
 }
 render()
 if($('#join')&&sessionStorage.pendingName){
   $('[name=team]').value=sessionStorage.pendingName
   sessionStorage.removeItem('pendingName')
   $('#join').requestSubmit()
 }
}
function connectToRoom(){
 return connection??=new Promise((resolve,reject)=>{
  const update=(...args)=>{
    firstState(...args)
    if(!received){received=true;resolve()}
  }
  const rejected=e=>{if(!received)reject(e);else fail()}
  connect(room,update,rejected).catch(rejected)
 })
}
function showConnecting(){
 main.innerHTML=header()+`<section class="join-card"><h1>Подключение к комнате</h1><p id="connectStatus" role="status">Устанавливаем связь с игровой базой…</p>${btn('retry','Обновить страницу','alt')}</section>`
}
async function createRoom(){
 const status=$('#startStatus'),button=$('[data-a="create"]')
 button.disabled=true
 status.textContent='Подключаемся к игровой базе…'
 const slow=setTimeout(()=>{status.textContent='База отвечает медленно. Продолжаем подключение…'},5000)
 let deadline
 try{
  await Promise.race([connectToRoom(),new Promise((_,reject)=>{deadline=setTimeout(reject,35000)})])
  if(g)return location.reload()
  await save('create')
  requested=room
  history.replaceState(null,'','#/host?room='+room)
  if(g)render()
  else showConnecting()
  setInterval(tick,200)
 }catch{
  if(!received&&connection)connection.catch(()=>{connection=undefined})
  status.textContent='Подключение не завершилось. Проверьте интернет и нажмите «Создать игру» ещё раз.'
 }finally{clearTimeout(slow);clearTimeout(deadline);button.disabled=false}
}
document.body.className=host?'host':''
if(!requested){
 if(host)render()
 else{
  main.innerHTML=header()+joinForm()+(localStorage.lastRoom?`<a href="#/play?room=${esc(localStorage.lastRoom)}">Вернуться в игру</a>`:'')
 }
}else{
 showConnecting()
 setTimeout(()=>{if($('#connectStatus'))$('#connectStatus').textContent='База отвечает медленно. Оставьте страницу открытой или обновите её.'},5000)
 connectToRoom().catch(()=>{if($('#connectStatus'))$('#connectStatus').textContent='Не удалось подключиться. Проверьте интернет и обновите страницу.'})
 setInterval(tick,200)
}



