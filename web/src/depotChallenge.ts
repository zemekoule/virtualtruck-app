import depotsByState from '../../names/ats/depots.json';
import states from '../../names/ats/fuel_prices.json';
import { acceptedAt } from './challenges';
import { type Format, KM_PER_MILE } from './format';
import { CLOCK_SKEW } from './passport/stamps';
import type { GameData } from './types';

export const DEPOTS_CHALLENGE = 'sklady-kamion';
export const MIN_MILES = 300;

type Position = [number, number];
export type Depot = { company: string; name: string; position: Position; done: boolean };
type Counted = { done: number; total: number };
export type DepotCity = Counted & { id: string; name: string; x: number; y: number; depots: Depot[] };
export type DepotState = Counted & { id: string; name: string; cities: DepotCity[] };

const DEPOTS = depotsByState as unknown as Record<string, Record<string, { x: number; y: number; depots: Record<string, Position> }>>;
const STATE_NAMES = Object.fromEntries(states.map(s => [s.id, s.name]));

const key = (city: string | null, company: string | null) => `${city} ${company}`;
const sum = (parts: Counted[]): Counted => ({ done: parts.reduce((s, p) => s + p.done, 0), total: parts.reduce((s, p) => s + p.total, 0) });

// Everything known at the acceptance counts, then only jobs of the plugin that are long enough. Before the acceptance it shows what would count.
function visited(data: GameData): Set<string> {
	const since = data.challenges[DEPOTS_CHALLENGE] ? acceptedAt(data, DEPOTS_CHALLENGE) : Infinity;
	const counts = data.jobs.filter(j => {
		if (j.kind !== 'truck' || j.status !== 'delivered') return false;
		if (!j.telemetry) return !j.imported_at || Date.parse(j.imported_at) / 1000 <= since;
		// Rounded as the page shows it.
		return j.telemetry.end <= since + CLOCK_SKEW || Math.round((j.km ?? 0) / KM_PER_MILE) >= MIN_MILES;
	});
	return new Set(counts.flatMap(j => [key(j.src_city, j.src_company), key(j.dst_city, j.dst_company)]));
}

export const hasSaveDepots = (data: GameData) => Object.values(DEPOTS).some(places => Object.entries(places).some(([city, { depots }]) => data.depots[city]?.some(company => company in depots)));

// All depots on the map, with a save only those that are in it too (docs/depots-challenge.md).
export function depotProgress(data: GameData, f: Format): Counted & { states: DepotState[] } {
	const done = visited(data);
	const inSave = hasSaveDepots(data);
	const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'cs');
	const states = Object.entries(DEPOTS).map(([id, places]) => {
		const cities = Object.entries(places).flatMap(([city, { x, y, depots }]) => {
			const own = Object.entries(depots).filter(([company]) => !inSave || data.depots[city]?.includes(company));
			if (!own.length) return [];
			// Depots of one name in a city have the same logo too, a number tells them apart.
			const names = own.map(([company]) => f.company(company));
			const list = own.map(([company, position], i): Depot => {
				const same = names.filter(n => n === names[i]).length > 1;
				return { company, name: same ? `${names[i]} ${names.slice(0, i + 1).filter(n => n === names[i]).length}` : names[i], position, done: done.has(key(city, company)) };
			}).sort(byName);
			return [{ id: city, name: f.city(city), x, y, depots: list, done: list.filter(d => d.done).length, total: list.length }];
		});
		return { id, name: STATE_NAMES[id] ?? id, cities: cities.sort(byName), ...sum(cities) };
	}).filter(s => s.total).sort(byName);
	return { states, ...sum(states) };
}
