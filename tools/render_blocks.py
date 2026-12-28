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
STEP = 16
ROADS = {
    'residential': 1, 'living_street': 1, 'unclassified': 1,
    'tertiary': 2, 'secondary': 2, 'primary': 3, 'trunk': 3, 'motorway': 4,
    'service': 5, 'cycleway': 6, 'path': 6, 'pedestrian': 6, 'footway': 6,
    'motorway_link': 7, 'trunk_link': 7, 'primary_link': 7, 'secondary_link': 7,
}
HALF_WIDTH = [0, 3.5, 5.5, 7.3, 8.3, 2.6, 1.5, 3.7]
ATLAS = json.loads((SRC / 'metro-atlas.json').read_text())
PHOTO = np.array(Image.open(SRC / 'seattle-metro.webp').convert('RGB'))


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
                areas.append(geo.LineString(points[first:a+1]).buffer(1540))
            first = b
        areas.append(geo.LineString(points[first:]).buffer(1540))
    # A wide Orbit view through Bellevue's longer haze can reach the
    # outside of the Redmond bend or the Northgate portal in the game's
    # compressed coordinates. Bound those extra tiles to the exposed ends.
    east = MAP['routes'][1]
    shore = max(b for _, b, kind in east['spans'] if kind == 'lake')
    portal = next(a for a, b, kind in east['spans']
                  if kind == 'tunnel' and geo.LineString(east['points'][a:b+1]).length >= 125)
    areas.append(geo.Point(east['points'][portal]).buffer(2600))
    areas.append(geo.LineString(east['points'][shore:east['stations'][22]+1]).buffer(2680))
    # The view north of Redmond Technology also reaches around the bend.
    areas.append(geo.Point(14011, -6992).buffer(2560))
    # West of the Seattle portal the open rail yards extend to the port.
    south = MAP['routes'][0]
    areas.append(geo.LineString(south['points'][south['stations'][13]:south['stations'][15]+1]).buffer(1840))
    return geo.union_all(areas)


def meters(text):
    match = re.match(r'^(\d+(?:\.\d+)?)', text)
    if not match:
        return 0
    return float(match[0]) * (.3048 if "'" in text or 'ft' in text else 1)


def roof_tone(x, z):
    # Sample close-ups first. Quantize the aerial to a small, muted palette;
    # a single mixed pixel is not a reliable facade or paint measurement.
    for region in reversed(ATLAS.values()):
        a, b = (x-region['west'])//region['meters'], (z-region['north'])//region['meters']
        if 0 <= a < region['width'] and 0 <= b < region['height']:
            r, g, b = map(int, PHOTO[b+region['y'], a+region['x']])
            if r > 1.14*g and r > 1.19*b:
                return 5
            return sum(r+g+b > 3*level for level in (108, 137, 159, 194))
    return 2


def block(tags, shape, x, z):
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
    tone = roof_tone(x, z)
    if h <= 10 and (residential or (use == 'yes' and shape.area < 255)) and shape.area < 480:
        roof = tags.get('roof:shape')
        if not roof:
            roof = 'gabled' if max(width, depth) > min(width, depth)*1.22 else 'hipped'
        kind = 0 if roof == 'flat' else 1 if roof in ('gabled', 'half-hipped') else 2
        return 'houses', [*size, round(h), kind, tone]
    hall = use in ('industrial', 'warehouse', 'retail', 'supermarket', 'hangar', 'school')
    if not h:
        h = 9 if hall else 16 if use in ('office', 'apartments', 'hotel') else 7
    kind = 'w' if use in ('industrial', 'warehouse', 'hangar') else \
        's' if use in ('retail', 'supermarket', 'commercial') or 'shop' in tags else \
        'o' if use in ('office', 'hospital', 'hotel') else 'a' if use == 'apartments' else ''
    values = [*size, max(3, round(h)), kind, tone]
    # Preserve setbacks and wings on larger, irregular blocks.
    if shape.area > 560 and scale < .925:
        ring = shape.simplify(2).exterior
        if not ring.is_empty:
            values.append([v for u, w in list(ring.coords)[:-1] for v in (round(u-x), round(w-z))])
    return 'blocks', values


