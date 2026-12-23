import {wireBoard} from './flow-gl.js';

export const names=[
 ['product','商品资料','sku','green','assets'],['market','目标市场','market','green','settings'],['assets','素材库','assets','green','assets'],['memory','历史数据','memory','gold','analytics'],['goal','投放目标','goal','green','settings'],
 ['jev','JEV 决策核心','system_one','violet','runs'],['choice','Choice · 选题角度','angle','pink','plan'],['score','Score · 市场优先级','priority','sea','research'],['flag','Flag · 合规检查','safe','gold','settings'],['gate','gate ≥ 0.85 门槛','gate','gold','runs'],
 ['script','脚本生成','技能 · 编剧','orange','script'],['hook','创意钩子','A / B','orange','script'],['style','样式渲染','4 种','orange','studio'],['localize','多语言','i18n','blue','languages'],['compose','视频合成','配音 · 字幕','blue','video'],
 ['library','内容库','library','sea','library'],['review','人工审核','human','silver','review'],['matrix','账号矩阵','matrix','sea','accounts'],['publish','发布 / 推流','publish','pink','publish'],['analytics','数据回流','analytics','sea','analytics']
];
export const instructions=[
 '核对 SKU、外观及卖点，只有项目简报和核实过的商品事实可支持文案中的参数。',
 '将国家、发布平台和语言拆成目标组合。以项目首个市场和主语言为首发版本。',
 '归档网页样本、商品白底图、场景图和模特参考。记录关键词和原始链接，排除无关素材。',
 '读取历史发布结果。对有曝光与点击的创意计算 CTR，仅对同一条记录里的花费和收入计算 ROAS。',
 '指定本批目标、投放意图、审核门槛和可用事实。预算不触发外部投放。',
 '按依赖关系分派下一个员工。点击运行记录可查看每个节点的输入、产物、起止时间和异常。',
 '把素材摘要送入选题模型。按选择的角度或首个可用角度准备脚本，支持手动改选。',
 '按目标地区匹配、入选样本和已登记表现排序，结果只代表当前项目证据。',
 '扫描自定义禁词、未核实的数值和绝对承诺。命中后停止自动送审，修改话术后可重新检查。',
 '自动流转依赖资料完备度、分镜时长、事实检查和审核门槛。通过仅表示可继续生产，发布前仍需验收。',
 '按角度、语言、时长和商品事实生成脚本，保存版本及每个镜头的时长、动作和口播。',
 '生成多个前三秒开场，可选一个版本进入拍摄。检查真实成片的首帧、1.5 秒与 3 秒画面。',
 '把产品约束、场景光线、模特动作和分镜写入生成指令，按素材角色查看参考图。',
 '按分镜时长对齐口播、字幕和发布文案。可批量翻译并下载各语言 SRT。',
 'Wan 只提交已授权的批次。取得任务号后持续回查，归档视频、字幕和前三秒抽帧。',
 '检查生成的版本、原片、字幕版和落地页。以成片所关联的脚本为准归档。',
 '逐版核对外观、人物、声音、前三秒与字幕。打回意见进入下一轮生成，审核通过才允许登记发布。',
 '管理不同市场的本地账号档案，关联平台、语言和渠道。账号记录不代表登录状态。',
 '按通过版本准备文案、标签和渠道交接包。实际发布后回填链接和指标。',
 '汇总发布指标、订单、收入和投流消耗，将有效样本的表现传回下一轮选题。'
];
const na='暂无数据';
const num=x=>x==null?na:Number(x).toLocaleString('zh-CN',{maximumFractionDigits:2});
const p=(x,total=1)=>x==null?null:Math.max(0,Math.min(100,Number(x)*100/(total||1)));
const row=(key,value,fill=null)=>[key,value??na,fill];
const short=(s,n=7)=>s?.length>n?s.slice(0,n)+'…':s;
const uniq=a=>[...new Set(a.filter(Boolean))];
const split=v=>uniq(String(v||'').split(/[,，、\n]/).map(x=>x.trim()));
const summary=(list,key)=>{const a=list.map(x=>x.metrics?.[key]).filter(x=>typeof x==='number');return a.length?a.reduce((s,t)=>s+t,0):null};
export function approved(d){
  return d.jobs.filter(j=>j.status==='succeeded' && d.reviews.find(r=>r.job_id===j.id)?.status==='approved');
}
export function liveData(d){
  const {project:q,assets,jobs,plan,script,publications:pubs,reviews}=d;
  const f=d.factory||{},c=f.settings||{},m=f.analysis||{},run=f.run||{},stats=f.totals||{};
  const gate=run.mode==='cut'&&run.steps?.find(s=>s.node==='gate'&&s.outputs?.confidence!=null)?.outputs;
  const effective=gate||m;
  const views=summary(pubs,'views'),clicks=summary(pubs,'clicks'),spend=summary(pubs,'spend'),revenue=summary(pubs,'revenue');
  const ratios=(f.report?.comparisons||[]).filter(r=>r.periods.length).flatMap(r=>r.variants.filter(v=>v.ctr!=null).map(v=>v.ctr));
  const good=jobs.filter(j=>j.status==='succeeded'),wait=good.filter(j=>!reviews.some(r=>r.job_id===j.id)),pass=approved(d);
  const images=assets.filter(x=>x.kind==='image'),videos=assets.filter(x=>x.kind==='video'),channels=f.accounts||[];
  const active=jobs.filter(j=>['queued','processing','submitting'].includes(j.status));
  const date=new Date(),today=date.toDateString(),isToday=x=>new Date(x.created_at).toDateString()===today;
  const day=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  const todayPosts=pubs.some(x=>x.published_on)?pubs.filter(x=>x.published_on===day).length:null;
  const dayViews=summary(pubs.flatMap(x=>x.daily||[x]).filter(x=>(x.day||x.views_day)===day),'views');
  const markets=split(q.market),languages=split(q.language),platforms=split(q.platform);
  const totalTarget=c.target||1, angles=plan?.angles||[], hooks=uniq([script?.hook,...(script?.ab_hooks||[]),...good.map(j=>j.edit?.hook)]);
  const running=['queued','running','video'].includes(run.status)||active.length>0;
  const selected=running?(active.length&&!['queued','running','video'].includes(run.status)?'compose':run.node||'compose'):m.next_worker||'product';
  const nodeIndex=Math.max(0,names.findIndex(v=>v[0]===selected));
  const details=stats.scripts||+!!script;
  const rows=[
    [row('SKU',c.sku||q.id.slice(0,7).toUpperCase(),53),row('卖点',m.facts?.length!=null?m.facts.length+' 条':q.brief?'已填写':'待补充',p(m.facts?.length||0,5)),row('图册',images.length+' 张',p(images.length,5))],
    [row('国家',markets.length,p(markets.length,7)),row('语言',languages.length,p(languages.length,6)),row('平台',platforms.length,p(platforms.length,4))],
    [row('商品图册',images.length,p(images.length,6)),row('图片 / 视频',images.length+videos.length,p(images.length+videos.length,12)),row('分镜数量',script?.scenes?.length||0,p(script?.scenes?.length||0,6))],
    [row('发布记录',pubs.length||null,p(pubs.length||null,10)),row('高频词条',m.terms?.length||null,p(m.terms?.length||null,24)),row('历史销量',summary(pubs,'orders'),p(summary(pubs,'orders'),50))],
    [row('目标成片',totalTarget+' 条',p(good.length,totalTarget)),row('发布平台',short(q.platform,9),p(platforms.length,3)),row('投放意图',short(c.objective||'测试创意'),c.objective?75:25)],
    [row('next_worker',short(names[nodeIndex][1].split(' · ').pop()),running?96:61),row('置信度',effective.confidence?.toFixed(2),p(effective.confidence)),row('调度次数',stats.decisions||0,p(stats.decisions||0,20))],
    [0,1,2].map((i)=>row(short(angles[i]?.title||['日常随身','细节讲解','时尚创意'][i],9),angles[i]?(m.angle===angles[i].title?'已选择':'可选择'):null,angles[i]?(m.angle===angles[i].title?96:42):null)),
    [0,1,2].map((i)=>{const r=m.markets?.[i];return row(r?.name||markets[i]||'待设市场',r?.score?.toFixed(2),p(r?.score));}),
    [row('禁用词',(m.flags?.length||0)+' 命中',m.flags?.length?92:4),row('未核实参数','不写入',49),row('绝对承诺','不出现',53)],
    [row('自动通过',stats.passed||0,p(stats.passed||0,stats.gates||1)),row('待补正',stats.blocked||0,p(stats.blocked||0,stats.gates||1)),row(gate?'剪辑批次':'当前版本',effective.pass?'通过':effective.reasons?.length?'待检查':'待生成',p(effective.confidence))],
    [row('本批脚本',script?1:0,p(+!!script,totalTarget)),row('技能调用',stats.generated||0,p(stats.generated||0,5)),row('平均分',stats.mean?.toFixed(2),p(stats.mean))],
    [row('钩子',hooks.length,p(hooks.length,5)),row('剪辑版本',good.filter(j=>j.edit).length,p(good.filter(j=>j.edit).length,4)),row('A/B 较高 CTR',ratios.length?num(Math.max(...ratios)*100)+'%':null,ratios.length?p(Math.max(...ratios)):null)],
    [row('场景图',images.filter(x=>x.role==='scene').length,p(images.filter(x=>x.role==='scene').length,2)),row('模特图',images.filter(x=>x.role==='model').length,p(images.filter(x=>x.role==='model').length,2)),row('风格约束',m.constraints?.length||0,p(m.constraints?.length||0,3))],
    [row('本批图文',(f.locales?.length||0)+'/'+languages.length,p(f.locales?.length||0,languages.length)),row('语言',languages.length,p(languages.length,6)),row('成片字幕',(f.media||[]).filter(x=>x.captioned).length+' 份',p((f.media||[]).filter(x=>x.captioned).length,good.length))],
    [row('本批成片',good.length+'/'+totalTarget,p(good.length,totalTarget)),row('生成队列',active.length,p(active.length,jobs.length)),row('已归档',good.filter(j=>j.archived).length,p(good.filter(j=>j.archived).length,good.length))],
    [row('图文',details,p(details,totalTarget)),row('视频',good.length,p(good.length,totalTarget)),row('待发',pass.filter(j=>!pubs.some(r=>r.job_id===j.id)).length,p(pass.length,totalTarget))],
    [row('待审',wait.length,p(wait.length,good.length)),row('今日通过',pass.filter(j=>isToday(reviews.find(r=>r.job_id===j.id))).length,p(pass.length,good.length)),row('驳回',reviews.filter(r=>r.status==='changes_requested').length,p(reviews.filter(r=>r.status==='changes_requested').length,reviews.length))],
    [row('账号',channels.length||'待接入',channels.length?p(channels.length,5):null),row('帖子',pubs.length||null,p(pubs.length||null,10)),row('覆盖数',views==null?null:num(views),p(views,10000))],
    [row('今日发布',todayPosts,p(todayPosts,totalTarget)),row('审核中',wait.length,p(wait.length,good.length)),row('排队',(f.queue||[]).filter(x=>x.status==='ready').length,p((f.queue||[]).length,totalTarget))],
    [row('曝光',num(views),p(views,1e4)),row('点击',num(clicks),p(clicks,views)),row('订单',num(summary(pubs,'orders')),p(summary(pubs,'orders'),clicks))]
  ];
  const heads=names.map(x=>x.slice(1,3));
  heads[0][1]=c.sku||q.id.slice(0,7).toUpperCase(); heads[9]=['gate ≥ '+Number(c.threshold??.85).toFixed(2)+' 门槛',''];
  heads[12][1]=short(c.style||'项目约束',7);
  heads[13][1]=languages.length+' 语';heads[17][1]=markets.length+' 国 · '+platforms.length+' 平台';
  return {rows,heads,nodeIndex,running,stats:[num(details+good.length),na,num(todayPosts),num(dayViews),num(summary(pubs,'inquiries')),num(revenue),num(spend)]};
}

