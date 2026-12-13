import * as C from './core.js';
const $=q=>document.querySelector(q),app=$('#app');
const h=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let S,key,salt,rev,view='home',edit,later,idle,fails=0,picking,F={},R={p:'month'},RS={},busy=false;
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
async function lock(){S=key=edit=null;F={};R={p:'month'};RS={};later=false;view='home';clearTimeout(idle);gate()}
async function gate(){
  const has=await read();
  app.innerHTML=`<main class="gate"><img src="icon-192.png" alt="محفظة جيبي مخروم" width="120">${has?'<div aria-label="مقفول" style="font-size:28px">🔒</div>':''}<h1>جيبي مخروم</h1><p>فلوسييي فيين؟!</p>
  <form data-f="${has?'unlock':'setup'}">${has?field('الرقم السري','pin',pinA)+'<button>افتح</button>':
   field('رصيدك دلوقتي','opening','inputmode="decimal" required')+field('المرتب الشهري','salary','inputmode="decimal" required')+field('يوم القبض','day','type="number" min="1" max="31" value="1" required')+field('العملة','cur','value="ج.م" required')
   +'<label class="row"><input type="checkbox" name="got"> قبضت مرتب الشهر ده وداخل في الرصيد</label>'+field('رقم سري (6 أرقام)','pin',pinA)+field('أكد الرقم السري','pin2',pinA)
   +'<p>لو نسيت الرقم السري مفيش استرجاع، فاعمل نسخة احتياطية.</p><button>ابدأ</button>'}</form>
  ${has?'':'<p>عندك نسخة احتياطية؟ اعمل الإعداد الأول وبعدين استرجعها من الإعدادات.</p>'}</main>`;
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
  if(R.p==='year')return[y+'-01-01',y+'-12-31'];
  if(R.p==='custom')return[R.from||C.day(n),R.to||C.day(n)];
  const [sy,sm]=(R.m||C.ym(n)).split('-').map(Number);return[C.day(new Date(sy,sm-1,1)),C.day(new Date(sy,sm,0))];
}
const bars=rows=>{const max=Math.max(1,...rows.map(r=>r[1]));return rows.map(([l,v,c])=>`<div class="bar"><span>${h(l)}</span><i><b style="width:${v/max*100}%;background:${c||'#fbbf24'}"></b></i><em>${fmt(v)}</em></div>`).join('')||'<p>لسه مفيش مصاريف. جيبك مرتاح.</p>'};
const item=t=>{const c=cat(t.cat),d=new Date(t.ts);return`<button class="item" data-a="edit" data-id="${t.id}"><span>${h(c.icon)} ${h(c.name)}<small>${d.toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'})} ${h(t.note)}</small></span><b class="${t.type}">${t.type==='income'?'+':'-'}${fmt(t.amount)}</b></button>`};
const sorted=a=>[...a].sort((a,b)=>b.ts-a.ts);
const opts=(list,sel)=>list.map(c=>`<option value="${c.id}" ${c.id===sel?'selected':''}>${h(c.icon+' '+c.name)}</option>`).join('');
const stat=(l,v,c='')=>`<div class="card"><small>${l}</small><strong class="${c}">${fmt(v)}</strong></div>`;
const dm=d=>d?new Date(d+'T12:00').toLocaleDateString('ar-EG',{day:'numeric',month:'short',year:'numeric'}):'كل التواريخ';
const mn=m=>new Date(m+'-01T12:00').toLocaleDateString('ar-EG',{month:'long',year:'numeric'});
const pct=p=>p.toLocaleString('ar-EG',{maximumFractionDigits:1})+'٪';
const empty=m=>`<p class="empty">${m||'مفيش مصاريف في الفترة دي.'}</p>`;
const picker=()=>{const [a,b]=range();return`<select data-c="p" aria-label="الفترة">${[['day','النهارده'],['week','الأسبوع'],['month','شهر'],['year','السنة'],['custom','فترة محددة']].map(([v,l])=>`<option value="${v}" ${R.p===v?'selected':''}>${l}</option>`)}</select>
  ${R.p==='month'?`<input type="month" data-c="m" value="${a.slice(0,7)}" aria-label="الشهر">`:''}${R.p==='custom'?`<div class="two"><label>تاريخ البداية<input type="date" data-c="from" value="${a}"></label><label>تاريخ النهاية<input type="date" data-c="to" value="${b}"></label></div>`:''}`};
