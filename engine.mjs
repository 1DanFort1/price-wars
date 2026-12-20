// Параметры, общие для всех событий, задаются здесь.
const event = (title, market=1000, options={}) => ({
  title, market, cost:50, low:1, mid:1, high:1, quality:15, ads:40, ...options
})
export const events = [
  event('Спокойный рынок'),
  event('Сезонный бум',1400),
  event('Рост цен у поставщиков',1000,{cost:80}),
  event('Экономический спад',750,{low:1.3}),
  event('Тренд на качество',1000,{quality:30,fine:10000}),
  event('Финальный ажиотаж',1300),
  event('Сбой облачного провайдера',820,{cost:70}),
  event('Корпорации закупают лицензии',1150,{high:2.4}),
  event('Бесплатный конкурент',800,{low:0.6}),
  event('Запуск партнёрской программы',1050,{ads:95}),
  event('Браузеры блокируют рекламу',950,{ads:5}),
  event('Подорожали запросы к ИИ',1100,{cost:100}),
  event('Миграция на открытый код',900,{cost:30}),
  event('Вузы подключают студентов',1550,{low:1.6}),
  event('Новые требования к защите данных',1000,{fee:12000}),
  event('Популярный обзор в блоге',1350,{quality:40}),
  event('Отмена скидок на хостинг',1000,{cost:66}),
  event('Малый бизнес переходит в облако',1250,{mid:1.6}),
  event('Крупный сервис уходит с рынка',1650,{ads:65}),
  event('Утечка данных у бюджетных сервисов',900,{fine:16000,high:1.5}),
  event('Сокращение ИТ-бюджетов',680,{high:0.55}),
  event('Сезон стартапов',1200,{low:1.2,ads:75}),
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
export const strategies={marketing:'Реклама',quality:'Качество и бренд',reserve:'Резерв и оптимизация'}
export function effects(e){
  const parts=[e.market+' клиентов',rub(e.cost)+' за лицензию']
  if(e.cost>50) parts.push('с резервом '+rub((50+e.cost)/2))
  for(const [k,p] of [['low',140],['mid',190],['high',250]])
    if(e[k]!==1) parts.push('вес цены '+rub(p)+' × '+String(e[k]).replace('.',','))
  if(e.quality!==15) parts.push('качество +'+e.quality+'% за уровень')
  if(e.ads!==40) parts.push('реклама +'+e.ads+'%')
  if(e.fine||e.fee) parts.push('штраф '+(e.fine?'за демпинг ':'для всех ')+rub(e.fine||e.fee)+' (резерв −50%)')
  return parts.join(' · ')
}
export function settle(g,picks){
  const e=events[g.deck[g.round-1]]
  const rows=g.rows.map(t=>{
    const {price,strategy}=picks[t.id]||{price:190,strategy:'reserve'}
    const base={140:6*e.low,190:2.5*e.mid,250:e.high}[price]
    const weight=base*(1+t.level*e.quality/100)*(strategy==='marketing'?1+e.ads/100:1)
    return {...t,price,strategy,weight,auto:!picks[t.id]}
  })
  const total=rows.reduce((s,t)=>s+t.weight,0)
  return rows.map(t=>{
    const reserve=t.strategy==='reserve'
    const customers=Math.round(e.market*(t.weight/total))
    const revenue=customers*t.price
    const variable=customers*(reserve&&e.cost>50?(50+e.cost)/2:e.cost)
    const fixed=reserve?15000:20000, action=reserve?0:10000
    const interest=t.balance<0?3000:0
    const penalty=((e.fee||0)+(t.price===140?e.fine||0:0))/(reserve?2:1)
    const costs=variable+fixed+action+interest+penalty
    const profit=revenue-costs, balance=t.balance+profit
    return {...t,customers,revenue,variable,fixed,action,interest,penalty,costs,profit,balance,
      level:t.level+Number(t.strategy==='quality'),history:[...t.history,balance],
      dumps:t.dumps+Number(t.price===140),premium:t.premium+Number(t.price===250)}
  }).sort((a,b)=>b.balance-a.balance)
}
