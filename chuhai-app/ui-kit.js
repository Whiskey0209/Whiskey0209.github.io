/* 凯学长工作台 — UI Kit Enhancer (Lucide Icons + DaisyUI Theme Switcher + Chart.js Analytics) */

const THEMES = [
  { id: 'kai', label: '琥珀金' },
  { id: 'kai-cyan', label: '赛博青' },
  { id: 'kai-violet', label: '极光紫' },
];

const THEME_KEY = 'kai-workbench-theme';
let activeCharts = [];

export function renderIcons(root = document) {
  if (!window.lucide?.createIcons) return;
  try {
    window.lucide.createIcons({
      root,
      attrs: { 'stroke-width': 1.9, 'aria-hidden': 'true' },
    });
  } catch {
    // Icon hydration is progressive enhancement only.
  }
}

export function initThemeSwitcher() {
  const saved = (() => {
    try {
      return localStorage.getItem(THEME_KEY);
    } catch {
      return null;
    }
  })();
  let index = Math.max(0, THEMES.findIndex((t) => t.id === saved));
  const btn = document.querySelector('#theme-cycle');

  function apply() {
    const theme = THEMES[index];
    document.documentElement.setAttribute('data-theme', theme.id);
    if (btn) {
      const label = btn.querySelector('.theme-label');
      if (label) label.textContent = theme.label;
      btn.title = `切换主题配色（当前：${theme.label}）`;
    }
    try {
      localStorage.setItem(THEME_KEY, theme.id);
    } catch {}
    if (document.querySelector('#workspace[data-stage="analytics"] .kai-charts-grid')) {
      refreshChartColors();
    }
  }

  if (btn) {
    btn.addEventListener('click', () => {
      index = (index + 1) % THEMES.length;
      apply();
    });
  }
  apply();
  renderIcons(document.querySelector('header.workbench-bar') || document);
}

function destroyCharts() {
  for (const chart of activeCharts) {
    try {
      chart.destroy();
    } catch {}
  }
  activeCharts = [];
}

function getAccentHex() {
  const style = getComputedStyle(document.documentElement);
  return {
    accent: style.getPropertyValue('--kai-accent').trim() || '#f0d878',
    accent2: style.getPropertyValue('--kai-accent-2').trim() || '#6ce5ff',
  };
}

function refreshChartColors() {
  const { accent, accent2 } = getAccentHex();
  for (const chart of activeCharts) {
    if (chart.config.type === 'bar' && chart.data.datasets[0]) {
      chart.data.datasets[0].backgroundColor = accent + 'cc';
      chart.data.datasets[0].borderColor = accent;
      if (chart.data.datasets[1]) {
        chart.data.datasets[1].backgroundColor = accent2 + 'cc';
        chart.data.datasets[1].borderColor = accent2;
      }
      chart.update('none');
    }
  }
}

