# Build index.html from dev/template.html + dev/core.js.  Run: python3 dev/build.py
import pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
t = (root / 'dev/template.html').read_text(encoding='utf-8')
c = (root / 'dev/core.js').read_text(encoding='utf-8').replace("if (typeof module !== 'undefined') module.exports = Core;", "")
out = t.replace('/*CORE*/', c)
out = out.replace('入力内容がサーバーに送られることはありません。</p>', '入力内容がサーバーに送られることはありません。 <a href="privacy.html" style="color:inherit">プライバシーポリシー・免責事項</a></p>')
(root / 'index.html').write_text(out, encoding='utf-8')
print('built index.html')
