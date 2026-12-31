"""Pack the adult heads and posed hands from the CC0 MakeHuman assets.

Optional: python tools/pack_riders.py <unpacked assets> (numpy and Pillow).
The input directory contains base.obj, weights.default.json, the four
uncompressed targets from MPFB, and system maps named young_<type>.png.
"""
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SHAPES = ['african-male', 'caucasian-male', 'asian-male', 'caucasian-female']
OUT = Path(__file__).resolve().parent.parent / 'src'


def openings(quads, head, vertex):
    # Close the inner lips and continue the jaw down inside the collar.
    # Use the actual boundary edges rather than approximating either rim.
    edges = np.stack([quads.flatten(), np.roll(quads, -1, axis=1).flatten()], axis=1)
    _, first, counts = np.unique(np.sort(vertex[edges]), axis=0, return_index=True, return_counts=True)
    boundary = edges[first[counts == 1]]
    mid = head[boundary].mean(axis=1)
    return boundary[(mid[:, 1] < -480) & (mid[:, 2] > 0)], boundary[(mid[:, 1] < -480) & (mid[:, 2] < 0)]


def hand_poses(folder, groups, v):
    def unit(vec):
        return vec / np.linalg.norm(vec)

    def joint(name):
        return v[np.unique(np.array(groups['joint-l-' + name])[:, :, 0])].mean(axis=0)

    # Down the metacarpals, across the knuckles, then out of the palm.
    v = (v - joint('hand')) * .088
    y = unit(-joint('finger-3-1'))
    x = unit(np.cross(y, joint('finger-2-1') - joint('finger-5-1')))
    v = v @ np.stack([x, y, np.cross(x, y)], axis=1)
    faces = np.array(groups['body'])[:, :, 0]
    hand = faces[(v[faces, 1].min(axis=1) < .012) & (np.linalg.norm(v[faces], axis=2).max(axis=1) < .2)]
    ids, index = np.unique(hand.flatten(), return_inverse=True)
    q = index.reshape(-1, 4)
    relaxed = v[ids].copy()
    relaxed[:, 2] *= .85
    # Wrap the fingertips onto the phone's back and the thumb onto its screen.
    wrist = [.087, -.086, -.048]
    y = unit(np.array([.025, -.07, -.064]))
    z = unit(np.array([0, -y[2], y[1]]))
    v = v @ np.stack([np.cross(y, z), y, z]) + wrist
    grip = v.copy()
    weights = json.loads((folder / 'weights.default.json').read_text())['weights']
    for finger in range(1, 6):
        old = [joint(f'finger-{finger}-{i}') for i in range(1, 5)]
        height = .014 - (finger-2) * .019
        tip = [[.049, -.009, -.044], [.031, .01, -.031], [.01, .022, -.017]]
        if finger != 1:
            tip = [[.043, height, .021], [.025, height+.002, .018], [.006, height+.004, .015]]
        new = [old[0], *np.array(tip)]
        for i in range(3):
            # Rotate each phalanx about its base, blending at the knuckles.
            a, b = old[i+1]-old[i], new[i+1]-new[i]
            u, w = unit(a), unit(b)
            axis = unit(np.cross(u, w))
            rot = np.outer(w, u) * (np.linalg.norm(b)/np.linalg.norm(a))
            rot += np.outer(axis, axis) + np.outer(np.cross(axis, w), np.cross(axis, u))
            for vertex, weight in weights[f'finger{finger}-{i+1}.L']:
                posed = rot @ (v[vertex]-old[i]) + new[i]
                grip[vertex] += weight * (posed-v[vertex])
    # The phone is 76 x 153 x 11 mm. Ease the pads against its corners.
    grip = grip[ids]
    for p in grip:
        if p[0] < .038 and abs(p[2]) < .0055:
            if .038-p[0] < .0055-abs(p[2]):
                p[0] = .038
            else:
                p[2] = .0055
    return {'index': q[:, [0, 1, 2, 0, 2, 3]].flatten().tolist(), 'wrist': wrist,
            'relaxed': (relaxed * 10000).round().astype(int).flatten().tolist(),
            'grip': (grip * 10000).round().astype(int).flatten().tolist()}


