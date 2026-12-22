import createWorld from './realm.mjs'
import {Pace} from './pace.mjs'
import {state,get,inflate} from './stream.mjs'
import {Sound} from './audio.mjs'

const $=id=>document.getElementById(id)
const canvas=$('game')
const sites=['天阙全景','临瀑水榭','太清龙谷','青霄雷台','天泽莲坞','云台画境']
const pace=new Pace()
const params=new URLSearchParams(location.search)
const mobile=matchMedia('(pointer:coarse),(max-width:680px)').matches||/MicroMessenger|Android|iPhone|iPad/i.test(navigator.userAgent)
const preferLite=params.get('mode')==='lite'||(mobile&&params.get('mode')!=='hd')
const grades=['流畅','均衡','精细']
const modes=['步行','凌空','乘龙','行舟','五境巡游']
const special={Escape:27,ArrowLeft:128,ArrowRight:129,ArrowUp:130,ArrowDown:131,Shift:132,Tab:133,west:134,east:135}
let w,r,sound,ready=false,started=false,failed=false,photo=0,stats=false
let fps=0,last=0,seconds=0,ticks=0,notice='',until=0,freeze=false,blurred=false,previous=''
const waitFrame=()=>new Promise(requestAnimationFrame)
function fail(e){
  if(failed)return
  failed=true
  console.error(e)
  $('intro').hidden=false
  $('entry').style.background='#071621c9'
  $('entry').style.padding='1.5em'
  $('message').textContent=e.message||String(e)
  $('waiting').hidden=true
  $('play').disabled=false
  $('play').textContent='重新加载'
  $('play').onclick=()=>location.reload()
  $('tour').hidden=true;$('ride').hidden=true
  sound?.sync([],true)
}
window.addEventListener('unhandledrejection',e=>fail(e.reason))
window.addEventListener('error',e=>fail(e.error||e.message))
const say=(msg,ms=1900)=>{notice=msg;until=performance.now()+ms}
function size(quality,still=false){
  const aspect=innerWidth/Math.max(1,innerHeight)
  const cap=still?2304:[832,1136,1440][quality]
  let width=still?Math.min(cap,cap*aspect):Math.min(innerWidth*devicePixelRatio,cap,[600,888,1040][quality]*aspect)
  if(!still&&quality!==2)width*=pace.scale
  width=Math.max(100,2*Math.floor(width/2))
  r.resize(width,Math.max(100,Math.round(width/aspect)),quality,still)
}
function setProgress(n,msg){
  if(failed)return
  $('line').style.width=n+'%'
  $('message').textContent=msg
  const waiting=$('waiting')
  waiting.hidden=n>=100
  if(n<100)$('waiting-detail').textContent=Math.round(n)+'%'
}
function start(key){
  if(!ready||started||failed)return
  started=true
  r.scene.refine=true
  $('intro').hidden=true
  $('hud').hidden=false
  last=performance.now()
  sound.start()
  if(key)tap(key)
}
function tap(key){input(key,true);input(key,false)}
function input(key,on){
  if(failed||!ready)return
  if(!started){
    if(on&&(key==='Enter'||key===' '||'012345p'.includes(key)))start(key==='Enter'||key===' '?'':key)
    return
  }
  if(photo){if(key==='Escape'&&on)photo=-1;return}
  if(on&&key==='t')pace.reset()
  if(['n','i','k'].includes(key)){
    if(!on)return
    if(key==='i')stats=!stats
    if(key==='n'){sound.enabled=!sound.enabled;say(sound.enabled?'声音已开启':'已静音')}
    if(key==='k'){photo=1;w._blurInput()}
  }else{
    const code=special[key]??(key.length===1?key.charCodeAt(0):-1)
    if(code<0||code>=136)return
    w._key(code,+on)
    if(on&&('012345pbrg'.includes(key)||key==='west'||key==='east')){
      r.reset=true;freeze=true;until=0
    }
  }
  update(state(w))
}
function controls(){
  $('play').onclick=()=>start()
  $('ride').onclick=()=>{start('2');if(!state(w)[3])tap('c')}
  $('tour').onclick=()=>start('p')
  $('expand').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{say('请使用浏览器的全屏菜单')}
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('button[data-key]')
    if(button){tap(button.dataset.key);button.blur()}
  })
  function keyboard(e){
    if(e.altKey||e.ctrlKey||e.metaKey)return
    if(e.target.closest('button')&&e.key==='Enter')return
    const key=e.code.startsWith('Key')?e.code.slice(3).toLowerCase():e.code.startsWith('Digit')?e.code.slice(5):e.key
    if(key.length!==1&&!(key in special)&&key!=='Enter')return
    if(!started&&key==='Tab')return
    e.preventDefault()
    if(!e.repeat)input(key,e.type==='keydown')
  }
  addEventListener('keydown',keyboard)
  addEventListener('keyup',keyboard)
  addEventListener('blur',()=>{w._blurInput();blurred=true;sound.sync([],true)})
  addEventListener('focus',()=>{blurred=false;last=performance.now()})
  document.addEventListener('visibilitychange',()=>{w._blurInput();last=performance.now();sound.sync(state(w),document.hidden)})
  let drag
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if(!started||photo||drag)return
    canvas.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,dist:0,right:e.button===2}
    if(drag.right)input('x',true)
  }
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId||photo)return
    const x=e.clientX-drag.x,y=e.clientY-drag.y
    drag.x=e.clientX;drag.y=e.clientY;drag.dist+=Math.hypot(x,y)
    w._drag(x/innerWidth,y/innerWidth,+e.shiftKey)
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(drag?.id!==e.pointerId)return
    if(drag.right)input('x',false)
    else if(drag.dist<4&&e.type==='pointerup'&&!photo)w._strike(2*e.clientX/innerWidth-1,(innerHeight-2*e.clientY)/innerWidth)
    drag=null
  }
  canvas.onwheel=e=>{if(!photo)w._wheel(-Math.sign(e.deltaY)*Math.min(2,Math.abs(e.deltaY)/30))}
  for(const b of document.querySelectorAll('[data-hold]')){
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);input(b.dataset.hold,true)}
    b.onlostpointercapture=()=>input(b.dataset.hold,false)
  }
  const stick=$('stick')
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
  stick.onpointermove=e=>{
    if(!stick.hasPointerCapture(e.pointerId))return
    const rect=stick.getBoundingClientRect(),x=e.clientX-rect.left-51,y=e.clientY-rect.top-51
    const f=32/Math.max(32,Math.hypot(x,y))
    stick.firstChild.style.transform='translate('+x*f+'px,'+y*f+'px)'
    for(const [key,d] of Object.entries({w:-y,a:-x,s:y,d:x}))input(key,d>13)
  }
  stick.onlostpointercapture=()=>{stick.firstChild.style.transform='';for(const k of 'wasd')input(k,false)}
}
async function buildMap(){
  const pts=await (await get('path.json')).json()
  $('route').setAttribute('points',pts.map(([x,z])=>[814+x,662.5-z].join(',')).join(' '))
  const pins=[[0,17,1],[-346,-168,-1],[136,93,1],[5,201,-1],[4,318,1]]
  pins.forEach(([x,z,side],i)=>{
    const b=document.createElement('button')
    b.style.left=(814+x+side*134)/16+'%';b.style.top=(662.5-z)/10.24+'%'
    b.dataset.key=String(i+1);b.textContent=(i+1)+' '+sites[i+1]
    document.querySelector('.plate').append(b)
    const link=document.createElement('button')
    link.dataset.key=String(i+1);link.innerHTML='<small>'+(i+1)+'</small>'+sites[i+1].slice(-2)
    $('places').append(link)
  })
}
function tips(s){
  const sets=[
    [['j',s[13]?'停步':'循山径'],['f','凌空'],['p','巡游']],
    [['f','着陆'],['g','骑龙'],['p','巡游']],
    [['c',s[3]?'龙背':'外景'],[' ',s[16]?'悬停':'乘风'],['f','离龙']],
    [['c',s[3]?'船头':'船尾'],[' ',s[17]?'停舟':'顺流'],['b','离舟']],
    [[' ',s[8]?'继续':'定格'],['c','乘龙机位'],['p','接管']]
  ]
  if(s[1]===3&&s[0]===0)sets[0]=[['x','引雷'],['f','凌空'],['p','巡游']]
  return sets[s[0]].map(([k,name])=>'<button data-key="'+k+'"><kbd>'+(k===' '?'空格':k.toUpperCase())+'</kbd>'+name+'</button>').join('')
}
function update(s){
  const [mode,here,q,outside,x,y,z,t,paused,map,help,hidden]=s
  const panel=map||help||paused&&mode!==4
  $('hud').hidden=!started||!!panel||!!hidden||!!photo
  $('reticle').hidden=!s[14]||!!hidden
  $('overlay').hidden=!panel||!!photo
  if(panel){
    $('map').hidden=!map;$('help').hidden=!help;$('pause').hidden=!!(map||help)
    $('panelTitle').textContent=map?'山河舆图':help?'游览指南':'游踪暂歇'
    $('pin').setAttribute('transform','translate('+(814+x)+' '+(662.5-z)+') rotate('+Math.atan2(s[20],s[21])*180/Math.PI+')')
    $('quality').textContent='T　'+grades[q]
    $('sound').textContent='N　声音'+(sound.enabled?'开':'关')
  }
  $('mute').classList.toggle('muted',!sound.enabled)
  if($('site').textContent!==sites[here])$('site').textContent=sites[here]
  const modeText=modes[mode]+(mode===4?'　'+(paused?'定格　':'')+s[12].toFixed(1)+' 秒':outside?'　外景':s[13]?'　循山径':'')
  if($('mode').textContent!==modeText)$('mode').textContent=modeText
  $('stats').hidden=!stats
  if(stats)$('stats').textContent=fps+' FPS　'+grades[q]+'　'+[x,y,z].map(v=>v.toFixed(1)).join(' / ')
  const current=tips(s)
  if(current!==previous){$('tips').innerHTML=current;previous=current}
  for(const b of $('places').children)b.classList.toggle('active',+b.dataset.key===here)
  const scene=r.scene
  const streaming=scene.pending>0
  $('stream').hidden=!streaming
  if(streaming)$('stream-text').textContent='载入山景　'+(scene.pending)+' 块　'+(scene.total/1e6).toFixed(1)+' MB'
  const msg=performance.now()<until?notice:w.UTF8ToString(w._note())
  $('toast').hidden=!msg||!!hidden||!!panel
  $('toast').textContent=msg
  sound.sync(s,blurred||!!photo||freeze)
}
async function photograph(){
  await r.highTextures?.()
  size(2,true)
  const total=r.lite?1:12
  for(let j=0;j<total&&photo>0;j++){
    $('toast').hidden=false;$('toast').textContent='留影　'+(j+1)+' / '+total+'　·　Esc 取消'
    r.render(j,total)
    if(j===total-1){
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
      if(blob&&photo>0){
        const a=document.createElement('a')
        a.href=URL.createObjectURL(blob);a.download='天阙行 · '+sites[state(w)[1]]+' '+Date.now()+'.png';a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),10000)
      }
    }
    await r.d?.queue.onSubmittedWorkDone()
    await waitFrame()
  }
  say(photo<0?'留影已取消':'已生成无界面 PNG')
  photo=0;last=performance.now()
}
async function run(){
  let d
  if(!preferLite&&navigator.gpu){
    try{
      const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'})
      d=await adapter?.requestDevice()
    }catch(e){console.warn('改用轻量渲染',e)}
  }
  if(d){
    d.onuncapturederror=e=>fail(e.error)
    d.lost.then(()=>fail(Error('图形设备连接已中断，请重新加载。')))
  }
  const renderer=d?import('./gpu.mjs'):import('./lite.mjs')
  const route=$('routeMode')
  route.textContent=d?'切换轻量版':'切换高清版'
  route.href=d?'?mode=lite':'?mode=hd'
  route.hidden=!d&&!navigator.gpu
  document.querySelector('.platform').textContent=d?'WEBGPU　/　高清漫游':'WEBGL 2　/　轻量漫游'
  setProgress(5,'正在准备五境')
  const module=await WebAssembly.compile(await inflate('realm.wasm.bin'))
  w=await createWorld({instantiateWasm(imports,done){
    done(new WebAssembly.Instance(module,imports),module)
  }})
  sound=new Sound(w)
  const {Renderer}=await renderer
  r=new Renderer(d,canvas,w)
  setProgress(8,r.lite?'正在载入五境与白龙':'正在载入云纹与日照')
  await Promise.all([r.init(fail,k=>setProgress(8+k*38,'正在载入山石与画屏')),buildMap()])
  // Start in the interactive grade. The T key still selects original higher grades.
  for(let i=0;i<2&&state(w)[2]!==0;i++){w._key(116,1);w._key(116,0)}
  size(0)
  controls()
  let warm=0,previousFrame=Promise.resolve(),idle=false,previousCamera=-1
  while(!failed){
    const now=await waitFrame()
    const scene=r.scene
    if(!started&&ready&&warm>=13&&!scene.pending)continue
    if(blurred&&started){last=now;continue}
    if(photo){await photograph();continue}
    const dt=Math.max(0,(now-last)*.001)
    last=now
    if(started&&!freeze&&!blurred)w._tick(dt)
    const s=state(w)
    if(started&&!freeze&&!s[8]&&!s[9]&&!s[10]&&s[2]!==2)pace.sample(dt)
    size(s[2])
    const stopped=!!(s[8]||s[9]||s[10])
    // Retain the paused frame. C and wheel/key commands may change it.
    if(idle&&stopped&&!r.reset&&!scene.active&&!scene.pending&&previousCamera===s[22])continue
    idle=stopped
    previousCamera=s[22]
    r.moving=s[0]===2||s[0]===4
    r.render()
    if(started){
      freeze=false
      ticks++;seconds+=dt
      if(seconds>.64){fps=Math.round(ticks/seconds);ticks=seconds=0}
      update(s)
    }else{
      warm=r.skyLayer
      if(!ready){
        setProgress(85,'正在绘制云海')
        if(warm>=1){
          ready=true
          $('ride').disabled=$('play').disabled=$('tour').disabled=false
          setProgress(100,mobile?'拖动环顾　·　左侧摇杆控制方向':'按 2 骑龙　·　按 P 巡游　·　按 T 切换画质')
        }
      }
    }
    // Allow the CPU to prepare the next view while the GPU renders this one.
    // Never allow more than two submitted frames to accumulate.
    const done=d?.queue.onSubmittedWorkDone()
    await previousFrame
    previousFrame=done
  }
}
run().catch(fail)
