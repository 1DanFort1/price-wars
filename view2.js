import {scenarioPhoto,icon} from './visual.js'
import {cases} from './cases.mjs'
import {roundCase,marketSize,unitCost} from './company.mjs'
import {rub} from './engine.mjs'

export const guide=`<h2>Как играть</h2><p>Ваша компания продаёт программу для учёта заказов. У вас 100 000 ₽ и действующий продукт. Начальные качество и репутация — по 2. Победит команда с самым большим капиталом.</p>
<ol><li>Прочитайте ситуацию и договоритесь об одном действии.</li><li>Сравните затраты сейчас и пользу в следующих раундах. Смотрите на цену, качество и репутацию.</li><li>Капитан отправляет решение. После раунда посмотрите, на чём компания заработала.</li></ol><p>Все компании делят общий рынок. Низкая цена помогает привлечь клиентов, высокая оставляет больше денег с продажи. При пропуске игра применит указанный в задании вариант.</p>`
export function prompt(game){
 const scene=roundCase(game)
 return `<div class="${document.body.classList.contains('host')?'project-brief':'player-brief'}"><small>Раунд ${game.round} из ${game.deck.length} · ${scene.type}</small><h2>${scene.title}</h2>
 <div class="brief-layout">${scenarioPhoto(game)}<div><p>${scene.situation}</p><p class="question">${icon('info')} <strong>${scene.question}</strong></p><small>Розничный рынок — ${marketSize(scene,game.rows.length)} покупателей${scene.contract?' · оптовый заказ отдельно':''}.</small></div></div></div>`
}
const cost=o=>o.cost?'Разовые расходы · '+rub(o.cost):'Без разовых расходов'
export function options(game,team,selected){
 const scene=roundCase(game)
 const list=scene.options.map((o,i)=>{
   const price=o.price??team?.price
   const detail=team&&o.price?` После обслуживания остаётся ${rub(price-unitCost(team,scene,o))} с розничной продажи.`:''
   return `<div class="scenario-option">${team?`<input type="radio" name="choice" value="${i}" id="option${i}" required ${selected==String(i)?'checked':''}>`:''}
   ${team?`<label for="option${i}">`:'<div>'}<b>${o.name}</b><small>${cost(o)}${i===scene.fallback?' · при пропуске':''}</small><span>${o.details}${detail}</span>${team?'</label>':'</div>'}</div>`
 }).join('')
 return team?`<form id="decision" data-id="${team.id}">${list}${game.round===game.deck.length?'<p class="note">Это последний раунд. Изменения со следующего хода уже не повлияют на продажи.</p>':''}<button class="wide">Принять решение</button></form>`:`<div class="project-options">${list}</div>`
}
const signed=n=>n>0?'+'+rub(n):rub(n)
function more(record){
 const labels={price:'Цена лицензии',level:'Качество',reputation:'Репутация',unitDelta:'Поправка к себестоимости',fixedDelta:'Поправка к постоянным расходам',share:'Отчисления инвестору'}
 const keys=Object.keys(record.changes||{})
 const format=(k,v)=>k==='share'?Math.round(v*100)+'%':['price','unitDelta','fixedDelta'].includes(k)?rub(v):v
 if(!keys.length)return 'Тариф и характеристики для будущих раундов сохраняются.'
 return keys.map(k=>labels[k]+' '+record.changes[k].map(v=>format(k,v)).join(' → ')).join(' · ')
}
function consequence(r){
 const notes=[]
 if(r.bid)notes.push(r.won?`Вы выиграли контракт на ${r.contract} лицензий по ${rub(r.bid)}.`:r.success===false?'Заявка не прошла отбор.':'Контракт достался другой компании.')
 else if(typeof r.success==='boolean')notes.push(r.success?'Риск оправдался.':'Риск не оправдался.')
 if(r.demand!==1)notes.push(`Привлекательность в этом раунде изменилась на ${r.demand>1?'+':''}${Math.round((r.demand-1)*100)}%.`)
 if(r.cash)notes.push(`Получено от инвестора ${rub(r.cash)}. Это пополнение капитала.`)
 return notes.join(' ')
}
export function result(game,t){
 const r=t.log.at(-1),rank=game.rows.findIndex(a=>a.balance===t.balance)+1
 const stat=(l,v)=>`<div class="line"><span>${l}</span><b>${v}</b></div>`
 return `<section class="result"><h2>Итоги раунда ${game.round} · ${rank}-е место</h2><b>${roundCase(game).options[r.choice].name}${r.auto?' (при пропуске)':''}</b>
 ${consequence(r)?'<p>'+consequence(r)+'</p>':''}
 ${stat('Покупатели',r.customers+r.contract)}${stat('Выручка',rub(r.revenue))}${stat('Расходы',rub(r.costs))}
 <small>Обслуживание ${rub(r.variable)} · постоянные ${rub(r.fixed)} · решение ${rub(r.action)}${r.fee?' · комиссии '+rub(r.fee):''}${r.interest?' · проценты '+rub(r.interest):''}</small>
 ${stat('Прибыль или убыток',signed(r.profit))}${r.cash?stat('Пополнение капитала',signed(r.cash)):''}
 <p>${r.customers?`Розничные продажи — ${r.customers} лицензий по ${rub(r.price)}. После обслуживания с одной осталось ${rub(r.price-r.unit)}.`:'Розничных продаж в этом раунде не было.'}</p>
 <small>${more(r)}</small></section>`
}
export function history(game,t){
 if(!t.log?.length)return ''
 return `<details id="history"><summary>История компании</summary>${t.log.slice().reverse().map(r=>{
  const scene=cases[game.deck[r.round-1]]
  return `<article><b>${r.round}. ${scene.title}</b><br>${scene.options[r.choice].name}${r.auto?' (при пропуске)':''} · ${r.customers+r.contract} покуп.<br>Прибыль ${signed(r.profit)} · Капитал ${rub(r.balance)}<br><small>${more(r)}</small></article>`
 }).join('')}</details>`
}
export function ranking(game,tag,money){
 const leader=game.rows[0],record=leader.log.at(-1)
 const place=n=>`<span class="place ${n<=3?'place-'+n:''}">${n}</span>`
 const explanation=`${roundCase(game).title}. У лидера раунда по капиталу ${rub(leader.balance)}. Выручка за этот ход составила ${rub(record.revenue)}, расходы — ${rub(record.costs)}.${record.cash?' Инвестор пополнил капитал на '+rub(record.cash)+'.':''}`
 return `<div class="result-table"><table><thead><tr><th>Место</th><th>Компания</th><th>Действие и результат</th><th>Покупатели</th><th>Прибыль</th><th>Капитал</th></tr></thead><tbody>
 ${game.rows.map(t=>{
   const r=t.log.at(-1),rank=game.rows.findIndex(a=>a.balance===t.balance)+1
   return `<tr><td data-label="Место">${place(rank)}</td><td data-label="Компания">${tag(t)}</td><td class="outcome" data-label="Решение"><div><b>${roundCase(game).options[r.choice].name}</b>${r.auto?'<small>При пропуске</small>':''}<small>${consequence(r)} ${more(r)}</small></div></td>
   <td data-label="Покупатели">${t.customers}</td><td data-label="Прибыль">${money(r.profit)}</td><td data-label="Капитал"><strong>${rub(t.balance)}</strong></td></tr>`
 }).join('')}</tbody></table></div>
 <div class="discussion">${icon('info')} <strong>Итог раунда.</strong> ${explanation}</div>`
}
