import { fromAtsCoordsToWgs84 } from '@truckermudgeon/map/projections';
import { GameMapStyle } from '@truckermudgeon/ui/GameMapStyle';
import { type CSSProperties, type MouseEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import MapGL from 'react-map-gl/maplibre';
import shapes from '../../../names/ats/state_shapes.json';
import type { Depot, DepotCity, DepotState } from '../depotChallenge';
import { MAP_STYLE } from '../GameMap';
import { BackIcon } from '../icons';
import { useTheme } from '../themes';

type Point = [number, number];
type Size = { width: number; height: number };
type Box = { left: number; top: number; right: number; bottom: number };
type Placed<T> = { item: T; x: number; y: number; side: 'left' | 'right'; edge: number; signY: number };

const SHAPES = shapes as unknown as Record<string, { code: string; label: Point; ring: Point[] }>;
const PATHS = Object.fromEntries(Object.entries(SHAPES).map(([id, { ring }]) => [id, `M${ring.map(p => p.join(' ')).join('L')}Z`]));
const boxOf = (points: Point[]): Box => ({
	left: Math.min(...points.map(p => p[0])), top: Math.min(...points.map(p => p[1])),
	right: Math.max(...points.map(p => p[0])), bottom: Math.max(...points.map(p => p[1])),
});
const AMERICA = boxOf(Object.values(SHAPES).flatMap(s => s.ring));

// Signs need room beside the map, a narrower one shows only dots and the list names them.
const SIGNS_FROM = 720;
// The dots are too small for a finger.
const HIT = 12;
const NO_ICONS = new Set<never>();
// Metres of the game world, so that a city with one depot is not a close-up of its yard.
const MIN_CITY = 900;

function useSize() {
	const ref = useRef<HTMLDivElement>(null);
	const [size, setSize] = useState<Size>();
	useEffect(() => {
		const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => setSize({ width, height }));
		observer.observe(ref.current!);
		return () => observer.disconnect();
	}, []);
	return { ref, size };
}

function fit(box: Box, size: Size, share: { width: number; height: number }) {
	const scale = Math.min(share.width * size.width / (box.right - box.left), share.height * size.height / (box.bottom - box.top));
	const x = size.width / 2 - scale * (box.left + box.right) / 2, y = size.height / 2 - scale * (box.top + box.bottom) / 2;
	return { transform: `translate(${x}px, ${y}px) scale(${scale})`, at: ([px, py]: Point): Point => [x + scale * px, y + scale * py] };
}

const crossing = (a: Point, b: Point, c: Point, d: Point) => {
	const turn = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
	return turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
};

// Signs in a column on each side of the map, none over another, their lines to the places cross as little as possible.
function placeSigns<T>(items: { item: T; at: Point; middle: number }[], edges: { left: number; right: number }, height: number, step: number): Placed<T>[] {
	const sorted = [...items].sort((a, b) => a.at[0] - a.middle - (b.at[0] - b.middle));
	const most = Math.ceil(sorted.length * 0.6);
	const left = Math.max(sorted.length - most, Math.min(most, sorted.filter(i => i.at[0] < i.middle).length));
	const column = (part: typeof sorted, side: 'left' | 'right') => {
		// The back button is over the left column.
		const top = side === 'left' ? 76 : 24, bottom = height - 24;
		const signs = part.sort((a, b) => a.at[1] - b.at[1]).map(({ item, at: [x, y] }): Placed<T> => ({ item, x, y, side, edge: edges[side], signY: y }));
		signs.reduce((last, s) => s.signY = Math.max(s.y, last + step), top - step);
		signs.reduceRight((last, s) => s.signY = Math.min(s.signY, last - step), bottom + step);
		for (let round = 0, swapped = true; swapped && round < 20; round++) {
			swapped = false;
			for (const [i, a] of signs.entries()) for (const b of signs.slice(i + 1)) {
				if (!crossing([a.edge, a.signY], [a.x, a.y], [b.edge, b.signY], [b.x, b.y])) continue;
				[a.signY, b.signY] = [b.signY, a.signY];
				swapped = true;
			}
		}
		return signs;
	};
	return [...column(sorted.slice(0, left), 'left'), ...column(sorted.slice(left), 'right')];
}

const lead = (p: Placed<unknown>) => `M${p.edge} ${p.signY}H${p.edge + (p.side === 'left' ? 10 : -10)}L${p.x} ${p.y}`;
const signStyle = (p: Placed<unknown>, width: number) => ({ top: p.signY, ...p.side === 'left' ? { right: width - p.edge } : { left: p.edge } });
const progress = ({ done, total }: { done: number; total: number }) => done === total ? 'full' : done ? 'part' : 'none';

