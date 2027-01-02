// ---- Puzzle -------------------------------------------------------------------------------------------------
// A puzzle's id is part of every shared link and saved room, so ids never change. 0-5 are the themed grids.
const BOOKS=PUZZLES.map(p=>({...p,h:p.rows.length,w:p.rows[0].length,words:fromRows(p)})),ALL=[...BOOKS,...THEMED.map(([title,words],id)=>({id,title,words,w:13,h:13}))];
function fromRows(p){
 const at=(r,c)=>(p.rows[r]||'')[c]||'.',o=[];let n=0;
 for(let r=0;r<p.rows.length;r++)for(let c=0;c<p.rows[0].length;c++){
  if(at(r,c)=='.')continue;
  const a=at(r,c-1)=='.'&&at(r,c+1)!='.',d=at(r-1,c)=='.'&&at(r+1,c)!='.';if(!a&&!d)continue;n++;
  for(const v of [0,1])if(v?d:a){let s='';for(let j=0,x;(x=v?at(r+j,c):at(r,c+j))!='.';j++)s+=x;o.push({a:s,r,c,d:v,n,q:(v?p.down:p.across)[n]})}
 }
 return o.sort((x,y)=>x.d-y.d||x.n-y.n);
}
const store={get(k){try{return localStorage.getItem(k)}catch(e){}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const [,HR,HN]=location.hash.match(/^#([a-z0-9]{8,20})(?:\.(\d+))?$/)||[];
// Links made before there was a picker have no number and mean puzzle 0. New visitors get the first full puzzle.
const Z=ALL.find(p=>p.id==(HR?HN||0:ALL[0].id))||ALL[0],N=Z.id,P=Z.words,$=id=>document.getElementById(id);
const C={},W={},V={},bad=new Set;  // By square: element, the words through it, its saved letter, and squares marked wrong.
let me=store.get('me');
if(!me){me=Math.random().toString(36).slice(2);store.set('me',me)}
const REVEALED='revealed';  // Saved in place of a player's id when a letter was revealed.
const room=HR||(Math.random().toString(36).slice(2)+'00000000').slice(0,10),link=n=>'#'+room+(n?'.'+n:'');
history.replaceState(0,'',link(N));
addEventListener('hashchange',()=>location.reload());
const touch=matchMedia('(pointer:coarse)').matches,DIR=['Across','Down'];

let w=P[0],i=0,out={},touched=false,loaded=false,wasSolved=false,listed=null,left=false;
let friends=[];  // Where other players are right now: {k: square, d: direction}.
const ch=k=>V[k]?.ch||'',full=p=>p.k.every(ch),solved=()=>P.every(p=>p.k.every((k,j)=>ch(k)==p.a[j]));
const answer=k=>{const p=W[k][0];return p.a[p.k.indexOf(k)]};

for(const p of P){
 p.k=[...p.a].map((_,j)=>(p.r+(p.d?j:0))+'_'+(p.c+(p.d?0:j)));
 for(const k of p.k)(W[k]??=[]).push(p);
 const l=p.li=document.createElement('li'),b=document.createElement('b'),s=document.createElement('span');
 b.textContent=p.n;s.textContent=p.q;l.append(b,s);$(p.d?'D':'A').append(l);
 l.onclick=()=>{showList(false);enter(p);focus()};
}
// Clues that name other entries, such as "See 17-Across" or "With 5- and 9-Down", light those entries up too.
for(const p of P){
 p.refs=[];
 for(const m of p.q.matchAll(/((?:\d+-?(?:,? and |,? or |, ?|\/))*\d+)-(Across|Down)/gi))for(const n of m[1].match(/\d+/g)){
  const o=P.find(x=>x.n==n&&DIR[x.d].toLowerCase()==m[2].toLowerCase());if(o&&o!=p)p.refs.push(o);
 }
}
const grid=$('grid');
grid.style.setProperty('--w',Z.w);grid.style.setProperty('--h',Z.h);grid.classList.toggle('full',!!Z.rows);
for(let r=0;r<Z.h;r++)for(let c=0;c<Z.w;c++){
 const k=r+'_'+c,e=document.createElement('div');grid.append(e);
 if(!W[k]){if(Z.rows)e.className='x';continue}
 const s=P.find(p=>p.r==r&&p.c==c);
 e.className='s'+(Z.shade?.includes(k)?' shade':'');e.innerHTML=(s?'<small>'+s.n+'</small>':'')+'<span></span>';C[k]=e;
 e.onclick=()=>{if(w.k[i]==k)flip();else go(k,w.d);focus()};
}

// ---- Moving around ------------------------------------------------------------------------------------------
function focus(){left=false;grid.focus({preventScroll:true})}
function at(p,j){w=p;i=j;touched=true;draw();moved()}
function go(k,d){const p=W[k].find(p=>p.d==d)||W[k][0];at(p,p.k.indexOf(k))}
function enter(p){at(p,Math.max(0,p.k.findIndex(k=>!ch(k))))}
function flip(){const k=w.k[i],o=W[k].find(p=>p!=w);if(o)at(o,o.k.indexOf(k))}
// The next clue that still has empty squares, or simply the next clue when everything is filled in.
function hop(by){
 const s=P.indexOf(w),L=P.length,pick=test=>{for(let j=1;j<L;j++){const p=P[(s+by*j+L*j)%L];if(test(p))return p}};
 enter(pick(p=>!full(p))||pick(()=>true)||w);
}
// An arrow across the current word turns to face that way first. An arrow along it moves, jumping over black squares.
function arrow(d,by){
 const k=w.k[i];
 if(w.d!=d&&W[k].some(p=>p.d==d))return go(k,d);
 let [r,c]=k.split('_').map(Number);
 do{if(d)r+=by;else c+=by}while(r>=0&&c>=0&&r<Z.h&&c<Z.w&&!C[r+'_'+c]);
 if(C[r+'_'+c])go(r+'_'+c,d);
}

// ---- Letters ------------------------------------------------------------------------------------------------
function put(k,c,by=me){
 if(ch(k)==c)return;  // Retyping a letter keeps whoever entered it first.
 V[k]={ch:c,by};bad.delete(k);out[k]={k,ch:c,by};
}
function type(c){
 if(wasSolved)return;
 const k=w.k[i],had=ch(k),gap=w.k.findIndex((k,j)=>j>i&&!ch(k)),first=w.k.findIndex((k,j)=>j!=i&&!ch(k));
 put(k,c);sync();
 if(had&&i<w.k.length-1)at(w,i+1);            // Typing over a word: go square by square.
 else if(gap>0)at(w,gap);                     // Otherwise skip letters that are already there,
 else if(first>=0)at(w,first);                // then go back for any gap left in the word,
 else if(P.some(p=>!full(p)))hop(1);          // then move on to the next unfinished clue.
 else draw();
 finish(true);
}
function back(){
 if(wasSolved)return;
 if(!ch(w.k[i])){
  if(i)i--;else{w=P[(P.indexOf(w)+P.length-1)%P.length];i=w.k.length-1}
 }
 put(w.k[i],'');sync();at(w,i);
}
function finish(mine){
 const s=solved();
 if(s&&!wasSolved){
  wasSolved=true;draw();
  if(loaded)ask('Congratulations!','<p>You solved <b></b> together. Your time was '+clock()+'.</p>',['Done']).then(focus),$('db').querySelector('b').textContent=Z.title;
 }else if(!s){
  wasSolved=false;
  if(mine&&P.every(full))ask('So close!','<p>The grid is full, but at least one square is wrong. Check the puzzle to see which.</p>',['Keep trying']).then(focus);
 }
}
async function act(what,scope){
 const every=scope=='puzzle',ks=every?Object.keys(C):scope=='word'?w.k:[w.k[i]];
 if(what=='check'){
  const wrong=ks.filter(k=>ch(k)&&ch(k)!=answer(k)),any=ks.some(ch);wrong.forEach(k=>bad.add(k));draw();
  toast(!any?'Nothing to check yet':wrong.length?wrong.length+(wrong.length>1?' squares are wrong':' square is wrong'):'No mistakes');
 }
 if(what=='reveal'&&(!every||await ask('Reveal the whole puzzle?','<p>This fills in every answer for you and your friend.</p>',['Cancel','Reveal']))){
  for(const k of ks)if(ch(k)!=answer(k))put(k,answer(k),REVEALED);
  draw();sync();finish(!every);
 }
 if(what=='clear'&&(!every||await ask('Clear the whole puzzle?','<p>This erases every letter, including your friend’s. It can’t be undone.</p>',['Cancel','Clear']))){
  for(const k of ks)put(k,'');
  if(every){secs=0;tick(0);at(P[0],0)}wasSolved=false;draw();sync();
 }
 focus();
}

// ---- Drawing ------------------------------------------------------------------------------------------------
function draw(){
 const here=w.k[i],ref=new Set(w.refs.flatMap(p=>p.k));
 const theirs=new Set(friends.map(f=>f.k)),word=friends.map(f=>W[f.k].find(p=>p.d==f.d)||W[f.k][0]),near=new Set(word.flatMap(p=>p.k));
 $('friend').textContent=word.length?'Friend on '+word.map(p=>p.n+DIR[p.d][0]).join(', '):'Friend';
 for(const k in C){
  const e=C[k],v=V[k]||{},t=e.classList,c=v.ch||'';if(e.lastChild.textContent!=c)e.lastChild.textContent=c;
  t.toggle('them',!!c&&v.by!=me&&v.by!=REVEALED);t.toggle('rev',!!c&&v.by==REVEALED);t.toggle('bad',bad.has(k));
  t.toggle('ref',ref.has(k));t.toggle('word',w.k.includes(k));t.toggle('cur',k==here);
  t.toggle('near',near.has(k));t.toggle('theirs',theirs.has(k));
 }
 const cross=W[here].find(p=>p!=w);
 for(const p of P){const t=p.li.classList;t.toggle('done',full(p));t.toggle('on',p==w);t.toggle('cross',p==cross);t.toggle('ref',w.refs.includes(p));t.toggle('theirs',word.includes(p))}
 const spot=w.n+DIR[w.d]+i;
 if(spot==listed)return;  // Only a move scrolls things, so a friend's letter arriving never does.
 listed=spot;
 $('num').textContent=w.n+DIR[w.d][0];$('text').textContent=w.q;$('clue').classList.toggle('long',w.q.length>90);$('clue').scrollTop=0;
 $('say').textContent=w.n+' '+DIR[w.d]+', '+w.q+'. Letter '+(i+1)+' of '+w.a.length+', '+(ch(here)||'empty');
 for(const p of [w,cross])if(p){const l=p.li,o=l.parentNode;if(l.offsetTop<o.scrollTop||l.offsetTop+l.offsetHeight>o.scrollTop+o.clientHeight)o.scrollTop=l.offsetTop-l.offsetHeight}
 const s=$('stage');if(s.scrollHeight>s.clientHeight||s.scrollWidth>s.clientWidth)C[here].scrollIntoView({block:'nearest',inline:'nearest'});
}
function showList(on){document.body.classList.toggle('list',on);$('list').setAttribute('aria-pressed',on);$('list').textContent=on?'Grid':'Clues';if(on)w.li.scrollIntoView({block:'center'})}
let hush;function toast(t){$('toast').textContent=t;$('toast').classList.add('on');clearTimeout(hush);hush=setTimeout(()=>$('toast').classList.remove('on'),2200)}
// Resolves true only when the last button is pressed. `html` is always fixed text from this file.
function ask(title,html,buttons){
 const d=$('dlg'),f=d.querySelector('form');if(d.open)d.close();
 $('dt').textContent=title;$('db').innerHTML=html;d.returnValue='';
 f.replaceChildren(...buttons.map((t,j)=>{const b=document.createElement('button');b.textContent=t;b.value=j==buttons.length-1?'yes':'';return b}));
 d.showModal();f.lastChild.focus();
 return new Promise(done=>{d.onclose=()=>done(d.returnValue=='yes')});
}

// ---- Keyboard, buttons and menus ----------------------------------------------------------------------------
const MOVE={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[1,-1],ArrowDown:[1,1]};
document.addEventListener('keydown',e=>{
 const on=document.activeElement,K=e.key;
 if(K=='Escape'&&closeMenus())return focus();
 if($('dlg').open||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||on!=grid&&on!=document.body)return;
 if(K=='Escape'){left=true;grid.blur();return}
 if(K=='Tab'&&left)return;  // After Escape, Tab walks through the page's buttons as usual.
 if(MOVE[K])arrow(...MOVE[K]);
 else if(K=='Tab'||K=='Enter')hop(e.shiftKey?-1:1);
 else if(K==' ')flip();
 else if(K=='Backspace')back();
 else if(K=='Delete'){if(!wasSolved){put(w.k[i],'');sync();draw()}}
 else if(K=='Home')at(w,0);
 else if(K=='End')at(w,w.k.length-1);
 else if(/^[a-z]$/i.test(K))type(K.toUpperCase());
 else return;
 e.preventDefault();if(on!=grid)focus();
});
grid.addEventListener('focus',()=>{left=false});
for(const row of ['QWERTYUIOP','ASDFGHJKL','ZXCVBNM⌫']){
 const d=document.createElement('div');$('keys').append(d);
 for(const c of row){
  const b=document.createElement('button'),s=document.createElement('span'),hit=()=>c=='⌫'?back():type(c);
  s.textContent=c;b.append(s);d.append(b);b.tabIndex=-1;if(c=='⌫'){b.className='wide';b.setAttribute('aria-label','Delete')}
  // Acting on press, not release, keeps up with fast two-thumb typing.
  b.onpointerdown=e=>{if(!e.button)hit()};b.onclick=e=>{if(!e.detail)hit()};
 }
}
$('keys').onmousedown=e=>e.preventDefault();
$('prev').onclick=()=>{hop(-1);focus()};$('next').onclick=()=>{hop(1);focus()};$('clue').onclick=()=>{flip();focus()};
$('list').onclick=()=>showList(!document.body.classList.contains('list'));
const menus=[...document.querySelectorAll('details')],closeMenus=but=>menus.filter(m=>m.open&&m!=but).map(m=>m.open=false).length;
document.addEventListener('click',e=>{
 closeMenus(e.target.closest('details'));
 const b=e.target.closest('[data-do]');if(b){closeMenus();act(...b.dataset.do.split(' '))}
});
$('share').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);toast('Link copied. Send it to your friend.')}catch(e){toast('Copy the address from your browser’s address bar.')}focus()};
$('help').onclick=()=>ask('How to play',(touch?'<p>Tap a square to pick it, and tap it again to switch between Across and Down. Tapping the clue does the same. Use ‹ and › to move between clues.</p>':
 '<dl><dt>Arrows</dt><dd>Move, or turn to face that way</dd><dt>Tab</dt><dd>Next unfinished clue</dd><dt>Shift + Tab</dt><dd>Previous unfinished clue</dd><dt>Space</dt><dd>Switch Across and Down</dd><dt>Backspace</dt><dd>Erase and step back</dd><dt>Esc, then Tab</dt><dd>Leave the grid for the page’s buttons</dd></dl>')+
 '<p>Your letters are plain, and your friend’s are <b class="them">pink</b>. A pink outline shows the square your friend is on right now. Revealed squares have a red corner.</p><p>Letters save as you go. Share the link to solve together.</p>',['Got it']).then(focus);

