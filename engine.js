/* Board generator and rules. Arrows are placed so that each one's exit ray is clear of all
   arrows placed before it; removing them in reverse order therefore always works. */
(function(root){
const DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const SHAPES={
 square:()=>true,
 circle:(u,v)=>u*u+v*v<=1.08,
 ring:(u,v)=>{const r=u*u+v*v;return r<=1.12&&r>=0.14},
 diamond:(u,v)=>Math.abs(u)+Math.abs(v)<=1.12,
 heart:(u,v)=>{const x=u*1.2,y=-v*1.15+0.15;return Math.pow(x*x+y*y-1,3)-x*x*y*y*y<=0.05},
 octagon:(u,v)=>Math.abs(u)+Math.abs(v)<=1.5,
 cross:(u,v)=>Math.abs(u)<=0.45||Math.abs(v)<=0.4,
 hourglass:(u,v)=>Math.abs(u)<=0.25+0.8*Math.abs(v)
};
const NAMES=Object.keys(SHAPES);
function settings(level){
 const w=Math.min(36,Math.floor(5+2.7*Math.sqrt(level)));
 return{w,h:Math.round(w*1.2),maxLen:Math.min(12,5+Math.floor(Math.sqrt(level)*0.45)),
  shape:level<4?'square':NAMES[(level-4)%NAMES.length]};
}
function ray(b,a){const out=[];let[x,y]=a.cells[a.cells.length-1];const[dx,dy]=a.dir;
 for(x+=dx,y+=dy;x>=0&&y>=0&&x<b.w&&y<b.h;x+=dx,y+=dy)out.push([x,y]);return out}
function build(level,salt){
 const s=settings(level),{w,h}=s,r=rng(level*7919+salt*104729+1);
 const mask=[...Array(h)].map((_,y)=>[...Array(w)].map((_,x)=>SHAPES[s.shape]((x+0.5)/w*2-1,(y+0.5)/h*2-1)));
 const b={level,w,h,shape:s.shape,mask,arrows:[]};
 const own=new Int32Array(w*h).fill(-1);
 const free=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&mask[y][x]&&own[y*w+x]<0;
 /* body grows backwards from the head: it hugs walls and other arrows, and turns rather than runs straight */
 function grow(c,len){
  const block=new Set();
  for(let x=c.x+c.d[0],y=c.y+c.d[1];x>=0&&y>=0&&x<w&&y<h;x+=c.d[0],y+=c.d[1])block.add(y*w+x);
  const path=[[c.x,c.y],[c.x-c.d[0],c.y-c.d[1]]],used=new Set(path.map(([x,y])=>y*w+x));
  const open=(x,y)=>free(x,y)&&!used.has(y*w+x)&&!block.has(y*w+x);
  let dir=[-c.d[0],-c.d[1]],bends=0,run=1;
  while(path.length<len){const[x,y]=path[path.length-1];
   let next,low=Infinity;
   for(const d of DIRS){const nx=x+d[0],ny=y+d[1];if(!open(nx,ny))continue;
    const straight=d[0]===dir[0]&&d[1]===dir[1];
    const room=DIRS.filter(([ex,ey])=>open(nx+ex,ny+ey)).length;
    const cost=room*0.8+(straight?run*1.0:0)+r()*2.6;
    if(cost<low){low=cost;next=d}}
   if(!next)break;
   if(next[0]===dir[0]&&next[1]===dir[1])run++;else{bends++;run=1}
   dir=next;path.push([x+dir[0],y+dir[1]]);used.add((y+dir[1])*w+x+dir[0])}
  return{path,bends};
 }
 for(;;){
  const cand=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!free(x,y))continue;
   for(const d of DIRS){if(!free(x-d[0],y-d[1]))continue;
    let cx=x+d[0],cy=y+d[1],depth=0,ok=true;
    while(cx>=0&&cy>=0&&cx<w&&cy<h){if(own[cy*w+cx]>=0){ok=false;break}cx+=d[0];cy+=d[1];depth++}
    if(ok)cand.push({x,y,d,score:depth+r()*4})}}
  if(!cand.length)break;
  cand.sort((p,q)=>q.score-p.score);
  /* grow several possible arrows and keep the most winding one */
  let pick;
  for(let t=0;t<14;t++){
   const c=cand[Math.floor(r()*r()*Math.min(cand.length,40))];
   const g=grow(c,4+Math.floor(r()*(s.maxLen-3)));
   let alike=0;for(const[x,y]of g.path)for(const[dx,dy]of DIRS){if(x+dx<0||x+dx>=w)continue;const o=own[(y+dy)*w+x+dx];
    if(o>=0&&b.arrows[o].dir[0]===c.d[0]&&b.arrows[o].dir[1]===c.d[1])alike++}
   const score=(g.bends?0:-12)+g.bends*1.2+g.path.length*0.2+c.score*0.45-alike/g.path.length*4;
   if(!pick||score>pick.score)pick={c,path:g.path,score};
  }
  const id=b.arrows.length,path=pick.path.reverse();
  path.forEach(([x,y])=>own[y*w+x]=id);
  b.arrows.push({cells:path,dir:pick.c.d});
 }
 /* stretch tails into leftover cells without breaking the ordering rule */
 const rays=b.arrows.map(a=>new Set(ray(b,a).map(([x,y])=>y*w+x)));
 for(let again=true;again;){again=false;
  b.arrows.forEach((a,i)=>{const[x,y]=a.cells[0];
   const[px,py]=a.cells[1],turns=(px===x?1:0); /* bend the tail where possible */
   for(const[dx,dy]of[...DIRS].sort((p,q)=>Math.abs(q[1-turns])-Math.abs(p[1-turns]))){const nx=x+dx,ny=y+dy,k=ny*w+nx;
    if(!free(nx,ny)||rays.slice(i).some(s=>s.has(k)))continue;
    a.cells.unshift([nx,ny]);own[k]=i;again=true;break}})}
 return b;
}
/* Leftover spots become tiny straight stubs. Join each onto a neighbouring tail when the board stays solvable. */
function solvable(b){const gone=new Set();for(let more=true;more;){more=false;
 b.arrows.forEach((_,i)=>{if(!gone.has(i)&&canExit(b,i,gone)){gone.add(i);more=true}})}return gone.size===b.arrows.length}