const rows=(list,icon)=>list.map(([id,v,p])=>{const c=cat(id);return`<div class="share"><span>${icon?h(c.icon)+' ':''}${h(c.name)}</span><em>${fmt(v)} (${pct(p)})</em><i><b style="width:${p}%;background:${c.color}"></b></i></div>`}).join('');
function chart(data,unit,line){
  const max=Math.max(1,...data.map(r=>Math.max(r.expense,line?r.income:0))),w=290/data.length,x=i=>290-(i+1)*w,y=v=>150-v/max*135,num=v=>Math.round(v/100).toLocaleString('ar-EG'),step=Math.ceil(data.length/6);
  const lab=r=>unit==='month'?r.from.slice(5,7)+'/'+r.from.slice(2,4):+r.from.slice(8)+'/'+ +r.from.slice(5,7);
  return`<svg viewBox="0 -10 340 195" direction="ltr" role="img" aria-label="${line?'المصاريف والدخل':'المصاريف'} عبر الوقت">${[0,.5,1].map(f=>`<path d="M0 ${y(max*f)}H290" stroke="#33456b"/><text x="338" y="${y(max*f)+3}" text-anchor="end">${num(max*f)}</text>`).join('')}
  ${data.map((r,i)=>`<rect x="${x(i)+w*.12}" y="${y(r.expense)}" width="${w*.76}" height="${150-y(r.expense)}" fill="#f87171"/>${i%step?'':`<text x="${x(i)+w/2}" y="164" text-anchor="middle">${lab(r)}</text>`}`).join('')}
  ${line?`<polyline fill="none" stroke="#4ade80" stroke-width="2" points="${data.map((r,i)=>x(i)+w/2+','+y(r.income)).join(' ')}"/>${data.map((r,i)=>`<circle cx="${x(i)+w/2}" cy="${y(r.income)}" r="2.5" fill="#4ade80"/>`).join('')}`:''}
  ${data.map((r,i)=>{const t=`${dm(r.from)}${r.to===r.from?'':' إلى '+dm(r.to)}، مصاريف ${fmt(r.expense)}${line?'، دخل '+fmt(r.income):''}`;return`<rect x="${x(i)}" y="10" width="${w}" height="140" fill="transparent" data-a="tip" data-tip="${t}"><title>${t}</title></rect>`}).join('')}
  <text x="145" y="181" text-anchor="middle">${{day:'اليوم',week:'الأسبوع (بداية)',month:'الشهر'}[unit]}</text><text x="338" y="-1" text-anchor="end">المبلغ (${h(S.cur)})</text></svg>`;
}
const back='<button class="back" data-a="nav" data-id="set">→ رجوع</button>';
const V={
home(){const due=C.pending(S,new Date()),now=C.ym(new Date()),w=R;R={p:'week'};const [wa,wb]=range();R=w;const wk=C.totals(S.tx,wa,wb),[a,b]=range(),r=C.totals(S.tx,a,b),top=C.shares(r.cats).slice(0,5);
  return`<div class="hero"><img src="icon-192.png" alt="" width="64"><div><small>رصيدك الحالي</small><strong>${fmt(C.balance(S))}</strong><small>مصاريف الأسبوع: ${fmt(wk.expense)}</small></div></div>
  ${due.length&&!later?`<div class="card ask"><h2>قبضت يا باشا؟ 💰</h2><p>مرتب ${due[0]}: ${fmt(S.salary)}</p><button data-a="got" data-id="${due[0]}">آه، قبضت</button><button class="alt" data-a="later">لسه مقبضتش</button></div>`:''}
  <p class="status">المرتب الثابت ${fmt(S.salary)} <b>${due.length?'مستني القبض':S.tx.some(t=>t.period===now)||S.skip.includes(now)?'اتقبض':'ميعاده لسه'}</b></p>
  ${picker()}<div class="grid3">${stat('الدخل',r.income,'income')}${stat('المصاريف',r.expense,'expense')}${stat('المرتب',r.salary)}</div>
  <section><h2>الدخل مقابل المصاريف</h2>${bars([['دخل',r.income,'#4ade80'],['مصاريف',r.expense,'#f87171']])}</section>
  <section><h2>أكتر 5 فئات صرف</h2>${rows(top,1)||empty()}</section>
  <section><h2>آخر العمليات</h2>${sorted(S.tx).slice(0,5).map(item).join('')||empty('مفيش عمليات لسه.')}</section>`},
add(){const t=S.tx.find(x=>x.id===edit),type=F.type||t?.type||'expense';
  return`<h2>${t?'تعديل العملية':'عملية جديدة'}</h2><form data-f="tx">
  <select name="type" data-c="type" aria-label="النوع" ${t?.period?'disabled':''}><option value="expense">مصروف</option><option value="income" ${type==='income'?'selected':''}>دخل</option></select>
  ${field('المبلغ','amount',`inputmode="decimal" required value="${t?t.amount/100:''}"`)}
  ${t?.period?'<p>ده سجل مرتب '+t.period+'</p>':`<label>الفئة<select name="cat">${opts(S.cats.filter(c=>c.type===type),t?.cat)}</select></label>`}
  ${field('ملاحظة (اختياري)','note',`value="${h(t?.note||'')}"`)}<button>احفظ</button></form>
  ${t?`<p>اتسجلت: ${new Date(t.created).toLocaleString('ar-EG')}<br>آخر تعديل: ${new Date(t.modified).toLocaleString('ar-EG')}</p><button class="danger" data-a="del">احذف العملية</button>`:''}`},
list(){const q=F.q||'',bad=F.a&&F.b&&F.a>F.b;const l=bad?[]:sorted(S.tx).filter(t=>(!F.t||t.type===F.t)&&(!F.c||t.cat===F.c)&&C.inRange(t,F.a,F.b)&&(t.note+cat(t.cat).name+t.amount/100).includes(q));
  if(F.o)l.reverse();
  return`<h2>العمليات</h2><input data-c="q" value="${h(q)}" placeholder="بحث" aria-label="بحث">
  <div class="two"><select data-c="t" aria-label="النوع"><option value="">كل الأنواع</option><option value="expense" ${F.t==='expense'?'selected':''}>مصروف</option><option value="income" ${F.t==='income'?'selected':''}>دخل</option></select>
  <select data-c="c" aria-label="الفئة"><option value="">كل الفئات</option>${opts([{id:'salary',...cat('salary')},...S.cats],F.c)}</select>
  <label>تاريخ البداية<input type="date" data-c="a" value="${F.a||''}"><small>${dm(F.a)}</small></label><label>تاريخ النهاية<input type="date" data-c="b" value="${F.b||''}"><small>${dm(F.b)}</small></label></div>
  <select data-c="o" aria-label="الترتيب"><option value="">الأحدث</option><option value="1" ${F.o?'selected':''}>الأقدم</option></select>
  ${bad?'<p class="error" role="alert">تاريخ البداية لازم يكون قبل تاريخ النهاية أو نفسه.</p>':l.map(item).join('')||empty('مفيش نتايج.')}`},
cats(){return`<h2>الفئات</h2>${[...S.cats,{id:'',name:'',icon:'⭐',color:'#fbbf24',type:'expense'}].map(c=>`<form data-f="cat" data-id="${c.id}" class="cat"><input name="icon" value="${h(c.icon)}" maxlength="4" aria-label="أيقونة" required><input name="name" value="${h(c.name)}" placeholder="فئة جديدة" required><input type="color" name="color" value="${c.color}" aria-label="لون">
  ${c.id?`<button>حفظ</button><button type="button" class="mini" data-a="rmcat" data-id="${c.id}" aria-label="حذف" title="حذف">🗑</button>`:'<select name="type" aria-label="النوع"><option value="expense">مصروف</option><option value="income">دخل</option></select><button>ضيف</button>'}</form>`).join('')}`},
reports(){const [a,b]=range(),head='<h2>التقارير</h2>'+picker();if(a>b)return head+'<p class="error" role="alert">تاريخ البداية لازم يكون قبل تاريخ النهاية أو نفسه.</p>';
  const r=C.totals(S.tx,a,b),list=C.shares(r.cats),{unit,rows:data}=C.buckets(S.tx,a,b),m=b.slice(0,7),mr=C.totals(S.tx,m+'-01',m+'-31'),ml=C.shares(mr.cats);
  const slices=list.length>6?[...list.slice(0,5),['_',0,list.slice(5).reduce((n,x)=>n+x[2],0)]]:list;let at=0;
  const col=id=>id==='_'?'#94a3b8':cat(id).color,name=id=>id==='_'?'باقي الفئات':cat(id).name;
  const pie=slices.map(([id,,p])=>`${col(id)} ${at}% ${at+=p}%`).join();
  return head+`<div class="grid3">${stat('الدخل',r.income,'income')}${stat('المصاريف',r.expense,'expense')}${stat('الفرق',r.net,r.net<0?'expense':'income')}</div>
  <section><h2>أعلى 3 مصاريف</h2>${rows(list.slice(0,3),1)||empty()}</section>
  <section><h2>توزيع المصاريف</h2>${list.length?`<div class="pie" style="background:conic-gradient(${pie})"></div><ul class="legend">${slices.map(([id,,p])=>`<li><i style="background:${col(id)}"></i>${h(name(id))} ${pct(p)}</li>`).join('')}</ul>`:empty()}</section>
  <section><h2>المصاريف عبر الوقت</h2>${r.expense?chart(data,unit):empty()}</section>
  <section><h2>المصاريف والدخل</h2>${r.expense||r.income?'<ul class="legend"><li><i style="background:#f87171"></i>مصاريف (أعمدة)</li><li><i style="background:#4ade80"></i>دخل (خط)</li></ul>'+chart(data,unit,1):empty('مفيش بيانات في الفترة دي.')}</section>
  <section><h2>نسب فئات شهر ${mn(m)}</h2>${rows(ml,1)||empty('مفيش مصاريف في الشهر ده.')}</section>`},
set(){const go=(id,l,c='')=>`<button class="nav-card ${c}" data-a="nav" data-id="${id}">${l}<span>‹</span></button>`;
  return`<h2>الإعدادات</h2><form data-f="set" class="card">${field('المرتب','salary',`value="${S.salary/100}" required`)}${field('يوم القبض','day',`type="number" min="1" max="31" value="${S.salaryDay}" required`)}${field('الرصيد الافتتاحي','opening',`value="${S.opening/100}" required`)}${field('العملة','cur',`value="${h(S.cur)}" required`)}${field('القفل بعد (دقايق)','lock',`type="number" min="1" max="60" value="${S.lockMin}" required`)}<button>احفظ</button></form>
  ${go('pin','تغيير الرقم السري')}${go('backup','النسخ الاحتياطي والاستعادة')}
  ${S.log.map(l=>`<p>تعديل رصيد ${new Date(l.ts).toLocaleDateString('ar-EG')}: ${fmt(l.from)} ← ${fmt(l.to)}</p>`).join('')}
  <section><h2>سجل المرتبات</h2>${sorted(S.tx.filter(t=>t.period)).map(item).join('')||empty('لسه.')}</section>
  ${go('reset','إعادة ضبط الشهر','danger')}<p>جيبي مخروم V1.2. بياناتك على جهازك بس.</p>`},
pin(){return`${back}<h2>تغيير الرقم السري</h2><form data-f="pin" class="card">${field('الرقم الحالي','old',pinA)}${field('الرقم الجديد','pin',pinA)}${field('تأكيد الرقم الجديد','pin2',pinA)}<button>احفظ</button><button type="button" class="ghost" data-a="nav" data-id="set">إلغاء</button></form>`},
backup(){return`${back}<h2>النسخ الاحتياطي والاستعادة</h2><p>كلمة سر النسخة منفصلة عن الرقم السري. لو نسيتها مش هتقدر تفتح الملف.</p>
  <form data-f="export" class="card">${field('كلمة سر للنسخة (10 حروف على الأقل)','pass','type="password" minlength="10" required')}<button>صدّر نسخة مشفرة</button></form>
  <label class="card">استرجاع نسخة (.gmbackup)، وهتستبدل كل البيانات بعد تأكيدك<input type="file" id="file"></label>`},
reset(){const m=RS.m||C.ym(new Date()),n=C.monthRecords(S,m).length;
  const warn=`<p class="error">تحذير: سيتم حذف جميع العمليات المالية المسجلة في الشهر المحدد. لا يمكن التراجع عن هذه العملية.</p><p><b>الشهر: ${mn(m)}، عدد العمليات: ${n}</b></p>`;
  return`${back}<h2>إعادة ضبط الشهر</h2><div class="card danger-box">${RS.step?`${warn}<label class="row"><input type="checkbox" id="sure"> فاهم إن العمليات دي هتتمسح نهائيًا</label>${field('الرقم السري','rpin',pinA+' id="rpin"')}<button class="danger" data-a="doreset">امسح عمليات ${mn(m)}</button>`
   :`<label>الشهر<input type="month" data-c="rm" value="${m}"></label>${warn}<p>المرتب بيتحسب على شهر المرتب نفسه، حتى لو قبضته بعدها.</p><button class="danger" data-a="next" data-id="${m}" ${n?'':'disabled'}>متابعة</button>`}<button class="ghost" data-a="nav" data-id="set">إلغاء</button></div>`}
};
function render(){
  if(!S)return;
  app.innerHTML=`<header>جيبي مخروم<button data-a="lock" aria-label="اقفل التطبيق" title="اقفل التطبيق">🔓</button></header><nav>${[['home','🏠','الرئيسية'],['add','➕','إضافة'],['list','🧾','العمليات'],['cats','🏷','الفئات'],['reports','📊','التقارير'],['set','⚙','الإعدادات']].map(([v,i,l])=>`<button data-a="nav" data-id="${v}" ${(['pin','backup','reset'].includes(view)?'set':view)===v?'aria-current="page"':''}>${i}<span>${l}</span></button>`).join('')}</nav><main>${V[view]()}</main>`;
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
  if(d.pin!==d.pin2)throw new Error('الرقمين مش زي بعض');const ns=C.rand(16),nk=await C.derive(d.pin,ns);[salt,key]=[ns,nk];await save();view='set';toast('الرقم السري اتغير')},