for(const [label,list] of [['Full puzzles',BOOKS],['Themed word grids',ALL.filter(p=>!p.rows)]])if(list.length){
 const g=document.createElement('optgroup');g.label=label;$('pick').append(g);
 for(const p of list)g.append(new Option(p.title+(p.rows?' ('+p.w+'×'+p.h+')':''),p.id,false,p==Z));
}
$('pick').onchange=e=>{location.hash=link(+e.target.value)};
if(Z.source){
 const a=(t,u)=>{const e=document.createElement('a');e.textContent=t;e.href=u;e.target='_blank';e.rel='noopener';return e};
 $('author').textContent='By '+Z.author;
 $('by').append('By '+Z.author+'. ',a('Original puzzle',Z.source),'. '+Z.copyright.replace(/\.? *CC BY 4\.0 License\.?/,'')+', ',a('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'),'. Converted for this site.');
}

// ---- Timer: this player's own time, counted only while the puzzle is on screen ------------------------------
const TK='time:'+room+'.'+N;let secs=+store.get(TK)||0;
const clock=()=>{const h=secs/3600|0,m=(secs/60|0)%60,s=String(secs%60).padStart(2,0);return h?h+':'+String(m).padStart(2,0)+':'+s:m+':'+s};
function tick(by){secs+=by;$('timer').textContent=clock();if(by||!secs)store.set(TK,secs)}
setInterval(()=>{if(loaded&&!document.hidden&&!wasSolved&&!$('dlg').open)tick(1)},1000);

