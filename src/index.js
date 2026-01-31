const express = require('express');
const path = require('path');
const rankingsRouter = require('./routes/rankings');
const nikkeiRouter = require('./routes/nikkei'); // 追加

const app = express();

// 追加: 緩めの Content-Security-Policy ヘッダ（開発用）
app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy',
    "default-src 'self' 'unsafe-inline' data:; connect-src 'self' http://localhost:3000 ws:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline';");
  next();
});

// 追加: グローバル CORS（開発用）
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json());

// 追加: public を静的配信（index.html を http://localhost:3000/index.html で提供）
app.use(express.static(path.join(__dirname, '..', 'public')));

// API ルート
app.use('/api/rankings', rankingsRouter);
app.use('/api/nikkei', nikkeiRouter); // 追加

// SPA / 不明パスは index.html を返す（開発利便のため）
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server listening on ${PORT}`);
});