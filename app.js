const $=s=>document.querySelector(s), view=$('#view'),day=$('#day'),dlg=$('dialog'),form=$('#form')
let db,page=0,plans=null,selected=0,price=0,timer,keyword='',pendingOnly=false
const names=['经营概览','场次管理','智能排片','营业日报','基础资料']
const paths=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M7 14h3m4 0h3','M14 2L4 14h7l-1 8 10-13h-7z','M3 3v18h18M8 16v-5m5 5V5m5 11V8','M3 4h18v16H3zM8 4v16M16 4v16M3 9h5m8 0h5M3 15h5m8 0h5']
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=n=>'¥'+n.toLocaleString('en-US'),pct=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—'
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
const film=s=>db.films[s[1]],hall=s=>db.halls[s[2]],end=s=>s[4]+film(s)[1]
const title=s=>esc(film(s)[0]),hallName=s=>esc(hall(s)[0])
const sum=(a,f)=>a.reduce((t,s)=>t+f(s),0)
function stats(a){
 const done=a.filter(s=>s[6]>=0)
 return {done,sold:sum(done,s=>s[6]),cap:sum(done,s=>hall(s)[1]),box:sum(done,s=>s[6]*s[5]),minutes:sum(a,s=>film(s)[1])}
}
function notice(msg){
 if(dlg.open){$('#error').textContent=msg;return}
 $('#toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3500)
}
async function api(body){
 if(window.demoAPI)return window.demoAPI(body)
 const r=await fetch('/api',{method:'POST',body}),txt=await r.text()
 if(!r.ok)throw Error(txt)
 return JSON.parse(txt)
}
async function save(op,args){
 const result=await api(op+' '+db.rev+' '+args)
 db=result;plans=null;dlg.close();render();notice('已保存到本地')
}
function go(n){clearTimeout(timer);$('#toast').textContent='';page=n;keyword='';pendingOnly=false;plans=null;render();window.scrollTo(0,0)}
function shift(n){
 const d=new Date(day.value+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n)
 day.value=d.toISOString().slice(0,10);plans=null;render()
}
$('#prev').onclick=()=>shift(-1);$('#next').onclick=()=>shift(1)
day.onchange=()=>{if(day.value.length===10){plans=null;render()}}
$('#add').onclick=()=>edit(0)
function table(head,body){
 return `<div class="scroll"><table><thead><tr>${head.split('|').map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${body||'<tr><td colspan="10" class="empty">暂无记录</td></tr>'}</tbody></table></div>`
}
function timeline(a,preview=false){
 const ticks=Array.from({length:8},(_,i)=>`<span style="left:${100*i/7}%">${10+i*2}:00</span>`).join('')
 const colors=palette
 return `<section><div class="row"><h3>${preview?'排片预览':'影厅时间轴'}</h3>${preview?'<small>虚线为新增场次</small>':'<button class="link" onclick="go(1)">场次管理 →</button>'}</div><div class="scroll"><div class="chart"><div class="line"><div class="name"></div><div class="ticks">${ticks}</div></div>
 ${Object.entries(db.halls).map(([id,h])=>`<div class="line"><div class="name">${esc(h[0])}<br><small>${h[1]} 座</small></div><div class="rail">
 ${a.filter(s=>s[2]==id).map(s=>`<button class="block ${s.new?'pending':''}" style="left:${(s[4]-600)/8.4}%;width:${film(s)[1]/8.4}%;--accent:${colors[(s[1]-1)%colors.length]}" title="${title(s)} ${clock(s[4])}–${clock(end(s))}" onclick="detail(${s[0]})">${title(s)}<small>${clock(s[4])} – ${clock(end(s))}</small></button>`).join('')}</div></div>`).join('')}</div></div></section>`
}
const palette=['#719aff','#ffb561','#44d8b1','#b490ff','#f690af']
const glyphs=[
'M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4ZM15 7v3m0 2v2m0 2v3',
'M16 21H2v-3a7 5 0 0 1 14 0zM13 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0M17 4a4 4 0 0 1 0 7m1 3q5 1 4 7h-3',
'M5 12V6q0-3 3-3h8q3 0 3 3v6M5 20v2m14-2v2M2 17v-5a2 2 0 0 1 4 0v3h12v-3a2 2 0 0 1 4 0v5q0 3-3 3H5q-3 0-3-3',
'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5']
function overview(a){
 const x=stats(a),n=a.length-x.done.length
 const metric=(i,label,value,hint)=>`<div class="metric"><svg viewBox="0 0 24 24" width="29" height="29" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" fill="none"><path d="${glyphs[i]}"/></svg><div><span>${label}</span><strong>${value}</strong><small>${hint}</small></div></div>`
 return `<div class="metrics">${metric(0,'当日票房',x.done.length?money(x.box):'—','已登记 '+x.done.length+' / '+a.length+' 场')}
 ${metric(1,'售票数量',x.done.length?x.sold+'<em>张</em>':'—','已登记容量 '+x.cap+' 座')}
 ${metric(2,'上座率',pct(x.sold,x.cap),'按可售座位加权')}
 ${metric(3,'影厅利用率',pct(x.minutes,840*Object.keys(db.halls).length),'计划放映 '+x.minutes+' 分钟')}</div>
 <div class="split"><section><h3>近七日票房走势</h3>${trend()}</section><section><h3>影片票房占比</h3>${donut(x)}</section></div>
 ${!a.length?'<div class="prompt">当日尚未排片<button class="link" onclick="go(2)">生成排片方案 →</button></div>':n?`<div class="prompt">还有 ${n} 场待登记，票房仅含已登记数据<button class="link" onclick="go(1);pendingOnly=true;render()">登记营业结果 →</button></div>`:''}
 ${timeline(a)}${analysisPanel(a,x)}`
}
function trend(){
 const days=Array.from({length:7},(_,i)=>{
  const d=new Date(day.value+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+i-6)
  const key=d.toISOString().slice(0,10),v=stats(db.shows.filter(s=>s[3]===key))
  return {key,value:v.done.length?v.box:null}
 })
 const max=Math.max(4,...days.map(d=>d.value)),step=Math.ceil(max/4/100)*100
 const grid=Array.from({length:5},(_,i)=>`<path d="M68 ${180-i*38}H608" stroke="var(--line)"/><text x="58" y="${184-i*38}" text-anchor="end">${money(step*i)}</text>`).join('')
 let lines='',dots='',last
 days.forEach(({key,value},i)=>{
  const x=68+i*90,y=180-38*value/step
  if(last && value!==null)lines+=`<path d="M${last.x} ${last.y}L${x} ${y}V180H${last.x}Z" fill="url(#fade)"/><path d="M${last.x} ${last.y}L${x} ${y}" stroke="#7598ff" stroke-width="3"/>`
  last=value===null?null:{x,y}
  dots+=`<g class="point" onclick="day.value='${key}';render()"><title>${key} · ${last?money(value):'暂无营业数据'}</title><rect x="${x-36}" width="72" height="214" fill="transparent"/><text x="${x}" y="207">${key.slice(5).replace('-','/')}</text>${last?`<circle cx="${x}" cy="${y}" r="5" stroke="#6591ff" stroke-width="3" fill="white"/><text class="amount" x="${x}" y="${y-14}">${money(value)}</text>`:`<text x="${x}" y="164">—</text>`}</g>`
 })
 return `<div class="scroll"><svg class="trend" viewBox="0 0 648 220"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#537ffa" stop-opacity=".55"/><stop offset="1" stop-color="#537ffa" stop-opacity=".03"/></linearGradient></defs>${grid}${lines}${dots}</svg></div>`
}
function donut(x){
 if(!x.box)return '<p class="empty">当日暂无票房收入</p>'
 const rank=Object.keys(db.films).map(id=>[id,stats(x.done.filter(s=>s[1]==id)).box]).filter(v=>v[1]).sort((a,b)=>b[1]-a[1])
 let pos=0
 const stops=rank.map(([id,n])=>{const start=pos;pos+=n*100/x.box;return palette[(id-1)%5]+' '+start+'% '+pos+'%'}).join(',')
 return `<div class="donut"><div class="ring" style="background:conic-gradient(${stops})"><div><b>${money(x.box)}</b><small>当日票房</small></div></div><div class="legend">${rank.map(([id,n])=>`<button title="查看场次 · ${money(n)}" onclick="go(1);keyword=db.films[${id}][0];render()"><i style="background:${palette[(id-1)%5]}"></i><span>${esc(db.films[id][0])}</span><b>${pct(n,x.box)}</b></button>`).join('')}</div></div>`
}
function bar(name,label,ratio){return `<div class="rank"><div class="row"><span>${name}</span><b>${label}</b></div><div class="bar"><b style="width:${ratio||0}%"></b></div></div>`}
function analysisPanel(a,x){
 const rank=Object.keys(db.films).map(id=>[id,stats(x.done.filter(s=>s[1]==id))]).filter(([,v])=>v.done.length).sort((a,b)=>b[1].box-a[1].box)
 return `<div class="split"><section><h3>影片票房贡献</h3>${rank.map(([id,v])=>{
 const diff=x.box?v.box/x.box-v.done.length/x.done.length:0
 const rec=a.length!==x.done.length?'':diff>=.05&&v.sold/v.cap>x.sold/x.cap?' · 可试增场':diff<=-.05&&v.sold/v.cap<x.sold/x.cap?' · 可考虑减场':''
 return bar(esc(db.films[id][0]),money(v.box),100*v.box/x.box)+`<small>排片 ${pct(v.done.length,x.done.length)} · 票房 ${pct(v.box,x.box)}${rec}</small>`
 }).join('')||'<p class="empty">登记后显示票房排行</p>'}</section>
 <section><h3>分时段上座率</h3>${['黄金时段 18:00–21:00','其他时段'].map((name,i)=>{
 const v=stats(x.done.filter(s=>(s[4]>=1080&&s[4]<1260)===(i===0)))
 return bar(name,pct(v.sold,v.cap),100*v.sold/v.cap)
 }).join('')}<p class="note">按开场时间划分。仅统计已登记场次，全部登记后再给出调排建议。</p></section></div>`
}
function showList(a,preview=false){
 return table('场次|影片|影厅|放映时间|票价|售票 / 容量|操作',a.map(s=>{
 const id=s[0],ready=s[6]>=0
 return `<tr><td>S${id}</td><td>${title(s)}</td><td>${hallName(s)}</td><td>${clock(s[4])} – ${clock(end(s))}</td><td>${money(s[5])}</td><td><span class="tag ${ready?'':'wait'}">${s.new?'预计新增':ready?s[6]+' / '+hall(s)[1]:'待登记'}</span></td><td>${preview?`<button class="link" onclick="detail(${id})">明细</button>`:`<button class="link" onclick="record(${id})">${ready?'更正':'登记'}</button><button class="link" onclick="edit(${id})">编辑</button><button class="link danger" onclick="removeShow(${id})">删除</button>`}</td></tr>`
 }).join(''))
}
function search(){
 const a=today().filter(s=>(!pendingOnly||s[6]<0)&&('S'+s[0]+' '+film(s)[0]+' '+hall(s)[0]).toLowerCase().includes(keyword.toLowerCase()))
 $('#list').innerHTML=showList(a)
}
function manage(){
 return `<section><div class="row"><h3>放映场次</h3><div class="actions"><input value="${esc(keyword)}" placeholder="场次编号、影片或影厅" oninput="keyword=this.value;search()"><button onclick="pendingOnly=!pendingOnly;render()">${pendingOnly?'显示全部':'仅待登记'}</button><button class="primary" onclick="$('#csv').click()">导入 CSV</button></div></div><div id="list"></div><p class="note">已登记场次可更正售票数，也可编辑或删除（删除会同步移除该场票房）。导入可用整行格式 id,film,hall,date,time,price,sold（id 填 0 新增、填编号修改），也兼容 id,date,sold；文件可包含多个日期。</p></section>`
}
const strategy=['收益优先','均衡排片','长片优先']
function invalidatePlans(){
 plans=null
 $('#results').replaceChildren()
}
function quoteTable(p){
 return table('影片|影厅|开场|基础价|排片票价|预计观众|预计票房',p.added.map((s,i)=>{
  const list=p.options[i],q=list.find(x=>x.ticket===s[5])
  const amount=price?money(s[5]):`<button class="link" onclick="changeTicket(${i})">${money(s[5])} · ${q===list[0]?'推荐':'手选'} ▾</button>`
  return `<tr><td>${title(s)}</td><td>${hallName(s)}</td><td>${clock(s[4])}</td><td>${money(film(s)[3])}</td><td>${amount}</td><td>${q.aud} / ${hall(s)[1]}</td><td>${money(q.revenue)}</td></tr>`
 }).join(''))
}
function changeTicket(i){
 const p=plans[selected],s=p.added[i],list=p.options[i]
 modal('选择票价',info(s)+list.map((q,j)=>`<button style="display:block;width:100%;margin:6px 0" type="button" class="${q.ticket===s[5]?'primary':''}" onclick="chooseTicket(${i},${j})">${money(q.ticket)} · ${q.aud} 人 · ${money(q.revenue)} ${j?'':'推荐'}</button>`).join(''))
}
function chooseTicket(i,j){
 const p=plans[selected],s=p.added[i],list=p.options[i]
 const prev=list.find(q=>q.ticket===s[5]),next=list[j]
 p.income+=next.revenue-prev.revenue
 p.viewers+=next.aud-prev.aud
 s[5]=next.ticket
 dlg.close()
 render()
}
function planner(a){
 const p=plans?.[selected]
 return `<section><div class="row"><h3>比较排片方案</h3><div class="actions"><select aria-label="定价模式" onchange="price=this.value==='auto'?0:45;plans=null;render()"><option value="auto">自动分时定价</option><option value="flat" ${price?'selected':''}>统一票价</option></select>${price?'<input aria-label="统一票价（元）" required type="number" min="1" max="999" id="price" value="'+price+'" oninput="invalidatePlans()">':''}<button class="primary" onclick="compare().catch(e=>notice(e.message))">生成方案</button></div></div><p class="note">${price?'新增场次使用同一票价，预测人数随票价调整。':'按影片基础价的 80% 至 120% 比较预计票房，点击推荐价可换档。'}已有场次不变，预估仅含新增场次。</p><details class="note"><summary style="cursor:pointer">定价与需求模型</summary><p>在基础资料中设置影片基础价。按开场时间估算需求，10–12 时 ×0.7，12–18 时 ×1，18–21 时 ×1.5，21 时后 ×0.8。历史售票越近权重越大，同片加场会分散需求。</p><p>票价每高于基础价 10%，预计人数减少基准时段需求的 12%，降价反向计算，人数受影厅容量限制。参数为教学模拟。场间预留 15 分钟。</p></details></section>
 <div id="results" style="display:grid;gap:18px;min-width:0">${!plans?timeline(a):!p.added.length?'<section>没有可用档期，请尝试其他日期。</section>':`<div class="choices">${plans.map((v,i)=>`<button class="choice ${i===selected?'active':''}" onclick="selected=${i};render()"><b>${strategy[i]}</b><strong>${money(v.income)}</strong><span>预计票房 · 新增 ${v.added.length} 场</span><small>预计上座率 ${pct(v.viewers,v.seats)} · ${v.minutes} 分钟</small></button>`).join('')}</div>
 ${timeline(a.concat(p.added),true)}
 <section><div class="row"><h3>${strategy[selected]} · 待追加</h3><button class="primary" onclick="applyPlan()">确认追加 ${p.added.length} 场</button></div>${quoteTable(p)}</section>`}</div>`
}
async function compare(){
 const el=$('#price')
 if(el&&!el.reportValidity())return
 price=el?+el.value:0;const date=day.value,rev=db.rev
 const result=await api('preview '+rev+' '+date+' '+price)
 if(page!==2||date!==day.value||rev!==db.rev||price!==+(el?.value||0))return
 plans=result;plans.forEach(p=>p.added.forEach(s=>s.new=true));selected=0;render()
}
function applyPlan(){
 const args=[day.value,price,selected,plans[selected].added.map(s=>s[5]).join(',')].join(' ')
 modal('确认追加排片',`<p>${day.value} · ${strategy[selected]}，新增 ${plans[selected].added.length} 场，原场次不变。</p>`,()=>save('apply',args))
}
function reports(){
 const days=[...new Set(db.shows.map(s=>s[3]))].sort().reverse()
 return `<section><h3>历史营业日报</h3>${table('营业日|已登记 / 总场次|票房|售票|上座率|详情',days.map(d=>{
 const a=db.shows.filter(s=>s[3]===d),v=stats(a)
 return `<tr><td>${d}</td><td>${v.done.length} / ${a.length}</td><td>${v.done.length?money(v.box):'—'}</td><td>${v.done.length?v.sold:'—'}</td><td>${pct(v.sold,v.cap)}</td><td><button class="link" onclick="day.value='${d}';go(0)">查看概览 →</button></td></tr>`
 }).join(''))}</section>`
}
function catalog(){
 const filmRows=Object.entries(db.films).map(([id,v])=>`<tr><td>${id}</td><td>${esc(v[0])}</td><td>${v[1]}</td><td>${v[2]}</td><td>${money(v[3])}</td><td><button class="link" onclick="filmEdit(${id})">编辑</button><button class="link danger" onclick="filmDel(${id})">删除</button></td></tr>`).join('')
 const hallRows=Object.entries(db.halls).map(([id,v])=>`<tr><td>${id}</td><td>${esc(v[0])}</td><td>${v[1]}</td><td><button class="link" onclick="hallEdit(${id})">编辑</button><button class="link danger" onclick="hallDel(${id})">删除</button></td></tr>`).join('')
 return `<section><div class="row"><h3>影片资料</h3><div class="actions"><button class="primary" onclick="filmEdit(0)">＋ 新增影片</button></div></div>${table('编号|片名|片长（分钟）|基准需求（人）|基础票价|操作',filmRows)}</section>
 <section><div class="row"><h3>影厅资料</h3><div class="actions"><button class="primary" onclick="hallEdit(0)">＋ 新增影厅</button></div></div>${table('编号|影厅|容量（座）|操作',hallRows)}<p class="note">影片或影厅已被场次引用时不能删除，请先调整相关场次；调低容量或改变片长时会校验已有场次。</p></section>`
}
function filmEdit(id){
 const m=id?db.films[id]:['',120,35,45]
 modal(id?'编辑影片':'新增影片',`<label>片名<input name="title" required maxlength="30" value="${esc(m[0])}"></label><label>片长（分钟）<input name="minutes" type="number" min="1" max="840" required value="${m[1]}"></label><label>基准需求（人）<input name="demand" type="number" min="1" max="1000" required value="${m[2]}"></label><label>基础票价（元）<input name="ref" type="number" min="1" max="999" required value="${m[3]}"></label>`,async data=>{
  const v=Object.fromEntries(data)
  await save('film-save',[id,encodeURIComponent(v.title),v.minutes,v.demand,v.ref].join(' '))
 })
}
function hallEdit(id){
 const m=id?db.halls[id]:['',60]
 modal(id?'编辑影厅':'新增影厅',`<label>影厅名称<input name="name" required maxlength="30" value="${esc(m[0])}"></label><label>容量（座）<input name="capacity" type="number" min="1" max="400" required value="${m[1]}"></label>`,async data=>{
  const v=Object.fromEntries(data)
  await save('hall-save',[id,encodeURIComponent(v.name),v.capacity].join(' '))
 })
}
function filmDel(id){
 const m=db.films[id]
 modal('删除影片？',`<p>${esc(m[0])}（${m[1]} 分钟）</p><small>已被场次引用时将被拒绝，需先调整或删除相关场次。</small>`,()=>save('film-delete',id))
}
function hallDel(id){
 const m=db.halls[id]
 modal('删除影厅？',`<p>${esc(m[0])} · ${m[1]} 座</p><small>已被场次引用时将被拒绝，需先调整或删除相关场次。</small>`,()=>save('hall-delete',id))
}
function today(){return db.shows.filter(s=>s[3]===day.value).sort((a,b)=>a[4]-b[4])}
function render(){
 $('nav').innerHTML=names.map((n,i)=>`<button class="${page===i?'active':''}" onclick="go(${i})"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[i]}"/></svg>${n}</button>`).join('')
 $('h2').textContent=names[page]
 view.innerHTML=[overview,manage,planner,reports,catalog][page](today())
 if(page===1)search()
}
function modal(label,body,fn){
 form.innerHTML=`<h3>${label}</h3>${body}<p class="danger" id="error"></p><div class="actions"><button type="button" onclick="dlg.close()">${fn?'取消':'关闭'}</button>${fn?'<button class="primary" type="submit">确认</button>':''}</div>`
 form.onsubmit=async e=>{
 e.preventDefault();if(!fn)return
 const btn=form.querySelector('[type=submit]');btn.disabled=true
 try{await fn(new FormData(form))}catch(err){notice(err.message)}finally{btn.disabled=false}
 }
 dlg.showModal()
}
const byId=id=>db.shows.find(s=>s[0]===id)
function info(s){return `<p>S${s[0]} · ${title(s)} · ${hallName(s)}<br>${s[3]}　${clock(s[4])} – ${clock(end(s))}　${money(s[5])}</p>`}
function detail(id){
 const s=byId(id)||plans[selected].added.find(s=>s[0]===id)
 modal('场次明细',info(s)+`<p>${s.new?'尚未追加':s[6]<0?'待登记':'已售 '+s[6]+' 张'} · 影厅容量 ${hall(s)[1]} 座</p>`)
}
function edit(id){
 const s=byId(id)||[0,0,0,day.value,600,45]
 const opts=(obj,val)=>Object.entries(obj).map(([i,v])=>`<option value="${i}" ${i==val?'selected':''}>${esc(v[0])} · #${i}</option>`).join('')
 modal(id?'编辑场次 S'+id:'新增场次',`<label>影片<select required name="film">${opts(db.films,s[1])}</select></label><label>影厅<select required name="hall">${opts(db.halls,s[2])}</select></label><label>放映日期<input name="date" required type="date" value="${s[3]}"></label><label>开场时间<input name="time" type="time" required min="10:00" value="${clock(s[4])}"></label><label>票价（元）<input name="price" type="number" min="1" max="999" required value="${s[5]}"></label><label>售票数（留空为待登记，已登记可更正）<input name="sold" type="number" min="0" max="${db.halls[s[2]]?db.halls[s[2]][1]:40}" value="${s[6]>=0?s[6]:''}"></label>`,async data=>{
 const v=Object.fromEntries(data),[h,m]=v.time.split(':').map(Number)
 await save('edit',[id,v.film,v.hall,v.date,60*h+m,v.price,v.sold??''].join(' '))
 day.value=v.date;go(1)
 })
}
function removeShow(id){
 const s=byId(id)
 modal('确认删除该场次？',info(s)+(s[6]>=0?`<p class="danger">该场已登记 ${s[6]} 张，删除后对应票房与营业日报将一并移除，且不可恢复。</p>`:'<p class="note">该场尚未登记售票。</p>'),()=>save('delete',id))
}
function record(id){
 const s=byId(id)
 modal(s[6]>=0?'更正营业结果':'登记营业结果',info(s)+`<label>最终售票总数（最多 ${hall(s)[1]} 张）<input required type="number" name="qty" min="0" max="${hall(s)[1]}" value="${s[6]<0?'':s[6]}"></label><small>登记后仍可更正售票数，也可在场次列表编辑或删除。</small>`,data=>save('record',id+' '+data.get('qty')))
}
$('#csv').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 if(f.size>900000)return notice('文件过大')
 const text=await f.text()
 modal('确认导入营业记录',`<pre>${esc(text)}</pre><small>任一行编号、时间、容量或日期错误将整批取消；已登记场次只能更正售票数。</small>`,()=>save('import','\n'+text))
}
window.onunhandledrejection=e=>notice(e.reason.message)
api('state').then(data=>{
 db=data;day.value=db.initial||db.shows.map(s=>s[3]).sort()[0]||new Date().toISOString().slice(0,10);render()
}).catch(e=>view.textContent='读取失败，请检查本地程序。'+e.message)
