// GitHub Pages 体验版，仅在访问者浏览器中读写模拟数据。
const storageKey='cineflow-demo-v1'
function seed(){
 const data={rev:1,initial:'2026-12-18',films:{1:['流浪地球2',173,55],2:['飞驰人生2',121,35],3:['星际穿越',169,45]},halls:{1:['一号厅',60],2:['二号厅',40]},shows:[],next:1}
 const sales=[[13,9,21,18],[20,15,25,20],[18,11,25,20],[20,15,30,21],[25,22,35,29],[20,18,37,24],[3,2,52,30]]
 sales.forEach((row,i)=>{
  const date='2026-12-'+(12+i)
  ;[[1,1,600,45],[2,2,660,39],[3,1,840,55],[2,2,1140,45]].forEach(([f,h,t,p],j)=>data.shows.push([data.next++,f,h,date,t,p,row[j]]))
 })
 return data
}
function ensure(ok,msg){if(!ok)throw Error(msg)}
function whole(v,min,max){return /^\d+$/.test(v)&&Number(v)>=min&&Number(v)<=max}
function validDay(d){return /^\d{4}-\d\d-\d\d$/.test(d)&&d>='1900-01-01'&&isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d}
function collision(data,s){
 return data.shows.find(b=>b[0]!==s[0]&&b[3]===s[3]&&b[2]===s[2]&&s[4]<b[4]+data.films[b[1]][1]+15&&b[4]<s[4]+data.films[s[1]][1]+15)
}
// 保存前对全部场次做营业时间、容量与清场冲突校验，影片时长或影厅容量变更后同样调用。
function validateAll(d){
 for(const s of d.shows){
  const [id,f,h,day,t,p,sold]=s,dur=d.films[f]?.[1],cap=d.halls[h]?.[1]
  ensure(dur&&cap,'S'+id+' 存在无效的影片或影厅关联')
  ensure(validDay(day)&&t>=600&&t+dur<=1440,'S'+id+' 须在 10:00 至 24:00 内结束')
  ensure(p>=1&&p<=999,'S'+id+' 票价须为 1 至 999 的整数')
  if(sold>=0)ensure(sold<=cap,'S'+id+' 售票数超过影厅容量 '+cap)
  const other=collision(d,s)
  ensure(!other,'S'+id+' 与 S'+(other?.[0])+' 时间冲突，需留 15 分钟清场')
 }
}
function nextId(obj){return Object.keys(obj).reduce((m,k)=>Math.max(m,+k),0)+1}
function dayGap(a,b){
 return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000)
}
function filmDemand(data,fid,date){
 const base=data.films[fid][2]
 const hist=data.shows.filter(s=>s[1]===fid&&s[3]<date&&s[6]>=0)
 if(hist.length<2)return base
 const latest=hist.reduce((d,s)=>s[3]>d?s[3]:d,'')
 let weightSum=0,soldSum=0
 for(const s of hist){
  const w=Math.pow(0.9,dayGap(s[3],latest))
  weightSum+=w
  soldSum+=w*s[6]
 }
 return Math.floor((base+Math.floor(soldSum/weightSum))/2)
}
// 同一候选场次下比较整数票价。预计票房相同则优先接近基准价。
function offers(base,t,played,cap,ref,fixedPrice=0){
 const factor=t<720?0.7:t<1080?1:t<1260?1.5:0.8
 const demand=base*factor/(1+0.25*played)
 const prices=fixedPrice?[fixedPrice]:[...new Set([8,9,10,11,12].map(k=>Math.min(999,Math.round(ref*k/10))))]
 return prices.map(ticket=>{
  const aud=Math.min(cap,Math.max(0,Math.round(demand*(1-1.2*(ticket-ref)/ref))))
  return {ticket,aud,revenue:ticket*aud}
 }).sort((a,b)=>b.revenue-a.revenue||Math.abs(a.ticket-ref)-Math.abs(b.ticket-ref))
}
function overlap(h,t,dur,oh,ot,odur){
 return h===oh && t<ot+odur+15 && ot<t+dur+15
}
function generate(src,date,price,mode){
 const data=structuredClone(src)
 const OPEN=600,CLOSE=1440,STEP=15
 const filmIds=Object.keys(data.films).map(Number)
 const hallIds=Object.keys(data.halls).map(Number)
 const fixed=data.shows.filter(s=>s[3]===date)
 const baseDemand={},playedInit={}
 for(const f of filmIds){
  baseDemand[f]=filmDemand(data,f,date)
  playedInit[f]=fixed.filter(s=>s[1]===f).length
 }
 // 预计算不超时、且不与已有场次冲突的几何候选位。
 const geometry=[]
 for(const h of hallIds)for(let t=OPEN;t<CLOSE;t+=STEP)for(const f of filmIds){
  const dur=data.films[f][1],cap=data.halls[h][1]
  if(t+dur>CLOSE)continue
  if(fixed.some(s=>overlap(h,t,dur,s[2],s[4],data.films[s[1]][1])))continue
  geometry.push({f,h,t,dur,cap})
 }
 const clashPlaced=(g,placed,self=-1)=>placed.some((q,i)=>i!==self&&overlap(g.h,g.t,g.dur,q.h,q.t,q.dur))
 const quote=(g,n)=>offers(baseDemand[g.f],g.t,n,g.cap,data.films[g.f][3],price)
 const fill=(placed)=>{
  let added=0
  for(;;){
   let best=null,bestScore=-Infinity
   for(const g of geometry){
    if(clashPlaced(g,placed))continue
    const played=playedInit[g.f]+placed.filter(q=>q.f===g.f).length
    const {revenue}=quote(g,played)[0]
    const score=[revenue/(g.dur+15),-played+revenue/1e6,g.dur][mode]
    if(score>bestScore+1e-9){
     bestScore=score
     best={...g}
    }
   }
   if(!best)break
   placed.push(best);added++
  }
  return added
 }
 const placed=[]
 fill(placed)
 // 局部整理：在不改变影片组合的前提下平移场次填空档，再补排新释放出的档期。
 const evaluate=()=>{
  const count={...playedInit}
  let income=0,viewers=0,seats=0,minutes=0
  const ordered=[...placed].sort((a,b)=>a.t-b.t||a.h-b.h||a.f-b.f)
  for(const p of ordered){
   const played=count[p.f]||0
   p.options=quote(p,played)
   Object.assign(p,p.options[0])
   income+=p.revenue
   count[p.f]=played+1
   viewers+=p.aud;seats+=p.cap;minutes+=p.dur
  }
  return {viewers,seats,minutes,income}
 }
 let metrics=evaluate()
 for(let pass=0;pass<12;pass++){
  let moved=false
  for(let i=0;i<placed.length;i++){
   const cur=placed[i]
   let candidate=null,candidateMetrics=metrics
   for(const g of geometry.filter(x=>x.f===cur.f)){
    if(g.t>=cur.t)continue
    if(fixed.some(s=>overlap(g.h,g.t,g.dur,s[2],s[4],data.films[s[1]][1])))continue
    if(clashPlaced(g,placed,i))continue
    const saved=placed[i]
    placed[i]={...g}
    const ev=evaluate()
    placed[i]=saved
    if(ev.income>candidateMetrics.income||
       (ev.income===candidateMetrics.income&&g.t<cur.t)){
     candidateMetrics=ev;candidate={...g}
    }
   }
   if(candidate){
    placed[i]=candidate
    metrics=evaluate()
    moved=true
   }
  }
  const extra=fill(placed)
  if(extra){metrics=evaluate();moved=true}
  if(!moved)break
 }
 placed.sort((a,b)=>a.t-b.t||a.h-b.h)
 metrics=evaluate()
 const added=placed.map((p,i)=>[data.next+i,p.f,p.h,date,p.t,p.ticket,-1])
 return {
  options:placed.map(p=>p.options),income:metrics.income,
  viewers:metrics.viewers,
  seats:metrics.seats,
  minutes:metrics.minutes,
  added
 }
}
window.demoAPI=body=>{
 const data=JSON.parse(localStorage.getItem(storageKey))||seed()
 for(const m of Object.values(data.films)){
  m[3]??=({'流浪地球2':49,'飞驰人生2':39,'星际穿越':45})[m[0]] 
  if(!whole(m[3],1,999))m[3]=45
 }
 const [op,v,...args]=body.trim().split(/\s+/)
 if(op==='state')return data
 ensure(+v===data.rev,'数据变化，请刷新后操作')
 const get=id=>data.shows.find(s=>s[0]===+id)
 const register=(s,n)=>{
  ensure(s&&whole(n,0,data.halls[s[2]][1]),'请检查场次和影厅容量')
  s[6]=+n
 }
 if(op==='preview'||op==='apply'){
  const [date,price,mode]=args
  ensure(validDay(date)&&whole(price,0,999),'请检查日期和票价')
  if(op==='preview')return [0,1,2].map(i=>generate(data,date,+price,i))
  ensure(whole(mode,0,2),'请选择方案')
  const plan=generate(data,date,+price,+mode)
  ensure(plan.added.length,'无可用时间')
  if(args[3]){
   const tickets=args[3].split(',')
   ensure(tickets.length===plan.added.length&&tickets.every(x=>whole(x,1,999)),'票价无效，请重新生成方案')
   plan.added.forEach((s,i)=>s[5]=+tickets[i])
  }
  data.shows.push(...plan.added);validateAll(data);data.next+=plan.added.length
 }else if(op==='record')register(get(args[0]),args[1])
 else if(op==='import'){
  const [head,...rows]=body.slice(body.indexOf('\n')+1).trim().split(/\r?\n/)
  const full=head==='id,film,hall,date,time,price,sold'
  ensure((full||head==='id,date,sold')&&rows.length,'请使用 id,film,hall,date,time,price,sold 或 id,date,sold 表头并填写记录')
  const draft=structuredClone(data)
  for(const [ri,line] of rows.entries()){
   const fields=line.split(',')
   if(!full){
    const [id,date,n]=fields,s=draft.shows.find(x=>x[0]===+id)
    ensure(fields.length===3&&s&&s[3]===date&&s[6]<0,'第'+(ri+1)+'条：编号或日期错误，或存在重复登记。整批取消。')
    register(s,n);continue
   }
   ensure(fields.length===7,'第'+(ri+1)+'条：列数错误，应为 id,film,hall,date,time,price,sold')
   const [idS,fS,hS,date,time,pS,nS]=fields,f=+fS,h=+hS,old=draft.shows.find(s=>s[0]===+idS)
   ensure(idS==='0'||old,'第'+(ri+1)+'条：场次不存在 S'+idS)
   ensure(draft.films[f]&&draft.halls[h]&&validDay(date),'第'+(ri+1)+'条：影片、影厅或日期错误')
   ensure(/^([01]\d|2[0-3]):[0-5]\d$/.test(time||''),'第'+(ri+1)+'条：时间格式应为 HH:MM')
   const t=+time.slice(0,2)*60+ +time.slice(3),cap=draft.halls[h][1]
   ensure(t>=600&&t+draft.films[f][1]<=1440&&whole(pS,1,999),'第'+(ri+1)+'条：放映须在 10:00 至 24:00 内且票价为 1 至 999 的整数')
   if(old&&old[6]>=0)ensure(nS!=='-1','第'+(ri+1)+'条：已登记场次不能退回待登记，请填写售票数')
   let sold=-1
   if(nS!=='-1'){
    ensure(whole(nS,0,cap),'第'+(ri+1)+'条：售票数须为 -1 或不超过 '+cap+' 的整数')
    sold=+nS
   }
   const s=old?[old[0],f,h,date,t,+pS,sold]:[draft.next++,f,h,date,t,+pS,sold]
   const other=collision(draft,s)
   ensure(!other,'第'+(ri+1)+'条：场次冲突 S'+(other?.[0])+'，请留出 15 分钟清场')
   if(old)draft.shows[draft.shows.indexOf(old)]=s;else draft.shows.push(s)
  }
  validateAll(draft)
  data.shows=draft.shows;data.next=draft.next
 }else if(op==='delete'){
  const old=get(args[0])
  ensure(old,'场次不存在')
  data.shows=data.shows.filter(s=>s!==old)
 }else if(op==='edit'){
  const [idS,fS,hS,date,tS,pS,qS]=args,id=+idS,f=+fS,h=+hS
  const old=id?get(id):null
  ensure(id===0||old,'场次不存在')
  ensure(data.films[f]&&data.halls[h]&&validDay(date),'请检查影片、影厅和日期')
  const t=+tS,cap=data.halls[h][1]
  ensure(whole(tS,600,1440-data.films[f][1])&&whole(pS,1,999),'放映须在 10:00 至 24:00 内且票价合法')
  let sold=old?old[6]:-1
  if(qS!==undefined&&qS!==''){
   ensure(whole(qS,0,cap),'售票数须为不超过 '+cap+' 的整数')
   sold=+qS
  }
  const draft=structuredClone(data)
  const s=[id||draft.next,f,h,date,t,+pS,sold]
  if(old){
   const i=draft.shows.findIndex(x=>x[0]===id)
   draft.shows[i]=s
  }else draft.shows.push(s)
  validateAll(draft)
  if(!old)draft.next++
  data.shows=draft.shows;data.next=draft.next
 }else if(op==='film-save'||op==='hall-save'){
  const [idS,nameEnc,aS,bS]=args,id=+idS,name=decodeURIComponent(nameEnc||'').trim()
  const draft=structuredClone(data)
  ensure(name&&name.length<=30,'名称不能为空且不超过 30 个字')
  if(op==='film-save'){
   const dur=+aS,demand=+bS
   ensure(whole(aS,1,840)&&whole(bS,1,1000),'片长为 1 至 840 分钟，基准需求为 1 至 1000 人')
   const fid=id||nextId(draft.films)
   const ref=args[4]??draft.films[fid]?.[3]??45
   ensure(whole(ref,1,999),'基础票价须为 1 至 999 元的整数')
   draft.films[fid]=[name,dur,demand,+ref]
  }else{
   const cap=+aS
   ensure(whole(aS,1,400),'容量为 1 至 400 座')
   const hid=id||nextId(draft.halls)
   draft.halls[hid]=[name,cap]
  }
  validateAll(draft)
  if(op==='film-save')data.films=draft.films;else data.halls=draft.halls
 }else if(op==='film-delete'||op==='hall-delete'){
  const id=+args[0],key=op==='film-delete'?'films':'halls',field=op==='film-delete'?1:2
  ensure(data[key][id],'记录不存在')
  ensure(!data.shows.some(s=>s[field]===id),'已被场次引用，请先调整或删除相关场次')
  delete data[key][id]
 }else{
  throw Error('未知操作')
 }
 data.rev++;localStorage.setItem(storageKey,JSON.stringify(data));return data
}
function resetDemo(){
 if(confirm('恢复示例数据？仅清除本浏览器中此体验版的改动。')){
  localStorage.removeItem(storageKey);location.reload()
 }
}
