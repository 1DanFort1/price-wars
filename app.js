import {events,effects,rub,strategies,settle,scenario} from './engine.mjs'
import {uid,link,connected,connect,save,now} from './store.js'
const $=s=>document.querySelector(s), main=$('main'), dialog=$('dialog')
const [route,query]=location.hash.slice(1).split('?')
const host=route==='/host'
const requested=new URLSearchParams(query).get('room')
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
 return `<header><b>Ценовые войны</b><span id="net"></span>${requested?'Комната '+room:''}</header>`
}
function lobby(){
 const url=(link||location.href.split('#')[0])+'#/play?room='+room
 const qr=qrcode(0,'M')
 qr.addData(url)
 qr.make()
 const list=Object.entries(teams)
 return `<div class="grid"><section class="center"><h2>Вход для капитанов</h2>
 <div class="qr">${qr.createSvgTag(6)}</div><div class="code">${room}</div>
 <a href="${esc(url)}">${esc(url)}</a></section>
 <div><section><h2>Настройки игры</h2>
 <select id="mode"><option value="random">Случайные события</option><option value="classic" ${mode==='classic'?'selected':''}>Классические 6 раундов</option></select>
 <div class="pair"><label>Раундов<input type="number" id="count" min="1" max="25" value="${mode==='classic'?6:count}" ${mode==='classic'?'disabled':''}></label>
 <label>Секунд на раунд<input type="number" id="seconds" min="5" max="3600" value="${seconds}"></label></div>
 ${btn('start','Начать игру','wide')}</section><section><h2>Команды · ${list.length}</h2>
 ${list.map(([id,name],index)=>`<div class="line">${tag({name,index})}${btn('remove:'+id,'Удалить','small')}</div>`).join('')||'Ждём капитанов…'}</section></div></div>`
}
function eventCard(){
 const e=events[g.deck[g.round-1]]
 return `<section><small>Раунд ${g.round} из ${g.deck.length}</small><h1>${e.title}</h1>${effects(e)}</section>`
}
function running(){
 const closed=g.phase==='closed'
 return `<div class="grid">${eventCard()}<section class="center">${closed?'<h2>Приём решений закрыт</h2>'+btn('results','Показать результаты'):`<div id="clock"></div>${btn('pause',g.paused?'Продолжить':'Пауза','alt')}${btn('more','+30 сек','alt')}${btn('close','Завершить раунд досрочно','alt')}`}</section></div>
 <h2>Решения · ${g.rows.filter(t=>picks[t.id]).length} из ${g.rows.length}</h2>
 <div class="cards">${g.rows.map(t=>`<section>${tag(t)}<p>${picks[t.id]?'<strong class="green">Решение принято</strong>':closed?'Автовыбор':'Думают…'}</p>${!closed&&!picks[t.id]&&!g.paused?btn('manual:'+t.id,'Ввести вручную','small'):''}</section>`).join('')}</div>`
}
function choice(id){
 const e=events[g.deck[g.round-1]]
 const radio=(k,v,text,desc)=>`<label class="option"><input type="radio" name="${k}" value="${v}" ${draft[k]==v?'checked':''} required><span>${text}<small>${desc}</small></span></label>`
 return `<form id="decision" data-id="${id}"><h3>1. Цена за лицензию</h3>
 <div class="prices">${radio('price',140,'140 ₽','Демпинг')}${radio('price',190,'190 ₽','Рынок')}${radio('price',250,'250 ₽','Премиум')}</div>
 <h3>2. Стратегия на раунд</h3>
 ${radio('strategy','marketing','Реклама · 10 000 ₽','+'+e.ads+'% к весу в этом раунде')}
 ${radio('strategy','quality','Качество и бренд · 10 000 ₽','+1 уровень со следующего раунда. Обычно +15% к весу за уровень.')}
 ${radio('strategy','reserve','Резерв и оптимизация · 0 ₽','Экономия 5 000 ₽ и половина штрафов и надбавки к себестоимости')}
 <button class="wide">Отправить решение</button></form>`
}
function summary(t){
 const rank=g.rows.findIndex(x=>x.balance===t.balance)+1
 const stat=(label,value)=>`<div class="line"><span>${label}</span><b>${value}</b></div>`
 return `<section><h2>Раунд ${g.round} · ${rank}-е место</h2>
 ${rub(t.price)} · ${strategies[t.strategy]}${t.auto?' (автовыбор)':''}
 ${stat('Клиенты',t.customers)}${stat('Выручка',rub(t.revenue))}
 <details><summary>Расходы · ${rub(t.costs)}</summary>
 ${stat('Себестоимость',rub(t.variable))}${stat('Постоянные',rub(t.fixed))}${stat('Стратегия',rub(t.action))}${stat('Проценты',rub(t.interest))}${stat('Штраф',rub(t.penalty))}</details>
 ${stat('Чистая прибыль',money(t.profit))}${stat('Баланс',rub(t.balance))}</section>`
}
function player(t){
 const info=`<section>${tag(t)}${debt(t)}<div class="line"><b>${rub(t.balance)}</b>Качество · ${t.level}</div></section>`
 if(g.phase==='results'||g.phase==='final')return info+summary(t)+(g.phase==='final'?finale():'Ждём следующий раунд…')
 return info+eventCard()+(g.phase==='closed'?'<h2>Ждём итоги…</h2>':'<div id="clock"></div>'+(picks[uid]?'<h2>Решение принято</h2>Ждём итогов раунда…':g.paused?'Игра приостановлена':choice(uid)))
}
function ranking(){
 return `<section class="scroll"><table><thead><tr><th>Место</th><th>Команда</th><th>Цена</th><th>Стратегия</th><th>Клиенты</th><th>Прибыль</th><th>Капитал</th><th>Качество</th></tr></thead><tbody>
 ${g.rows.map(t=>`<tr><td>${g.rows.findIndex(x=>x.balance===t.balance)+1}</td><td>${tag(t)}${debt(t)}</td><td>${rub(t.price)}${t.price===140?'<em>Демпинг!</em>':''}</td><td>${strategies[t.strategy]}${t.auto?'<small>Автовыбор</small>':''}</td>
 <td>${t.customers}<div class="bar" style="background:${color(t.index)};width:${100*t.customers/events[g.deck[g.round-1]].market}%"></div></td><td>${money(t.profit)}</td><td><b>${rub(t.balance)}</b></td><td>${t.level}</td></tr>`).join('')}</tbody></table></section>`
}
function finale(){
 const all=g.rows.flatMap(t=>t.history), min=Math.min(...all), max=Math.max(...all)
 const y=n=>230-200*(n-min)/(max-min||1), x=i=>110+660*i/g.round
 function award(key,title){
   const best=Math.max(...g.rows.map(t=>t[key]))
   return best?`<p>${title} (${best}) — ${g.rows.filter(t=>t[key]===best).map(tag).join(', ')}</p>`:''
 }
 return `<h1>Итоги игры</h1><div class="podium">${g.rows.filter(t=>g.rows.findIndex(a=>a.balance===t.balance)<3).map(t=>`<section><h2>${g.rows.findIndex(a=>a.balance===t.balance)+1}-е место</h2>${tag(t)}<p>${rub(t.balance)}</p></section>`).join('')}</div>
 <section><h2>Капитал по раундам, ₽</h2><div class="scroll"><svg viewBox="0 0 800 270" style="min-width:540px">
 ${[...new Set([max,Math.round((min+max)/2),min])].map(v=>`<text x="0" y="${y(v)+5}">${v}</text><path d="M110 ${y(v)}H770" stroke="#526074"/>`).join('')}
 ${g.rows[0].history.map((_,i)=>`<text x="${x(i)-5}" y="260">${i}</text>`).join('')}
 ${g.rows.map(t=>`<polyline points="${t.history.map((v,i)=>x(i)+','+y(v)).join(' ')}" fill="none" stroke="${color(t.index)}" stroke-width="3"><title>${esc(t.name)}</title></polyline>`).join('')}</svg></div>
 ${g.rows.map(tag).join('　')}</section><section>${award('dumps','Главный демпингер')}${award('premium','Премиум-бренд')}${award('level','Лидер качества')||''}<small>При равном капитале место делится.</small></section>
 ${host?ranking()+btn('new','Новая игра'):''}`
}

