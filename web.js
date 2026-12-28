/* What the web version adds: home screen help, sharing, a screen that stays on, and working offline. */
{
const $=s=>document.querySelector(s),KEY='sliver.v1',iPhone=/iP(hone|ad|od)/.test(navigator.userAgent),onHome=navigator.standalone||matchMedia('(display-mode:standalone)').matches;
const home=location.href.split('#')[0].split('?')[0];
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY));}catch{return null;}};
let tt;function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2200);}
async function send(text){const url=home+'?r=friend';try{if(navigator.share){await navigator.share({title:'Sliver',text,url});return;}}catch(e){if(e.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(text+' '+url);toast('Link copied');}catch{toast(url);}}
$('#tell').addEventListener('click',()=>send('This picks what to do with the time you have. Spin it and see.'));
$('#brag').addEventListener('click',()=>{const n=+$('#fnum').textContent||0;send(n>1?`I got ${n} minutes back today. Sliver picked what to do.`:'Say how long you have and it picks what to do.');});

/* ---------- home screen ---------- */
let ask=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;});
const pack=o=>btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const box='<svg viewBox="0 0 24 24"><path d="M12 15V4M8 7.5L12 3.5l4 4M7 11H5v9h14v-9h-2"/></svg>';
function help(){const w=$('#insw'),l=$('#insl');l.replaceChildren();
  if(iPhone){w.textContent='It opens like an app and keeps your tasks safe.';l.innerHTML=`<li>Tap Share ${box}</li><li>Tap Add to Home Screen</li><li>Tap Add</li>`;const s=read();if(s)history.replaceState(null,'','#s='+pack({...s,run:null}));}
  else if(ask)w.textContent='It opens like an app and works offline.';
  else w.textContent='Open the menu in your browser and choose Install or Add to Home screen.';
  $('#insgo').textContent=ask?'Add it':'Got it';$('#ins').hidden=false;}
$('#put').addEventListener('click',help);if(onHome)$('#put').hidden=true;
$('#insgo').addEventListener('click',async()=>{$('#ins').hidden=true;/* leave the tasks in the address for a few minutes, in case they tap Share after closing this */if(location.hash)setTimeout(()=>history.replaceState(null,'',home),iPhone?180000:0);if(ask){ask.prompt();ask=null;}});
/* offer it once, after something is actually finished */
$('#nice').addEventListener('click',()=>{const s=read();if(!s||onHome||s.offered||!s.done)return;setTimeout(()=>{let o=0;try{o=localStorage.getItem('sliver.offered');localStorage.setItem('sliver.offered',1);}catch{}if(!o)help();},900);});

/* ---------- the screen stays on while a timer runs, and the tab shows the time ---------- */
let lock=null,run=null;const title=document.title;
async function awake(){try{if(run&&run.pause==null&&document.visibilityState==='visible'){lock??=await navigator.wakeLock?.request('screen');lock?.addEventListener('release',()=>{lock=null;},{once:true});}else{await lock?.release();lock=null;}}catch{}}
addEventListener('sliver:save',e=>{run=e.detail.run;awake();});document.addEventListener('visibilitychange',awake);
run=read()?.run||null;awake();
setInterval(()=>{if(!run){if(document.title!==title)document.title=title;return;}const s=Math.max(0,Math.ceil((run.pause??run.end-Date.now())/1000));document.title=`${s/60|0}:${String(s%60).padStart(2,'0')} Sliver`;},1000);
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator&&location.protocol==='https:'||location.hostname==='127.0.0.1')navigator.serviceWorker?.register('sw.js').catch(()=>{});
}
