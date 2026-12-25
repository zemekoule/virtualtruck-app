#!/bin/bash
# Map tiles and icons of the Christmas event (Winterland), which the games keep apart from their main map; rerun when the event changes.
# Needs the same tools as make-tiles.sh.
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
STEAM_GAMES="$HOME/Library/Application Support/Steam/steamapps/common"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

source ~/.nvm/nvm.sh
nvm use 24 >/dev/null
cd "$PROJECT_DIR/tools/trucksim-maps"
export NODE_OPTIONS=--max-old-space-size=8192
generator() { ./node_modules/.bin/tsx packages/clis/generator/index.ts "$@"; }

while IFS=: read -r map game tiles install_dir; do
	out="$PROJECT_DIR/web/public/tiles/winterland/$game"
	mkdir -p "$out"
	./node_modules/.bin/tsx packages/clis/parser/index.ts --external -i "$STEAM_GAMES/$install_dir" -o "$WORK/$game"
	generator map -h -m "$map" -i "$WORK/$game" -o "$out"
	generator footprints -m "$map" -i "$WORK/$game" -o "$out"
	generator spritesheet -m "$map" -i "$WORK/$game" -o "$out"
	# The names GameMapStyle loads for its specialEvent.
	mv "$out/$tiles.pmtiles" "$out/christmas.pmtiles"
	mv "$out/$tiles-footprints.pmtiles" "$out/christmas-footprints.pmtiles"
done <<'GAMES'
usa:ats:ats:American Truck Simulator
europe:eut2:ets2:Euro Truck Simulator 2
GAMES

ls -la "$PROJECT_DIR"/web/public/tiles/winterland/*