def streets(tiles, ways, junctions, area, obstacles):
    for (kind, bridge), lines in ways.items():
        # A side street can end at an interior node of a longer way of
        # another class. Pin those nodes before simplifying either road.
        parts = []
        for coords in lines:
            start = 0
            for i in range(1, len(coords)-1):
                if coords[i] in junctions:
                    parts.append(coords[start:i+1])
                    start = i
            parts.append(coords[start:])
        simplified = geo.MultiLineString(parts).simplify(1.8 if bridge else 3)
        # Rejoin before calculating bridge grades, without simplifying away
        # the shared coordinates a second time.
        network = geo.line_merge(simplified)
        for line in geo.get_parts(network.intersection(area)):
            if line.length < 1:
                continue
            obstacles.append(line.buffer(HALF_WIDTH[kind], quad_segs=1))
            # Long bridges span several tiles. Keep their grade in the
            # source centerline, so both copies of a seam vertex agree.
            def grade(distance):
                return round(min(68, distance*1.6, (line.length-distance)*1.6))

            distance = 0
            coords = list(line.coords)
            for a, b in zip(coords, coords[1:]):
                length = math.dist(a, b)
                count = math.ceil(length / (12 if bridge else 96))
                p = tuple(map(round, a))
                for i in range(1, count+1):
                    q = tuple(round(u+(v-u)*i/count) for u, v in zip(a, b))
                    if p != q:
                        col, row = (p[0]+q[0])//(2*TILE), (p[1]+q[1])//(2*TILE)
                        record = [kind, p[0]-col*TILE, p[1]-row*TILE, q[0]-col*TILE, q[1]-row*TILE]
                        if bridge:
                            record.extend([grade(distance+length*(i-1)/count), grade(distance+length*i/count)])
                        tiles[col, row]['roads'].append(record)
                    p = q
                distance += length


