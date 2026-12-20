import {createServer} from 'node:http'
import {networkInterfaces} from 'node:os'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {strategies} from './engine.mjs'

const rooms=new Map()
const port=Number(process.env.PORT||8080)
const addresses=Object.values(networkInterfaces()).flat().filter(a=>a.family==='IPv4'&&!a.internal).sort((a,b)=>Number(b.address.startsWith('192.168.'))-Number(a.address.startsWith('192.168.')))
const link='http://'+(addresses[0]?.address||'localhost')+':'+port+'/'
function handle({room,key,op,value,round,id},host){
  if(!/^\d{4}$/.test(room)||!key) throw Error()
  const uid=createHash('sha256').update(key).digest('hex')
  const r=rooms.get(room)
  if(op==='create'&&!r){
    rooms.set(room,{game:{host:uid,phase:'lobby'},teams:{},picks:{}})
    return {}
  }
  if(op==='read'){
    const game=r?.game||null, teams=r?.teams||{}, p=r?.picks[game?.round]||{}
    return {uid,game,teams,picks:game?.host===uid?p:p[uid]?{[uid]:p[uid]}:{},
      link:/^(localhost|127\.0\.0\.1):/.test(host)?link:null,now:Date.now()}
  }
  const g=r.game, admin=g.host===uid
  if(op==='game'&&admin&&value.host===uid&&value.rev===(g.rev||0)+1) r.game=value
  else if(op==='join'&&g.phase==='lobby'&&!r.teams[uid]&&typeof value==='string'&&value.trim()&&value.length<=28) r.teams[uid]=value
  else if(op==='remove'&&admin&&g.phase==='lobby') delete r.teams[id]
  else if(op==='pick'&&g.phase==='active'&&g.round===round&&!g.paused&&g.end>Date.now()&&
    (admin||uid===id)&&Object.hasOwn(r.teams,id)&&[140,190,250].includes(value.price)&&Object.hasOwn(strategies,value.strategy)){
    const p=r.picks[round]??={}
    if(p[id]) throw Error()
    p[id]={price:value.price,strategy:value.strategy}
  } else throw Error()
  return {}
}
const files=['index.html','stories.js','cases.mjs','company.mjs','view2.js','visual.js','app.js','engine.mjs','store.js','style.css','firebaseConfig.js','firebase-app.js','firebase-auth.js','firebase-database.js','qr.js']
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  try{
    if(req.url==='/api'&&req.method==='POST'&&req.headers['content-type']==='application/json'){
      let body=''
      for await(const chunk of req.setEncoding('utf8')){
        body+=chunk
        if(body.length>3000000) throw Error()
      }
      res.end(JSON.stringify(handle(JSON.parse(body),req.headers.host)))
    }else{
      const file=req.url==='/'?'index.html':new URL(req.url,'http://local').pathname.slice(1)
      const photo=/^(office|scene-(0[1-9]|1[0-9]|2[0-5]))\.webp$/.test(file)
      if(!files.includes(file)&&!photo) throw Error()
      if(photo)res.setHeader('Cache-Control','public, max-age=86400')
      res.setHeader('Content-Type',photo?'image/webp':(file.endsWith('html')?'text/html':file.endsWith('css')?'text/css':'text/javascript')+'; charset=utf-8')
      res.end(file==='firebaseConfig.js'&&process.env.FIREBASE!=='1'?'export default null':await readFile(new URL(file,import.meta.url)))
    }
  }catch{res.writeHead(400).end()}
}).listen(port,'0.0.0.0',()=>{
  console.log('Ведущий http://localhost:'+port+'/#/host')
  for(const a of addresses) console.log('Сеть http://'+a.address+':'+port+'/#/host')
})


