import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const output = process.argv[2] ?? 'dist';
const read = file => readFile(file, 'utf8');
const base64 = async file => (await readFile(file)).toString('base64');
const [html, css, code, logo, ui, display, highway, highwayLicense, licenses] = await Promise.all([
  read('src/index.html'), read('src/style.css'),
  build({ entryPoints: ['src/app.js'], bundle: true, minify: true, write: false,
    loader: { '.svg': 'dataurl', '.webp': 'dataurl', '.hdr': 'dataurl' },
    format: 'iife', target: 'es2020', legalComments: 'none' }),
  read('artwork/seattle-link-simulator.svg'),
  base64('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
  base64('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2'),
  base64('src/RG2014EM.ttf'), read('src/Roadgeek-LICENSE.txt'),
  Promise.all(['three', '@fontsource-variable/inter', '@fontsource/barlow-condensed'].map(
    async name => `${name}\n${await read(`node_modules/${name}/LICENSE`)}`
  ))
]);
licenses.push(`Roadgeek 2014 Series EM (Highway Gothic)\n${highwayLicense}`);
// Center the full rail-to-rail silhouette in a square without changing the splash artwork.
const icon = logo.replace('viewBox="0 0 1080 1080"', 'viewBox="115 -2.5 840 840"')
  .replace('fill="url(#night)"', 'fill="none"')
  .replace(/<g id="(?:destination|wordmark)".*?<\/g>/gs, '')
  .replace(/<desc .*?<\/desc>/s, '<desc id="desc">Link train, Space Needle and Mount Rainier</desc>');
const page = html.replace('ICON_DATA', Buffer.from(icon).toString('base64'))
  .replace('LOGO_DATA', Buffer.from(logo).toString('base64'))
  .replace('<!-- style -->', () =>
    `<style>${css.replace('INTER_DATA', ui).replace('BARLOW_DATA', display).replace('HIGHWAY_DATA', highway)}</style>`)
  .replace('<!-- bundle -->', () => `<script>${code.outputFiles[0].text}</script>`)
  .replace('<!-- licenses -->', () => `<!--\n${licenses.join('\n\n').replaceAll('-->', '-- >')}\n-->`);
const site = join(output, 'site');
await mkdir(site, { recursive: true });
await Promise.all([
  writeFile(join(output, 'Link-Driver.html'), page),
  writeFile(join(site, 'index.html'), page)
]);
console.log(`Built Link-Driver.html and site/index.html (${Math.round(Buffer.byteLength(page) / 1024)} KiB each)`);
