{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,buzz=n=>{if(touched)try{navigator.vibrate?.(n);}catch{}};let touched=false;addEventListener('pointerdown',()=>{touched=true;},{capture:true,once:true});
/* each color: light, middle, deep, then the two ends of its stretch of the ring */
const PAL=[['#ffb870','#dc4f13','#ab3003','#ffb52e','#ff5a2b'],['#ff9fc0','#d62a63','#930f3c','#ff94b8','#f02d6b'],['#8fd0ff','#2670d6','#0d4190','#6cc9ff','#2b78f0'],['#a5ec9a','#1c8441','#0a5729','#8be67f','#1fa75a'],['#cdb8ff','#7649e2','#411e9c','#bfa6ff','#7a45f0'],['#8cefe8','#0c7b93','#065264','#6cebe0','#0e96b6']],LIT=PAL.map(p=>p[4]);
const paintAs=(el,c)=>{const p=PAL[(c||0)%6];el.style.setProperty('--a',p[0]);el.style.setProperty('--b',p[1]);el.style.setProperty('--c',p[2]);};
const uid=()=>Math.random().toString(36).slice(2,10),day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

/* Read "email prof 10 min today": the name, the minutes, and when it is needed. */
function parse(text){
  let s=' '+text+' ',size=null,due=null;
  s=s.replace(/\s(?:for |about |in )?(\d{1,3}(?:\.\d)?)\s?(m|mins?|minutes?|h|hrs?|hours?)(?=[\s,.!]|$)/i,(_,n,u)=>{size=Math.round(+n*(/^h/i.test(u)?60:1));return' ';});
  if(size==null)s=s.replace(/\s(?:for |about )?(half an hour|an hour)(?=\s)/i,(_,w)=>{size=/half/i.test(w)?30:60;return' ';});
  s=s.replace(/\s(?:by )?(today|tonight)(?=[\s,.!])/i,()=>{due=2;return' ';});
  if(due==null)s=s.replace(/\s(?:by )?(tomorrow|this week)(?=[\s,.!])/i,()=>{due=1;return' ';});
  const name=s.replace(/\s+/g,' ').replace(/^[\s,]+|[\s,]+$/g,'');
  return{name:name||text.trim(),size:size>0?size:null,due};
}
/* A sensible first guess at the minutes, from the words. */
const GUESS=[[/\b(essay|paper|project|report)\b/i,60],[/\b(study|homework|assignment|slides|presentation|groceries|grocery shop)/i,45],[/\b(gym|work ?out|run|clean|cook|dinner|read|chapter|haircut|resume)\b/i,30],[/\b(laundry|walk|vacuum|shower|tidy|organi[sz]e)\b/i,15],[/\b(dishes|plan|call)\b/i,10],[/\b(email|e-mail|text|reply|message|pay|bill|book|order|water|stretch|list|send)\b/i,5]];
const guess=n=>{const g=GUESS.find(([r])=>r.test(n));return g?g[1]:null;};

/* What fits: m = free minutes, e = energy 1 to 3. Returns the best matches first. */
function pick(tasks,m,e,skip={}){
  const out=[];
  for(const t of tasks){
    if(t.left<=0||t.done)continue;
    const whole=t.left<=m,bite=!whole&&t.bite&&m>=5;
    if(!whole&&!bite)continue;
    if(t.eff-e>=2)continue;
    const mins=whole?t.left:m;
    let s=whole?60*(mins/m)+12:44;            /* finishing something beats starting something */
    s-=Math.abs(t.eff-e)*(t.eff>e?22:7);      /* match the effort to the energy */
    s+=t.due*17-(skip[t.id]||0)*70;
    if(t.left<t.size)s+=8;                    /* already started */
    out.push({t,mins,whole,s});
  }
  return out.sort((a,b)=>b.s-a.s||a.t.id.localeCompare(b.t.id));
}
/* Fill the whole gap: best match first, then whatever fits in the minutes that are left. */
function fill(tasks,m,e,skip={}){
  const out=[],used=new Set();let left=m;
  while(left>=2&&out.length<5){
    const o=pick(tasks.filter(t=>!used.has(t.id)),left,e,skip).find(o=>!out.length||!(skip[o.t.id]>0));
    if(!o)break;out.push(o);used.add(o.t.id);left-=o.mins;
  }
  if(!out.length)return pick(tasks,m,e,skip).slice(0,1);
  return out;
}
/* Decide for me. A stack of up to three things that share the time, or one longer thing.
   Part luck, but it never goes over the time, and it leans toward what is due or already started. */
function mixup(tasks,m,e,{one=false,skip={},keep=[],rnd=Math.random}={}){
  const c=tasks.filter(t=>t.left>0&&!t.done&&t.eff-e<2&&(t.left<=m||t.bite&&m>=5));if(!c.length)return[];
  const luck=t=>rnd()*36+t.due*7+(t.left<t.size?4:0)-(t.eff>e?6:0)-(skip[t.id]||0)*40+(keep.includes(t.id)?60:0);
  const item=(t,mins)=>({t,mins,whole:mins>=t.left}),floor=t=>t.bite?Math.min(5,t.left):t.left;
  if(one){let top,b=-1e9;for(const t of c){const mins=Math.min(t.left,m),s=luck(t)+58*mins/m;if(s>b){b=s;top=item(t,mins);}}return[top];}
  const k=m>=20?3:m>=8?2:1;let best=[],bs=-1e9;
  for(let n=0;n<36;n++){
    const set=[];let sum=0,lucky=0;
    for(const[s,t]of c.map(t=>[luck(t),t]).sort((a,b)=>b[0]-a[0])){if(set.length===k)break;if(sum+floor(t)>m)continue;set.push({t,mins:floor(t)});sum+=floor(t);lucky+=s;}
    for(;;){const o=set.filter(o=>o.t.bite&&o.mins<o.t.left).sort((a,b)=>a.mins-b.mins)[0];if(!o||sum>=m)break;const add=Math.min(5,m-sum,o.t.left-o.mins);o.mins+=add;sum+=add;}
    const s=sum/m*80+set.length*12+lucky/set.length-(set.length-new Set(set.map(o=>o.t.c)).size)*7;
    if(s>bs){bs=s;best=set;}
  }
  const at=o=>{const i=keep.indexOf(o.t.id);return i<0?9:i;};
  return best.map(o=>item(o.t,o.mins)).sort((a,b)=>at(a)-at(b)||b.t.due-a.t.due);
}
/* Work done on a task. Returns the minutes that are left. */
const chip=(t,did,whole)=>whole?0:Math.max(0,t.left-did);
globalThis.sliver={mixup,pick,fill,chip,parse,guess};

/* ---------- saved things ---------- */
const mk=(name,size,eff,due,bite,c)=>({id:uid(),name,size,left:size,eff,due,bite,c,sample:true});
function start(){const a=[mk('Call the dentist',5,1,1,false,5),mk('Read chapter 6',45,3,1,true,2),mk('Water the plants',3,1,0,false,3),mk('Fold the laundry',15,1,0,true,1),mk('Update my resume',60,3,0,true,4),mk('Reply to the landlord',8,2,2,false,0),mk('Plan meals for the week',12,2,0,false,1),mk('Clean out old photos',30,1,0,true,2),mk('Stretch',6,1,0,false,3)];a[4].left=40;
  const log=[];[[1,22],[2,41],[3,12],[4,35],[6,18]].forEach(([d,m])=>{const x=new Date();x.setDate(x.getDate()-d);log.push({d:day(x),m,n:'',c:0,sample:true});});log.push({d:day(),m:14,n:'Tidy the kitchen',c:3,sample:true},{d:day(),m:9,n:'Pay the phone bill',c:2,sample:true});
  return{tasks:a,log,mood:2,mins:15,run:null};}
const KEY='sliver.v1';try{const m=location.hash.match(/^#s=(.+)$/);if(m&&(navigator.standalone||matchMedia('(display-mode:standalone)').matches)&&!localStorage.getItem(KEY)){const b=atob(m[1].replaceAll('-','+').replaceAll('_','/'));localStorage.setItem(KEY,new TextDecoder().decode(Uint8Array.from(b,c=>c.charCodeAt(0))));}}catch{}let S;try{const j=JSON.parse(localStorage.getItem(KEY));if(j?.tasks)S=j;}catch{}const had=!!S;S??=start();if(S.mood!==1)S.mood=2;
function save(){S.at=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S));}catch{}dispatchEvent(new CustomEvent('sliver:save',{detail:S}));}

/* ---------- quiet sounds, only after the first touch ---------- */
let AC,lastT=0;
function tone(f,at,len,vol,type='sine',to){const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+at;o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(.008,len/4));g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+len+.02);}
function snd(k){if(S.mute||!touched)return;try{AC??=new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();
  if(k==='tick'||k==='tock'){const n=performance.now();if(n-lastT<16)return;lastT=n;k==='tock'?tone(1250,0,.03,.05,'triangle'):tone(2100,0,.016,.022,'triangle');}
  else if(k==='tap')tone(760,0,.035,.04,'triangle',560);
  else if(k==='add'){tone(620,0,.07,.05,'sine',980);tone(1240,.05,.12,.03);}
  else if(k==='go'){tone(330,0,.16,.06,'sine',660);tone(990,.09,.22,.035);}
  else if(k==='done'){tone(150,0,.18,.16,'sine',62);[523.3,659.3,784,1046.5].forEach((f,i)=>{tone(f,.05+i*.065,.6,.055);tone(f*2,.05+i*.065,.3,.014);});}
}catch{}}

