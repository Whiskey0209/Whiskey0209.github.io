import {pickup} from './intake.js';
const hasBatch=pickup();
import {boardMarkup, mountBoard} from './board.js';
import {roomMarkup, mountRoom, inspectNode, attachRooms, extendForm,reviewExtras} from './rooms.js';
import {enhanceUI, initThemeSwitcher} from './ui-kit.js';
let view=null;
const stages = [
  { id: "overview", title: "调度看板", summary: "" },
  { id: "assets", title: "选品素材", summary: "保存商品图、原始链接和可追溯的样本笔记。" },
  { id: "plan", title: "选题与关键词", summary: "从商品简报和参考素材提炼搜索词、内容角度与风险。" },
  { id: "script", title: "脚本与分镜", summary: "生成目标语言脚本，编辑前三秒钩子、分镜和视频提示词。" },
  { id: "video", title: "视频生成", summary: "将已核对的提示词交给 Wan，跟踪任务并取回视频。" },
  { id: "review", title: "人工审核", summary: "对照商品、人物、配音、字幕和平台要求检查成片。" },
  { id: "marketing", title: "独立站与投流", summary: "起草商品落地页和投流素材，预览页面并下载 HTML。" },
  { id: "publish", title: "发布记录", summary: "登记已审核视频的实际发布链接和效果数据。" },
];

const tabs={store:'商品上架',editor:'分镜剪辑',office:'员工办公室',sourcing:'全球选品',archive:'项目档案',research:'选品研究',studio:'创作仓库',analytics:'经营复盘',runs:'运行工作流',settings:'策略设置',library:'内容库',languages:'多语言',accounts:'账号矩阵',orders:'订单履约'};
for(const [id,title] of Object.entries(tabs))stages.push({id,title,summary:''});
const mainNav=['overview','office','sourcing','studio','analytics'];
const owner={store:'analytics',editor:'studio',archive:'sourcing',research:'sourcing',plan:'sourcing',assets:'sourcing',video:'studio',script:'studio',review:'studio',library:'studio',languages:'studio',publish:'analytics',marketing:'analytics',orders:'analytics',accounts:'analytics',runs:'overview',settings:'overview'};
function initialView(){
 const id=location.hash.slice(1).split('?')[0];return stages.some(x=>x.id===id)?id:'overview';
}
const jobStates = {
  queued: ["排队中", "active"],
  submitting: ["提交中", "active"],
  processing: ["生成中", "active"],
  succeeded: ["已完成", "good"],
  failed: ["失败", "bad"],
  unknown: ["待确认", "warn"],
};
const assetKinds = { link: "链接", image: "图片", video: "视频", note: "笔记" };
const metricNames = { views: "曝光", clicks: "点击", orders: "订单", spend: "消耗", revenue: "收入", inquiries:"询盘" };
const activeStatuses = new Set(["queued", "submitting", "processing"]);
const workspace = document.querySelector("#workspace");
const dialog = document.querySelector("#project-dialog");
const projectForm = document.querySelector("#project-form");
const notice = document.querySelector("#notification");
const captureParams = new URLSearchParams(location.search);
if (location.hash.startsWith('#assets?capture_url=')) {
  const incoming = new URLSearchParams(location.hash.slice('#assets?'.length));
  for (const k of ['capture_url','capture_title','capture_notes']) captureParams.set(k,incoming.get(k)||'');
  history.replaceState(null,'',location.pathname+location.search+'#assets');
}
const captureUrl = captureParams.get("capture_url");
const captureKey = "export-workbench-capture";
function storedCapture() {
  try {
    return JSON.parse(sessionStorage.getItem(captureKey));
  } catch {
    return null;
  }
}

function stripCaptureParams() {
  for (const key of ["capture_url", "capture_title", "capture_notes"]) captureParams.delete(key);
  const remaining = captureParams.toString();
  history.replaceState(null, "", `${location.pathname}${remaining ? `?${remaining}` : ""}${location.hash}`);
}

const state = {
  projects: [],
  projectId: null,
  detail: null,
  stage: "overview",
  config: null,
  loadVersion: 0,
  pollInFlight: false,
  pending: new Set(),
  drafts: new Map(),
  editPublication: null,
  get studioRef(){return false;},
  set studioRef(enabled){
    const url=new URL(location.href);
    if(enabled){url.searchParams.set('replay','1');url.searchParams.delete('trace');}
    else url.searchParams.delete('replay');
    history.replaceState(null,'',url);
  },
  get researchRef(){return this.studioRef;},
  capture: captureUrl ? {
    url: captureUrl,
    title: (captureParams.get("capture_title") || "").slice(0,240),
    notes: captureParams.get("capture_notes") || "",
  } : storedCapture(),
};

if (captureUrl) {
  sessionStorage.setItem(captureKey, JSON.stringify(state.capture));
  stripCaptureParams();
}

const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (symbol) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[symbol]);
const compact = (list) => Array.isArray(list) ? list : [];
const valueOf = (data, name) => String(data.get(name) ?? "").trim();
const stageFor = (id) => stages.find((stage) => stage.id === id);
const route = (id, suffix = "") => `/api/projects/${encodeURIComponent(id)}${suffix}`;
const option = (value, label, selected) => `<option value="${escape(value)}"${value === selected ? " selected" : ""}>${escape(label)}</option>`;

