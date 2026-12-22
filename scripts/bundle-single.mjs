import fs from 'node:fs';
import path from 'node:path';

const assetsDir = 'dist/assets';
const files = fs.readdirSync(assetsDir);
const jsFile = files.find((f) => f.endsWith('.js'));
const cssFile = files.find((f) => f.endsWith('.css'));

const js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8').replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8').replace(/<\/style/gi, '<\\/style');

const html = `<!doctype html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Muhteşem Üçlü — Dengeli Üçlü (Balanced Ternary) Mano Temel Bilgisayar</title>
    <style>${css}</style>
  </head>
  <body class="bg-[#f8fafc] text-slate-900 antialiased selection:bg-emerald-500/20 selection:text-emerald-900">
    <div id="root"></div>
    <script type="module">${js}</script>
  </body>
</html>
`;

fs.writeFileSync('index.html', html, 'utf8');
fs.writeFileSync('muhtesem-uclu.html', html, 'utf8');
fs.writeFileSync('dist/index.html', html, 'utf8');
console.log(`OK: index.html & muhtesem-uclu.html (${Math.round(Buffer.byteLength(html) / 1024)} KB)`);
