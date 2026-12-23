import * as THREE from './vendor/three.js';
import {rendererFor,random,disposeGraph} from './flow-gl.js';
const hues=['#ff625f','#ff6ab8','#be7bff','#6c87ff','#62cdff','#69edb3','#f0ed66','#ff9f4f'];
export function sourcingMarkup({state,escape:e}){
  const d=state.detail, f=d.factory,a=f.analysis,t=a.terms;
  const parts=d.plan?.keywords||[], facts=[['选题',d.plan?.angles?.length||0],['关键词',t.length],
       ['参考样本',d.assets.filter(x=>x.selected).length],['目标市场',a.markets.length],['审核项',a.checks.length]];
  const pts=a.checks.map((q,i)=>`${i*14},${32-(q.passed?q.weight*173:1)}`).join(' ');
  return `<section class="source-page">
   <header class="source-crumb"><button data-action="stage" data-stage="office">← 返回工作台</button><div><small>FUNCTION / 03</small><strong>全球选品专家</strong></div></header>
   <div class="source-grid">
   <section class="source-machine">
    <div class="machine-line"><b>JEV · ${e(d.project.product)}</b><span>PROJECT / ${e(d.project.id.slice(0,8))}　·　${e(d.project.market)}</span></div>
    <div class="term-belt">${(t.length?t:[d.project.product,d.project.market,d.project.language,d.project.platform]).slice(0,21).map((x,i)=>`<button data-term="${e(x)}" style="--chip:${hues[(i+2)%8]}">${e(x)}</button>`).join('')}</div>
    <div class="particle-space">
      <div class="orb"><canvas class="orb-gl" aria-label="关键词粒子环，移动指针查看各词组"></canvas><span>SELECTION / ${e(d.project.platform)}</span><button class="pick-term" data-term="">${e(t[0]||d.project.product)}</button><small>关键词分布　/　${t.length} TERMS</small></div>
      <aside class="readouts">
        <small>DECISION / INPUT</small><svg viewBox="0 0 120 40" preserveAspectRatio="none"><path d="M0 34H120M0 24H120M0 14H120" stroke="#2b3548"/><polyline points="${pts}" fill="none" stroke="#9af9e7" stroke-width="1.8"/></svg>
        <small>CONFIDENCE　${a.confidence.toFixed(2)}</small>
        <div class="weights">${a.checks.map((x,i)=>`<i title="${e(x.name)}" style="width:${x.weight*560}%;background:${x.passed?hues[i%8]:'#33394d'}"></i>`).join('')}</div>
        <small>DATA / 项目输入</small>
        ${facts.map(([label,n],i)=>`<div class="meter"><span>${label}</span><i style="background:${hues[(i+3)%8]};width:${Math.min(100,Math.max(2,n/Math.max(...facts.map(q=>q[1]))*100))}%"></i><b>${n}</b></div>`).join('')}
        <div class="source-market">${a.markets.slice(0,4).map(x=>`<span>${e(x.name)}　${x.score.toFixed(2)}</span>`).join('')}</div>
      </aside>
    </div>
    <div class="group-bars">${parts.map((g,i)=>`<b style="flex:${g.terms.length};--chip:${hues[(i+3)%8]}">${e(g.group)} · ${g.terms.length}</b>`).join('')}</div>
    <div class="machine-line"><span>INPUT QUALITY　 ${a.checks.filter(v=>v.passed).length} / ${a.checks.length}</span><span>MIN SCORE 　${f.settings.threshold.toFixed(2)}　 |　 LOCAL PROJECT</span></div>
   </section>
   <section class="source-copy">
    <small>KAI WORKBENCH　 /　 GLOBAL SOURCING</small>
    <div><b><i></i> 全球选品专家</b>
    <h1>把全球好货，<br>带到<em>眼前。</em></h1><p>发现商品，拆解表达，验证机会。</p>
    <button class="source-cta" data-action="stage" data-stage="archive"><small>开始你的下一次选品</small>全球选品智能体 <span>↗</span></button>
    <p class="source-hint">项目档案　/　素材、关键词与视频样本</p>
    <button class="source-cta mint" data-action="stage" data-stage="research"><small>当前项目 · ${e(d.project.market)}</small>「${e(d.project.product)}」案例 <span>↗</span></button></div>
   </section></div></section>`;
}

