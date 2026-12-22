import {compareButton,showPair} from './compare.js';
import {batchButton,showImport,rankingMarkup,compareMarkup,clearBatch} from './intake.js';
import {mountEditor,editorMarkup} from './editor.js';
import {mountOffice,officeMarkup} from './office.js';
import {mountSource,sourcingMarkup} from './sourcing.js';
import {archiveMarkup,researchMarkup,sampleFields} from './research.js';
import {mountStudio,studioMarkup} from './studio.js';
import {names,instructions,approved} from './board.js';
const $=s=>document.querySelector(s);
const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const go=(stage,label,kind='')=>`<button type="button" class="button ${kind}" data-action="stage" data-stage="${stage}">${e(label)}</button>`;
const link=(url,label,save=true)=>`<a class="button small" href="${e(url)}" ${save?'download':'target="_blank" rel="noreferrer"'}>${e(label)}</a>`;
const panel=(label,body)=>`<section class="panel"><div class="panel-title"><h2>${e(label)}</h2></div>${body}</section>`;
const empty=t=>`<div class="empty">${e(t)}</div>`;
const title=(name,sub,buttons='')=>`<div class="work-header"><div><h1>${e(name)}</h1><p>${e(sub)}</p></div><div class="actions">${buttons}</div></div>`;
const details=(obj,heading='查看明细')=>`<details class="io"><summary>${e(heading)}</summary><pre>${e(JSON.stringify(obj,null,2))}</pre></details>`;
const stamp=str=>new Date(str).toLocaleString('zh-CN',{hour12:false});
const hint=text=>`<p class="help">${e(text)}</p>`;
const button=(label,attr='')=>`<button type="button" class="button small" ${attr}>${e(label)}</button>`;
const submit=label=>`<p class="form-error" role="alert" hidden></p><div class="actions"><button type="submit" class="button primary">${e(label)}</button></div>`;
const grid=content=>`<div class="form-grid">${content}</div>`;
function modal(heading,body,kind=''){
  const node=$('#inspector');node.className=kind;
  node.innerHTML=`<div class="dialog-title"><h2>${e(heading)}</h2><button type="button" class="icon-button" aria-label="关闭" data-close>×</button></div>${body}`;
  if(!node.open)node.showModal();node.scrollTop=0;
}
export function roomMarkup(id,ctx){
  return ({store:storeMarkup,editor:editorMarkup,office:officeMarkup,sourcing:sourcingMarkup,archive:archiveMarkup,research:researchMarkup,studio:studioMarkup,
           runs:runsMarkup,settings:settingsMarkup,analytics:analyticsMarkup,library:libraryMarkup,
           languages:languageMarkup,orders:ordersMarkup,accounts:accountsMarkup})[id](ctx);
}
export function mountRoom(root,ctx){
  const id=ctx.state.stage;
  if(id==='editor')return mountEditor(root,ctx);
  if(id==='office')return mountOffice(root,ctx.state.detail);
  if(id==='sourcing')return mountSource(root,ctx);
  if(id==='studio')return mountStudio(root);
  if(id==='runs')return mountRuns(root,ctx);
}
const byId=(id)=>names.find(entry=>entry[0]===id)?.[1]||id;
export function inspectNode(ctx,i,data,ref){
  const [key,name,slug,color,stage]=names[i],d=ctx.state.detail;
  const f=d.factory,trace=data.traceRun,records=(trace||f.run)?.steps?.filter(s=>s.node===key)||[];
  const result=trace&&data.traceStep.node===key?data.traceStep:records.at(-1);
  if(trace){
    const panels=records.map(s=>s===result?stepInfo(s).replace('<details ','<details open '):stepInfo(s)).join('');
    modal('批次回放 · '+name,`<p class="mono">${trace.id.slice(0,8)}　${e(runNames[trace.mode])}　${e(stamp(trace.created_at))}</p>
      <p>${e(instructions[i])}</p>
      ${trace.mode==='audit'?hint('本机检查只读取和核验现有产物。此处完成表示已检查，没有发起新的生产、审批或发布。'):''}
      ${panels||empty('本批次没有到达此节点。')}
      <div class="actions">${button('继续回放','data-close')}${go('runs','运行记录')}</div>`,'wide-dialog');return;
  }
  const ops={assets:'选品素材',settings:'调度策略',analytics:'经营复盘',runs:'批次记录',plan:'选题与关键词',research:'样本库',script:'脚本与分镜',studio:'创作仓库',languages:'多语言字幕',video:'视频生成',library:'内容库',review:'成片验收',accounts:'账号矩阵',publish:'登记发布'};
  const score=['flag','gate','jev'].includes(key)?latestGate(f):'';
  const action=key==='product'?button('编辑商品','data-action="edit-project"')+go('settings','SKU 与事实'):key==='style'?button('生成参考图','data-picture'):key==='assets'?go('research','查看样本'):key==='hook'?go('editor','剪出 A/B 成片')+go('review','回看前三秒'):key==='library'?go('studio','生产流程'):'';
  const extra=key==='choice'?d.plan?.angles:key==='score'?f.analysis.markets:key==='hook'?d.script?.ab_hooks:key==='style'?f.analysis.constraints:key==='memory'||key==='analytics'?f.report:key==='product'?f.analysis.facts:null;
  modal(name,`<div class="node-readout ${color}"><p class="mono">${e(slug)}　/　${ref?'录屏复演 · 参考读数':e(d.project.product)}</p>
   <dl>${data.rows[i].map(([k,v])=>`<dt>${e(k)}</dt><dd>${e(v??'暂无数据')}</dd>`).join('')}</dl>
   <p>${e(instructions[i])}</p>${ref?hint('录屏未披露内部算法。以下入口进入实时项目，复演数字不进入项目。'):score+(extra?details(extra,'项目依据'):'')+(result?details({输入:result.inputs,输出:result.outputs,状态:result.status,时间:stamp(result.created_at)},'上次执行 · 输入与输出'):hint('该节点尚无批次记录。可在运行工作流中执行本机检查。'))}
   <div class="actions">${go(stage,'进入'+ops[stage]+' ↗','primary')}${action}${stage==='runs'?'':go('runs','执行记录')}</div></div>`);
}
export function attachRooms(root,ctx){
  const {state,setStage,selectProject,route,refreshProject,notify,api}=ctx;
  function filter(change){
    let base=state.filter?.project===state.projectId?state.filter:{project:state.projectId};
    state.filter={...base,...change};setStage('research',false);
  }
  document.addEventListener('click',async ev=>{
    const el=ev.target.closest('button,a');if(!el)return;
    const action=el.dataset,dialog=$('#inspector'),d=state.detail;
    if(action.close!=null||el.closest('#inspector')&&action.action)dialog.close();
    if(!d)return;
    try{
      if(action.desk){
        const fresh=await api(route(d.project.id,''));
        if(state.projectId===d.project.id&&state.stage==='office'){
          ctx.updateDesk(fresh);showDesk(ctx,action.desk);
        }
        return;
      }
      if(action.assign){
        dialog.close();setStage('accounts');
        const form=$('[data-task=queue]');
        if(form){form.elements.job_id.value=action.assign;form.elements.account_id.focus()}
        else {$('#workspace [name=handle]')?.focus();notify('先登记一个渠道账号，再选择通过的成片。')}
        return;
      }
      if(action.intake){showImport(ctx,action.intake,modal);return}
      if(el.id==='batch-clear'){clearBatch();setStage('research',false);return}
      if(action.origin){await origins(ctx,action.origin);return}
      if(action.pair){showPair(ctx,modal,action.pair);return}
      if(action.listing){fillListing(ctx,action.listing,$('[data-task=store]'));return}
      if(action.handoff){
        if(dialog.open)dialog.close();
        const row=d.factory.queue.find(x=>x.id===action.handoff),account=d.factory.accounts.find(x=>x.id===row?.account_id);
        if(!account||row.status!=='ready')return;
        state.editPublication=null;
        const key=state.projectId+':publication';
        const prior=state.drafts.get(key);
        if(prior?.get('url')&&prior.get('job_id')!==row.job_id){notify('请先处理发布记录中的待存链接。','error');setStage('publish');return}
        state.drafts.delete(key);setStage('publish');
        const form=$('[data-form="publication"]');
        if(!form)return;
        for(const [key,value] of Object.entries({account_id:account.id,job_id:row.job_id,platform:account.platform,market:account.market,notes:row.notes||''}))form.elements[key].value=value;
        form.elements.job_id.dispatchEvent(new Event('change',{bubbles:true}));
        form.elements.url.focus();
        return;
      }
      if(action.cutMaster||action.cutLocale||action.cutRestore||action.cutNew!=null){
        if(action.cutRestore){
          const {version:v}=await api(route(d.project.id,'/versions/'+action.cutRestore));
          if(d.project.id!==state.projectId||!v?.value?.local_edit)return;
          const s=v.value,m=s.local_edit;
          state.editSource={revision:el.dataset.revision||'',feedback:d.reviews.find(x=>x.id===el.dataset.revision)?.notes||'',title:s.title.split(' · ')[0],caption:s.caption,language:s.language,angle:s.angle,
            alternatives:[],ratio:m.ratio,voice:m.voice,burn:m.burn,fit:m.fit,script_id:'',
            clips:m.shots.map(x=>({source:x.source,line:x.line,start:x.start,seconds:x.frames/30}))};
        }else state.editSource={id:action.cutMaster?'job:'+action.cutMaster:'',language:action.cutLocale};
        dialog.close();setStage('editor');return;
      }
      if(action.traceId){
        const run=action.traceId===d.factory.run?.id?d.factory.run:(await api(route(d.project.id,'/pipeline/'+action.traceId))).run;
        if(state.projectId!==d.project.id)return;
        dialog.close();state.traceRun=run;
        const url=new URL(location.href);url.searchParams.set('trace',run.id);url.searchParams.delete('replay');
        url.hash='overview';history.pushState(null,'',url);setStage('overview');return;
      }
      if(action.openProject)await selectProject(action.openProject,'research');
      if(action.filmTerm!=null){state.filmTerm=Number(action.filmTerm);setStage('research',false);}
      if(el.id==='exit-film-research'||el.id==='replay-research'){
        state.studioRef=el.id==='replay-research';state.filmTerm=0;setStage('research',false);
      }
      if(action.term!=null){if(dialog.open)dialog.close();filter({term:action.term,kind:'all'});}
      if(action.filterKind)filter({kind:action.filterKind});
      if(action.sample){
        const a=d.assets.find(x=>x.id===action.sample);
        modal('标注样本',`<form data-task="sample" data-id="${a.id}">${grid(sampleFields(ctx,a,true))}${submit('保存标注')}</form>`);
      }
      if(action.include){
        const a=d.assets.find(x=>x.id===action.include);
        await api(route(d.project.id,'/assets/'+a.id),{method:'PATCH',body:{selected:!a.selected}});
        await refreshProject(d.project.id);
      }
      if(el.id==='studio-ref'){state.studioRef=!state.studioRef;setStage('studio',false);}
      if(action.production){
        if(state.studioRef){
          const num=Number(action.index);
          modal('原始录屏特写 · 0'+(num+1)+' '+el.querySelector('.production-head').textContent.trim().slice(2),
          `<div class="actions">${button('返回实时项目','data-exit-reference')}</div>`,'reference-modal');
        }else if(action.production==='pictures'){showPictures(ctx,action.index==='1'?'scene':'model');}
        else if(action.index==='0'){state.preselectImage=true;setStage('assets');}
        else setStage(action.production);
      }
      if(action.exitReference!=null){state.studioRef=false;dialog.close();setStage('studio');}
      if(action.picture!=null)showPictures(ctx,'both');
      if(action.runId||action.stopRun||action.checkVideo||action.version||action.fulfill||action.restore||action.refSample!=null||action.approveJob)await handleExtra(el,ctx);
    }catch(error){notify(error.message,'error');}
  });
  root.addEventListener('submit',ev=>{
    if(ev.target.id==='query-form'){ev.preventDefault();filter({term:$('#market-query').value.trim(),kind:'all'})}
  });
  root.addEventListener('input',ev=>{
    if(ev.target.id!=='market-query')return;
    const q=ev.target.value.trim()||state.detail.project.product;
    root.querySelectorAll('[data-search-base]').forEach(a=>a.href=a.dataset.searchBase+encodeURIComponent(q));
  });
  root.addEventListener('change',ev=>{
   if(ev.target.id==='result-sort')filter({sort:ev.target.value});
   if(ev.target.id==='channel-filter')filter({platform:ev.target.value});
   if(ev.target.name==='kind'&&ev.target.form?.dataset.form==='asset'){
     ev.target.form.elements.role.value=({image:'product',note:'reference'})[ev.target.value]||'sample';
   }

  });
  document.addEventListener('submit',async ev=>{
    const form=ev.target.closest('form[data-task]');if(!form)return;
    ev.preventDefault();
    if(form.getAttribute('aria-busy')==='true')return;
    form.setAttribute('aria-busy','true');
    const btn=form.querySelector('button[type=submit]');btn.disabled=true;
    const err=form.querySelector('.form-error');if(err)err.hidden=true;
    const data=Object.fromEntries(new FormData(form)),id=state.projectId;
    try{
      if(form.dataset.task==='sample'){
        await api(route(id,'/assets/'+form.dataset.id),{method:'PATCH',body:data});
        $('#inspector').close();await refreshProject(id);notify('已更新样本标注。');
      }else await handleTask(form,data,id,ctx);
    }catch(error){if(err&&form.isConnected){err.hidden=false;err.textContent=error.message;}else notify(error.message,'error');}
    finally{btn.disabled=false;form.removeAttribute('aria-busy');}
  });
}
export function extendForm(root,ctx){
 const {state}=ctx;
 const a=root.querySelector('[data-form="asset"]');
 if(a){
   a.querySelector('.form-grid').insertAdjacentHTML('beforeend',sampleFields(ctx));
   if(state.preselectImage){state.preselectImage=false;a.elements.kind.value="image";a.elements.role.value="product";}
   root.querySelector('.work-header .actions').insertAdjacentHTML('afterbegin',go('research','样本列表'));
 }
 augmentForms(root,ctx);
}