function safeUrl(value, allowRelative = false) {
  if (!value) return "";
  try {
    const url = allowRelative ? new URL(value, location.origin) : new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function formatDate(value) {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime()) ? date.toLocaleString("zh-CN", {
    month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
  }) : "";
}

function tag(label, tone = "") {
  return `<span class="badge ${tone}">${escape(label)}</span>`;
}

function empty(message) {
  return `<div class="empty"><p>${escape(message)}</p></div>`;
}

function stageButton(id, text, kind = "") {
  return `<button type="button" class="button ${kind}" data-action="stage" data-stage="${id}">${escape(text)}</button>`;
}

function titleBlock(title, summary, actions = "") {
  return `<div class="work-header"><div>
    <h1>${escape(title)}</h1><p>${escape(summary)}</p>
  </div>${actions ? `<div class="actions">${actions}</div>` : ""}</div>`;
}

function button(text) {
  return `<button class="button primary" type="submit">${escape(text)}</button>`;
}

const errorField = '<p class="form-error" role="alert" hidden></p>';
const modelHint = "模型请求会消耗 Prysm 配额。请核对输入后再提交。";

async function api(path, options = {}) {
  const request = { method: options.method || "GET", cache: "no-store" };
  if (options.body !== undefined) {
    request.headers = { "Content-Type": "application/json" };
    request.body = JSON.stringify(options.body);
  }
  let response;
  try {
    response = await fetch(path, request);
  } catch {
    throw new Error("连接不到本地工作台，请检查服务是否已运行。");
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(response.ok ? "服务返回了无法读取的数据。" : `请求失败（HTTP ${response.status}）。`);
  }
  if (!response.ok) throw new Error(payload.error || `请求失败（HTTP ${response.status}）。`);
  return payload;
}

let notificationTimer;
function notify(message, level = "info") {
  clearTimeout(notificationTimer);
  notice.textContent = message;
  notice.dataset.level = level;
  notice.hidden = false;
  notificationTimer = setTimeout(() => { notice.hidden = true; }, level === "error" ? 8000 : 4000);
}

function updateConnection(config, unavailable = false) {
  const node = document.querySelector("#connection");
  const label = unavailable ? "工作台离线" : config?.offline ? "离线试验 · 不调用模型" : config?.configured ? `${config.text_model} · 已配置` : "Prysm 未配置";
  node.innerHTML = `<span class="status-dot${config?.configured ? " online" : ""}"></span>${escape(label)}`;
}

function jobList(detail = state.detail) {
  return compact(detail?.jobs);
}

function successfulJobs(detail = state.detail) {
  return jobList(detail).filter((job) => job.status === "succeeded");
}

function latestReview(jobId, detail = state.detail) {
  let newest;
  for (const review of compact(detail?.reviews)) {
    if (String(review.job_id) !== String(jobId)) continue;
    if (!newest || String(review.created_at) > String(newest.created_at)) newest = review;
  }
  return newest;
}

function approvedJobs(detail = state.detail) {
  return successfulJobs(detail).filter((job) => latestReview(job.id, detail)?.status === "approved");
}

const navIcons={overview:'layout-dashboard',office:'building-2',sourcing:'globe',studio:'clapperboard',analytics:'bar-chart-3'};
function renderNavigation() {
  const current=owner[state.stage]||state.stage;
  document.querySelector('#stage-nav').innerHTML=mainNav.map(id=>`<button type="button" data-action="stage" data-stage="${id}" ${current===id?'aria-current="page"':''}><i data-lucide="${navIcons[id]||'circle'}" class="kai-ico"></i>${stageFor(id).title}</button>`).join('');
  document.querySelector('#projects').innerHTML=state.projects.map(item=>option(String(item.id),item.name,state.projectId)).join('')||'<option>暂无项目</option>';
}
function renderWelcome(){
  return `<section class="welcome"><small><i data-lucide="sparkles" class="kai-ico-sm"></i> KAI WORKBENCH / PROJECT ARCHIVE</small><h1>凯学长工作台 · 项目档案</h1><p>从商品资料、市场和语言开始，输入首个项目后即可调度数字员工。</p>
    ${state.capture?'<p>浏览器已带来一个选品样本。创建项目后，可核对并导入。</p>':''}
    <button class="button primary" data-action="new-project"><i data-lucide="plus" class="kai-ico"></i> 新建项目</button></section>`;
}
function renderOverview(){return boardMarkup();}
function renderAssets(detail) {
  const assets = compact(detail.assets).slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const capture = state.capture;
  const sourceCards = assets.map((asset) => {
    const external = safeUrl(asset.url);
    const media = safeUrl(asset.media_url, true);
    return `<article class="item"><div class="item-head">${tag(assetKinds[asset.kind] || "素材")}<strong>${escape(asset.title || asset.filename)}</strong></div>
      ${asset.notes ? `<p>${escape(asset.notes)}</p>` : ""}
      ${media && asset.kind === "image" ? `<img src="${escape(media)}" alt="${escape(asset.title)}" loading="lazy">` : ""}
      ${external || media ? `<div class="actions">
        ${external ? `<a class="button small" href="${escape(external)}" target="_blank" rel="noopener noreferrer">打开来源 ↗</a>` : ""}
        ${media ? `<a class="button small" href="${escape(media)}" target="_blank" rel="noopener noreferrer">查看文件</a>` : ""}
      </div>` : ""}
      ${asset.created_at ? `<time class="help">${escape(formatDate(asset.created_at))}</time>` : ""}</article>`;
  }).join("");
  return titleBlock("选品素材", stages[1].summary, stageButton("plan", "查看选题"))
    + `<div class="split"><section class="panel"><div class="panel-title"><h2>素材库</h2><p>${assets.length} 条记录</p></div>
      ${sourceCards ? `<div class="asset-list">${sourceCards}</div>` : empty("添加商品白底图、带货视频链接或关键词研究笔记。")}
    </section>
    <section class="panel">
      <div class="panel-title"><h2>添加素材</h2></div>
      ${capture ? '<p class="notice import">已读取浏览器采集的来源信息。保存前可以编辑。</p>' : ""}
      <form data-form="asset" data-draft="asset"${capture ? " data-capture" : ""}>
        <div class="form-grid">
          <label class="wide">素材类型<select name="kind">${Object.entries(assetKinds).map(([kind, label]) => option(kind, label, "link")).join("")}</select></label>
          <label class="wide">素材名称<input name="title" value="${escape(capture?.title || "")}" required maxlength="240" placeholder="例如 同类商品开场镜头"></label>
          <label class="wide" data-asset-url>来源 URL<input name="url" type="url" value="${escape(capture?.url || "")}" placeholder="https://…"></label>
          <label class="wide" data-asset-file hidden>本地参考文件<input name="file" type="file"><span class="help">也可填写公网来源 URL。上传文件保存在本地。</span></label>
          <label class="wide">素材笔记<textarea name="notes" rows="4" maxlength="8000" placeholder="记录卖点、观众痛点、观察到的钩子或出处">${escape(capture?.notes || "")}</textarea></label>
        </div>
        ${errorField}<div class="actions">${button("保存素材")} ${capture ? '<button type="button" class="button" data-action="discard-capture">清除采集</button>' : ""}
      </div></form>
    </section></div>`;
}

function basisNotice(detail,kind) {
  const b=detail.lineage?.[kind];
  if(!b)return '';
  if(b.changed.length)return `<p class="notice needs-update">已变更${escape(b.changed.join('、'))}。${kind==='script'?'请核对后另存脚本或重新生成。':kind==='plan'?'请更新选题依据。':'建议基于当前版本重新生成投流草稿。'}</p>`;
  return b.baseline?'<p class="help">历史版本从本次升级起追踪资料变化。</p>':'';
}
function renderPlan(detail) {
  const plan = detail.plan;
  const risks = compact(plan?.risks);
  return titleBlock("选题与关键词", stages[2].summary, stageButton("script", "进入脚本"))
    + basisNotice(detail,"plan")+`<div class="split">
      <div class="stack">
      ${plan ? `<section class="panel"><div class="panel-title"><h2>选题方案</h2></div>
        <p class="info-text">${escape(plan.summary)}</p>
        ${compact(plan.angles).map((angle) => `<article class="angle"><h3>${escape(angle.title)}</h3>
          ${angle.hook ? `<p>${escape(angle.hook)}</p>` : ""}${angle.rationale ? `<p class="subtle">${escape(angle.rationale)}</p>` : ""}
          <div class="actions"><button class="button small" type="button" data-action="use-angle" data-angle="${escape(angle.title)}">用此角度写脚本</button>
          ${plan.evidence?.some(x=>x.term===angle.title)?`<button type="button" class="button small" data-term="${escape(angle.title)}">查看依据</button>`:''}</div>
        </article>`).join("")}
        </section>
        <section class="panel"><div class="panel-title"><h2>关键词组</h2></div>
          ${compact(plan.keywords).map((group) => `<h3>${escape(group.group)}</h3><div class="tags">${compact(group.terms).map((term) => `<span class="tag">${escape(term)}</span>`).join("")}</div>`).join("") || empty("模型没有返回关键词。")}
        </section>` : `<section class="panel"><div class="panel-title"><h2>选题方案</h2></div>${empty("生成后在这里检查选题、关键词组和风险。")}</section>`}
      </div><div class="stack">
        <section class="panel"><div class="panel-title"><h2>${plan ? "更新方案" : "生成方案"}</h2></div>
          <form data-form="local-plan"><p class="info-text">按 ${detail.factory.ranking.length} 个实测关键词整理选题，附代表样本。仅在本机处理。</p>
          ${errorField}<div class="actions">${button("用入选样本整理选题")} ${stageButton("research","补充样本")}</div></form>
          <h3 class="section-heading">模型选题</h3>
          <p class="info-text">结合商品简报、目标市场和 ${compact(detail.assets).filter(a=>a.selected).length} 条入选素材生成。</p>
          <p class="help">${modelHint}</p>
          <form data-form="plan">${errorField}<div class="actions">${button(plan ? "重新生成选题" : "生成选题与关键词")}</div></form>
        </section>
        ${risks.length ? `<section class="panel"><div class="panel-title"><h2>发布前核实</h2></div><ul class="bullets">${risks.map((risk) => `<li>${escape(risk)}</li>`).join("")}</ul></section>` : ""}
      </div>
    </div>`;
}

function sceneEditor(scene) {
  return `<li>
    <div class="form-grid">
      <label>时长（秒）<input name="scene_seconds" required type="number" min="1" max="30" step="1" value="${escape(scene.seconds ?? "")}"></label>
      <div class="actions end"><button class="button small" type="button" data-action="remove-scene">移除分镜</button></div>
      <label class="wide">镜头画面<textarea rows="2" name="scene_visual" required maxlength="2500">${escape(scene.visual)}</textarea></label>
      <label class="wide">口播<textarea rows="2" name="scene_voiceover" required maxlength="1500">${escape(scene.voiceover)}</textarea></label>
    </div>
  </li>`;
}

function scriptEditor(script) {
  const abHooks = compact(script.ab_hooks).map((hook) => typeof hook === "string" ? hook : hook?.hook || hook?.text || "").filter(Boolean);
  const localizedCaption = typeof script.localized_caption === "string" ? script.localized_caption : "";
  const subtitles = safeUrl(script.subtitles_url, true);
  return `<form data-form="script-edit" data-draft="script-edit">
    <div class="form-grid">
      <label class="wide">标题<input name="title" required maxlength="300" value="${escape(script.title)}"></label>
      <label class="wide">前三秒开场<textarea name="hook" rows="2" required maxlength="1000" placeholder="写出本版的开场，核对原样本涉及的产品承诺">${escape(script.hook)}</textarea></label>
      <label class="wide">A/B 钩子 <span class="help">每行一个版本</span><textarea name="ab_hooks" rows="2">${escape(abHooks.join("\n"))}</textarea></label>
      <label class="wide">目标语言口播<textarea name="voiceover" rows="3" placeholder="可选，留空按分镜拼接口播">${escape(script.voiceover)}</textarea></label>
      <label class="wide">视频提示词<textarea name="video_prompt" rows="4" maxlength="12000" placeholder="可选，留空时按分镜画面和时长整理">${escape(script.video_prompt)}</textarea></label>
      <label class="wide">发布文案<textarea name="caption" rows="3">${escape(script.caption)}</textarea></label>
      <label class="wide">本地化字幕／文案<textarea name="localized_caption" rows="3">${escape(localizedCaption)}</textarea></label>
      <label class="wide">检查项 <span class="help">每行一条</span><textarea name="checks" rows="3">${escape(compact(script.checks).join("\n"))}</textarea></label>
    </div>
    ${subtitles ? `<div class="actions"><a class="button small" href="${escape(subtitles)}" download>下载字幕文件</a></div>` : ""}
    <div class="panel-title" style="margin-top:18px"><h3>分镜 <small id="scene-total"></small></h3><button class="button small" type="button" data-action="add-scene">＋ 增加分镜</button></div>
    <ol class="scenes" data-scenes>${compact(script.scenes).map(sceneEditor).join("")}</ol>
    ${errorField}<div class="actions">${button("保存脚本")}<button class="button small" type="button" data-action="fill-scenes">从分镜重排口播和提示词</button></div>
  </form>`;
}

function renderScript(detail) {
  const chosen = detail.factory.settings.angle || detail.plan?.angles?.[0]?.title || "";
  const reference=detail.plan?.angles?.find(a=>a.title===chosen);
  const fact=detail.factory.analysis.facts[0]||'';
  const draft=detail.script||{title:[detail.project.product,chosen].filter(Boolean).join(' · ').slice(0,300),
     angle:chosen,scenes:[{seconds:detail.factory.settings.duration,visual:detail.factory.settings.scene||'展示'+detail.project.product+'的外观与细节。',voiceover:''}]};
  return titleBlock("脚本与分镜", stages[3].summary, detail.script ? stageButton("video", "进入视频生成") : "")
    + basisNotice(detail,'script')+`<div class="split">
      <section class="panel"><div class="panel-title"><h2>${detail.script?'脚本编辑':'手写第一版'}</h2></div>
        ${!detail.script?'<p class="help">补齐开场、画面和逐镜口播即可保存，不调用模型。保存后可载入剪辑台。</p>':''}
        ${chosen?`<p class="info-text">选题　${escape(chosen)}</p>`:''}
        ${reference?.hook?`<p class="help">样本参考　${escape(reference.hook)}</p>`:''}
        ${fact?`<p class="help">商品事实　${escape(fact.slice(0,500))}</p>`:''}
        ${scriptEditor(draft)}
      </section>
      <section class="panel"><div class="panel-title"><h2>${detail.script ? "重新生成" : "生成脚本"}</h2></div>
        ${detail.plan ? `<form data-form="script" data-draft="script">
          <div class="form-grid">
            <label class="wide">选题角度<select name="angle">${option("", "由模型选择", chosen)}
              ${compact(detail.plan?.angles).map((angle) => option(angle.title, angle.title, chosen)).join("")}</select></label>
            <label class="wide">目标时长（秒）<input type="number" name="duration" min="2" max="30" step="1" value="5" required></label>
          </div>
          <p class="help">${modelHint}${detail.script ? "重新生成会更新当前脚本。" : ""}</p>
          ${errorField}<div class="actions">${button("生成脚本与分镜")}</div>
        </form>` : `<p class="info-text">模型写稿需要选题依据。可以先从入选样本整理选题，也可以直接手写分镜。</p>${stageButton("plan", "进入选题", "primary")}`}
      </section>
    </div>`;
}

function jobChoice(job) {
  return `${job.model || "Wan"} · ${job.id.slice(0,6)} · ${formatDate(job.created_at)}`;
}

function renderJobs(detail) {
  const jobs = jobList(detail).slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  if (!jobs.length) return empty("提交提示词后在这里查看生成进度，完成时可直接预览。");
  return jobs.map((job) => {
    const [label, tone] = jobStates[job.status] || ["待确认", "warn"];
    const progress = Number(job.progress);
    const videoUrl = safeUrl(job.video_url, true);
    const downloadUrl = safeUrl(job.download_url, true);
    const archiveUrl = job.archived && downloadUrl ? `${downloadUrl}?save=1` : downloadUrl;
    const active = activeStatuses.has(job.status);
    const recoverable = job.status === "unknown" && !job.provider_id;
    const refreshable = active || (job.status === "unknown" && job.provider_id) ||
      (job.status === "succeeded" && !job.archived && job.archive_error);
    return `<article class="job-card" data-job-id="${escape(job.id)}">
      <div class="job-head"><strong>${escape(job.model || "视频任务")}</strong>${tag(label, tone)}</div>
      <time class="subtle">${escape(formatDate(job.created_at))}</time>
      ${active ? `<progress aria-label="生成进度" max="100"${job.progress != null && Number.isFinite(progress) ? ` value="${Math.min(100, Math.max(0, progress))}"` : ""}></progress>` : ""}
      ${job.error ? `<p class="form-error">${escape(job.error)}</p>` : ""}
      ${job.archive_error ? `<p class="help">${escape(job.archive_error)}</p>` : ""}
      ${job.status === "succeeded" && videoUrl ? `<video controls playsinline preload="metadata" src="${escape(videoUrl)}" aria-label="已生成视频"></video>` : ""}
      <div class="actions">
        ${archiveUrl ? `<a class="button small" href="${escape(archiveUrl)}" download>下载视频</a>` : ""}
        ${videoUrl ? `<a class="button small" href="${escape(videoUrl)}" target="_blank" rel="noopener noreferrer">打开视频 ↗</a>` : ""}
        ${refreshable ? `<button class="button small" type="button" data-action="sync-job" data-id="${escape(job.id)}"${state.pending.has(`${state.projectId}:sync:${job.id}`) ? " disabled" : ""}>刷新状态</button>` : ""}
        ${job.status === "succeeded" ? `<button class="button small" type="button" data-action="review-job" data-id="${escape(job.id)}">审核视频</button>` : ""}
      </div>
      ${recoverable ? `<form data-form="video-recover" data-draft="recover-${escape(job.id)}" data-id="${escape(job.id)}">
        <p class="help">提供方未返回任务编号。若在 Prysm 查到编号，可用它查询原任务以免重复提交。</p>
        <label>已有任务编号<input name="provider_id" required maxlength="200" placeholder="粘贴 Prysm 的 task_id"></label>
        ${errorField}<div class="actions">${button("查询原任务")}</div>
      </form>` : ""}
      ${job.prompt ? `<details><summary>查看任务提示词</summary><p>${escape(job.prompt)}</p></details>` : ""}
    </article>`;
  }).join("");
}

function updateJobCards(before, after) {
  const holder = document.querySelector("#job-list");
  if (!holder) return;
  const jobs = jobList(after);
  if (!before.length || !jobs.length) {
    holder.innerHTML = renderJobs(after);
    return;
  }
  const previous = new Map(before.map((job) => [String(job.id), JSON.stringify(job)]));
  const fresh = new Map(jobs.map((job) => [String(job.id), JSON.stringify(job)]));
  const template = document.createElement("template");
  template.innerHTML = renderJobs(after);
  const existing = new Map([...holder.children].map((node) => [node.dataset.jobId, node]));
  for (const node of template.content.children) {
    const id = node.dataset.jobId;
    const oldNode = existing.get(id);
    if (!oldNode) holder.prepend(node.cloneNode(true));
    else if (fresh.get(id) !== previous.get(id)) oldNode.replaceWith(node.cloneNode(true));
  }
  for (const [id, node] of existing) {
    if (!fresh.has(id)) node.remove();
  }
}

function renderVideo(detail) {
  const defaultModel = state.config?.video_model === "wan3.0-video-prime" ? "wan3.0-video-prime" : "wan3.0-video";
  const images = compact(detail.assets).filter((asset) => asset.kind === "image" && safeUrl(asset.url)?.startsWith("https:"));
  return titleBlock("视频生成", stages[4].summary, stageButton("script", "查看脚本"))
    + `<div class="split">
      <section class="panel"><div class="panel-title"><h2>生成任务</h2><p>进行中的任务会自动刷新</p></div>
        <div class="job-list" id="job-list">${renderJobs(detail)}</div>
      </section>
      <section class="panel"><div class="panel-title"><h2>提交任务</h2></div>
        <p class="notice">${modelHint} ${state.config?.video_quality ? `当前请求分辨率 ${escape(state.config.video_quality)}。` : ""}</p>
        <form data-form="video" data-draft="video">
          <div class="form-grid">
            <label class="wide">模型<select name="model">${option("wan3.0-video", "Wan 3.0", defaultModel)}
              ${option("wan3.0-video-prime", "Wan 3.0 Prime", defaultModel)}</select></label>
            <label>时长（秒）<input type="number" name="duration" min="2" max="30" step="1" value="5" required></label>
            <label>比例<select name="aspect_ratio"><option>9:16</option><option>16:9</option><option>1:1</option></select></label>
            <label class="wide">参考图片<select name="image_asset_id"><option value="">仅用文字生成</option>
              ${images.map((asset) => option(String(asset.id), asset.title, "")).join("")}</select>
              <span class="help">图生视频使用已保存的公网 HTTPS 图片 URL。本地图片可留作项目参考。</span></label>
            <label class="wide">提示词<textarea name="prompt" rows="6" required maxlength="12000" placeholder="如：竖屏近景，产品包装与参考图一致，第一秒展示使用痛点">${escape(detail.script?.video_prompt)}</textarea></label>
          </div>
          ${errorField}<div class="actions">${button("提交视频生成")}
              ${detail.script?.video_prompt ? '<button type="button" class="button" data-action="use-prompt">恢复脚本提示词</button>' : ""}
          </div>
        </form>
      </section>
    </div>`;
}

function feedbackAction(detail,review){
  if(review.status!=='changes_requested')return '';
  const job=detail.jobs.find(j=>j.id===review.job_id);
  if(!job?.edit)return '';
  const children=detail.jobs.filter(j=>j.edit?.revision===review.id);
  if(children.length)return children.map(j=>`<button class="button small" data-origin="${j.id}">查看重剪版 · ${escape(j.id.slice(0,8))}</button>`).join('');
  if(detail.reviews.find(x=>x.job_id===review.job_id)?.id!==review.id)return '<p class="help">该版已有更新的审核结论。</p>';
  return `<button class="button small" data-cut-restore="${job.script_id}" data-revision="${escape(review.id)}">按意见重剪</button>`;
}

function renderReview(detail) {
  const jobs = successfulJobs(detail);
  const history = compact(detail.reviews).slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return titleBlock("人工审核", stages[5].summary, stageButton("video", "查看生成任务"))
    + `<div class="split">
      <section class="panel"><div class="panel-title"><h2>成片审核</h2></div>
        ${jobs.length ? `<form data-form="review" data-draft="review">
          <div class="form-grid">
            <label class="wide">选择成片<select name="job_id">${jobs.map((job) => option(String(job.id), jobChoice(job), "")).join("")}</select></label>
            <div class="wide" id="review-preview"></div>
            <label class="wide">审核结论<select name="status"><option value="approved">通过</option><option value="changes_requested">需要修改</option></select></label>
            <label class="wide">审核备注<textarea rows="4" name="notes" maxlength="6000" placeholder="记录不符项或批准时检查的内容"></textarea></label>
          </div>
          ${errorField}<div class="actions">${button("保存审核结果")}</div>
        </form>` : empty("先生成一条完整成片，完成后即可在这里审核。")}
      </section>
      <div class="stack">
        <section class="panel"><div class="panel-title"><h2>成片检查项</h2></div>
        <ul id="version-checks" class="bullets">
          ${(compact(detail.script?.checks).length ? detail.script.checks : ["商品包装和已核实卖点一致", "前三秒内容和实际使用场景一致", "语音、字幕、语言和发布平台要求已核对"]).map((check) => `<li>${escape(check)}</li>`).join("")}
        </ul></section>
        <section class="panel"><div class="panel-title"><h2>审核记录</h2></div>
          ${history.length ? `<div class="history-list">${history.map((review) => `<article class="item">
            <div class="item-head">${tag(review.status === "approved" ? "审核通过" : "需要修改", review.status === "approved" ? "good" : "warn")}
            <time class="subtle">${escape(formatDate(review.created_at))}</time></div>
            <p class="help">${escape(detail.jobs.find(j=>j.id===review.job_id)?.model||'历史版本')}　·　${escape(review.job_id.slice(0,8))}</p>
            ${review.evidence?`<p class="help">${['product','av','version'].map((k,i)=>(review.evidence.checks[k]?'✓ ':'○ ')+['商品','视听','版本'][i]).join('　')}</p>`:''}
            ${review.notes ? `<p>${escape(review.notes)}</p>` : ""}
            ${feedbackAction(detail,review)}
          </article>`).join("")}</div>` : empty("暂无审核记录。")}
        </section>
      </div>
    </div>`;
}

function editPublicationForm(publication, approved, project) {
  const metrics = publication?.metrics || {};
  return `<form data-form="publication" data-draft="${publication ? `publication-${escape(publication.id)}` : "publication"}" data-id="${escape(publication?.id || "")}">
    <div class="form-grid">
      ${publication ? "" : `<label class="wide">审核通过的成片<select name="job_id" required>${approved.map((job) => option(String(job.id), jobChoice(job), "")).join("")}</select></label>`}
      <label>平台<input name="platform" value="${escape(publication?.platform || project.platform)}" maxlength="80" required></label>
      <label class="wide">发布链接<input type="url" name="url" value="${escape(publication?.url)}" placeholder="https://…" required></label>
      ${Object.entries(metricNames).map(([key, label]) => `<label>${label}<input name="${key}" type="number" min="0" step="${["spend", "revenue"].includes(key) ? "0.01" : "1"}" value="${escape(metrics[key] ?? "")}"></label>`).join("")}
      <label class="wide">备注<textarea name="notes" rows="3" maxlength="8000" placeholder="记录数据统计时间和金额币种">${escape(publication?.notes)}</textarea></label>
    </div>
    ${errorField}<div class="actions">${button(publication ? "保存更新" : "登记发布")}
    ${publication ? '<button class="button" type="button" data-action="cancel-publication-edit">取消编辑</button>' : ""}</div>
  </form>`;
}

function renderMarketing(detail) {
  const draft = detail.marketing;
  const preview = safeUrl(draft?.preview_url, true);
  const download = safeUrl(draft?.download_url, true);
  const actions = [
    stageButton('store','商品上架包'),
    preview ? `<a class="button primary" href="${escape(preview)}" target="_blank" rel="noopener noreferrer">预览独立站 ↗</a>` : "",
    download ? `<a class="button" href="${escape(download)}" download>下载 HTML</a>` : "",
  ].join("");
  const benefits = compact(draft?.benefits).map((item) =>
    `<div class="item"><strong>${escape(item.title)}</strong><p>${escape(item.body)}</p></div>`).join("");
  const faqs = compact(draft?.faqs).map((item) =>
    `<div class="item"><strong>${escape(item.question)}</strong><p>${escape(item.answer)}</p></div>`).join("");
  const variants = compact(draft?.ad_variants).map((item) => {
    const fields = [["受众", item.audience], ["测试假设", item.hypothesis], ["观察指标", item.metric]];
    return `<article class="item">
      <div class="item-head"><strong>${escape(item.name || item.headline)}</strong>${item.placement ? tag(item.placement) : ""}</div>
      ${item.headline ? `<p><strong>${escape(item.headline)}</strong></p>` : ""}
      ${item.primary_text ? `<p>${escape(item.primary_text)}</p>` : ""}
      <dl class="project-facts">${fields.filter(([, value]) => value).map(([label, value]) => `<dt>${label}</dt><dd>${escape(value)}</dd>`).join("")}</dl>
    </article>`;
  }).join("");
  const trackingNotes = compact(draft?.tracking_notes);
  return titleBlock("独立站与投流", stageFor("marketing").summary, actions) + basisNotice(detail,"marketing")+`<div class="split">
    <div class="stack">
      <section class="panel"><div class="panel-title"><h2>商品页草稿</h2></div>
        ${draft ? `<div class="angle"><h3>${escape(draft.headline)}</h3><p>${escape(draft.subhead)}</p>
          ${draft.offer ? `<p class="subtle">${escape(draft.offer)}</p>` : ""}
        </div>
        <div class="asset-list">${benefits}</div>
        ${faqs ? `<h3 class="section-heading">常见问题</h3><div class="asset-list">${faqs}</div>` : ""}
        ${draft.cta_label ? `<p class="help">行动按钮 · ${escape(draft.cta_label)}</p>` : ""}
        ` : empty("填写商品页用途，生成可预览和下载的落地页。")}
      </section>
      ${draft ? `<section class="panel"><div class="panel-title"><h2>广告素材变体</h2></div>
        ${variants ? `<div class="asset-list">${variants}</div>` : empty("模型没有返回广告素材变体。")}
        ${trackingNotes.length ? `<ul class="bullets">${trackingNotes.map((note) => `<li>${escape(note)}</li>`).join("")}</ul>` : ""}
      </section>` : ""}
    </div>
    <section class="panel"><div class="panel-title"><h2>${draft ? "更新营销草稿" : "生成营销草稿"}</h2></div>
      <p class="notice">${modelHint} 使用经过核实的商品信息和购买链接。</p>
        ${detail.script ? `<form data-form="marketing" data-draft="marketing">
        <div class="form-grid">
          <label class="wide">商品或结账链接<input name="destination" type="url" value="${escape(draft?.destination)}" placeholder="https://…"></label>
          <label class="wide">商品图片 URL<input name="image_url" type="url" value="${escape(draft?.image_url)}" placeholder="https://…"></label>
          <label class="wide">投放目标<textarea name="objective" rows="3" maxlength="2000" placeholder="例如 测试三种面向美国通勤用户的创意"></textarea></label>
          <label class="wide">已核实的优惠信息<textarea name="offer" rows="3" maxlength="450" placeholder="填写可公开的价格、折扣及适用条件">${escape(draft?.offer)}</textarea></label>
        </div>
        <p class="help">可下载独立站 HTML，广告变体供人工发布时使用。</p>
        ${errorField}<div class="actions">${button("生成落地页与投流方案")}</div>
        </form>` : `<p class="info-text">先完成脚本，独立站和广告素材将沿用同一个商品定位。</p>${stageButton("script", "进入脚本", "primary")}`}
    </section>
  </div>`;
}

function renderPublish(detail) {
  const publications = compact(detail.publications).slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const publication = publications.find((item) => String(item.id) === state.editPublication);
  const approved = approvedJobs(detail);
  return titleBlock("发布记录", stageFor("publish").summary, stageButton("review", "查看审核结果"))
    + `<div class="split">
      <section class="panel"><div class="panel-title"><h2>已登记</h2><p>${publications.length} 条记录</p></div>
        ${publications.length ? `<div class="history-list">${publications.map((item) => {
          const url = safeUrl(item.url);
          const metrics = item.metrics || {};
          return `<article class="item"><div class="item-head"><strong>${escape(item.platform)}${item.variant?' · '+escape(item.variant):''}${item.daily?' · '+item.daily.length+' 天日报':''}</strong><time class="subtle">${escape(formatDate(item.created_at))}</time></div>
            ${url ? `<p><a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(url)}</a></p>` : ""}
            <div class="publication-summary">${Object.entries(metricNames).flatMap(([key, label]) => metrics[key] != null ? [`<span>${label} ${escape(metrics[key])}</span>`] : []).join("")}</div>
            ${item.notes ? `<p>${escape(item.notes)}</p>` : ""}
            <div class="actions"><button class="button small" type="button" data-action="edit-publication" data-id="${escape(item.id)}">更新发布数据</button></div></article>`;
        }).join("")}</div>` : empty("实际发布后，把链接和统计数据登记到项目。")}
      </section>
      <section class="panel"><div class="panel-title"><h2>${publication ? "编辑记录" : "登记发布"}</h2></div>
        <p class="help">工作台记录人工发布的结果。消耗与收入请使用同一种货币。</p>
        ${publication || approved.length ? editPublicationForm(publication, approved, detail.project) : empty("审核通过成片后可以登记发布记录。")}
      </section>
    </div>`;
}

