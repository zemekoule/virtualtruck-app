import states from '../../../names/ats/fuel_prices.json';
import places from '../../../names/ats/route66.json';
import { acceptedAt } from '../challenges';
import { CLOCK_SKEW } from '../passport/stamps';
import type { Drive, GameData } from '../types';

export const ROUTE_66 = 'route66-auto';

export type Stop = { id: string; name: string; state: string; x: number; y: number; done?: { when: number; drive: Drive } };

const STATE_NAMES = Object.fromEntries(states.map(s => [s.id, s.name]));
const PLACES: Stop[] = places.map(p => ({ ...p, state: STATE_NAMES[p.state] }));

// Places where a car stopped or which it discovered outside jobs since the acceptance, each counts only when it is the next one on the way.
export function route66Progress(data: GameData) {
	const stops = PLACES.map(p => ({ ...p }));
	let done = 0;
	if (data.challenges[ROUTE_66]) {
		const since = acceptedAt(data, ROUTE_66);
		const visits = data.drives.flatMap(drive => [
			...(drive.telemetry.stops ?? []).map(s => ({ ...s, drive })),
			...(drive.places ?? []).flatMap(p => p.visits.map(wall => ({ place: p.id, from: wall, to: wall, drive }))),
		]).filter(s => s.to >= since - CLOCK_SKEW).sort((a, b) => a.from - b.from);
		for (const { place, from, drive } of visits) {
			if (place !== stops[done]?.id) continue;
			// The car may have been standing there already at the acceptance.
			stops[done].done = { when: Math.max(from, since), drive };
			done++;
		}
	}
	return { stops, done, next: done < stops.length ? stops[done] : undefined };
}