const runNames={cut:'本机 A/B 剪辑',audit:'本机检查',draft:'文字生产',produce:'成片生产',pictures:'参考图生成',translate:'多语言翻译'};
const statusNames={revision:'需修改',waiting:'待接手',running:'执行中',queued:'排队中',video:'合成中',blocked:'待补正',awaiting_video:'待生成视频',done:'已完成',review:'待人工验收',cancelled:'已停止',failed:'执行失败',interrupted:'服务重启中断'};
const running=r=>['running','queued','video'].includes(r?.status);
const input=(key,label,value='',attr='')=>`<label>${e(label)}<input name="${key}" value="${e(value)}" ${attr}></label>`;
const area=(key,label,value='',attr='')=>`<label class="wide">${e(label)}<textarea name="${key}" rows="3" ${attr}>${e(value)}</textarea></label>`;
const check=(key,label,on=false,more='')=>`<label class="check"><input type="checkbox" name="${key}" ${on?'checked':''} ${more}> ${e(label)}</label>`;
function choose(name,label,options,value,more=''){
 return `<label>${e(label)}<select name="${name}" ${more}>${options.map(pair=>{
  const [val,text]=Array.isArray(pair)?pair:[pair,pair];
  return `<option value="${e(val)}" ${String(val)===String(value)?'selected':''}>${e(text)}</option>`;
 }).join('')}</select></label>`;
}
function stateChip(status){return `<b class="run-tag ${e(status)}">${e(statusNames[status]||status)}</b>`;}
function gateInfo(analysis,cfg){
 return `<section class="gate-info"><div><strong>门槛 ${cfg.threshold.toFixed(2)}</strong><b class="${analysis.pass?'ready':'attention'}">${analysis.confidence.toFixed(2)}　${analysis.pass?'可继续':'待补正'}</b></div>
 ${analysis.checks.map(x=>`<div><span>${x.passed?'✓':'○'}　${e(x.name)}</span><b>${x.passed?'+ '+x.weight.toFixed(2):'—'}</b></div>`).join('')}
 ${analysis.reasons.map(reason=>`<p class="attention">${e(reason)}</p>`).join('')}
 ${hint('本机规则将已满足项权重相加。禁词、未核实参数和分镜时长异常会单独拦截。该分数不预测销量。')}</section>`;
}
function latestGate(f){
 const step=f.run?.mode==='cut'&&f.run.steps?.find(s=>s.node==='gate'&&s.outputs?.confidence!=null);
 if(!step)return gateInfo(f.analysis,f.settings);
 return hint('本次剪辑 · '+f.run.id.slice(0,8))+
  gateInfo({...step.outputs,checks:step.inputs.checks},{threshold:step.inputs.threshold})+
  '<details class="io"><summary>当前编导稿的门槛</summary>'+gateInfo(f.analysis,f.settings)+'</details>';
}
function stepInfo(s){
 const time=Math.max(0,new Date(s.updated_at)-new Date(s.created_at));
 return `<details class="step-item"><summary><span>${e(byId(s.node))}</span><time>${time<1000?time+' ms':(time/1000).toFixed(1)+' s'}</time>${stateChip(s.status)}</summary>
 <p>${e(stamp(s.created_at))}</p><strong>输入</strong><pre>${e(JSON.stringify(s.inputs,null,2))}</pre><strong>输出</strong><pre>${e(JSON.stringify(s.outputs,null,2))}</pre></details>`;
}
function runInfo(run){
 if(!run)return empty('未运行过批次。可先选择本机检查。');
 return `<div class="run-summary"><b>${e(runNames[run.mode])}　·　${run.id.slice(0,8)}</b>${stateChip(run.status)}</div>
 <p class="run-message">${e(run.message)}</p>${run.mode==='audit'?hint('完成表示已检查本节点。没有生成新内容、审批或发布。'):''}<p class="help">${stamp(run.created_at)}　/　${e(byId(run.node))}</p>
 <div class="actions">${running(run)?button('停止后续调度',`data-stop-run="${run.id}"`):''}
 ${running(run)?go('overview','看板追踪'):run.steps?.length?button('在看板回放',`data-trace-id="${run.id}"`):go('overview','返回看板')}${run.status==='review'?go('review','验收成片','primary'):run.status==='revision'?go('review','查看修改意见','primary'):run.status==='awaiting_video'?go('studio','检查分镜'):['blocked','failed','interrupted'].includes(run.status)?(run.mode==='cut'?go('editor','返回剪辑草稿'):go('script','修改脚本')):''}
 ${run.mode==='cut'&&run.job_id?go('library','查看各版成片'):run.job_id?go('video','查看视频任务'):''}</div>
 <div class="steps">${(run.steps||[]).map(stepInfo).join('')}</div>`;
}
function historyList(f){
 return f.runs.map(x=>`<button class="history-run" data-run-id="${x.id}"><span>${e(runNames[x.mode])} · ${x.id.slice(0,6)}<small>${stamp(x.created_at)}</small></span>${stateChip(x.status)}</button>`).join('')||hint('每批记录节点的输入、输出与状态。');
}
function imageOptions(d,localOnly=false){
 return d.assets.filter(x=>x.selected&&x.kind==='image'&&(x.media_url||(!localOnly&&x.url.startsWith('https:'))))
   .map(x=>[x.id,(x.media_url?'本地':'HTTPS')+' · '+d.factory.roles[x.role]+' · '+x.title]);
}
function runsMarkup(ctx){
 const {state,route}=ctx,d=state.detail,f=d.factory,c=f.settings;
 const settings=go('editor','本机 A/B 剪辑','primary')+go('settings','规则和参数')+go('studio','创作仓库')+link(route(d.project.id,'/export'),'导出项目 JSON');
 const controls=`<form data-task="pipeline">
 <fieldset class="mode-list">${[['audit','本机检查','检查已存资料、门槛、成片和字幕。无模型请求。'],['draft','文字生产','生成缺少的选题、脚本和分镜，可选翻译和营销。'],['produce','生产一条成片','完成文字生产，通过门槛后提交一次 Wan，并持续归档。']].map(([mode,name,desc],i)=>`<label><input type="radio" name="mode" value="${mode}" ${i===0?'checked':''}><span>${name}<small>${desc}</small></span></label>`).join('')}</fieldset>
 <section data-paid hidden>
 ${grid(input('duration','分镜总时长（秒）',f.analysis.duration||c.duration,'type="number" min="2" max="30" required')+input('languages','译文语种，逗号分隔',d.project.language,'maxlength="280"'))}
 ${check('refresh','重做选题和脚本，保留历史版本')+check('translate','批量翻译并输出 SRT，最多 6 语种')+check('marketing','同时生成商品页与 A/B 投流草稿')}
 <div data-film hidden>
 ${choose('prepare_images','首帧生产方式',[['none','使用已有首帧或纯文字'],['scene','商品图 → 场景图 → 成片'],['model','商品图 → 模特图 → 成片'],['both','商品图 → 场景图 → 模特图 → 成片']],'none')}
 ${choose('image_asset_id','商品图或首帧参考图',[['',c.strict?'请选择首帧':'纯文字生成'],...imageOptions(d)],'')}
 <div data-chain hidden>
 ${hint('用本地白底图逐张编辑，按生成结果重写脚本，最后一张作为视频首帧。先看图再决定时，使用创作仓库的独立参考图生成功能。')}
 <p class="help" data-chain-cost></p>
 ${check('allow_images','允许本批上传并按所选数量生成参考图')}
 </div>
 ${hint('首帧文件或网址将发送给 Prysm。'+c.model+' · '+c.ratio+' · '+state.config?.video_quality)}
 ${check('allow_video','允许本批提交 1 次计费视频请求')}</div>
 ${hint('主语言使用项目中的第一种语言。最多 4 次文字模型请求。重做后按新分镜重新检查。')}
 ${check('allow_model','允许使用 Prysm 文字模型配额')}</section>
 ${submit('运行本机检查')}</form>`;
 return title('运行工作流','一个批次使用一套项目资料，点击执行记录可展开输入和产物。',settings)+
 `<div class="run-layout"><div class="stack">${panel('调度范围',controls+`<div class="cut-link"><b>已有视频或照片</b>${hint('本机分镜、系统配音、画内字幕与多版开场，逐条入库。')}${go('editor','进入本机剪辑 ↗')}</div>`)}${panel('历史批次',`<div id="run-history">${historyList(f)}</div>`)}</div>
 <section class="panel"><div class="panel-title"><h2>节点记录</h2><small>按执行顺序</small></div><div id="run-summary">${runInfo(f.run)}</div></section>
 <div class="stack">${panel('Flag · 自动门槛',`<div id="run-gate">${latestGate(f)}</div>`)}
 ${panel('项目资料',`<p>${e(d.project.product)}</p><p class="help">${e(d.project.market)}　·　${e(d.project.platform)}　·　${e(d.project.language)}</p><div class="actions">${button('编辑商品','data-action="edit-project"')}${go('assets','补充素材')}</div>`)}</div></div>`;
}
function mountRuns(root,ctx){
 const form=root.querySelector('[data-task=pipeline]'),btn=form.querySelector('[type=submit]');
 function mode(){
  const paid=form.elements.mode.value!=='audit',video=form.elements.mode.value==='produce';
  form.querySelector('[data-paid]').hidden=!paid;form.querySelector('[data-film]').hidden=!video;
  form.elements.allow_model.required=paid;form.elements.allow_video.required=video;
  const fields=form.elements,detail=ctx.state.detail,style=fields.prepare_images.value,chain=video&&style!=='none';
  for(const k of ['duration','languages','refresh','translate','marketing','allow_model'])fields[k].disabled=!paid;
  for(const k of ['prepare_images','image_asset_id','allow_video'])fields[k].disabled=!video;
  const local=detail.assets.filter(x=>x.role==='product'&&x.media_url&&x.selected);
  for(const el of fields.image_asset_id.options){
    const inactive=chain&&!!el.value&&!local.some(a=>a.id===el.value);
    el.disabled=inactive;el.hidden=inactive;
  }
  fields.image_asset_id.options[0].textContent=chain?'选择已入选的本地白底图':detail.factory.settings.strict?'请选择首帧':'纯文字生成';
  if(chain&&(!fields.image_asset_id.value||fields.image_asset_id.selectedOptions[0]?.disabled))fields.image_asset_id.value=local[0]?.id||'';
  fields.image_asset_id.required=video&&(chain||detail.factory.settings.strict);
  form.querySelector('[data-chain]').hidden=!chain;
  fields.allow_images.required=chain;
  fields.allow_images.disabled=!chain;
  if(!chain)fields.allow_images.checked=false;
  const model=detail.factory.settings.image_model;
  const warn=!model?'请在规则和参数里设置图片编辑模型。':!local.length?'请先上传商品白底图并选用。':'';
  form.querySelector('[data-chain-cost]').textContent=warn||('本批另计 '+(style==='both'?2:1)+' 张参考图 · '+model);
  const busy=running(ctx.state.detail.factory.run);
  if(chain&&warn){btn.disabled=true;btn.textContent='待补充参考图或图片模型';return;}
  btn.disabled=busy;btn.textContent=busy?'批次执行中':video?'运行并生成一条视频':paid?'运行文字生产':'运行本机检查';
 }
 form.onchange=event=>{
    if(['prepare_images','image_asset_id','mode'].includes(event.target.name)){
      form.elements.allow_images.checked=false;form.elements.allow_video.checked=false;
    }
    mode();
 };mode();
 return {update(d){
  const expanded=[...root.querySelectorAll('#run-summary .step-item')].map(el=>el.open);
  root.querySelector('#run-summary').innerHTML=runInfo(d.factory.run);
  root.querySelectorAll('#run-summary .step-item').forEach((el,i)=>el.open=!!expanded[i]);
  root.querySelector('#run-history').innerHTML=historyList(d.factory);
  root.querySelector('#run-gate').innerHTML=latestGate(d.factory);
  mode();
 }};
}
function settingsMarkup(ctx){
 const {state}=ctx,d=state.detail,f=d.factory,c=f.settings;
 return title('调度策略','修改后只影响本项目的新任务。已归档版本保留原始记录。',button('编辑商品与市场','data-action="edit-project"')+go('runs','运行工作流','primary'))+
 `<div class="split"><section class="panel"><form data-task="settings"><h2>商品与选题</h2>
 ${grid(input('sku','商品 SKU',c.sku,'placeholder="商品编号" maxlength="120"')+input('objective','投放意图',c.objective,'maxlength="440"')+
 input('target','目标成片数，仅作进度基准',c.target,'type="number" min="1" max="9999" required')+input('currency','统一记账币种',c.currency,'maxlength="3" pattern="[A-Za-z]{3}" required')+
 area('verified','已核实事实，每行一条',c.verified,'maxlength="3600"')+area('banned','禁用表述，逗号或换行分隔',c.banned,'maxlength="3600"')+
 input('threshold','自动放行门槛',c.threshold,'type="number" min="0" max="1" step=".01" required')+choose('angle','优先创作角度',[['','首个可用选题'],...(d.plan?.angles||[]).map(a=>a.title)],c.angle))}
 ${check('strict','必须有商品白底图并选择首帧后，才可自动生成视频',c.strict)}
 <h2 class="section-heading">生产参数</h2>
 ${grid(choose('style','画面风格',['实景静物','极简白','工业风','科技夜景','生活方式'],c.style)+input('duration','默认时长（秒）',c.duration,'type="number" min="2" max="30" required')+
 choose('model','视频模型',['wan3.0-video','wan3.0-video-prime'],c.model)+choose('ratio','画幅',['9:16','16:9','1:1'],c.ratio)+
 area('scene','场景与光线',c.scene,'maxlength="450"')+area('actor','人物特征与动作',c.actor,'maxlength="450"')+
 input('destination','商品页 / 结账链接',c.destination,'type="url" placeholder="https://…"')+
 input('image_model','可选图片编辑模型',c.image_model,'placeholder="例如 gpt-image-2" maxlength="130"'))}
 ${hint('图片编辑使用同一 Prysm 网关，另行计费。可单独生成参考图，或在生产批次选择从白底图连续生成。视频分辨率读取服务端配置。')}
 ${submit('保存调度策略')}</form></section><div class="stack">
 ${panel('当前项目',`<strong>${e(d.project.product)}</strong><p class="brief">${e(d.project.brief||'未填写商品简报')}</p>${hint([d.project.market,d.project.platform,d.project.language].join(' · '))}`)}
 ${panel('决策检查',gateInfo(f.analysis,c))}${panel('模型接口',hint(state.config?.text_model+' · '+c.model+' · '+state.config?.video_quality)+hint('密钥仅在本地服务端读取。'))}</div></div>`;
}
function showPictures(ctx,role){
 const d=ctx.state.detail,c=d.factory.settings,images=imageOptions(d,true);
 modal('场景与模特参考图',`<p>用所选商品图生成场景图或成年模特展示图。提示词会包含项目中的镜头和人物设定。</p>
 ${!images.length?empty('先上传商品白底图。仅带网址的图片不能直接送入编辑接口。'):''}
 ${!c.image_model?hint('尚未配置可选图片编辑模型。可直接导入已有图片，或在调度策略中填写模型 ID。'):''}
 <div class="actions">${go('assets','导入图片')}${go('settings','调度策略')}</div>
 ${images.length&&c.image_model?`<form data-task="pictures">${choose('image_asset_id','本地参考图',images,images[0][0])}
 ${choose('picture_role','输出范围',[['scene','场景图 · 1 张'],['model','模特图 · 1 张'],['both','场景和模特 · 各 1 张']],role)}
 ${check('allow_images','授权将所选图片交给 '+c.image_model+'，按选定数量计费',false,'required')}${submit('生成并归档参考图')}</form>`:''}`);
}
function languageMarkup(ctx){
 const {state,route}=ctx,d=state.detail,f=d.factory,script=d.script;
 return title('多语言与字幕','保持镜头顺序与时长，已生成的同版本同语种会直接复用。',go('studio','创作仓库')+go('script','脚本分镜'))+
 `<div class="split"><div class="stack">${panel('原稿 · '+d.project.language,(script?`<p>${e(script.voiceover)}</p>${link(script.subtitles_url,'下载分镜 SRT')}`:empty('请先生成脚本。')))}
 ${f.locales.map(x=>panel(x.language,`<p>${e(x.caption)}</p>${x.scenes.map(scene=>`<p>${scene.seconds}s　${e(scene.voiceover)}</p>`).join('')}${link(route(d.project.id,'/locales/'+x.id),'下载 SRT')}${button('用这版配音',`data-cut-locale="${x.id}"`)}`)).join('')}</div>
 ${panel('批量翻译',script?`<form data-task="translate">${input('languages','语种，逗号分隔',d.project.language,'required maxlength="280"')}
 ${hint('一次最多 6 种语言。翻译后，本机已有的同版成片会重新封装可切换的字幕轨。')}
 ${check('allow_model','允许调用一次 Prysm 文字模型',false,'required')}${submit('翻译与对齐')}</form>`:go('script','进入编导'))}</div>`;
}