/* ---------- springs ---------- */
function spring(from,to,on,{k=260,c=26,v=0,done}={}){let x=from,on_=true,last=performance.now();if(calm){on(to);done?.();return()=>{};}
  const f=n=>{if(!on_)return;let dt=Math.min(.032,(n-last)/1000);last=n;for(let i=0;i<4;i++){const h=dt/4;v+=(-k*(x-to)-c*v)*h;x+=v*h;}if(Math.abs(v)<.05&&Math.abs(x-to)<.05){on(to);done?.();return;}on(x);requestAnimationFrame(f);};requestAnimationFrame(f);return()=>{on_=false;};}

/* ---------- the ring of 60 minutes ---------- */
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mix=(a,b,t)=>a.map((x,i)=>Math.round(x+(b[i]-x)*t)),SUN=[[255,186,46],[255,112,48],[232,56,100],[178,40,128]];
const sun=i=>{const p=clamp(i/59,0,1)*3,k=Math.min(2,p|0);return`rgb(${mix(SUN[k],SUN[k+1],p-k)})`;},SUNS=Array.from({length:60},(_,i)=>sun(i));
const run=(c,n)=>{const a=hex(PAL[c%6][3]),b=hex(PAL[c%6][4]);return Array.from({length:n},(_,i)=>`rgb(${mix(a,b,n<2?.6:i/(n-1))})`);};
const NS='http://www.w3.org/2000/svg';
class Ring{ /* 60 capsules, each with a thin shine on the side facing the light */
  constructor(el,r=104,len=23,w=7.6){this.r=r;this.len=len;const g=document.createElementNS(NS,'g'),h=document.createElementNS(NS,'g');
    this.l=Array.from({length:60},(_,i)=>{const l=document.createElementNS(NS,'line'),s=document.createElementNS(NS,'line'),a=(i*6+3)*Math.PI/180;l.setAttribute('stroke-width',w);l.setAttribute('class','cap');s.setAttribute('class','shi');l.s=Math.sin(a);l.c=-Math.cos(a);let px=-l.c,py=l.s;if(px*-.5+py*-.86<0){px=-px;py=-py;}l.px=px*1.75;l.py=py*1.75;l.h=s;l.style.setProperty('--i',i);g.append(l);h.append(s);return l;});el.append(g,h);}
  paint(color,extra,shine=.5){for(let i=0;i<60;i++){const l=this.l[i],e=extra?Math.round(extra(i)*20)/20:0;
    if(l.e!==e){l.e=e;const a=this.r-e*.25,b=this.r+this.len+e,x1=150+l.s*a,y1=150+l.c*a,x2=150+l.s*b,y2=150+l.c*b,h=l.h,k=3.2;l.setAttribute('x1',x1);l.setAttribute('y1',y1);l.setAttribute('x2',x2);l.setAttribute('y2',y2);h.setAttribute('x1',x1+l.s*k+l.px);h.setAttribute('y1',y1+l.c*k+l.py);h.setAttribute('x2',x2-l.s*k+l.px);h.setAttribute('y2',y2-l.c*k+l.py);}
    const c=color(i);if(l.k!==c){l.style.stroke=l.k=c;const o=c[0]==='v'||c.length===9?0:shine;if(l.o!==o)l.h.style.opacity=l.o=o;}}}
}
const dial=$('#dial'),R1=new Ring(dial),R2=new Ring($('#ring2')),R3=new Ring($('#ring3'));
const dot=(r,f)=>{const c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('r',r);c.style.fill=f;dial.append(c);return c;},sh1=dot(18.5,'#00000014'),sh2=dot(16.6,'#0000002e'),lens=dot(16,'#ffffff40'),knob=dot(15.5,'url(#kn)');lens.style.stroke='#ffffffe6';lens.style.strokeWidth=1.6;
let val=S.mins,lift=0,skip={},shown=Math.round(val),stopL,stopV,plan=[],cur=null,rolling=false,chase=-1,glow=0,still=true,goal=null,cols=[];
function face(){
  const m=clamp(Math.round(val),1,60);
  if(m!==shown){buzz(m%5?4:12);snd(m%5?'tick':'tock');shown=m;quickUI();$('#num').textContent=m;deal();if(m%5===0&&!calm)$('#num').animate([{transform:'scale(1.07)'},{transform:'none'}],{duration:260,easing:'ease-out'});}
  dial.classList.toggle('plan',still&&!rolling);R1.paint(i=>i>=val-.4?'var(--off)':still?cols[i]||'var(--free)':SUNS[i],i=>{let d=Math.abs(i+.5-val);d=Math.min(d,60-d);let r=lift*17*Math.max(0,1-d/6)**2;if(chase>=0){let q=((chase-i)%60+60)%60;r+=13*Math.max(0,1-q/13)*glow;}return r;});
  const a=(val*6)*Math.PI/180,kx=150+Math.sin(a)*(115+lift*7),ky=150-Math.cos(a)*(115+lift*7);[[sh1,4],[sh2,2],[lens,0],[knob,0]].forEach(([c,d])=>{c.setAttribute('cx',kx);c.setAttribute('cy',ky+d*(1+lift*.6));});const up=clamp(lift,0,1.2);lens.setAttribute('r',15.5+up*8);knob.style.opacity=1-Math.min(1,up)*.72;knob.setAttribute('r',15.5-up*3);sh1.style.opacity=sh2.style.opacity=1-up*.75;
  ruler(m);dial.setAttribute('aria-valuenow',m);dial.setAttribute('aria-valuetext',m+' minutes');
}
/* the divider under the title: one tick a minute, same colors as the ring */
let ruled='';function ruler(m){const c=Array.from({length:m},(_,i)=>still?cols[i]||'var(--free)':SUNS[i]),key=m+c.join('');if(key===ruled)return;ruled=key;$('#rule').style.backgroundImage=`linear-gradient(90deg,${c.map((x,i)=>`${x} ${(i/60*100).toFixed(2)}% ${((i+1)/60*100).toFixed(2)}%`).join(',')},#0000 ${(m/60*100).toFixed(2)}%)`;}
const settle=()=>{still=true;face();},setTo=(v,o)=>{stopV?.();still=false;goal=clamp(v,1,60);stopV=spring(val,goal,x=>{val=clamp(x,.6,60);face();},{k:300,c:30,...o,done(){goal=null;S.mins=Math.round(val);save();settle();}});};
const raise=to=>{$('#dialw').classList.toggle('held',!!to);stopL?.();stopL=spring(lift,to,x=>{lift=x;face();},{k:340,c:24});};
{let on=false,la=0,vel=0,lt=0;const ang=e=>{const b=dial.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;return{a:(Math.atan2(x,-y)*180/Math.PI+360)%360,d:Math.hypot(x,y)/b.width};};
dial.addEventListener('pointerdown',e=>{const p=ang(e);if(p.d<.3)return;on=true;still=false;dial.setPointerCapture(e.pointerId);stopV?.();raise(1);la=p.a;vel=0;lt=e.timeStamp;let gap=p.a/6-val;if(Math.abs(gap)>3&&60-Math.abs(gap)>3)setTo(p.a/6||60);});
dial.addEventListener('pointermove',e=>{if(!on)return;const p=ang(e);let d=p.a-la;if(d>180)d-=360;if(d<-180)d+=360;if(!d)return;stopV?.();la=p.a;const dt=Math.max(1,e.timeStamp-lt);lt=e.timeStamp;vel=.6*vel+.4*(d/6/dt*1000);val=clamp(val+d/6,.6,60);face();});
const up=e=>{if(!on)return;on=false;raise(0);if(e.timeStamp-lt>70)vel=0;setTo(Math.round(clamp(val+clamp(vel*.09,-8,8),1,60)),{v:clamp(vel,-90,90),c:32});if(S.tip===1)tip('s');};dial.addEventListener('pointerup',up);dial.addEventListener('pointercancel',up);
dial.addEventListener('keydown',e=>{const k={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:5,PageDown:-5}[e.key];if(!k)return;e.preventDefault();setTo((goal??Math.round(val))+k);});}

/* ---------- the cards ---------- */
const deck=$('#deck'),els=new Map();let order=[];
/* keep the same picks until the time, the mode or the tasks change */
function decide(free,m){const key=[m,S.mood,S.one?1:0].join(),ok=o=>free.includes(o.t)&&o.t.left>0&&o.mins<=o.t.left&&o.whole===(o.mins>=o.t.left);
  if(cur&&cur.key===key&&cur.p.length&&cur.p.every(ok))return cur.p;
  const p=mixup(free,m,S.mood,{one:S.one,skip,keep:cur?cur.p.map(o=>o.t.id):[]});cur={key,p};return p;}