const straight=c=>c.every(p=>p[0]===c[0][0])||c.every(p=>p[1]===c[0][1]);
function join(src){
 const b={...src};
 for(let i=b.arrows.length-1;i>=0;i--){const stub=b.arrows[i];if(stub.cells.length>3||!straight(stub.cells))continue;
  search:for(const cells of[stub.cells,stub.cells.slice().reverse()])for(const host of b.arrows){
   const[x,y]=host.cells[0],[ex,ey]=cells[cells.length-1];
   if(host===stub||Math.abs(x-ex)+Math.abs(y-ey)!==1)continue;
   const joined={cells:cells.concat(host.cells),dir:host.dir},own=new Set(joined.cells.map(([p,q])=>q*b.w+p));
   if(ray(b,joined).some(([p,q])=>own.has(q*b.w+p)))continue;
   const next={...b,arrows:b.arrows.filter(o=>o!==stub).map(o=>o===host?joined:o)};
   if(solvable(next)){b.arrows=next.arrows;break search}}
  }
 return{...b}; /* drop the cached cell map, arrow numbers have changed */
}
/* Growth alone leaves whole patches pointing one way, which then peel off as one channel. Turn arrows
   end for end wherever that mixes neighbours better, keeping only turns that leave the board solvable. */
function mix(b){
 const at=new Map();b.arrows.forEach((a,i)=>a.cells.forEach(([x,y])=>at.set(y*b.w+x,i)));
 const touch=b.arrows.map((a,i)=>{const out=[];for(const[x,y]of a.cells)for(const[dx,dy]of DIRS){
  if(x+dx<0||x+dx>=b.w)continue;const j=at.get((y+dy)*b.w+x+dx);if(j!==undefined&&j!==i)out.push(j)}return out});
 const same=(i,d)=>touch[i].reduce((n,j)=>n+(b.arrows[j].dir[0]===d[0]&&b.arrows[j].dir[1]===d[1]?1:0),0);
 for(let pass=0,changed=true;changed&&pass<8;pass++){changed=false;
  [...b.arrows.keys()].sort((i,j)=>pass%2?i-j:j-i).forEach(i=>{const a=b.arrows[i],[p,q]=a.cells,dir=[p[0]-q[0],p[1]-q[1]];
   const d=same(i,dir)-same(i,a.dir);if(d>0||(d===0&&(pass>2||!same(i,dir))))return;
   const turned={cells:a.cells.slice().reverse(),dir};
   const own=new Set(a.cells.map(([x,y])=>y*b.w+x));
   if(ray(b,turned).some(([x,y])=>own.has(y*b.w+x)))return;
   b.arrows[i]=turned;if(solvable(b))changed=true;else b.arrows[i]=a});
 }
 /* then break up whatever one-way patch is still the biggest */
 const biggest=()=>{const seen=new Set();let top=[],size=0;b.arrows.forEach((_,i)=>{if(seen.has(i))return;const q=[i];seen.add(i);let n=0;
  for(let k=0;k<q.length;k++){const a=b.arrows[q[k]];n+=a.cells.length;for(const j of touch[q[k]]){const o=b.arrows[j].dir;
   if(!seen.has(j)&&o[0]===a.dir[0]&&o[1]===a.dir[1]){seen.add(j);q.push(j)}}}
  if(n>size){size=n;top=q}});return{top,size}};
 const cells=b.arrows.reduce((n,a)=>n+a.cells.length,0);
 for(let again=true;again;){again=false;const now=biggest();if(now.size<cells*0.18)break;
  for(const i of now.top){const a=b.arrows[i],[p,q]=a.cells,turned={cells:a.cells.slice().reverse(),dir:[p[0]-q[0],p[1]-q[1]]};
   const own=new Set(a.cells.map(([x,y])=>y*b.w+x));
   if(same(i,turned.dir)>same(i,a.dir)+1||ray(b,turned).some(([x,y])=>own.has(y*b.w+x)))continue;
   b.arrows[i]=turned;if(biggest().size<now.size&&solvable(b)){again=true;break}b.arrows[i]=a}}
 return b;
}
/* grow tails into the remaining gaps, keeping only growth that leaves the board solvable */
function fill(b){
 const used=new Set();b.arrows.forEach(a=>a.cells.forEach(([x,y])=>used.add(y*b.w+x)));
 for(let again=true;again;){again=false;
  b.arrows.forEach(a=>{const[x,y]=a.cells[0],turns=a.cells[1][0]===x?1:0;
   for(const[dx,dy]of[...DIRS].sort((p,q)=>Math.abs(q[1-turns])-Math.abs(p[1-turns]))){const nx=x+dx,ny=y+dy,k=ny*b.w+nx;
    if(nx<0||ny<0||nx>=b.w||ny>=b.h||!b.mask[ny][nx]||used.has(k)||ray(b,a).some(([p,q])=>q*b.w+p===k))continue;
    a.cells.unshift([nx,ny]);delete b._own;const c={...b};
    if(solvable(c)){used.add(k);again=true;break}a.cells.shift()}})}
 return{...b};
}
/* Fill the gaps left over with short arrows, bent where there is room. A lone empty cell borrows the
   tail cell of a neighbouring arrow. Every addition must leave the board solvable. */