def extract(files, area):
    tiles = defaultdict(lambda: defaultdict(list))
    ways = defaultdict(list)
    road_nodes, junctions = set(), set()
    obstacles, lots, fields, woods, aprons = [], [], [], [], []
    geo.prepare(area)
    margin = area.buffer(350)
    geo.prepare(margin)
    seen = set()
    for path in files:
        data = osmium.FileProcessor(path).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        for way in data.with_filter(osmium.filter.KeyFilter('highway', 'building', 'amenity', 'leisure', 'natural', 'landuse')):
            tags = way.tags
            road = ROADS.get(tags.get('highway'))
            building = tags.get('building')
            parking = tags.get('amenity') == 'parking' and tags.get('parking', 'surface') == 'surface'
            pitch = tags.get('leisure') == 'pitch'
            wood = tags.get('natural') == 'wood' or tags.get('landuse') == 'forest'
            port = tags.get('landuse') == 'industrial' and tags.get('industrial') == 'port'
            if not (road or building or parking or pitch or wood or port) or len(way.nodes) < 2 or way.id in seen:
                continue
            if tags.get('tunnel') == 'yes' or tags.get('location') == 'underground' or tags.get('indoor') == 'yes':
                continue
            if road == 5 and tags.get('service') not in (None, 'alley', 'parking_aisle', 'emergency_access'):
                continue
            if tags.get('highway') == 'footway' and 'bridge' not in tags and 'name' not in tags:
                continue
            n = way.nodes[0]
            if not n.location.valid() or not geo.contains_xy(margin, (n.lon+122.32)*75140, (47.6-n.lat)*111200):
                continue
            coords = [((n.lon+122.32)*75140, (47.6-n.lat)*111200) for n in way.nodes if n.location.valid()]
            if len(coords) != len(way.nodes):
                continue
            seen.add(way.id)
            if road:
                for node, point in zip(way.nodes, coords):
                    if node.ref in road_nodes:
                        junctions.add(point)
                    road_nodes.add(node.ref)
                ways[road, tags.get('bridge', 'no') != 'no'].append(coords)
            elif len(coords) >= 4 and coords[0] == coords[-1]:
                shape = geo.Polygon(coords)
                if shape.area < 58 or not shape.is_valid:
                    continue
                if port and not building:
                    aprons.append(shape)
                    continue
                if not area.contains(shape.centroid):
                    continue
                if wood and not building:
                    woods.append(shape)
                    continue
                x, z = map(round, shape.centroid.coords[0])
                if pitch and not building:
                    fields.append(shape)
                    if shape.area >= 160:
                        a, b, c = list(shape.minimum_rotated_rectangle.exterior.coords)[:3]
                        angle = math.degrees(math.atan2(a[1]-b[1], b[0]-a[0]))
                        tiles[x//TILE, z//TILE]['fields'].append([x % TILE, z % TILE, round(math.dist(a, b)),
                            round(math.dist(b, c)), round(angle), tags.get('sport', '')])
                    continue
                if parking and not building:
                    lots.append(shape)
                    continue
                if building in ('roof', 'shed', 'garage', 'greenhouse', 'train_station', 'transportation', 'construction'):
                    continue
                record = block(tags, shape, x, z)
                if record:
                    kind, values = record
                    tiles[x//TILE, z//TILE][kind].append([x % TILE, z % TILE, *values])
                    obstacles.append(shape)
    streets(tiles, ways, junctions, area, obstacles)
    return tiles, geo.STRtree(obstacles+fields), geo.STRtree(lots), geo.STRtree(woods), geo.STRtree(aprons)


def cover(tiles, area, obstacles, lots, woods, aprons):
    # Sample the bundled public-domain aerial, not a live map service.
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
            for region in ATLAS.values():
                a = (u-region['west'])//region['meters']
                b = (v-region['north'])//region['meters']
                ok = (a >= 0) & (b >= 0) & (a < region['width']) & (b < region['height'])
                rgb[ok] = PHOTO[b[ok]+region['y'], a[ok]+region['x']]
            r, g, b = rgb.T
            cells = np.full(len(u), ' ')
            cells[(g > r*1.03) & (g > b*1.055) & (g > 24) & (g < 167)] = 't'
            cells[(g > r*1.14) & (g > b*1.13) & (g > 24) & (g < 102)] = 'f'
            points = geo.points(u, v)
            cells[woods.query(points, predicate='within')[0]] = 'f'
            # Container terminals are paved, but not public parking lots.
            cells[aprons.query(points, predicate='within')[0]] = 'a'
            cells[lots.query(points, predicate='within')[0]] = 'p'
            # A parking cell spans several stalls. Leave the asphalt but
            # keep cars out of aisles and neighboring building footprints.
            nearby = obstacles.query(points, predicate='dwithin', distance=6)[0]
            cells[nearby[cells[nearby] == 'p']] = 'a'
            blocked = obstacles.query(points, predicate='dwithin', distance=2)[0]
            cells[blocked[cells[blocked] != 'a']] = ' '
            cells[shores.query(points, predicate='within')[0]] = ' '
            cells[~inside] = ' '
            paint = ''.join(cells).rstrip()
            if paint:
                tiles[col, row]['cover'] = paint


if __name__ == '__main__':
    if not sys.argv[1:]:
        raise SystemExit('Expected OSM extract file(s) covering both lines')
    area = coverage()
    tiles, obstacles, lots, woods, aprons = extract(sys.argv[1:], area)
    cover(tiles, area, obstacles, lots, woods, aprons)
    for route in MAP['routes']:
        for index in route['stations']:
            x, z = route['points'][index]
            if area.contains(geo.Point(x, z)) and not tiles[x//TILE,z//TILE]['roads']:
                raise ValueError(f'Missing streets at station ({x}, {z})')
    with (SRC / 'station-blocks.json').open('w', encoding='utf8') as out:
        out.write(f'{{"size":{TILE},"step":{STEP},"tiles":[\n')
        records = [[col, row, *[sorted(t[k]) for k in ['roads', 'blocks', 'houses']], t.get('cover', ''), sorted(t['fields'])]
                   for (col, row), t in sorted(tiles.items())]
        out.write(',\n'.join(json.dumps(r, separators=(',', ':')) for r in records))
        out.write('\n]}\n')