async export(d){const s=C.rand(16),box=await C.seal(S,await C.derive(d.pass,s),s),a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(box)]));a.download='geby-'+C.day(new Date())+'.gmbackup';a.click();toast('النسخة نزلت. احفظها في مكان أمان')},
async cat(d,id){await change(s=>{const c=s.cats.find(x=>x.id===id);c?Object.assign(c,d):s.cats.push({id:crypto.randomUUID(),...d})})}
};
app.onsubmit=async e=>{e.preventDefault();const f=e.target,b=e.submitter;if(b)b.disabled=true;
  try{await forms[f.dataset.f](Object.fromEntries(new FormData(f)),f.dataset.id);render();arm()}catch(x){toast(x.message)}finally{if(b)b.disabled=false}};
app.onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;const{a,id}=b.dataset;
  try{
  if(a==='lock')return lock();
  if(busy)return;
  if(a==='tip')return toast(b.dataset.tip);
  if(a==='nav'){view=id;edit=null;F={};RS={};scrollTo(0,0)}
  if(a==='next')RS={m:id,step:1};
  if(a==='doreset'){if(!$('#sure').checked)return toast('علّم على التأكيد الأول');busy=true;b.disabled=true;
    try{const pin=$('#rpin').value,m=RS.m;await new Promise(r=>setTimeout(r,Math.min(fails*1000,15000)));
      try{await C.open(await read(),await C.derive(pin,salt))}catch{fails++;throw new Error('الرقم السري غلط')}
      fails=0;let n;await change(s=>n=C.resetMonth(s,m));RS={};later=false;view='home';toast('اتمسحت '+n+' عملية من شهر '+mn(m))}
    finally{busy=false;b.disabled=false}}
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
  if(k==='rm')RS={m:t.value};else if(['p','m','from','to'].includes(k))R[k]=t.value;else F[k]=t.value;
  if(S)render()};
addEventListener('click',e=>{if(e.target.id==='file')picking=true;else if(S)picking=false;arm()},true);
addEventListener('keydown',arm);addEventListener('touchstart',arm);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&S&&!picking)lock()});
navigator.serviceWorker?.register('sw.js');
gate();