const renderers = { overview: renderOverview, assets: renderAssets, plan: renderPlan, script: renderScript, video: renderVideo, review: renderReview, marketing: renderMarketing, publish: renderPublish };

function draftKey(form) {
  return `${state.projectId}:${form.dataset.draft}`;
}

function updateSceneTotal(form) {
  if(form?.dataset.form!=='script-edit')return;
  const field=form.querySelector('#scene-total');
  const total=[...form.querySelectorAll('[name=scene_seconds]')].reduce((s,x)=>s+Number(x.value),0);
  if(field){field.textContent=' · '+total+' 秒';field.className=total>=2&&total<=30?'ready':'attention'}
}
function rememberForm(form) {
  if (!form?.dataset.draft) return;
  updateSceneTotal(form);
  state.drafts.set(draftKey(form), new FormData(form));
}

function restoreDrafts() {
  for (const form of workspace.querySelectorAll("form[data-draft]")) {
    const draft = state.drafts.get(draftKey(form));
    if (!draft) continue;
    if (form.dataset.form === "script-edit") {
      const scenes = draft.getAll("scene_visual").map((visual, index) => ({
        visual,
        seconds: draft.getAll("scene_seconds")[index],
        voiceover: draft.getAll("scene_voiceover")[index],
      }));
      form.querySelector("[data-scenes]").innerHTML = scenes.map(sceneEditor).join("");
    }
    const seen = new Map();
    for (const element of form.elements) {
      if (!element.name || !draft.has(element.name)) continue;
      const index = seen.get(element.name) || 0;
      seen.set(element.name, index + 1);
      const value = draft.getAll(element.name)[index];
      if(element.type==='checkbox'||element.type==='radio'){element.checked=draft.getAll(element.name).includes(element.value);continue;}
      if (typeof value === "string") {
        if (element.tagName !== "SELECT" || [...element.options].some((option) => option.value === value)) element.value = value;
      } else if (element.type === "file" && value?.name) {
        const transfer = new DataTransfer();
        transfer.items.add(value);
        element.files = transfer.files;
      }
    }
  }
}

