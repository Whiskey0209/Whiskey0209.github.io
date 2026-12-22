// Preview imports before committing them. No remote browsing or scraping is done by the server.
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kinds={
 samples:['选品样本','可粘贴链接列表，或粘贴表头和数据。重复链接自动跳过，入选后才参与选题。','链接,标题,关键词,平台,作者,市场,时长,播放量,点赞,开场,备注','research'],
 daily:['每日表现','按已登记的发布链接和日期导入每日增量。请勿填累计值。空白保留已知数据，写 0 表示实测为零。','链接,日期,播放量,点击,订单数,成交额,消耗,询盘,币种','analytics'],
 orders:['订单与履约','新订单需要订单号和订单额。更新时按订单号匹配，可只填状态、承运商和物流单号。','订单号,SKU,件数,订单额,成本,状态,承运商,物流单号,链接,币种','orders']
};
const label={add:'新增',update:'更新',skip:'跳过',error:'修正'};
const num=x=>x==null?'—':Number(x).toLocaleString('zh-CN',{maximumFractionDigits:2});
const pct=x=>x==null?'—':num(100*x)+'%';
const jump=(id,name)=>`<button type="button" class="button small" data-action="stage" data-stage="${id}">${name}</button>`;
export const batchButton=(kind,name)=>`<button type="button" class="button small" data-intake="${kind}">${e(name||'批量导入')}</button>`;
const key='captain-sample-list';
export function pickup(){
  if(!location.hash.startsWith('#research?batch='))return false;
  try{
    const decoded=decodeURIComponent(location.hash.substring('#research?batch='.length));
    const rows=JSON.parse(decoded);
    if(Array.isArray(rows)&&rows.length>0&&rows.length<=60&&decoded.length<95000){
      sessionStorage.setItem(key,decoded);
      return true;
    }
  }catch{}
  finally{history.replaceState(null,'',location.pathname+location.search+'#research')}
  return false;
}
function picked(){try{return JSON.parse(sessionStorage.getItem(key))||[]}catch{return []}}
function asTable(data){
 const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
 const fields=['url','title','term','platform','author','market','duration','views','likes','hook','notes'];
 return [fields.join(','),...data.map(row=>fields.map(k=>quote(row?.[k])).join(','))].join('\n');
}
export function captureBanner(){
 const batch=picked();
 return batch.length?`<div class="research-pending"><b>扩展带入 ${batch.length} 条候选</b><span>核对上方项目，再预览并保存。</span>
 <button type="button" data-intake="samples">核对并导入</button><button type="button" id="batch-clear">放弃</button></div>`:'';
}
function previewMarkup(report){
 const summary=Object.entries(report.summary).map(([k,n])=>`<b class="change-${k}">${label[k]} ${n}</b>`).join('');
 return `<div class="import-summary">${summary}</div>
 ${report.warnings.map(w=>`<p class="attention">${e(w)}</p>`).join('')}
 <div class="ingest-preview"><table><thead><tr><th>行</th><th>处理</th><th>对象</th><th>依据</th></tr></thead>
 <tbody>${report.rows.map(r=>`<tr><td>${r.line}</td><td class="change-${r.change}">${label[r.change]}</td><td>${e(r.label)}</td><td>${e(r.detail)}</td></tr>`).join('')}</tbody></table></div>`;
}
function former(ctx,d,kind){
 const rows=d.factory.imports?.filter(x=>x.kind===kind)||[];
 return rows.length?`<details class="import-log"><summary>近期导入 · ${rows.length} 批</summary>
 ${rows.map(r=>`<div><span>${e(ctx.formatDate(r.created_at))} · 新增 ${r.summary.add||0}　更新 ${r.summary.update||0}</span>
 ${r.undone_at?'<small>已撤回</small>':`<button type="button" class="button small" data-revert="${r.id}">撤回这批</button>`}</div>`).join('')}</details>`:'';
}

