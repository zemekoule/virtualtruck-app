import type { AtlasPlace, Drive } from './types';

export type RoadTripDay = { id: string; drives: Drive[] };

const pad = (n: number) => String(n).padStart(2, '0');

// The calendar day of the player's PC; a drive over midnight belongs to the day it started.
const dayId = (d: Drive) => {
	const start = new Date(d.telemetry.start * 1000);
	return `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`;
};

export function roadTripDays(drives: Drive[]): RoadTripDay[] {
	const days = new Map<string, Drive[]>();
	for (const d of [...drives].sort((a, b) => a.telemetry.start - b.telemetry.start)) {
		days.set(dayId(d), [...days.get(dayId(d)) ?? [], d]);
	}
	return [...days].map(([id, drives]) => ({ id, drives })).reverse();
}

export const dayText = (id: string) => new Date(`${id}T12:00`).toLocaleDateString('cs-CZ', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' });

export const selectedDays = (search: URLSearchParams) => (search.get('dny') ?? '').split(',').filter(Boolean);

// Further than the car could drive between two points of the path, which has fewer points the longer the drive is.
export const jumpM = ({ telemetry: { start, end, trace } }: Drive) => Math.max(1000, 1.5 * (end - start) / trace.path.length * trace.max_kmh / 3.6);

export const placeText = (p: AtlasPlace) => p.id.startsWith('touristbs.') ? `${p.name} (tabule)` : p.name;

// A place can be visited again after loading an older save, the Route 66 board stands in more places.
export const placesOf = (drives: Drive[]) => [...new Map(drives.flatMap(d => d.places ?? []).map(p => [p.id, p])).values()];
