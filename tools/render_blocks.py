"""Build the offline station surroundings from node-first OSM extracts.

Run with Python, osmium, shapely 2, numpy and pillow. Coordinates are in
geography.project meters, not the much shorter playable alignment.
"""
import json
import math
import re
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import osmium
import shapely as geo
from PIL import Image


SRC = Path(__file__).resolve().parents[1] / 'src'
MAP = json.loads((SRC / 'map-data.json').read_text())
TILE = 384
STEP = 24
ROADS = {
    'residential': 1, 'living_street': 1, 'unclassified': 1,
    'tertiary': 2, 'secondary': 2, 'motorway_link': 2, 'trunk_link': 2,
    'primary': 3, 'trunk': 3, 'motorway': 4,
}


def coverage():
    areas = []
    for route in MAP['routes']:
        # Match the 125 m underpass threshold in geography.js and include
        # the approaches to both portals without following deep tunnels.
        points = route['points']
        first = 0
        for a, b, kind in route['spans']:
            if kind not in ('lake', 'tunnel') or geo.LineString(points[a:b+1]).length < 125:
                continue
            if a > first:
                areas.append(geo.LineString(points[first:a+1]).buffer(1230))
            first = b
        areas.append(geo.LineString(points[first:]).buffer(1230))
    # Bellevue's longer sight distance also includes the downtown towers.
    areas.append(geo.box(9630, -2120, 10320, -890).buffer(1940))
    return geo.union_all(areas)


def meters(text):
    match = re.match(r'^(\d+(?:\.\d+)?)', text)
    if not match:
        return 0
    return float(match[0]) * (.3048 if "'" in text or 'ft' in text else 1)


def block(tags, shape):
    # Retain the street bearing rather than the axis-aligned bounding box.
    # Inset irregular blocks so their rectangular proxies leave the alleys open.
    a, b, c = list(shape.minimum_rotated_rectangle.exterior.coords)[:3]
    width, depth = math.dist(a, b), math.dist(b, c)
    if min(width, depth) < 4:
        return None
    angle = math.degrees(math.atan2(a[1] - b[1], b[0] - a[0]))
    if abs((angle + 90) % 180 - 90) > 45:
        angle += 90
        width, depth = depth, width
    scale = min(.97, math.sqrt(shape.area / (width * depth)))
    size = [round(scale * width), round(scale * depth), round((angle + 90) % 180 - 90)]
    use = tags['building']
    h = meters(tags.get('height', '')) or 3.3 * meters(tags.get('building:levels', ''))
    residential = use in ('house', 'detached', 'residential', 'terrace', 'semidetached_house', 'bungalow')
    if h <= 10 and (residential or (use == 'yes' and shape.area < 255)) and shape.area < 480:
        return 'houses', size
    hall = use in ('industrial', 'warehouse', 'retail', 'supermarket', 'hangar', 'school')
    if not h:
        h = 9 if hall else 16 if use in ('office', 'apartments', 'hotel') else 7
    return 'blocks', [*size, max(3, round(h))]