// The middle of the state at the height of a city, a sign stands on the side its city is closer to.
function middleAt(ring: Point[], y: number) {
	const xs = ring.flatMap((a, i) => {
		const b = ring[(i + 1) % ring.length];
		return a[1] > y !== b[1] > y ? [a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])] : [];
	});
	const box = xs.length ? { left: Math.min(...xs), right: Math.max(...xs) } : boxOf(ring);
	return (box.left + box.right) / 2;
}

// The hit circles of close places overlap, the click means the nearest one.
function nearest<T>(places: { item: T; at: Point }[], click: MouseEvent<SVGElement>) {
	const { left, top } = click.currentTarget.ownerSVGElement!.getBoundingClientRect();
	const distance = ({ at: [x, y] }: { at: Point }) => Math.hypot(x + left - click.clientX, y + top - click.clientY);
	return places.reduce((a, b) => distance(b) < distance(a) ? b : a).item;
}

function StateSigns({ state, size, onCity }: { state: DepotState; size: Size; onCity: (id: string) => void }) {
	const { ring } = SHAPES[state.id];
	const wide = size.width >= SIGNS_FROM;
	const box = boxOf(ring);
	const { at } = fit(box, size, stateShare(size));
	const cities = state.cities.map(item => ({ item, at: at([item.x, item.y]), middle: at([middleAt(ring, item.y), 0])[0] }));
	const placed = wide ? placeSigns(cities, { left: at([box.left, 0])[0] - 34, right: at([box.right, 0])[0] + 34 }, size.height, 30) : [];
	return <>
		<svg className="leads" aria-hidden="true">
			{placed.map(p => <path key={p.item.id} d={lead(p)} />)}
			{cities.map(({ item, at: [cx, cy] }) => <circle key={item.id} className={progress(item)} cx={cx} cy={cy} r={4.5} />)}
			{cities.map(({ item, at: [cx, cy] }) => <circle key={`${item.id} hit`} className="hit" cx={cx} cy={cy} r={HIT} onClick={e => onCity(nearest(cities, e).id)} />)}
		</svg>
		{placed.map(p => (
			<button key={p.item.id} type="button" className={`city-sign ${p.side} ${progress(p.item)}`} style={signStyle(p, size.width)} onClick={() => onCity(p.item.id)}>
				{p.item.name} <span>{p.item.done === p.item.total ? '✓' : `${p.item.done}/${p.item.total}`}</span>
			</button>
		))}
	</>;
}

const stateShare = (size: Size) => size.width >= SIGNS_FROM ? { width: 0.38, height: 0.84 } : { width: 0.9, height: 0.74 };

type Sprites = Record<string, { x: number; y: number; width: number; height: number }>;
let sprites: Promise<Sprites> | undefined;
function useSprites() {
	const [loaded, setLoaded] = useState<Sprites>({});
	useEffect(() => {
		// Without them the signs have names.
		(sprites ??= fetch('/tiles/sprites@2x.json').then(r => r.json())).then(setLoaded, () => sprites = undefined);
	}, []);
	return loaded;
}

function Logo({ depot, sprite }: { depot: Depot; sprite?: Sprites[string] }) {
	const name = depot.name.replace(/ \d$/, '');
	const number = depot.name.slice(name.length);
	return <>
		{sprite
			? <span className="logo" aria-hidden="true"><i style={{ width: sprite.width, height: sprite.height, backgroundPosition: `-${sprite.x}px -${sprite.y}px` }} /></span>
			: <span className="logo-name">{name}</span>}
		<b>{number}</b>
	</>;
}

// Web Mercator in the 0–1 square, as MapLibre places it.
function mercator([x, y]: Point): Point {
	const [lon, lat] = fromAtsCoordsToWgs84([x, y]);
	return [(lon + 180) / 360, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2];
}