const sig=p=>p.map(o=>o.t.id+o.mins).sort().join();
function reroll(old){const free=S.tasks.filter(t=>t.id!==S.run?.id),m=clamp(Math.round(val),1,60);let p=[];for(let i=0;i<14;i++){p=mixup(free,m,S.mood,{one:S.one,skip});if(sig(p)!==old)break;}cur={key:[m,S.mood,S.one?1:0].join(),p};return sig(p)!==old;}
/* tap the middle: a wave runs round the ring while the picks flick past, then it lands */
function shuffle(){if(rolling||!order.length)return;const old=sig(plan),pk=$('#puck');buzz(12);const land=()=>{rolling=false;chase=-1;glow=0;const moved=reroll(old);deal();face();buzz([8,30,16]);snd(moved?'add':'tap');if(!moved&&!calm)deck.animate([{transform:'none'},{transform:'translateX(-7px)'},{transform:'translateX(6px)'},{transform:'none'}],{duration:260});if(S.tip==='s')tip(2);};
  if(calm){land();return;}
  rolling=true;pk.classList.remove('roll');void pk.offsetWidth;pk.classList.add('roll');
  const T=720,t0=performance.now(),flick=[70,140,215,300,400,520];const f=n=>{const x=Math.min(1,(n-t0)/T);chase=(1-(1-x)**2.2)*132;glow=x<.8?1:(1-x)/.2;if(flick.length&&n-t0>=flick[0]){flick.shift();reroll('');deal();snd('tick');buzz(4);}face();if(x<1)requestAnimationFrame(f);else land();};requestAnimationFrame(f);}
$('#puck').addEventListener('click',shuffle);
/* the stack: one bar a task. Tap a bar to swap only that one */
const SWAP='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7"/></svg>';
function stackView(m){let s=$('.stk');if(!s){s=document.createElement('div');s.className='stk';s.innerHTML='<div class="sl"></div><button class="sgo wht press"><svg class="ic" viewBox="0 0 24 24"><path d="M8 5.500v13l10.500-6.500z"/></svg>Start<small></small></button>'.replaceAll('.500','.5');deck.append(s);s.querySelector('.sgo').addEventListener('click',()=>{if(!s.moved)startStack(s.querySelector('.sgo'));});grabStack(s);}
  const L=s.firstChild;while(L.children.length>plan.length)L.lastChild.remove();while(L.children.length<plan.length){const b=document.createElement('button'),i=L.children.length;b.className='bar1 glo';b.innerHTML='<span class="x"><b></b><small></small></span><span class="m"></span>'+SWAP;b.addEventListener('click',()=>{if(!s.moved)swapOne(i,b);});L.append(b);}
  plan.forEach((o,i)=>{const b=L.children[i],isNew=b.id_!==o.t.id;b.id_=o.t.id;b.querySelector('b').textContent=o.t.name;b.querySelector('small').textContent=o.whole?(o.t.left<o.t.size?'The last bit of it':'All of it'):`A piece of ${o.t.left} min`;b.querySelector('.m').textContent=o.mins;b.setAttribute('aria-label',`${o.t.name}, ${o.mins} minutes. Tap to swap`);
    if(isNew){paintAs(b,o.t.c);if(!calm)b.firstChild.animate([{transform:'translateY(16px)',opacity:0},{transform:'none',opacity:1}],{duration:rolling?90:300,easing:'cubic-bezier(.22,1,.36,1)'});}});
  const sum=plan.reduce((n,o)=>n+o.mins,0);s.querySelector('.sgo small').textContent=sum+' min';s.querySelector('.sgo').setAttribute('aria-label',`Start all ${plan.length}, ${sum} minutes`);}
function swapOne(i,b){const m=clamp(Math.round(val),1,60),out=plan[i],rest=plan.filter((_,n)=>n!==i),room=m-rest.reduce((n,o)=>n+o.mins,0),used=new Set(plan.map(o=>o.t.id));skip[out.t.id]=(skip[out.t.id]||0)+1;
  const n=mixup(S.tasks.filter(t=>t.id!==S.run?.id&&!used.has(t.id)),room,S.mood,{one:true,skip})[0];buzz(8);if(!n){snd('tap');if(!calm)b.animate([{transform:'none'},{transform:'translateX(-6px)'},{transform:'translateX(5px)'},{transform:'none'}],{duration:240});return;}
  snd('add');const p=[...plan];p[i]=n;cur={key:[m,S.mood,S.one?1:0].join(),p};deal();face();}
function startStack(el){const q=plan.map(o=>({id:o.t.id,mins:o.mins}));if(S.tip!==3)tip(3);begin(plan[0],Date.now()+Math.round(val)*6e4,el,{q:q.slice(1),i:0,all:q.map(o=>o.mins),sum:0});}
function grabStack(s){let y0,x0,on=false,up=false;s.addEventListener('pointerdown',e=>{on=true;up=false;s.moved=false;y0=e.clientY;x0=e.clientX;});s.addEventListener('pointermove',e=>{if(!on)return;const dy=e.clientY-y0;if(!up){if(Math.abs(dy)<10||Math.abs(dy)<Math.abs(e.clientX-x0))return;s.moved=true;if(dy>0||!pullStart()){on=false;return;}up=true;s.setPointerCapture(e.pointerId);}pullTo(dy,e.timeStamp);});const end=e=>{if(!on&&!s.moved)return;on=false;if(up)pullEnd(e.timeStamp);up=false;setTimeout(()=>{s.moved=false;},60);};s.addEventListener('pointerup',end);s.addEventListener('pointercancel',end);}
function deal(){
  const m=clamp(Math.round(val),1,60),free=S.tasks.filter(t=>t.id!==S.run?.id);plan=decide(free,m);const inp=new Set(plan.map(o=>o.t.id));
  order=[...plan,...pick(free,m,S.mood,skip).filter(o=>!inp.has(o.t.id))];cols=plan.flatMap(o=>run(o.t.c,o.mins));if(!rolling)tint(plan[0]?.t.c);
  {const total=free.filter(t=>t.left>0).length,pk=$('#peek');pk.style.visibility=total>1?'':'hidden';pk.lastElementChild.textContent=`See all ${total}`;}
  if(plan.length>1){for(const[,el]of els)el.remove();els.clear();$('.none')?.remove();stackView(m);return;}
  $('.stk')?.remove();
  const top=order.slice(0,3),ids=new Set(top.map(o=>o.t.id));
  for(const[id,el]of els)if(!ids.has(id)){els.delete(id);el.style.pointerEvents='none';if(!el.gone){el.style.opacity=0;el.style.transform='translateY(26px) scale(.86)';}setTimeout(()=>el.remove(),260);}
  top.forEach((o,i)=>{let el=els.get(o.t.id),fresh=!el;if(fresh){el=card(o.t);el.style.transform='translateY(34px) scale(.84)';el.style.opacity=0;els.set(o.t.id,el);deck.append(el);grabCard(el,o.t.id);}
    fillCard(el,o,m);el.querySelector('.sk').hidden=order.length<2;
    const put=()=>{if(el.classList.contains('drag'))return;el.style.zIndex=3-i;el.style.opacity=1;el.style.transform=`translateY(${i*11}px) scale(${1-i*.055})`;el.classList.toggle('back',i>0);el.classList.toggle('first',i===0);el.inert=i>0;};fresh?requestAnimationFrame(()=>requestAnimationFrame(put)):put();});
  let n=$('.none');if(!order.length){if(!n){n=document.createElement('div');n.className='none';deck.append(n);}const any=S.tasks.some(t=>t.left>0);n.textContent=any?'Nothing fits this. Try more minutes.':'Your list is clear.';if(!any){const b=document.createElement('button');b.className='txt press';b.textContent='Pick some things';b.onclick=()=>welcome();n.append(b);}}else n?.remove();
}
/* one card, used in the stack and in the full list */
const dash=(p,on)=>`<svg viewBox="0 0 28 28" aria-hidden="true"><circle class="t" cx="14" cy="14" r="11"/>${on?`<path d="M9 14.4l3.6 3.6 6.6-7.4" stroke="${on}" stroke-width="3"/>`:p>0?`<circle class="v" cx="14" cy="14" r="11" stroke-dasharray="${(Math.max(.04,p)*69.1).toFixed(1)} 80" transform="rotate(-90 14 14)"/>`:''}</svg>`;
function card(t){const el=document.createElement('div');el.className='cd glo';el.innerHTML='<span class="gs"><i></i></span><div class="n"><h2></h2><p></p></div><button class="tk"></button><div class="b"><div class="mn"><span></span>min</div><button class="sk press" aria-label="Show me something else"><svg class="ic" viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7"/></svg></button><button class="go wht press">Start</button></div>';paintAs(el,t.c);el.querySelector('.tk').addEventListener('click',e=>{e.stopPropagation();tickOff(t,el);});return el;}
function fillCard(el,o,m){const t=o.t,q=s=>el.querySelector(s);q('h2').textContent=t.name;q('.mn span').textContent=o.mins;
  q('p').textContent=(o.long?`Longer than your ${m} min`:o.hard?'A harder one':o.whole?(t.left<t.size?'The last bit of it':'All of it'):`A piece of ${t.left} min`)+(t.due===2?', due today':'');
  q('.tk').innerHTML=dash(1-t.left/t.size);q('.tk').setAttribute('aria-label','Mark done: '+t.name);q('.go').setAttribute('aria-label','Start '+t.name);}
