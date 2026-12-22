// Compare master edits in the same run. Drive both players from one timeline.
const esc = v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export function compareButton(d,job){
 return job.edit&&d.jobs.some(x=>x.edit?.run_id===job.edit.run_id&&x.id!==job.id&&x.archived)?
    `<button class="button small" data-pair="${job.id}">同步对比 A/B</button>`:'';
}
export function showPair(ctx,modal,id){
 const d=ctx.state.detail,first=d.jobs.find(x=>x.id===id);
 if(!first?.edit)return;
 const batch=d.jobs.filter(x=>x.archived&&x.edit?.run_id===first.edit.run_id)
   .sort((a,b)=>a.edit.variant.localeCompare(b.edit.variant));
 if(batch.length<2)return;
 const left=batch[0],right=first===left?batch[1]:first;
 const frame=(job,n)=>`<div class="pair-cell">
    <div class="actions"><select aria-label="${n?'右边':'左边'}版本" data-version-select>
    ${batch.map(x=>`<option value="${x.id}" ${job===x?'selected':''}>${esc(x.edit.variant)} 版 · ${esc(x.edit.language)}</option>`).join('')}</select>
    <button class="button small" type="button" data-sound="${n}">听这版</button></div>
    <video muted playsinline preload="auto"></video><h3></h3><p class="help"></p>
    <div class="actions"><button class="button small" type="button" data-select-qa>验收</button>
    <button class="button small" type="button" data-select-cut>重剪</button></div></div>`;
 modal('逐帧对照 · '+first.edit.run_id.slice(0,8),`<div class="pair-grid">${frame(left,0)+frame(right,1)}</div>
   <div class="pair-timeline"><input id="pair-scrub" aria-label="帧位置" type="range" min="0" max="1" value="0" step="1">
    <span class="mono" id="pair-position"></span></div>
   <div class="actions" id="pair-control">
    <button type="button" id="pair-play" class="button primary">同步播放</button>
    <button type="button" class="button small" id="pair-prev">上一帧</button>
    <button type="button" class="button small" id="pair-next">下一帧</button>
    <button type="button" class="button small" id="pair-home">回片头</button>
    <label class="check"><input type="checkbox" id="pair-loop" checked>循环前三秒</label>
   </div>
   <p class="help" id="pair-help">按每秒 30 帧定位。一次只听一个版本，切换版本不会写入审核结论。</p>`,'wide-dialog');
 const dialog=document.querySelector('#inspector'),$=q=>dialog.querySelector(q),cells=[...dialog.querySelectorAll('.pair-cell')];
 const players=cells.map(x=>x.querySelector('video')),picks=cells.map(x=>x.querySelector('select'));
 const seek=$('#pair-scrub'),btn=$('#pair-play'),loop=$('#pair-loop'),position=$('#pair-position');
 let focus=0,playing=false,raf=0,index=0,max=Math.max(1,Math.round(Number(left.duration)*30)),ended=false;
 const job=n=>batch.find(x=>x.id===picks[n].value);
 const limit=()=>loop.checked?Math.min(90,max):max;
 function audio(n){
   focus=n;
   players.forEach((video,i)=>{
     video.muted=i!==n;
     const button=cells[i].querySelector('[data-sound]');button.textContent=i===n?'正在听':'听这版';
     button.setAttribute('aria-pressed',String(i===n));cells[i].classList.toggle('audible',i===n);
   });
 }
 function label(){
    seek.max=max-1;seek.value=index;
    position.textContent=(index/30).toFixed(2)+' s　/　'+(index+1)+' · '+max+' 帧';
 }
 function jump(to){
   index=Math.min(max-1,Math.max(0,Math.round(to)));
   for(const video of players)if(video.readyState>=1)video.currentTime=(index+.08)/30;
   label();
 }
 function stop(){
   cancelAnimationFrame(raf);playing=false;players.forEach(v=>v.pause());btn.textContent='同步播放';
 }
 function tick(){
   if(!dialog.open||!seek.isConnected||ended){stop();return}
   if(!playing)return;
   const master=players[focus],other=players[1-focus];
   index=Math.min(max-1,Math.floor(master.currentTime*30));
   if(master.ended||master.currentTime>=limit()/30-.005){
     if(loop.checked){jump(0);for(const p of players)if(p.paused)p.play().catch(stop)}
     else{stop();jump(max-1);return}
   }else if(Math.abs(other.currentTime-master.currentTime)>.05)other.currentTime=master.currentTime;
   label();raf=requestAnimationFrame(tick);
 }
 async function play(){
    if(playing){stop();jump(index);return}
    if(index>=limit()-1)jump(0);
    try{
       playing=true;btn.textContent='暂停';
       await Promise.all(players.map(p=>p.play()));
       if(playing&&!ended)tick();
    }catch{stop();if($('#pair-help'))$('#pair-help').textContent='文件尚未载入或当前浏览器无法播放，请检查本版成片。'}
 }
 function update(n){
    const current=job(n),cell=cells[n],v=players[n],qa=d.factory.media.find(x=>x.job_id===current.id);
    const path=ctx.route(d.project.id,'/videos/'+current.id+'/qa/');
    v.poster=path+'0.jpg';v.src=qa?.burn?path+'ready.mp4':current.download_url;
    v.onloadedmetadata=()=>{if(!playing)v.currentTime=(index+.08)/30};
    v.replaceChildren();
    if(!qa?.burn&&qa?.captioned){const track=document.createElement('track');track.kind='subtitles';track.src=path+'track-0.vtt';track.label=current.edit.language;track.default=true;v.append(track)}
    cell.querySelector('h3').textContent=current.edit.hook;
    const review=d.reviews.find(r=>r.job_id===current.id);
    cell.querySelector('p').textContent=current.edit.voice+' · '+(review?(review.status==='approved'?'已通过':'需修改'):'待审核')+' · '+current.id.slice(0,7);
    cell.querySelector('[data-select-qa]').dataset.approveJob=current.id;
    cell.querySelector('[data-select-cut]').dataset.cutRestore=current.script_id;
    picks[n].dataset.last=current.id;
 }
 picks.forEach((pick,i)=>{
   pick.onchange=()=>{
    stop();const alt=1-i;
    if(pick.value===picks[alt].value){picks[alt].value=pick.dataset.last;update(alt)}
    update(i);audio(focus);
   };
   cells[i].querySelector('[data-sound]').onclick=()=>audio(i);
   update(i);
 });
 seek.oninput=()=>{stop();jump(Number(seek.value))};
 $('#pair-prev').onclick=()=>{stop();jump(index-1)};
 $('#pair-next').onclick=()=>{stop();jump(index+1)};
 $('#pair-home').onclick=()=>{stop();jump(0)};
 btn.onclick=play;
 audio(0);label();
 function release(){
   // A queued close event from a previous desk can arrive after a new dialog opens.
   if(dialog.open&&seek.isConnected)return;
   dialog.removeEventListener('close',release);
   ended=true;stop();for(const v of players){v.removeAttribute('src');v.load()}
 }
 dialog.addEventListener('close',release);
}
