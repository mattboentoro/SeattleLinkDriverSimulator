import { build } from 'esbuild';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { basemap, landmarks } from './src/geography.js';

const output = process.argv[2] ?? 'dist';
const { CONTEXT, PUBLIC_SITE_URL, URL: netlifyUrl } = process.env;
// Netlify also supplies the production URL to branch and preview builds.
const address = CONTEXT === 'production' ? PUBLIC_SITE_URL || netlifyUrl : !CONTEXT && PUBLIC_SITE_URL;
if (CONTEXT === 'production' && !address) throw new Error('Production requires URL or PUBLIC_SITE_URL.');
const home = address ? new URL(address) : null;
if (home && (!['http:', 'https:'].includes(home.protocol) || home.href !== `${home.origin}/`))
  throw new Error('The public site URL must be an HTTP(S) origin without a path, credentials, query or fragment.');

const read = file => readFile(file, 'utf8');
const base64 = async file => (await readFile(file)).toString('base64');
const bundle = async (entry, globalName) => {
  const result = await build({ entryPoints: [entry], bundle: true, minify: true, write: false,
    loader: { '.svg': 'dataurl', '.webp': 'dataurl', '.hdr': 'dataurl', '.woff2': 'dataurl', '.mp3': 'binary' },
    format: 'iife', globalName, target: 'es2020', legalComments: 'none' });
  return result.outputFiles[0].text;
};
const [html, css, code, selector, engine, blocks, logo, ui, display, heading, highway, highwayLicense, licenses] = await Promise.all([
  read('src/index.html'), read('src/style.css'), bundle('src/standalone.js'), bundle('src/selector.js'), bundle('src/game.js','LinkDriver'),
  read('src/station-blocks.json'),
  read('artwork/seattle-link-simulator.svg'),
  base64('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
  base64('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2'),
  base64('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2'),
  base64('src/RG2014EM.ttf'), read('src/Roadgeek-LICENSE.txt'),
  Promise.all(['three', '@fontsource-variable/inter', '@fontsource-variable/noto-sans', '@fontsource/barlow-condensed'].map(
    async name => `${name}\n${await read(`node_modules/${name}/LICENSE`)}`
  ))
]);
licenses.push(`Roadgeek 2014 Series EM (Highway Gothic)\n${highwayLicense}`);
// Center the full rail-to-rail silhouette in a square without changing the splash artwork.
const icon = logo.replace('viewBox="0 0 1080 1080"', 'viewBox="115 -2.5 840 840"')
  .replace('fill="url(#night)"', 'fill="none"')
  .replace(/<g id="(?:destination|wordmark)".*?<\/g>/gs, '')
  .replace(/<desc .*?<\/desc>/s, '<desc id="desc">Link train, Space Needle and Mount Rainier</desc>');
const favicon = 'favicon.png', poster = 'link-driver-poster.png';
const game = {
  '@context': 'https://schema.org', '@type': 'VideoGame', name: 'Seattle Link Simulator',
  description: 'Drive Seattle Link light rail in a free 3D train simulator. Play the 1 and 2 Lines from Lynnwood to Federal Way or Redmond in your browser.',
  genre: 'Simulation', gamePlatform: 'Web browser', playMode: 'https://schema.org/SinglePlayer',
  browserRequirements: 'WebGL 2', inLanguage: 'en-US', isAccessibleForFree: true
};
if (home) {
  game.url = home.href;
  game.image = new URL(poster,home).href;
  game.potentialAction = { '@type': 'PlayAction', target: home.href };
}
const links = home ? `<link rel="canonical" href="${game.url}">
  <meta property="og:url" content="${game.url}">
  <meta property="og:image" content="${game.image}">
  <meta property="og:image:width" content="1080">
  <meta property="og:image:height" content="1350">
  <meta property="og:image:alt" content="A Link train with Mount Rainier and the Seattle skyline">
  <meta name="twitter:image" content="${game.image}">` : '<meta name="robots" content="noindex">';
const metadata = `<meta property="og:type" content="website">
  <meta property="og:title" content="Seattle Link Simulator · Free 3D Light Rail Game">
  <meta property="og:description" content="${game.description}">
  <meta name="twitter:card" content="summary_large_image">
  ${links}
  <script type="application/ld+json">${JSON.stringify(game)}</script>`;
const measurementId = 'G-9FF5NKDBSK';
const analytics = CONTEXT === 'production' ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${measurementId}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', '${measurementId}');
  </script>` : '';
const template = html.replace('LOGO_DATA', Buffer.from(logo).toString('base64'))
  .replace('GAME_DESCRIPTION',game.description)
  .replace('<!-- style -->', () =>
    `<style>${css.replace('INTER_DATA',ui).replace('BARLOW_DATA',display).replace('HEADING_DATA',heading).replace('HIGHWAY_DATA',highway)}</style>`)
  .replace('<!-- licenses -->', () => `<!--\n${licenses.join('\n\n').replaceAll('-->', '-- >')}\n-->`);
const page = template.replace('<!-- analytics -->', '')
  .replace('<!-- favicon -->', `<link rel="icon" type="image/svg+xml" sizes="any" href="data:image/svg+xml;base64,${Buffer.from(icon).toString('base64')}">`)
  .replace('<!-- scene -->','<canvas id="scene" aria-label="3D light rail simulation"></canvas>')
  .replace('id="loading" role="status" hidden','id="loading" role="status"')
  .replace('id="home"','id="home" hidden')
  .replace('<!-- bundle -->', () => `<script>${code}</script>`);
const index = template.replace('<!-- analytics -->', () => analytics)
  .replace('<!-- metadata -->', () => metadata)
  .replace('<!-- favicon -->', `<link rel="icon" type="image/png" sizes="192x192" href="${favicon}">`)
  .replace('<!-- scene -->','<div id="scene" class="preview" role="img" aria-label="Link train on the Seattle waterfront"></div>')
  .replace('id="download-data"', 'id="download-data" href="Link-Driver-map.json"')
  .replace('<!-- bundle -->', () => `<script>${selector}</script>`);
const site = join(output, 'site');
const sitemap = join(site, 'sitemap.xml');
const verificationFile = 'googlec02203834a8b2794.html';
const verification = join(site, verificationFile);
await mkdir(site, { recursive: true });
await Promise.all([
  writeFile(join(output, 'Link-Driver.html'), page.replace('<!-- metadata -->','')),
  writeFile(join(site, 'Link-Driver.html'), page.replace('<!-- metadata -->','<meta name="robots" content="noindex">')),
  writeFile(join(site, 'Link-Driver.js'), engine),
  writeFile(join(site, 'index.html'), index),
  writeFile(join(site, 'Link-Driver-map.json'), JSON.stringify({...basemap,stationBlocks:JSON.parse(blocks),landmarks})),
  writeFile(join(site, 'station-blocks.js'),`window.stationBlocks=${blocks};`),
  copyFile('src/seattle-metro.webp',join(site,'seattle-metro.webp')),
  ...[favicon,'favicon.ico',poster,'menu-wide.webp','menu-tablet.webp','menu-phone.webp'].map(file => copyFile(`artwork/${file}`,join(site,file))),
  home ? copyFile(join('src',verificationFile),verification) : rm(verification,{force:true}),
  writeFile(join(site, 'robots.txt'), `User-agent: *\nAllow: /\n${home ? `Sitemap: ${home}sitemap.xml\n` : ''}`),
  home ? writeFile(sitemap, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${home}</loc></url>
</urlset>\n`) : rm(sitemap,{force:true})
]);
console.log(`Built Link-Driver.html (${Math.round(Buffer.byteLength(page)/1024)} KiB) and site (${Math.round(Buffer.byteLength(index)/1024)} KiB home page)`);
