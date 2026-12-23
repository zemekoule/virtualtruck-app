#!/usr/bin/env python3
"""Prints the outlines of the states of ATS in game coordinates as {state: {code, label, ring}}, for the map of the challenge of all depots.

The state borders come from tools/trucksim-maps, which has them only as lines. The coast and the borders with Canada and Mexico are drawn here by hand.
A new state needs its line in STATES and, at the edge of the map, the rest of its outline in EDGES.
"""

import json
import math
from collections import defaultdict
from pathlib import Path

BORDERS = Path(__file__).resolve().parent / 'trucksim-maps/packages/clis/generator/resources/states.geojson'

# State: code and the place of its label.
STATES = {
    'arizona': ('AZ', [-111.7, 34.3]), 'arkansas': ('AR', [-92.4, 34.8]), 'california': ('CA', [-119.8, 36.8]), 'colorado': ('CO', [-105.5, 39]),
    'idaho': ('ID', [-114.4, 43.6]), 'illinois': ('IL', [-89.2, 40]), 'iowa': ('IA', [-93.5, 42]), 'kansas': ('KS', [-98.4, 38.5]),
    'louisiana': ('LA', [-92.4, 31.1]), 'missouri': ('MO', [-92.5, 38.4]), 'montana': ('MT', [-109.4, 47]), 'nebraska': ('NE', [-99.7, 41.5]),
    'nevada': ('NV', [-116.8, 39.4]), 'new_mexico': ('NM', [-106.1, 34.4]), 'oklahoma': ('OK', [-97.3, 35.5]), 'oregon': ('OR', [-120.6, 43.9]),
    'south_dakota': ('SD', [-100.3, 44.4]), 'texas': ('TX', [-99.2, 31.4]), 'utah': ('UT', [-111.6, 39.3]), 'washington': ('WA', [-120.3, 47.4]),
    'wyoming': ('WY', [-107.5, 43]),
}
EDGES = [
    [[-124.08, 46.31], [-124.1, 46.9], [-124.7, 48.38], [-123.1, 48.15], [-122.75, 48.1], [-122.4, 47.3], [-122.3, 47.9], [-122.76, 49.0], [-117.05, 49.07]],
    [[-124.08, 46.31], [-123.95, 45.5], [-124.1, 44.5], [-124.2, 43.5], [-124.55, 42.84], [-124.23, 42.04]],
    [[-124.23, 42.04], [-124.1, 41.0], [-124.4, 40.4], [-123.8, 39.3], [-123.0, 38.3], [-122.5, 37.7], [-121.9, 36.6], [-120.65, 35.15], [-120.6, 34.55], [-119.2, 34.1], [-118.4, 33.75], [-117.3, 33.0], [-117.12, 32.53], [-114.72, 32.72]],
    [[-114.72, 32.72], [-114.81, 32.5], [-111.07, 31.33], [-109.04, 31.34]],
    [[-109.04, 31.34], [-108.2, 31.33], [-108.2, 31.78], [-106.79, 31.75]],
    [[-106.79, 31.75], [-106.4, 31.7], [-104.9, 30.6], [-104.5, 29.65], [-103.15, 28.98], [-102.4, 29.77], [-101.4, 29.77], [-100.3, 28.3], [-99.5, 27.5], [-99.1, 26.4], [-97.15, 25.95], [-97.4, 27.3], [-96.4, 28.4], [-95.1, 29.1], [-94.7, 29.4], [-93.61, 29.61]],
    [[-93.61, 29.61], [-92.3, 29.53], [-91.3, 29.3], [-90.6, 29.1], [-89.4, 29.0], [-89.4, 29.8], [-89.6, 30.22]],
    [[-117.05, 49.07], [-116.05, 49.07]],
    [[-116.05, 49.07], [-104.03, 49.05]],
    [[-104.03, 49.05], [-97.02, 49.07]],
    [[-87.64, 42.52], [-87.6, 41.9], [-87.48, 41.67]],
]
# Lines that meet end up to this many degrees apart.
SNAP = 0.16


def to_game(position):
    """The inverse of fromAtsCoordsToWgs84 (libs/map/projections.ts), Lambert conformal conic of def/climate.sii."""
    lon, lat = position
    first, second, origin = (math.radians(p) for p in (33, 45, 39))

    def t(phi):
        return math.tan(math.pi / 4 + phi / 2)

    n = math.log(math.cos(first) / math.cos(second)) / math.log(t(second) / t(first))
    f = math.cos(first) * t(first) ** n / n
    r, r0, theta = f / t(math.radians(lat)) ** n, f / t(origin) ** n, n * math.radians(lon + 96)
    return [round(math.degrees(r * math.sin(theta)) / 0.000176689948, -1), round(math.degrees(r0 - r * math.cos(theta)) / -0.00017706234, -1)]


def inside(point, ring):
    odd = False
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if (a[1] > point[1]) != (b[1] > point[1]) and point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]:
            odd = not odd
    return odd


def areas(lines):
    """The areas the lines enclose: walks every line in both directions and always takes the next line on the same side."""
    nodes, edges, leaving = [], [], defaultdict(list)

    def node(position):
        for i, known in enumerate(nodes):
            if math.dist(position, known) < SNAP:
                return i
        nodes.append(position)
        return len(nodes) - 1

    for line in lines:
        a, b = node(line[0]), node(line[-1])
        if a != b:
            leaving[a].append((len(edges), 1))
            leaving[b].append((len(edges), -1))
            edges.append((a, b, [nodes[a], *line[1:-1], nodes[b]]))

    def points(way):
        return edges[way[0]][2][::way[1]]

    def angle(way):
        start, following = points(way)[:2]
        return math.atan2(following[1] - start[1], following[0] - start[0])

    for ways in leaving.values():
        ways.sort(key=angle)
    seen = set()
    for start in [(i, direction) for i in range(len(edges)) for direction in (1, -1)]:
        ring, way = [], start
        while way not in seen:
            seen.add(way)
            ring += points(way)[:-1]
            ways = leaving[edges[way[0]][1 if way[1] == 1 else 0]]
            way = ways[ways.index((way[0], -way[1])) - 1]
        # The outside of the whole map goes round the other way.
        if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) > 0:
            yield ring


def main():
    borders = [f['geometry']['coordinates'] for f in json.loads(BORDERS.read_text())['features']]
    west = [line for line in borders if all(-125 < p[0] < -84 for p in line)]
    rings = list(areas(west + EDGES))
    shapes = {}
    for state, (code, label) in STATES.items():
        ring, = (r for r in rings if inside(label, r))
        shapes[state] = {'code': code, 'label': [int(v) for v in to_game(label)], 'ring': [[int(v) for v in to_game(p)] for p in ring]}
    print(json.dumps(shapes))


if __name__ == '__main__':
    main()