/* tick a card off without the timer */
function tickOff(t,el){if(t.left<=0)return;t.was=t.left;t.left=0;t.done=day();save();buzz([10,40,14]);snd('add');const k=el.querySelector('.tk');k.innerHTML=dash(0,PAL[t.c%6][1]);k.classList.add('on');k.firstChild.classList.add('pop');el.style.pointerEvents='none';
  const inList=el.parentNode===$('#cards');setTimeout(()=>{if(inList){const h=el.offsetHeight;const a=el.animate([{height:h+'px',opacity:1,transform:'none',marginBottom:0},{height:0,opacity:0,transform:'scale(.9)',marginBottom:'-14px',paddingTop:0,paddingBottom:0}],{duration:calm?0:320,easing:'cubic-bezier(.4,0,.2,1)'});a.onfinish=()=>{el.remove();const n=rows().length;$('#allh').textContent=allTitle(n);if(!n)closeAll();redeal();};}else{els.delete(t.id);el.style.transform='translateY(-34px) scale(.92)';el.style.opacity=0;setTimeout(()=>el.remove(),300);redeal();}},calm?0:360);}
function grabCard(el,id){let x0,y0,dx=0,vx=0,lx,lt,on=false,live=false,up=false,slack=6;
  el.addEventListener('pointerdown',e=>{if(el.inert)return;on=true;live=up=false;slack=e.target.closest('button')?12:6;x0=lx=e.clientX;y0=e.clientY;lt=e.timeStamp;dx=vx=0;});
  el.addEventListener('pointermove',e=>{if(!on)return;dx=e.clientX-x0;const dy=e.clientY-y0;if(up){pullTo(dy,e.timeStamp);return;}
    if(!live){if(Math.abs(dy)>slack&&Math.abs(dy)>Math.abs(dx)){if(dy<0&&pullStart()){up=true;el.setPointerCapture(e.pointerId);pullTo(dy,e.timeStamp);}else on=false;return;}if(Math.abs(dx)<slack)return;live=true;el.setPointerCapture(e.pointerId);el.classList.add('drag');if(!el.querySelector('.tag'))el.insertAdjacentHTML('beforeend','<span class="tag wht r">Start</span><span class="tag wht l">Later</span>');}
    vx=.6*vx+.4*(e.clientX-lx)/Math.max(1,e.timeStamp-lt);lx=e.clientX;lt=e.timeStamp;el.style.transform=`translate(${dx}px,${Math.abs(dx)*.05}px) rotate(${dx*.045}deg)`;el.querySelector('.r').style.opacity=clamp((dx-24)/60,0,1);el.querySelector('.l').style.opacity=clamp((-dx-24)/60,0,1);});
  const end=e=>{if(!on)return;on=false;if(up){pullEnd(e.timeStamp);return;}if(!live)return;el.classList.remove('drag');const go=Math.abs(dx)>96||Math.abs(vx)>.55&&Math.abs(dx)>30;el.querySelectorAll('.tag').forEach(t=>t.style.opacity=0);if(!go){deal();return;}buzz(10);if(dx>0){open(id,el);deal();}else{later(id,el);}};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
  el.querySelector('.go').addEventListener('click',()=>open(id,el));el.querySelector('.sk').addEventListener('click',()=>{buzz(8);later(id,el);});}

/* ---------- every task: pull the stack up and it fans out ---------- */
const NOW=$('#now'),ALL=$('#all'),SCR=$('#scr'),CARDS=$('#cards');let P=0,isOpen=false,stopP,fan=[],flat=false,pv=0,pl=0,pt=0,from=0;
const SPAN=()=>Math.min(360,NOW.offsetHeight*.46),allTitle=n=>n===1?'1 thing':`All ${n} things`;
/* what fits comes first in the same order as the stack, then the rest */
function rows(){const m=clamp(Math.round(val),1,60),inn=new Set(order.map(o=>o.t.id));return[...order.filter(o=>o.t.left>0),...S.tasks.filter(t=>t.left>0&&t.id!==S.run?.id&&!inn.has(t.id)).sort((a,b)=>b.due-a.due||a.left-b.left).map(t=>({t,mins:t.left,whole:true,long:t.left>m,hard:t.left<=m}))];}
function lay(){const r=rows(),m=clamp(Math.round(val),1,60);$('#allh').textContent=allTitle(r.length);CARDS.replaceChildren(...r.map((o,i)=>{const el=card(o.t);fillCard(el,o,m);el.style.zIndex=99-i;el.querySelector('.sk').remove();el.querySelector('.go').addEventListener('click',e=>{e.stopPropagation();launch(o,el);});el.addEventListener('click',()=>{snd('tap');sheet(o.t);});return el;}));}
function measure(){const top=deck.offsetTop,bars=$$('.stk .bar1');flat=bars.length>0;fan=[...CARDS.children].slice(0,40).map((el,i)=>({el,i,dy:top+(flat?(bars[Math.min(i,bars.length-1)].offsetTop||0):Math.min(i,2)*11)-(el.offsetTop+SCR.offsetTop)+SCR.scrollTop,s:flat?.94:1-Math.min(i,2)*.055}));}
function setP(p){P=p;const q=clamp(p,0,1);for(const f of fan){const k=Math.max(0,p)**(1+f.i*.07);f.el.style.transform=p===1?'':`translateY(${(f.dy*(1-k)).toFixed(1)}px) scale(${(f.s+(1-f.s)*k).toFixed(4)})`;f.el.style.opacity=flat?clamp(q*5-.15*Math.min(f.i,4),0,1):f.i<3?1:clamp(q*3-.2,0,1);f.el.style.setProperty('--dim',f.i&&f.i<3?.24*(1-q):0);}
  deck.style.opacity=flat&&q?clamp(1-q*6,0,1):'';const o=clamp(1-q*1.7,0,1);for(const s of['.hd','#rule','#dialw','.row','#how']){const e=NOW.querySelector(s);e.style.opacity=q?o:'';e.style.transform=q?`translateY(${(-26*q).toFixed(1)}px) scale(${(1-.05*q).toFixed(4)})`:'';}
  const t=clamp(q*2-1,0,1);$('#allh').style.opacity=t;$('#allh').style.transform=`translateY(${(1-t)*18}px)`;$('#shutall').style.opacity=t;$('#shutall').style.transform=t<1?`scale(${.7+.3*t})`:'';}
function pullStart(){if(isOpen)return true;if(rows().length<2)return false;stopP?.();if(ALL.hidden){lay();ALL.hidden=false;SCR.scrollTop=0;NOW.classList.add('pull');measure();setP(0);snd('tap');}from=P;pv=0;pl=P;pt=0;return true;}
function track(p,ts){if(pt)pv=.6*pv+.4*(p-pl)/Math.max(1,ts-pt)*1000;pl=p;pt=ts;}
function pullTo(dy,ts){let p=from-dy/SPAN();track(p,ts);if(p>1){SCR.scrollTop=(p-1)*SPAN();p=1;}else if(p<0)p=0;setP(p);}
function pullEnd(ts){if(ts-pt>80)pv=0;P>.34&&pv>-.8||pv>.9?openAll(pv):closeAll(pv);}
const front=v=>['.hd','#dialw','.row','#how','#deck'].forEach(s=>{NOW.querySelector(s).inert=v;});
function openAll(v=0){if(ALL.hidden&&!pullStart())return;stopP?.();const was=isOpen;isOpen=true;$('#peek').setAttribute('aria-expanded',true);front(true);if(!was)buzz(8);const go=()=>{setP(1);};if(calm||P===1){go();return;}let x=P*100;stopP=spring(x,100,y=>setP(y/100),{k:230,c:25,v:clamp(v,-6,6)*100,done:go});}
function closeAll(v=0,now){if(ALL.hidden)return;stopP?.();isOpen=false;$('#peek').setAttribute('aria-expanded',false);front(false);const end=()=>{setP(0);ALL.hidden=true;NOW.classList.remove('pull');CARDS.replaceChildren();fan=[];flat=false;deck.style.opacity='';};if(now||calm){end();return;}
  measure();stopP=spring(P*100,0,y=>setP(y/100),{k:260,c:30,v:clamp(v,-6,6)*100,done:end});}
