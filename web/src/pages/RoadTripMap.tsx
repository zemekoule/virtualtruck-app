import { fromAtsCoordsToWgs84 } from '@truckermudgeon/map/projections';
import type { FeatureCollection } from 'geojson';
import { useMemo, useState } from 'react';
import { Layer, Marker, Source } from 'react-map-gl/maplibre';
import { Link, Navigate, useSearchParams } from 'react-router';
import { fmt, plural, useGame, wallClock } from '../format';
import { GameMap } from '../GameMap';
import { BackIcon } from '../icons';
import { driveRunning, fines } from '../jobText';
import { placeKind, PlaceList } from '../places';
import { dayText, jumpM, placesOf, roadTripDays, selectedDays } from '../roadTrip';
import { useTheme } from '../themes';

const COLORS = ['#f2a93b', '#4f8fe8', '#3fae6b', '#e0604f', '#9d7bea', '#2fa8b5', '#d667a5', '#a9893f'];

// The panel floats over the map only in a wide window (styles.css).
const mapPadding = () => window.matchMedia('(max-width: 900px)').matches ? { top: 40, right: 40, bottom: 40, left: 40 } : { top: 60, right: 160, bottom: 60, left: 480 };

const time = (wall: number) => wallClock(wall).replace(/:\d+$/, '');

export function RoadTripMap() {
	const { data, f } = useGame();
	const [search] = useSearchParams();
	const ids = search.get('dny') ?? '';
	const days = useMemo(() => {
		const wanted = selectedDays(new URLSearchParams({ dny: ids }));
		return roadTripDays(data.drives).filter(d => wanted.includes(d.id)).map((d, i) => ({ ...d, color: COLORS[i % COLORS.length] }));
	}, [data.drives, ids]);
	const routes = useMemo(() => days.flatMap(({ drives, color }) => drives.filter(d => d.telemetry.trace.path.length > 1).map(d => ({ path: d.telemetry.trace.path, color, jumpM: jumpM(d) }))), [days]);
	const places = useMemo(() => days.flatMap(({ drives, color }) => drives.flatMap(d => (d.places ?? []).flatMap(p => p.x === undefined || p.y === undefined ? [] : [{
		name: p.name, key: `${d.id} ${p.id} ${p.x} ${p.y}`, color, kind: placeKind(p), lonLat: fromAtsCoordsToWgs84([p.x, p.y]),
	}]))), [days]);
	const names = useMemo<FeatureCollection>(() => ({
		type: 'FeatureCollection',
		features: places.map(p => ({ type: 'Feature', properties: { name: p.name }, geometry: { type: 'Point', coordinates: p.lonLat } })),
	}), [places]);
	const { mapMode } = useTheme();
	const [padding] = useState(mapPadding);
	const halo = mapMode === 'dark' ? '#0d1014' : '#ffffff';
	const fitTo = useMemo(() => routes.flatMap(r => r.path), [routes]);
	if (data.game !== 'ats') return <Navigate to={`/${data.game}/zakazky`} replace />;
	const back = `/${data.game}/osobni/road-trip`;
	if (!days.length) return <main className="page"><p>Ve vybraných dnech není žádná jízda. <Link to={back}>Zpět na seznam dnů</Link></p></main>;

	const drives = days.flatMap(d => d.drives);
	const fined = drives.reduce((s, d) => s + fines(d), 0);
	return (
		<div className={`map-page${routes.length ? '' : ' no-map'}`}>
			{routes.length > 0 && <GameMap key={ids} game={data.game} routes={routes} fitTo={fitTo} padding={padding}>
				<Source id="places" type="geojson" data={names}>
					<Layer id="places-name" type="symbol" layout={{ 'text-field': ['get', 'name'], 'text-font': ['Klokantech Noto Sans Bold'], 'text-size': 13, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 1.5, 'text-justify': 'auto' }} paint={{ 'text-color': mapMode === 'dark' ? '#ffffff' : '#292524', 'text-halo-color': halo, 'text-halo-width': 2 }} />
					{/* Invisible icons of the markers' size, MapLibre does not keep names off HTML markers. */}
					<Layer id="places-space" type="symbol" layout={{ 'icon-image': 'viewpoint', 'icon-size': 2, 'icon-padding': 0, 'icon-allow-overlap': true }} paint={{ 'icon-opacity': 0 }} />
				</Source>
				{places.map(({ key, color, kind: { name, Icon }, lonLat: [longitude, latitude] }) => (
					<Marker key={key} longitude={longitude} latitude={latitude}><span className="place-marker" style={{ borderColor: color }} title={name}><Icon /></span></Marker>
				))}
			</GameMap>}
			<aside className="panel">
				<Link to={`${back}?dny=${ids}`} className="back"><BackIcon />Road trip</Link>
				<h1 className="day-name">{days.length === 1 ? dayText(days[0].id) : `${fmt(days.length)} ${plural(days.length, 'den', 'dny', 'dnů')}`}</h1>
				<div className="grid-stats">
					<div><span>Ujeto</span><b>{f.dist(drives.reduce((s, d) => s + d.km, 0))} <small>{f.units.distance}</small></b></div>
					<div><span>Objeveno</span><b>{fmt(placesOf(drives).length)}</b></div>
					<div><span>Pokuty</span><b className={fined ? 'bad' : ''}>{f.money(fined)}</b></div>
				</div>
				{days.map(({ id, drives, color }) => (
					<section key={id} className="road-trip-day">
						<h2><span className="dot" style={{ background: color }} /><span className="day-name">{dayText(id)}</span><span>{f.dist(drives.reduce((s, d) => s + d.km, 0))} {f.units.distance}</span></h2>
						{drives.map(d => (
							<div key={d.id} className="road-trip-drive">
								<b>{f.city(d.telemetry.src_city)} → {f.city(d.telemetry.dst_city)}</b> <span className="muted">{time(d.telemetry.start)} – {driveRunning(d) ? 'probíhá' : time(d.telemetry.end)}</span>
								<div className="sub">
									{f.vehicle(d.truck, d.telemetry.plate)} · {f.dist(d.km)} {f.units.distance}
									{fines(d) > 0 && <span className="bad"> · pokuty {f.money(fines(d))}</span>}
								</div>
								{!!d.places?.length && <PlaceList places={placesOf([d])} />}
							</div>
						))}
					</section>
				))}
			</aside>
		</div>
	);
}
