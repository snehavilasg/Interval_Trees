const $=i=>document.getElementById(i);
const INF=1e9,S=.55,ORG=20,D=800,sleep=ms=>new Promise(r=>setTimeout(r,ms));
const C={base:0x4f8cff,fresh:0xff4d8d,visit:0xffa726,skip:0x5b6684,found:0x2ecc71,del:0xff3b3b};
let root=null,uid=0,nodes=[],busy=false,q=null,drag=null;
const view=$('view');
if(typeof THREE==='undefined'){view.innerHTML='<p style="padding:20px">three.min.js did not load. Keep it in the same folder as index.html.</p>';throw new Error('three.js missing');}

// ---- interval tree: BST on low, augmented with max ----
const mx=n=>Math.max(n.hi,n.l?n.l.max:-INF,n.r?n.r.max:-INF);
function insert(n,iv){
  if(!n)return{...iv,id:++uid,max:iv.hi,l:null,r:null,st:'base'};
  if(iv.lo<n.lo)n.l=insert(n.l,iv);else n.r=insert(n.r,iv);
  n.max=mx(n);return n;
}
const minNode=n=>n.l?minNode(n.l):n;
function remove(n,lo,hi){
  if(!n)return null;
  if(n.lo===lo&&n.hi===hi){
    if(!n.l)return n.r;
    if(!n.r)return n.l;
    const s=minNode(n.r);n.lo=s.lo;n.hi=s.hi;n.r=remove(n.r,s.lo,s.hi);
  }else if(lo<n.lo)n.l=remove(n.l,lo,hi);else n.r=remove(n.r,lo,hi);
  n.max=mx(n);return n;
}
const ov=(n,a)=>n.lo<=a.hi&&a.lo<=n.hi;
function layout(){
  nodes=[];let i=0,h=0;
  (function w(n,d){if(!n)return;w(n.l,d+1);n.i=i++;n.d=d;h=Math.max(h,d);nodes.push(n);w(n.r,d+1);})(root,0);
  return h;
}

// ---- scene ----
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));view.appendChild(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,1,.1,300),group=new THREE.Group();
scene.add(new THREE.AmbientLight(0xffffff,.8));
const dl=new THREE.DirectionalLight(0xffffff,.8);dl.position.set(6,10,8);scene.add(dl);scene.add(group);
let th=.35,ph=1.2,rad=26;const tgt=new THREE.Vector3(),pan=new THREE.Vector3();
function resize(){const w=view.clientWidth||600,h=view.clientHeight||400;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
if(window.ResizeObserver)new ResizeObserver(resize).observe(view);addEventListener('resize',resize);
const fit=()=>{th=.35;ph=1.2;pan.set(0,0,0);rad=Math.max(22,nodes.length*1.3+12);};
const zoom=f=>rad=Math.min(90,Math.max(5,rad*f));
view.addEventListener('contextmenu',e=>e.preventDefault());
view.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,pan:e.button!==0||e.shiftKey};view.setPointerCapture(e.pointerId);});
view.addEventListener('pointermove',e=>{
  if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
  if(drag.pan){const k=rad*.0016,r=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),u=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);pan.addScaledVector(r,-dx*k).addScaledVector(u,dy*k);}
  else{th-=dx*.008;ph=Math.min(3,Math.max(.15,ph-dy*.008));}
});
view.addEventListener('pointerup',()=>drag=null);
view.addEventListener('wheel',e=>{e.preventDefault();zoom(1+Math.sign(e.deltaY)*.1);},{passive:false});

