"""Pack the CC0 track and platform scans into src/track-materials.webp.

Optional only: pip install numpy pillow
python tools/pack_materials.py   (needs internet access)

Each 1024 px quadrant holds color multiplied by ambient occlusion in RGB
and the displacement map in alpha, like src/ground-cover.webp:
  top left Gravel022 (ballast)      top right Concrete042A (platform)
  bottom left TactilePaving003      bottom right Rust007 (rail web)
"""
from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen
from zipfile import ZipFile

import numpy as np
from PIL import Image

SCANS = ['Gravel022', 'Concrete042A', 'TactilePaving003', 'Rust007']


def maps(asset):
    url = f'https://ambientcg.com/get?file={asset}_1K-JPG.zip'
    with urlopen(Request(url, headers={'User-Agent': 'link-driver'})) as response:
        archive = ZipFile(BytesIO(response.read()))
    def read(kind):
        name = f'{asset}_1K-JPG_{kind}.jpg'
        if name not in archive.namelist():
            return None
        return np.asarray(Image.open(archive.open(name)).convert('RGB').resize((1024, 1024)), np.float32) / 255
    color, occlusion, height = read('Color'), read('AmbientOcclusion'), read('Displacement')
    if occlusion is not None:
        color = color * (.35 + .65 * occlusion)
    return np.dstack([color, height[..., :1]])


def main():
    atlas = np.zeros((2048, 2048, 4), np.float32)
    for i, asset in enumerate(SCANS):
        y, x = divmod(i, 2)
        atlas[y * 1024:(y + 1) * 1024, x * 1024:(x + 1) * 1024] = maps(asset)
    out = Path(__file__).resolve().parent.parent / 'src' / 'track-materials.webp'
    Image.fromarray((atlas * 255 + .5).clip(0, 255).astype(np.uint8), 'RGBA').save(out, quality=82, method=6)
    print(f'Wrote {out} ({out.stat().st_size // 1024} KiB)')


if __name__ == '__main__':
    main()
