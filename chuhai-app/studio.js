import {approved} from './board.js';

const cards=[
 ['一张白底图','商品外观与包装','原始商品档案','assets','#ffcd75'],
 ['场景图','产品图 + 场景图','生成或选择场景参考图','pictures','#efc471'],
 ['模特图','人物 · 道具 · 产品一致','模特图与人物设定','pictures','#afe0c6'],
 ['提示词自动撰写','参考图 → 视频提示词','脚本分镜与画面限制','script','#f2a7dc'],
 ['出视频','Wan 3.0 / Wan 3.0 Prime','视频引擎与参数设置','video','#cad7fb'],
 ['三秒钩子检查','开头 · 动作 · 口播 · 字幕','回看开头与技术检查','review','#ffa761'],
 ['成品验收','核对画面和音轨','确认版本与修改记录','review','#b2dcb9'],
 ['成品入库','命名 · 字幕 · 版本','内容库与交接包','library','#f9c46e'],
 ['汇报成果','生产 · 发布 · 回流','工作量与经营数据','analytics','#96e6cf']
];
// These boxes are read-only viewports over the original reference footage.
// They are never ingested as product assets or sent to the generation APIs.
function reference(){return ''}
const frameParts=[
 [reference(1,116,290,61,138)],
 [reference(1,267,299,88,153),reference(1,369,307,84,159)],
 [reference(2,109,236,89,172),reference(2,212,246,103,169)],
 [],[reference(2,721,265,93,174)],[],[],
 [reference(2,221,555,86,166),reference(2,315,565,102,163),reference(2,432,570,82,164)],[]];