// Values transcribed from the recording. This namespace never enters storage.
const frameRows=[
 [['SKU','示例',43],['卖点','3 条',52],['图册','1 张',25]],
 [['国家',7,76],['语言',6,68],['平台',4,52]],
 [['商品图册',1,20],['图片视频',18,54],['分镜数量',74,83]],
 [['爆款样本',na],['高频词条',na],['淘汰创意',na]],
 [['目标','62%',62],['市场',7,75],['平台',4,50]],
 [['next_worker','待命',98],['置信度','0.93',93],['决策次数',380,72]],
 [['日常随身',na],['细节讲解',na],['时尚创意',na]],
 [['巴西',na],['美国',na],['马来西亚',na]],
 [['禁用词','0 命中',4],['未核实参数','不写入',48],['绝对承诺','不出现',48]],
 [['自动通过',82,82],['待复核',na],['拦截',na]],
 [['本批脚本',0,3],['技能调用',760,70],['平均分','0.88',88]],
 [['钩子',0,51],['A/B 组',4,51],['最佳 CTR',na]],
 [['极简白',26,69],['工业风',25,68],['科技 / 夜景',51,94]],
 [['本批图文','0/24',3],['语言',6,92],['成片字幕','18 份',58]],
 [['本批成片','0/24',3],['配音',na],['字幕',na]],
 [['图文',24,71],['视频',24,70],['待发',na]],
 [['待审',6,59],['今日通过',0,3],['驳回',661,99]],
 [['账号','待接入'],['帖子',na],['覆盖数',na]],
 [['今日发布',na],['审核中',na],['排队',na]],
 [['曝光',na],['点击',na],['订单',na]]
];
function replayData(t){
  const rows=frameRows.map(group=>group.map(item=>item.slice()));
  const heads=names.map(x=>x.slice(1,3));
  heads[0][1]='示例';heads[9][1]='';heads[13][1]='6 语';heads[17][1]='7 国 · 4 平台';
  const nodeIndex=t<4?5:t<7?6:t<10?10:11;
  rows[5][0][1]=['待命','选题','脚本','创意钩子'][t<4?0:t<7?1:t<10?2:3];
  if(t>=4){rows[5][2][1]=382;rows[9][0][1]=41;}
  if(t>=6){rows[12][0][1]=14;rows[12][1][1]=13;rows[12][2][1]=27;}
  return {rows,heads,nodeIndex,running:true,stats:['4,560',na,na,na,na,na,na]};
}
const kpis=[
  ['内容产出','layers','#f0d878'],
  ['在线账号','users','#5eead4'],
  ['今日发布','send','#7dd3fc'],
  ['今日曝光','eye','#a78bfa'],
  ['累计询盘','message-circle','#fb923c'],
  ['累计成交','badge-dollar-sign','#4ade80'],
  ['投入成本','wallet','#fb7185']
];
export function boardMarkup(){
  const node=(entry,i)=>`<button type="button" class="node ${entry[3]}" data-node="${i}" aria-label="${entry[1]}"><span class="node-head"><strong></strong><b></b></span>${[0,1,2].map(()=>`<span class="nrow"><span></span><i><em></em></i><b></b></span>`).join('')}</button>`;
  return `<section class="dispatch">
    <div class="kpis">${kpis.map(([name,icon,tone])=>`<div style="--kpi-tone:${tone}"><span><i data-lucide="${icon}" class="kai-ico-sm"></i>${name}</span><strong>—</strong></div>`).join('')}</div>
    <div class="board-scroll"><div class="graph"><canvas class="wires" aria-hidden="true"></canvas><div class="bus" aria-hidden="true"></div>
      ${[0,1,2,3].map(i=>`<div class="column col-${i}">${names.slice(i*5,i*5+5).map((n,j)=>node(n,i*5+j)).join('')}</div>`).join('')}
    </div></div>
    <div class="board-footer"><span id="board-status"></span><span class="trace-tip">悬停追踪连线 · 点击查看输入与产物</span>
    <span id="trace-player" hidden><button type="button" id="trace-back" aria-label="上一步">‹</button><input type="range" aria-label="回放进度" min="1" id="trace-scrub"><button type="button" id="trace-forward" aria-label="下一步">›</button><button id="trace-io">查看记录</button></span><div class="board-tools">
    <button data-zoom="-1" aria-label="缩小">−</button><button data-zoom="0" id="zoom-label">100%</button><button data-zoom="1" aria-label="放大">＋</button>
    <button id="pause-motion">暂停动效</button><button id="trace-toggle" hidden>批次回放</button><button id="replay-toggle">录屏复演</button><button data-action="stage" data-stage="runs">运行记录 ↗</button></div></div>
    </section>`;
}
export function mountBoard(root,detail,onNode,replay=false,traceRun=null){
  const graph=root.querySelector('.graph'), wires=wireBoard(graph);
  const nodes=[...graph.querySelectorAll('.node')],status=root.querySelector('#board-status');
  const kpiEls=[...root.querySelectorAll('.kpis strong')];
  const play=root.querySelector('#replay-toggle'),pause=root.querySelector('#pause-motion');
  const trace=root.querySelector('#trace-toggle'),player=root.querySelector('#trace-player'),seek=root.querySelector('#trace-scrub'),tip=root.querySelector('.trace-tip');
  let zoom=1, mode=replay,start=performance.now(),last=null,t=0,focusRun=traceRun;
  let tracing=!!focusRun?.steps?.length, position=0;
  const latest=()=>detail.factory?.run;
  const traceLabel={done:'完成',failed:'失败',blocked:'拦截',waiting:'待处理',cancelled:'已停止',running:'执行中',interrupted:'中断'};
  function traceData(){
    const current=focusRun.steps[position],d=liveData(detail);
    d.nodeIndex=Math.max(0,names.findIndex(n=>n[0]===current.node));
    d.running=true;d.traceRun=focusRun;d.traceStep=current;
    return d;
  }
  function manualStep(i){
    if(!tracing)return;
    position=Math.max(0,Math.min(focusRun.steps.length-1,i));
    wires.pause(true);t=0;redraw();
  }
  function pickMode(next,run=null){
    tracing=next==='trace'&&!!run?.steps?.length;
    mode=next==='film';focusRun=tracing?run:null;t=0;position=0;start=performance.now();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)wires.pause(false);
    const url=new URL(location.href);
    if(mode)url.searchParams.set('replay','1');else url.searchParams.delete('replay');
    if(tracing)url.searchParams.set('trace',focusRun.id);else url.searchParams.delete('trace');
    history.replaceState(null,'',url);
    redraw();
  }
  const setText=(el,v)=>{const txt=String(v??na);if(el.textContent!==txt)el.textContent=txt;};
  function draw(d){
    const {heads,rows,nodeIndex,running,stats}=d;
    last=d;
    wires.active(running?nodeIndex:-1,running);
    nodes.forEach((node,i)=>{
      node.classList.toggle('active',nodeIndex===i&&running);
      node.classList.toggle('next',nodeIndex===i&&!running);
      node.classList.toggle('played',tracing&&focusRun.steps.slice(0,position).some(s=>s.node===names[i][0]));
      node.classList.toggle('stalled',tracing&&nodeIndex===i&&['failed','blocked','interrupted'].includes(d.traceStep?.status));
      setText(node.querySelector('strong'),heads[i][0]);setText(node.querySelector('.node-head b'),heads[i][1]);
      node.querySelectorAll('.nrow').forEach((el,j)=>{
        const [k,val,n]=rows[i][j];setText(el.firstElementChild,k);setText(el.lastElementChild,val);
        el.classList.toggle('unknown',val===na);el.querySelector('i').style.visibility=n==null?'hidden':'visible';
        el.querySelector('em').style.width=Math.min(100,Math.max(3,n||0))+'%';
        el.title=k+' · '+val;
      });
    });
    stats.forEach((value,i)=>{setText(kpiEls[i],value);kpiEls[i].classList.toggle('missing',value===na);});
    setText(play,mode?'返回实时':'录屏复演');play.classList.toggle('selected',mode);
    setText(pause,wires.paused?'继续动效':'暂停动效');
    player.hidden=!tracing;tip.hidden=tracing;
    trace.hidden=!tracing&&(!latest()?.steps?.length||['queued','video','running'].includes(latest().status));
    trace.classList.toggle('selected',tracing);setText(trace,tracing?'结束回放':'批次回放');
    if(tracing){
      const total=focusRun.steps.length,step=d.traceStep;
      seek.max=total;seek.value=position+1;
      const lapse=Math.max(0,new Date(step.updated_at)-new Date(step.created_at));
      status.className='working';
      setText(status,'回放 '+focusRun.id.slice(0,6)+'   '+String(position+1).padStart(2,'0')+'/'+total+'  ·  '+names[nodeIndex][1]+'  ·  '+(traceLabel[step.status]||step.status)+'  ·  '+(lapse<1000?lapse+' ms':(lapse/1000).toFixed(1)+' s'));
      status.title='按记录顺序等时回放，卡片数值为当前项目。点击查看该次输入输出。';
      return;
    }
    status.title='';
    status.className=mode?'replaying':running?'working':'';
    setText(status,mode?'录屏复演  00:'+String(16+Math.floor(t)).padStart(2,'0')+'  ·  参考数据，不写入项目':(running?'正在执行':'下一步')+'  /  '+names[nodeIndex][1]+'  ·  '+(detail.factory?.run?.message||detail.next_step.reason));
  }
  const redraw=()=>draw(tracing?traceData():mode?replayData(t):liveData(detail));
  nodes.forEach((el,i)=>{
    el.addEventListener('pointerenter',()=>wires.focus(i));
    el.addEventListener('pointerleave',()=>wires.focus(-1));
    el.addEventListener('focus',()=>wires.focus(i));el.addEventListener('blur',()=>wires.focus(-1));
    el.addEventListener('click',()=>onNode(i,last,mode));
  });
  root.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>{
    const dir=+b.dataset.zoom; zoom=dir?Math.max(.75,Math.min(1.75,zoom+dir*.125)):1;
    graph.style.setProperty('--zoom',zoom);setText(root.querySelector('#zoom-label'),Math.round(zoom*100)+'%');
  });
  play.onclick=()=>pickMode(mode?'live':'film');
  trace.onclick=()=>pickMode(tracing?'live':'trace',latest());
  pause.onclick=()=>{wires.pause(!wires.paused);start=performance.now();redraw();};
  seek.oninput=()=>manualStep(Number(seek.value)-1);
  root.querySelector('#trace-back').onclick=()=>manualStep(position-1);
  root.querySelector('#trace-forward').onclick=()=>manualStep(position+1);
  root.querySelector('#trace-io').onclick=()=>onNode(last.nodeIndex,last,false);
  const timer=setInterval(()=>{
    const now=performance.now();
    if(!wires.paused&&!document.hidden&&!document.querySelector('dialog[open]')){
      t+=Math.min(.7,(now-start)/1000);
      if(tracing&&t>=1.2){position=(position+1)%focusRun.steps.length;t=0;redraw();}
      else if(mode){t=t%12;redraw();}
    }
    start=now;
  },180);
  redraw();
  return {update(d){detail=d;redraw();},diagnostics:wires.diagnostics,at:wires.at,
    dispose(){clearInterval(timer);wires.dispose();}};
}
