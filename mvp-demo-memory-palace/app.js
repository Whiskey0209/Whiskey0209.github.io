// app.js - AI记忆宫殿 MVP 原型
/*
核心功能：
1) 加载示例学科知识图谱（政治·马哲）或从上传文件近似生成图谱
2) 支持语音复述（Web Speech API）与文本输入回退
3) 对复述文本进行简化的语义匹配，给图谱节点打标（红/黄/灰/绿）
4) 可视化反馈与基础学习仪表盘
注意：为前端原型演示，算法简化，目标是可交互闭环。
*/

let cy;
const state = {
  subject: 'politics',
  graphData: null,
  reciting: false,
  asrSupported: false,
  transcriptBuffer: [],
  startTime: null,
};

const els = {
  subjectSelect: document.getElementById('subjectSelect'),
  fileInput: document.getElementById('fileInput'),
  loadGraphBtn: document.getElementById('loadGraphBtn'),
  startReciteBtn: document.getElementById('startReciteBtn'),
  stopReciteBtn: document.getElementById('stopReciteBtn'),
  evaluateBtn: document.getElementById('evaluateBtn'),
  transcript: document.getElementById('transcript'),
  wpm: document.getElementById('wpm'),
  fillerRatio: document.getElementById('fillerRatio'),
  statusStats: document.getElementById('statusStats'),
  tips: document.getElementById('tips'),
  asrStatus: document.getElementById('asrStatus'),
  aiReciteBtn: document.getElementById('aiReciteBtn'),
};

function initCytoscape() {
  cy = cytoscape({
    container: document.getElementById('cy'),
    style: [
      { selector: 'node', style: {
          'background-color': '#1e293b',
          'label': 'data(label)',
          'color': '#e5e7eb',
          'text-wrap': 'wrap',
          'text-max-width': 120,
          'font-size': 12,
          'border-width': 2,
          'border-color': '#334155',
          'width': 'label',
          'height': 'label',
          'padding': '10px',
          'shape': 'roundrectangle',
        } },
      { selector: 'edge', style: {
          'line-color': '#334155',
          'width': 2,
          'target-arrow-color': '#334155',
          'target-arrow-shape': 'triangle',
          'curve-style': 'bezier',
        } },
      // 状态色
      { selector: 'node[status = "mastered"]', style: { 'border-color': '#34d399' } },
      { selector: 'node[status = "partial"]', style: { 'border-color': '#f59e0b' } },
      { selector: 'node[status = "incorrect"]', style: { 'border-color': '#ef4444' } },
      { selector: 'node[status = "omitted"]', style: { 'border-color': '#6b7280' } },
      { selector: '.selected', style: { 'border-color': '#60a5fa', 'border-width': 3 } },
    ],
  });
  cytoscape.use(cytoscapeDagre);
}

function layoutGraph() {
  cy.layout({ name: 'dagre', rankDir: 'TB', nodeSep: 40, rankSep: 60 }).run();
}

function loadSamplePoliticsGraph() {
  // 示例：马哲部分（极简）
  const nodes = [
    { data: { id: 'marxism', label: '马克思主义哲学' } },
    { data: { id: 'dialectics', label: '辩证法' } },
    { data: { id: 'materialism', label: '唯物论' } },
    { data: { id: 'practice', label: '实践与认识' } },
    { data: { id: 'contradiction', label: '矛盾分析法' } },
    { data: { id: 'qualityChange', label: '量变与质变' } },
  ];
  const edges = [
    { data: { id: 'e1', source: 'marxism', target: 'dialectics' } },
    { data: { id: 'e2', source: 'marxism', target: 'materialism' } },
    { data: { id: 'e3', source: 'dialectics', target: 'contradiction' } },
    { data: { id: 'e4', source: 'dialectics', target: 'qualityChange' } },
    { data: { id: 'e5', source: 'materialism', target: 'practice' } },
  ];
  cy.elements().remove();
  cy.add(nodes);
  cy.add(edges);
  layoutGraph();
  state.graphData = { nodes, edges };
}

