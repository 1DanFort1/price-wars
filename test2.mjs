import assert from 'node:assert/strict'
import {cases,newDeck} from './cases.mjs'
import {encode,newCompany,settleCompanies,marketSize} from './company.mjs'
let seed=123456
const random=()=>((seed=seed*16807%2147483647)/2147483647)
const fresh=n=>Array.from({length:n},(_,i)=>newCompany(String(i),'Команда '+i,i))
const round=(deck,number,rows,votes,p=Object.fromEntries(rows.map(t=>[t.id,{chance:random(),tie:random()}])))=>{
 const g={deck,round:number,rows,rolls:p}
 const result=settleCompanies(g,votes)
 assert.deepEqual(settleCompanies(JSON.parse(JSON.stringify(g)),votes),result)
 const scene=cases[deck[number-1]]
 const logs=result.map(t=>t.log.at(-1))
 assert.equal(logs.reduce((sum,r)=>sum+r.customers,0),marketSize(scene,rows.length))
 assert.ok(logs.filter(r=>r.won).length<=1)
 for(const t of result){
  const r=t.log.at(-1)
  assert.equal(t.balance,t.history.at(-2)+r.revenue-r.costs+r.cash)
  assert.equal(r.profit,r.revenue-r.costs)
  assert.equal(t.log.length,number)
 }
 return result
}
assert.equal(cases.length,25)
for(const [i,s] of cases.entries()){
 assert.ok([3,4].includes(s.options.length)&&s.options[s.fallback]&&s.question.endsWith('?'))
 for(const [j,o] of s.options.entries()){
  const rows=fresh(5)
  for(const chance of [0,.99]){
   const result=round([i],1,rows,Object.fromEntries(rows.map(t=>[t.id,encode(j)])),Object.fromEntries(rows.map(t=>[t.id,{chance,tie:t.index/5}])))
   assert.ok(result.every(t=>t.log[0].choice===j&&t.log[0].auto===false))
   if(o.chance)assert.ok(result.every(t=>t.log[0].success===(chance===0)))
  }
 }
 assert.ok(round([i],1,fresh(2),{}).every(t=>t.log[0].choice===s.fallback))
}
const first=round([1,0],1,fresh(2),{'0':encode(2),'1':encode(1)})
const second=round([1,0],2,first,{})
assert.equal(second.find(t=>t.index===0).log[1].unit,45)
assert.equal(second.find(t=>t.index===1).log[1].unit,55)
const invest=round([7,0],1,fresh(2),{'0':encode(0)})
assert.equal(invest.find(t=>t.index===0).log[0].cash,32000)
assert.ok(round([7,0],2,invest,{}).find(t=>t.index===0).log[1].fee>0)
const deck=newDeck(25,random)
assert.equal(new Set(deck).size,25)
assert.equal(deck[0],0)
assert.equal(deck.at(-1),24)
const policy=['Первый','Нейтральный','Последний','Дешёвый','Случайный','С учётом ситуации']
const unique=new Set()
for(const n of [2,3,5,10,15,25]){
 const wins=policy.map(()=>0)
 for(let k=0;k<200;k++){
  const deck=newDeck(10,random)
  unique.add(deck.join(','))
  let rows=fresh(n)
  const types=rows.map((_,i)=>(i+k)%policy.length)
  for(let r=1;r<=deck.length;r++){
   const s=cases[deck[r-1]]
   const picks=Object.fromEntries(rows.map(t=>{
    const values=s.options.map(o=>(o.cash||0)-o.cost+(o.price?t.price-o.price:0)*55
      +Math.min(3,deck.length-r)*((o.quality||0)*3000+(o.reputation||0)*1700-(o.unit||0)*150-(o.fixed||0)-(o.share||0)*40000)
      +((o.demand||1)-1)*18500+(o.bid?(o.bid-50)*s.contract*(o.chance||100)/100/Math.max(2,n):0)-(o.fee||0)*34000)
    const type=types[t.index]
    const choice=[0,s.fallback,s.options.length-1,s.options.findIndex(x=>x.cost===Math.min(...s.options.map(a=>a.cost))),
      Math.floor(random()*s.options.length),values.indexOf(Math.max(...values))][type]
    return [t.id,encode(choice)]
   }))
   rows=round(deck,r,rows,picks)
  }
  const leaders=rows.filter(t=>t.balance===rows[0].balance)
  leaders.forEach(t=>wins[types[t.index]]+=1/leaders.length)
 }
 console.log(n+' команд | '+wins.map(w=>(w/2).toFixed(1)).join(' | '))
}
assert.ok(unique.size>1000)
console.log('1200 партий. Все варианты, ветки риска и варианты по умолчанию проверены.')

