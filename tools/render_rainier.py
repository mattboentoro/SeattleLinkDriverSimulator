"""Render a reference for the hand-drawn Rainier SVG from a USGS 3DEP GeoTIFF.

Optional only: pip install numpy rasterio scipy pillow
python tools/render_rainier.py path/to/USGS_1_n47w122.tif
"""
from pathlib import Path
import sys

import numpy as np
import rasterio
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates


def smooth(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = t[..., None]
    return (1 - t) * a + t * b


def render(path):
    # Project the summit and its northwest face from downtown Seattle.
    # East is screen-left when looking southeast.
    step = 7.5
    x = np.arange(-9000, 9000, step, dtype=np.float32)[None, :]
    z = np.arange(-11800, 5400, 10, dtype=np.float32)[:, None]
    angle = np.deg2rad(27.4)
    sn, cs = float(np.sin(angle)), float(np.cos(angle))
    depth = 1 + z / 93700
    with rasterio.open(path) as dem:
        if dem.crs.to_epsg() != 4269 or not dem.bounds.left < -121.7603 < dem.bounds.right:
            raise ValueError("Expected the NAD83 3DEP tile containing Mount Rainier")
        cx, cy = (~dem.transform) * (-121.7603, 46.8523)
        row = cy - .5 + (z * cs + x * depth * sn) / (111140 * dem.res[1])
        col = cx - .5 + (z * sn - x * depth * cs) / (76130 * dem.res[0])
        height = map_coordinates(dem.read(1), [row, col], order=3, mode='nearest')
    if not 4380 < height.max() < 4410:
        raise ValueError("Unexpected summit elevation")

    # A low western sun throws shadows across the glacier valleys. Keep
    # rock faces blue in the shadows instead of dropping them to black.
    dz, dx = np.gradient(height, 10, step)
    slope = np.hypot(dx, dz)
    light = (.46 - .87 * dx + .19 * dz) / np.sqrt(1 + slope ** 2)
    projected = height - .51 * x * depth
    shadow = np.maximum.accumulate(projected[:, ::-1], axis=1)[:, ::-1] - projected
    light = smooth(-.23, .84, light) * (1 - .81 * smooth(1, 65, shadow))
    ridge = height - gaussian_filter(height, 4)
    snow = smooth(1700, 2400, height - 4 * ridge)
    snow *= 1 - .95 * smooth(.55, 1.03, slope + ridge * .008)

    # The first terrain sample to cross each line of sight hides the
    # slopes behind it. Feather the skirts, excluding neighboring peaks.
    radius = np.hypot(x * depth, z)
    projected = (height - .000115 * np.maximum(0, radius - 5550) ** 2) / depth
    front = np.maximum.accumulate(projected, axis=0)
    y = np.arange(4500, 900, -step, dtype=np.float32)
    rows = np.column_stack([np.searchsorted(column, y) for column in front.T])
    visible = rows < len(z)
    indices = np.minimum(rows, len(z) - 1), np.arange(x.size)
    sun = light[indices]
    ice = mix([93, 139, 182], [255, 251, 240], sun)
    stone = mix([59, 95, 140], [179, 180, 181], sun)
    color = mix(stone, ice, snow[indices])
    haze = 1 - smooth(1300, 3650, y[:, None])
    color = mix(color, [175, 201, 223], .12 + .6 * haze)
    alpha = visible * smooth(940, 2100, y[:, None]) * (1 - smooth(6100, 8980, np.abs(x)))
    rgba = np.dstack([color, 255 * alpha]).round().astype(np.uint8)
    return Image.fromarray(rgba).resize((1800, 360), Image.Resampling.LANCZOS)


if __name__ == '__main__':
    output = Path(__file__).resolve().parents[1] / 'dist' / 'rainier-reference.webp'
    output.parent.mkdir(exist_ok=True)
    render(sys.argv[1]).save(output, quality=94, method=6)
