import {batchButton,captureBanner} from './intake.js';
export function archiveMarkup({state,escape:e,formatDate}){
 return `<section class="light-archive" data-theme="kai-light"><header><button data-action="stage" data-stage="sourcing"><i data-lucide="arrow-left" class="kai-ico"></i> 全球选品专家</button><b class="kai-light-brand"><i data-lucide="sparkles" class="kai-ico"></i> 凯学长工作台　/　选品研究</b>
 <button data-action="new-project"><i data-lucide="plus" class="kai-ico"></i> 新建项目</button></header><div><p>项目档案　/　PROJECT ARCHIVE</p><div class="archive-grid">
 ${state.projects.map(p=>`<button class="archive-card" data-open-project="${e(p.id)}"><h2>${e(p.product)} <span>↗</span></h2>
 <p>${e(p.market)}　 ·　 ${e(p.platform)}</p><b>${e(p.name)}</b><small>${e(p.language)}　　　更新于 ${e(formatDate(p.updated_at))}</small></button>`).join('')}
 </div></div></section>`;
}
function figure(x){return x==null?'—':Number(x).toLocaleString('zh-CN');}
const sampleTime=t=>t==null?'':Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
export function researchMarkup({state,escape:e,formatDate,safeUrl}){
 if(state.researchRef)return referenceSamples(state);
 const d=state.detail,p=d.project,f=d.factory;
 const data=d.assets,groups=d.plan?.keywords||[], terms=new Set(groups.flatMap(g=>g.terms));
 const extra=[...new Set(data.map(a=>a.term).filter(x=>x&&!terms.has(x)))];
 const grouped=extra.length?[...groups,{group:'自定义关键词',terms:extra}]:groups;
 const channels=[...new Set([...p.platform.split(/[,，、]/),...data.map(a=>a.platform)].map(x=>x?.trim()).filter(Boolean))];
 const filter=state.filter?.project===p.id?state.filter:{};
 const q=filter.term||'', channel=filter.platform||'', show=filter.kind||'all';
 const matches=(a,term)=>!term||[a.term,a.title,a.hook,a.notes].join('\n').toLowerCase().includes(term.toLowerCase());
 const visible=data.filter(a=>!channel||a.platform===channel);
 const list=visible.filter(a=>matches(a,q)&&(show==='all'||(show==='selected'?a.selected:show==='video'?a.kind==='video'||a.role==='sample':!a.selected)));
 const sort=['views','likes','duration'].includes(filter.sort)?filter.sort:'new';
 if(sort!=='new')list.sort((a,b)=>(b[sort]??-1)-(a[sort]??-1));
 const query=encodeURIComponent(q||p.product);
 function tile(a){
   const src=safeUrl(a.media_url,true),url=safeUrl(a.url);
   const preview=src&&a.kind==='video'?`<video preload="metadata" src="${e(src)}" playsinline></video>`:
     src&&a.kind==='image'?`<img src="${e(src)}" alt="${e(a.title)}" loading="lazy">`:
     `<span>${a.kind==='link'?'↗':a.kind==='video'?'▷':a.kind==='note'?'≡':'▧'}</span>`;
   const thumb=`${preview}<small>${sampleTime(a.duration)||e(f.roles[a.role])}</small>`;
   return `<article class="result-card ${a.selected?'':'excluded' }">
    ${url||src?`<a class="sample-img" href="${e(src||url)}" target="_blank" rel="noreferrer">${thumb}</a>`:`<div class="sample-img">${thumb}</div>`}
    <div><div class="sample-meta"><b>${e(a.author||a.platform||f.roles[a.role])}</b> <span>${e(formatDate(a.created_at))}</span></div>
    <strong>${e(a.title)}</strong><p>${e(a.notes?.slice(0,300)||a.hook||'')}</p>
    <small>播放 ${figure(a.views)}　　 ♡ ${figure(a.likes)}　　${e(a.term)}</small></div>
    <div class="sample-actions"><button data-sample="${a.id}">标注</button><button data-include="${a.id}">${a.selected?'排除样本':'重新入选'}</button></div>
   </article>`;
 }
 return `<section class="light-archive research" data-theme="kai-light"><header><div><button data-action="stage" data-stage="archive" aria-label="返回项目档案"><i data-lucide="arrow-left" class="kai-ico"></i></button> <strong>${e(p.product)}</strong> <b class="project-stamp">${e(p.market)}　${e(p.platform)}</b> <small>${p.id.slice(0,8)}</small></div>
   <div><button data-action="edit-project"><i data-lucide="sliders-horizontal" class="kai-ico"></i> 编辑项目</button><button data-action="stage" data-stage="plan"><i data-lucide="lightbulb" class="kai-ico"></i> 选题与分析</button>${batchButton('samples','批量导入')}<button data-action="stage" data-stage="assets"><i data-lucide="plus" class="kai-ico"></i> 归档素材</button></div></header>
  <div class="research-body"><aside class="research-side"><button data-filter-kind="all" class="${show==='all'?'on':''}" title="全部素材" aria-label="全部素材"><i data-lucide="layout-grid" class="kai-ico-md"></i></button><button data-filter-kind="video" class="${show==='video'?'on':''}" title="视频样本" aria-label="视频样本"><i data-lucide="play-circle" class="kai-ico-md"></i></button><button data-filter-kind="selected" class="${show==='selected'?'on':''}" title="入选样本" aria-label="入选样本"><i data-lucide="star" class="kai-ico-md"></i></button><button data-filter-kind="excluded" class="${show==='excluded'?'on':''}" title="已排除" aria-label="已排除"><i data-lucide="eye-off" class="kai-ico-md"></i></button></aside>
  <div class="keyword-column">
   <div class="channel-row"><select id="channel-filter" aria-label="筛选平台"><option value="">全部平台</option>${channels.map(x=>`<option ${x===channel?'selected':''}>${e(x)}</option>`).join('')}</select>
    <small>${e(p.market)}　 ·　 ${e(p.language)}</small></div>
   <form id="query-form"><input id="market-query" aria-label="检索素材" type="search" placeholder="搜关键词、标题、笔记…" maxlength="240" value="${e(q)}"><button type="submit">筛选</button></form>
   <div class="market-search"><span>查找公开样本</span><a href="https://www.tiktok.com/search?q=${query}" data-search-base="https://www.tiktok.com/search?q=" target="_blank" rel="noreferrer">TikTok ↗</a>
   <a href="https://www.instagram.com/explore/search/keyword/?q=${query}" data-search-base="https://www.instagram.com/explore/search/keyword/?q=" target="_blank" rel="noreferrer">Instagram ↗</a>
   <a href="https://www.douyin.com/search/${query}" data-search-base="https://www.douyin.com/search/" target="_blank" rel="noreferrer">抖音 ↗</a></div>
   <div class="keyword-tabs"><button class="${q?'on':''}" data-term="${e(grouped[0]?.terms?.[0]||'')}">关键词</button><button class="${q?'':'on'}" data-term="">全部样本</button></div>
   ${grouped.length?grouped.map(g=>`<details open><summary>${e(g.group)} <span>${g.terms.length}</span></summary>
   ${g.terms.map(term=>`<button class="term ${term===q?'on':''}" data-term="${e(term)}">${e(term)} <small>${visible.filter(a=>matches(a,term)).length} 条样本</small></button>`).join('')}</details>`).join(''):`<p>还没有关键词组。可先收集样本，或从商品资料生成选题。</p><button class="research-btn" data-action="stage" data-stage="plan">生成关键词组 ↗</button>`}
  </div>
  <div class="result-column">${captureBanner()}<div class="result-head"><h2>${show==='video'?'视频列表':'样本列表'}</h2> <b>${e(q||'全部关键词')}</b> <span>${list.length} 条</span><button data-action="stage" data-stage="script">进入编导 ↗</button></div>
   <div class="result-filters">${[['all','全部'],['video','视频 / 链接'],['selected','已入选'],['excluded','已排除']].map(([v,t])=>`<button class="${show===v?'on':''}" data-filter-kind="${v}">${t}</button>`).join('')}
    <select id="result-sort" aria-label="结果排序">${[['new','最新归档'],['views','播放量最高'],['likes','点赞最多'],['duration','时长最长']].map(([k,v])=>`<option value="${k}" ${sort===k?'selected':''}>${v}</option>`).join('')}</select></div>
   ${list.length?list.map(tile).join(''):`<div class="empty-list"><h3>当前筛选下没有样本</h3><p>用浏览器扩展带入公开网页，归档时选中对应关键词，或导入本地视频。</p><button class="research-btn" data-action="stage" data-stage="assets">添加样本</button><button data-term="">清空关键词</button></div>`}
  </div></div></section>`;
}

