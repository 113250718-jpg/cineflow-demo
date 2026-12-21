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
function generate(src,date,price,mode){
 const data=structuredClone(src),added=[]
 let income=0,viewers=0,seats=0,minutes=0
 for(const key in data.films){
  const prev=data.shows.filter(s=>s[1]==key&&s[3]<date&&s[6]>=0)
  if(prev.length>=2)data.films[key][2]=Math.floor((data.films[key][2]+Math.floor(sum(prev,s=>s[6])/prev.length))/2)
 }
 for(let t=600;t<1440;t+=15)for(const h in data.halls){
  let best,top=-Infinity,crowd
  const cap=data.halls[h][1]
  for(const f in data.films){
   const [,dur,demand]=data.films[f],s=[data.next,+f,+h,date,t,price,-1]
   if(t+dur>1440||collision(data,s))continue
   const played=data.shows.filter(b=>b[3]===date&&b[1]==f).length
   const n=Math.min(cap,Math.floor(demand*(t>=1080&&t<1260?6:4)/(4+played)))
   const score=[n*price/(dur+15),-played+n*price/1e6,dur][mode]
   if(score>top){best=s;top=score;crowd=n}
  }
  if(!best)continue
  data.next++;data.shows.push(best);added.push(best)
  viewers+=crowd;income+=crowd*price;minutes+=data.films[best[1]][1];seats+=cap
 }
 return {income,viewers,seats,minutes,added}
}
window.demoAPI=body=>{
 const data=JSON.parse(localStorage.getItem(storageKey))||seed()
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
  ensure(validDay(date)&&whole(price,1,999),'请检查日期和票价')
  if(op==='preview')return [0,1,2].map(i=>generate(data,date,+price,i))
  ensure(whole(mode,0,2),'请选择方案')
  const plan=generate(data,date,+price,+mode)
  ensure(plan.added.length,'无可用时间')
  data.shows.push(...plan.added);data.next+=plan.added.length
 }else if(op==='record')register(get(args[0]),args[1])
 else if(op==='import'){
  const [head,...rows]=body.slice(body.indexOf('\n')+1).trim().split(/\r?\n/)
  ensure(head==='id,date,sold'&&rows.length,'请使用 id,date,sold 表头并填写记录')
  for(const line of rows){
   const fields=line.split(','),[id,date,n]=fields,s=get(id)
   ensure(fields.length===3&&s&&s[3]===date&&s[6]<0,'编号或日期错误，或存在重复登记。整批取消。')
   register(s,n)
  }
 }else{
  const [id,f,h,date,t,p]=args,old=get(id)
  ensure(id==='0'||old?.[6]===-1,'已登记场次无法修改')
  if(op==='delete')data.shows=data.shows.filter(s=>s!==old)
  else{
   ensure(op==='edit'&&data.films[f]&&data.halls[h]&&validDay(date)&&whole(p,1,999),'请检查输入信息')
   ensure(whole(t,600,1440-data.films[f][1]),'放映须在 10:00 至 24:00 内')
   const s=[+id||data.next++,+f,+h,date,+t,+p,-1],other=collision(data,s)
   ensure(!other,'场次冲突 S'+other?.[0]+'，请留出 15 分钟清场')
   if(old)data.shows[data.shows.indexOf(old)]=s
   else data.shows.push(s)
  }
 }
 data.rev++;localStorage.setItem(storageKey,JSON.stringify(data));return data
}
function resetDemo(){
 if(confirm('恢复示例数据？仅清除本浏览器中此体验版的改动。')){
  localStorage.removeItem(storageKey);location.reload()
 }
}