function CityMap({ city, size, selected, onDepot }: { city: DepotCity; size: Size; selected?: string; onDepot: (company: string) => void }) {
	const { mapMode } = useTheme();
	const logos = useSprites();
	const wide = size.width >= SIGNS_FROM;
	const side = Math.min((wide ? 0.52 : 0.92) * size.width, size.height - 90);
	const left = (size.width - side) / 2, top = (size.height - side) / 2 + (wide ? 0 : 20);

	const view = useMemo(() => {
		const box = boxOf(city.depots.map(d => d.position));
		const center: Point = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
		const half = Math.max(box.right - box.left, box.bottom - box.top, MIN_CITY) / 2 * 1.22;
		const [x0, y0] = mercator([center[0] - half, center[1] - half]), [x1, y1] = mercator([center[0] + half, center[1] + half]);
		const [longitude, latitude] = fromAtsCoordsToWgs84(center);
		return { middle: mercator(center), span: Math.max(x1 - x0, y1 - y0), longitude, latitude };
	}, [city]);
	const world = side / view.span;
	const depots = city.depots.map(item => {
		const [x, y] = mercator(item.position);
		return { item, at: [left + side / 2 + (x - view.middle[0]) * world, top + side / 2 + (y - view.middle[1]) * world] as Point, middle: size.width / 2 };
	});
	const placed = wide ? placeSigns(depots, { left: left - 24, right: left + side + 24 }, size.height, 38) : [];
	// SVG paints in order, the selected depot goes over its neighbours.
	const selectedLast = <T extends { item: Depot }>(items: T[]) => [...items].sort((a, b) => Number(a.item.company === selected) - Number(b.item.company === selected));
	const state = (d: Depot) => `${d.done ? 'full' : 'none'}${d.company === selected ? ' on' : ''}`;

	return <>
		<div className="city-tile" style={{ left, top, width: side, height: side }}>
			<MapGL
				mapStyle={MAP_STYLE}
				attributionControl={false}
				interactive={false}
				longitude={view.longitude}
				latitude={view.latitude}
				zoom={Math.log2(world / 512)}
			>
				<GameMapStyle game="ats" tileRootUrl={`${window.location.origin}/tiles`} mode={mapMode} visibleIcons={NO_ICONS} />
			</MapGL>
			<b>{city.name}</b>
		</div>
		<svg className="leads depots" aria-hidden="true">
			{selectedLast(placed).map(p => <path key={p.item.company} className={state(p.item)} d={lead(p)} />)}
			{selectedLast(depots).map(({ item, at: [cx, cy] }) => <circle key={item.company} className={state(item)} cx={cx} cy={cy} r={item.company === selected ? 9 : 6} />)}
			{depots.map(({ item, at: [cx, cy] }) => <circle key={`${item.company} hit`} className="hit" cx={cx} cy={cy} r={HIT} onClick={e => onDepot(nearest(depots, e).company)} />)}
		</svg>
		{placed.map(p => (
			<button key={p.item.company} type="button" className={`depot-sign ${p.side} ${state(p.item)}`} style={signStyle(p, size.width)} title={p.item.name} aria-label={`${p.item.name}, ${p.item.done ? 'hotovo' : 'chybí'}`} aria-pressed={p.item.company === selected} onClick={() => onDepot(p.item.company)}>
				<Logo depot={p.item} sprite={logos[p.item.company]} /><span className="mark">{p.item.done && '✓'}</span>
			</button>
		))}
	</>;
}

export function DepotMap({ states, state, city, depot, onState, onCity, onDepot, children }: {
	states: DepotState[]; state?: DepotState; city?: DepotCity; depot?: string;
	onState: (id: string) => void; onCity: (id: string) => void; onDepot: (company: string) => void; children?: ReactNode;
}) {
	const { ref, size } = useSize();
	// On a phone the list is under the map.
	useEffect(() => {
		if (depot) ref.current!.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
	}, [depot, ref]);
	const shape = state && SHAPES[state.id];
	const view = size && (shape ? fit(boxOf(shape.ring), size, stateShare(size)) : fit(AMERICA, size, { width: 0.94, height: 0.94 }));
	return (
		<div ref={ref} className={`depot-map${state ? ' zoomed' : ''}${city ? ' in-city' : ''}`}>
			{view && <svg className="states" role="group" aria-label="Mapa Ameriky">
				<g style={{ transform: view.transform }}>
					{states.filter(s => SHAPES[s.id]).map(s => (
						<path
							key={s.id} d={PATHS[s.id]} role="button" tabIndex={state ? -1 : 0} aria-label={`${s.name}, ${s.done} z ${s.total}`}
							className={`${progress(s)}${s === state ? ' selected' : ''}`} style={{ '--share': `${Math.round(s.done / s.total * 100)}%` } as CSSProperties}
							onClick={() => onState(s.id)}
							onKeyDown={e => {
								if (e.key !== 'Enter' && e.key !== ' ') return;
								e.preventDefault();
								onState(s.id);
							}}
						/>
					))}
				</g>
				{!state && states.filter(s => SHAPES[s.id]).map(s => {
					const [x, y] = view.at(SHAPES[s.id].label);
					return <text key={s.id} x={x} y={y} className={progress(s)}><tspan>{SHAPES[s.id].code}</tspan>{size.width >= SIGNS_FROM && <tspan x={x} dy="1.25em">{s.done === s.total ? '✓ hotovo' : `${s.done} / ${s.total}`}</tspan>}</text>;
				})}
			</svg>}
			{size && shape && !city && <StateSigns key={state.id} state={state} size={size} onCity={onCity} />}
			{size && city && <CityMap city={city} size={size} selected={depot} onDepot={onDepot} />}
			{children}
		</div>
	);
}

export const BackButton = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => <button type="button" className="primary-button map-back" onClick={onClick}><BackIcon />{children}</button>;
