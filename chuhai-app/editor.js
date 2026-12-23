// Live local timeline. Each cut is linked to its own immutable script and rendered media.
const esc = x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const nav=(key,label)=>`<button class="button small" type="button" data-action="stage" data-stage="${key}">${label}</button>`;
const ctrl=(name,txt,extra='')=>`<button type="button" class="button small" data-cut="${name}" ${extra}>${txt}</button>`;
const label=(x,len=30)=>x.length>len?x.slice(0,len)+'…':x;
const choice=(id,name,cur)=>`<option value="${esc(id)}" ${id===cur?'selected':''}>${esc(name)}</option>`;
const voiceMap={英语:'en_US',英文:'en_US',中文:'zh_CN',普通话:'zh_CN',日语:'ja_JP',日文:'ja_JP',法语:'fr_FR',韩语:'ko_KR',西班牙语:'es_ES',德语:'de_DE',泰语:'th_TH',越南语:'vi_VN',印尼语:'id_ID',葡萄牙语:'pt_BR',意大利语:'it_IT',English:'en_US'};
const FRAME=30;
const seconds=x=>Math.round(Number(x||0)*FRAME)/FRAME;
const fmt=x=>Number(x).toFixed(3).replace(/\.?0+$/,'')||'0';

function media(d){
 const clips=d.jobs.filter(x=>x.archived&&x.status==='succeeded').map(x=>{
   const check=d.factory.media.find(m=>m.job_id===x.id);
   return {id:'job:'+x.id,kind:'video',name:(x.edit?.label||x.model)+' · '+x.id.slice(0,6),url:x.download_url,
           duration:check?.seconds||x.duration,original:!x.edit};
 });
 const assets=d.assets.filter(x=>x.selected&&x.media_url&&['video','image'].includes(x.kind)).map(x=>
  ({id:'asset:'+x.id,kind:x.kind,name:x.title,url:x.media_url,duration:x.media_seconds||x.duration}));
 return [...clips.filter(x=>x.original),...assets,...clips.filter(x=>!x.original)];
}
export function editorMarkup(ctx){
 const d=ctx.state.detail,f=d.factory;
 const more=f.locales.map(l=>choice(l.id,l.language+' · 翻译稿','')).join('');
 return `<div class="work-header"><div><h1>分镜与 A/B 剪辑</h1>
 <p>选择已有成片或本地素材。只改变第一段的开场，逐版配音、生成字幕并送审。</p></div>
 <div class="actions">${nav('studio','创作仓库')+nav('script','脚本')+nav('languages','多语言')+nav('library','内容库')}</div></div>
 <form id="cut-form" class="cut-grid">
 <section class="panel cut-view">
  <div class="panel-title"><h2><i data-lucide="monitor-play" class="kai-ico-md"></i> 素材预览</h2><span id="cut-position" class="mono"></span></div>
  <div id="cut-screen"></div><p id="cut-duration" class="help"></p>
  <div class="actions">${ctrl('play','播放这段')+ctrl('sample','试听口播')}</div><audio id="cut-audio" controls hidden></audio>
  <div class="cut-import">
    <label>添加本地画面<input name="upload" type="file" accept=".mp4,.webm,.png,.jpg,.jpeg,.webp" multiple></label>
    <progress hidden id="cut-progress"></progress>
    <p class="help">可一次选多份文件。视频上限 512 MiB，图片上限 24 MiB。仅使用有权制作的素材。</p>
    <button type="button" class="button small" data-action="stage" data-stage="assets">标注白底图及用途</button>
  </div>
 </section>
 <section class="panel cut-sequence">
  <div class="panel-title"><h2><i data-lucide="scissors" class="kai-ico-md"></i> 镜头顺序</h2><strong class="mono" id="cut-total"></strong></div>
  <div class="cut-row"><select aria-label="分镜来源" name="script"><option value="original">当前脚本</option>${more}<option value="blank">空白分镜</option></select>${ctrl('load','载入分镜')}</div>
  <p id="cut-source-msg" class="help"></p>
  <div id="cut-ruler"></div><div id="cut-clips"></div>
  <div class="actions">${ctrl('add','＋ 加一段')}${ctrl('all','全部使用当前画面')}</div>
  <p class="help">实际起止按每秒 30 帧对齐。每段至少 0.5 秒，全片共 2 至 30 秒。素材原音会被系统配音替换，选保留原音可单独调整字幕。</p>
 </section>
 <section class="stack cut-options">
  <section class="panel">
   <div class="panel-title"><h2><i data-lucide="split" class="kai-ico-md"></i> 开场对照</h2><strong id="cut-count"></strong></div>
   <p class="help">A 版使用第 1 段。每增加一行，就多输出一条独立成片。</p>
   <label>其他开场（最多 4 条）<textarea name="alternatives" rows="3" placeholder="每行一句，尽量与第一段时长匹配"></textarea></label>
   <div id="cut-suggestions"></div>
   <div class="form-grid">
    <label>口播语言<input name="language" maxlength="100" required></label>
    <label>画幅<select name="ratio"><option>9:16</option><option>1:1</option><option>16:9</option></select></label>
    <label class="wide">声音<select name="voice"><option value="silent">静音 · 只做字幕</option><option value="original">保留各段原音</option></select></label>
    <label class="wide">取景<select name="fit"><option value="contain">完整保留画面 · 留边适配</option><option value="fill">居中铺满 · 边缘裁切</option></select></label>
   </div>
   <label class="check"><input type="checkbox" name="burn">另存画内字幕版 MP4</label>
   <p class="help" id="cut-tools"></p>
  </section>
  <section class="panel">
   <label>成片标题<input name="title" maxlength="220" required></label>
   <label>选题角度<input name="angle" maxlength="240" placeholder="例如 桌面摆放与配色" required></label>
   <label>共用发布文案<textarea name="caption" rows="2" maxlength="2800" placeholder="留空时，各版使用实际台词"></textarea></label>
   <p class="help" id="cut-facts"></p><div class="actions">${nav('settings','核实商品事实')}</div>
   <p class="form-error" id="cut-error" role="alert" hidden></p>
   <button type="submit" class="button primary">剪辑并送审</button>
   <p class="help">本机制作，无模型请求。不会自动批准或发布。</p>
  </section>
 </section></form>`;
}