function captions(qa,base){
 const language={英语:'en',英文:'en',中文:'zh',普通话:'zh',日语:'ja',日文:'ja',韩语:'ko',法语:'fr',德语:'de',西班牙语:'es',越南语:'vi',葡萄牙语:'pt',泰语:'th',阿拉伯语:'ar',印尼语:'id'};
 return (qa?.languages||[]).map((name,i)=>{
   const tag=language[name]||(/^[a-z]{2,3}(-[A-Z]{2})?$/.test(name)?name:'und');
   return `<track kind="subtitles" src="${base}/qa/track-${i}.vtt" srclang="${tag}" label="${e(name)}" ${i===0?'default':''}>`;
 }).join('');
}
function qaMarkup(d,job,route){
 if(!job)return '';
 const base=route(d.project.id,'/videos/'+job.id),qa=d.factory.media.find(x=>x.job_id===job.id);
 const checkNow=job.archived?button(qa?'重新检查':'检查前三秒',`data-check-video="${job.id}"`):'';
 if(!qa)return `<div class="actions">${checkNow}</div>`;
 const isApproved=approved(d).some(x=>x.id===job.id);
 return `<div class="qa-block"><div class="qa-strip">
 ${qa.stamps.map((sec,i)=>`<a href="${base}/qa/${i}.jpg" target="_blank" rel="noreferrer"><img src="${base}/qa/${i}.jpg" alt="开头第 ${sec} 秒"><small>${sec.toFixed(2)} s</small></a>`).join('')}</div>
 <p>${e(qa.hook)}</p>${hint(qa.width+' × '+qa.height+' · '+qa.seconds+'s · '+qa.codec+' / '+(qa.audio||'无音轨')+' · 开头 '+qa.frame_samples+' 帧 · 平均亮度 '+qa.luma+' · 帧间差 '+qa.change)}
 ${qa.notices.map(x=>`<p class="attention">${e(x)}</p>`).join('')}
 <div class="actions">${compareButton(d,job)}${button('成片来源',`data-origin="${job.id}"`)}${qa.burn?link(base+'/qa/ready.mp4?save=1','下载画内字幕版')+link(base+'/qa/ready.mp4','预览画内字幕 ↗',false):''}${qa.captioned?link(base+'/qa/subtitled.mp4?save=1','下载字幕版 MP4')+link(base+'/qa/aligned.srt','对齐字幕 SRT'):''}${checkNow}
 ${isApproved?link(base+'/bundle','下载交接 ZIP'):''}</div>
 ${details({脚本版本:qa.script_id,字幕轨:qa.languages,原片SHA256:qa.sha256,检查时间:stamp(qa.created_at)},'归档校验')}</div>`;
}
function libraryMarkup(ctx){
 const {state,route}=ctx,d=state.detail,f=d.factory;
 const films=d.jobs.filter(j=>j.status==='succeeded');
 const tiles=films.map(job=>{
  const qa=f.media.find(x=>x.job_id===job.id),rev=d.reviews.find(r=>r.job_id===job.id);
  const base=route(d.project.id,'/videos/'+job.id);
  return panel(qa?.title||job.model,`<div class="library-tile">
  <video controls playsinline preload="metadata" ${qa?`poster="${base}/qa/1.jpg"`:''} src="${e(qa?.burn?base+'/qa/ready.mp4':job.download_url)}">${qa?.burn?'':captions(qa,base)}</video>
  <div><b>${e(job.model)}　/　${qa?.seconds||job.duration}s　·　${rev?(rev.status==='approved'?'已通过':'已打回'):'待人工审核'}</b>${hint(stamp(job.created_at)+' · '+job.id.slice(0,8))}
  <div class="actions">${link(base+'/download?save=1','下载原片')}${button('验收该版本',`data-approve-job="${job.id}"`)}${job.archived?(job.edit?button('重新剪辑',`data-cut-restore="${job.script_id}"`):button('剪出 A/B 版本',`data-cut-master="${job.id}"`)):''}${job.script_id?button('查看对应脚本',`data-version="${job.script_id}"`):''}</div>
  ${qaMarkup(d,job,route)}</div></div>`);
 }).join('');
 return title('内容库与交接','同一条成片的脚本、原片、字幕和审核意见按版本归档。',go('studio','创作仓库')+go('accounts','账号矩阵')+go('publish','发布登记'))+
 `<div class="split library-view"><div class="stack">${tiles||panel('成片',empty('暂无已完成视频。')+go('video','视频任务'))}</div>
 <div class="stack">${panel('文字版本',f.versions.map(v=>`<button class="history-run" data-version="${v.id}"><span>${({plan:'选题',script:'脚本',cut:'剪辑稿',marketing:'商品页与广告'})[v.kind]}　·　${v.id.slice(0,7)}<small>${stamp(v.created_at)}</small></span><span>${v.source==='manual'?'人工修订':v.source==='model'?'模型生成':v.source==='cut'?'本机剪辑':v.source==='local'?'样本整理':'历史版本'} ↗</span></button>`).join('')||empty('暂无文字版本。'))}
 ${panel('交接说明',hint('审核通过后，可下载原片、嵌入字幕轨的 MP4、SRT、开头截图、脚本、渠道交接记录及同版商品页和广告文案。记录不会自动发送到外部账号。'))}</div></div>`;
}
export function reviewExtras(ctx){
 const {state,route}=ctx,d=state.detail,form=$('[data-form="review"]');if(!form)return;
 const item=d.jobs.find(j=>j.id===form.elements.job_id.value);if(!item)return;
 const qa=d.factory.media.find(x=>x.job_id===item.id),base=route(d.project.id,'/videos/'+item.id);
 const preview=$('#review-preview');
 const checks=item.version_checks?.length?item.version_checks:['商品包装和已核实卖点一致','前三秒内容和实际使用场景一致','语音、字幕、语言和发布平台要求已核对'];
 if($('#version-checks'))$('#version-checks').innerHTML=checks.map(x=>`<li>${e(x)}</li>`).join('');
 if(qa){
   const video=preview.querySelector('video');
   if(video){
     video.poster=base+'/qa/1.jpg';
     if(qa.captioned&&!qa.burn)video.innerHTML=captions(qa,base);
   }
 }
 preview.querySelector('.qa-extras')?.remove();
 preview.insertAdjacentHTML('beforeend',`<div class="qa-extras">${qaMarkup(d,item,route)}
 <div class="actions">${item.script_id?button('核对关联脚本',`data-version="${item.script_id}"`):''}${go('library','内容库')}</div></div>`);
}
function accountsMarkup(ctx){
 const {state}=ctx,d=state.detail,f=d.factory,p=d.project,ok=approved(d);
 const forms=`<form data-task="accounts">${grid(input('platform','平台',p.platform,'required')+input('handle','账号名','','required placeholder="@账号"')+
 input('market','市场',p.market,'required')+input('language','语言',p.language,'required')+input('url','主页链接','','type="url" placeholder="https://…"'))}${submit('登记账号')}</form>`;
 const queue=f.accounts.length&&ok.length?`<form data-task="queue">${choose('account_id','发布账号',f.accounts.map(x=>[x.id,x.platform+' · '+x.handle]))}
 ${choose('job_id','通过的版本',ok.map(x=>[x.id,x.model+' · '+x.id.slice(0,8)]))}
 ${input('scheduled','计划交接时间','','type="datetime-local"')}${area('notes','交接事项')}${submit('加入交接队列')}</form>`:empty('先登记渠道账号并审核通过一条视频。');
 return title('账号矩阵','本地维护渠道和交接清单。不会登录账号、自动发帖或购买广告。',go('library','内容库')+go('publish','登记已发布链接'))+
 `<div class="split"><div class="stack">${panel('渠道账号',f.accounts.map(x=>`<article class="item"><b>${e(x.platform)} · ${e(x.handle)}</b>${hint(x.market+' · '+x.language)}${x.url?link(x.url,'打开主页 ↗',false):''}</article>`).join('')||empty('未登记账号。'))}
 ${panel('发布交接',f.queue.map(x=>`<article class="item"><b>${e(x.platform)} · ${e(x.handle)} · ${{ready:'待交接',published:'已登记发布',paused:'审核状态变更，已暂停'}[x.status]}</b>
 ${hint((x.scheduled||'未指定时间')+' · '+(d.jobs.find(j=>j.id===x.job_id)?.model||'成片')+' · '+x.job_id.slice(0,7))}<p>${e(x.notes)}</p><div class="actions">${x.status!=='paused'?link(ctx.route(p.id,'/videos/'+x.job_id+'/bundle'),'下载交接包'):''}
 ${x.status==='ready'?button('登记本版发布结果',`data-handoff="${x.id}"`):''}</div></article>`).join('')||empty('暂无交接任务。'))}</div>
 <div class="stack">${panel('登记账号',forms)}${panel('准备交接',queue)}</div></div>`;
}
const states={pending:'待处理',packed:'已打包',shipped:'已发货',delivered:'已签收',refunded:'已退款',cancelled:'已取消'};
function orderForm(d,item={}){
 return `<form data-task="orders"><input type="hidden" name="id" value="${e(item.id)}">
 ${grid(input('order_no','渠道订单号',item.order_no,'required maxlength="100"')+
 input('sku','商品 SKU',item.sku||d.factory.settings.sku||d.project.id.slice(0,7).toUpperCase(),'required')+
 input('quantity','件数',item.quantity||1,'required type="number" min="1"')+
 input('amount','订单额（'+d.factory.settings.currency+'）',item.amount,'type="number" min="0" step=".01" required')+
 input('cost','整单货品与履约成本',item.cost??'','type="number" min="0" step=".01" placeholder="未核实可留空"')+
 choose('status','状态',Object.entries(states),item.status||'pending')+
 input('carrier','承运商',item.carrier)+input('tracking','物流单号',item.tracking))}
 ${choose('publication_id','归因发布记录',[['','不指定'],...d.publications.map(x=>[x.id,x.platform+' · '+x.id.slice(0,8)])],item.publication_id)}
 ${submit(item.id?'更新履约':'登记订单')}</form>`;
}
function ordersMarkup(ctx){
 const d=ctx.state.detail,f=d.factory;
 return title('订单与履约','按渠道订单号去重。已发货和已签收需要承运商与单号，工作台只记录实际结果。',batchButton('orders','导入订单与物流')+go('analytics','经营复盘')+go('store','商品上架资料'))+
 `<div class="split">${panel('订单记录',f.orders.map(x=>`<article class="item"><div class="item-head"><strong>${e(x.order_no)}</strong><b class="run-tag">${states[x.status]}</b></div><p>${e(x.sku)}　× ${x.quantity}　·　${e(f.settings.currency)} ${x.amount.toFixed(2)}</p>
 ${hint([x.carrier,x.tracking].filter(Boolean).join('　')||'未录入物流')}
 ${button('更新履约',`data-fulfill="${x.id}"`)}</article>`).join('')||empty('暂无订单。'))}
 ${panel('登记订单',orderForm(d))}</div>`;
}
function analyticsMarkup(ctx){
 const {state,route}=ctx,d=state.detail,f=d.factory,r=f.report,m=r.totals,c=f.settings;
 const n=x=>x==null?'—':Number(x).toLocaleString('zh-CN',{maximumFractionDigits:2});
 const pct=x=>x==null?'—':n(100*x)+'%';
 const values=[['成交额 · '+c.currency,n(m.revenue)],['广告消耗 · '+c.currency,n(m.spend)],['归因订单',n(m.orders)],['ROAS',n(r.ratios.roas)],['曝光',n(m.views)],['点击',n(m.clicks)],['点击率',pct(r.ratios.ctr)],['点击转化率',pct(r.ratios.cvr)]];
 const valid=f.orders.filter(x=>!['cancelled','refunded'].includes(x.status)),total=key=>valid.length&&valid.every(x=>x[key]!=null)?valid.reduce((sum,x)=>sum+x[key],0):null;
 const missing=valid.filter(x=>x.cost==null).length;
 const paired=(x,metric,base)=>{const rows=(x.daily||[x]).filter(i=>i.metrics[base]>0&&i.metrics[metric]!=null);
   return rows.length?rows.reduce((s,i)=>s+i.metrics[metric],0)/rows.reduce((s,i)=>s+i.metrics[base],0):null};
 const dataCoverage=r.coverage?.ctr;
 const max=Math.max(1,...r.channels.map(x=>x.views||0));
 return title('店铺经营与投流复盘','有逐日报表的链接按每日增量汇总，其余采用手填值。订单台账单列。',batchButton('daily','导入日报')+go('marketing','独立站与投流')+go('store','商品上架')+go('orders','订单履约')+go('publish','回填数据','primary'))+
 `<div class="biz-stats">${values.map(([k,v])=>`<article><span>${e(k)}</span><b>${e(v)}</b></article>`).join('')}</div>
 <div class="split"><div class="stack">
 ${compareMarkup(r)}${panel('渠道表现',r.channels.length?`<div class="scroll-table"><table><thead><tr><th>平台</th><th>记录</th><th>曝光</th><th>订单</th><th>消耗</th><th>收入</th></tr></thead><tbody>
 ${r.channels.map(x=>`<tr><td>${e(x.name)}</td><td>${x.count}</td><td>${n(x.views)}<i class="bar-length" style="width:${(x.views||0)/max*100}%"></i></td><td>${n(x.orders)}</td><td>${n(x.spend)}</td><td>${n(x.revenue)}</td></tr>`).join('')}</tbody></table></div>`:empty('暂无已登记发布数据。审核通过成片后，登记渠道链接和对应指标。'))}
 ${panel('创意与转化',d.publications.map(x=>`<article class="item"><strong>${e(x.platform)} · ${e(x.variant||'未标注 A/B 组')}</strong>${hint([x.period||'未注明区间',x.market||d.project.market].join('　/　'))}
 <p>曝光 ${n(x.metrics.views)}　点击 ${n(x.metrics.clicks)}　订单 ${n(x.metrics.orders)}　ROAS ${n(paired(x,'revenue','spend'))}</p><div class="actions">${link(x.url,'查看发布 ↗',false)}${button('追溯成片',`data-origin="${x.job_id}"`)}${x.creative?compareButton(d,d.jobs.find(j=>j.id===x.job_id)):''}</div></article>`).join('')||empty('登记 A/B 版本后可对照同一统计范围下的转化。'))}</div>
 <div class="stack">${panel('订单履约',`<p>有效订单 ${valid.length}　待处理 ${valid.filter(x=>x.status==='pending').length}　已发货 ${valid.filter(x=>x.status==='shipped').length}</p>
 <p>订单额 ${n(total('amount'))} ${c.currency}　成本 ${n(total('cost'))} ${c.currency}</p>${hint((missing?'有 '+missing+' 笔缺少整单成本，暂不计算差额。':valid.length?'订单额减已录成本为 '+n(total('amount')-total('cost'))+' '+c.currency+'，未扣除广告费和其他费用。':'')+'退款、取消订单不计入。')}<div class="actions">${go('orders','查看订单')}${go('accounts','账号矩阵')}</div>`)}
 ${panel('数据回流',`<p>每轮重新选题会读取最近 15 条发布表现，编导会参考近期的打回意见。CTR、CVR 和 ROAS 只汇总有成对数据且分母大于零的记录。</p>
 ${dataCoverage?.rows?hint('本期点击率使用 '+dataCoverage.paired+' / '+dataCoverage.rows+' 条记录，计入 '+n(dataCoverage.numerator)+' 次点击和 '+n(dataCoverage.denominator)+' 次曝光。'):''}<div class="actions">${go('runs','下一轮选题')}${link(route(d.project.id,'/export'),'导出可追溯记录')}</div>`)}</div></div>`;
}