export function sampleFields(ctx,a={},full=false){
 const {escape:e,option,state}=ctx;
 const d=state.detail,roles=d.factory.roles;
 const channel=a.platform||'';
 const term=a.term??(state.filter?.project===d.project.id?state.filter.term||'':'');
 const content=full?`<label class="wide">素材名称<input name="title" value="${e(a.title)}" required maxlength="240"></label>
 <label class="wide">来源链接<input name="url" type="url" value="${e(a.url)}" ${a.kind==='link'?'required':''} maxlength="3800"></label>
 <label class="wide">素材笔记<textarea name="notes" rows="3" maxlength="10000">${e(a.notes)}</textarea></label>`:'';
 return `${content}<label>素材用途<select name="role">${Object.entries(roles).map(([value,label])=>option(value,label,a.role||'sample')).join('')}</select></label>
 <label>关联关键词<input name="term" list="terms" value="${e(term)}" maxlength="240" placeholder="选择或输入关键词"><datalist id="terms">${d.factory.analysis.terms.map(x=>`<option value="${e(x)}"></option>`).join('')}</datalist></label>
 <label>来源平台<input name="platform" value="${e(channel)}" placeholder="留空时根据来源网址识别" maxlength="100"></label>
 <label>市场<input name="market" value="${e(a.market||d.project.market.split(/[,，、]/)[0])}" maxlength="100"></label>
 <label>创作者<input name="author" value="${e(a.author)}" placeholder="@账号"></label>
 <label>时长（秒）<input name="duration" value="${e(a.duration)}" type="number" min="0" max="86400"></label>
 <label>播放<input name="views" value="${e(a.views)}" type="number" min="0"></label>
 <label>点赞<input name="likes" value="${e(a.likes)}" type="number" min="0"></label>
 <label class="wide">前三秒钩子或痛点<textarea name="hook" rows="2" maxlength="1000">${e(a.hook)}</textarea></label>`;
}

const referenceSamples=()=>'';
