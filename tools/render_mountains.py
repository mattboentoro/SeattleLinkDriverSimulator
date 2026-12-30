"""Bake the Seattle skyline from public-domain USGS 3DEP elevations.

Optional: install numpy, rasterio, scipy and pillow. Run with no arguments
to read USGS tiles online, or give the directory containing the GeoTIFFs.
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image
import rasterio
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates


SOURCE = 'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation'
WIDTH = 4096


def tile(grid, resolution=1, bounds=None):
    name = f'USGS_{resolution}_{grid}.tif'
    url = f'{SOURCE}/{resolution}/TIFF/current/{grid}/{name}'
    path = Path(sys.argv[1]) / name if len(sys.argv) > 1 else url
    with rasterio.open(path) as dem:
        if dem.crs.to_epsg() != 4269:
            raise ValueError(f'Expected a NAD83 3DEP grid: {name}')
        if bounds:
            window = dem.window(*bounds).round_offsets().round_lengths()
            return dem.read(1, window=window), dem.window_transform(window)
        # The six border samples overlap the next one-degree tile.
        if dem.shape != (3612, 3612):
            raise ValueError(f'Unexpected 1 arc-second tile: {name}')
        return dem.read(1)[6:-6, 6:-6]


def smooth(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = t[..., None]
    return (1 - t) * np.asarray(a, np.float32) + t * np.asarray(b, np.float32)


def ridge(height, x, depth, step, top, rows, haze, seed, *, snowline=1560, foothills=False):
    """Project the first visible slope along each ray, not just the skyline."""
    rng = np.random.default_rng(seed)
    dx = x[0, 1] - x[0, 0]
    dy = top / rows
    # Keep the small granite ribs in the shading, not as exaggerated
    # needles on the skyline. Lift the low wooded hills out of the haze.
    trees = 1 - smooth(1070, 1510, height)
    profile = height
    if step == 30:
        profile = .4 * height + .6 * gaussian_filter1d(height, 5, axis=1)
    if foothills:
        profile = np.sqrt(np.maximum(0, profile) * 1500)
    crowns = rng.random(height.shape, dtype=np.float32)**4 * trees * 48
    projected = (profile + crowns) / (1 + .42 * (depth - 1))
    front = np.maximum.accumulate(projected, axis=0)
    if front[-1].max() > top - 6 * dy:
        raise ValueError('Summit clipped by atlas edge')
    y = (rows - .5 - np.arange(rows, dtype=np.float32)[:, None]) * dy
    first = np.column_stack([np.searchsorted(col, y[:, 0]) for col in front.T])
    alpha = smooth(-.5, .5, (front[-1] - y) / dy)
    alpha *= smooth(0, .27 * top, y) * (1 - smooth(.76, .995, abs(x / x[0, 0])))
    visible = np.minimum(first, len(depth) - 1), np.arange(WIDTH)
    del front, first, crowns, profile, projected

    # Outcrops shade the ice below them. Snow clings to sheltered gullies
    # much farther down the mountain than it does on the exposed ribs.
    relief = (height - gaussian_filter(height, 4))[visible] / step
    fall, across = np.gradient(height, step, dx)
    across = across[visible] / depth[visible[0], 0]
    fall = fall[visible] - across * x * (depth[1, 0] - depth[0, 0]) / step
    slope = np.hypot(fall, across)
    shadow = height - .98 * x * depth
    horizon = np.maximum.accumulate(shadow[:, ::-1], axis=1)[:, ::-1]
    shade = smooth(0, 4 * step, horizon[visible] - shadow[visible])
    light = (.68 - .72 * across + .1 * fall) / np.sqrt(1 + slope**2)
    light = smooth(-.05, 1, light) * (1 - .64 * shade)
    altitude = height[visible]
    grain = rng.standard_normal(altitude.shape, dtype=np.float32)
    rock = mix([31, 42, 61], [134, 143, 150], light)
    ice = mix([130, 163, 199], [255, 254, 249], np.sqrt(light))
    snow = smooth(snowline - 230, snowline + 180, altitude - 146 * relief + 34 * grain)
    snow *= 1 - smooth(.71, 1.37, slope + .18 * relief + .05 * grain - .24 * smooth(3200, 4200, altitude))
    alpine = mix(rock, ice, snow)
    canopy = gaussian_filter(grain, (1.65, .35))
    forest = mix([11, 36, 41], [55, 83, 73], light)
    forest *= np.clip(1 + .4 * canopy, .45, 1.55)[..., None]
    color = mix(alpine, forest, trees[visible] * (1 - snow))
    color *= (1 + grain * .039)[..., None]
    # Valley inversions separate the wooded spurs from the ridgelines.
    air = haze + (.89 - haze) * (1 - smooth(.09, .54, y / top))
    air = np.clip(air + .39 * (depth[visible[0], 0] - 1), .07, .96)
    color = mix(color, [175, 200, 224], air * (1 - .47 * snow))
    rgba = np.dstack([color, 255 * alpha]).round().clip(0, 255).astype(np.uint8)
    return Image.fromarray(rgba)


def rainier():
    dem, transform = tile('n47w122', 13, (-121.986, 46.735, -121.546, 47.0))
    # The northwest face from Seattle. Screen right points southwest.
    x = np.linspace(-13200, 13200, WIDTH, dtype=np.float32)[None, :]
    z = np.arange(-12500, 6400, 10, dtype=np.float32)[:, None]
    sn, cs = np.sin(np.deg2rad(27.4)).item(), np.cos(np.deg2rad(27.4)).item()
    depth = 1 + z / 93700
    cx, cy = (~transform) * (-121.7603, 46.8523)
    row = cy - .5 + (z * cs + x * depth * sn) / (111140 * -transform.e)
    col = cx - .5 + (z * sn - x * depth * cs) / (76130 * transform.a)
    height = map_coordinates(dem, [row, col], order=3)
    if not 4380 < height.max() < 4410:
        raise ValueError('Unexpected summit elevation')
    # Let the nearer ridges take over outside the glaciated massif.
    height -= .000032 * np.maximum(0, np.hypot(x * depth, z) - 7650)**2
    return ridge(height, x, depth, 10, 4620, 512, .14, 14, snowline=1880)


def cascades(dem, distance, width, near, far, top, haze, seed):
    # Same east/south projection as geography.project. Each depth band
    # follows a different bearing as the observer moves along the railway.
    x = np.linspace(-width / 2, width / 2, WIDTH, dtype=np.float32)[None, :]
    east = np.arange(near, far, 30, dtype=np.float32)[:, None]
    depth = east / distance
    row = (49 - 47.6 + x * depth / 111200) * 3600 - .5
    col = (east / 75140 - .32) * 3600 - .5
    height = map_coordinates(dem, [row, np.broadcast_to(col, row.shape)], order=1)
    # Feather the overlap between bands, excluding Rainier to the south.
    height *= smooth(near, near + 6500, east) * (1 - smooth(far - 2800, far, east))
    height *= 1 - smooth(59000, 72500, x * depth)
    return ridge(height, x, depth, 30, top, 256, haze, seed,
                 snowline=1450 if distance > 60000 else 1690, foothills=distance < 35000)


def south_forest(dem):
    x = np.linspace(-52000, 52000, WIDTH, dtype=np.float32)[None, :]
    distance = np.arange(43000, 75200, 30, dtype=np.float32)[:, None]
    depth = distance / 60000
    east = distance * .45 - x * depth * .893
    south = distance * .893 + x * depth * .45
    row = (48 - 47.6 + south / 111200) * 3600 - .5
    col = (east / 75140 + .68) * 3600 - .5
    height = map_coordinates(dem, [row, col], order=1)
    height *= 1 - smooth(71200, 75200, distance)
    return ridge(height, x, depth, 30, 2200, 256, .24, 83, foothills=True)


if __name__ == '__main__':
    atlas = Image.new('RGBA', (WIDTH, 1536))
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='60'):
        atlas.paste(rainier(), (0, 0))
        middle, south = tile('n48w122'), tile('n47w122')
        relief = np.vstack([tile('n49w122'), middle, south])
        atlas.paste(cascades(relief, 68000, 224000, 52000, 99000, 3080, .435, 38), (0, 512))
        atlas.paste(cascades(relief, 44000, 160000, 33000, 55400, 2430, .325, 51), (0, 768))
        atlas.paste(cascades(relief, 31000, 124000, 24100, 38300, 1930, .19, 64), (0, 1024))
        woods = np.block([[tile('n48w123'), middle], [tile('n47w123'), south]])
        atlas.paste(south_forest(woods), (0, 1280))
    output = Path(__file__).resolve().parents[1] / 'src' / 'mountains.webp'
    atlas.save(output, quality=93, method=6)
    print(f'Wrote {output.name} ({output.stat().st_size // 1024} KiB)')