// 从上传文件近似生成图谱（简单规则：按行/标题拆分，构造父子关系）
async function buildGraphFromFile(file) {
  const text = await file.text();
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  const nodes = [];
  const edges = [];
  const stack = []; // 模拟层级
  let lastId = null;

  function makeId(label, idx) { return `${label.substring(0, 10)}_${idx}_${Math.random().toString(36).slice(2,6)}`; }

  lines.forEach((line, idx) => {
    const level = (line.match(/^\s*#{1,6}\s/) ? line.match(/^\s*(#{1,6})\s/)[1].length : 0) || (line.startsWith('- ') ? 2 : 1);
    const label = line.replace(/^\s*#{1,6}\s/, '').replace(/^\-\s*/, '').trim();
    const id = makeId(label, idx);
    nodes.push({ data: { id, label } });

    while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
    if (stack.length) {
      edges.push({ data: { id: `e_${idx}`, source: stack[stack.length - 1].id, target: id } });
    } else if (lastId) {
      edges.push({ data: { id: `e_${idx}`, source: lastId, target: id } });
    }
    stack.push({ id, level });
    lastId = id;
  });

  cy.elements().remove();
  cy.add(nodes);
  cy.add(edges);
  layoutGraph();
  state.graphData = { nodes, edges };
}

// 语音识别（Web Speech API）
let recognition;
function initASR() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    state.asrSupported = false;
    if (els.asrStatus) els.asrStatus.textContent = 'ASR状态：不支持（请使用Chrome/Edge，或改用手动输入）';
    return;
  }
  recognition = new SpeechRecognition();
  recognition.lang = 'zh-CN';
  recognition.continuous = true;
  recognition.interimResults = true;
  state.asrSupported = true;
  if (els.asrStatus) els.asrStatus.textContent = 'ASR状态：已启用（允许麦克风权限后开始背诵）';

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const r = event.results[i];
      if (r.isFinal) {
        state.transcriptBuffer.push(r[0].transcript);
      } else {
        interim += r[0].transcript;
      }
    }
    els.transcript.value = [...state.transcriptBuffer, interim].join('\n');
    updateMetrics();
  };

  recognition.onend = () => {
    if (state.reciting) recognition.start();
  };

  recognition.onerror = (e) => {
    console.warn('ASR错误', e);
    if (els.asrStatus) els.asrStatus.textContent = 'ASR状态：错误（可改用手动输入）';
  };
}

function startRecite() {
  state.reciting = true;
  state.transcriptBuffer = [];
  state.startTime = Date.now();
  if (state.asrSupported) { try { recognition.start(); if (els.asrStatus) els.asrStatus.textContent = 'ASR状态：录音中'; } catch (e) { console.warn(e); } }
}
function stopRecite() {
  state.reciting = false;
  if (state.asrSupported) { try { recognition.stop(); if (els.asrStatus) els.asrStatus.textContent = 'ASR状态：已停止'; } catch (e) { console.warn(e); } }
}

// 简化的语义匹配：
// 1) 将节点label做中文分词近似（按字词/关键字）
// 2) 对复述文本计算覆盖率与相似度（关键词命中 + 余弦相似近似）
// 3) 规则：命中充分 -> mastered；部分命中 -> partial；命中但冲突词 -> incorrect；未命中 -> omitted
const RULES = {
  // 全局否定/错误词（用于“不准确”判定）
  negativeWords: /(不是|并非|错误|相反|反对|不属于|不等于|不正确)/,
  // 针对示例学科（政治·马哲）的节点关键词配置（按 label 匹配）
  nodes: {
    '马克思主义哲学': { mandatory: ['马克思主义', '哲学'], optional: ['实践', '辩证'] },
    '辩证法': { mandatory: ['辩证法'], optional: ['矛盾', '统一', '变化'] },
    '唯物论': { mandatory: ['唯物论'], optional: ['物质', '意识'] },
    '实践与认识': { mandatory: ['实践', '认识'], optional: ['检验', '来源'] },
    '矛盾分析法': { mandatory: ['矛盾'], optional: ['主要矛盾', '次要矛盾', '矛盾的主要方面'] },
    '量变与质变': { mandatory: ['量变', '质变'], optional: ['飞跃'] },
  }
};