export function showImport(ctx,kind,modal){
 const d=ctx.state.detail,id=d.project.id;
 const [name,hint,head,dest]=kinds[kind],url=ctx.route(id,'/imports/'+kind);
 const incoming=kind==='samples'?picked():[];
 modal('批量导入 · '+name,`<section id="import-panel">
 <p class="mono">${e(d.project.name)}　/　${e(d.project.market)}　·　${e(d.factory.settings.currency)}</p>
 <p class="help">${hint} 每批最多 500 行。${kind==='samples'?'导入时默认入选，可在样本列表排除。':''}</p>
 <div class="actions"><a class="button small" href="${url}?template=1" download>空白 CSV 模板 ↓</a>
 <a class="button small" href="${url}" download>导出当前${name} ↓</a></div>
 <label>UTF-8 CSV 或 TSV 文件<input id="import-file" accept=".csv,.tsv,.txt" type="file"></label>
 <label>粘贴表格或修改内容<textarea rows="6" id="import-text" placeholder="${e(head)}">${e(incoming.length?asTable(incoming):'')}</textarea></label>
 ${kind==='samples'?'':'<label class="check"><input type="checkbox" id="import-update">允许更新同键记录，保留未填写字段</label>'}
 <p id="import-error" class="form-error" role="alert" hidden></p>
 <div id="import-results"></div><div class="actions">
 <button type="button" id="import-preview" class="button primary">预览变化</button>
 <button type="button" id="import-apply" hidden class="button primary">确认导入</button>
 <button type="button" class="button small" data-close>关闭</button></div>
 ${former(ctx,d,kind)}</section>`,'wide-dialog');
 const section=document.querySelector('#import-panel'),$=s=>section.querySelector(s);
 const dialog=document.querySelector('#inspector'),txt=$('#import-text'),destBox=$('#import-results'),commit=$('#import-apply'),preview=$('#import-preview');
 let report=null;
 const alertText=x=>{const warning=$('#import-error');warning.hidden=!x;warning.textContent=x};
 function clear(){report=null;commit.hidden=true;preview.hidden=false;destBox.innerHTML='';alertText('')}
 section.oninput=clear;
 $('#import-file').onchange=async ev=>{
    const file=ev.target.files?.[0];if(!file)return;
    try{
      if(file.size>6000000)throw Error('文件过大，请分批导入。');
      const value=await file.text();
      if(value.includes('\uFFFD'))throw Error('请将文件另存为 UTF-8 编码的 CSV。');
      txt.value=value;clear();
    }catch(err){alertText(err.message)}
 };
 async function send(apply){
  if(ctx.state.projectId!==id)return;
  const value=txt.value,update=$('#import-update')?.checked||false;
  const token=report?.token;
  if(apply&&!token)return;
  alertText('');preview.disabled=true;commit.disabled=true;txt.readOnly=true;
  try{
   const result=await ctx.api(url,{method:'POST',body:{text:value,update,apply,token}});
   if(id!==ctx.state.projectId||!section.isConnected)return;
   if(result.applied){
     if(incoming.length)sessionStorage.removeItem(key);
     dialog.close();
     ctx.state.filter=null;
     await ctx.refreshProject(id);
     if(ctx.state.projectId===id){ctx.setStage(dest);ctx.notify(`已导入${name}，新增 ${result.summary.add||0}，更新 ${result.summary.update||0}。`)}
     return;
   }
   if(value!==txt.value||update!==!!$('#import-update')?.checked){clear();return}
   report=result;
   destBox.innerHTML=previewMarkup(report);
   const count=(report.summary.add||0)+(report.summary.update||0);
   commit.hidden=!count||!!report.summary.error;
   commit.textContent='确认导入 '+count+' 条';
   preview.hidden=!commit.hidden;
   if(report.summary.error)alertText('请先修正标红的行，本次没有写入数据。');
   else if(!count)alertText('没有需要写入的变化。');
   destBox.scrollIntoView({block:'nearest'});
  }catch(err){clear();alertText(err.message)}
  finally{preview.disabled=false;commit.disabled=false;txt.readOnly=false}
 }
 preview.onclick=()=>send(false);commit.onclick=()=>send(true);
 section.onclick=async ev=>{
   const b=ev.target.closest('[data-revert]');if(!b||ctx.state.projectId!==id)return;
   if(!b.dataset.confirm){b.textContent='确认恢复导入前的数据';b.dataset.confirm=1;return}
   b.disabled=true;
   try{
    const r=await ctx.api(ctx.route(id,'/imports/'+b.dataset.revert+'/undo'),{method:'POST',body:{}});
    dialog.close();await ctx.refreshProject(id);ctx.notify('已撤回 '+r.count+' 条导入变化。');
   }catch(err){alertText(err.message);b.disabled=false}
 };
}

