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
   const score=(g.bends?0:-12)+g.bends*1.2+g.path.length*0.2+c.score*0.45;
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
   for(const[dx,dy]of DIRS){const nx=x+dx,ny=y+dy,k=ny*w+nx;
    if(!free(nx,ny)||rays.slice(i).some(s=>s.has(k)))continue;
    a.cells.unshift([nx,ny]);own[k]=i;again=true;break}})}
 return b;
}
/* try a few layouts and keep the most tangled one */
function generate(level){
 let best,bestScore=Infinity;
 const tries=level<10?1:4;
 for(let i=0;i<tries;i++){const b=build(level,i),none=new Set();
  const openShare=b.arrows.filter((_,k)=>canExit(b,k,none)).length/b.arrows.length;
  if(openShare<bestScore){best=b;bestScore=openShare}}
 return best;
}
function owners(b){if(!b._own){const m=new Map();b.arrows.forEach((a,i)=>a.cells.forEach(([x,y])=>m.set(y*b.w+x,i)));
 Object.defineProperty(b,'_own',{value:m})}return b._own}
function blocker(b,i,gone){const m=owners(b);
 for(const[x,y]of ray(b,b.arrows[i])){const o=m.get(y*b.w+x);if(o!==undefined&&!gone.has(o))return o}return -1}
function canExit(b,i,gone){return blocker(b,i,gone)<0}
const VERSION=3; /* bump when boards change, so half-cleared saves are not misapplied */
const api={VERSION,generate,settings,canExit,blocker,ray};
if(typeof module!=='undefined')module.exports=api;else root.Engine=api;
})(this);