async function handleTask(form,data,id,ctx){
 const {state,api,route,refreshProject,notify,setStage}=ctx,kind=form.dataset.task;
 function save(suffix,body,method='POST'){return api(route(id,suffix),{body,method});}
 if(['translate','pipeline','pictures'].includes(kind)){
   const body={...data,mode:kind==='pipeline'?data.mode:kind,request_id:form.dataset.request||crypto.randomUUID()};
   form.dataset.request=body.request_id;
   for(const k of ['allow_model','allow_video','allow_images','marketing','translate','refresh'])body[k]=!!data[k];
   if(kind==='pictures')body.allow_model=true;
   const received=await save('/pipeline',body);
   if(state.projectId!==id)return;
   delete form.dataset.request;
   $('#inspector').close();state.stage='runs';history.replaceState(null,'','#runs');
   notify('批次 '+received.run.id.slice(0,8)+' 已接收。');await refreshProject(id);return;
 }
 if(kind==='store'){
   data.verified=!!data.verified;
   await save('/store',data);state.drafts.delete(id+':store');
   notify('已保存商品页与上架资料，可预览或下载。');
 }else if(kind==='settings'){
   data.strict=!!data.strict;
   await save('/settings',data,'PATCH');
   notify('调度策略已保存。');
 }else if(['accounts','orders','queue'].includes(kind)){
   await save('/'+kind,data);$('#inspector').close();
   notify({accounts:'账号档案已保存。',orders:'履约记录已更新。',queue:'已加入交接队列。'}[kind]);
 }
 if(state.projectId===id)await refreshProject(id);
}
async function handleExtra(el,ctx){
 const {api,state,route,notify,refreshProject,setStage}=ctx,d=state.detail,id=d.project.id,action=el.dataset;
 const request=(path,body,method)=>api(route(id,path),{body,method:method||(body?'POST':'GET')});
 if(action.runId){
   const result=await request('/pipeline/'+action.runId);modal('执行详情',runInfo(result.run),'wide-dialog');
 }else if(action.stopRun){
   await request('/pipeline/'+action.stopRun+'/stop',{});$('#inspector').close();await refreshProject(id);
   notify('已停止后续调度。已提交的任务仍会返回。');
 }else if(action.checkVideo){
   el.disabled=true;el.textContent='检测中…';
   try{await request('/videos/'+action.checkVideo+'/check',{});await refreshProject(id);notify('已更新前三秒预览、音轨和字幕检查。');}
   finally{el.disabled=false;el.textContent='重新检查';}
 }else if(action.version){
   const {version:v}=await request('/versions/'+action.version);
   modal('历史版本 · '+v.id.slice(0,8),`<p class="help">${stamp(v.created_at)}</p><pre>${e(JSON.stringify(v.value,null,2))}</pre>
    ${v.kind==='script'?`<div class="actions">${button('复制为新的当前稿',`data-restore="${v.id}"`)}${link(route(id,'/subtitles/'+v.id),'下载当版 SRT')}</div>`:''}`,'wide-dialog');
 }else if(action.restore){
   const {version:v}=await request('/versions/'+action.restore);
   await request('/script',{script:v.value},'PATCH');
   $('#inspector').close();state.drafts.delete(id+':script-edit');await refreshProject(id);setStage('script');
 }else if(action.fulfill){
   const order=d.factory.orders.find(x=>x.id===action.fulfill);modal('更新订单履约',orderForm(d,order));
 }else if(action.refSample!=null){
   modal('录屏对照 · 00:48 水杯关键词与视频样本',``,'reference-modal');
 }else if(action.approveJob){
   $('#inspector').close();setStage('review');
   const select=$('[data-form="review"] select[name=job_id]');if(select){select.value=action.approveJob;select.dispatchEvent(new Event('change',{bubbles:true}));}
 }
}
function augmentForms(root,ctx){
 const {state,route}=ctx,d=state.detail,f=d.factory,stage=state.stage;
 if(stage==='research'&&!state.researchRef){
  root.querySelector('.result-filters').insertAdjacentHTML('beforeend','<button id="replay-research">录屏复演</button><button data-ref-sample>对照原帧</button>');
 }
 if(['assets','plan','script','video','review','marketing','publish','settings','languages','library','orders','accounts','store'].includes(stage)){
   const menu=['assets','plan'].includes(stage)?
    [['research','选品研究'],['assets','素材库'],['plan','选题分析'],['script','脚本与分镜']]:
    ['marketing','store','publish','orders','accounts'].includes(stage)?
    [['analytics','经营复盘'],['marketing','独立站与投流'],['store','商品上架'],['accounts','账号矩阵'],['publish','发布记录'],['orders','订单履约']]:
    [['studio','创作仓库'],['script','脚本与分镜'],['languages','多语言'],['video','视频生成'],['editor','分镜剪辑'],['review','人工验收'],['library','内容库'],['settings','策略设置']];
   root.insertAdjacentHTML('afterbegin',`<nav class="room-nav">${menu.map(([id,name])=>go(id,name,id===stage?'active-tab':'')).join('')}</nav>`);
 }
 if(stage==='plan'){
   root.querySelector('.split>.stack')?.insertAdjacentHTML('afterbegin',rankingMarkup(f));
   root.querySelectorAll('.tag').forEach(el=>{const b=document.createElement('button');b.className='tag';b.dataset.term=el.textContent;b.textContent=el.textContent;el.replaceWith(b);});
 }
 if(stage==='script'){
   const generate=root.querySelector('[data-form="script"]');if(generate)generate.elements.duration.value=f.settings.duration;
   const right=root.querySelector('.split>section:last-child');
   if(right)right.insertAdjacentHTML('beforeend',`<div class="section-heading">${gateInfo(f.analysis,f.settings)}</div>${details(f.analysis.constraints,'画面约束')}<div class="actions">${go('settings','修改策略')}${go('languages','翻译字幕')}${d.script?button('用当前稿剪辑','data-cut-new'):''}</div>`);
 }
 if(stage==='video'){
   const form=root.querySelector('[data-form="video"]');
   if(form){
    form.elements.duration.value=f.analysis.duration||f.settings.duration;
    form.elements.model.value=f.settings.model;form.elements.aspect_ratio.value=f.settings.ratio;
    form.elements.image_asset_id.innerHTML='<option value="">纯文字生成</option>'+imageOptions(d).map(([k,v])=>ctx.option(k,v,'')).join('');
    form.elements.image_asset_id.closest('label').querySelector('.help').textContent='选择后将图片文件或 HTTPS 来源作为首帧提交给 Prysm。';
   }
 }
 if(stage==='library'&&location.hash.startsWith('#library?')){
   const id=new URLSearchParams(location.hash.split('?')[1]).get('compare');
   if(id&&d.jobs.some(j=>j.id===id&&j.edit)){
     showPair(ctx,modal,id);
     history.replaceState(null,'',location.pathname+location.search+'#library');
   }
 }
 if(stage==='review'){
  const form=root.querySelector('[data-form="review"]');
  if(form){
   form.querySelector('.form-grid').insertAdjacentHTML('beforeend',`<div class="wide review-checks">
    ${check('product_check','已对照商品、包装和人物一致性')}${check('av_check','已核对前三秒、画面、声音和字幕')}
    ${check('version_check','确认当前版本及发布话术')}</div>`);
   const change=()=>{
    const yes=form.elements.status.value==='approved';
    form.querySelectorAll('.review-checks input').forEach(el=>{el.required=yes;});
    form.elements.notes.required=!yes;
   };
   form.elements.status.addEventListener('change',change);change();
   form.elements.job_id.addEventListener('change',()=>{form.querySelectorAll('.review-checks input').forEach(el=>el.checked=false);form.elements.notes.value='';});
  }
 }
 if(stage==='publish'){
   root.querySelector('.work-header .actions').insertAdjacentHTML('afterbegin',batchButton('daily','导入每日表现'));
  const form=root.querySelector('[data-form="publication"]'),item=d.publications.find(x=>x.id===form?.dataset.id)||{};
  form?.querySelector('.form-grid').insertAdjacentHTML('beforeend',input('market','市场',item.market||d.project.market)+input('period','统计范围',item.period,'placeholder="例如 12月1日 至 12月7日"')+
   input('published_on','实际发布日期',item.published_on,'type="date"')+input('views_day','单日曝光日期，累计数据留空',item.views_day,'type="date"')+
   input('variant','A/B 组',item.variant,'placeholder="A 或 B"')+choose('account_id','渠道账号',[['','未指定'],...f.accounts.map(x=>[x.id,x.platform+' · '+x.handle])],item.account_id));
   if(form){
    form.elements.account_id.addEventListener('change',()=>{
      const account=f.accounts.find(x=>x.id===form.elements.account_id.value);
      if(account){form.elements.platform.value=account.platform;form.elements.market.value=account.market}
    });
    const fixGroup=()=>{
      const j=d.jobs.find(x=>x.id===(item.job_id||form.elements.job_id?.value)),field=form.elements.variant;
      if(j?.edit){field.value=j.edit.variant;field.readOnly=true}
      else if(field.readOnly){field.value='';field.readOnly=false}
    };
    form.elements.job_id?.addEventListener('change',fixGroup);fixGroup();
    queueMicrotask(()=>{if(form.isConnected)fixGroup()});
    if(item.daily){
      for(const k of ['views','clicks','orders','spend','revenue','inquiries','url','views_day','period'])form.elements[k].readOnly=true;
      form.querySelector('.form-grid').insertAdjacentHTML('afterbegin',hint('此链接已录入日报，更新数据请用上方的每日表现导入。'));
    }
   }
 }
 if(stage==='marketing'){
   const form=root.querySelector('[data-form="marketing"]');if(form&&!form.elements.destination.value)form.elements.destination.value=f.settings.destination;
 }
}


