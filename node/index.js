

import express from 'express';
import { Sequelize, DataTypes } from 'sequelize';
import pg from 'pg'; // 【追加】pgモジュールをインポート

// 【追加】timestamp without time zone (OID 1114) のパース方法を上書き
// DBの文字列（例: "2025-02-14 09:30:00"）に 'Z' を付けてUTCとして解釈させる
pg.types.setTypeParser(1114, (stringValue) => {
  return new Date(stringValue + 'Z');
});

// ---- DB 接続設定 ----
const sequelize = new Sequelize('testdb', 'postgres', 'exeo0000', {
  host: 'localhost',
  dialect: 'postgres', 
//   timezone: '+09:00',         // ① Sequelize が DB に送る時間を UTC にする
//   dialectOptions: {
    //  options: '-c timezone=UTC',            // ② DB から取得するときの変換をしない
    //  useUTC: true,            // ② DB から取得するときの変換をしない
    //  dateStrings: false,            // ② DB から取得するときの変換をしない
    //  typeCast: true,            // ② DB から取得するときの変換をしない
//   }
});

// ---- モデル定義（日付カラム各種） ----
const Sample = sequelize.define('Sample', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  date_col: {
    type: DataTypes.DATEONLY   // YYYY-MM-DD
  },
  time_col: {
    type: DataTypes.TIME       // HH:MM:SS
  },
  timestamp_no_tz: {
    type: DataTypes.DATE       // Sequelize は timestamptz を使うが実質 timestamp
  },
  timestamp_with_tz: {
    type: 'TIMESTAMPTZ'        // 明示的 timestamptz
  }
});

// ---- Express API ----
const app = express();
app.use(express.json());

// 登録 API
app.post('/api/sample', async (req, res) => {
  try {
    const data = await Sample.create(req.body);
    res.json(data);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 取得 API
app.get('/api/sample', async (req, res) => {
  const list = await Sample.findAll();
  res.json(list);
});

// ---- 起動 ----
(async () => {
  await sequelize.sync();
  console.log('DB Synced');
  app.listen(3000, () => console.log('server on http://localhost:3000'));
})();
