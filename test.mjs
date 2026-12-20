import {stories} from './stories.js'
import assert from 'node:assert/strict'
import {events,scenario,settle,market,initial,attraction,unit} from './engine.mjs'
let seed=5321
const rand=()=>((seed=seed*16807%2147483647)/2147483647)
const pick=a=>a[Math.floor(rand()*a.length)]
const prices=[140,190,250], actions=['reserve','quality','marketing']
export const styles=['140','190','250','Реклама','Продукт','Экономия','Случайно','По рынку']
function decide(i,e,t,r,n){
  let price=pick(prices),strategy=pick(actions)
  if(i<3) price=prices[i]
  if(i>=3&&i<6)strategy=actions[5-i]
  if(i===7){
    const value=p=>attraction(e,t,p,'reserve')**(1-1/n)*(p-unit(e,'reserve'))-(p===140?(e.fine||0)/300:0)
    price=prices.reduce((a,b)=>value(a)>value(b)?a:b)
    strategy=e.ads>=80?'marketing':r<4&&e.cost<=50&&!e.fee?'quality':'reserve'
  }
  return {price,strategy}
}
assert.equal(events.length,25)
assert.equal(stories.length,events.length)
assert.ok(stories.every(([story,q])=>story.length>20&&q.endsWith('?')))
assert.equal(market(events[0],5),1000)
assert.deepEqual(scenario(6,true),[0,1,2,3,4,5])
const demo=initial('a','А',0)
const one=(i,t=demo)=>settle({rows:[t],deck:[i],round:1},{a:{price:140,strategy:'reserve'}})[0]
assert.equal(one(2).variable,400*65)
assert.equal(one(4).penalty,5000)
assert.equal(one(0,{...demo,balance:-1}).interest,3000)
assert.equal(one(0).interest,0)
assert.equal(settle({rows:[demo],deck:[0],round:1},{} )[0].auto,true)
console.log('Доля побед, % •',styles.join(' | '))
for(const n of [2,3,5,10,15,25]){
 const wins=styles.map(()=>0),net=styles.map(()=>0)
 const runs=160
 for(let k=0;k<runs;k++){
   const pool=events.map((_,i)=>i).filter(i=>i&&i!==5)
   const deck=[0,...Array.from({length:k===0?23:8},()=>pool.splice(Math.floor(rand()*pool.length),1)[0]),5]
   assert.equal(new Set(deck).size,deck.length)
   // Play each policy in the same seat against the same opponents on the same deck.
   const others=Array.from({length:n-1},()=>Math.floor(rand()*8))
   const common=seed
   for(let i=0;i<8;i++){
     seed=common
     const policies=[i,...others]
     let rows=policies.map((_,j)=>initial(String(j),'Т'+j,j))
     for(let round=1;round<=deck.length;round++){
       const e=events[deck[round-1]]
       const choices={}
       for(const t of [...rows].sort((a,b)=>a.index-b.index))
          choices[t.id]=decide(policies[t.index],e,t,round,n)
       rows=settle({round,deck,rows},choices)
       assert.equal(rows.reduce((s,t)=>s+t.customers,0),market(e,n))
       for(const t of rows){
         assert.equal(t.balance,t.history[round-1]+t.revenue-t.costs)
         assert.equal(t.log.length,round)
       }
     }
     const top=rows.filter(t=>t.balance===rows[0].balance)
     if(top.some(t=>t.index===0))wins[i]+=1/top.length
     net[i]+=rows.find(t=>t.index===0).balance-100000
   }
 }
 console.log(n,wins.map(w=>(100*w/runs).toFixed(1)).join(' | '),'Средняя прибыль',net.map(w=>Math.round(w/runs)).join(' '))
}