function label(t1,t2,sc=1){
  const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d');
  x.textAlign='center';x.fillStyle='#fff';x.font='bold 50px sans-serif';x.fillText(t1,128,t2?56:80);
  if(t2){x.fillStyle='#ffd08a';x.font='38px sans-serif';x.fillText(t2,128,108);}
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false}));
  s.scale.set(2.4*sc,1.2*sc,1);return s;
}
function build(){
  while(group.children.length)group.remove(group.children[0]);
  const h=layout(),n=nodes.length,fy=-(h*1.8)-3.5;
  tgt.set(0,fy/2+.5,2);
  const lm=new THREE.LineBasicMaterial({color:0x9fb0d8}),dm=new THREE.LineBasicMaterial({color:0x34456e,transparent:true,opacity:.7});
  const line=(a,b,m)=>group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),m));
  const grid=new THREE.GridHelper(ORG*2*S+4,22,0x3b4c78,0x1f2d4d);grid.position.set(0,fy,4);group.add(grid);
  for(let v=0;v<=40;v+=10){const t=label(String(v),'',.7);t.position.set((v-ORG)*S,fy+.3,-1.2);group.add(t);}
  nodes.forEach(o=>{
    o.p=new THREE.Vector3((o.i-(n-1)/2)*1.7,-o.d*1.8,0);
    o.sp=new THREE.Mesh(new THREE.SphereGeometry(.5,24,24),new THREE.MeshStandardMaterial({color:C[o.st]}));
    o.sp.position.copy(o.p);group.add(o.sp);
    const lb=label(`[${o.lo},${o.hi}]`,`max ${o.max}`);lb.position.set(o.p.x,o.p.y+1.05,0);group.add(lb);
    o.bar=new THREE.Mesh(new THREE.BoxGeometry((o.hi-o.lo)*S+.3,.2,.35),new THREE.MeshStandardMaterial({color:C[o.st]}));
    o.bar.position.set(((o.lo+o.hi)/2-ORG)*S,fy+.1,1+o.i*.5);group.add(o.bar);
    line(o.p,o.bar.position,dm);
  });
  nodes.forEach(o=>{if(o.l)line(o.p,o.l.p,lm);if(o.r)line(o.p,o.r.p,lm);});
  if(q){const w=new THREE.Mesh(new THREE.BoxGeometry((q.hi-q.lo)*S+.3,3,n*.5+2),new THREE.MeshBasicMaterial({color:0xffe066,transparent:true,opacity:.18,depthWrite:false}));
    w.position.set(((q.lo+q.hi)/2-ORG)*S,fy+1.5,1+(n-1)*.25);group.add(w);}
  paint();
}
function paint(){nodes.forEach(o=>{const c=C[o.st];o.sp.material.color.setHex(c);o.bar.material.color.setHex(c);o.sp.scale.setScalar(o.st==='visit'||o.st==='found'||o.st==='del'?1.3:1);});}
function loop(){requestAnimationFrame(loop);
  camera.position.set(tgt.x+pan.x+rad*Math.sin(ph)*Math.sin(th),tgt.y+pan.y+rad*Math.cos(ph),tgt.z+pan.z+rad*Math.sin(ph)*Math.cos(th));
  camera.lookAt(tgt.x+pan.x,tgt.y+pan.y,tgt.z+pan.z);renderer.render(scene,camera);}

// ---- operations ----
const logEl=$('log');
function log(t){const p=document.createElement('p');p.textContent=t;logEl.appendChild(p);logEl.scrollTop=logEl.scrollHeight;}
const clearStates=()=>nodes.forEach(o=>o.st='base');
const num=id=>{const v=parseInt($(id).value,10);return isNaN(v)?null:Math.min(40,Math.max(0,v));};
const bad=(a,b)=>a===null||b===null||a>b;
const tag=o=>`[${o.lo},${o.hi}]`;