export function mountAnalyticsCharts(workspace, detail) {
  destroyCharts();
  if (!window.Chart || !detail?.factory?.report) return;
  const stats = workspace.querySelector('.biz-stats');
  if (!stats || workspace.querySelector('.kai-charts-grid')) return;

  const report = detail.factory.report;
  const channels = Array.isArray(report.channels) ? report.channels : [];
  const totals = report.totals || {};
  const hasChannelData = channels.some((c) => (c.views || 0) > 0 || (c.orders || 0) > 0 || (c.revenue || 0) > 0);

  const container = document.createElement('div');
  container.className = 'kai-charts-grid';
  container.innerHTML = `
    <section class="panel">
      <div class="panel-title">
        <h2><i data-lucide="bar-chart-2" class="kai-ico-md"></i> 渠道曝光与转化趋势</h2>
        <p>${hasChannelData ? `${channels.length} 个渠道已汇总` : '登记发布数据后自动绘表'}</p>
      </div>
      <div class="kai-chart-box">
        <canvas id="kai-channel-chart" aria-label="渠道曝光与转化图表"></canvas>
        ${hasChannelData ? '' : '<div class="kai-chart-empty"><i data-lucide="activity" class="kai-ico-md"></i><span>暂无已发布渠道指标</span></div>'}
      </div>
    </section>
    <section class="panel">
      <div class="panel-title">
        <h2><i data-lucide="pie-chart" class="kai-ico-md"></i> 漏斗效率概览</h2>
        <p>CTR / CVR / ROAS 实测结构</p>
      </div>
      <div class="kai-chart-box">
        <canvas id="kai-funnel-chart" aria-label="漏斗效率图表"></canvas>
      </div>
    </section>
  `;
  stats.insertAdjacentElement('afterend', container);
  renderIcons(container);

  const { accent, accent2 } = getAccentHex();
  const gridColor = 'rgba(148, 163, 184, 0.12)';
  const tickColor = '#8b9bb4';

  const chCanvas = container.querySelector('#kai-channel-chart');
  if (chCanvas) {
    const labels = hasChannelData ? channels.map((c) => c.name || '未命名') : ['TikTok', 'Instagram', 'YouTube', '独立站'];
    const viewsData = hasChannelData ? channels.map((c) => Number(c.views || 0)) : [0, 0, 0, 0];
    const clicksData = hasChannelData ? channels.map((c) => Number(c.clicks || 0)) : [0, 0, 0, 0];
    activeCharts.push(new window.Chart(chCanvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: '曝光',
            data: viewsData,
            backgroundColor: accent + 'cc',
            borderColor: accent,
            borderWidth: 1,
            borderRadius: 6,
            maxBarThickness: 34,
          },
          {
            label: '点击',
            data: clicksData,
            backgroundColor: accent2 + 'cc',
            borderColor: accent2,
            borderWidth: 1,
            borderRadius: 6,
            maxBarThickness: 34,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 450 },
        plugins: {
          legend: {
            labels: { color: '#cbd5e1', boxWidth: 10, usePointStyle: true, font: { size: 11 } },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: tickColor, font: { size: 11 } } },
          y: { grid: { color: gridColor }, ticks: { color: tickColor, font: { size: 11 } }, beginAtZero: true },
        },
      },
    }));
  }

  const funnelCanvas = container.querySelector('#kai-funnel-chart');
  if (funnelCanvas) {
    const counts = [
      detail.assets?.filter((a) => a.selected).length || 0,
      detail.jobs?.filter((j) => j.status === 'succeeded').length || 0,
      detail.publications?.length || 0,
      Number(totals.orders || 0),
    ];
    const hasAny = counts.some((v) => v > 0);
    activeCharts.push(new window.Chart(funnelCanvas, {
      type: 'doughnut',
      data: {
        labels: ['入选素材', '已完成成片', '已登记发布', '归因订单'],
        datasets: [{
          data: hasAny ? counts : [1, 1, 1, 1],
          backgroundColor: hasAny
            ? ['#38bdf8', '#f0d878', '#a78bfa', '#4ade80']
            : ['rgba(148,163,184,0.16)', 'rgba(148,163,184,0.12)', 'rgba(148,163,184,0.09)', 'rgba(148,163,184,0.06)'],
          borderColor: '#0e141f',
          borderWidth: 2,
          hoverOffset: 6,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        animation: { duration: 450 },
        plugins: {
          legend: {
            position: 'right',
            labels: { color: '#cbd5e1', boxWidth: 10, usePointStyle: true, padding: 12, font: { size: 11 } },
          },
          tooltip: {
            enabled: hasAny,
          },
        },
      },
    }));
  }
}

export function enhanceUI(workspace, state) {
  destroyCharts();
  renderIcons(document.querySelector('header.workbench-bar') || document);
  renderIcons(workspace);
  if (state?.stage === 'analytics' && state?.detail) {
    mountAnalyticsCharts(workspace, state.detail);
  }
}

// Automatically hydrate Lucide icons inside dynamically opened <dialog> modals too
const inspector = document.querySelector('#inspector');
if (inspector && typeof MutationObserver !== 'undefined') {
  new MutationObserver(() => renderIcons(inspector)).observe(inspector, { childList: true });
}
