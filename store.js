import config from './firebaseConfig.js'
export let uid,link,connected=false
let offset=0,send
export const now=()=>Date.now()+offset
export const save=(op,value,id,round)=>send(op,value,id,round)
export async function connect(room,update,fail){
  if(!config){
    const key=localStorage.secret||=Array.from(crypto.getRandomValues(new Uint32Array(6))).join('-')
    let seq=0,prev=''
    async function api(op,value,id,round){
      const response=await fetch('./api',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({key,room,op,value,id,round}),signal:AbortSignal.timeout(6000)})
      if(!response.ok) throw Error()
      return response.json()
    }
    async function read(){
      const n=++seq
      const data=await api('read')
      if(n!==seq)return
      uid=data.uid
      link=data.link
      offset=data.now-Date.now()
      connected=true
      const state=[data.game,data.teams,data.picks]
      if(JSON.stringify(state)!==prev){prev=JSON.stringify(state);update(...state)}
      return data.picks
    }
    send=async(...args)=>{
      if(args[0]==='fetch')return (await api('read')).picks
      if(args[0]!=='create')await api(...args)
      else return api(...args)
      await read()
    }
    await read()
    setInterval(()=>read().catch(()=>{connected=false}),300)
    return
  }
  const base='https://www.gstatic.com/firebasejs/11.10.0/firebase-'
  const [app,auth,d]=await Promise.all(['app','auth','database'].map(k=>import(base+k+'.js')))
  const a=app.initializeApp(config), user=auth.getAuth(a), db=d.getDatabase(a)
  await user.authStateReady()
  uid=(user.currentUser||(await auth.signInAnonymously(user)).user).uid
  const path=k=>d.ref(db,'rooms/'+room+'/'+k)
  d.onValue(d.ref(db,'.info/serverTimeOffset'),s=>offset=s.val()||0)
  d.onValue(d.ref(db,'.info/connected'),s=>connected=s.val())
  let g,teams,picks={},stop,previous
  const sync=()=>{if(g!==undefined&&teams!==undefined) update(g,teams,picks)}
  send=async(op,value,id,round)=>{
    if(!connected)throw Error()
    if(op==='fetch'){
      // Read only after the server has committed the close. Never settle from offline cache.
      const token=await user.currentUser.getIdToken()
      const url=config.databaseURL.replace(/\/$/,'')+'/rooms/'+room+'/picks/'+g.roundKey+'.json'
      const res=await fetch(url+'?auth='+encodeURIComponent(token),{cache:'no-store',signal:AbortSignal.timeout(9000)})
      if(!res.ok)throw Error()
      return (await res.json())||{}
    }
    if(op==='create')return d.set(path('game'),{host:uid,phase:'lobby'})
    if(op==='join')return d.set(path('teams/'+uid),value)
    if(op==='remove')return d.remove(path('teams/'+id))
    if(op==='pick')return d.set(path('picks/'+g.roundKey+'/'+id),value)
    const result=await d.runTransaction(path('game'),current=>{
      if(!current || current.host!==uid || (current.rev||0)+1!==value.rev)return
      return value
    },{applyLocally:false})
    if(!result.committed)throw Error('conflict')
  }
  d.onValue(path('teams'),s=>{teams=s.val()||{};sync()},fail)
  d.onValue(path('game'),s=>{
    g=s.val()
    if(g?.roundKey!==previous){
      previous=g?.roundKey
      stop?.()
      picks={}
      if(previous){
        const admin=g.host===uid
        stop=d.onValue(path('picks/'+previous+(admin?'':'/'+uid)),snap=>{
          picks=admin?snap.val()||{}:snap.exists()?{[uid]:snap.val()}:{}
          sync()
        },fail)
      }
    }
    sync()
  },fail)
}
