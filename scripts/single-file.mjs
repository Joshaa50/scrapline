// Folds the build into one HTML file that can be sent to anyone and opened directly.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const dir = new URL('../dist/', import.meta.url);
const assets = readdirSync(new URL('assets/', dir));
const read = ext => readFileSync(new URL('assets/' + assets.find(f => f.endsWith(ext)), dir), 'utf8');
const js = read('.js').replaceAll('</script', '<\\/script'), css = read('.css');
let html = readFileSync(new URL('index.html', dir), 'utf8');
// One file has no icons or offline copy beside it.
html = html.replace(/<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '');
html = html.replace(/<script type="module"[^>]*><\/script>/, '').replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace('</body>', () => `<script type="module">${js}</script>\n</body>`);
writeFileSync(new URL('scrapline.html', dir), html);
console.log('dist/scrapline.html', Math.round(html.length / 1024) + ' KB');
