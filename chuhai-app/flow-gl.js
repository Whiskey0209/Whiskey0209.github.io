import * as THREE from './vendor/three.js';

// The central fan-out follows individual row ports. Each triangle strip stores
// arc length, identity and phase, so animation is a single time uniform.
export function random(seed = 3901) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
export function rendererFor(canvas, aa = true) {
  const gl = canvas.getContext('webgl2', {antialias:aa, alpha:true, powerPreference:'high-performance'});
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context:gl, antialias:aa, alpha:true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  return renderer;
}
export function disposeGraph(scene, renderer) {
  const resources = new Set();
  scene.traverse(obj => {
    if (obj.geometry) resources.add(obj.geometry);
    for (const mat of [obj.material].flat()) if (mat) {
      resources.add(mat);
      if(mat.map) resources.add(mat.map);
    }
  });
  for(const item of resources) item.dispose();
  renderer?.dispose();
}
const COLORS = ['#5dffbb','#63f5ff','#858bff','#ff89db','#ff507d','#f89552','#ffdc4a','#90f434','#38dffa','#c88cff','#ff78ab','#fff4cf','#36f07f','#fb9ef7','#53a3ff'];
const vertex = `
 attribute vec3 flow;
 attribute vec3 dye;
 attribute vec2 route;
 varying vec2 vUV;
 varying vec3 vFlow;
 varying vec3 vDye;
 varying vec2 vRoute;
 void main(){
   vUV=uv; vFlow=flow; vDye=dye; vRoute=route;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const fragment = `
 uniform float clock;
 uniform float focus;
 uniform float live;
 uniform float run;
 varying vec2 vUV;
 varying vec3 vFlow;
 varying vec3 vDye;
 varying vec2 vRoute;
 float matchRoute(float key){
   return 1.-step(0.2,min(abs(vRoute.x-key),abs(vRoute.y-key)));
 }
 void main(){
   float y=abs(vUV.y);
   float track = 1.-smoothstep(.095,.246,y);
   float pulseT=fract(vUV.x/vFlow.x-clock*vFlow.y+vFlow.z);
   float dx=(pulseT-.5)*vFlow.x;
   float head=exp(-.21*dx*dx);
   float tail=exp(min(dx*.084,0.))*(1.-smoothstep(0.,2.,dx));
   float focusAmount=matchRoute(focus);
   float highlighted=matchRoute(live);
   float visible=focus<0.?1.:mix(.085,1.20,focusAmount);
   float light=.66+.16*sin(clock*1.55+vFlow.z*22.+vUV.x*.005);
   float seed=vFlow.z*16.;
   float hue=sin(clock*.81+seed+vUV.x*.003);
   vec3 tint=mix(vDye,vDye.gbr,.065+.065*hue);
   float core=track*(light+highlighted*.20+tail*.37);
   float halo=exp(-y*y*6.5)*(.22+tail*.30+highlighted*.13+focusAmount*.15);
   float spark=exp(-y*y*3.8)*head;
   vec3 c=tint*(core+halo)+mix(tint,vec3(1.),.78)*(spark*1.2+.20*tail*track);
   gl_FragColor=vec4(c*visible*(.86+.08*run),1.);
 }`;

// Explicit relationships between fields in consecutive stages. Each route
// carries more than one feature; separate phases show the direction of travel.
const middle = [
 [[0,0],[1,0],[2,0],[3,1],[4,0]],
 [[0,1],[1,0],[1,1],[2,0],[2,2],[3,0]],
 [[0,2],[1,1],[2,1],[3,1],[3,2]],
 [[0,0],[1,2],[2,2],[3,0],[4,2]],
 [[0,2],[1,2],[3,0],[4,0],[4,1],[4,2]]
];
const end = [
 [[0,0],[1,0],[2,1],[3,0]],
 [[0,0],[1,1],[2,1],[4,2]],
 [[0,2],[1,0],[2,0],[2,2],[3,1]],
 [[0,0],[1,1],[2,2],[3,1],[4,0]],
 [[0,1],[0,2],[1,0],[1,2],[3,2],[4,1]]
];
function routes(root, w, h) {
  const box = root.getBoundingClientRect(), rng = random(78);
  const ports = [...root.querySelectorAll('.node')].map(el =>
    [...el.querySelectorAll('.nrow')].map(row => {
      const r = row.getBoundingClientRect();
      return { left:r.left-box.left-1, right:r.right-box.left+1, y:(r.top+r.bottom)*.5-box.top };
    }));
  if(ports.length!==20) return [];
  const bus = root.querySelector('.bus').getBoundingClientRect();
  const mid = bus.left-box.left+bus.width*.5, top = bus.top-box.top, bh=bus.height;
  const edges=[];
  function trace(x,y,u,v,a,b,choice,loose=0,fade=1) {
    const dx=u-x, dy=v-y;
    const d=dx*(.25+.65*rng());
    const wing = loose*(rng()-.5)*Math.min(130,h*.15);
    const wing2=loose*(rng()-.5)*Math.min(126,h*.12);
    const curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(x,y,0),new THREE.Vector3(x+d,Math.min(h-14,Math.max(14,y+wing)),18*rng()),
      new THREE.Vector3(u-dx*(.23+.72*rng()),Math.min(h-14,Math.max(14,v+wing2)),18*rng()),new THREE.Vector3(u,v,0));
    const color = new THREE.Color(COLORS[choice%COLORS.length]).convertLinearToSRGB().multiplyScalar(fade);
    const length=Math.hypot(dx,dy);
    edges.push({curve,a,b,color,speed:(62+64*rng())/Math.max(178,Math.min(length+60,380)),period:Math.max(178,Math.min(length+60,380)),seed:rng()});
  }
  for(let i=0;i<15;i++){
    const a=Math.floor(i/3), row=ports[a][i%3];
    for(let j=0;j<6;j++){
      const t=j===0 ? i/15 : Math.max(.008,Math.min(.99,(.19*(i/15)+.81*rng())));
      const bid=5+((a+j*3+i)%5), out=ports[bid][(i+2*j)%3];
      const busY=top+bh*t;
      const tint=(Math.floor(t*12)+i+j)%COLORS.length;
      if(j<3) trace(row.right,row.y,mid-3,busY,a,bid,(a*3+i+j*4)%15,.20,.92);
      trace(mid+3,busY,out.left,out.y,a,bid,tint,1.4,.98);
      if(j===0) trace(row.right,row.y,out.left,out.y,a,bid,i,1.35,1);
    }
  }
  for (const [col,mapping] of [[1,middle],[2,end]]) {
    mapping.forEach((targets,i)=>{
      const a=col*5+i;
      targets.forEach(([n,r],j)=>{
        const b=(col+1)*5+n;
        const row=ports[a][j%3],out=ports[b][r];
        trace(row.right,row.y,out.left,out.y,a,b,(col+i*3+j*2)%15,.30);
        if((j+col)%3===0) trace(row.right,row.y,out.left,out.y,a,b,(col+i*3+j*2+1)%15,.27,.86);
      });
    });
  }
  return edges;
}

function strands(edges,width) {
  const seg=66, count=edges.length*2*(seg+1);
  const position=new Float32Array(count*3),uv=new Float32Array(count*2);
  const flow=new Float32Array(count*3),dye=new Float32Array(count*3),path=new Float32Array(count*2);
  const index=new Uint32Array(edges.length*6*seg);
  let v=0,t=0;
  for (const edge of edges) {
    const points=edge.curve.getPoints(seg);
    let length=0;
    for(let j=0;j<=seg;j++){
      const pre=points[Math.max(0,j-1)], post=points[Math.min(j+1,seg)], p=points[j];
      const dx=post.x-pre.x,dy=post.y-pre.y;
      length+=p.distanceTo(pre);
      const s=width/Math.max(.0001,Math.hypot(dx,dy));
      for (const k of [-1,1]){
        position.set([p.x-k*dy*s,p.y+k*dx*s,p.z],v*3);
        uv.set([length,k],v*2);path.set([edge.a,edge.b],v*2);
        flow.set([edge.period,edge.speed,edge.seed],v*3);
        edge.color.toArray(dye,v*3);
        v++;
      }
      if(j>0){index.set([v-4,v-3,v-2,v-3,v-1,v-2],t);t+=6;}
    }
  }
  const geometry=new THREE.BufferGeometry();
  for(const [name,data,dim] of [['position',position,3],['uv',uv,2],['flow',flow,3],['dye',dye,3],['route',path,2]]){
    geometry.setAttribute(name,new THREE.BufferAttribute(data,dim));
  }
  geometry.setIndex(new THREE.BufferAttribute(index,1));
  return geometry;
}
function svgFallback(canvas,edges,w,h) {
  const NS='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(NS,'svg');
  svg.setAttribute('viewBox','0 0 '+w+' '+h);
  svg.classList.add('flow-alternate');
  for(const {curve,color,a,b} of edges){
    const p=document.createElementNS(NS,'path');
    p.setAttribute('d','M'+curve.v0.x+' '+curve.v0.y+' C'+[curve.v1,curve.v2,curve.v3].map(pt=>pt.x+' '+pt.y).join(' '));
    p.setAttribute('stroke','#'+color.getHexString(THREE.LinearSRGBColorSpace));
    p.dataset.a=a;p.dataset.b=b;
    p.setAttribute('fill','none');p.setAttribute('stroke-width','1.5');svg.append(p);
  }
  canvas.after(svg);return svg;
}
export function wireBoard(root) {
  const canvas=root.querySelector('.wires');
  const renderer=rendererFor(canvas,false), scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(0,1,0,1,.1,300);
  camera.position.z=100;
  if(renderer)renderer.debug.onShaderError=(gl,program,vs,fs)=>{diagnostics.error=[gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join(' ');console.error(diagnostics.error);};
  const uniforms={ clock:{value:0},focus:{value:-1},live:{value:-1},run:{value:0} };
  const mat=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,side:THREE.DoubleSide,
    transparent:true,blending:THREE.AdditiveBlending,depthTest:false,depthWrite:false});
  mat.forceSinglePass=true;
  let mesh=null, fallback=null, raf=0, elapsed=0, last=performance.now(), frozen=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const diagnostics={mode:renderer?'Three.js r'+THREE.REVISION:'SVG',paths:0,frames:0,drawCalls:0};
  function resize(){
    const w=root.clientWidth, h=root.clientHeight;
    if(!w||!h)return;
    const edges=routes(root,w,h);
    diagnostics.paths=edges.length;
    if(!renderer){fallback?.remove();fallback=svgFallback(canvas,edges,w,h);return;}
    renderer.setSize(w,h,false);
    camera.right=w; camera.bottom=h;camera.updateProjectionMatrix();
    if(mesh){scene.remove(mesh);mesh.geometry.dispose();}
    mesh=new THREE.Mesh(strands(edges,Math.min(6,Math.max(4.35,w/273))),mat);
    mesh.frustumCulled=false;scene.add(mesh);paint();
  }
  function paint(){
    if(!renderer||!mesh)return;
    uniforms.clock.value=elapsed;
    renderer.render(scene,camera);
    diagnostics.frames++; diagnostics.drawCalls=renderer.info.render.calls;
  }
  function tick(now){
    const dt=Math.max(0,Math.min((now-last)*.001,.08));last=now;
    if(!document.hidden&&!frozen){elapsed+=dt;paint();}
    raf=requestAnimationFrame(tick);
  }
  function focus(n){
    uniforms.focus.value=n;
    if(fallback) for(const p of fallback.children)p.style.opacity=n<0||+p.dataset.a===n||+p.dataset.b===n?'1':'.1';
    if(frozen)paint();
  }
  const ro=new ResizeObserver(resize);ro.observe(root);
  resize();if(renderer)raf=requestAnimationFrame(tick);
  return {diagnostics,focus,active(i,running){uniforms.live.value=i;uniforms.run.value=running?1:0;if(frozen)paint();},
    pause(value){frozen=!!value;root.classList.toggle('paused',frozen);paint();},
    get paused(){return frozen;},at(t){elapsed=t;paint();},
    dispose(){cancelAnimationFrame(raf);ro.disconnect();fallback?.remove();disposeGraph(scene,renderer);if(!mesh)mat.dispose();}};
}
