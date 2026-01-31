const apiBase = (location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? `${location.protocol}//${location.hostname}:3000` : '';
const $weeks = document.getElementById('weeks');
const $refresh = document.getElementById('refresh');
const $list = document.getElementById('list');
const $meta = document.getElementById('meta');
const $loading = document.getElementById('loading');

async function load() {
  const weeks = $weeks.value;
  $loading.hidden = false;
  $list.innerHTML = '';
  $meta.textContent = '';
  try {
    const res = await fetch(`${apiBase}/api/rankings?weeks=${weeks}`);
    if (!res.ok) throw new Error('API error');
    const data = await res.json();
    $meta.textContent = `対象日: ${data.targetDate} / weeks=${data.weeks}`;
    renderList(data.rankings);
  } catch (e) {
    $meta.textContent = 'エラー: ' + (e.message || e);
  } finally {
    $loading.hidden = true;
  }
}

function renderList(items) {
  if (!items || items.length === 0) {
    $list.innerHTML = '<div class="card">データがありません</div>';
    return;
  }
  $list.innerHTML = items.map((it, idx) => {
    const change = it.changePercent === null ? '--' : Number(it.changePercent).toFixed(2);
    const cls = (it.changePercent !== null && it.changePercent < 0) ? 'change negative' : 'change';
    return `
      <div class="card">
        <div class="sector">${idx+1}. ${it.sector}</div>
        <div class="dates">最新: ${it.latestDate || '-'} / 比較: ${it.pastDate || '-'}</div>
        <div class="${cls}">${change === '--' ? change : change + '%'}</div>
      </div>`;
  }).join('');
}

$refresh.addEventListener('click', load);
window.addEventListener('load', load);

// 追加: 日経チャート用要素取得
const $nikkeiDays = document.getElementById('nikkeiDays');
const $nikkeiRefresh = document.getElementById('nikkeiRefresh');
const $nikkeiChart = document.getElementById('nikkeiChart');
const $nikkeiMeta = document.getElementById('nikkeiMeta');

async function loadNikkei() {
  const days = $nikkeiDays.value;
  $nikkeiMeta.textContent = '読み込み中…';
  try {
    const res = await fetch(`/api/nikkei?days=${days}`);
    if (!res.ok) throw new Error('API error');
    const data = await res.json();
    $nikkeiMeta.textContent = `${data.symbol} / ${data.rows.length} 日分`;
    renderNikkeiSVG(data.rows);
  } catch (e) {
    $nikkeiMeta.textContent = 'エラー: ' + (e.message || e);
    $nikkeiChart.innerHTML = '';
  }
}

function renderNikkeiSVG(rows) {
  if (!rows || rows.length === 0) {
    $nikkeiChart.innerHTML = '<div class="card">データなし</div>';
    return;
  }
  const w = $nikkeiChart.clientWidth || 800;
  const h = 260;
  const pad = { l: 40, r: 12, t: 12, b: 30 };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;

  const closes = rows.map(r => r.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);

  const xStep = innerW / Math.max(1, rows.length - 1);
  const scaleY = v => {
    if (max === min) return pad.t + innerH / 2;
    return pad.t + (1 - (v - min) / (max - min)) * innerH;
  };

  // build path
  const points = rows.map((r, i) => {
    const x = pad.l + i * xStep;
    const y = scaleY(r.close);
    return { x, y, date: r.date, close: r.close };
  });

  const path = points.map((p, i) => `${i===0?'M':'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');

  // svg content
  const svg = `
    <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g1" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#06b6d4" stop-opacity="0.18"/>
          <stop offset="1" stop-color="#06b6d4" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${w}" height="${h}" fill="transparent"></rect>

      <!-- area under line -->
      <path d="${path} L ${pad.l + innerW} ${pad.t + innerH} L ${pad.l} ${pad.t + innerH} Z" fill="url(#g1)" stroke="none" />

      <!-- line -->
      <path d="${path}" fill="none" stroke="#06b6d4" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />

      <!-- y labels -->
      <g fill="#94a3b8" font-size="11" font-family="sans-serif">
        <text x="8" y="${scaleY(max)}" dy="4">${max.toFixed(0)}</text>
        <text x="8" y="${scaleY((max+min)/2)}" dy="4">${((max+min)/2).toFixed(0)}</text>
        <text x="8" y="${scaleY(min)}" dy="4">${min.toFixed(0)}</text>
      </g>

      <!-- x ticks (start, mid, end) -->
      <g fill="#94a3b8" font-size="11" font-family="sans-serif">
        <text x="${pad.l}" y="${h - 8}" text-anchor="start">${points[0].date}</text>
        <text x="${(pad.l + pad.l + innerW)/2}" y="${h - 8}" text-anchor="middle">${points[Math.floor(points.length/2)].date}</text>
        <text x="${pad.l + innerW}" y="${h - 8}" text-anchor="end">${points[points.length-1].date}</text>
      </g>
    </svg>
  `;
  $nikkeiChart.innerHTML = svg;
}

// wire up
$nikkeiRefresh.addEventListener('click', loadNikkei);

// 初期ロードに追加
window.addEventListener('load', () => {
  loadNikkei();
});