def pack(folder):
    vertices, texcoords, groups = [], [], {}
    for line in (folder / 'base.obj').read_text().splitlines():
        if line.startswith('v '):
            vertices.append(list(map(float, line.split()[1:])))
        elif line.startswith('vt '):
            texcoords.append(list(map(float, line.split()[1:])))
        elif line.startswith('g '):
            group = groups[line[2:]] = []
        elif line.startswith('f '):
            group.append([[int(n)-1 for n in v.split('/')] for v in line.split()[1:]])

    vertices, texcoords = np.array(vertices), np.array(texcoords)
    eye = np.unique(np.array(groups['joint-l-eye'])[:, :, 0])
    body = np.array(groups['body'])
    center = texcoords[body[:, :, 1]].mean(axis=1)
    # HM08 unwraps the scalp, ears and face together; the neck and the
    # inside of the mouth are separate islands.
    faces = body[(center[:, 0] > .64) & (center[:, 1] > .148) &
                 (vertices[body[:, :, 0], 1].min(axis=1) > 5.6)]
    pairs, indices = np.unique(faces.reshape(-1, 2), axis=0, return_inverse=True)
    quads = indices.reshape(-1, 4)
    pixels = (texcoords[pairs[:, 1]] * [2048, -2048] + [-1280, 1712]).round().astype(int)
    mask = Image.new('L', (768, 1536))
    draw = ImageDraw.Draw(mask)
    for face in quads:
        draw.polygon(pixels[face].flatten().tolist(), fill=255)
    mask = mask.filter(ImageFilter.MaxFilter(13))
    atlas = Image.new('RGB', (1024, 2048))
    data = {'shapes': []}
    for i, name in enumerate(SHAPES):
        v = vertices.copy()
        delta = np.loadtxt(folder / f'{name}-young.target')
        v[delta[:, 0].astype(int)] += delta[:, 1:]
        if name == 'caucasian-male':
            data['hand'] = hand_poses(folder, groups, v)
        v[:, 1:] -= v[eye, 1:].mean(axis=0)
        # Decimeters to tenths of a millimeter, relative to eye level.
        head = (v[pairs[:, 0]] * 1000).round().astype(int)
        if not i:
            mouth, jaw = openings(quads, head, pairs[:, 0])
            lip = len(head)
            rim = np.unique(jaw)
            triangles = [quads[:, [0, 1, 2]], quads[:, [0, 2, 3]],
                         np.column_stack([mouth[:, 1], mouth[:, 0], np.full(len(mouth), lip)])]
            rings = [(-1380, 545), (-1620, 560), (-1960, 604), (-2390, 710)]
            a, b = jaw.T
            for j in range(len(rings)):
                c, d = np.searchsorted(rim, jaw).T + lip + 1 + j * len(rim)
                triangles.extend([np.column_stack([b, a, c]), np.column_stack([b, c, d])])
                a, b = c, d
            data['index'] = np.vstack(triangles).flatten().tolist()
            data['uv'] = np.vstack([pixels, pixels[mouth[:, 0]].mean(axis=0).round(),
                                    np.tile(pixels[rim], (len(rings), 1))]).astype(int).flatten().tolist()
        # Blend the exposed trapezius into the narrower, clothed neck.
        back = rim[head[rim, 2] < -870]
        radius = np.hypot(head[back, 0], (head[back, 2]+870)/1.08)
        scale = np.minimum(1, 556/radius)
        head[back, 0] = head[back, 0]*scale
        head[back, 2] = (head[back, 2]+870)*scale-870
        angle = np.arctan2(head[rim, 0], head[rim, 2]+870)
        throat = [np.column_stack([np.sin(angle)*r, np.full(len(rim), h),
                                   np.cos(angle)*r*1.08 - 870]) for h, r in rings]
        head = np.vstack([head, [0, int(head[mouth[:, 0], 1].mean()), 38], *throat]).round().astype(int)
        data['shapes'].append(head.flatten().tolist())
        if not i:
            # Weld detail under a centimeter together in the distant mesh.
            _, first, cluster = np.unique((head / 105).round(), axis=0, return_index=True, return_inverse=True)
            data['distant'] = first[cluster.flatten()].tolist()
        path = folder / ('young_' + name.replace('-', '_') + '.png')
        image = Image.open(path).convert('RGB').crop((1280, 336, 2048, 1872))
        face = Image.new('RGB', mask.size, image.getpixel((500, 700)))
        face.paste(image, mask=mask)
        atlas.paste(face.resize((512, 1024), Image.Resampling.LANCZOS), (512*(i % 2), 1024*(i // 2)))
    (OUT / 'rider-meshes.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
    atlas.save(OUT / 'rider-faces.webp', quality=90, method=6)


if __name__ == '__main__':
    pack(Path(sys.argv[1]))
