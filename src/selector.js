import { initialize } from './app.js';

// Classic scripts also work when the static site is opened from disk.
function loadScript(file) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = file;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Could not load ${file}.`));
    document.head.append(script);
  });
}

async function loadGame() {
  await loadScript('Link-Driver.js');
  return window.LinkDriver.loadGame();
}

// The overview only needs the route vectors. Fetch the large street survey
// and aerial sheet on zoom.
async function loadDetails() {
  const aerial = new Image();
  aerial.src = 'seattle-metro.webp';
  await Promise.all([loadScript('station-blocks.js'), aerial.decode()]);
  if (!window.stationBlocks?.tiles) throw new Error('Invalid station block data');
  return { aerial, stationBlocks: window.stationBlocks };
}

function trackLaunch(line, training) {
  try {
    window.gtag?.('event', 'play_click', { route_id: String(line), game_mode: training ? 'practice' : 'main' });
  } catch (error) {
    console.warn('Could not queue play_click:', error);
  }
}

initialize(loadGame, { loadDetails, trackLaunch });
