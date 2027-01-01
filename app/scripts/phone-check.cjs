/* Opens every page at each screen size and lists what is cut, overlapping or off the screen. Needs Playwright and `npm run build:artifact` first.
   node scripts/phone-check.cjs z,y,a,m,g     z = 280 px (a phone zoomed to 125%), y 320, a 360, m 390, g 430, t tablet, u desktop */
const {chromium}=require('playwright'),fs=require('fs');
const [,,kinds='a,m,w,t,l,n,d',only='',theme='light',out='']=process.argv;
const file=require('path').resolve(__dirname,'../dist-artifact/emerald.html');
let R='home quotation work work-printing work-ready work-done work-quote work-warehouse work-inhouse work-invoice work-clients work-documents work-failures workshop workshop-printers workshop-parts workshop-packing workshop-audit workshop-movements workshop-consumption workshop-prices calculator calculator-nexres calculator-settings nexder retail mauny mauny-daybook mauny-purchases mauny-finance mauny-goals mauny-accounts mauny-books mauny-gst mauny-reports alerts logs bin search settings settings-users settings-business'.split(' ');
if(only)R=only.split(',');
const V={z:[280,600,1],y:[320,640,1],g:[430,932,1],a:[360,740,1],m:[390,844,1],w:[700,900,1],t:[820,1180,1],l:[1180,820,1],n:[1024,768,0],d:[1440,900,0],u:[1225,660,0]};
if(out)fs.mkdirSync(out,{recursive:true});
const probe=()=>{
 const res=[],W=innerWidth,H=innerHeight,seen=new Set();
 const nm=e=>(e.tagName.toLowerCase()+' "'+(e.getAttribute('aria-label')||e.innerText||e.placeholder||'').trim().replace(/\s+/g,' ').slice(0,36)+'" .'+String(e.className.baseVal??e.className).slice(0,60));
 const add=(k,e,x='')=>{const s=k+' '+x+' '+nm(e);if(!seen.has(s)){seen.add(s);res.push(s)}};
 if(document.documentElement.scrollWidth>W+1)res.push('PAGE-OVERFLOW');
 const sc=document.querySelector('.page-scroll,[data-split-main]');if(sc&&sc.scrollWidth>sc.clientWidth+1)res.push('MAIN-OVERFLOW '+(sc.scrollWidth-sc.clientWidth));
 const vis=e=>{if(!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))return 0;const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&!e.closest('[aria-hidden=true],[inert],.sr-only,.doc-a4')};
 const scrollX=e=>{for(let p=e.parentElement;p;p=p.parentElement){const o=getComputedStyle(p).overflowX;if((o=='auto'||o=='scroll')&&p.scrollWidth>p.clientWidth+1)return p}};
 const clip=(e,r)=>{let q={left:r.left,top:r.top,right:r.right,bottom:r.bottom};for(let p=e.parentElement;p&&p.id!='app';p=p.parentElement){const c=getComputedStyle(p);if(c.position=='fixed')break;if(c.overflowX!='visible'||c.overflowY!='visible'){const b=p.getBoundingClientRect();q={left:Math.max(q.left,b.left),top:Math.max(q.top,b.top),right:Math.min(q.right,b.right),bottom:Math.min(q.bottom,b.bottom)}}}return q};
 const all=[...document.querySelectorAll('#app *')].filter(vis);
 for(const e of all){const cs=getComputedStyle(e),r=e.getBoundingClientRect();
  const own=[...e.childNodes].some(n=>n.nodeType==3&&n.data.trim());
  if(own&&parseFloat(cs.fontSize)<(matchMedia('(pointer:fine)').matches?10.9:innerWidth<340?11.4:11.9)&&!e.closest('.text-dock'))add('TINY',e,cs.fontSize);
  if((cs.overflowX=='hidden'||cs.overflowX=='clip')&&e.scrollWidth>e.clientWidth+1&&e.innerText?.trim()&&e.tagName!='MAIN')add('CLIPX',e,e.scrollWidth-e.clientWidth);
  if((cs.overflowY=='hidden')&&e.scrollHeight>e.clientHeight+2&&e.innerText?.trim()&&e.clientHeight>0&&!e.closest('.disc-x'))add('CLIPY',e,e.scrollHeight-e.clientHeight);
  if((own||/^(BUTTON|INPUT|SELECT|A)$/.test(e.tagName))&&(r.right>W+1||r.left<-1)&&!scrollX(e))add('OFFSCREEN',e,Math.round(r.right-W));
  if(own&&cs.whiteSpace!='nowrap')for(const n of e.childNodes)if(n.nodeType==3){const re=/[^\s\-–—\/·,.@_]+/g;let m;while(m=re.exec(n.data)){if(m[0].length<3)continue;const g=document.createRange();g.setStart(n,m.index);g.setEnd(n,m.index+m[0].length);const rs=[...g.getClientRects()];if(rs.length>1&&Math.abs(rs[0].top-rs.at(-1).top)>4)add('WORDBREAK',e,m[0])}}
  if(own&&cs.whiteSpace=='nowrap'){const p=e.parentElement.getBoundingClientRect(),g=document.createRange();g.selectNodeContents(e);const t=g.getBoundingClientRect();if(t.right>r.right+2&&cs.display!='inline')add('SPILL',e,Math.round(t.right-r.right))}
  if(e.tagName=='SELECT'){const c=document.createElement('canvas').getContext('2d');c.font=cs.font;const w=c.measureText(e.selectedOptions[0]?.text||'').width,av=e.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);if(w>av+1)add('SELECTCUT',e,(e.selectedOptions[0]?.text)+' '+Math.round(w-av))}
  if(e.tagName=='INPUT'&&/text|search|number|^$/.test(e.type)){const c=document.createElement('canvas').getContext('2d');c.font=cs.font;const v=e.value||e.placeholder,w=c.measureText(v).width,av=e.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);if(w>av+1&&v.length<30)add('INPUTCUT',e,v+' '+Math.round(w-av))}
 }
 const act=all.filter(e=>e.matches('button,a[href],input:not([type=hidden]),select,textarea,[role=button]')&&getComputedStyle(e).pointerEvents!='none');
 const coarse=matchMedia('(pointer:coarse)').matches;
 const B=act.map(e=>[e,clip(e,e.getBoundingClientRect()),e.getBoundingClientRect()]);
 for(let i=0;i<B.length;i++){const[e,r,o]=B[i];
  if(coarse&&(o.height<34||o.width<30)&&!/: in ₹/.test(e.getAttribute('aria-label')||'')&&!/^(checkbox|radio|color|file|range)$/.test(e.type)&&getComputedStyle(e).display!='inline')add('SMALLTAP',e,Math.round(o.width)+'x'+Math.round(o.height));
  if(coarse&&e.tagName=='BUTTON'&&o.height>o.width*1.5&&o.width<40)add('TALL',e,Math.round(o.width)+'x'+Math.round(o.height));
  for(let j=i+1;j<B.length;j++){const[f,s]=B[j];if(e.contains(f)||f.contains(e))continue;const x=Math.min(r.right,s.right)-Math.max(r.left,s.left),y=Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top);
   if(x>3&&y>3){const cx=Math.max(r.left,s.left)+x/2,cy=Math.max(r.top,s.top)+y/2;if(cx<0||cy<0||cx>W||cy>H)continue;const layer=q=>{for(;q;q=q.parentElement){const p=getComputedStyle(q).position;if(p=='fixed'||p=='sticky'||(p=='absolute'))return q}return null};if(layer(e)!==layer(f))continue;add('OVERLAP',e,'['+nm(f).slice(0,50)+'] '+Math.round(x)+'x'+Math.round(y))}}}
 for(const[e,r,o]of B){if(e.closest('.swipe'))continue;if(o.width>2&&r.right-r.left>0&&(r.right-r.left)<o.width-2)add('CROPPED',e,Math.round(o.width-(r.right-r.left)))}
 for(const e of all){const o=getComputedStyle(e);if(/auto|scroll/.test(o.overflowX)&&e.scrollWidth>e.clientWidth+2)add('HSCROLL',e,e.scrollWidth-e.clientWidth)}
 /* text over text */
 const T=all.filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.data.trim())&&e.tagName!='OPTION').map(e=>{const g=document.createRange();const n=[...e.childNodes].filter(n=>n.nodeType==3&&n.data.trim());g.setStartBefore(n[0]);g.setEndAfter(n.at(-1));return[e,clip(e,g.getBoundingClientRect())]}).filter(([e,r])=>r.top<H&&r.bottom>0);
 for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const[e,r]=T[i],[f,s]=T[j];if(e.contains(f)||f.contains(e))continue;const x=Math.min(r.right,s.right)-Math.max(r.left,s.left),y=Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top);if(x>3&&y>5){const cx=Math.max(r.left,s.left)+x/2,cy=Math.max(r.top,s.top)+y/2,h=document.elementFromPoint(cx,cy);if(h&&(e.contains(h)||f.contains(h))&&getComputedStyle(e).display!='inline'&&getComputedStyle(f).display!='inline')add('TEXTOVER',e,'['+nm(f).slice(0,50)+']')}}
 return res};
