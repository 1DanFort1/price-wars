import {distribute,initial} from './engine.mjs'
import {cases} from './cases.mjs'
const wire=[
 {price:140,strategy:'marketing'}, {price:190,strategy:'quality'},
 {price:250,strategy:'reserve'}, {price:250,strategy:'marketing'}
]
export const encode=choice=>wire[choice]
export const roundCase=g=>cases[g.deck[g.round-1]]
export const newCompany=(id,name,index)=>({...initial(id,name,index),price:200,level:2,reputation:2,unitDelta:0,fixedDelta:0,share:0})
export const marketSize=(scene,n)=>Math.round(200*Math.max(2,n)*(scene.market||1))
export function rolls(rows){
 const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296
 return Object.fromEntries(rows.map(t=>[t.id,{chance:random(),tie:random()}]))
}
function decode(value){
 return wire.findIndex(w=>w.price===value?.price&&w.strategy===value?.strategy)
}
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max))
export const unitCost=(t,scene,action={})=>Math.max(25,(scene.unit||55)+t.unitDelta+(action.unitNow||0))
export function nextState(t,action){
 return {
  price:action.price??t.price,
  level:clamp(t.level+(action.quality||0),0,12),
  reputation:clamp(t.reputation+(action.reputation||0),0,10),
  unitDelta:clamp(t.unitDelta+(action.unit||0),-30,30),
  fixedDelta:clamp(t.fixedDelta+(action.fixed||0),-9000,18000),
  share:clamp(t.share+(action.share||0),0,.2)
 }
}
export function settleCompanies(game,picks){
 const scene=roundCase(game)
 const rows=game.rows.map(t=>{
  const index=decode(picks[t.id])
  const choice=index>=0&&index<scene.options.length?index:scene.fallback
  const option=scene.options[choice]
  const roll=game.rolls[t.id]
  const success=option.chance?roll.chance*100<option.chance:null
  const effect=success===false?(option.miss||{}):option
  const price=effect.price??t.price
  // Price sensitivity stays moderate. Quality and trust matter in every retail sale.
  const weight=(200/price)**1.58*(1+.12*t.level+.087*t.reputation)*(effect.demand||1)
  return {...t,choice,option,effect,success,auto:choice!==index,weight,tie:roll.tie}
 })
 const bidders=rows.filter(t=>t.option.bid&&t.success!==false)
 bidders.sort((a,b)=>{
  const price=a.option.bid-b.option.bid
  const quality=b.level+(b.option.bidBonus||0)-a.level-(a.option.bidBonus||0)
  return (scene.qualityFirst?quality||price:price||quality)||a.tie-b.tie||a.index-b.index
 })
 distribute(rows,marketSize(scene,rows.length),game.round)
 return rows.map(t=>{
  const {option,effect,choice,success,auto}=t
  const next=nextState(t,effect),won=bidders[0]?.id===t.id
  const retail=t.customers*next.price
  const contract=won?scene.contract:0
  const revenue=retail+(won?contract*option.bid:0)
  const unit=unitCost(t,scene,effect)
  const variable=t.customers*unit+contract*50
  const fixed=17000+t.fixedDelta
  const interest=t.balance<0?3000:0
  const fee=Math.round(retail*(t.share+(effect.fee||0)))
  const cash=effect.cash||0
  const costs=variable+fixed+option.cost+fee+interest
  const profit=revenue-costs,delta=profit+cash,balance=t.balance+delta
  const changes={}
  for(const key of ['price','level','reputation','unitDelta','fixedDelta','share'])
   if(next[key]!==t[key])changes[key]=[t[key],next[key]]
  const record={round:game.round,choice,price:next.price,success,auto,customers:t.customers,contract,
   bid:option.bid||0,won,revenue,variable,unit,fixed,action:option.cost,fee,interest,costs,cash,profit,delta,balance,changes,
   demand:effect.demand||1}
  // Keep the entire persisted row JSON safe and compact. Firebase omits nulls and empty maps.
  return {id:t.id,name:t.name,index:t.index,...next,balance,profit,customers:t.customers+contract,
   dumps:t.dumps+Number(next.price<=160),premium:t.premium+Number(next.price>=240),
   history:[...t.history,balance],log:[...(t.log||[]),record]}
 }).sort((a,b)=>b.balance-a.balance||a.index-b.index)
}
