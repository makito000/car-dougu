# 車載エンジニアの道具箱

AUTOSAR E2E・CANビット配置・ビットタイミング・CRCを、ブラウザだけで計算できるツール集です。入力データは外部に送信されません。

- `index.html` — 公開ページ（`dev/template.html` と `dev/core.js` から生成）
- `dev/` — 計算ロジックとテスト（`node dev/test.js`, `node dev/e2etest.js`）

E2Eの計算結果は、AUTOSAR FO PRS E2E Protocol (R24-11) の公式例32件と一致することを確認しています。
