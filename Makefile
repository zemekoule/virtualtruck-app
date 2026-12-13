.PHONY: web tiles

web:
	docker compose up -d web

tiles:
	tools/make-tiles.sh
