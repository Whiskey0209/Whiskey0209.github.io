import * as THREE from './vendor/three.js';
import {rendererFor,random,disposeGraph} from './flow-gl.js';
const W=1480,H=760,tilt=Math.sin(.56),vertical=Math.cos(.56);
const team=[
 ['OPC 超级个体','runs','jev',740,178,0xffc236,0x658fd5],
 ['爆款工作室','studio','style',348,318,0xf35552,0xf88176],
 ['全球选品专家','sourcing','choice',151,395,0xff829f,0xffad65],
 ['全球市场分析','research','score',548,395,0x9e5342,0x8fe2cc],
 ['投流专家','analytics','analytics',938,395,0x8654ee,0xd994fc],
 ['独立站设计师','marketing','goal',1136,318,0x58bec3,0x72cdd3],
 ['上架运营','store','product',1331,395,0xe28545,0x7a9bfa],
 ['创意 AI 编导','script','script',151,650,0xa4d451,0x41b7f0],
 ['开场策划','editor','hook',348,571,0x418bd3,0xff925f],
 ['多语言翻译','languages','localize',548,650,0xec68ad,0xe9c260],
 ['视频合成师','video','compose',939,650,0x758fff,0x46dbba],
 ['账号运营','accounts','matrix',1136,571,0xffae67,0xef8365],
 ['发布调度','publish','publish',1331,650,0x4fd8bf,0xa99cff],
 ['人工审核专员','review','review',738,572,0xc8d4ec,0xffb573]];
const groups=[['A  ·  选品与市场',348,384,0x7fdef6],['B  ·  店铺与投流',1136,384,0xcb99ff],
 ['C  ·  内容生产',348,639,0xe9b56b],['D  ·  成片与发布',1136,639,0x61e3b5]];
