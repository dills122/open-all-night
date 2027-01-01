// One file with everything in it. `--serve` to look at it.
import fs from 'node:fs'; import http from 'node:http'; import { build, transform } from 'esbuild';
const FONTS = [['Caveat', 'caveat', 700], ['VT323', 'vt323', 400], ['Cormorant Garamond', 'cormorant-garamond', 500], ['Cormorant Garamond', 'cormorant-garamond', 700]];
const face = ([fam, pkg, w]) => `@font-face{font-family:"${fam}";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/${pkg}/files/${pkg}-latin-${w}-normal.woff2`).toString('base64')}) format("woff2")}`;
// the brush works beside the page, so it travels along as text
const brush = { name: 'brush', setup(b) { b.onResolve({ filter: /^painter:text$/ }, () => ({ path: 'painter', namespace: 'brush' })); b.onLoad({ filter: /.*/, namespace: 'brush' }, async () => ({ loader: 'text', contents: (await build({ entryPoints: ['src/painter.js'], bundle: true, write: false, minify: true, format: 'iife', target: 'es2022', legalComments: 'none' })).outputFiles[0].text })); } };
export async function make() {
  const js = (await build({ entryPoints: ['src/main.js'], plugins: [brush], bundle: true, write: false, minify: true, format: 'esm', target: 'es2022', legalComments: 'none' })).outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1'), css = (await transform(fs.readFileSync('src/style.css', 'utf8'), { loader: 'css', minify: true })).code, b = (f) => () => fs.readFileSync(`assets/${f}.bin`).toString('base64');
  return fs.readFileSync('src/index.html', 'utf8').replace('/*style*/', () => FONTS.map(face).join('') + css).replace('/*sound*/', b('sound')).replace('/*script*/', () => js);
}
if (process.argv[1].endsWith('build.mjs')) { fs.mkdirSync('dist', { recursive: true });
  if (process.argv.includes('--serve')) http.createServer(async (q, r) => { try { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(await make()); } catch (e) { r.end(`<pre>${e.message}`); } }).listen(5173, () => console.log('http://localhost:5173'));
  else { const h = await make(); fs.writeFileSync('dist/index.html', h); if (fs.existsSync('licenses')) fs.cpSync('licenses', 'dist/licenses', { recursive: true }); if (fs.existsSync('docs/images/cover.jpg')) fs.copyFileSync('docs/images/cover.jpg', 'dist/cover.jpg'); console.log(`dist/index.html ${(h.length / 1048576).toFixed(2)} MB`); } }