def extract(files, area):
    tiles = defaultdict(lambda: defaultdict(list))
    ways = defaultdict(list)
    obstacles, lots = [], []
    geo.prepare(area)
    margin = area.buffer(350)
    geo.prepare(margin)
    seen = set()
    for path in files:
        data = osmium.FileProcessor(path).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        for way in data.with_filter(osmium.filter.KeyFilter('highway', 'building', 'amenity')):
            tags = way.tags
            road = ROADS.get(tags.get('highway'))
            building = tags.get('building')
            parking = tags.get('amenity') == 'parking' and tags.get('parking', 'surface') == 'surface'
            if not (road or building or parking) or len(way.nodes) < 2 or way.id in seen:
                continue
            if tags.get('tunnel') == 'yes' or tags.get('location') == 'underground':
                continue
            n = way.nodes[0]
            if not n.location.valid() or not geo.contains_xy(margin, (n.lon+122.32)*75140, (47.6-n.lat)*111200):
                continue
            coords = [((n.lon+122.32)*75140, (47.6-n.lat)*111200) for n in way.nodes if n.location.valid()]
            if len(coords) != len(way.nodes):
                continue
            seen.add(way.id)
            if road:
                ways[road].append(geo.LineString(coords))
            elif len(coords) >= 4 and coords[0] == coords[-1]:
                shape = geo.Polygon(coords)
                if shape.area < 58 or not shape.is_valid or not area.contains(shape.centroid):
                    continue
                if parking and not building:
                    lots.append(shape)
                    continue
                if building in ('roof', 'shed', 'garage', 'greenhouse', 'train_station', 'transportation', 'construction'):
                    continue
                record = block(tags, shape)
                if record:
                    x, z = map(round, shape.centroid.coords[0])
                    kind, values = record
                    tiles[x//TILE, z//TILE][kind].append([x % TILE, z % TILE, *values])
                    obstacles.append(shape)
    for kind, lines in ways.items():
        network = geo.line_merge(geo.MultiLineString(lines)).simplify(3)
        for line in geo.get_parts(network.intersection(area)):
            if line.length < 5:
                continue
            obstacles.append(line.buffer(3 + kind*1.5, quad_segs=1))
            # Split long streets among tiles so a short visible piece never
            # depends on a distant intersection being streamed in.
            for a, b in zip(line.coords, list(line.coords)[1:]):
                count = math.ceil(math.dist(a, b) / 96)
                p = tuple(map(round, a))
                for i in range(1, count+1):
                    q = tuple(round(u + (v-u)*i/count) for u, v in zip(a, b))
                    col, row = (p[0]+q[0])//(2*TILE), (p[1]+q[1])//(2*TILE)
                    if p != q:
                        tiles[col, row]['roads'].append([kind, p[0]-col*TILE, p[1]-row*TILE,
                                                        q[0]-col*TILE, q[1]-row*TILE])
                    p = q
    return tiles, geo.STRtree(obstacles), geo.STRtree(lots)


def cover(tiles, area, obstacles, lots):
    # Sample the bundled public-domain aerial, not a live map service.
    atlas = json.loads((SRC / 'metro-atlas.json').read_text())
    photo = np.array(Image.open(SRC / 'seattle-metro.webp').convert('RGB'))
    shores = geo.STRtree([geo.Polygon(p, holes) for p, *holes in MAP['water']])
    x, z = np.meshgrid(np.arange(STEP//2, TILE, STEP), np.arange(STEP//2, TILE, STEP))
    west, north, east, south = area.bounds
    for col in range(math.floor(west/TILE), math.ceil(east/TILE)):
        for row in range(math.floor(north/TILE), math.ceil(south/TILE)):
            u, v = col*TILE + x.ravel(), row*TILE + z.ravel()
            inside = geo.contains_xy(area, u, v)
            if not np.any(inside):
                continue
            rgb = np.zeros((len(u), 3))
            for region in atlas.values():
                a = (u-region['west'])//region['meters']
                b = (v-region['north'])//region['meters']
                ok = (a >= 0) & (b >= 0) & (a < region['width']) & (b < region['height'])
                rgb[ok] = photo[b[ok]+region['y'], a[ok]+region['x']]
            r, g, b = rgb.T
            cells = np.full(len(u), ' ')
            cells[(g > r*1.05) & (g > b*1.075) & (g > 24) & (g < 152)] = 't'
            cells[(g > r*1.14) & (g > b*1.13) & (g > 24) & (g < 102)] = 'f'
            points = geo.points(u, v)
            cells[lots.query(points, predicate='within')[0]] = 'p'
            cells[obstacles.query(points, predicate='dwithin', distance=3)[0]] = ' '
            cells[shores.query(points, predicate='within')[0]] = ' '
            cells[~inside] = ' '
            paint = ''.join(cells).rstrip()
            if paint:
                tiles[col, row]['cover'] = paint


if __name__ == '__main__':
    if not sys.argv[1:]:
        raise SystemExit('Expected OSM extract file(s) covering both lines')
    area = coverage()
    tiles, obstacles, lots = extract(sys.argv[1:], area)
    cover(tiles, area, obstacles, lots)
    if not all(tiles[x//TILE,z//TILE]['roads'] for x,z in [(1857,-23953), (1206,31592), (15079,-7996)]):
        raise ValueError('Incomplete station coverage')
    with (SRC / 'station-blocks.json').open('w', encoding='utf8') as out:
        out.write(f'{{"size":{TILE},"step":{STEP},"tiles":[\n')
        records = [[col, row, *[sorted(t[k]) for k in ['roads', 'blocks', 'houses']], t.get('cover', '')]
                   for (col, row), t in sorted(tiles.items())]
        out.write(',\n'.join(json.dumps(r, separators=(',', ':')) for r in records))
        out.write('\n]}\n')