function render(){
 let body
 const key=g?.phase+':'+g?.round+':'+g?.paused
 if(key!==phaseKey){dialog.close();phaseKey=key}
 if(g?.round!==lastRound){draft={};lastRound=g?.round}
 if(!requested&&host)body='<h1>Ценовые войны</h1><p>Рынок программных лицензий · 100 000 ₽ на старте</p>'+btn('create','Создать комнату')
 else if(!g)body='<h2>Комната не найдена</h2><a href="#/play">Другой код</a>'
 else if(host){
   if(g.host!==uid)body='Ведущий вошёл с другого устройства.'
   else if(g.phase==='lobby')body=lobby()
   else if(g.phase==='results')body=`<div class="line"><h1>Итоги раунда ${g.round}</h1>${btn('next',g.round===g.deck.length?'Подвести итоги':'Следующий раунд')}</div>`+ranking()
   else body=g.phase==='final'?finale():running()
 }else if(g.phase==='lobby'){
   if(!teams[uid]&&$('#join'))return
   body=teams[uid]?`<h1>${esc(teams[uid])}</h1>Вы в игре. Ждём старта…<section>Стартовый капитал 100 000 ₽. Победит команда с самым большим балансом.</section>`:joinForm()
 }else{
   const t=g.rows.find(x=>x.id===uid)
   body=t?player(t):'Игра уже началась. Новые команды войти не могут.'
 }
 main.innerHTML=header()+body
 tick()
}
function joinForm(){
 return `<form id="join"><h1>Вход в игру</h1><label>Код комнаты<input name="code" inputmode="numeric" pattern="[0-9]{4}" required value="${requested?room:''}"></label>
 <label>Команда<input name="team" required maxlength="28" autocomplete="off"></label><button class="wide">Войти</button></form>`
}
const allowed=()=>g.phase==='active'&&!g.paused&&left()>0
async function act(fn){
 if(busy)return
 busy=true
 try{await fn()}catch{fail()}finally{busy=false}
}
const change=patch=>save('game',{...g,...patch})
function startRound(round,rows,deck,duration){
 return change({phase:'active',round,roundKey:String(round),rows,deck,duration,paused:false,end:now()+duration*1000})
}
async function action(a){
 const [op,id]=a.split(':')
 switch(op){
 case 'create':
   if(g)return location.reload()
   await save('create')
   return go('host',room)
 case 'new':location.hash='/host';return
 case 'remove':if(confirm('Удалить команду '+teams[id]+'?'))await save('remove',null,id)
   return
 case 'start':{
   if(!Object.keys(teams).length)return fail('Нужна хотя бы одна команда.')
   if(!$('#seconds').reportValidity()||!$('#count').reportValidity()||!seconds||(!count&&mode!=='classic'))return fail('Проверьте настройки.')
   const rows=Object.entries(teams).map(([id,name],index)=>({id,name,index,balance:100000,level:0,dumps:0,premium:0,history:[100000]}))
   return startRound(1,rows,scenario(count,mode==='classic'),seconds)
 }
 case 'pause':return change(g.paused?{paused:false,end:now()+g.remaining}:{paused:true,remaining:left()})
 case 'more':return change(g.paused?{remaining:left()+30000}:{end:g.end+30000})
 case 'close':if(confirm('Закрыть приём решений? Пропуск — 190 ₽ и резерв.'))await change({phase:'closed'})
   return
 case 'manual':
   if(!allowed())return
   dialog.innerHTML=btn('cancel','Закрыть','small')+'<h2>'+esc(teams[id])+'</h2>'+choice(id)
   return dialog.showModal()
 case 'cancel':return dialog.close()
 case 'results':{
   const choices=await save('fetch')
   return change({phase:'results',rows:settle(g,choices)})
 }
 case 'next':return g.round===g.deck.length?change({phase:'final'}):startRound(g.round+1,g.rows,g.deck,g.duration)
 }
}
document.onclick=e=>{
 const b=e.target.closest('[data-a]')
 if(b){e.preventDefault();act(()=>action(b.dataset.a))}
}
document.oninput=e=>{
 const t=e.target
 if(t.id==='mode'){mode=t.value;render()}
 if(t.id==='count')count=Number(t.value)
 if(t.id==='seconds')seconds=Number(t.value)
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
     if(!confirm('Отправить '+data.price+' ₽ · '+strategies[data.strategy]+'? Изменить решение нельзя.'))return
     await save('pick',{price:Number(data.price),strategy:data.strategy},form.dataset.id,round)
     dialog.close()
   }
 })
}
function tick(){
 if($('#net'))$('#net').textContent=connected?'':'Нет связи'
 const el=$('#clock')
 if(!el)return
 const n=Math.ceil(left()/1000)
 el.textContent=(g.paused?'Пауза · ':'')+Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
 el.className=n<=10?'red':''
 if(!n&&!g.paused){
   if(host&&connected&&g.host===uid)act(()=>change({phase:'closed'}))
   else if($('#decision button'))$('#decision button').disabled=true
 }
}
document.body.className=host?'host':''
if(!requested&&!host){
 main.innerHTML=header()+joinForm()+'<p><a href="#/host">Экран ведущего</a></p>'+(localStorage.lastRoom?`<a href="#/play?room=${esc(localStorage.lastRoom)}">Вернуться в игру</a>`:'')
 $('#net').remove()
}else{
 connect(room,(game,list,choices)=>{
   g=game;teams=list;picks=choices
   render()
   if($('#join')&&sessionStorage.pendingName){
     $('[name=team]').value=sessionStorage.pendingName
     sessionStorage.removeItem('pendingName')
     $('#join').requestSubmit()
   }
 },fail).catch(()=>{main.textContent='Ошибка подключения. Проверьте настройки Firebase или запустите локальный сервер по инструкции.'})
 setInterval(tick,250)
}


