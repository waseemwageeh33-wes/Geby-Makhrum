import * as C from './core.js';
const $=q=>document.querySelector(q),app=$('#app');
const h=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let S,key,salt,rev,view='home',edit,later,idle,fails=0,picking,F={},R={p:'month'};
const db=new Promise((ok,no)=>{const r=indexedDB.open('geby',1);r.onupgradeneeded=()=>r.result.createObjectStore('v');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const read=async()=>{const d=await db;return new Promise((ok,no)=>{const r=d.transaction('v').objectStore('v').get('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})};
/* atomic compare-and-set: a stale tab can never overwrite or double-add */
async function save(next=S){
  const box=await C.seal(next,key,salt),d=await db;
  await new Promise((ok,no)=>{const t=d.transaction('v','readwrite'),o=t.objectStore('v'),g=o.get('s');
    g.onsuccess=()=>{if((g.result?.rev||0)!==(rev||0))return t.abort();o.put({...box,rev:(rev||0)+1},'s')};
    t.oncomplete=ok;t.onabort=t.onerror=()=>no(new Error('الحفظ فشل. اقفل التطبيق وافتحه تاني'))});
  rev=(rev||0)+1;S=next;
}
const change=async fn=>{const n=structuredClone(S);fn(n);await save(n)};
const fmt=n=>h((n/100).toLocaleString('ar-EG',{maximumFractionDigits:2})+' '+(S.cur||'ج.م'));
const cat=id=>id==='salary'?{name:'المرتب',icon:'💰',color:'#4ade80'}:S.cats.find(c=>c.id===id)||{name:'أخرى',icon:'📦',color:'#999999'};
const field=(l,n,a='')=>`<label>${l}<input name="${n}" ${a}></label>`;
const pinA='type="password" inputmode="numeric" pattern="\\d{6}" maxlength="6" required autocomplete="off"';
const toast=m=>{$('#toast').textContent=m;setTimeout(()=>$('#toast').textContent='',3500)};
async function lock(){S=key=edit=null;F={};R={p:'month'};later=false;view='home';clearTimeout(idle);gate()}
async function gate(){
  const has=await read();
  app.innerHTML=`<main class="gate"><img src="icons/icon-192.png" alt="محفظة جيبي مخروم" width="120"><h1>جيبي مخروم</h1><p>فلوسييي فيين؟!</p>
  <form data-f="${has?'unlock':'setup'}">${has?field('الرقم السري','pin',pinA)+'<button>افتح</button>':
   field('رصيدك دلوقتي','opening','inputmode="decimal" required')+field('المرتب الشهري','salary','inputmode="decimal" required')+field('يوم القبض','day','type="number" min="1" max="31" value="1" required')+field('العملة','cur','value="ج.م" required')
   +'<label class="row"><input type="checkbox" name="got"> قبضت مرتب الشهر ده وداخل في الرصيد</label>'+field('رقم سري (6 أرقام)','pin',pinA)+field('أكد الرقم السري','pin2',pinA)
   +'<p>لو نسيت الرقم السري مفيش استرجاع، فاعمل نسخة احتياطية.</p><button>ابدأ</button>'}</form>
  ${has?'':'<label>عندك نسخة احتياطية؟<input type="file" id="file"></label><p>اعمل الإعداد الأول وبعدين استرجعها من الإعدادات.</p>'}</main>`;
}
function seed(){
  const e=['أكل وشرب🍔','مواصلات🚌','مشتريات🛒','ترفيه وخروجات🎮','موبايل وإنترنت📱','صحة وأدوية💊','تعليم📚','اشتراكات🔁','مساعدة وأهل🤝','مصاريف شخصية🧴','أخرى📦'],i=['شغل إضافي💼','فريلانس💻','هدايا🎁','استرداد↩','دخل آخر➕'];
  const col=['#f59e0b','#38bdf8','#f472b6','#a78bfa','#22d3ee','#f87171','#818cf8','#fb923c','#34d399','#facc15','#94a3b8'];
  return [...e.map(x=>['expense',x]),...i.map(x=>['income',x])].map(([type,x],n)=>{const ch=[...x],icon=ch.pop();return{id:'c'+n,type,name:ch.join(''),icon,color:col[n%11]}});
}
function range(){
  const n=new Date(),y=n.getFullYear(),m=n.getMonth(),d=n.getDate();
  if(R.p==='day')return[C.day(n),C.day(n)];
  if(R.p==='week')return[C.day(new Date(y,m,d-(n.getDay()+1)%7)),C.day(n)];
  if(R.p==='custom')return[R.from||C.day(n),R.to||C.day(n)];
  return[C.day(new Date(y,m,1)),C.day(new Date(y,m+1,0))];
}
const bars=rows=>{const max=Math.max(1,...rows.map(r=>r[1]));return rows.map(([l,v,c])=>`<div class="bar"><span>${h(l)}</span><i><b style="width:${v/max*100}%;background:${c||'#fbbf24'}"></b></i><em>${fmt(v)}</em></div>`).join('')||'<p>لسه مفيش مصاريف. جيبك مرتاح.</p>'};
const item=t=>{const c=cat(t.cat),d=new Date(t.ts);return`<button class="item" data-a="edit" data-id="${t.id}"><span>${h(c.icon)} ${h(c.name)}<small>${d.toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'})} ${h(t.note)}</small></span><b class="${t.type}">${t.type==='income'?'+':'-'}${fmt(t.amount)}</b></button>`};
const sorted=a=>[...a].sort((a,b)=>b.ts-a.ts);
const opts=(list,sel)=>list.map(c=>`<option value="${c.id}" ${c.id===sel?'selected':''}>${h(c.icon+' '+c.name)}</option>`).join('');
const stat=(l,v,c='')=>`<div class="card"><small>${l}</small><strong class="${c}">${fmt(v)}</strong></div>`;
function stats(){
  const [a,b]=range(),r=C.totals(S.tx,a,b),n=new Date(),prev=C.totals(S.tx,C.day(new Date(n.getFullYear(),n.getMonth()-1,1)),C.day(new Date(n.getFullYear(),n.getMonth(),0)));
  const cats=Object.entries(r.cats).sort((x,y)=>y[1]-x[1]);let at=0;
  const pie=cats.map(([id,v])=>`${cat(id).color} ${at}% ${at+=v/r.expense*100}%`).join();
  const months={};S.tx.forEach(t=>{if(t.type==='expense'){const k=C.ym(new Date(t.ts));months[k]=(months[k]||0)+t.amount}});
  const weeks={};Object.entries(r.days).forEach(([d,v])=>{const k='أسبوع '+Math.ceil(+d.slice(8)/7)+' - '+d.slice(5,7);weeks[k]=(weeks[k]||0)+v});
  return`<select data-c="p" aria-label="الفترة">${[['day','النهارده'],['week','الأسبوع'],['month','الشهر'],['custom','فترة محددة']].map(([v,l])=>`<option value="${v}" ${R.p===v?'selected':''}>${l}</option>`)}</select>
  ${R.p==='custom'?`<input type="date" data-c="from" value="${a}" aria-label="من"><input type="date" data-c="to" value="${b}" aria-label="إلى">`:''}
  <div class="grid">${stat('المصاريف',r.expense,'expense')}${stat('الدخل',r.income,'income')}${stat('المرتب المقبوض',r.salary)}${stat('دخل إضافي',r.extra)}${stat('صافي التوفير',r.net,r.net<0?'expense':'income')}</div>
  <h2>الدخل مقابل المصاريف</h2>${bars([['دخل',r.income,'#4ade80'],['مصاريف',r.expense,'#f87171']])}
  <h2>التوزيع حسب الفئة</h2>${pie?`<div class="pie" style="background:conic-gradient(${pie})"></div>`:''}${bars(cats.map(([id,v])=>[cat(id).name,v,cat(id).color]))}
  ${view==='home'?'':`<h2>المصاريف اليومية</h2>${bars(Object.entries(r.days).sort())}<h2>أسابيع الفترة</h2>${bars(Object.entries(weeks).sort())}<h2>شهور</h2>${bars(Object.entries(months).sort().slice(-6))}<p>مصاريف الشهر اللي فات: ${fmt(prev.expense)}، وصافيه: ${fmt(prev.net)}</p>`}`;
}
const V={
home(){const due=C.pending(S,new Date()),now=C.ym(new Date()),w=R;R={p:'week'};const [a,b]=range(),wk=C.totals(S.tx,a,b);R=w;
  return`<div class="hero"><img src="icons/icon-192.png" alt="" width="72"><div><small>رصيدك الحالي</small><strong>${fmt(C.balance(S))}</strong></div></div>
  ${due.length&&!later?`<div class="card ask"><h2>قبضت يا باشا؟ 💰</h2><p>مرتب ${due[0]}: ${fmt(S.salary)}</p><button data-a="got" data-id="${due[0]}">آه، قبضت</button><button class="alt" data-a="later">لسه مقبضتش</button></div>`:''}
  <p>المرتب الثابت: ${fmt(S.salary)} (${due.length?'مستني القبض':S.tx.some(t=>t.period===now)||S.skip.includes(now)?'اتقبض':'ميعاده لسه'})<br>مصاريف الأسبوع: ${fmt(wk.expense)}</p>
  ${stats()}<h2>آخر العمليات</h2>${sorted(S.tx).slice(0,5).map(item).join('')||'<p>مفيش عمليات لسه.</p>'}`},
add(){const t=S.tx.find(x=>x.id===edit),type=F.type||t?.type||'expense';
  return`<h2>${t?'تعديل العملية':'عملية جديدة'}</h2><form data-f="tx">
  <select name="type" data-c="type" aria-label="النوع" ${t?.period?'disabled':''}><option value="expense">مصروف</option><option value="income" ${type==='income'?'selected':''}>دخل</option></select>
  ${field('المبلغ','amount',`inputmode="decimal" required value="${t?t.amount/100:''}"`)}
  ${t?.period?'<p>ده سجل مرتب '+t.period+'</p>':`<label>الفئة<select name="cat">${opts(S.cats.filter(c=>c.type===type),t?.cat)}</select></label>`}
  ${field('ملاحظة (اختياري)','note',`value="${h(t?.note||'')}"`)}<button>احفظ</button></form>
  ${t?`<p>اتسجلت: ${new Date(t.created).toLocaleString('ar-EG')}<br>آخر تعديل: ${new Date(t.modified).toLocaleString('ar-EG')}</p><button class="danger" data-a="del">احذف العملية</button>`:''}`},
list(){const q=F.q||'';const l=sorted(S.tx).filter(t=>(!F.t||t.type===F.t)&&(!F.c||t.cat===F.c)&&(!F.a||C.day(new Date(t.ts))>=F.a)&&(!F.b||C.day(new Date(t.ts))<=F.b)&&(t.note+cat(t.cat).name+t.amount/100).includes(q));
  if(F.o)l.reverse();
  return`<h2>العمليات</h2><input data-c="q" value="${h(q)}" placeholder="بحث" aria-label="بحث">
  <select data-c="t" aria-label="النوع"><option value="">كل الأنواع</option><option value="expense" ${F.t==='expense'?'selected':''}>مصروف</option><option value="income" ${F.t==='income'?'selected':''}>دخل</option></select>
  <select data-c="c" aria-label="الفئة"><option value="">كل الفئات</option>${opts([{id:'salary',...cat('salary')},...S.cats],F.c)}</select>
  <input type="date" data-c="a" value="${F.a||''}" aria-label="من"><input type="date" data-c="b" value="${F.b||''}" aria-label="إلى">
  <select data-c="o" aria-label="الترتيب"><option value="">الأحدث</option><option value="1" ${F.o?'selected':''}>الأقدم</option></select>${l.map(item).join('')||'<p>مفيش نتايج.</p>'}`},
cats(){return`<h2>الفئات</h2>${[...S.cats,{id:'',name:'',icon:'⭐',color:'#fbbf24',type:'expense'}].map(c=>`<form data-f="cat" data-id="${c.id}" class="cat"><input name="icon" value="${h(c.icon)}" maxlength="4" aria-label="أيقونة" required><input name="name" value="${h(c.name)}" placeholder="فئة جديدة" required><input type="color" name="color" value="${c.color}" aria-label="لون">
  ${c.id?`<button>حفظ</button><button type="button" class="danger" data-a="rmcat" data-id="${c.id}">حذف</button>`:'<select name="type" aria-label="النوع"><option value="expense">مصروف</option><option value="income">دخل</option></select><button>ضيف</button>'}</form>`).join('')}`},
reports(){return'<h2>التقارير</h2>'+stats()},
set(){return`<h2>الإعدادات</h2><form data-f="set">${field('المرتب','salary',`value="${S.salary/100}" required`)}${field('يوم القبض','day',`type="number" min="1" max="31" value="${S.salaryDay}" required`)}${field('الرصيد الافتتاحي','opening',`value="${S.opening/100}" required`)}${field('العملة','cur',`value="${h(S.cur)}" required`)}${field('القفل بعد (دقايق)','lock',`type="number" min="1" max="60" value="${S.lockMin}" required`)}<button>احفظ</button></form>
  ${S.log.map(l=>`<p>تعديل رصيد ${new Date(l.ts).toLocaleDateString('ar-EG')}: ${fmt(l.from)} ← ${fmt(l.to)}</p>`).join('')}
  <h2>سجل المرتبات</h2>${sorted(S.tx.filter(t=>t.period)).map(item).join('')||'<p>لسه.</p>'}
  <h2>تغيير الرقم السري</h2><form data-f="pin">${field('الحالي','old',pinA)}${field('الجديد','pin',pinA)}${field('تأكيد','pin2',pinA)}<button>غيّر</button></form>
  <h2>النسخ الاحتياطي</h2><form data-f="export">${field('كلمة سر للنسخة (10 حروف على الأقل)','pass','type="password" minlength="10" required')}<button>صدّر نسخة</button></form>
  <label>استرجاع: اختار ملف .gmbackup<input type="file" id="file"></label>
  <button data-a="lock">اقفل التطبيق</button><p>جيبي مخروم V1.0. بياناتك على جهازك بس.</p>`}
};
function render(){
  if(!S)return;
  app.innerHTML=`<header>جيبي مخروم<button data-a="lock">🔒</button></header><nav>${[['home','🏠','الرئيسية'],['add','➕','إضافة'],['list','🧾','العمليات'],['cats','🏷','الفئات'],['reports','📊','التقارير'],['set','⚙','الإعدادات']].map(([v,i,l])=>`<button data-a="nav" data-id="${v}" ${view===v?'aria-current="page"':''}>${i}<span>${l}</span></button>`).join('')}</nav><main>${V[view]()}</main>`;
}
function arm(){clearTimeout(idle);if(S)idle=setTimeout(lock,S.lockMin*60000)}
const forms={
async setup(d){if(d.pin!==d.pin2)throw new Error('الرقمين مش زي بعض');const n=new Date();
  const s={opening:C.money(d.opening),salary:C.money(d.salary),salaryDay:+d.day,cur:d.cur,start:C.ym(n),skip:d.got?[C.ym(n)]:[],lockMin:2,log:[],cats:seed(),tx:[]};
  salt=C.rand(16);key=await C.derive(d.pin,salt);rev=0;await save(s);navigator.storage?.persist?.()},
async unlock(d){const box=await read();await new Promise(r=>setTimeout(r,Math.min(fails*1000,15000)));
  try{salt=C.saltOf(box);key=await C.derive(d.pin,salt);S=await C.open(box,key);rev=box.rev;fails=0}catch{fails++;key=null;throw new Error('الرقم السري غلط')}},
async tx(d){const n=Date.now(),amount=C.money(d.amount);if(!amount)throw new Error('المبلغ لازم يكون أكبر من صفر');
  await change(s=>{const t=s.tx.find(x=>x.id===edit),v={amount,note:d.note,modified:n};if(!t?.period){v.type=d.type;v.cat=d.cat}
    t?Object.assign(t,v):s.tx.push({id:crypto.randomUUID(),ts:n,created:n,...v})});edit=null;F={};view='home';toast('اتسجل')},
async set(d){const o=C.money(d.opening);await change(s=>{if(o!==s.opening)s.log.push({ts:Date.now(),from:s.opening,to:o});Object.assign(s,{opening:o,salary:C.money(d.salary),salaryDay:+d.day,cur:d.cur,lockMin:+d.lock})});toast('اتحفظ')},
async pin(d){const box=await read();await C.open(box,await C.derive(d.old,salt)).catch(()=>{throw new Error('الرقم الحالي غلط')});
  if(d.pin!==d.pin2)throw new Error('الرقمين مش زي بعض');const ns=C.rand(16),nk=await C.derive(d.pin,ns);[salt,key]=[ns,nk];await save();toast('الرقم السري اتغير')},
async export(d){const s=C.rand(16),box=await C.seal(S,await C.derive(d.pass,s),s),a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(box)]));a.download='geby-'+C.day(new Date())+'.gmbackup';a.click();toast('النسخة نزلت. احفظها في مكان أمان')},
async cat(d,id){await change(s=>{const c=s.cats.find(x=>x.id===id);c?Object.assign(c,d):s.cats.push({id:crypto.randomUUID(),...d})})}
};
app.onsubmit=async e=>{e.preventDefault();const f=e.target,b=e.submitter;if(b)b.disabled=true;
  try{await forms[f.dataset.f](Object.fromEntries(new FormData(f)),f.dataset.id);render();arm()}catch(x){toast(x.message)}finally{if(b)b.disabled=false}};
app.onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;const{a,id}=b.dataset;
  try{
  if(a==='lock')return lock();
  if(a==='nav'){view=id;edit=null;F={}}
  if(a==='edit'){edit=id;view='add';F={}}
  if(a==='later')later=true;
  if(a==='got'){await change(s=>C.confirmSalary(s,id,new Date()));toast('المرتب نزل.. ربنا يستر على الباقي!')}
  if(a==='del'){if(!confirm('تمسح العملية دي؟'))return;await change(s=>s.tx=s.tx.filter(t=>t.id!==edit));edit=null;view='list'}
  if(a==='rmcat'){const c=cat(id),other=S.cats.find(x=>x.type===c.type&&x.id!==id);if(!other)return toast('لازم تفضل فئة واحدة');
    if(!confirm(S.tx.some(t=>t.cat===id)?'العمليات هتتنقل لفئة "'+other.name+'". تكمل؟':'تمسح الفئة؟'))return;
    await change(s=>{s.tx.forEach(t=>{if(t.cat===id)t.cat=other.id});s.cats=s.cats.filter(x=>x.id!==id)})}
  render()}catch(x){toast(x.message)}};
app.onchange=async e=>{const t=e.target,k=t.dataset.c;
  if(t.id==='file'&&S){const f=t.files[0];picking=false;if(!f)return;
    try{const box=JSON.parse(await f.text());if(box.app!=='geby'||box.v!==1)throw 0;const pass=prompt('كلمة سر النسخة');if(!pass)return;
      const s=await C.open(box,await C.derive(pass,C.saltOf(box)));if(!C.valid(s))throw 0;
      if(confirm(`النسخة فيها ${s.tx.length} عملية و${s.cats.length} فئة. تستبدل كل البيانات الحالية؟`)){await save(s);render();toast('البيانات رجعت')}}
    catch{toast('الملف تالف أو كلمة السر غلط. مفيش حاجة اتغيرت')}return}
  if(!k)return;
  if(['p','from','to'].includes(k))R[k]=t.value;else F[k]=t.value;
  if(S)render()};
addEventListener('click',e=>{if(e.target.id==='file')picking=true;else if(S)picking=false;arm()},true);
addEventListener('keydown',arm);addEventListener('touchstart',arm);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&S&&!picking)lock()});
navigator.serviceWorker?.register('sw.js');
gate();
