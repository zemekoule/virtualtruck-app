#!/usr/bin/env python3
"""Prints the cities from a TruckSim Maps parser output as [x, y, city token], for naming the start and end of a drive outside jobs."""

import json
import sys


def main():
    parsed_dir, map_name = sys.argv[1], sys.argv[2]
    cities = json.load(open(f'{parsed_dir}/{map_name}-cities.json'))
    print(json.dumps(sorted([round(c['x']), round(c['y']), c['token']] for c in cities)))


if __name__ == '__main__':
    main()