function upload(file,ctx,pid,progress){
 return new Promise((resolve,reject)=>{
  const req=new XMLHttpRequest();
  req.open('POST',ctx.route(pid,'/assets/file'));
  req.setRequestHeader('Content-Type',file.type||'application/octet-stream');
  req.setRequestHeader('X-Asset-Name',encodeURIComponent(file.name));
  req.setRequestHeader('X-Asset-Role','reference');
  req.responseType='json';
  req.upload.onprogress=ev=>{if(ev.lengthComputable)progress.value=ev.loaded/ev.total};
  req.onerror=()=>reject(new Error('文件传输中断，请重新选择。'));
  req.onload=()=>req.status===201?resolve(req.response):reject(new Error(req.response?.error||'素材导入失败。'));
  req.send(file);
 });
}
export function mountEditor(root,ctx){
 const d=ctx.state.detail,pid=d.project.id,config=d.factory.settings;
 const $=q=>root.querySelector(q),form=$('#cut-form'),f=form.elements,err=$('#cut-error');
 const button=name=>form.querySelector(`[data-cut="${name}"]`);
 const img=$('#cut-screen'),audio=$('#cut-audio'),saveKey='timeline-v2-'+pid;
 const list=$('#cut-clips'),ruler=$('#cut-ruler'),submit=form.querySelector('[type=submit]');
 const lang=d.project.language.split(/[,，、]/)[0]||'英语';
 let pool=media(d),idx=0,voiceOpts=[],clipList=[],parent='',revision='',loading=true,uploading=false,sending=false,voiceUrl='',op='',lastBody='',prompt='',suggestions=[],disposed=false;
 const source=id=>pool.find(x=>x.id===id);
 const read=()=>[...list.querySelectorAll('.cut-piece')].map(node=>Object.fromEntries(['source','start','seconds','line'].map(key=>[key,node.querySelector('[name='+key+']').value])));
 const alternatives=()=>f.alternatives.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 function message(text=''){err.textContent=text;err.hidden=!text;if(text)ctx.notify(text,'error')}
 function snapshot(){
   return {clips:read(),script_id:parent,revision,burn:f.burn.checked,alternatives:alternatives(),
    ...Object.fromEntries(['voice','fit','title','angle','language','ratio','caption'].map(k=>[k,f[k].value]))};
 }
 function remember(){if(loading||disposed)return;try{sessionStorage.setItem(saveKey,JSON.stringify(snapshot()))}catch{}}
 function defaultVoice(){
  const name=f.language.value,locale=voiceMap[name]||name.replace('-','_');
  return voiceOpts.find(v=>v.locale===locale)?.name||voiceOpts.find(v=>v.locale.slice(0,2)===locale)?.name||'silent';
 }
 function newShot(s=pool[0]){
  return {source:s?.id||'',start:0,seconds:Math.min(3,s?.duration||3),line:''};
 }
 function initial(){
  const blank=f.script.value==='blank',alt=d.factory.locales.find(x=>x.id===f.script.value);
  const s=blank?null:(alt||d.script),from=pool[0],seq=s?.scenes||[];
  const total=seq.reduce((sum,c)=>sum+c.seconds,0);
  const length=from?.kind==='video'&&from.duration?Math.min(30,from.duration):total;
  let at=0,point=0;
  const clips=seq.slice(0,12).map((c,i)=>{
   at+=c.seconds;
   const end=Math.round(at*length*FRAME/total)/FRAME;
   const row={source:from?.id||'',start:from?.kind==='video'?fmt(point):0,seconds:fmt(end-point),line:c.voiceover};point=end;return row;
  });
  const msg=from?.duration&&seq.length&&Math.abs(length-total)>.05?`分镜 ${total} 秒，已按首条素材的 ${length} 秒分配镜头。请逐段核对。`:'';
  prompt=seq.length>12?'已载入前 12 段，超出的镜头请另建一批。':msg;
  return {clips:clips.length?clips:[newShot()],script_id:blank?'':d.script_id,
          title:(d.script?.title||d.project.product).slice(0,220),language:alt?.language||lang,
          angle:(d.factory.analysis.angle||d.project.product).slice(0,240),alternatives:[],
          caption:s?.caption||'',fit:'contain',ratio:config.ratio,burn:!f.burn.disabled};
 }

 function loadEdit(edit) {
  parent=edit.script_id||'';
  revision=edit.revision||'';
  if(revision){const old=d.reviews.find(r=>r.id===revision);if(old)prompt='退回意见 · '+old.notes}
  for(const k of ['language','fit','title','angle','ratio','caption'])f[k].value=edit[k]||'';
  f.burn.checked=!f.burn.disabled&&edit.burn!==false;
  f.alternatives.value=edit.alternatives?.join('\n')||'';
  f.voice.value=edit.voice||defaultVoice();
  if(f.voice.selectedIndex<0)f.voice.value='silent';
  prompt=parent&&parent!==d.script_id?'编导已保存新脚本，请重新载入或从空白分镜开始。':prompt;
  $('#cut-source-msg').textContent=prompt;
  const translated=d.factory.locales.find(x=>x.language===edit.language);
  suggestions=[...new Set((translated?[translated.hook]:[...(d.script?.ab_hooks||[]),...(d.plan?.angles||[]).map(x=>x.hook)]).filter(Boolean))];
  $('#cut-suggestions').innerHTML=suggestions.length?`<details><summary>从已有钩子选用 · ${suggestions.length}</summary>${suggestions.map((t,i)=>ctrl('suggest',esc(t),'data-choice="'+i+'"')).join('')}</details>`:'';
  idx=0;drawShots(edit.clips);
 }
 function drawShots(shots){
  idx=Math.max(0,Math.min(idx,shots.length-1));
  list.innerHTML=shots.map((s,i)=>{
    const src=source(s.source);
    return `<div class="cut-piece" data-clip="${i}">
    <div class="cut-row"><button class="clip-num" type="button" data-cut="select">${String(i+1).padStart(2,'0')}　${i?'分镜':'开场 A'}</button>
    <div>${ctrl('up','↑','aria-label="上移"'+(!i?' disabled':''))}${ctrl('down','↓','aria-label="下移"'+(i===shots.length-1?' disabled':''))}${ctrl('remove','移除',shots.length===1?'disabled':'')}</div></div>
    <label>画面<select name="source" required>
    ${!src?choice('',s.source?'素材已排除，请重选':'选择素材',''):''}
    ${pool.map(x=>choice(x.id,label(x.name)+(x.duration?' · '+fmt(x.duration)+'s':''),s.source)).join('')}</select></label>
    <div class="cut-row"><label>素材起点（秒）<input type="number" name="start" min="0" step="any" required value="${esc(s.start)}" ${src?.kind==='image'?'readonly':''}></label>
    <label>片段时长（秒）<input type="number" name="seconds" min="0.5" max="30" step="any" required value="${esc(s.seconds)}"></label></div>
    <label>口播与字幕<input name="line" maxlength="160" required placeholder="${i?'该镜头的台词':'A 版第一句话'}" value="${esc(s.line)}"></label>
    <p class="help clip-warn"></p></div>`;
  }).join('');
  refresh();preview();
 }
 function highlight(){
   [...list.children].forEach((n,i)=>n.classList.toggle('current',idx===i));
   [...ruler.children].forEach((n,i)=>n.classList.toggle('current',idx===i));
 }
 function refresh(){
  clipList=read();
  const count=1+alternatives().length;
  const total=clipList.reduce((a,b)=>a+seconds(b.seconds),0);
  $('#cut-total').textContent=fmt(total)+' s';
  $('#cut-position').textContent=String(idx+1).padStart(2,'0')+' / '+String(clipList.length).padStart(2,'0');
  $('#cut-count').textContent=count+' 版';
  ruler.innerHTML=clipList.map((c,i)=>`<button type="button" data-cut="select" data-clip="${i}" style="flex:${Math.max(Number(c.seconds),.1)}" title="${esc(c.line)}">${i+1}</button>`).join('');
  highlight();button('add').disabled=clipList.length>=12;
  button('sample').disabled=!f.voice.value||['silent','original'].includes(f.voice.value);
  const problems=[];
  clipList.forEach((c,i)=>{
    const media=source(c.source),end=Number(c.start)+seconds(c.seconds),hint=list.children[i].querySelector('.clip-warn');
    const warning=!media?'先选择这一段的画面。':media.kind==='video'&&media.duration&&end>media.duration+.05?'片段超出素材末尾，请调整起点或时长。':media.kind==='image'&&f.voice.value==='original'?'静态图片没有原音。':'';
    if(warning)problems.push(warning);
    hint.textContent=warning;hint.hidden=!warning;
  });
  const busy=['running','queued','video'].includes(ctx.state.detail?.factory?.run?.status);
  const missing=!d.factory.analysis.facts.length;
  const reason=loading?'正在读取配音设置':uploading?'正在上传':sending?'正在提交':busy?'批次执行中':missing?'请先核实商品事实':
    problems.length?'请检查画面与时长':total<2||total>30.001?'总时长应为 2 至 30 秒':count>5?'最多 5 版':'';
  submit.disabled=!!reason;submit.textContent=reason||`制作 ${count} 版并送审`;
 }
 function preview(play=false){
   const c=clipList[idx],src=c&&source(c.source);
   img.querySelector('video')?.pause();audio.pause();
   img.style.aspectRatio=f.ratio.value.replace(':','/');
   img.classList.toggle('fill',f.fit.value==='fill');
   img.innerHTML=src?(src.kind==='image'?`<img alt="预览" src="${esc(src.url)}">`:`<video controls playsinline preload="auto" src="${esc(src.url)}"></video>`)+'<span></span>':'<div>导入本地画面或选择已归档成片</div>';
   const vid=img.querySelector('video'),text=img.querySelector('span');
   if(text)text.textContent=c.line;
   button('play').disabled=!vid;
   $('#cut-duration').textContent=src?src.name+(src.duration?' · 原长 '+fmt(src.duration)+' 秒':''):'';
   if(!vid)return;
   vid.muted=f.voice.value!=='original';
   const start=Math.max(0,Number(c.start)),end=start+Number(c.seconds);
   vid.onloadedmetadata=()=>{
     if(!Number.isFinite(vid.duration)||disposed||!vid.isConnected)return;
     src.duration=src.duration&&Math.abs(vid.duration-src.duration)<.12?src.duration:vid.duration;$('#cut-duration').textContent=src.name+' · 原长 '+fmt(src.duration)+' 秒';
     vid.currentTime=Math.min(start||.001,vid.duration);
     if(play)vid.play().catch(()=>ctx.notify('请在预览中点播放。'));
     refresh();
   };
   vid.ontimeupdate=()=>{if(!vid.paused&&vid.currentTime>=end)vid.pause()};
 }
 async function listen(){
   const c=clipList[idx],voice=f.voice.value;
   if(!c.line.trim())throw Error('请先填写当前分镜的口播。');
   button('sample').disabled=true;
   try{
    const r=await fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({voice,line:c.line,seconds:c.seconds})});
    if(!r.ok)throw Error((await r.json()).error);
    if(disposed)return;
    if(voiceUrl)URL.revokeObjectURL(voiceUrl);
    voiceUrl=URL.createObjectURL(await r.blob());audio.src=voiceUrl;audio.hidden=false;
    await audio.play().catch(()=>ctx.notify('请点击音频播放键。'));
   }finally{refresh()}
 }
 form.onfocusin=ev=>{
  const el=ev.target.closest('.cut-piece');
  if(el&&idx!==Number(el.dataset.clip)){idx=Number(el.dataset.clip);refresh();preview()}
 };
 form.oninput=ev=>{
  if(loading||ev.target===f.upload)return;
  message();refresh();remember();
  if(ev.target.name==='line'&&img.querySelector('span'))img.querySelector('span').textContent=ev.target.value;
 };
 form.onchange=async ev=>{
  const k=ev.target.name;
  if(k==='upload'){
    const files=Array.from(f.upload.files||[]),progress=$('#cut-progress');
    if(!files.length||uploading)return;
    uploading=true;f.upload.disabled=true;progress.hidden=false;refresh();
    let last='',received=0;
    try{
     for(const file of files){
      if(disposed)break;
      if(file.size>512*1024*1024)throw Error('单个视频不能大于 512 MiB。');
      progress.value=0;
      const data=await upload(file,ctx,pid,progress);last='asset:'+data.asset.id;received++;
     }
    }catch(error){message(error.message)}
    finally{
      f.upload.value='';f.upload.disabled=false;uploading=false;progress.hidden=true;
      if(!disposed&&last){
        const detail=await ctx.api(ctx.route(pid));
        if(disposed)return;
        ctx.state.detail=detail;pool=media(detail);
        const items=read(),src=source(last);
        if(src)items[idx]={...newShot(src),line:items[idx].line};
        drawShots(items);remember();ctx.notify('已载入 '+received+' 份画面，最后一份用于当前分镜。');
      }
      refresh();
    }
    return;
  }
  if(k==='language')f.voice.value=defaultVoice();
  if(k==='source'){
    const item=ev.target.closest('.cut-piece'),start=item.querySelector('[name=start]');
    start.value='0';start.readOnly=source(ev.target.value)?.kind==='image';
  }
  refresh();remember();
  if(['source','start','seconds','voice','fit','ratio','language'].includes(k))preview();
 };
 form.onclick=async ev=>{
  const b=ev.target.closest('[data-cut]');if(!b)return;
  message();
  const type=b.dataset.cut,shots=read(),i=Number(b.closest('[data-clip]')?.dataset.clip??idx);
  try{
    if(type==='select'){idx=i;refresh();preview();return}
    if(type==='load'){loadEdit(initial());remember();return}
    if(type==='play'){preview(true);return}
    if(type==='sample'){await listen();return}
    if(type==='suggest'){
       const phrase=suggestions[Number(b.dataset.choice)];
       if(phrase===shots[0].line||alternatives().includes(phrase))throw Error('这个开场已在列表中。');
       if(phrase.length>160)throw Error('这条钩子超出 160 字，请精简后填写。');
       f.alternatives.value=[...alternatives(),phrase].join('\n');refresh();remember();return;
    }
    if(type==='add'){shots.push(newShot(source(shots[idx].source)));idx=shots.length-1}
    if(type==='remove'){shots.splice(i,1);idx=Math.max(0,i-1)}
    if(['up','down'].includes(type)){
      const j=type==='up'?i-1:i+1;[shots[i],shots[j]]=[shots[j],shots[i]];idx=j;
    }
    if(type==='all'){
      const src=source(shots[idx].source);if(!src)throw Error('先选一份画面。');
      let t=0;
      for(const c of shots){c.source=src.id;c.start=src.kind==='image'?0:fmt(t);t+=seconds(c.seconds)}
    }
    drawShots(shots);remember();
    if(type==='add')list.lastElementChild.querySelector('[name=line]').focus();
  }catch(error){message(error.message)}
 };
 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(loading||sending||uploading||submit.disabled)return;
  message();const edit=snapshot(),body=JSON.stringify(edit);
  if(lastBody!==body){lastBody=body;op=crypto.randomUUID()}
  remember();sending=true;refresh();
  try{
   const {run}=await ctx.api(ctx.route(pid,'/pipeline'),{method:'POST',body:{mode:'cut',request_id:op,edit}});
   if(disposed)return;
   const url=new URL(location.href);url.searchParams.delete('trace');url.searchParams.delete('replay');url.hash='runs';
   history.pushState(null,'',url);
   ctx.state.stage='runs';
   await ctx.refreshProject(pid);ctx.notify('已提交本机剪辑 '+run.id.slice(0,8)+'，可查看各版进度。');
  }catch(error){message(error.message)}
  finally{sending=false;if(!disposed)refresh()}
 };
 async function boot(){
  let caps;
  try{caps=await ctx.api('/api/editing')}catch(error){message(error.message);caps={voices:[],burn:false}}
  if(disposed)return;
  voiceOpts=caps.voices;
  f.voice.insertAdjacentHTML('beforeend',voiceOpts.map(v=>choice(v.name,v.name+' · '+v.locale,'')).join(''));
  f.burn.disabled=!caps.burn;
  $('#cut-tools').textContent=caps.burn?'每版保留无字视频、可切换字幕版和 SRT。':'当前设备提供可切换字幕版和 SRT。';
  let stored;
  try{stored=JSON.parse(sessionStorage.getItem(saveKey))}catch{}
  const requested=ctx.state.editSource;
  ctx.state.editSource=null;
  loading=false;
  if(requested?.clips?.length){prompt=requested.feedback?'退回意见 · '+requested.feedback:'已取回该版本的剪辑参数，保存将产生新批次。';loadEdit(requested)}
  else if(stored?.clips?.length&&!requested){prompt='已恢复当前标签页的剪辑草稿。';loadEdit(stored)}
  else{
    if(requested?.id){const pick=source(requested.id);if(pick)pool=[pick,...pool.filter(x=>x!==pick)]}
    if(requested?.language)f.script.value=requested.language;
    loadEdit(initial());
  }
  $('#cut-facts').textContent=d.factory.analysis.facts.length?'核实依据 · '+d.factory.analysis.facts.join('，').slice(0,155):'请先在策略设置中填写已核实的商品事实。';
  remember();
 }
 submit.disabled=true;
 boot().catch(error=>message(error.message));
 return {update(){if(!loading)refresh()},dispose(){disposed=true;audio.pause();img.querySelector('video')?.pause();if(voiceUrl)URL.revokeObjectURL(voiceUrl)}};
}