// Store data is local. Only verified media can be packaged with the public copy.
function storeMarkup(ctx){
 const d=ctx.state.detail,p=d.project,f=d.factory,c=f.settings,items=f.listings||[];
 const draft=items[0]||{},marketing=d.marketing||{};
 const photos=imageOptions(d,true),videos=approved(d).filter(x=>x.archived);
 const lines=(list,a,b)=>(list||[]).map(x=>[x[a],x[b]].join(' | ')).join('\n');
 const media=photos.length||videos.length;
 const photo=photos.find(([id])=>d.assets.find(x=>x.id===id)?.role==='product')?.[0]||'';
 const versions=items.map(x=>{
   const base=ctx.route(p.id,'/store/'+x.id+'/');
   return `<article class="item listing-item">
     <div class="item-head"><strong>${e(x.headline)}</strong><b class="run-tag">${e(x.sku)}</b></div>
     <p class="help">${e(stamp(x.created_at))}　·　${e(x.language)}　${e(x.price?x.currency+' '+x.price:'未标价')}</p>
     <p>${e(x.subhead)}</p>${hint(Object.keys(x.media).join(' · '))}
     <div class="actions">${x.paused?hint('视频已退回，已暂停该版本。'):link(base+'index.html','查看商品页 ↗',false)+link(base+'listing.zip','下载商品包 ZIP')}
     ${button('基于这版编辑',`data-listing="${x.id}"`)}</div>
   </article>`;
 }).join('');
 const markup=`<form data-task="store" data-draft="store">
 <input type="hidden" name="base_id" value="${e(draft.id)}"><input type="hidden" name="currency" value="${e(c.currency)}">
 ${grid(input('sku','商品 SKU',draft.sku||c.sku,'required maxlength="160"')+
 input('price','售价 · '+c.currency+'，可留空',draft.price||'','type="number" min=".01" step=".01" placeholder="留空不显示价格"')+
 input('language','文案语言',draft.language||p.language.split(/[,，、]/)[0],'required')+
 input('headline','商品标题',draft.headline||marketing.headline||p.product,'required maxlength="180"')+
 area('subhead','商品说明',draft.subhead||marketing.subhead||'','required maxlength="1300"')+
 area('benefits','亮点，每行填写「小标题 | 说明」',lines(draft.benefits||marketing.benefits,'title','body'),'maxlength="8000"')+
 area('faqs','常见问题，每行填写「问题 | 答案」',lines(draft.faqs||marketing.faqs,'question','answer'),'maxlength="8000"')+
 input('destination','商品或结账链接',draft.destination??marketing.destination??c.destination,'type="url" placeholder="留空不显示购买按钮"')+
 input('cta_label','按钮文案',draft.cta_label??marketing.cta_label,'maxlength="80"')+
 choose('asset_id','本机商品图片',[['','不放图片'],...photos],draft.asset_id??photo)+
 choose('job_id','已通过的本机成片',[['','不放视频'],...videos.map(x=>[x.id,x.model+' · '+x.id.slice(0,7)])],draft.job_id||''))}
 <div class="actions">${go('assets','添加图片')}${go('review','核对视频')}${d.marketing?button('填入当前营销文案','data-listing="campaign"'):''}</div>
 ${media?'':hint('请先导入至少一张商品图片，或准备一条通过验收的成片。')}
 ${check('verified','已核对商品资料、SKU、价格和使用权',false,'required')}
 ${submit('保存上架版本')}</form>`;
 return title('商品上架与独立站','沿用当前项目的商品图、已审成片和文案，生成带本机媒体的商品页。保存不会发布到店铺。',go('marketing','独立站文案')+go('orders','订单履约'))+
 `<div class="split"><div class="stack">${panel('上架资料',markup)}</div><div class="stack">
 ${panel('商品包 · '+items.length+' 版',versions||empty('保存后可预览页面和下载 ZIP。'))}
 ${panel('导出内容',hint('解压后打开 index.html，图片和视频从同目录加载。product.csv 为商品资料表，product.json 记录各文件的校验值。各平台上架字段请按其模板映射。')+hint('售价和购买地址可以留空。只有填写可访问的 HTTPS 链接后才会显示购买按钮。'))}</div></div>`;
}
function fillListing(ctx,key,form){
 const d=ctx.state.detail,copy=key==='campaign',item=copy?d.marketing:d.factory.listings.find(x=>x.id===key);
 if(!form||!item)return;
 const lines=(list,a,b)=>(list||[]).map(x=>[x[a],x[b]].join(' | ')).join('\n');
 const values={...item,benefits:lines(item.benefits,'title','body'),faqs:lines(item.faqs,'question','answer')};
 for(const k of ['sku','price','language','headline','subhead','benefits','faqs','cta_label','destination','asset_id','job_id']){
   if(k in values)form.elements[k].value=values[k]??'';
 }
 form.elements.verified.checked=false;
 form.elements.headline.dispatchEvent(new Event('input',{bubbles:true}));
 form.elements.headline.focus();
 ctx.notify('已填入表单，请核对后另存一个版本。');
}

