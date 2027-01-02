import { initialize, notice } from './app.js';
import { decodeAnnouncements } from './audio.js';
import { View } from './view.js';
import { highwayFont } from './road-guides.js';
import { PLATFORM_TYPEFACE } from './signs.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import platformFontUrl from '@fontsource-variable/noto-sans/files/noto-sans-latin-standard-normal.woff2';
import stationBlocks from './station-blocks.json' with { type: 'json' };
import voiceData from './announcements.mp3';
import mountainsUrl from './mountains.webp';
import aerialUrl from './seattle-metro.webp';
import skyUrl from './noon.hdr';
import detailUrl from './surface-detail.webp';
import groundUrl from './ground-cover.webp';
import canopiesUrl from './canopies.webp';
import plateUrl from './washington.webp';
import trackUrl from './track-materials.webp';
import facesUrl from './rider-faces.webp';
import postersUrl from './cabin-posters.webp';
import busUrl from './metro-bus.svg';
import carUrl from './car-trim.svg';
import linkUrl from './link-logo.svg';
import agencyUrl from './sound-transit-logo.svg';
import noseUrl from './sound-transit-vertical.svg';

async function image(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

// A canvas texture will not repaint itself when a webfont finishes loading.
async function loadFont(font) {
  const faces = await document.fonts.load(font);
  if (!faces.length) throw new Error(`Missing embedded font: ${font}.`);
}

async function loadGame() {
  const status = document.getElementById('loading-status');
  status.textContent = 'Preparing trains and scenery…';
  const [mountains, aerial, detail, ground, canopies, panorama, plates, bus, cars, link, agency, nose, track, faces, posters, announcements] = await Promise.all([
    image(mountainsUrl), image(aerialUrl), image(detailUrl), image(groundUrl), image(canopiesUrl), new HDRLoader().loadAsync(skyUrl),
    image(plateUrl), image(busUrl), image(carUrl), image(linkUrl), image(agencyUrl), image(noseUrl), image(trackUrl), image(facesUrl),
    image(postersUrl), decodeAnnouncements(voiceData)
  ]);
  if (document.readyState !== 'complete') {
    await new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
  }
  // Rotating the screen during the download can invalidate the active font faces.
  const platform = new FontFace(PLATFORM_TYPEFACE, `url(${platformFontUrl})`, {
    weight: '100 900', variationSettings: '"wdth" 68'
  });
  await Promise.all([platform.load(), loadFont(highwayFont(48)), loadFont('500 16px Inter'), loadFont('italic 800 48px Barlow')]);
  document.fonts.add(platform);
  initialize(View, { mountains, aerial, detail, ground, canopies, panorama, plates, bus, cars, track, faces, posters, stationBlocks, announcements,
    marks: { link, agency, nose } });
}

loadGame()
  .catch(error => notice(`Could not start Link Simulator. ${error.message || 'Game assets failed to load.'} Reload the page to try again.`))
  .finally(() => { document.getElementById('loading').hidden = true; });