module.exports={probe,V,file};
if(require.main===module)(async()=>{const b=await chromium.launch(),agg={};const jobs=[];
for(const k of kinds.split(','))for(let i=0;i<2;i++)jobs.push([k,R.filter((_,j)=>j%2==i)]);
const work=async()=>{let J;while(J=jobs.shift()){const[k,rs]=J,[w,h,t]=V[k];
 const c=await b.newContext({viewport:{width:w,height:h},colorScheme:theme,hasTouch:!!t,isMobile:!!t});const p=await c.newPage();let cur='';
 p.on('pageerror',e=>console.log(k,cur,'ERR',e.message.slice(0,200)));
 await p.goto('file://'+file);await p.waitForTimeout(800);
 for(const r of rs){cur=r;await p.evaluate(r=>{location.hash='#'+r},r);await p.waitForTimeout(450);
  if((await p.evaluate(()=>document.body.innerText)).includes("doesn't exist"))console.log(k,r,'NOTFOUND');
  for(const x of await p.evaluate(probe))(agg[x]??=[]).push(k+':'+r);
  if(out)await p.screenshot({path:`${out}/${k}_${r}.png`});}
 await c.close()}};
await Promise.all([1,2,3,4].map(work));
const e=Object.entries(agg).sort((a,b)=>a[0]<b[0]?-1:1);console.log(e.length);for(const[x,l]of e)console.log(x,'<<',[...new Set(l)].slice(0,4).join(' '),l.length>4?'+'+(l.length-4):'');
await b.close()})();