function refresh(){if(!isOpen)return;const y=SCR.scrollTop;stopP?.();lay();measure();setP(1);SCR.scrollTop=y;if(!CARDS.children.length)closeAll();}
/* start from the list: a task that is too long for the ring just runs for its own length */
function launch(o,el){if(S.tip!==3)tip(3);begin(o,Date.now()+Math.max(o.mins,Math.round(val))*6e4,el);}
{const pk=$('#peek');let y0,on=false,mv=false;pk.addEventListener('pointerdown',e=>{on=true;mv=false;y0=e.clientY;pk.setPointerCapture(e.pointerId);});pk.addEventListener('pointermove',e=>{if(!on)return;const dy=e.clientY-y0;if(!mv){if(dy>-6||!pullStart())return;mv=true;}pullTo(dy,e.timeStamp);});const up=e=>{if(!on)return;on=false;if(mv)pullEnd(e.timeStamp);};pk.addEventListener('pointerup',up);pk.addEventListener('pointercancel',up);pk.addEventListener('click',()=>{if(mv){mv=false;return;}openAll();});
$('#shutall').addEventListener('click',()=>{snd('tap');closeAll();});
/* at the top of the list, dragging down folds it back into the stack */
let ty=0,down=false;SCR.addEventListener('touchstart',e=>{ty=e.touches[0].clientY;down=false;},{passive:true});
SCR.addEventListener('touchmove',e=>{if(!isOpen||e.touches.length>1)return;const dy=e.touches[0].clientY-ty;if(!down){if(SCR.scrollTop>0||dy<=0)return;down=true;stopP?.();measure();from=1;pv=0;pt=0;pl=1;}if(e.cancelable)e.preventDefault();const p=clamp(1-Math.max(0,dy)/SPAN(),0,1);track(p,e.timeStamp);setP(p);},{passive:false});
const tu=e=>{if(!down)return;down=false;if(e.timeStamp-pt>80)pv=0;P<.72||pv<-.9?closeAll(pv):openAll(pv);};SCR.addEventListener('touchend',tu);SCR.addEventListener('touchcancel',tu);
let wy=0,wt=0;NOW.addEventListener('wheel',e=>{const n=e.timeStamp;if(n-wt>250)wy=0;wt=n;if(isOpen){if(SCR.scrollTop<=0&&e.deltaY<0&&P===1){wy+=e.deltaY;if(wy<-120){wy=0;closeAll();}}else wy=0;}else if(e.deltaY>0){wy+=e.deltaY;if(wy>40){wy=0;openAll();}}},{passive:true});
addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen&&sh.style.visibility!=='visible')closeAll();});}

function later(id,el){snd('tap');skip[id]=(skip[id]||0)+1;el.gone=true;els.delete(id);el.style.transition='transform .4s ease-out,opacity .4s';el.style.transform='translate(-130%,20px) rotate(-14deg)';el.style.opacity=0;setTimeout(()=>el.remove(),400);reroll(sig(plan));deal();face();}

/* ---------- little controls ---------- */
function seg(el,get,set){const b=[...el.querySelectorAll('button')],i=el.querySelector('i');i.style.width=`calc((100% - 6px)/${b.length})`;let was=null;const draw=()=>{const v=get();if(v===was)return;was=v;let hit=false;b.forEach((x,n)=>{const on=+x.dataset.v===v;x.setAttribute('aria-pressed',on);if(on){hit=true;i.style.transform=`translateX(${n*100}%)`;}});i.style.opacity=hit?1:0;};b.forEach(x=>x.addEventListener('click',()=>{set(+x.dataset.v);buzz(6);snd('tap');draw();}));draw();return draw;}
const quickUI=seg($('#quick'),()=>clamp(Math.round(val),1,60),v=>{setTo(v,{k:170,c:21});if(S.tip===1)tip('s');});
const modeUI=seg($('#mode'),()=>S.one?1:0,v=>{if(!!v===!!S.one)return;S.one=!!v;save();cur=null;deal();face();});
const easyUI=()=>$('#easy').setAttribute('aria-pressed',S.mood===1);$('#easy').addEventListener('click',()=>{S.mood=S.mood===1?2:1;save();buzz(8);snd('tap');easyUI();deal();face();});
/* the soft color behind everything follows what is up next */
let amc=-1,ami=0;const AM=$$('#app>.am');function tint(c=0){if(c===amc)return;amc=c;ami=1-ami;const p=PAL[c%6],q=PAL[c%6===0?1:0];AM[ami].style.setProperty('--a',p[0]);AM[ami].style.setProperty('--h',q[0]);AM[ami].style.setProperty('--s',p[4]);AM[ami].style.setProperty('--t',q[4]);AM[ami].classList.add('on');AM[1-ami].classList.remove('on');}
let tab='now';const TB=['now','things','found'];
function go(t){if(tab===t&&t==='now'&&isOpen){closeAll();return;}if(t!=='now')closeAll(0,true);if(tab===t&&t!=='now')return;const from=TB.indexOf(tab),to_=TB.indexOf(t);if(from!==to_&&!calm)$('#tabs>i').animate([{transform:`translateX(${from*100}%)`},{transform:`translateX(${(from+to_)*50}%) scale(1.24,.86)`,offset:.38},{transform:`translateX(${to_*100}%) scale(.96,1.05)`,offset:.74},{transform:`translateX(${to_*100}%)`}],{duration:460,easing:'cubic-bezier(.3,.7,.3,1)'});tab=t;$$('.pg').forEach(p=>p.classList.toggle('on',p.id===t));$$('#tabs button').forEach(b=>b.dataset.go===t?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));$('#tabs>i').style.transform=`translateX(${TB.indexOf(t)*100}%)`;if(t==='things')list();if(t==='found')found();if(t==='now'){deal();face();}}
{const T=$('#tabs');let on=false;const at=e=>{const b=T.getBoundingClientRect();return TB[clamp(((e.clientX-b.left)/b.width*3)|0,0,2)];};
T.addEventListener('pointerdown',e=>{on=true;T.setPointerCapture(e.pointerId);buzz(5);snd('tap');go(at(e));});T.addEventListener('pointermove',e=>{if(on&&at(e)!==tab){buzz(5);go(at(e));}});T.addEventListener('pointerup',()=>on=false);T.addEventListener('pointercancel',()=>on=false);T.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&e.detail===0)go(b.dataset.go);});}

