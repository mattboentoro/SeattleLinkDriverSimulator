import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

test('only production advertises the public home page, even when a preview reuses its output', async t => {
  await mkdir('dist',{recursive:true});
  const output = await mkdtemp(join('dist','site-test-'));
  t.after(() => rm(output,{recursive:true,force:true}));
  const site = name => join(output,'site',name);
  const read = name => readFile(site(name),'utf8');
  const origin = 'https://simulator.example';
  const verificationFile = 'googlec02203834a8b2794.html';
  const analytics = /G-9FF5NKDBSK|googletagmanager\.com/;
  const build = (context,override='') => promisify(execFile)(process.execPath,['build.mjs',output],{
    env: { ...process.env, URL:origin, CONTEXT:context, PUBLIC_SITE_URL:override }
  });
  await build('production');
  const index = await read('index.html');
  assert.ok(Buffer.byteLength(index)<2_000_000);
  assert.doesNotMatch(index,/noindex|<canvas id="scene"|WebGLRenderer|data:image\/webp;base64/);
  assert.ok(index.includes(`rel="canonical" href="${origin}/"`));
  assert.ok(index.includes('<main id="home">'));
  assert.ok(index.includes('data-line="1"') && index.includes('data-line="2"'));
  assert.ok(index.includes('Start Main Game') && index.includes('Start Practice Mode'));
  assert.ok(index.includes('<dialog id="setup"') && index.includes('id="map-filters"'));
  assert.equal(index.match(/googletagmanager\.com\/gtag\/js\?id=G-9FF5NKDBSK/g)?.length,1);
  assert.equal(index.match(/gtag\('config', 'G-9FF5NKDBSK'\)/g)?.length,1);
  assert.doesNotMatch(index,/googletagmanager\.com\/gtm\.js|GTM-TTXKFJBC/);
  const data = JSON.parse(index.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(data['@type'],'VideoGame');
  assert.equal(data.url,`${origin}/`);
  assert.equal(data.potentialAction.target,`${origin}/`);
  assert.ok(index.includes(`property="og:image" content="${data.image}"`));
  assert.equal(data.image,`${origin}/link-driver-poster.png`);
  assert.ok((await stat(site('link-driver-poster.png'))).size>0);
  assert.ok((await read('robots.txt')).includes(`Sitemap: ${origin}/sitemap.xml`));
  assert.ok((await read('sitemap.xml')).includes(`<loc>${data.url}</loc>`));
  assert.equal(await read(verificationFile),`google-site-verification: ${verificationFile}`);
  const game = await read('Link-Driver.html');
  assert.ok(game.includes('<meta name="robots" content="noindex">'));
  assert.ok(game.includes('<canvas id="scene"') && game.includes('data:image/webp;base64'));
  assert.doesNotMatch(game,analytics);
  assert.doesNotMatch(await readFile(join(output,'Link-Driver.html'),'utf8'),analytics);

  await build('deploy-preview',origin);
  const preview = await read('index.html');
  assert.match(preview,/name="robots" content="noindex"/);
  assert.doesNotMatch(preview,/simulator\.example|rel="canonical"/);
  assert.doesNotMatch(preview,analytics);
  assert.doesNotMatch(await read('robots.txt'),/Sitemap:/);
  await assert.rejects(stat(site('sitemap.xml')),{code:'ENOENT'});
  await assert.rejects(stat(site(verificationFile)),{code:'ENOENT'});
});
