#!/usr/bin/env python3
"""Prints the depots of ATS from a TruckSim Maps parser output as {state: {city: {x, y, depots: {company: [x, y]}}}}, for the challenge of all depots."""

import json
import sys


def main():
    parsed_dir = sys.argv[1]
    cities = {c['token']: c for c in json.load(open(f'{parsed_dir}/usa-cities.json'))}
    states = {}
    for company in sorted(json.load(open(f'{parsed_dir}/usa-companies.json')), key=lambda c: (cities[c['cityToken']]['countryToken'], c['cityToken'], c['token'])):
        city = cities[company['cityToken']]
        place = states.setdefault(city['countryToken'], {}).setdefault(city['token'], {'x': round(city['x']), 'y': round(city['y']), 'depots': {}})
        place['depots'][company['token']] = [round(company['x']), round(company['y'])]
    print(json.dumps(states))


if __name__ == '__main__':
    main()