/* ---------- things ---------- */
const mini=(p,c,done)=>{const k=PAL[(c||0)%6];return`<svg class="mi" viewBox="0 0 36 36" aria-hidden="true">${done?`<circle cx="18" cy="18" r="15.5" fill="${k[4]}"/><circle cx="18" cy="13" r="9" fill="#fff" opacity=".2"/><path d="M11.5 18.5l4.5 4.5 8.5-9.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`:`<circle cx="18" cy="18" r="13.5" fill="none" stroke="var(--off)" stroke-width="5"/><circle cx="18" cy="18" r="13.5" fill="none" stroke="${k[4]}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${p*84.8} 90" transform="rotate(-90 18 18)"${p?'':' opacity="0"'}/><circle cx="18" cy="18" r="5" fill="${k[4]}"/>`}</svg>`;};
function list(){
  const L=$('#list');L.replaceChildren();$('#clear').hidden=!S.tasks.some(t=>t.sample);
  const live=S.tasks.filter(t=>t.left>0),done=S.tasks.filter(t=>t.left<=0&&t.done===day());
  for(const[h,a]of[[live.length?`${live.reduce((n,t)=>n+t.left,0)} minutes to go`:'',live.sort((x,y)=>y.due-x.due)],[done.length?'Finished today':'',done]]){if(!a.length)continue;const p=document.createElement('p');p.className='sub';p.textContent=h;const g=document.createElement('div');g.className='grp';
    for(const t of a){const r=document.createElement('div');r.className='rw';r.innerHTML=`<button class="del">Delete</button><div class="in"><button class="ck">${mini(1-t.left/t.size,t.c,t.left<=0)}</button><button class="tx"><b></b><small></small></button></div>`;r.querySelector('.ck').setAttribute('aria-label',(t.left>0?'Mark done: ':'Not done after all: ')+t.name);r.querySelector('b').textContent=t.name;if(t.left<=0)r.querySelector('b').style.cssText='text-decoration:line-through;opacity:.55';r.querySelector('small').textContent=t.left<=0?`${t.size} min`:(t.left<t.size?`${t.left} of ${t.size} min left`:`${t.size} min`)+['',', this week',', today'][t.due];g.append(r);swipe(r,t);}
    L.append(p,g);}
  if(!L.children.length)L.innerHTML='<p class="sub">Nothing here yet. Tap + to add something.</p>';
}
function toggle(t,r){const ck=r.querySelector('.ck');if(t.left>0){t.was=t.left;t.left=0;t.done=day();if(S.run?.id===t.id)stopRun();ck.innerHTML=mini(0,t.c,true);ck.firstChild.classList.add('pop');buzz([10,40,14]);snd('add');}else{t.left=Math.max(1,t.was||t.size);t.done=null;snd('tap');}save();setTimeout(()=>{if(tab==='things')list();},t.left>0?0:620);}
function swipe(r,t){const el=r.querySelector('.in');let x0,b=0,dx=0,on=false,mv=false;
  el.addEventListener('pointerdown',e=>{on=true;mv=false;x0=e.clientX;});
  el.addEventListener('pointermove',e=>{if(!on)return;const d=e.clientX-x0;if(!mv&&Math.abs(d)<7)return;if(!mv){mv=true;r.classList.add('op');el.setPointerCapture(e.pointerId);el.classList.add('drag');}dx=b+d;if(dx>0)dx*=.2;if(dx<-92)dx=-92+(dx+92)*.35;el.style.transform=`translateX(${dx}px)`;});
  const up=()=>{if(!on)return;on=false;if(!mv)return;el.classList.remove('drag');b=dx<-46?-92:0;el.style.transform=`translateX(${b}px)`;};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
  el.addEventListener('click',e=>{if(mv){mv=false;return;}if(b){b=0;el.style.transform='';return;}if(e.target.closest('.ck')){toggle(t,r);return;}if(t.left>0)sheet(t);});
  r.querySelector('.del').addEventListener('click',()=>{const h=r.offsetHeight;S.tasks=S.tasks.filter(x=>x.id!==t.id);if(S.run?.id===t.id)stopRun();save();buzz(12);const a=r.animate([{height:h+'px',opacity:1},{height:0,opacity:0}],{duration:calm?0:260,easing:'cubic-bezier(.22,1,.36,1)'});a.onfinish=()=>list();});}
const soundUI=()=>$('#sound').setAttribute('aria-checked',!S.mute);$('#sound').addEventListener('click',()=>{S.mute=!S.mute;save();soundUI();buzz(8);snd('add');});
$('#again').addEventListener('click',()=>{snd('tap');go('now');tip(1);});
$('#clear').addEventListener('click',()=>{S.tasks=S.tasks.filter(t=>!t.sample);S.log=S.log.filter(l=>!l.sample);if(S.run&&!S.tasks.some(t=>t.id===S.run.id))stopRun();save();list();});

/* ---------- found time ---------- */
function found(){
  const td=day(),a=S.log.filter(l=>l.d===td),sum=a.reduce((n,l)=>n+l.m,0),sl=[];a.forEach(l=>sl.push(...run(l.c,l.m)));
  let n=0;const paint=k=>R2.paint(i=>i<k?sl[i+Math.max(0,sl.length-60)]||sl[i]:'var(--off)',i=>Math.abs(i-k)<2&&k<Math.min(60,sum)?9:0);if(calm){paint(60);$('#fnum').textContent=sum;}else{const top=Math.min(60,sum);$('#fnum').textContent=0;spring(0,top,x=>{paint(x);$('#fnum').textContent=top?Math.max(0,Math.round(sum*Math.min(1,x/top))):0;},{k:60,c:15,done(){$('#fnum').textContent=sum;}});}
  $('#flab').textContent=sum===1?'minute today':'minutes today';
  const F=$('#flist');F.replaceChildren();if(a.length){const g=document.createElement('div');g.className='grp';[...a].reverse().forEach(l=>{const r=document.createElement('div');r.className='rw';r.innerHTML=`<div class="in"><span class="ck">${mini(Math.min(1,l.m/60)||.02,l.c)}</span><span class="tx" style="align-self:center"><b></b></span><small style="align-self:center;padding-right:16px">${+l.m} min</small></div>`;r.querySelector('b').textContent=l.n;g.append(r);});F.append(g);}else{const p=document.createElement('p');p.className='sub';p.style.textAlign='center';p.textContent='Finish something and the minutes land here.';F.append(p);}
  const w=document.createElement('div');w.className='grp wk';const ds=Array.from({length:7},(_,i)=>{const x=new Date();x.setDate(x.getDate()-6+i);return x;}),v=ds.map(x=>S.log.filter(l=>l.d===day(x)).reduce((n,l)=>n+l.m,0)),mx=Math.max(20,...v);
  w.innerHTML=ds.map((x,i)=>`<div class="${i===6?'t':''}" style="--n:${i}"><i style="height:${v[i]/mx*78}px"></i>${x.toLocaleDateString('en-US',{weekday:'narrow'})}</div>`).join('');w.setAttribute('role','img');w.setAttribute('aria-label','Last 7 days in minutes: '+v.join(', '));const h=document.createElement('p');h.className='sub';const wk=v.reduce((a,b)=>a+b,0);h.textContent=`${wk} minute${wk===1?'':'s'} in the last 7 days${S.log.some(l=>l.sample)?' (sample)':''}`;F.append(h,w);
}

/* ---------- the sheet ---------- */
const sh=$('#sheet'),sc=$('#scrim'),MIN=[2,3,5,8,10,12,15,20,25,30,45,60,90,120,180];let ed=null,sy=1e4,stopS,shOpen=false;
const place=y=>{sy=y;const h=sh.offsetHeight;sh.style.transform=`translateY(${y}px)`;sc.style.opacity=clamp(1-y/h,0,1)*.38;};
const effUI=seg($('#eff'),()=>ed?.eff||2,v=>{ed.eff=v;sumUI();}),dueUI=seg($('#due'),()=>ed?.due||0,v=>{ed.due=v;ed.set=true;sumUI();}),whl=$('#whl');
function sumUI(){$('#msum').textContent=[['Easy','','Hard'][ed.eff-1],['Whenever','This week','Today'][ed.due]].filter(Boolean).join(', ');}
const moreUI=on=>{$('#more2').classList.toggle('on',on);$('#mb').setAttribute('aria-expanded',on);};$('#mb').addEventListener('click',()=>{snd('tap');$('#tn').blur();moreUI(!$('#more2').classList.contains('on'));});
whl.innerHTML=MIN.map(m=>`<button data-m="${m}">${m}</button>`).join('');
const roll=()=>{const c=whl.scrollLeft+whl.clientWidth/2;let best,bd=1e9;for(const b of whl.children){const d=Math.abs(b.offsetLeft-whl.offsetLeft+34-c);b.style.transform=`scale(${1-Math.min(.5,d/170)})`;b.style.opacity=1-Math.min(.75,d/170);if(d<bd){bd=d;best=b;}}if(best&&ed&&shOpen&&ed.size!==+best.dataset.m){ed.size=+best.dataset.m;buzz(4);snd('tick');}};
whl.addEventListener('scroll',roll,{passive:true});const to=(b,s)=>whl.scrollTo({left:b.offsetLeft-whl.offsetLeft+34-whl.clientWidth/2,behavior:s});whl.addEventListener('click',e=>{const b=e.target.closest('button');if(b){hand=true;to(b,'smooth');}});whl.addEventListener('pointerdown',()=>{hand=true;});
const near=n=>MIN.reduce((a,b)=>Math.abs(b-n)<Math.abs(a-n)?b:a),spin=(n,s='smooth')=>to(whl.querySelector(`[data-m="${near(n)}"]`),s);let hand=false;
function fresh(t){ed=t?{...t}:{name:'',size:10,eff:2,due:0,bite:true};hand=!!t;$('#tn').value=ed.name;$('#save').disabled=!ed.name;$('#bit').setAttribute('aria-checked',ed.bite);effUI();dueUI();sumUI();}
function sheet(t){fresh(t);moreUI(false);sh.style.visibility='visible';$('#tn').placeholder='Email prof 10 min';$('#save').textContent=t?'Save':'Add it';shOpen=false;spin(ed.size,'instant');roll();setTimeout(()=>shOpen=true,60);
  const h=sh.offsetHeight;stopS?.();stopS=spring(h,0,place,{k:240,c:25});sc.style.pointerEvents='auto';if(!t)setTimeout(()=>$('#tn').focus({preventScroll:true}),60);}
function shut(v=0){$('#tn').blur();sc.style.pointerEvents='none';stopS?.();stopS=spring(sy,sh.offsetHeight+20,place,{k:260,c:32,v,done(){sh.style.visibility='hidden';}});shOpen=false;}
{const g=sh.querySelector('.grab');let y0,on=false,v=0,ly,lt;g.addEventListener('pointerdown',e=>{on=true;stopS?.();y0=e.clientY-sy;ly=e.clientY;lt=e.timeStamp;g.setPointerCapture(e.pointerId);});g.addEventListener('pointermove',e=>{if(!on)return;let y=e.clientY-y0;if(y<0)y=-Math.min(46,(-y)**.72);v=(e.clientY-ly)/Math.max(1,e.timeStamp-lt)*1000;ly=e.clientY;lt=e.timeStamp;place(y);});const up=()=>{if(!on)return;on=false;if(sy>sh.offsetHeight*.3||v>700)shut(v);else stopS=spring(sy,0,place,{k:260,c:24,v});};g.addEventListener('pointerup',up);g.addEventListener('pointercancel',up);}
sc.addEventListener('click',()=>shut());$('#add').addEventListener('click',()=>{buzz(8);snd('tap');sheet();});
$('#bit').addEventListener('click',()=>{ed.bite=!ed.bite;buzz(8);$('#bit').setAttribute('aria-checked',ed.bite);});
$('#tn').addEventListener('input',e=>{const p=parse(e.target.value),g=p.size??(hand?null:guess(p.name));if(g&&near(g)!==ed.size)spin(g);if(p.due!=null&&p.due!==ed.due){ed.due=p.due;dueUI();sumUI();}$('#save').disabled=!e.target.value.trim();});
/* Return adds it and stays open for the next one. The button adds it and closes. */
function put(){const p=parse($('#tn').value),n=p.name;if(!n)return false;const size=p.size?near(p.size):ed.size,old=S.tasks.find(t=>t.id===ed.id);
  if(old){const did=old.size-old.left;Object.assign(old,{name:n,size,left:Math.max(1,size-did),eff:ed.eff,due:ed.due,bite:ed.bite,sample:false});}
  else S.tasks.unshift({id:uid(),name:n,size,left:size,eff:ed.eff,due:p.due??ed.due,bite:ed.bite,c:S.tasks.length?(S.tasks[0].c+1)%6:0});
  save();buzz(12);snd('add');els.forEach(e=>e.remove());els.clear();deal();face();refresh();if(tab==='things')list();return true;}
$('#tn').addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing)return;e.preventDefault();if(ed.id){e.target.blur();return;}if(put()){fresh();$('#tn').placeholder='Added. Next one?';spin(10);}});
$('#save').addEventListener('click',()=>{if(put())shut();});