export function mountSource(root,ctx){
 const canvas=root.querySelector('.orb-gl'),box=canvas.parentElement,btn=root.querySelector('.pick-term');
 const d=ctx.state.detail,t=d.factory.analysis.terms;
 const renderer=rendererFor(canvas,false);
 const diagnostics={mode:renderer?'Three.js r'+THREE.REVISION:'SVG',points:0,frames:0,drawCalls:0};
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(38,1,.1,100);
 camera.position.z=9;
 const rig=new THREE.Group();scene.add(rig);
 const seed=random(173);
 const count=14200,xyz=[],lines=[],linecolor=[],colors=[],sizes=[],tints=hues.map(h=>new THREE.Color(h));
 const white=new THREE.Color(0xf8fbff),tmp=new THREE.Color(),PI=Math.PI;
 for(let i=0;i<count;i++){
   const q=seed(),a=q*2*PI,r=Math.pow(seed(),1.53);
   const field=.66+.11*Math.cos(7*a)+.13*Math.sin(11*a)+.08*Math.sin(a*39);
   const reach=.99+1.73*r*field+.14*seed();
   const layer=(seed()-.5)*(1.17-r*.49);
   const x=reach*Math.cos(a),y=reach*Math.sin(a);
   xyz.push(x,y,layer);
   const k=(q*8+3.75)%8,index=Math.floor(k);
   tmp.copy(tints[index]).lerp(tints[(index+1)%8],k-index);
   tmp.lerp(white,Math.pow(seed(),5)*.58);
   tmp.multiplyScalar(.30+seed()*.77);
   colors.push(tmp.r,tmp.g,tmp.b);sizes.push((.8+seed()**4*3.45)*(r+.53));
   if(i%13===0){
    const reachFactor=1+seed()**3*.29;
    lines.push(.99*Math.cos(a),.99*Math.sin(a),layer*.7,x*reachFactor,y*reachFactor,layer);
    linecolor.push(tmp.r*.45,tmp.g*.45,tmp.b*.45,tmp.r,tmp.g,tmp.b);
   }
 }
 function geometry(points,tint){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));return g;
 }
 const particles=geometry(xyz,colors);particles.setAttribute('scale',new THREE.Float32BufferAttribute(sizes,1));
 const uniforms={pixel:{value:1},clock:{value:0},pick:{value:-10}};
 const material=new THREE.ShaderMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,uniforms,
  vertexShader:`attribute float scale; uniform float clock,pixel,pick;varying vec3 tint;
   void main(){
    float a=atan(position.y,position.x);
    float hit=pick< -5.?0.:pow(max(0.,cos(a-pick)),85.);
    float phase=clock*1.3+position.z*5.+a*6.;
    vec3 p=position*(1.+.039*sin(phase)+.13*hit);
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_PointSize=max(1.,scale*pixel*(1.+.8*hit)*9./max(1.,-v.z));
    gl_Position=projectionMatrix*v;tint=color*(.91+.35*sin(phase)+.6*hit);
   }`,
  fragmentShader:`varying vec3 tint;void main(){
   float r=length(gl_PointCoord-.5);
   gl_FragColor=vec4(tint,1.-smoothstep(.12,.5,r));
  }`});
 rig.add(new THREE.Points(particles,material));
 rig.add(new THREE.LineSegments(geometry(lines,linecolor),new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.18,depthWrite:false,blending:THREE.AdditiveBlending})));
 diagnostics.points=count;
 if(!renderer){canvas.hidden=true;box.classList.add('cpu-orb');}
 const setSize=()=>{
  const w=box.clientWidth,h=box.clientHeight;
  camera.aspect=w/h;camera.position.z=8.9/Math.min(1,camera.aspect);
  camera.updateProjectionMatrix();renderer?.setSize(w,h,false);
  uniforms.pixel.value=(renderer?.getPixelRatio()||1)*Math.max(.9,Math.min(w,h)/360);
 };
 const observer=new ResizeObserver(setSize);observer.observe(box);setSize();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let raf=0,x=0,y=0,elapsed=0,last=0;
 btn.dataset.term=t[0]||d.project.product;
 box.onpointermove=ev=>{
   const b=box.getBoundingClientRect();x=(ev.clientX-b.left)/b.width-.5;y=(ev.clientY-b.top)/b.height-.5;
   const a=Math.atan2(-y,x);uniforms.pick.value=a-rig.rotation.z;
   const item=t[Math.floor(((a+PI)/(2*PI)*t.length))%t.length]||d.project.product;
   btn.textContent=item;btn.dataset.term=item;
 };
 box.onpointerleave=()=>{x=y=0;uniforms.pick.value=-10;};
 function render(now){
  if(!renderer)return;
  if(!document.hidden){
   elapsed+=Math.min(.07,(now-last)*.001);last=now;
   const phase=reduced?0:elapsed;
   uniforms.clock.value=phase;
   rig.rotation.y=.53+Math.sin(phase*.45)*.19+x*.46;
   rig.rotation.x=.31+Math.cos(phase*.59)*.13+y*.32;
   rig.rotation.z=.16*Math.sin(phase*.32);
   renderer.render(scene,camera);diagnostics.frames++;diagnostics.drawCalls=renderer.info.render.calls;
  }
  raf=requestAnimationFrame(render);
 }
 if(renderer)raf=requestAnimationFrame(render);
 return {diagnostics,dispose(){cancelAnimationFrame(raf);observer.disconnect();disposeGraph(scene,renderer);}};
}