function updateAssetForm() {
  const form = workspace.querySelector('[data-form="asset"]');
  if (!form) return;
  const kind = form.elements.kind.value;
  const acceptsMedia = kind === "image" || kind === "video";
  form.querySelector("[data-asset-url]").hidden = kind === "note";
  form.querySelector("[data-asset-file]").hidden = !acceptsMedia;
  form.elements.url.required = kind === "link";
  form.elements.notes.required = kind === "note";
  form.elements.file.accept = acceptsMedia ? `${kind}/*` : "";
}

function updateReviewPreview() {
  const form = workspace.querySelector('[data-form="review"]');
  const node = document.querySelector("#review-preview");
  if (!form || !node) return;
  const job = successfulJobs().find((job) => String(job.id) === form.elements.job_id.value);
  const qa=state.detail.factory.media.find(x=>x.job_id===job?.id);
  const url = safeUrl(qa?.burn?route(state.projectId,'/videos/'+job.id+'/qa/ready.mp4'):(job?.download_url || job?.video_url), true);
  node.innerHTML = url ? `<div class="job-card"><video controls playsinline preload="metadata" src="${escape(url)}" aria-label="待审核视频"></video></div>` : "";
}

function updateBusyForms() {
  for (const form of workspace.querySelectorAll("form[data-form]")) {
    if (!state.pending.has(`${state.projectId}:${form.dataset.form}`)) continue;
    const control = form.querySelector('button[type="submit"]');
    if (!control) continue;
    control.disabled = true;
    control.textContent = "处理中…";
    form.setAttribute("aria-busy", "true");
  }
}