/* ---------- the timer ---------- */
const app=$('#app'),F=$('#focus'),pill=$('#pill');let tick,seen=false,fin=false,nx=null;const chipOn=v=>{pill.classList.toggle('on',v);app.classList.toggle('busy',v);};
const left=()=>S.run?(S.run.pause??Math.max(0,S.run.end-Date.now())):0,mmss=ms=>{const s=Math.ceil(ms/1000);return`${s/60|0}:${String(s%60).padStart(2,'0')}`;};
function shape(box,f,at){const a=$('#app').getBoundingClientRect(),b=at||box.getBoundingClientRect(),r=getComputedStyle(box).borderRadius;const c=`inset(${b.top-a.top}px ${a.right-b.right}px ${a.bottom-b.bottom}px ${b.left-a.left}px round ${parseFloat(r)||28}px)`,o='inset(0px 0px 0px 0px round 0px)';F.style.visibility='visible';return F.animate(f?[{clipPath:c},{clipPath:o}]:[{clipPath:o},{clipPath:c}],{duration:calm?0:f?520:380,easing:'cubic-bezier(.3,1.12,.4,1)'});}
function open(id,el){const o=order.find(x=>x.t.id===id);if(!o)return;if(S.tip!==3)tip(3);begin(o,Date.now()+Math.round(val)*6e4,el);}
let autoT;function begin(o,gap,el,st){clearTimeout(autoT);if(S.run)stopRun();S.run={id:o.t.id,mins:o.mins,whole:o.whole,end:Date.now()+o.mins*6e4,tot:o.mins*6e4,gap,st};save();show(el);buzz(14);snd('go');setTimeout(()=>{closeAll(0,true);redeal();},calm?0:560);}
function show(el){const t=S.tasks.find(x=>x.id===S.run?.id);if(!t){stopRun();return;}fin=false;seen=true;let at,old;if(el&&!calm&&F.classList.contains('end')){at=el.getBoundingClientRect();old=F.cloneNode(false);old.setAttribute('aria-hidden','true');F.before(old);}F.classList.remove('end');$('#run').hidden=false;$('#aft').hidden=true;paintAs(F,t.c);pauUI();F.style.transform='';$('#ft').textContent=t.name;const st=S.run.st,nt=st&&S.tasks.find(x=>x.id===st.q[0]?.id);$('#fs').textContent=st?`${st.i+1} of ${st.all.length}${nt?', then '+nt.name:', last one'}`:S.run.whole?'Finish the whole thing':`${S.run.mins} minutes, then ${Math.max(0,t.left-S.run.mins)} left`;segs(st,st?.i);pill.classList.remove('on');beat();const grow=shape(el||pill,true,at);if(old)grow.onfinish=grow.oncancel=()=>old.remove();if(!calm)for(const[s,d]of[['#ft',90],['#fs',130],['#fr',110],['#run',190],['#ftop',220]])$(s).animate([{opacity:0,transform:'translateY(26px)'},{opacity:1,transform:'none'}],{duration:520,delay:d,fill:'backwards',easing:'cubic-bezier(.22,1.2,.36,1)'});}
function segs(st,i){$('#segs').replaceChildren(...(st?st.all:[]).map((m,n)=>{const e=document.createElement('i');e.style.flexGrow=m;e.style.setProperty('--f',n<i?1:0);return e;}));}
function beat(){cancelAnimationFrame(tick);const f=()=>{if(!S.run)return;const l=left(),k=l/S.run.tot*60,p=S.run.pause!=null;if(seen){R3.paint(i=>i<k?'#fff':'#ffffff38',i=>{const d=k-i;return d>0&&d<1&&!p?6+3*Math.sin(Date.now()/260):0;});$('#clk').textContent=mmss(l);const g=S.run.st&&$('#segs').children[S.run.st.i];if(g)g.style.setProperty('--f',(1-l/S.run.tot).toFixed(3));}else{const m=mmss(l),b=pill.querySelector('b');if(b.textContent!==m){b.textContent=m;pill.querySelector('i').style.background=`conic-gradient(${LIT[(S.tasks.find(x=>x.id===S.run.id)?.c||0)%6]} ${l/S.run.tot*100}%,#ffffff33 0)`;}}if(l<=0&&!fin){finish(true);return;}tick=requestAnimationFrame(f);};f();const t=S.tasks.find(x=>x.id===S.run.id);pill.querySelector('span').textContent=t?.name||'';}
function mini_(){if(!seen)return;seen=false;app.classList.add('busy');pill.style.transition='none';pill.classList.add('on');const an=shape(pill,false);pill.classList.remove('on');void pill.offsetWidth;pill.style.transition='';an.onfinish=()=>{F.style.visibility='hidden';F.style.transform='';};setTimeout(()=>S.run&&!seen&&chipOn(true),calm?0:220);if(S.run)beat();}
function stopRun(){S.run=null;cancelAnimationFrame(tick);chipOn(false);}
const redeal=()=>{deal();face();};
function finish(auto){
  const r=S.run,late=auto?Date.now()-r.end:0,t=S.tasks.find(x=>x.id===r.id),did=auto?r.mins+(r.more||0):Math.max(1,Math.round((r.tot-left())/6e4));fin=true;cancelAnimationFrame(tick);S.run=null;
  if(t){t.left=chip(t,did,r.whole);if(t.left<=0)t.done=day();S.log.push({d:day(),m:did,n:t.name,c:t.c});}if(t&&t.left>0)t.was=null;skip={};save();buzz([14,60,24]);snd('done');
  if(!seen){seen=true;chipOn(false);if(t)paintAs(F,t.c);shape(pill,true);}
  $('#ft').textContent=t&&t.left>0?`${did} minute${did>1?'s':''} done`:'All done';$('#fs').textContent=t&&t.left>0?`${t.left} left on ${t.name}`:`${t?.name||''}, ${did} min`;$('#run').hidden=true;$('#aft').hidden=false;const rem=Math.round(((r.gap||0)-Date.now())/6e4);nx=t&&t.left>0?{t,mins:Math.min(t.left,Math.max(5,r.mins))}:rem>=2?fill(S.tasks,rem,S.mood)[0]:null;if(nx){nx.whole=nx.mins>=nx.t.left;nx.gap=nx.t===t?0:r.gap;}
  /* in a stack the next thing starts by itself, so there is nothing to decide */
  const st=r.st;let roll=false;if(st){const sum=st.sum+did,q=st.q.filter(o=>S.tasks.some(x=>x.id===o.id&&x.left>0));if(q.length){const n=S.tasks.find(x=>x.id===q[0].id),mins=Math.min(q[0].mins,n.left);nx={t:n,mins,whole:mins>=n.left,gap:r.gap,st:{...st,q:q.slice(1),i:st.i+1,sum}};roll=late<6e4;$('#ft').textContent=`${st.i+1} down, ${q.length} to go`;}else{nx=null;if(st.all.length>1){$('#ft').textContent='Stack done';$('#fs').textContent=`${sum} minute${sum===1?'':'s'} well spent`;}}if(!(st&&st.q.length)){S.done=(S.done||0)+1;save();}segs(st,st.i+1);}else segs();
  const K=$('#keep'),N=$('#nice');K.hidden=!nx;K.textContent=!nx?'':nx.t===t&&!nx.st?`Keep going, ${nx.mins} more min`:`Next: ${nx.t.name}, ${nx.mins} min`;K.className=(nx?.st?'wht':'fg')+' press'+(roll?' auto':'');N.className=(nx?.st?'fg':'wht')+' press';N.textContent=nx?.st?'Stop here':'Nice';clearTimeout(autoT);if(roll)autoT=setTimeout(()=>K.click(),5000);F.classList.add('end');
  burst(t?.c||0);spring(0,1,x=>R3.paint(()=>'#fff',i=>Math.max(0,Math.sin(Math.min(1,Math.abs(x))*Math.PI))*(16+(i%3)*9)),{k:46,c:9,done(){R3.paint(()=>'#fff');}});
}
/* capsules fly out of the ring, in the colors of what you finished */
function burst(c){if(calm)return;const v=$('#fx'),b=v.getBoundingClientRect(),q=$('#fr').getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),g=v.getContext('2d');v.width=b.width*d;v.height=b.height*d;const cx=q.left-b.left+q.width/2,cy=q.top-b.top+q.height/2,R=Math.min(q.width,q.height,330)*.4,K=['#fff',PAL[c%6][0],'#ffd76a','#fff',PAL[(c+1)%6][0]];
  const P=Array.from({length:84},(_,i)=>{const a=i/84*6.283+Math.random()*.2,s=260+Math.random()*420;return{x:cx+Math.cos(a)*R,y:cy+Math.sin(a)*R,vx:Math.cos(a)*s,vy:Math.sin(a)*s-120,r:a+1.57,w:(Math.random()-.5)*9,l:9+Math.random()*9,c:K[i%5],t:1.1+Math.random()*.7};});
  let last=performance.now(),age=0;const f=n=>{const h=Math.min(.033,(n-last)/1000);last=n;age+=h;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,b.width,b.height);let any=false;g.lineCap='round';g.lineWidth=5.5;for(const p of P){const k=1-age/p.t;if(k<=0)continue;any=true;p.vx*=1-1.7*h;p.vy=p.vy*(1-1.7*h)+620*h;p.x+=p.vx*h;p.y+=p.vy*h;p.r+=p.w*h;g.globalAlpha=Math.min(1,k*2.4);g.strokeStyle=p.c;const x=Math.cos(p.r)*p.l/2,y=Math.sin(p.r)*p.l/2;g.beginPath();g.moveTo(p.x-x,p.y-y);g.lineTo(p.x+x,p.y+y);g.stroke();}if(any&&seen)requestAnimationFrame(f);else g.clearRect(0,0,b.width,b.height);};requestAnimationFrame(f);}