function filmPath(){
 return `<svg class="return-path" viewBox="0 0 1200 560" preserveAspectRatio="none" aria-hidden="true">
 <path d="M1160 137H1179Q1192 137 1192 152V537Q1192 554 1176 554H24Q8 554 8 537V429Q8 414 22 414H45"/>
 <path class="traveller" d="M1160 137H1179Q1192 137 1192 152V537Q1192 554 1176 554H24Q8 554 8 537V429Q8 414 22 414H45"/></svg>`;
}
export function studioMarkup(ctx){
 const {state,escape:e,route,safeUrl}=ctx,d=state.detail,f=d.factory,a=f.analysis,c=f.settings;
 const ref=false;
 const job=d.jobs.find(j=>j.status==='succeeded'&&j.archived),qa=f.media.find(m=>m.job_id===job?.id);
 const previews=qa?qa.stamps.map((v,i)=>`<img src="${route(d.project.id,'/videos/'+job.id+'/qa/'+i+'.jpg')}" alt="${v} 秒">`):[];
 const review=d.reviews.find(r=>r.job_id===job?.id);
 const shots=['product','scene','model'].map(role=>d.assets.filter(x=>x.selected&&x.kind==='image'&&x.role===role).slice(0,2).map(x=>{
   const url=safeUrl(x.media_url,true);
   return url?`<img src="${e(url)}" alt="${e(x.title)}">`:`<span class="remote-art">已关联远程图片<br>${e(x.title)}</span>`;
 }));
 const waiting=[
   ['＋','添加商品白底图'],['02','导入或生成场景图'],['03','导入或生成模特图'],
   ['04','生成约束和分镜'],['▷','提交成片任务'],['00:03','检查前三秒'],[],['08','生成后自动归档'],[]];
 function content(i){
   if(ref&&frameParts[i].length)return frameParts[i].join('');
   if(!ref&&i<3&&shots[i].length)return shots[i].join('');
   if(i===3)return `<div class="constraints">${a.constraints.map((s,j)=>`<div><b>${['PRODUCT','SCENE','MODEL'][j]}</b> ${e(s.label)}</div>`).join('')}<small>${ref?'参考画面与镜头控制':d.script?e(d.script.title):'待生成脚本'}</small></div>`;
   if(i===4&&qa)return previews[1]+'<i class="tri">▷</i>';
   if(i===4&&job)return `<video muted preload="metadata" playsinline src="${e(job.download_url)}#t=0.1"></video><i class="tri">▷</i>`;
   if(i===5)return `<div class="hook-qa"><b>00:03</b><small>${ref?'开头钩子 · 画面 / 声音 / 字幕':e(qa?.hook||d.script?.hook||'检查前三秒开场钩子')}</small>${ref?'':`<div>${previews.join('')}</div>`}</div>`;
   if(i===6)return `<div class="accept-list">${['产品 / 人物一致性','画面 / 声音 / 字幕','人工确认最终版本'].map(x=>`<span>${!ref&&review?.status==='approved'?'☑':'□'}　${x}</span>`).join('')}</div>`;
   if(i===7&&previews.length)return previews.join('');
   if(i===8)return `<div class="recap"><div><b>${ref?12:d.jobs.filter(j=>j.archived).length}</b>已归档素材</div><div><b>${ref?3:approved(d).length}</b>${ref?'覆盖产品组':'审核通过'}</div></div>`;
   return `<div class="waiting-art"><b>${waiting[i][0]}</b><small>${waiting[i][1]}</small></div>`;
 }
 const statuses=[shots[0].length,shots[1].length,shots[2].length,d.script,job,qa,review?.status==='approved',qa,f.report.totals.views!=null];
 const card=i=>{
  const [title,meta,foot,stage,color]=cards[i];
  return `<button class="production-card ${i===8?'report-card':''} ${statuses[i]&&!ref?'has-output':''}" data-index="${i}" data-production="${stage}" style="--port:${color}">
   <span class="production-head"><b>0${i+1}</b> ${title} <i></i></span>
   <span class="production-body">${content(i)}</span>
   <span class="production-caption">${ref&&i===4?'Seedance / 可灵 / Veo':meta}</span>
   <span class="production-foot">${foot}<b>↗</b></span>
   ${i?'<i class="socket left"></i>':''}${i<8?'<i class="socket right"></i>':''}
  </button>`;
 };
 return `<section class="studio"><header class="studio-banner"><div> <small>KAI STUDIO　/　04</small><strong>爆款内容生产</strong></div><h1>凯学长爆款创作仓库</h1><button data-action="stage" data-stage="office"><i data-lucide="arrow-up-left" class="kai-ico"></i> 返回办公室</button></header>
 <div class="studio-tabs"><button data-action="stage" data-stage="assets"><i data-lucide="folder-open" class="kai-ico"></i> 商品素材库</button><button class="chosen" data-action="stage" data-stage="studio"><i data-lucide="git-branch" class="kai-ico"></i> 选题创作工作流　01</button>
 <button data-action="stage" data-stage="library"><i data-lucide="film" class="kai-ico"></i> 成品集 <span class="badge badge-xs kai-tab-count">${ref?12:d.jobs.filter(j=>j.archived).length}</span></button>
 <button id="studio-ref"><i data-lucide="tv" class="kai-ico"></i> ${ref?'返回实时项目':'录屏复演'}</button></div>
 <div class="studio-panel"><div class="studio-title"><div><small>${ref?'录屏复演　/　01:09–01:14　素材仅作画面对照':e(d.project.product)+'　/　'+e(c.style)}</small><h2>从白底图，到成果汇报。</h2></div>
 <div><button data-zoom="-1">−</button><span id="studio-zoom">100%</span><button data-zoom="1">＋</button><button data-zoom="0">适配画布</button></div></div>
 <div class="studio-actions">${ref?'':'<button data-action="stage" data-stage="editor">A/B 剪辑与配音</button>'}<button data-picture>参考图生成</button><button data-action="stage" data-stage="settings">参数设置</button><button data-action="stage" data-stage="languages">多语言</button><button data-action="stage" data-stage="runs">运行批次 ↗</button></div>
 <div class="production-scroll"><div class="production-map">${filmPath()}<div class="map-row">${[0,1,2,3,4].map(card).join('')}</div>
 <div class="map-row">${[5,6,7,8].map(card).join('')}</div></div></div></div>
 <footer>${ref?'参考帧来自本地高清录屏。点击任意节点查看原始特写。':e(qa?.notices?.[0]||f.run?.message||'选择节点，查看输入、生成约束与产物。')}</footer></section>`;
}
export function mountStudio(root){
 let scale=1;
 const map=root.querySelector('.production-map');
 root.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>{
   scale=+b.dataset.zoom?Math.min(1.8,Math.max(.7,scale+Number(b.dataset.zoom)*.1)):1;
   map.style.setProperty('--scale',scale);root.querySelector('#studio-zoom').textContent=Math.round(scale*100)+'%';
 });
 return {};
}

