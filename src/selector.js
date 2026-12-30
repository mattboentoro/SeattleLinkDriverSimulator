import { initializeMenu } from './app.js';

// The overview only needs the route vectors. Fetch the large street survey
// and aerial sheet on zoom, including when opening the static site locally.
initializeMenu(async () => {
  const aerial = new Image();
  aerial.src = 'seattle-metro.webp';
  const blocks = new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = 'station-blocks.js';
    script.onload = () => {
      if (window.stationBlocks?.tiles) resolve(window.stationBlocks);
      else reject(new Error('Invalid station block data'));
    };
    script.onerror = () => reject(new Error('Station blocks unavailable'));
    document.head.append(script);
  });
  const [stationBlocks] = await Promise.all([blocks,aerial.decode()]);
  return { aerial, stationBlocks };
});