async function insertOp(lo,hi,animate=true){
  q=null;clearStates();build();
  if(animate){
    log(`Insert [${lo},${hi}]: walk down by low value.`);
    let x=root;
    while(x){
      x.st='visit';paint();await sleep(D);
      const left=lo<x.lo;log(`${lo} ${left?'<':'≥'} ${x.lo} (${tag(x)}), go ${left?'left':'right'}.`);
      x.st='skip';paint();x=left?x.l:x.r;
    }
  }
  root=insert(root,{lo,hi});const id=uid;clearStates();build();
  nodes.forEach(o=>{if(o.id===id)o.st='fresh'});paint();
  if(animate)log(`Placed [${lo},${hi}] as a new leaf. Max values on the path were recomputed.`);
}
async function deleteOp(lo,hi){
  q=null;clearStates();build();log(`Delete [${lo},${hi}]: search for it first.`);
  let x=root;
  while(x){
    x.st='visit';paint();await sleep(D);
    if(x.lo===lo&&x.hi===hi)break;
    const left=lo<x.lo;log(`${tag(x)} is not it: go ${left?'left':'right'}.`);x.st='skip';paint();x=left?x.l:x.r;
  }
  if(!x){log(`[${lo},${hi}] is not in the tree.`);return;}
  x.st='del';paint();
  if(!x.l||!x.r)log(`Found it. ${x.l||x.r?'One child: the child takes its place.':'A leaf: simply remove it.'}`);
  else{const s=minNode(x.r);log(`Found it. Two children: copy the smallest interval of the right subtree, ${tag(s)}, into this node and remove that one.`);
    await sleep(D);s.st='visit';paint();}
  await sleep(D);
  root=remove(root,lo,hi);clearStates();build();log('Removed. Max values on the path were recomputed.');
}
async function findOp(lo,hi){
  q={lo,hi};clearStates();build();log(`Search for an interval overlapping [${lo},${hi}].`);
  let x=root,found=false;
  while(x){
    x.st='visit';paint();await sleep(D);
    if(ov(x,q)){x.st='found';paint();log(`${tag(x)} overlaps. Done.`);found=true;break;}
    if(x.l&&x.l.max>=lo){log(`${tag(x)} no overlap. Left max ${x.l.max} ≥ ${lo}, so go left.`);x.st='skip';x=x.l;}
    else{log(`${tag(x)} no overlap. ${x.l?`Left max ${x.l.max} < ${lo}: the whole left subtree is skipped.`:'No left child.'} Go right.`);x.st='skip';x=x.r;}
  }
  paint();if(!found)log('End of the tree. No interval overlaps.');
}
async function run(fn){
  if(busy)return log('Wait for the current operation to finish.');
  busy=true;try{await fn();}finally{busy=false;}
}
function load(list,msg){
  if(busy)return;root=null;uid=0;q=null;nodes=[];
  list.forEach(([a,b])=>{root=insert(root,{lo:a,hi:b});});
  build();fit();logEl.innerHTML='';log(msg);
}
$('ins').onclick=()=>{const a=num('lo'),b=num('hi');if(bad(a,b))return log('Enter whole numbers 0 to 40, low not above high.');run(()=>insertOp(a,b));};
$('del').onclick=()=>{const a=num('lo'),b=num('hi');if(bad(a,b))return log('Enter whole numbers 0 to 40, low not above high.');if(!root)return log('The tree is empty.');run(()=>deleteOp(a,b));};
$('find').onclick=()=>{const a=num('qlo'),b=num('qhi');if(bad(a,b))return log('Enter a range 0 to 40, "From" not above "To".');if(!root)return log('Insert some intervals first.');run(()=>findOp(a,b));};
$('sample').onclick=()=>load([[16,21],[8,9],[25,30],[5,8],[15,23],[17,19],[26,26],[0,3],[6,10],[19,20]],'Textbook example loaded. Try searching 22 to 25, or deleting [8,9].');
$('random').onclick=()=>{const l=[];for(let i=0;i<9;i++){const a=Math.floor(Math.random()*34);l.push([a,a+1+Math.floor(Math.random()*7)]);}load(l,'Random tree built.');};
$('clear').onclick=()=>load([],'Tree cleared. Insert an interval to begin.');
$('zin').onclick=()=>zoom(.85);$('zout').onclick=()=>zoom(1.18);$('fit').onclick=fit;

resize();$('sample').click();loop();