function evaluateRecitation() {
  const text = els.transcript.value.trim();
  if (!text) {
    alert('请先通过语音或手动输入你的复述内容');
    return;
  }
  const lower = text.toLowerCase();

  // 粗糙分词（用于无配置节点的回退）：中文按字符、英文按空格
  function tokenize(s) {
    const zh = s.replace(/[^\u4e00-\u9fa5]/g, '').split('');
    const en = s.replace(/[\u4e00-\u9fa5]/g, '').split(/[^a-zA-Z0-9]+/).filter(Boolean);
    return [...zh, ...en].filter(Boolean);
  }
  const includesKW = (txt, kw) => txt.includes(kw.toLowerCase());

  const textTokens = tokenize(lower);
  const nodeStatuses = { mastered: 0, partial: 0, incorrect: 0, omitted: 0 };
  const tips = [];

  cy.nodes().forEach(n => {
    const label = n.data('label');
    const rule = RULES.nodes[label];

    let status;

    if (rule) {
      const mand = (rule.mandatory || []).map(k => k.toLowerCase());
      const opt = (rule.optional || []).map(k => k.toLowerCase());
      const hitMand = mand.filter(k => includesKW(lower, k));
      const hitOpt = opt.filter(k => includesKW(lower, k));
      const mentioned = hitMand.length + hitOpt.length > 0;
      const missingMand = mand.filter(k => !hitMand.includes(k));
      const incorrectFlag = RULES.negativeWords.test(lower) && mentioned;

      if (!mentioned) {
        status = 'omitted';
        tips.push(`节点「${label}」：未提及（建议加入：${mand.join('、')}${opt.length? '；可补充：' + opt.join('、') : ''}）`);
      } else if (incorrectFlag) {
        status = 'incorrect';
        tips.push(`节点「${label}」：可能存在不准确表述（检测到否定/错误词）`);
      } else if (missingMand.length > 0) {
        status = 'partial';
        tips.push(`节点「${label}」：理解不充分（缺少必要词：${missingMand.join('、')}）`);
      } else {
        status = 'mastered';
      }
    } else {
      // 无配置回退：使用 label 分词覆盖率
      const tokens = tokenize(label.toLowerCase());
      let hit = 0;
      tokens.forEach(t => { if (textTokens.includes(t)) hit++; });
      const coverage = tokens.length ? hit / tokens.length : 0;
      const incorrectFlag = RULES.negativeWords.test(lower) && coverage > 0;

      if (coverage === 0) {
        status = 'omitted';
        tips.push(`节点「${label}」：未提及`);
      } else if (incorrectFlag) {
        status = 'incorrect';
        tips.push(`节点「${label}」：可能存在不准确表述（检测到否定/错误词）`);
      } else if (coverage < 1) {
        status = 'partial';
        tips.push(`节点「${label}」：理解不充分（关键词命中 ${(coverage*100).toFixed(0)}%）`);
      } else {
        status = 'mastered';
      }
    }

    n.data('status', status);
    nodeStatuses[status]++;
  });

  els.statusStats.textContent = `✔️ ${nodeStatuses.mastered} · 🟡 ${nodeStatuses.partial} · ❌ ${nodeStatuses.incorrect} · ◻️ ${nodeStatuses.omitted}`;
  els.tips.textContent = tips.join('\n');
  // 渲染问题清单
  const container = document.getElementById('problemList');
  if (container) {
    const groups = [
      { key: 'incorrect', title: '不准确（Red）' },
      { key: 'partial', title: '理解不充分（Yellow）' },
      { key: 'omitted', title: '遗漏（Grey）' },
      { key: 'mastered', title: '掌握良好（Green）' },
    ];
    const html = groups.map(g => {
      const items = cy.nodes().filter(n => n.data('status') === g.key);
      if (items.length === 0) return '';
      const list = items.map(n => {
        const label = n.data('label');
        const hint = tips.find(t => t.includes(`节点「${label}」`)) || '';
        return `<div class="item status-${g.key}" data-id="${n.id()}" data-label="${label}">
          <div class="label">${label}</div>
          ${hint ? `<div class="hint">${hint.replace(`节点「${label}」：`, '')}</div>` : ''}
        </div>`;
      }).join('');
      return `<div class="group"><div class="group-title">${g.title}</div>${list}</div>`;
    }).join('');
    container.innerHTML = html || '<div class="group"><div class="group-title">暂无问题</div></div>';
    // 绑定点击定位 + 展示答案与记忆建议
    container.querySelectorAll('.item').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-id');
        const node = cy.getElementById(id);
        if (node && node.nonempty()) {
          cy.nodes().removeClass('selected');
          node.addClass('selected');
          cy.center(node);
          cy.fit(node, 50);
          const label = el.getAttribute('data-label');
          const rule = RULES.nodes[label] || {};
          const answer = rule.answer || '（暂未配置答案示例）';
          const memo = (rule.memo || []).map(m => `- ${m}`).join('\n') || '（暂未配置记忆建议）';
          els.tips.textContent = `节点：${label}\n\n答案示例：\n${answer}\n\n记忆建议：\n${memo}`;
        }
      });
    });
  }
  cy.style().update();
}

function updateMetrics() {
  const text = els.transcript.value;
  const words = text.trim().split(/\s+/).filter(Boolean);
  const durationMin = (Date.now() - (state.startTime || Date.now())) / 60000;
  const wpm = durationMin > 0 ? Math.round(words.length / durationMin) : '-';
  els.wpm.textContent = wpm;

  const fillers = (text.match(/(嗯|啊|这个|然后|就是|那个)/g) || []).length;
  const tokens = text.length;
  const ratio = tokens > 0 ? (fillers * 2 / tokens) : 0; // 简化估算
  els.fillerRatio.textContent = `${(ratio*100).toFixed(1)}%`;
}