const context={state,api,notify,route,setStage,updateDesk:detail=>{if(state.stage==='office'){state.detail=detail;view?.update?.(detail)}}, selectProject,refreshProject,escape,option,formatDate,safeUrl,showProjectForm,readFile};
function disposeView(){view?.dispose?.();view=null;}
function render(){
  disposeView();
  renderNavigation();
  workspace.removeAttribute('aria-busy');
  workspace.dataset.stage=state.detail?state.stage:'welcome';
  const fn=renderers[state.stage];
  workspace.innerHTML=state.detail ? (fn?fn(state.detail):roomMarkup(state.stage,context)) : renderWelcome();
  if(state.detail){
    if(state.stage==='overview'){
      const params=new URLSearchParams(location.search), trace=params.get('trace');
      const recent=state.detail.factory.run;
      const run=trace==='latest'||(trace&&trace===recent?.id)?recent:trace&&state.traceRun?.id===trace?state.traceRun:null;
      view=mountBoard(workspace,state.detail,(...args)=>inspectNode(context,...args),false,run);
    }
    else view=mountRoom(workspace,context);
    extendForm(workspace,context);
  }
  restoreDrafts();
  updateSceneTotal(workspace.querySelector('[data-form=script-edit]'));
  workspace.querySelector('[data-form=review] [name=status]')?.dispatchEvent(new Event('change'));
  updateAssetForm();
  updateReviewPreview();
  reviewExtras(context);
  updateBusyForms();
  enhanceUI(workspace,state);
}
Object.defineProperty(window,'workbenchGraphics',{get:()=>view?.diagnostics||null});
attachRooms(workspace,context);
document.querySelector('#projects').onchange=e=>selectProject(e.target.value,state.capture?'assets':state.stage);
document.querySelector('#fullscreen').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
  catch{notify('当前浏览器未允许全屏显示。','error');}
};
window.addEventListener('hashchange',()=>{
  if(state.detail&&/^#library\?compare=[a-f0-9]{32}$/.test(location.hash)){
    state.stage='library';render();return;
  }
  if(initialView()!==state.stage)setStage(initialView());
});
function showError(error, action = "reload") {
  workspace.removeAttribute("aria-busy");
  workspace.innerHTML = titleBlock("暂时无法打开工作台", error.message) + `<div class="actions">
    <button class="button primary" type="button" data-action="${action}">重试</button></div>`;
}