export function clearBatch(){sessionStorage.removeItem(key)}
export function rankingMarkup(f){
 const list=f.ranking;
 if(!list?.length)return '';
 return `<section class="panel evidence"><div class="panel-title"><h2>入选样本 · 关键词表现</h2></div>
 <p class="help">按已记录播放量排序。点赞率仅计算播放和点赞齐全的样本。点击关键词可回看原始证据。</p>
 <div class="scroll-table"><table><thead><tr><th>关键词</th><th>样本</th><th>播放</th><th>点赞率</th></tr></thead>
 <tbody>${list.slice(0,20).map(x=>`<tr><td><button type="button" data-term="${e(x.term)}">${e(x.term)}</button></td><td>${x.count}</td><td>${num(x.views)}</td><td>${pct(x.like_rate)}</td></tr>`).join('')}</tbody></table></div></section>`;
}

export function compareMarkup(r){
 const comparisons=r.comparisons||[],trend=r.trend||[];
 const max=Math.max(1,...trend.map(x=>x.metrics.views||0));
 const daily=trend.length?`<section class="panel"><div class="panel-title"><h2>逐日表现</h2><p>${trend.length} 个统计日</p></div>
 <div class="scroll-table"><table><thead><tr><th>日期</th><th>曝光</th><th>点击</th><th>订单</th><th>消耗</th><th>成交</th></tr></thead>
 <tbody>${trend.slice(-31).reverse().map(({day,metrics:m})=>`<tr><td>${e(day)}</td><td>${num(m.views)}<i class="bar-length" style="width:${100*(m.views||0)/max}%"></i></td><td>${num(m.clicks)}</td><td>${num(m.orders)}</td><td>${num(m.spend)}</td><td>${num(m.revenue)}</td></tr>`).join('')}</tbody></table></div>
 <p class="help">表内显示最近 31 个有数据的统计日。未导入日报的手填汇总另计。</p></section>`:'';
 return daily+`<section class="panel"><div class="panel-title"><h2>A/B 开场实测</h2>${batchButton('daily','导入日报')}</div>
 ${comparisons.length?comparisons.map(row=>`<article class="item"><strong>${e(row.platform)}　·　${e(row.market)}　/　${row.run_id.slice(0,7)}</strong>
 <p class="help">${e(row.periods.length?'相同统计窗口 '+row.periods.length+' 个，'+row.periods.slice(-4).join('、'):'缺少相同的有效统计窗口')}</p>
 ${row.variants.map(x=>`<div class="compare-variant"><b>${e(x.variant)}</b><span>${e(x.hook)}</span><strong>${pct(x.ctr)}</strong>
 <small>点击 ${num(x.clicks)}　/　曝光 ${num(x.views)}</small></div>`).join('')}
 <p class="help">${row.observed_lead?'当前观察中 '+e(row.observed_lead)+' 版点击率较高。':''}${e(row.note)}</p></article>`).join(''):'<div class="empty">登记同批次的两版成片，在同一平台和市场回填相同统计日期，即可对照开场。</div>'}
 <div class="actions">${jump('editor','制作 A/B 版本')}${jump('plan','带入下一轮选题')}</div></section>`;
}