function plug(src){
 const b={...src,arrows:src.arrows.map(a=>({cells:a.cells.slice(),dir:a.dir}))};
 const at=new Map();b.arrows.forEach((a,i)=>a.cells.forEach(([x,y])=>at.set(y*b.w+x,i)));
 const inside=(x,y)=>x>=0&&y>=0&&x<b.w&&y<b.h&&b.mask[y][x];
 const empty=(x,y)=>inside(x,y)&&!at.has(y*b.w+x);
 const alike=a=>a.cells.reduce((n,[x,y])=>n+DIRS.filter(([dx,dy])=>{const j=inside(x+dx,y+dy)?at.get((y+dy)*b.w+x+dx):undefined;
  return j!==undefined&&b.arrows[j].dir[0]===a.dir[0]&&b.arrows[j].dir[1]===a.dir[1]}).length,0);
 const arrow=cells=>{const[p,q]=cells.slice(-2),a={cells,dir:[q[0]-p[0],q[1]-p[1]]},own=new Set(cells.map(([x,y])=>y*b.w+x));
  return ray(b,a).some(([x,y])=>own.has(y*b.w+x))?null:a};
 /* add the first workable choice, least like its neighbours first; donor gives up its tail cell */
 function place(paths,donor){
  const list=paths.flatMap(p=>[arrow(p),arrow(p.slice().reverse())]).filter(Boolean).map(a=>({a,n:alike(a)})).sort((p,q)=>p.n-q.n);
  const tail=donor===undefined?null:b.arrows[donor].cells.shift();
  for(const{a}of list){b.arrows.push(a);if(solvable({...b})){a.cells.forEach(([x,y])=>at.set(y*b.w+x,b.arrows.length-1));return true}b.arrows.pop()}
  if(tail)b.arrows[donor].cells.unshift(tail);
  return false;
 }
 const near=([x,y])=>DIRS.map(([dx,dy])=>[x+dx,y+dy]);
 for(const size of[3,2])for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++){if(!empty(x,y))continue;
  let paths=[[[x,y]]];
  for(let n=1;n<size;n++)paths=paths.flatMap(p=>near(p[p.length-1]).filter(([i,j])=>empty(i,j)&&!p.some(c=>c[0]===i&&c[1]===j)).map(c=>p.concat([c])));
  if(size===3){const bent=paths.filter(p=>p[0][0]!==p[2][0]&&p[0][1]!==p[2][1]);if(bent.length&&place(bent))continue}
  place(paths);
 }
 for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++){if(!empty(x,y))continue;
  for(const[i,j]of near([x,y])){const o=inside(i,j)?at.get(j*b.w+i):undefined;if(o===undefined)continue;
   const c=b.arrows[o].cells;if(c.length<3||c[0][0]!==i||c[0][1]!==j)continue;
   if(place([[[x,y],[i,j]]],o))break}
 }
 return b;
}
/* try a few layouts, most tangled first, and finish them until one has no large one-way patch */
function generate(level){
 const tries=level<10?1:4,layouts=[],none=new Set();
 for(let i=0;i<tries;i++){const b=build(level,i);
  layouts.push({b,open:b.arrows.filter((_,k)=>canExit(b,k,none)).length/b.arrows.length})}
 layouts.sort((p,q)=>p.open-q.open);
 let best,low=Infinity;
 for(const{b}of layouts.slice(0,3)){const done=mix(fill(plug(mix(join(b))))),share=patchShare(done);
  if(share<low){best=done;low=share}
  if(low<0.2)break}
 return best;
}
/* share of the board covered by the biggest group of touching arrows that point the same way */
function patchShare(b){
 const at=new Map();b.arrows.forEach((a,i)=>a.cells.forEach(([x,y])=>at.set(x+','+y,i)));
 const seen=new Set();let top=0;
 b.arrows.forEach((_,i)=>{if(seen.has(i))return;const q=[i];seen.add(i);let n=0;
  for(let k=0;k<q.length;k++){const a=b.arrows[q[k]];n+=a.cells.length;
   for(const[x,y]of a.cells)for(const[dx,dy]of DIRS){const j=at.get((x+dx)+','+(y+dy));
    if(j!==undefined&&!seen.has(j)&&b.arrows[j].dir[0]===a.dir[0]&&b.arrows[j].dir[1]===a.dir[1]){seen.add(j);q.push(j)}}}
  top=Math.max(top,n)});
 return top/at.size;
}
function owners(b){if(!b._own){const m=new Map();b.arrows.forEach((a,i)=>a.cells.forEach(([x,y])=>m.set(y*b.w+x,i)));
 Object.defineProperty(b,'_own',{value:m})}return b._own}
function blocker(b,i,gone){const m=owners(b);
 for(const[x,y]of ray(b,b.arrows[i])){const o=m.get(y*b.w+x);if(o!==undefined&&!gone.has(o))return o}return -1}
function canExit(b,i,gone){return blocker(b,i,gone)<0}
const VERSION=5; /* bump when boards change, so half-cleared saves are not misapplied */
const api={VERSION,generate,settings,canExit,blocker,ray};
if(typeof module!=='undefined')module.exports=api;else root.Engine=api;
})(this);