const cssColor=n=>'#'+n.toString(16).padStart(6,'0');
const pos=(x,y)=>`left:${100*x/W}%;top:${100*y/H}%`;
const number=i=>(i+1).toString().padStart(2,'0');
export function officeMarkup(){
 return `<section class="office-shell">
 <div class="office-top"><span><i data-lucide="shield-check" class="kai-ico"></i> KAI OFFICE <i>/</i> 凯学长指挥部</span><strong>点击工位进入工作台，点击下方姓名查看该员工的任务。</strong><button data-desk="jev" id="focus-desk">当前任务</button><button data-action="stage" data-stage="overview">调度看板 ↗</button></div>
 <div class="office-scroll"><div class="office-room">
 <canvas class="office-world" aria-label="数字员工三维办公室"></canvas>
 <div class="command-sign" style="${pos(740,28)}">KAI / COMMAND</div>
 ${groups.map(([name,x,y,tint])=>`<div class="pod-label" style="${pos(x,y+50)};--pod:${cssColor(tint)}">${name}</div>`).join('')}
 <div class="office-poster" style="${pos(52,48)}"><b>项目任务</b><strong id="work-count">0</strong><small>调度决策</small></div>
 <div class="office-poster poster2" style="${pos(196,48)}"><b>创作仓库</b><strong id="work-videos">0</strong><small>已归档成片</small></div>
 <button class="office-stand" data-action="stage" data-stage="runs" style="${pos(1290,94)}">运行记录 　 ↗</button>
 <button class="office-stand" data-action="stage" data-stage="settings" style="${pos(1290,146)}">调度策略 　 ↗</button>
 ${team.map(([name,stage,key,x,y,color],i)=>`<button class="actor" data-index="${i}" data-action="stage" data-stage="${stage}" style="${pos(x,y)};--actor:${cssColor(color)}" title="进入${name}"><span><i>${number(i)}</i> ${name}</span><small></small></button>`).join('')}
 </div></div>
 <div class="office-queue">${team.map(([name,stage,key,x,y,color],i)=>`<button data-desk="${key}" style="--actor:${cssColor(color)}"><i>${number(i)}</i> ${name}<small></small></button>`).join('')}</div>
 </section>`;
}
function batch(){
 const parts=[];
 return {box(x,y,z,w,h,d,c,ry=0,rz=0,rx=0){parts.push([x,y,z,w,h,d,c,ry,rz,rx]);},
 build(parent,geo,mat){
 const obj=new THREE.InstancedMesh(geo,mat,parts.length);
 const dummy=new THREE.Object3D(),color=new THREE.Color();
 parts.forEach(([x,y,z,w,h,d,c,ry,rz,rx],i)=>{
 dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(w,h,d);dummy.updateMatrix();
 obj.setMatrixAt(i,dummy.matrix);obj.setColorAt(i,color.setHex(c));});
 obj.frustumCulled=false;parent.add(obj);return obj;}};
}
function furniture(scene,geo,mat,light){
 const room=batch(),b=room.box,glow=batch(),led=glow.box,rand=random(45451);
 const floor=(x,y,w,h,d,c,k=0)=>b(x-W/2,k,(y-H/2)/tilt,w,h,d/tilt,c);
 floor(740,380,W,8,H,0x151d29,-7);
 for(let i=0;i<19;i++)for(let j=0;j<12;j++)floor(i*82+41,j*66+33,81,2,65,rand()>.5?0x1c2430:0x1b222d,-2);
 for(const x of [25,W-25]){
  floor(x,385,25,26,762,0x263343,8);floor(x,385,3,1,746,0x697685,23);
  for(let i=74;i<740;i+=115)floor(x,i,16,12,38,0x354253,26);
 }
 floor(740,24,W,95,34,0x2b3341,44);
 for(let i=0;i<22;i++){
   const x=40+i*67;floor(x,33,65,14,3,0x455061,8);
   if(i%2===0)for(let j=0;j<5;j++)led(x-W/2+j*7-15,19,(34-H/2)/tilt,3,7,2,0xa6b7c8);
 }
 function monitor(x,z,h,w,tint){
   b(x,h+6,z,22,2,18,0x4d5968);b(x,h+16,z,7,23,7,0x707e94);
   b(x,h+38,z,w+4,53,6,0xa5b4c8);b(x,h+38,z+1,w+2,51,6,0x101b2c);
   b(x,h+38,z+5,w-6,43,2,0x142534);
   for(let k=0;k<5;k++){
     const length=(w-17)*(.35+.64*rand());
     led(x-w*.5+8+length*.5,h+51-k*5,z+6.6,length,2.4,.5,k===0?tint:k===2?0xafccdc:0x477e93);
   }
   led(x+w*.38,h+17,z+5.1,3,2,1,tint);
 }
 function desk(cx,cy,accent,boss=false){
   const x=cx-W*.5,z=(cy-H*.5)/tilt,wide=boss?470:495,table=boss?366:217;
   b(x,0,z,wide+5,6,228,0x111a29);b(x,3,z,wide,7,224,boss?0x173337:0x253140);
   b(x,7,z+105,wide-18,4,5,0x42526c);led(x,10,z+106,wide-24,2,3,accent);
   for(const side of [-1,1]){
     const leg=x+side*table*.42;
     b(leg,32,z+5,14,48,67,0x465364);b(leg,13,z+4,23,7,69,0x151e29);
     if(!boss){b(x+side*171,14,z+30,95,15,49,0x334151);b(x+side*171,22,z+30,91,4,45,0x414558);}
   }
   b(x,40,z+8,table-8,21,99,0x212a3c);b(x,51,z+8,table,7,114,boss?0x78879c:0x8b847a);
   b(x,55,z+8,table-4,1.4,110,boss?0x37485c:0xd1c8a3);b(x,42,z+65,table-18,4,2,0x121822);
   led(x,46,z+66,table-18,1,1,accent);
   for(const dx of (boss?[-107,0,107]:[0])){
     monitor(x+dx,z+10,37,boss?90:84,accent);b(x+dx,58,z+47,61,4,20,0x354554);
     for(let j=0;j<3;j++)b(x+dx,60.4,z+40+j*5,54,1,2.6,0x98a3ad);
   }
   if(!boss){
     b(x+83,66,z-3,18,21,18,0xe4daba);b(x+83,77,z-3,14,2,14,0x785640);
     b(x+94,67,z-3,6,11,7,0xefd7aa);b(x-73,58,z-7,32,4,46,accent);
     b(x-72,61,z-7,28,2,42,0xfdf3d2);b(x-74,63,z-19,21,1,3,0x565e66);
   }
 }
 desk(740,252,0x79e9e0,true);for(const [,x,y,c] of groups)desk(x,y,c);
 for(const [x,y] of [[61,244],[1419,244],[67,706],[1411,706],[455,188],[1025,188]]){
  const xp=x-W/2,z=(y-H/2)/tilt;
  b(xp,15,z,26,28,26,0xba735a);b(xp,30,z,32,6,32,0xefb382);b(xp,33,z,26,2,26,0x473629);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    b(xp+Math.cos(a)*12,46+rand()*14,z+Math.sin(a)*12,10,30,11,i%2?0x5db47f:0x3e8a6c,a,-.5*Math.cos(a),.5*Math.sin(a));
  }
  b(xp,62,z,11,42,10,0x84c584);
 }
 for(const x of [656,822])for(let i=0;i<8;i++)floor(x,324+i*47,3,2,18,0x425164,1);
 for(const x of [405,1075]){
  const z=(135-H/2)/tilt,a=x-W/2;
  b(a,27,z,42,56,47,0x46566d);b(a,58,z,47,6,51,0x6a7d8f);
  for(let i=0;i<3;i++){b(a,13+i*16,z+24,36,13,3,0x1b2432);led(a-11,14+i*16,z+27,3,3,2,i===1?0x66ffff:0xaadf83);}
 }
 room.build(scene,geo,mat);glow.build(scene,geo,light);
}

