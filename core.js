export const pad=n=>String(n).padStart(2,'0');
export const ym=d=>d.getFullYear()+'-'+pad(d.getMonth()+1);
export const day=d=>ym(d)+'-'+pad(d.getDate());
export function money(s){
  const t=String(s).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace('٫','.').trim();
  if(!/^\d{1,10}(\.\d{1,2})?$/.test(t))throw new Error('اكتب مبلغ صحيح');
  return Math.round(Number(t)*100);
}
export function totals(tx,from='0000',to='9999'){
  const r={income:0,salary:0,extra:0,expense:0,net:0,cats:{},days:{}};
  for(const t of tx){const d=day(new Date(t.ts));if(d<from||d>to)continue;
    if(t.type==='income'){r.income+=t.amount;r[t.period?'salary':'extra']+=t.amount}
    else{r.expense+=t.amount;r.cats[t.cat]=(r.cats[t.cat]||0)+t.amount;r.days[d]=(r.days[d]||0)+t.amount}}
  r.net=r.income-r.expense;return r;
}
export const balance=s=>s.opening+totals(s.tx).net;
export function pending(s,now){
  const out=[];let [y,m]=s.start.split('-').map(Number);
  for(let d=new Date(y,m-1,1);d<=now;d=new Date(d.getFullYear(),d.getMonth()+1,1)){
    const p=ym(d),last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    const due=new Date(d.getFullYear(),d.getMonth(),Math.min(s.salaryDay,last));
    if(s.salary>0&&now>=due&&!s.skip.includes(p)&&!s.tx.some(t=>t.period===p))out.push(p);
  }
  return out;
}
export function confirmSalary(s,period,now){
  if(s.tx.some(t=>t.period===period))return false;
  s.tx.push({id:'sal-'+period,type:'income',cat:'salary',amount:s.salary,note:'مرتب '+period,period,ts:+now,created:+now,modified:+now});
  return true;
}
const b64=u=>{let s='';for(const c of new Uint8Array(u))s+=String.fromCharCode(c);return btoa(s)};
const un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export const rand=n=>crypto.getRandomValues(new Uint8Array(n));
export async function derive(secret,salt){
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function seal(obj,key,salt){
  const iv=rand(12),data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(obj)));
  return {app:'geby',v:1,salt:b64(salt),iv:b64(iv),data:b64(data)};
}
export async function open(box,key){
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(box.iv)},key,un(box.data))));
}
export const saltOf=box=>un(box.salt);
export function valid(s){
  const int=n=>Number.isSafeInteger(n);
  return !!s&&int(s.opening)&&int(s.salary)&&int(s.salaryDay)&&/^\d{4}-\d\d$/.test(s.start)&&Array.isArray(s.skip)&&Array.isArray(s.cats)&&Array.isArray(s.log)&&Array.isArray(s.tx)
   &&s.tx.every(t=>int(t.amount)&&t.amount>0&&int(t.ts)&&['income','expense'].includes(t.type)&&/^[\w-]+$/.test(t.id))
   &&s.cats.every(c=>/^[\w-]+$/.test(c.id)&&/^#[0-9a-f]{6}$/i.test(c.color))
   &&new Set(s.tx.filter(t=>t.period).map(t=>t.period)).size===s.tx.filter(t=>t.period).length;
}
export const inRange=(t,a,b)=>{const d=day(new Date(t.ts));return(!a||d>=a)&&(!b||d<=b)};
export function shares(cats){const sum=Object.values(cats).reduce((x,y)=>x+y,0);return Object.entries(cats).filter(e=>e[1]>0).sort((x,y)=>y[1]-x[1]).map(([id,v])=>[id,v,v/sum*100])}
export function buckets(tx,from,to){
  const p=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)},a=p(from),b=p(to),n=Math.round((b-a)/864e5)+1,unit=n<=31?'day':n<=182?'week':'month',rows=[];
  for(let s=a;s<=b;){const next=unit==='month'?new Date(s.getFullYear(),s.getMonth()+1,1):new Date(s.getFullYear(),s.getMonth(),s.getDate()+(unit==='day'?1:7));
    const last=new Date(next.getFullYear(),next.getMonth(),next.getDate()-1),f=day(s),t=day(last<b?last:b),r=totals(tx,f,t);rows.push({from:f,to:t,income:r.income,expense:r.expense});s=next}
  return{unit,rows};
}
/* salary belongs to its salary month; everything else to its date */
export const monthRecords=(s,m)=>s.tx.filter(t=>(t.period||ym(new Date(t.ts)))===m);
export function resetMonth(s,m){if(!/^\d{4}-\d\d$/.test(m))throw new Error('اختار شهر صحيح');const gone=new Set(monthRecords(s,m));s.tx=s.tx.filter(t=>!gone.has(t));return gone.size}