function bindUI() {
  els.subjectSelect.addEventListener('change', (e) => {
    state.subject = e.target.value;
  });
  // 当选择了文件时，自动切换到“我的笔记/PDF”模式，防止忘记切换导致不生成图谱
  els.fileInput.addEventListener('change', () => { state.subject = 'custom'; });
  els.loadGraphBtn.addEventListener('click', async () => {
    if (state.subject === 'politics') loadSamplePoliticsGraph();
    else {
      const file = els.fileInput.files?.[0];
      if (!file) { alert('请选择你的笔记或PDF（本原型支持 .pdf/.txt/.md）'); return; }
      const ext = file.name.split('.').pop().toLowerCase();
      if (ext === 'pdf') {
        // 解析整本PDF的文本层（逐页合并），若无文本层则给出明确提示
        try {
          const buf = await file.arrayBuffer();
          const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
          let allText = '';
          for (let p = 1; p <= pdf.numPages; p++) {
            const page = await pdf.getPage(p);
            const content = await page.getTextContent();
            allText += content.items.map(i => i.str).join('\n') + '\n';
          }
          const cleaned = allText.trim();
          if (!cleaned) throw new Error('PDF无可解析文本层，可能是扫描件或图片格式');
          const fakeFile = new File([cleaned], file.name.replace(/\.pdf$/, '.txt'), { type: 'text/plain' });
          await buildGraphFromFile(fakeFile);
          els.tips.textContent = `已从PDF解析文本并生成图谱，共 ${state.graphData.nodes.length} 个节点。`;
        } catch (err) {
          console.warn('PDF解析失败，建议转为txt/md后上传。', err);
          alert('PDF解析失败，建议转为txt或md上传以生成图谱。');
          els.tips.textContent = `生成图谱失败：${(err && err.message) ? err.message : err}`;
        }
      } else if (ext === 'txt' || ext === 'md') {
        await buildGraphFromFile(file);
        els.tips.textContent = `已从文本生成图谱，共 ${state.graphData.nodes.length} 个节点。`;
      } else {
        alert('当前仅支持 .pdf/.txt/.md 文件，请转换后再试。');
        els.tips.textContent = '未生成图谱：不支持的文件类型，请使用 .pdf/.txt/.md。';
      }
    }
  });

  els.startReciteBtn.addEventListener('click', () => { startRecite(); });
  els.stopReciteBtn.addEventListener('click', () => { stopRecite(); });
  els.evaluateBtn.addEventListener('click', () => { evaluateRecitation(); });
  // AI复述生成并评估
  if (els.aiReciteBtn) {
    els.aiReciteBtn.addEventListener('click', () => { aiRecite(); evaluateRecitation(); });
  }
  if (document.getElementById('micBtn')) {
    const micBtn = document.getElementById('micBtn');
    micBtn.addEventListener('click', () => {
      if (!state.asrSupported) {
        alert('当前浏览器不支持语音识别，请使用Chrome/Edge或改用手动输入');
        return;
      }
      // 点击即开始/停止，首次会触发权限申请
      if (!state.reciting) {
        startRecite();
        micBtn.textContent = '⏹️';
        micBtn.title = '停止语音输入';
      } else {
        stopRecite();
        micBtn.textContent = '🎙️';
        micBtn.title = '点击申请麦克风权限并开始语音输入';
      }
    });
  }

  // 选中节点显示详情
  cy.on('tap', 'node', (evt) => {
    cy.nodes().removeClass('selected');
    const n = evt.target; n.addClass('selected');
    els.tips.textContent = `节点详情：\n${n.data('label')}\n\n交互建议：\n- 点击相关节点继续探索\n- 在复述中尝试解释其与上/下位概念的关系`;
  });
}

function main() {
  initCytoscape();
  initASR();
  loadSamplePoliticsGraph();
  bindUI();
}

window.addEventListener('DOMContentLoaded', main);

function aiRecite() {
  // 基于当前图谱与规则生成一版示例复述（包含掌握/部分/遗漏的混合状态）
  const parts = [];
  const pickAns = label => (RULES.nodes[label]?.answer) || label;
  // 掌握：马克思主义哲学 + 唯物论
  parts.push(pickAns('马克思主义哲学'));
  parts.push(pickAns('唯物论'));
  // 掌握：辩证法（包含关键词）
  parts.push('辩证法强调矛盾与变化。');
  // 部分：实践与认识（仅提实践，不提认识）
  parts.push('实践是来源和检验标准，但我这段未展开。');
  // 部分：量变与质变（仅提质变，不提量变）
  parts.push('质变体现为飞跃，而前期主要是量的积累。');
  // 遗漏：不加入矛盾分析法
  const text = parts.join('\n');
  els.transcript.value = text;
  updateMetrics();
}