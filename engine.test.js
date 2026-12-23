const test=require('node:test'),assert=require('node:assert'),E=require('./engine.js');
const LV=[...Array(120).keys()].map(i=>i+1).concat([200,403,700,1000,5000]);
const boards=LV.map(n=>E.generate(n));
test('every level can be cleared',()=>{for(const b of boards){let left=b.arrows.map((_,i)=>i),gone=new Set();
 while(left.length){const f=left.filter(i=>E.canExit(b,i,gone));assert(f.length,'stuck at level '+b.level);f.forEach(i=>gone.add(i));left=left.filter(i=>!gone.has(i));}}});
test('arrows are valid paths inside the shape, no overlap, not self-blocking',()=>{for(const b of boards){const seen=new Set();
 for(const a of b.arrows){assert(a.cells.length>=2);a.cells.forEach(([x,y],k)=>{assert(b.mask[y][x]);assert(!seen.has(x+','+y));seen.add(x+','+y);
  if(k){const[p,q]=a.cells[k-1];assert.equal(Math.abs(p-x)+Math.abs(q-y),1);}});
  const h=a.cells.at(-1),n=a.cells.at(-2);assert.deepEqual(a.dir,[h[0]-n[0],h[1]-n[1]]);
  const own=new Set(a.cells.map(c=>c+''));for(const c of E.ray(b,a))assert(!own.has(c+''));}}});
test('same level gives same board',()=>assert.deepEqual(E.generate(57),E.generate(57)));
test('boards are dense, grow, and use several shapes',()=>{for(const b of boards){const m=b.mask.flat().filter(Boolean).length;
 assert(b.arrows.reduce((s,a)=>s+a.cells.length,0)/m>0.8,'sparse '+b.level);}
 assert(boards[99].arrows.length>boards[0].arrows.length*5);assert(new Set(boards.map(b=>b.shape)).size>=6);});
test('later levels start with a smaller share of free arrows',()=>{const share=n=>{const b=E.generate(n);return b.arrows.filter((_,i)=>E.canExit(b,i,new Set())).length/b.arrows.length};
 const avg=r=>r.reduce((s,n)=>s+share(n),0)/r.length;assert(avg([150,151,152,153,154])<avg([1,2,3,4,5]));});
const bends=a=>a.cells.slice(2).filter((c,k)=>(c[0]-a.cells[k+1][0])!==(a.cells[k+1][0]-a.cells[k][0])).length;
test('hard levels are mostly winding arrows, few straight ones',()=>{for(const n of [90,200,403,700]){const b=E.generate(n);
 const straight=b.arrows.filter(a=>!bends(a)).length/b.arrows.length,avg=b.arrows.reduce((s,a)=>s+bends(a),0)/b.arrows.length;
 assert(straight<0.12,n+' straight '+straight.toFixed(2));assert(avg>=3,n+' bends '+avg.toFixed(1));}});
test('neighbouring arrows point different ways, no big one-way patches',()=>{const D=[[1,0],[-1,0],[0,1],[0,-1]];
 for(const n of [30,90,200,205,403,700]){const b=E.generate(n),own=new Map();b.arrows.forEach((a,i)=>a.cells.forEach(([x,y])=>own.set(x+','+y,i)));
  let same=0,tot=0;const near=b.arrows.map(()=>[]);
  for(const [k,i] of own){const[x,y]=k.split(',').map(Number);for(const[dx,dy]of[D[0],D[2]]){const j=own.get((x+dx)+','+(y+dy));if(j===undefined||j===i)continue;tot++;
   if(''+b.arrows[i].dir===''+b.arrows[j].dir){same++;near[i].push(j);near[j].push(i)}}}
  const seen=new Set();let patch=0;b.arrows.forEach((_,i)=>{if(seen.has(i))return;const q=[i];seen.add(i);let c=0;while(q.length){const k=q.pop();c+=b.arrows[k].cells.length;for(const j of near[k])if(!seen.has(j)){seen.add(j);q.push(j)}}patch=Math.max(patch,c)});
  assert(same/tot<0.33,n+' same-way '+(same/tot).toFixed(2));assert(patch/own.size<0.25,n+' patch '+(patch/own.size).toFixed(2));}});