function setStage(stage, focus = true) {
  if (!stageFor(stage) || (!state.projectId && stage !== "overview")) return;
  if(!['overview','research','studio'].includes(stage)){
    const url=new URL(location.href);url.searchParams.delete('trace');url.searchParams.delete('replay');
    history.replaceState(null,'',url);
  }
  state.stage = stage;
  if (location.hash.slice(1)!==stage) history.pushState(null,"","#"+stage);
  render();
  if (focus) {
    window.scrollTo(0, 0);
    document.querySelector("#content").focus({ preventScroll: true });
  }
}

function clearCapture() {
  state.capture = null;
  sessionStorage.removeItem(captureKey);
}

async function selectProject(id, initialStage = "overview") {
  const loadVersion = ++state.loadVersion;
  state.projectId = String(id);
  const params=new URLSearchParams(location.search);
  if(params.has('project')&&params.get('project')!==id)params.delete('trace');
  params.set('project',id);history.replaceState(null,'','?'+params.toString()+location.hash);
  state.traceRun=null;
  state.detail = null;
  state.stage = initialStage;
  if(state.filter?.project!==id)state.filter=null;
  disposeView();
  const comparing=initialStage==="library"&&/^#library\?compare=[a-f0-9]{32}$/.test(location.hash);
  if(!comparing)history.replaceState(null,"","#"+initialStage);
  state.editPublication = null;
  renderNavigation();
  workspace.setAttribute("aria-busy", "true");
  workspace.innerHTML = '<div class="loading-region" role="status">正在加载项目…</div>';
  try {
    const detail = await api(route(id));
    if (state.loadVersion !== loadVersion) return;
    const trace=params.get('trace');
    if(trace&&/^[a-f0-9]{32}$/.test(trace)&&detail.factory.run?.id!==trace){
      try{
        const result=await api(route(id,'/pipeline/'+trace));
        if(state.loadVersion!==loadVersion)return;
        state.traceRun=result.run;
      }catch{
        notify('该批次不可用，显示实时看板。','error');
      }
    }
    if(state.loadVersion!==loadVersion)return;
    state.detail = detail;
    localStorage.setItem("export-workbench-project", state.projectId);
    render();
  } catch (error) {
    if (state.loadVersion !== loadVersion) return;
    showError(error, "retry-project");
  }
}