// ---- Saving and sharing -------------------------------------------------------------------------------------
const API='/api/cells?room='+(N?room.slice(0,16)+'p'+N:room);
// Each player's position is saved when it changes, and every 8 seconds to show they're still here. Anyone not heard
// from in 20 seconds is treated as gone. While a friend is here we ask for news every second, otherwise every three.
// After five minutes without a touch or key, a player counts as away, so a forgotten tab doesn't use up the database.
let busy=false,again=false,asked=0,active=Date.now(),told='',toldAt=0,nudge;
const away=()=>Date.now()-active>3e5;
function moved(){active=Date.now();clearTimeout(nudge);nudge=setTimeout(sync,100)}
for(const t of ['pointerdown','keydown'])addEventListener(t,()=>{active=Date.now()},true);
async function call(body){
 const o=body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'};
 const r=await fetch(API,{...o,signal:AbortSignal.timeout(8000)});if(!r.ok)throw 0;return r.json();
}
async function sync(){
 if(busy){again=true;return}busy=true;asked=Date.now();
 try{
  const sent=Object.values(out),k=w.k[i],spot=k+w.d,tell=!document.hidden&&!away()&&(spot!=told||asked-toldAt>8000);
  const all=await call(sent.length||tell?{cells:sent,by:me,...tell&&{at:{k,d:w.d}}}:null);
  if(tell){told=spot;toldAt=asked}
  for(const c of sent)if(out[c.k]==c)delete out[c.k];
  for(const k in all)if(C[k]&&!out[k]){if(all[k].ch!=ch(k))bad.delete(k);V[k]=all[k]}
  friends=Object.keys(all).filter(k=>k.startsWith('at_')&&k!='at_'+me&&all[k].age<2e4&&C[all[k].k]).map(k=>all[k]);
  $('status').textContent='Saved';$('status').className='';
  finish(false);
  if(!loaded&&!touched&&!wasSolved)enter(P.find(p=>!full(p))||w);else draw();
  loaded=true;
 }catch(e){$('status').textContent='Can’t reach the server. Retrying, so keep this page open.';$('status').className='err'}
 busy=false;if(again){again=false;sync()}
}
setInterval(()=>{if(!document.hidden&&Date.now()-asked>=(friends.length&&!away()?1000:3000))sync()},250);
function leave(){told='';navigator.sendBeacon?.(API,new Blob([JSON.stringify({by:me,at:null})],{type:'application/json'}))}
document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();else sync()});
addEventListener('pagehide',leave);
addEventListener('beforeunload',e=>{if(Object.keys(out).length)e.preventDefault()});
tick(0);draw();focus();sync();