function person(scene,geo,mat,light,entry,i){
  const [,,key,x,y,hair,jacket]=entry;
  const rig=new THREE.Group();
  scene.add(rig);rig.position.set(x-W/2,8,(y-H/2)/tilt);
  const skin=[0xffcd95,0xf5b286,0xffd9ad,0xeaa27c,0xffdbaf,0xd79270][i%6];
  const ink=0x171a2e,shirt=0xf7efe7;
  const hairDark=new THREE.Color(hair).multiplyScalar(.46).getHex();
  const bright=new THREE.Color(hair).lerp(new THREE.Color(0xfff6c8),.35).getHex();
  const body=batch(),b=body.box;
  b(0,0,2,37,2,23,0x111825);
  for(const k of [-1,1]){
    b(k*6,6,3,10,7,17,ink);b(k*6,4,8,10,3,9,shirt);
    b(k*6,14,0,9,12,11,i%2?0x34446a:0x445275);
  }
  b(0,21,0,22,5,14,ink);b(0,22,8,6,3,2,0xffda75);
  b(0,31,0,22,16,15,jacket);
  b(0,32,8,9,14,2,shirt);b(0,34,9,3,8,2,i%2?0x533449:0x254d7a);
  b(0,39,0,13,7,14,skin);
  for(const k of [-1,1]){
    b(k*13,32,0,7,13,12,jacket,0,k*.17);
    b(k*15,26,4,7,9,9,skin);
    b(k*10,37,3,6,4,9,bright);
  }
  b(0,55,0,32,27,25,skin);b(0,44,1,25,7,23,skin);
  b(0,55,-9,37,31,17,hairDark);
  b(0,67,-2,38,14,31,hair);b(0,74,-3,28,6,29,hair);
  b(-4,78,-3,15,3,23,bright);
  for(const k of [-1,1]){
    b(k*17,54,-1,5,14,20,hair);b(k*17,52,4,5,9,8,skin);
    b(k*8,54,13,5,8,2,ink);b(k*8-1,56,14.3,2,2,1,shirt);
    b(k*10,49,13,6,2,1,0xf89580);
    b(k*8,60,13.1,8,2,1,hairDark,0,k*.10);
  }
  b(0,46,13,5,1.8,2,0x9b534a);
  for(let j=0;j<5;j++){
    const len=4+((j*3+i*5)%10);
    b(-14+j*7,66-len*.35,12,8,len,6,j===3?bright:hair,0,.12*(j-2));
  }
  if(i===0){
    for(let j=-2;j<=2;j++){
      b(j*8,78-Math.abs(j)*2,0,10,22-2*Math.abs(j),14,j%2?0xffb827:0xffda4d,0,-j*.34);
      b(j*9,87-Math.abs(j)*3,-1,5,11,6,0xffe887,0,-j*.42);
    }
    b(0,36,6,24,5,12,0x445fb4);
  }else if([2,4,9,11].includes(i)){
    for(const side of [-1,1]){
      b(side*17,47,-6,9,34,18,hair,0,side*.09);
      b(side*18,36,-9,7,14,11,hairDark);
    }
    b(13,69,12,9,6,4,0xffe893);
  }else if(i%3===1){
    b(0,70,1,41,5,34,hairDark);
    for(const k of [-1,1])b(k*20,56,0,8,15,14,0x283544);
    b(18,51,9,3,3,19,0x394557);b(14,51,18,9,3,3,ink);
  }else if(i%3===2){
    b(0,67,0,39,8,32,hair);b(0,64,19,36,4,13,hairDark);
    b(0,68,16,8,5,3,shirt);
  }else{
    for(const k of [-1,1]){
      b(k*8,54,15,13,10,2,ink);b(k*8,54,16.3,10,7,1,0x4b6886);
      b(k*8-2,56,17,4,2,1,shirt);
    }
    b(0,55,14,5,2,2,ink);
  }
  const obj=body.build(rig,geo,mat);
  const facing=x<300?.37:x>1190?-.38:x<644?-.23:x>870?.23:0;
  return {key,rig,obj,facing,working:false,over:false};
}

