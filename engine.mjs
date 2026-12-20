// Параметры, общие для всех событий, задаются здесь.
const event = (title, market=1000, options={}) => ({
  title, market, cost:50, low:1, mid:1, high:1, quality:15, ads:78, ...options
})
export const events = [
  event('Спокойный рынок'),
  event('Сезонный бум',1400,{mid:1.3}),
  event('Рост цен у поставщиков',1000,{cost:80}),
  event('Экономический спад',750,{low:1.3}),
  event('Тренд на качество',1000,{quality:30,fine:10000}),
  event('Финальный ажиотаж',1300),
  event('Сбой облачного провайдера',820,{cost:70}),
  event('Корпорации закупают лицензии',1150,{high:2.4}),
  event('Бесплатный конкурент',800,{low:0.6}),
  event('Запуск партнёрской программы',1050,{ads:145}),
  event('Браузеры блокируют рекламу',950,{ads:5}),
  event('Подорожали запросы к ИИ',1100,{cost:100}),
  event('Миграция на открытый код',900,{cost:30}),
  event('Вузы подключают студентов',1550,{low:1.6}),
  event('Новые требования к защите данных',1000,{fee:12000}),
  event('Популярный обзор в блоге',1350,{quality:40}),
  event('Отмена скидок на хостинг',1000,{cost:66}),
  event('Малый бизнес переходит в облако',1250,{mid:1.6}),
  event('Крупный сервис уходит с рынка',1650,{ads:125}),
  event('Утечка данных у бюджетных сервисов',900,{fine:16000,high:1.5}),
  event('Сокращение ИТ-бюджетов',680,{high:0.55}),
  event('Сезон стартапов',1200,{low:1.2,ads:110}),
  event('Новый алгоритм магазина приложений',1050,{quality:35,ads:15}),
  event('Льготные серверы для разработчиков',1100,{cost:34,mid:1.3}),
  event('Аудит корпоративного ПО',880,{fee:8000,high:1.9,quality:25})
]
export function scenario(n,classic){
  if(classic) return [0,1,2,3,4,5]
  const pool=events.map((_,i)=>i).slice(1).filter(i=>i!==5)
  for(let i=pool.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[pool[i],pool[j]]=[pool[j],pool[i]]
  }
  return n===1?[0]:[0,...pool.slice(0,n-2),5]
}
export const rub=n=>n.toLocaleString('ru-RU')+' ₽'
export const strategies={marketing:'Реклама',quality:'Улучшение продукта',reserve:'Экономия'}
export const market=(e,n)=>Math.round(e.market*Math.max(2,n)/5)
export const unit=(e,s)=>s==='reserve'&&e.cost>50?(50+e.cost)/2:e.cost
export const weights={140:2.62,190:1.58,250:1}
export function attraction(e,t,price,strategy){
  const mod={140:e.low,190:e.mid,250:e.high}
  return weights[price]*mod[price]*(1+t.level*e.quality/100)*(strategy==='marketing'?1+e.ads/100:1)
}
// Largest remainders. Rotate priority for identical fractions.
export function distribute(rows,size,round){
  const sum=rows.reduce((s,t)=>s+t.weight,0)
  const order=rows.map(t=>{
    const exact=size*t.weight/sum
    t.customers=Math.floor(exact)
    return {t,rest:exact-t.customers,tie:(t.index+round)%rows.length}
  }).sort((a,b)=>b.rest-a.rest||a.tie-b.tie)
  const extra=size-rows.reduce((s,t)=>s+t.customers,0)
  for(let i=0;i<extra;i++)order[i].t.customers++
}
export function settle(g,picks){
  const e=events[g.deck[g.round-1]]
  const rows=g.rows.map(t=>{
    const {price,strategy}=picks[t.id]||{price:190,strategy:'reserve'}
    return {...t,price,strategy,weight:attraction(e,t,price,strategy),auto:!picks[t.id]}
  })
  distribute(rows,market(e,rows.length),g.round)
  return rows.map(t=>{
    const {price,strategy,customers}=t
    const reserve=strategy==='reserve'
    const revenue=customers*price, variable=customers*unit(e,strategy)
    const fixed=reserve?15000:20000, action=reserve?0:10000
    const interest=t.balance<0?3000:0
    const penalty=((e.fee||0)+(price===140?e.fine||0:0))/(reserve?2:1)
    const costs=variable+fixed+action+interest+penalty
    const profit=revenue-costs, balance=t.balance+profit
    const log=[...(t.log||[]),{round:g.round,price,strategy,customers,profit,balance,auto:t.auto}]
    return {...t,revenue,variable,fixed,action,interest,penalty,costs,profit,balance,log,
      level:t.level+Number(strategy==='quality'),history:[...t.history,balance],
      dumps:t.dumps+Number(price===140),premium:t.premium+Number(price===250)}
  }).sort((a,b)=>b.balance-a.balance||a.index-b.index)
}
export function initial(id,name,index){
  return {id,name,index,balance:100000,level:0,dumps:0,premium:0,history:[100000]}
}