// Read versioned sources, steps, verdicts and publication observations for one exact cut.
async function origins(ctx,jid){
 const d=ctx.state.detail,id=d.project.id,job=d.jobs.find(x=>x.id===jid);
 if(!job)return;
 const base=ctx.route(id,'/videos/'+jid),qa=d.factory.media.find(x=>x.job_id===jid);
 const revision=job.script_id?(await ctx.api(ctx.route(id,'/versions/'+job.script_id))).version:null;
 if(ctx.state.projectId!==id)return;
 const script=revision?.value,shots=script?.local_edit?.shots||[];
 const reviews=d.reviews.filter(x=>x.job_id===jid),published=d.publications.filter(x=>x.job_id===jid);
 const pubIds=new Set(published.map(x=>x.id));
 const orders=d.factory.orders.filter(x=>pubIds.has(x.publication_id));
 const txt=shots.map((shot,i)=>{
    const [kind,key]=shot.source.split(':');
    const s=kind==='asset'?d.assets.find(x=>x.id===key):d.jobs.find(x=>x.id===key);
    const url=kind==='asset'?s?.media_url:s?.download_url;
    return `<article class="item"><strong>${i+1}　${e(shot.line)}</strong>
     ${hint((s?.title||s?.model||'历史来源')+'　·　'+key.slice(0,7)+'　·　'+shot.start+' s → '+Number((shot.start+shot.frames/30).toFixed(3))+' s　·　'+shot.frames+' 帧')}
     <div class="actions">${url?link(url+'#t='+shot.start,'打开该段原始画面 ↗',false):''}${kind==='job'&&s?button('追溯上一版',`data-origin="${s.id}"`):''}</div></article>`;
 }).join('');
 const video=qa?.burn?base+'/qa/ready.mp4':job.download_url;
 modal('版本追溯 · '+jid.slice(0,8),`<div class="origin-grid">
  <div><video controls playsinline preload="metadata" src="${e(video)}" ${qa?`poster="${base}/qa/1.jpg"`:''}>${qa?.burn?'':captions(qa,base)}</video>
    <h3>${e(script?.title||job.model)}</h3>${hint(script?.caption||script?.hook||'')}
    <div class="actions">${job.script_id?button('查看关联稿',`data-version="${job.script_id}"`):''}${job.edit?button('完整批次',`data-run-id="${job.edit.run_id}"`)+button('看板回放',`data-trace-id="${job.edit.run_id}"`):''}</div>
    ${qa?details({无字母版:qa.sha256,画内字幕版:qa.ready_sha256,声音:qa.voice,音轨:qa.audio},'文件校验值'):''}
  </div>
  <div>${job.edit?.prior_job?`<h3>按退回意见重剪</h3>${hint(d.reviews.find(r=>r.id===job.edit.revision)?.notes||'')}${button('查看被退回的原版',`data-origin="${job.edit.prior_job}"`)}`:''}
  <h3>画面来源</h3>${txt||hint(job.prompt||'未关联镜头')}
   <h3 class="section-heading">人工验收 · ${reviews.length}</h3>
   ${reviews.map(r=>hint(stamp(r.created_at)+'　'+(r.status==='approved'?'通过':'需修改')+'　'+r.notes)).join('')||hint('尚未审核。')}
   <h3 class="section-heading">发布与归因 · ${published.length}</h3>
   ${published.map(p=>`<article class="item"><strong>${e(p.platform+' · '+(p.market||d.project.market))}</strong>${hint((p.period||'未标注区间')+'　·　'+(p.daily?.length||0)+' 个统计日')}${link(p.url,'查看原链接 ↗',false)}${details(p.metrics,'查看表现')}</article>`).join('')||hint('尚未登记。')}
   ${hint('关联订单台账 '+orders.length+' 笔，独立于平台统计。')}
  </div></div>`,'wide-dialog');
 const win=$('#inspector'),v=win.querySelector('video');
 if(v)win.addEventListener('close',()=>v.pause(),{once:true});
}

