import { fromAtsCoordsToWgs84, fromEts2CoordsToWgs84 } from '@truckermudgeon/map/projections';
import { BaseMapStyle } from '@truckermudgeon/ui/BaseMapStyle';
import { modeColors } from '@truckermudgeon/ui/colors';
import { GameMapStyle } from '@truckermudgeon/ui/GameMapStyle';
import type { FeatureCollection } from 'geojson';
import { setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { type ReactNode, useMemo, useRef } from 'react';
import MapGL, { Layer, type MapRef, NavigationControl, Source } from 'react-map-gl/maplibre';
import { useTheme } from './themes';
import type { GameId } from './types';

export const MAP_STYLE: StyleSpecification = {
	version: 8,
	glyphs: 'https://fonts.openmaptiles.org/{fontstack}/{range}.pbf',
	// MapLibre needs an absolute sprite URL.
	sprite: `${window.location.origin}/tiles/sprites`,
	sources: {},
	layers: [],
};

// MapLibre looks for its worker next to its own file, which Vite moves when it bundles the library.
setWorkerUrl(workerUrl);

const TILE_GAME = { ats: 'ats', eut2: 'ets2' } as const;

export type Route = {
	path: [number, number][];
	// Points before it are the drive without cargo, drawn dashed.
	splitIndex?: number;
	color?: string;
	// Points further apart are not joined: the game moved the vehicle (towing, quick travel).
	jumpM?: number;
};

// The game moves the truck to Winterland, a place of the Christmas event far to the west of both maps.
export const inWinterland = ([x]: [number, number]) => x < -150_000;

function lines(path: [number, number][], shown: (p: [number, number]) => boolean, jumpM = Infinity) {
	const parts: [number, number][][] = [[]];
	for (const [i, point] of path.entries()) {
		if (!shown(point) || (i > 0 && Math.hypot(point[0] - path[i - 1][0], point[1] - path[i - 1][1]) > jumpM)) parts.push([]);
		if (shown(point)) parts[parts.length - 1].push(point);
	}
	return parts.filter(p => p.length > 1);
}

type Padding = { top: number; right: number; bottom: number; left: number };

// The panel floats over the map only in a wide window (styles.css).
export const mapPadding = (wide: Padding) => window.matchMedia('(max-width: 900px)').matches ? { top: 80, right: 40, bottom: 40, left: 40 } : wide;

// Game x/z coordinates of the trace over the game map tiles made by tools/trucksim-maps; Winterland has its own small map.
export function GameMap({ game, winterland = false, routes, fitTo, padding, children }: { game: GameId; winterland?: boolean; routes: Route[]; fitTo: [number, number][]; padding: Padding; children?: ReactNode }) {
	const mapRef = useRef<MapRef>(null);
	const { mapMode } = useTheme();
	const toLonLat = game === 'ats' ? fromAtsCoordsToWgs84 : fromEts2CoordsToWgs84;
	const tiles = `${window.location.origin}/tiles${winterland ? `/winterland/${game}` : ''}`;
	const mapStyle = useMemo(() => ({ ...MAP_STYLE, sprite: `${tiles}/sprites` }), [tiles]);

	const data = useMemo<FeatureCollection>(() => ({
		type: 'FeatureCollection',
		features: routes.flatMap(({ path, splitIndex = 0, color = '#f2a93b', jumpM }) => {
			const isShown = (p: [number, number]) => inWinterland(p) === winterland;
			const shown = path.filter(isShown);
			if (!shown.length) return [];
			const coordinates = (parts: [number, number][][]) => parts.map(part => part.map(p => toLonLat(p)));
			return [
				{ type: 'Feature', properties: { part: 'empty' }, geometry: { type: 'MultiLineString', coordinates: coordinates(lines(path.slice(0, splitIndex + 1), isShown)) } },
				{ type: 'Feature', properties: { part: 'loaded', color }, geometry: { type: 'MultiLineString', coordinates: coordinates(lines(path.slice(splitIndex), isShown, jumpM)) } },
				{ type: 'Feature', properties: { part: 'start' }, geometry: { type: 'Point', coordinates: toLonLat(shown[0]) } },
				{ type: 'Feature', properties: { part: 'end', color }, geometry: { type: 'Point', coordinates: toLonLat(shown[shown.length - 1]) } },
			];
		}),
	}), [routes, toLonLat, winterland]);

	const bounds = useMemo(() => {
		const coords = fitTo.map(p => toLonLat(p));
		return coords.reduce<[[number, number], [number, number]]>(
			([[west, south], [east, north]], [lon, lat]) => [[Math.min(west, lon), Math.min(south, lat)], [Math.max(east, lon), Math.max(north, lat)]],
			[[Infinity, Infinity], [-Infinity, -Infinity]],
		);
	}, [fitTo, toLonLat]);

	return (
		<MapGL
			ref={mapRef}
			mapStyle={mapStyle}
			attributionControl={false}
			initialViewState={{ bounds, fitBoundsOptions: { padding: mapPadding(padding), maxZoom: 12 } }}
			style={{ position: 'absolute', inset: 0 }}
		>
			{winterland
				? <Layer id="background" type="background" paint={{ 'background-color': modeColors[mapMode].land }} />
				: <BaseMapStyle tileRootUrl={tiles} mode={mapMode} />}
			<GameMapStyle game={TILE_GAME[game]} specialEvent={winterland ? 'christmas' : undefined} tileRootUrl={tiles} mode={mapMode} />
			<Source id="routes" type="geojson" data={data}>
				<Layer id="route-glow" type="line" filter={['==', ['get', 'part'], 'loaded']} layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': ['get', 'color'], 'line-width': 12, 'line-opacity': 0.2 }} />
				<Layer id="route-empty" type="line" filter={['==', ['get', 'part'], 'empty']} layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': '#6aa8ff', 'line-width': 3.5, 'line-dasharray': [2, 1.6] }} />
				<Layer id="route-loaded" type="line" filter={['==', ['get', 'part'], 'loaded']} layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': ['get', 'color'], 'line-width': 4 }} />
				<Layer id="route-start" type="circle" filter={['==', ['get', 'part'], 'start']} paint={{ 'circle-radius': 6, 'circle-color': '#0d1014', 'circle-stroke-color': '#e8eaed', 'circle-stroke-width': 2.5 }} />
				<Layer id="route-end" type="circle" filter={['==', ['get', 'part'], 'end']} paint={{ 'circle-radius': 7, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#0d1014', 'circle-stroke-width': 2.5 }} />
			</Source>
			{children}
			<NavigationControl position="top-right" showCompass={false} />
		</MapGL>
	);
}
