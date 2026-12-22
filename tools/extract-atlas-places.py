#!/usr/bin/env python3
"""Prints the tourist atlas of ATS (information boards, points of interest, viewpoints, landmarks) as {uid: {id, name, x, y}}, landmarks by their id, from the game archives and a TruckSim Maps parser output."""

import json
import re
import sys

from extract_names import GAMES, is_czech, scs_texts

ITEM = re.compile(r'(?:photo_album_item|tourist_board_item)\s*:\s*album\.((?:touristbs|pointsoi|viewpoints|landmarks)\.\w+)\s*\{([^}]*)\}')


def main():
    parsed_dir = sys.argv[1]
    install_dir = GAMES['ats']['install_dir']
    # Boards not in the game yet are commented out.
    definitions = [re.sub(r'#.*', '', text) for text in scs_texts(install_dir / 'def.scs') if 'album.' in text]
    icons = {}
    for poi in json.load(open(f'{parsed_dir}/usa-pois.json')):
        if poi['type'] == 'landmark':
            icons.setdefault(poi['label'], []).append({'x': round(poi['x']), 'y': round(poi['y'])})
    czech = {}
    english = None
    for text in scs_texts(install_dir / 'locale.scs'):
        names = {key: value.replace('\\"', '"') for key, value in re.findall(r'key\[\]:\s*"([^"]*)"\s*val\[\]:\s*"((?:[^"\\]|\\.)*)"', text)}
        if is_czech(text):
            czech.update(names)
        # The parser gives landmarks only their English names.
        if icons.keys() - {''} <= set(names.values()):
            english = names
    places = {int(c['uid'], 16): {'x': round(c['x']), 'y': round(c['y'])} for c in json.load(open(f'{parsed_dir}/usa-cutscenes.json'))}

    atlas = {}
    for text in definitions:
        for item, block in ITEM.findall(text):
            name = re.search(r'\bname:\s*"@@(\w+)@@"', block).group(1)
            if item.startswith('landmarks.'):
                # Two landmarks have an icon in two places, the right one is not known.
                positions = icons.get(english[name], [])
                atlas[item] = {'id': item, 'name': czech[name], **(positions[0] if len(positions) == 1 else {})}
                continue
            # The Route 66 board stands in more places.
            for uid in re.findall(r'\bobjects_uid\[\d*\]:\s*"?(?:0x)?([0-9a-fA-F]+)', block):
                place = places.get(int(uid, 16))
                if place is None:
                    print(f'{item}: 0x{uid} is not on the map, a DLC may not be installed', file=sys.stderr)
                    continue
                atlas[f'{int(uid, 16):016X}'] = {'id': item, 'name': czech[name], **place}
    print(json.dumps(dict(sorted(atlas.items(), key=lambda place: (place[1]['id'], place[0]))), ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