async function refreshProject(id) {
  if (state.projectId !== String(id)) return;
  const version = state.loadVersion;
  const detail = await api(route(id));
  if (state.loadVersion !== version) return;
  state.detail = detail;
  state.projects=state.projects.map(p=>p.id===id?detail.project:p);
  render();
}

async function bootstrap() {
  const status = api("/api/status").then((config) => {
    state.config = config;
    updateConnection(config);
  }).catch(() => updateConnection(null, true));
  try {
    const { projects } = await api("/api/projects");
    state.projects = compact(projects);
    await status;
    const last = captureParams.get("project") || localStorage.getItem("export-workbench-project");
    const chosen = state.projects.find((project) => String(project.id) === last) || state.projects[0];
    if (chosen) await selectProject(chosen.id, state.capture ? "assets" : initialView());
    else render();
  } catch (error) {
    showError(error);
  }
}

function showProjectForm(mode) {
  const project = mode === "edit" ? state.detail?.project : null;
  projectForm.reset();
  projectForm.dataset.id = project?.id || "";
  if (project) {
    for (const key of ["name", "product", "market", "platform", "language", "brief"]) {
      projectForm.elements[key].value = project[key] ?? "";
    }
  }
  dialog.querySelector("h2").textContent = project ? "编辑项目" : "新建项目";
  projectForm.querySelector('button[type="submit"]').textContent = project ? "保存项目" : "创建项目";
  projectForm.querySelector(".form-error").hidden = true;
  dialog.showModal();
}

function failForm(form, error) {
  const entry = form.querySelector(".form-error");
  if (entry && form.isConnected) {
    entry.textContent = error.message;
    entry.hidden = false;
  } else {
    notify(error.message, "error");
  }
}

function startForm(form) {
  const control = form.querySelector('button[type="submit"]');
  const label = control.textContent;
  control.disabled = true;
  control.textContent = "处理中…";
  form.setAttribute("aria-busy", "true");
  const error = form.querySelector(".form-error");
  if (error) error.hidden = true;
  return () => {
    control.disabled = false;
    control.textContent = label;
    form.removeAttribute("aria-busy");
  };
}

projectForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (projectForm.getAttribute("aria-busy") === "true") return;
  const id = projectForm.dataset.id;
  const body = Object.fromEntries(new FormData(projectForm).entries());
  const done = startForm(projectForm);
  try {
    const { project } = await api(id ? route(id) : "/api/projects", { method: id ? "PATCH" : "POST", body });
    state.projects = id
      ? state.projects.map((item) => String(item.id) === String(project.id) ? project : item)
      : [project, ...state.projects];
    dialog.close();
    if (id) await refreshProject(id);
    else await selectProject(project.id, state.capture ? "assets" : hasBatch ? "research" : "overview");
    notify(id ? "项目已更新。" : "项目已创建。");
  } catch (error) {
    failForm(projectForm, error);
  } finally {
    done();
  }
});

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", () => reject(new Error("无法读取本地文件。")));
    reader.readAsDataURL(file);
  });
}

const listOfLines = (text) => text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

async function mutation(type, form, id) {
  const values = new FormData(form);
  const post = (path, body) => api(route(id, path), { method: "POST", body });
  const patch = (path, body) => api(route(id, path), { method: "PATCH", body });
  switch (type) {
    case "asset": {
      const kind = valueOf(values, "kind");
      const body = { kind, title: valueOf(values, "title"), notes: valueOf(values, "notes") };
      for(const key of ["role","term","platform","author","duration","views","likes","market","hook"])body[key]=valueOf(values,key);
      const url = kind === "note" ? "" : valueOf(values, "url");
      if (url && !safeUrl(url)) throw new Error("请输入 http 或 https 来源 URL。");
      if (url) body.url = url;
      const file = ["image", "video"].includes(kind) ? values.get("file") : null;
      if (file?.name) {
        if (!file.type.startsWith(`${kind}/`)) throw new Error("文件类型和所选素材类型不匹配。");
        if (file.size > 24 * 1024 * 1024) throw new Error("文件超过 24 MB，可以使用来源 URL 保存。");
        body.filename = file.name;
        body.data_url = await readFile(file);
      }
      if (kind !== "note" && !body.url && !body.data_url) throw new Error("请填写来源 URL 或上传文件。");
      await post("/assets", body);
      if (form.hasAttribute("data-capture")) clearCapture();
      return "素材已保存。";
    }
    case "local-plan":
      await post("/plan", {source:"local"});
      return "已按样本表现整理选题，可回看代表样本。";
    case "plan":
      await post("/plan", {});
      return "选题与关键词已生成。";
    case "script":
      if(valueOf(values,"angle")!==state.detail.factory.settings.angle)await patch("/settings",{angle:valueOf(values,"angle")});
      await post("/script", { angle: valueOf(values, "angle"), duration: Number(values.get("duration")) });
      state.drafts.delete(`${id}:script-edit`);
      return "脚本与分镜已生成。";
    case "script-edit": {
      const visuals = values.getAll("scene_visual");
      const timing = values.getAll("scene_seconds");
      const lines = values.getAll("scene_voiceover");
      const scenes = visuals.map((visual, index) => ({
        seconds: Number(timing[index] || 0), visual: String(visual).trim(), voiceover: String(lines[index]).trim(),
      })).filter((scene) => scene.visual || scene.voiceover || scene.seconds);
      const script = {
        ...state.detail.script, title: valueOf(values, "title"), hook: valueOf(values, "hook"),
        ab_hooks: listOfLines(valueOf(values, "ab_hooks")), voiceover: valueOf(values, "voiceover"),
        video_prompt: valueOf(values, "video_prompt"), caption: valueOf(values, "caption"),
        localized_caption: valueOf(values, "localized_caption"), checks: listOfLines(valueOf(values, "checks")), scenes,
      };
      await patch("/script", { script,base_id:state.detail.script_id });
      state.drafts.delete(`${id}:video`);
      return "脚本已保存。";
    }
    case "video": {
      const body = {
        model: valueOf(values, "model"), prompt: valueOf(values, "prompt"),
        aspect_ratio: valueOf(values, "aspect_ratio"), duration: Number(values.get("duration")),
      };
      const reference = valueOf(values, "image_asset_id");
      if (reference) body.image_asset_id = reference;
      body.script_id=state.detail.script_id;await post("/videos", body);
      return "已提交视频任务。";
    }
    case "video-recover":
      await post(`/videos/${encodeURIComponent(form.dataset.id)}/sync`, { provider_id: valueOf(values, "provider_id") });
      return "已登记原任务编号，正在同步。";
    case "review": {
      const job_id=valueOf(values,"job_id"),job=state.detail.jobs.find(j=>j.id===job_id);
      const checks=Object.fromEntries(["product","av","version"].map(k=>[k,values.has(k+"_check")]));
      await post("/reviews", { job_id,status:valueOf(values,"status"),notes:valueOf(values,"notes"),script_id:job?.script_id,checks });
      return "本版的审核结论和核对记录已保存。";
    }
    case "marketing": {
      const destination = valueOf(values, "destination");
      const imageUrl = valueOf(values, "image_url");
      if ([destination, imageUrl].some((url) => url && !safeUrl(url).startsWith("https:"))) throw new Error("请使用完整的 HTTPS 链接。");
      await post("/marketing", { destination, image_url: imageUrl, objective: valueOf(values, "objective"), offer: valueOf(values, "offer") });
      return "落地页和投流草稿已生成。";
    }
    case "publication": {
      const url = valueOf(values, "url");
      if (!safeUrl(url)) throw new Error("请输入 http 或 https 发布链接。");
      const metrics = Object.fromEntries(Object.keys(metricNames)
        .filter((key) => valueOf(values, key) !== "")
        .map((key) => [key, Number(values.get(key))]));
      const body = { platform: valueOf(values, "platform"), url, notes: valueOf(values, "notes"), metrics };
      for(const k of ["market","period","variant","account_id","published_on","views_day"])body[k]=valueOf(values,k);
      const publicationId = form.dataset.id;
      if (publicationId&&state.detail.publications.find(p=>p.id===publicationId)?.daily){
        delete body.metrics;delete body.period;delete body.views_day;
      }
      if (publicationId) await patch(`/publications/${encodeURIComponent(publicationId)}`, body);
      else await post("/publications", { ...body, job_id: valueOf(values, "job_id") });
      if (state.projectId === id) state.editPublication = null;
      return "发布记录已保存。";
    }
    default: return "";
  }
}