export function mountOffice(root,d){
  const canvas=root.querySelector('.office-world'),stage=root.querySelector('.office-room');
  const renderer=rendererFor(canvas),scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-W/2,W/2,H/2,-H/2,1,5000);
  camera.position.set(0,tilt*2000,vertical*2000);camera.lookAt(0,0,0);
  const amb=new THREE.HemisphereLight(0xfffaff,0xace0ff,1.96);
  const sun=new THREE.DirectionalLight(0xfff5d9,2.04);sun.position.set(-1,2,1.6);
  scene.add(sun,amb);
  const geo=new THREE.BoxGeometry(1,1,1);
  const mat=new THREE.MeshLambertMaterial();
  const light=new THREE.MeshBasicMaterial();
  const diagnostics={mode:renderer?'Three.js r'+THREE.REVISION:'HTML',actors:team.length,frames:0,drawCalls:0};
  const actors=[], buttons=[...stage.querySelectorAll('.actor')],queue=[...root.querySelectorAll('.office-queue button')];
  if(renderer){
    furniture(scene,geo,mat,light);
    team.forEach((entry,i)=>{
      actors.push(person(scene,geo,mat,light,entry,i));
      buttons[i].onpointerenter=()=>{actors[i].over=true;};
      buttons[i].onpointerleave=()=>{actors[i].over=false;};
    });
  }else stage.classList.add('no-gl');
  function update(detail){
    const f=detail.factory||{},run=f.run||{};
    const running=['running','queued','video'].includes(run.status);
    const desks=f.desks||[],focus=desks.find(x=>x.focus);
    const current=focus?.key||(running?run.node:f.analysis?.next_worker);
    const work=root.querySelector('#focus-desk');
    work.dataset.desk=current||'jev';
    work.textContent=focus?'当前任务 · '+focus.name:'当前任务';
    const latest=(run.mode==='audit'?[]:run.steps||[]).filter(s=>s.status==='done').map(s=>s.node);
    team.forEach((entry,i)=>{
      const key=entry[2],active=current===key || (key==='choice'&&current==='assets');
      const desk=desks.find(x=>x.key===key);
      const text=(active&&running)?'工作中':desk?.badge||'就绪';
      if(desk){queue[i].title=desk.summary;buttons[i].title='进入'+desk.label+' · '+desk.summary}
      if(actors[i])actors[i].working=active;
      for(const el of [buttons[i],queue[i]]){
        el.querySelector('small').textContent=text;
        el.classList.toggle('current',active);
        el.classList.toggle('completed',latest.includes(key)&&!active);
      }
    });
    root.querySelector('#work-count').textContent=f.totals?.decisions||0;
    root.querySelector('#work-videos').textContent=detail.jobs.filter(j=>j.archived).length;
  }
  let raf=0,last=0,t=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function draw(now){
    if(!renderer)return;
    if(!document.hidden&&(now-last>32||last===0)){
      if(!reduced)t+=Math.min(.08,(now-last)/1000);
      last=now;
      for(let i=0;i<actors.length;i++){
        const a=actors[i],f=i*2.81;
        const lift=(a.over?9:a.working?4:0)+([1,5,8,11].includes(i)?7:0);
        const y=Math.sin(t*(a.working?4.6:2)+f);
        a.obj.position.y=lift+(1+y)*(a.working?1.6:.77);
        a.obj.rotation.y=a.facing+Math.sin(t*.7+f)*.14;
        a.obj.rotation.z=.026*Math.sin(t*2.2+f);
        const scale=(a.over?1.16:1)*(i===0?1.1:1);
        a.obj.scale.set(scale,scale*(1+y*.012),scale);
      }
      renderer.render(scene,camera);diagnostics.frames++;diagnostics.drawCalls=renderer.info.render.calls;
    }
    raf=requestAnimationFrame(draw);
  }
  const ro=new ResizeObserver(()=>{if(renderer)renderer.setSize(stage.clientWidth,stage.clientHeight,false);});ro.observe(stage);
  update(d);
  if(renderer){renderer.setSize(stage.clientWidth,stage.clientHeight,false);raf=requestAnimationFrame(draw);}
  return {update,diagnostics,dispose(){cancelAnimationFrame(raf);ro.disconnect();disposeGraph(scene,renderer);}};
}