/* stop without finishing: keep the minutes already done, leave the rest on the list */
$('#quit').addEventListener('click',()=>{const r=S.run;if(!r)return;const t=S.tasks.find(x=>x.id===r.id),did=Math.floor((r.tot-left())/6e4);if(t&&did>=1){t.left=Math.max(1,t.left-did);S.log.push({d:day(),m:did,n:t.name,c:t.c});}stopRun();save();buzz(8);snd('tap');seen=false;redeal();const a=shape(tab==='now'?deck:$('#tabs'),false);a.onfinish=()=>{F.style.visibility='hidden';if(tab==='things')list();if(tab==='found')found();};});
$('#down').addEventListener('click',()=>{snd('tap');mini_();});
$('#fin').addEventListener('click',()=>finish(false));$('#more').addEventListener('click',()=>{const r=S.run;r.tot+=3e5;r.more=(r.more||0)+5;r.pause!=null?r.pause+=3e5:r.end+=3e5;save();buzz(8);snd('tock');});
$('#pau').addEventListener('click',()=>{const r=S.run;if(r.pause!=null){r.end=Date.now()+r.pause;r.pause=null;}else r.pause=left();save();buzz(8);snd('tap');pauUI();});
function pauUI(){const p=S.run?.pause!=null;$('#pau').setAttribute('aria-label',p?'Resume':'Pause');$('#pau path').setAttribute('d',p?'M8 5.5v13l11-6.5z':'M9 6v12M15 6v12');}
$('#nice').addEventListener('click',()=>{clearTimeout(autoT);snd('tap');const g=$('[data-go=found]');seen=false;F.classList.remove('end');deal();app.classList.remove('busy');face();const a=shape(g,false);a.onfinish=()=>{F.style.visibility='hidden';if(!calm)g.animate([{transform:'scale(1.25)'},{transform:'none'}],{duration:420,easing:'cubic-bezier(.22,1.6,.36,1)'});if(tab==='found')found();if(tab==='things')list();};});
$('#keep').addEventListener('click',()=>{if(nx&&S.tasks.includes(nx.t))begin(nx,nx.gap||Date.now()+nx.mins*6e4,$('#keep'),nx.st);});
pill.addEventListener('click',()=>{snd('tap');show(pill);});
{let y0,on=false,y=0,v=0,ly,lt;const g=F.querySelector('.grab');const dn=e=>{if(e.target.closest('button')||F.classList.contains('end'))return;on=true;y0=ly=e.clientY;lt=e.timeStamp;y=v=0;F.setPointerCapture(e.pointerId);};F.addEventListener('pointerdown',dn);F.addEventListener('pointermove',e=>{if(!on)return;y=e.clientY-y0;if(y<0)y=-((-y)**.7);v=(e.clientY-ly)/Math.max(1,e.timeStamp-lt);ly=e.clientY;lt=e.timeStamp;const k=clamp(y/700,0,.3);F.style.transform=`translateY(${y*.55}px) scale(${1-k*.45})`;F.style.borderRadius=clamp(y/3,0,44)+'px';F.style.overflow='hidden';});const up=()=>{if(!on)return;on=false;F.style.borderRadius='';if(y>120||v>.7)mini_();else spring(y,0,q=>F.style.transform=`translateY(${q*.55}px)`,{k:260,c:24});};F.addEventListener('pointerup',up);F.addEventListener('pointercancel',up);}

/* ---------- the first open: pick, spin, start ---------- */
function tip(n){S.tip=n;save();app.dataset.tip=n;const h=$('#ask'),x=n===1?['Drag the ring','to set your time']:n==='s'&&order.length?['Not feeling it?','Tap the middle']:n===2&&order.length?['Nice.','Now tap Start']:['How long','have you got?'],s=x.join(' ');if(h.getAttribute('aria-label')===s)return;h.setAttribute('aria-label',s);h.replaceChildren(...x.map(w=>{const e=document.createElement('span');e.textContent=w;return e;}));if(!calm)h.animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});}
const IDEAS=[['Reply to an email',5,2],['Do the dishes',10,1],['Study',45,3],['Start laundry',10,1],['Call someone back',10,1],['Tidy my room',20,1],['Pay a bill',5,1],['Work out',30,3],['Read',20,2],['Plan meals',10,2],['Take a walk',15,1],['Big project',90,3]];
const W=$('#wel');let picks=[];
const picked=()=>{const n=picks.filter(p=>p.on).length;$('#wgo').disabled=!n;$('#wgo').textContent=n?`Go with ${n}`:'Tap at least one';};
/* each picked chip takes the color used least so far, and its card keeps that color */
const freeColor=()=>{const n=[0,0,0,0,0,0];picks.forEach(p=>p.on&&n[p.c]++);return n.indexOf(Math.min(...n));};
function idea(p,first){const b=document.createElement('button');b.className='ch';paintAs(b,p.c);b.style.setProperty('--n',first?0:picks.indexOf(p));b.innerHTML='<span></span><small></small>';b.firstChild.textContent=p.name;b.lastChild.textContent=p.size+' min';b.setAttribute('aria-pressed',p.on);b.addEventListener('click',()=>{if(!p.on){p.c=freeColor();paintAs(b,p.c);}p.on=!p.on;b.setAttribute('aria-pressed',p.on);buzz(8);snd(p.on?'add':'tap');picked();});first?$('#ideas').prepend(b):$('#ideas').append(b);}
function welcome(){picks=IDEAS.map(([name,size,eff],i)=>({name,size,eff,c:i%6,on:false}));$('#ideas').replaceChildren();picks.forEach(p=>idea(p));picked();$('#wi').value='';W.hidden=false;lock(true);if(!calm)W.animate([{opacity:0},{opacity:1}],{duration:260});}
const lock=v=>{$$('.pg').forEach(p=>p.inert=v);$('#bar').inert=v;};
function leave(){lock(false);if(calm||W.hidden){W.hidden=true;return;}W.animate([{transform:'none',opacity:1},{transform:'translateY(-8%) scale(1.03)',opacity:0}],{duration:340,easing:'cubic-bezier(.4,0,.6,1)'}).onfinish=()=>{W.hidden=true;};}
$('#wi').addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing)return;e.preventDefault();ownPick();});
function ownPick(){const v=$('#wi').value.trim();if(!v)return;const q=parse(v),p={name:q.name,size:q.size||guess(q.name)||10,eff:2,due:q.due||0,c:freeColor(),on:true};picks.unshift(p);idea(p,true);$('#ideas').scrollTo({top:0,behavior:'smooth'});$('#wi').value='';buzz(8);snd('add');picked();}
$('#wi').addEventListener('blur',ownPick);
$('#wgo').addEventListener('click',()=>{const on=picks.filter(p=>p.on);if(!on.length)return;S.tasks=S.tasks.filter(t=>!t.sample);S.log=S.log.filter(l=>!l.sample);on.forEach((p,i)=>S.tasks.push({id:uid(),name:p.name,size:p.size,left:p.size,eff:p.eff,due:p.due||0,bite:p.size>=20,c:p.c}));const was=S.v2;S.v2=S.v3=1;S.mood=2;cur=null;easyUI();skip={};buzz(14);snd('go');leave();go('now');tip(was?3:1);still=false;val=1;setTo(15,{k:46,c:9});});
$('#wskip').addEventListener('click',()=>{S.v2=S.v3=1;snd('tap');leave();tip(3);redeal();});

function all(){if(S.mood!==1)S.mood=2;easyUI();soundUI();val=S.mins||15;shown=-1;face();const first=!S.v2&&!S.run&&S.tasks.every(t=>t.sample);if(first)welcome();else{leave();S.v2=1;const old=S.tip===3&&!S.v3&&!S.run&&order.length;S.v3=1;tip(old?'s':S.tip||(S.run?3:1));}modeUI();closeAll(0,true);if(tab==='things')list();if(tab==='found')found();if(S.run){seen=false;if(left()<=0)finish(true);else{beat();redeal();setTimeout(()=>S.run&&!seen&&chipOn(true),300);}}}
all();if(calm)$('#spl').remove();else{setTimeout(()=>$('#spl').remove(),1100);if(W.hidden&&!S.run)setTimeout(()=>{if(touched||!W.hidden)return;chase=0;const t0=performance.now(),f=n=>{const x=Math.min(1,(n-t0)/800);chase=(1-(1-x)**2)*74;glow=1-x;if(x===1||rolling){if(!rolling)chase=-1;face();return;}face();requestAnimationFrame(f);};requestAnimationFrame(f);},680);}
}