workspace.addEventListener("submit", async (event) => {
  const form = event.target.closest("form[data-form]");
  if (!form || !state.projectId) return;
  event.preventDefault();
  const id = state.projectId;
  const type = form.dataset.form;
  const key = `${id}:${type}`;
  if (state.pending.has(key)) return;
  rememberForm(form);
  state.pending.add(key);
  const done = startForm(form);
  try {
    const message = await mutation(type, form, id);
    if (form.dataset.draft) state.drafts.delete(`${id}:${form.dataset.draft}`);
    state.pending.delete(key);
    notify(message);
    try {
      await refreshProject(id);
    } catch (error) {
      notify(`操作已提交。刷新项目失败：${error.message}`, "error");
    }
  } catch (error) {
    failForm(form, error);
  } finally {
    state.pending.delete(key);
    done();
    if (!form.isConnected && state.projectId === id) {
      const current = workspace.querySelector(`[data-form="${type}"]`);
      if (current?.getAttribute("aria-busy") === "true") {
        const focused = document.activeElement;
        render();
        if (focused?.name) [...workspace.querySelectorAll("input,textarea,select")].find((item) => item.name === focused.name)?.focus();
      }
    }
  }
});

workspace.addEventListener("input", (event) => {
  rememberForm(event.target.form);
});

workspace.addEventListener("change", (event) => {
  rememberForm(event.target.form);
  if (event.target.name === "kind" && event.target.form?.dataset.form === "asset") {
    event.target.form.elements.file.value = "";
    rememberForm(event.target.form);
    updateAssetForm();
  }
  if (event.target.name === "job_id" && event.target.form?.dataset.form === "review") {updateReviewPreview();reviewExtras(context);}
});

async function refreshJob(button) {
  const id = state.projectId;
  const jobId = button.dataset.id;
  const key = `${id}:sync:${jobId}`;
  if (state.pending.has(key)) return;
  state.pending.add(key);
  button.disabled = true;
  try {
    await api(route(id, `/videos/${encodeURIComponent(jobId)}/sync`), { method: "POST", body: {} });
    state.pending.delete(key);
    await refreshProject(id);
  } catch (error) {
    notify(error.message, "error");
  } finally {
    state.pending.delete(key);
    button.disabled = false;
  }
}

document.querySelector("#new-project").addEventListener("click", () => showProjectForm("new"));

document.addEventListener("click", async (event) => {
  const control = event.target.closest("[data-action]");
  if (!control) return;
  const action = control.dataset.action;
  switch (action) {
    case "stage": setStage(control.dataset.stage); break;
    case "project": selectProject(control.dataset.id, state.capture ? "assets" : "overview"); break;
    case "new-project": showProjectForm("new"); break;
    case "edit-project": showProjectForm("edit"); break;
    case "close-dialog":
      if (projectForm.getAttribute("aria-busy") !== "true") dialog.close();
      break;
    case "reload": bootstrap(); break;
    case "retry-project": selectProject(state.projectId, state.stage); break;
    case "discard-capture":
      clearCapture();
      state.drafts.delete(`${state.projectId}:asset`);
      render();
      break;
    case "use-angle": {
      const id=state.projectId,angle=control.dataset.angle;
      control.disabled=true;
      try{
        await api(route(id,"/settings"),{method:"PATCH",body:{angle}});
        if(state.projectId!==id)return;
        state.drafts.get(`${id}:script`)?.set("angle",angle);
        await refreshProject(id);
        if(state.projectId===id)setStage("script");
      }catch(err){notify(err.message,"error")}
      finally{control.disabled=false}
      break;
    }
    case "fill-scenes": {
      const form=control.form,rows=[...form.querySelectorAll('[data-scenes] li')];
      form.elements.video_prompt.value=rows.map(li=>li.querySelector('[name=scene_seconds]').value+'s · '+li.querySelector('[name=scene_visual]').value).join('\n');
      form.elements.voiceover.value=rows.map(li=>li.querySelector('[name=scene_voiceover]').value).join(' ');
      rememberForm(form);notify('已按分镜更新口播与提示词，保存后生效。');break;
    }
    case "use-prompt": {
      const form = control.form;
      form.elements.prompt.value = state.detail?.script?.video_prompt || "";
      rememberForm(form);
      form.elements.prompt.focus();
      break;
    }
    case "add-scene": {
      const form = control.form;
      const list = form.querySelector("[data-scenes]");
      list.insertAdjacentHTML("beforeend", sceneEditor({ seconds: 3 }));
      rememberForm(form);
      list.lastElementChild.querySelector("textarea").focus();
      break;
    }
    case "remove-scene": {
      const form = control.form;
      control.closest("li").remove();
      rememberForm(form);
      form.querySelector('[data-action="add-scene"]').focus();
      break;
    }
    case "sync-job": refreshJob(control); break;
    case "review-job": {
      setStage("review");
      const form = workspace.querySelector('[data-form="review"]');
      if (form) {
        form.elements.job_id.value = control.dataset.id;
        rememberForm(form);
        updateReviewPreview();reviewExtras(context);
      }
      break;
    }
    case "edit-publication":
      state.editPublication = control.dataset.id;
      render();
      workspace.querySelector('[data-form="publication"] input')?.focus();
      break;
    case "cancel-publication-edit":
      state.editPublication = null;
      render();
      break;
  }
});

dialog.addEventListener("cancel", (event) => {
  if (projectForm.getAttribute("aria-busy") === "true") event.preventDefault();
});

async function poll(){
  const base=state.detail;
  if(document.hidden || state.pollInFlight || !base || state.pending.size)return;
  state.pollInFlight=true;
  try{
    const detail=await api(route(base.project.id));
    if(state.detail!==base)return;
    if(JSON.stringify(base)===JSON.stringify(detail))return;
    state.detail=detail;
    if(view?.update)view.update(detail);
    else if(state.stage==='video')updateJobCards(jobList(base),detail);
    else if(state.stage==='review'&&successfulJobs(base).length!==successfulJobs(detail).length)render();
    else if(['runs','library','studio','analytics'].includes(state.stage)&&!workspace.querySelector('form:focus-within')&&![...workspace.querySelectorAll('video')].some(v=>!v.paused))render();
  }catch(e){if(state.stage==='overview')document.getElementById('board-status').textContent='本机服务连接中断，正在重连';}
  finally{state.pollInFlight=false;}
}
function schedule(){
  const active=['running','queued','video'].includes(state.detail?.factory?.run?.status);
  setTimeout(async()=>{await poll();schedule();},active?750:4000);
}
initThemeSwitcher();
schedule();
bootstrap();
