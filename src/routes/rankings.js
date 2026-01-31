const express = require('express');
const router = express.Router();
const stocks = require('../data/sampleStocks.json');

// 追加: ブラウザから直接 fetch できるように簡易 CORS ヘッダ
router.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  next();
});

// ヘルパー: 日付文字列 -> Date (UTC)
function toDate(d) {
  return new Date(d + 'T00:00:00Z');
}

// weeks: 1..9
router.get('/', (req, res) => {
  const weeks = parseInt(req.query.weeks, 10);
  if (isNaN(weeks) || weeks < 1 || weeks > 9) {
    return res.status(400).json({ error: 'weeks query must be integer 1..9' });
  }

  // 最新日を全データから取得
  const allDates = stocks.map(s => toDate(s.date));
  const latestDate = new Date(Math.max(...allDates));

  // 目標日: latestDate - weeks*7 days
  const msPerDay = 24 * 60 * 60 * 1000;
  const targetTime = latestDate.getTime() - weeks * 7 * msPerDay;
  const targetDate = new Date(targetTime);

  // セクター毎に最新価格とターゲットに最も近い過去価格を取得（過去のみでなく最も近い日付を採用）
  const sectors = {};
  for (const row of stocks) {
    const sector = row.sector;
    const d = toDate(row.date);
    if (!sectors[sector]) sectors[sector] = { latest: null, past: null };

    // 最新価格更新
    if (!sectors[sector].latest || d.getTime() > toDate(sectors[sector].latest.date).getTime()) {
      sectors[sector].latest = { date: row.date, price: row.price };
    }

    // past: targetDate に最も近い日付（未来も含めて絶対差が最小のものを採用）
    const curPast = sectors[sector].past;
    const curDiff = curPast ? Math.abs(toDate(curPast.date).getTime() - targetDate.getTime()) : null;
    const thisDiff = Math.abs(d.getTime() - targetDate.getTime());
    if (!curPast || thisDiff < curDiff || (thisDiff === curDiff && d.getTime() < toDate(curPast.date).getTime())) {
      sectors[sector].past = { date: row.date, price: row.price };
    }
  }

  // 上昇率計算（changePercent を数値で小数点2桁に整形して返す）
  const result = Object.entries(sectors).map(([sector, v]) => {
    const latest = v.latest;
    const past = v.past;
    const change = (latest && past && past.price > 0)
      ? ((latest.price - past.price) / past.price) * 100
      : null;
    return {
      sector,
      latestDate: latest ? latest.date : null,
      pastDate: past ? past.date : null,
      changePercent: change === null ? null : Number(change.toFixed(2)) // 例: 25 or 5.26
    };
  });

  // 変化率が null を最後にして降順ソート（数値比較のため parseFloat を利用）
  result.sort((a, b) => {
    if (a.changePercent === null && b.changePercent === null) return 0;
    if (a.changePercent === null) return 1;
    if (b.changePercent === null) return -1;
    return parseFloat(b.changePercent) - parseFloat(a.changePercent);
  });

  res.json({ weeks, targetDate: targetDate.toISOString().slice(0,10), rankings: result });
});

module.exports = router;