// Desk records are derived from current project artifacts. A click only opens the exact work item.
function showDesk(ctx,key){
 const d=ctx.state.detail,f=d.factory,desk=f.desks.find(x=>x.key===key);
 if(!desk)return;
 const run=f.run,rows=desk.items.map(item=>{
   const ref=e(item.ref),cta=item.button;
   let action='';
   if(item.kind==='stage')action=go(item.ref,cta,'small');
   else if(item.kind==='listing')action=link(ctx.route(d.project.id,'/store/'+item.ref+'/listing.zip'),cta);
   else if(item.kind==='revision'){
      const r=d.reviews.find(x=>x.id===item.ref),j=d.jobs.find(x=>x.id===r?.job_id);
      if(j)action=button(cta,`data-cut-restore="${j.script_id}" data-revision="${r.id}"`)+button('核对原版',`data-origin="${j.id}"`);
   }else{
      const attr={term:'term',run:'run-id',origin:'origin',pair:'pair',version:'version',order:'fulfill',
                  review:'approve-job',assign:'assign',handoff:'handoff',locale:'cut-locale'}[item.kind];
      if(attr)action=button(cta,`data-${attr}="${ref}"`);
   }
   if(item.kind==='review'||item.kind==='assign')action+=button('版本追溯',`data-origin="${ref}"`);
   if(item.kind==='run'&&run?.steps?.length)action+=button('看板回放',`data-trace-id="${ref}"`);
   return `<article class="item" data-work-item="${e(item.kind)}"><strong>${e(item.title)}</strong>${hint(item.detail)}<div class="actions">${action}</div></article>`;
 }).join('');
 const more={product:go('orders','订单履约'),goal:go('store','上架资料'),choice:go('plan','整理选题'),compose:go('editor','剪辑已有画面'),style:go('library','内容库'),score:go('analytics','经营复盘'),analytics:go('publish','查看发布链接'),matrix:go('publish','发布记录'),publish:go('accounts','交接队列'),script:go('review','查看审核意见')};
 const tip=desk.count>desk.items.length?hint('已显示前 '+desk.items.length+' 条，共 '+desk.count+' 条。进入工作区查看全部。'):'';
 const next=key==='jev'?f.desks.find(v=>v.focus&&v.key!==key):null;
 modal(desk.name+' · '+desk.badge,`<div class="desk-head" data-open-desk="${e(key)}"><div class="item-head"><strong>${e(d.project.product)}</strong><span class="run-tag">${desk.working?'执行中':desk.focus?'当前任务':'项目记录'}</span></div>
  ${hint(desk.summary)}<div class="actions">${go(desk.stage,desk.label,'primary')}${more[key]||''}
  ${next?button('交给'+next.name,`data-desk="${next.key}"`):''}</div></div>
  <div class="desk-list">${rows}${tip}</div>`);
}
