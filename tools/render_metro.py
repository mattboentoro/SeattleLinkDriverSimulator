"""Optional: build the offline Seattle texture from 2023 public-domain USDA NAIP.

Requires numpy, pillow and rasterio. Only read the needed GeoTIFF overviews.
"""
import json
from pathlib import Path
from urllib.request import urlopen

import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import Resampling
from rasterio.warp import reproject, transform_bounds
from rasterio.windows import from_bounds


SRC = Path(__file__).resolve().parents[1] / 'src'
SEARCH = ('https://planetarycomputer.microsoft.com/api/stac/v1/search?collections=naip'
          '&bbox=-122.38,47.28,-122.06,47.85&datetime=2023-01-01/2023-12-31&limit=120')


def mosaic(tiles, west, north, width, height, meters):
    # Inverse of geography.project; pixel edges are in east/south meters.
    affine = rasterio.Affine(meters / 75140, 0, west / 75140 - 122.32,
                            0, -meters / 111200, 47.6 - north / 111200)
    bounds = rasterio.transform.array_bounds(height, width, affine)
    left, bottom, right, top = transform_bounds(4326, 26910, *bounds)
    rgb = np.zeros((3, height, width), dtype=np.uint8)
    for tile in tiles:
        props = tile['properties']
        if rasterio.coords.disjoint_bounds((left, bottom, right, top), props['proj:bbox']):
            continue
        with rasterio.open(tile['assets']['image']['href']) as src:
            if src.crs.to_epsg() != 26910 or props['naip:state'] != 'wa':
                raise ValueError(f"Unexpected source {tile['id']}")
            box = src.bounds
            area = from_bounds(max(left, box.left), max(bottom, box.bottom),
                               min(right, box.right), min(top, box.top), src.transform)
            w = max(1, round(area.width * src.res[0] / meters))
            h = max(1, round(area.height * src.res[1] / meters))
            sample = src.read((1, 2, 3), window=area, out_shape=(3, h, w), resampling=Resampling.bilinear)
            transform = src.window_transform(area) * rasterio.Affine.scale(area.width / w, area.height / h)
            reproject(sample, rgb, src_transform=transform, src_crs=src.crs, src_nodata=0,
                      dst_transform=affine, dst_crs=4326, init_dest_nodata=False, resampling=Resampling.bilinear)
    if np.any(~rgb.any(axis=0)):
        raise ValueError(f'Incomplete photographic coverage at {west}, {north}')
    return Image.fromarray(rgb.transpose(1, 2, 0))


if __name__ == '__main__':
    regions = json.loads((SRC / 'metro-atlas.json').read_text())
    atlas = Image.new('RGB', (max(p['x'] + p['width'] for p in regions.values()),
                              max(p['y'] + p['height'] for p in regions.values())))
    with urlopen(SEARCH, timeout=45) as response:
        sources = sorted(json.load(response)['features'], key=lambda item: item['id'])
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='45', GDAL_HTTP_MAX_RETRY='2'):
        for name, region in regions.items():
            print(f'Rendering {name}', flush=True)
            xy = region.pop('x'), region.pop('y')
            atlas.paste(mosaic(sources, **region), xy)
    atlas.save(SRC / 'seattle-metro.webp', quality=83, method=6)
