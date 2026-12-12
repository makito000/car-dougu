# car-dougu の作業ルール

- 公開ページは `index.html`。直接編集せず、`dev/template.html` と `dev/core.js` を直してから `python3 dev/build.py` で生成する。
- テスト：`node dev/test.js` と `node dev/e2etest.js` が両方通ること。新しい計算ロジックには、公開資料の値と照合するテストを足す。
- main に直接 push しない。作業ブランチを切ってプルリクエストを出し、オーナーが反映する。
- 規格書（ISO・AUTOSAR・MISRA）の本文は転載しない。自分の言葉での説明と計算機能だけにする。
- 画面は日本語。入力データを外部に送らない（すべてブラウザ内で計算）。
- ページを変えたら `<meta name="claude:search">` の説明も内容に合わせて直す。
- 次にやることは `dev/BACKLOG.md` の上から。終えた項目には [x] を付ける。
- 新しいページを足したら sitemap.xml にも追加する。
