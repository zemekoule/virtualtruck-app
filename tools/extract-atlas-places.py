#!/usr/bin/env python3
"""Prints the tourist atlas of ATS (information boards, points of interest, viewpoints) as {uid: {id, name, x, y}} from the game archives and a TruckSim Maps parser output."""

import json
import re
import sys

from extract_names import GAMES, is_czech, scs_texts

ITEM = re.compile(r'(?:photo_album_item|tourist_board_item)\s*:\s*album\.((?:touristbs|pointsoi|viewpoints)\.\w+)\s*\{([^}]*)\}')


def main():
    parsed_dir = sys.argv[1]
    install_dir = GAMES['ats']['install_dir']
    # Boards not in the game yet are commented out.
    definitions = [re.sub(r'#.*', '', text) for text in scs_texts(install_dir / 'def.scs') if 'album.' in text]
    czech = {}
    for text in scs_texts(install_dir / 'locale.scs'):
        if is_czech(text):
            czech.update((key, value.replace('\\"', '"')) for key, value in re.findall(r'key\[\]:\s*"([^"]*)"\s*val\[\]:\s*"((?:[^"\\]|\\.)*)"', text))
    places = {int(c['uid'], 16): {'x': round(c['x']), 'y': round(c['y'])} for c in json.load(open(f'{parsed_dir}/usa-cutscenes.json'))}

    atlas = {}
    for text in definitions:
        for item, block in ITEM.findall(text):
            name = re.search(r'\bname:\s*"@@(\w+)@@"', block).group(1)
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
