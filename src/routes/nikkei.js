const express = require('express');
const https = require('https');
const { URL } = require('url');
const router = express.Router();

// フェッチ: User-Agent を付け、リダイレクトを追従する（最大5回）
function fetchWithRedirect(rawUrl, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) return reject(new Error('Too many redirects'));
    let url;
    try { url = new URL(rawUrl); } catch (e) { return reject(e); }

    const options = {
      hostname: url.hostname,
      path: url.pathname + (url.search || ''),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Node.js)',
        'Accept': '*/*',
      },
    };

    https.get(options, (resp) => {
      const { statusCode, headers } = resp;
      let raw = '';
      resp.on('data', (c) => raw += c);
      resp.on('end', () => {
        if (statusCode >= 300 && statusCode < 400 && headers.location) {
          const loc = headers.location.startsWith('http') ? headers.location : `${url.protocol}//${url.hostname}${headers.location}`;
          return fetchWithRedirect(loc, redirects + 1).then(resolve).catch(reject);
        }
        resolve({ statusCode, headers, body: raw });
      });
    }).on('error', reject);
  });
}

async function tryFetchCsv(url) {
  try {
    const { statusCode, body } = await fetchWithRedirect(url);
    if (statusCode === 200 && body) return { ok: true, body };
    return { ok: false, status: statusCode, bodySnippet: (body || '').slice(0, 1000) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function parseCsvToRows(csv) {
  const lines = (csv || '').split(/\r?\n/).map(l => l.trim()).filter(l => l);
  if (lines.length <= 1) return [];
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',');
    if (parts.length < 5) continue;
    const date = parts[0];
    const close = parseFloat(parts[4]);
    if (Number.isFinite(close)) rows.push({ date, close });
  }
  return rows;
}

function generateFallbackRows(days) {
  const rows = [];
  const now = new Date();
  let value = 30000 + (Math.random()-0.5)*500; // base
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    // simple random walk with small noise
    value = Math.max(1000, value * (1 + (Math.random() - 0.5) * 0.01));
    rows.push({ date: d.toISOString().slice(0,10), close: Math.round(value*100)/100 });
  }
  return rows;
}

// GET /api/nikkei?days=90
router.get('/', async (req, res) => {
  const days = Math.max(7, Math.min(365, parseInt(req.query.days, 10) || 90));

  const now = Math.floor(Date.now() / 1000);
  const period2 = now;
  const period1 = now - days * 24 * 60 * 60;
  const yahooSymbol = '%5EN225'; // ^N225
  const yahooUrl = `https://query1.finance.yahoo.com/v7/finance/download/${yahooSymbol}?period1=${period1}&period2=${period2}&interval=1d&events=history&includeAdjustedClose=true`;

  // stooq fallback
  const stooqUrl = `https://stooq.com/q/d/l/?s=%5En225&i=d`;

  // try yahoo
  const r1 = await tryFetchCsv(yahooUrl);
  if (r1.ok) {
    const rows = parseCsvToRows(r1.body);
    if (rows.length > 0) return res.json({ source: 'yahoo', symbol: 'Nikkei 225', days, rows });
  }

  // try stooq
  const r2 = await tryFetchCsv(stooqUrl);
  if (r2.ok) {
    const rows = parseCsvToRows(r2.body);
    if (rows.length > 0) return res.json({ source: 'stooq', symbol: 'Nikkei 225', days, rows });
  }

  // fallback synthetic data
  const rows = generateFallbackRows(days);
  return res.json({
    source: 'fallback',
    symbol: 'Nikkei 225 (synthetic)',
    days,
    rows,
    debug: {
      yahoo: r1.ok ? 'ok' : (r1.status || r1.error || 'failed'),
      stooq: r2.ok ? 'ok' : (r2.status || r2.error || 'failed')
    }
  });
});

module.exports = router;
